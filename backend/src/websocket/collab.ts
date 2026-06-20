import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import * as Y from 'yjs';
import db from '../db/sqlite';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

interface OnlineUser {
  socketId: string;
  userId: number;
  username: string;
  displayName?: string;
  docId: number;
}

interface DocRoom {
  ydoc: Y.Doc;
  users: Map<string, OnlineUser>;
}

const docRooms = new Map<number, DocRoom>();
const socketToDoc = new Map<string, number>();
const userIdToSockets = new Map<number, Set<string>>();
let ioInstance: SocketIOServer | null = null;

function getDocRoom(docId: number): DocRoom {
  let room = docRooms.get(docId);
  if (!room) {
    const docRow = db.prepare('SELECT yjs_state FROM docs WHERE id = ?').get(docId) as any;
    room = {
      ydoc: new Y.Doc(),
      users: new Map(),
    };
    if (docRow && docRow.yjs_state) {
      try {
        Y.applyUpdate(room.ydoc, Buffer.from(docRow.yjs_state));
      } catch (err) {
        console.error('应用 Yjs 状态失败:', err);
      }
    }
    docRooms.set(docId, room);
  }
  return room;
}

function saveDocState(docId: number, room: DocRoom) {
  const state = Y.encodeStateAsUpdate(room.ydoc);
  db.prepare('UPDATE docs SET yjs_state = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    Buffer.from(state),
    docId
  );
}

function broadcastOnlineUsers(io: SocketIOServer, docId: number) {
  const room = docRooms.get(docId);
  if (!room) return;
  const users = Array.from(room.users.values()).map((u) => ({
    userId: u.userId,
    username: u.username,
    displayName: u.displayName,
    socketId: u.socketId,
  }));
  io.to(`doc:${docId}`).emit('online:users', users);
}

function addUserSocketMapping(userId: number, socketId: string) {
  let sockets = userIdToSockets.get(userId);
  if (!sockets) {
    sockets = new Set();
    userIdToSockets.set(userId, sockets);
  }
  sockets.add(socketId);
}

function removeUserSocketMapping(userId: number, socketId: string) {
  const sockets = userIdToSockets.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      userIdToSockets.delete(userId);
    }
  }
}

export function sendNotification(userId: number, notification: {
  type: string;
  title: string;
  content?: string;
  related_id?: number;
}) {
  const result = db
    .prepare(
      'INSERT INTO notifications (user_id, type, title, content, related_id, is_read) VALUES (?, ?, ?, ?, ?, 0)'
    )
    .run(
      userId,
      notification.type,
      notification.title,
      notification.content || null,
      notification.related_id || null
    );

  const notificationRecord = db.prepare('SELECT * FROM notifications WHERE id = ?').get(result.lastInsertRowid);

  if (ioInstance) {
    const sockets = userIdToSockets.get(userId);
    if (sockets) {
      sockets.forEach((socketId) => {
        ioInstance!.to(socketId).emit('notification', notificationRecord);
      });
    }
  }

  return notificationRecord;
}

function handleCommentMention(data: {
  mentioned_user_ids: number[];
  doc_id: number;
  comment_content: string;
  from_user: { id: number; username: string; display_name?: string };
}) {
  const { mentioned_user_ids, doc_id, comment_content, from_user } = data;

  const doc = db.prepare('SELECT title FROM docs WHERE id = ?').get(doc_id) as any;
  const docTitle = doc?.title || '未命名文档';
  const fromName = from_user.display_name || from_user.username;

  for (const mentionedUserId of mentioned_user_ids) {
    if (mentionedUserId === from_user.id) continue;

    sendNotification(mentionedUserId, {
      type: 'mention',
      title: `${fromName} 在「${docTitle}」中提及了你`,
      content: comment_content,
      related_id: doc_id,
    });
  }
}

export function initCollaboration(httpServer: HTTPServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  ioInstance = io;

  io.use((socket: Socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string) || (socket.handshake.query?.token as string);
      if (!token) {
        next(new Error('未提供认证令牌'));
        return;
      }
      const payload = jwt.verify(token, JWT_SECRET) as any;
      (socket as any).user = {
        id: payload.id,
        username: payload.username,
        displayName: payload.display_name,
      };
      next();
    } catch (err) {
      next(new Error('令牌无效或已过期'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user;
    console.log(`用户连接: ${user.username} (${socket.id})`);

    addUserSocketMapping(user.id, socket.id);

    socket.on('doc:join', ({ docId }: { docId: number }) => {
      const existingDoc = db.prepare('SELECT id FROM docs WHERE id = ? AND user_id = ?').get(docId, user.id);
      if (!existingDoc) {
        socket.emit('error', { message: '文档不存在或无权访问' });
        return;
      }

      const prevDocId = socketToDoc.get(socket.id);
      if (prevDocId !== undefined && prevDocId !== docId) {
        const prevRoom = docRooms.get(prevDocId);
        if (prevRoom) {
          prevRoom.users.delete(socket.id);
          socket.leave(`doc:${prevDocId}`);
          broadcastOnlineUsers(io, prevDocId);
        }
      }

      const room = getDocRoom(docId);
      room.users.set(socket.id, {
        socketId: socket.id,
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        docId,
      });
      socketToDoc.set(socket.id, docId);
      socket.join(`doc:${docId}`);

      const state = Y.encodeStateAsUpdate(room.ydoc);
      socket.emit('yjs:state', state);
      broadcastOnlineUsers(io, docId);
      console.log(`用户 ${user.username} 加入文档 ${docId}`);
    });

    socket.on('yjs:update', ({ docId, update }: { docId: number; update: Uint8Array | number[] }) => {
      const room = docRooms.get(docId);
      if (!room) return;
      if (!room.users.has(socket.id)) return;

      const updateArr = update instanceof Uint8Array ? update : new Uint8Array(update);
      Y.applyUpdate(room.ydoc, updateArr);
      socket.to(`doc:${docId}`).emit('yjs:update', {
        update: Array.from(updateArr),
        from: socket.id,
      });
    });

    socket.on('doc:save', ({ docId }: { docId: number }) => {
      const room = docRooms.get(docId);
      if (room && room.users.has(socket.id)) {
        saveDocState(docId, room);
        socket.emit('doc:saved', { docId, savedAt: new Date().toISOString() });
      }
    });

    socket.on('cursor:position', ({ docId, position }: { docId: number; position: any }) => {
      socket.to(`doc:${docId}`).emit('cursor:position', {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        position,
      });
    });

    socket.on('comment:mention', (data: {
      mentioned_user_ids: number[];
      doc_id: number;
      comment_content: string;
      from_user: { id: number; username: string; display_name?: string };
    }) => {
      handleCommentMention(data);
    });

    socket.on('doc:leave', () => {
      const docId = socketToDoc.get(socket.id);
      if (docId !== undefined) {
        const room = docRooms.get(docId);
        if (room) {
          saveDocState(docId, room);
          room.users.delete(socket.id);
        }
        socket.leave(`doc:${docId}`);
        socketToDoc.delete(socket.id);
        if (room) broadcastOnlineUsers(io, docId);
        console.log(`用户 ${user.username} 离开文档 ${docId}`);
      }
    });

    socket.on('disconnect', () => {
      removeUserSocketMapping(user.id, socket.id);
      const docId = socketToDoc.get(socket.id);
      if (docId !== undefined) {
        const room = docRooms.get(docId);
        if (room) {
          saveDocState(docId, room);
          room.users.delete(socket.id);
          broadcastOnlineUsers(io, docId);
        }
        socketToDoc.delete(socket.id);
      }
      console.log(`用户断开: ${user.username} (${socket.id})`);
    });
  });

  setInterval(() => {
    docRooms.forEach((room, docId) => {
      if (room.users.size > 0) {
        saveDocState(docId, room);
      }
    });
  }, 30000);

  return io;
}

const notificationsRouter = Router();

notificationsRouter.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const userId = req.user!.id;

  const notifications = db
    .prepare(
      `SELECT * FROM notifications
       WHERE user_id = ?
       ORDER BY is_read ASC, created_at DESC
       LIMIT 100`
    )
    .all(userId);

  res.json({ notifications });
});

notificationsRouter.post('/:id/read', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?').get(id, userId);
  if (!existing) {
    res.status(404).json({ error: '通知不存在' });
    return;
  }

  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);

  const notification = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  res.json({ notification });
});

notificationsRouter.post('/read-all', authenticateToken, (req: AuthRequest, res: Response) => {
  const userId = req.user!.id;

  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(userId);

  res.json({ success: true });
});

export { notificationsRouter };
