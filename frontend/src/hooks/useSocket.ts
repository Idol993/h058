import { useEffect, useRef, useState, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'
import { getUserColor } from '../lib/utils'
import type { PresenceUser, NotificationItem } from '../types'

export interface CursorPosition {
  line: number
  column: number
}

export interface RemoteCursor {
  userId: number
  socketId: string
  username: string
  color: string
  position: CursorPosition
}

export interface Notification {
  id: string
  type: 'info' | 'success' | 'warning' | 'error'
  message: string
  timestamp: string
}

interface NotificationSocketPayload {
  id: string
  type: string
  title: string
  content: string
  related_id: number
  is_read: boolean
  created_at: string
}

interface OnlineUserRaw {
  id: number
  username: string
  socketId: string
  email?: string
  avatar?: string
  lastActive: string
}

function toPresenceUsers(users: OnlineUserRaw[]): PresenceUser[] {
  return users.map((u) => ({
    ...u,
    color: getUserColor(u.id),
  }))
}

export function useCollaboration(docId: number | string | undefined) {
  const socketRef = useRef<Socket | null>(null)
  const yjsStateHandlerRef = useRef<((state: Uint8Array) => void) | null>(null)
  const yjsUpdateHandlerRef = useRef<((update: Uint8Array) => void) | null>(null)
  const docSavedHandlerRef = useRef<(() => void) | null>(null)
  const { user, token } = useAuth()
  const { addNotification } = useNotifications()

  const [connected, setConnected] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([])
  const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])

  useEffect(() => {
    if (!docId || !user || !token) return

    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
    })

    socketRef.current = socket

    socket.on('connect', () => {
      setConnected(true)
      socket.emit('doc:join', { docId: Number(docId) })
    })

    socket.on('disconnect', () => {
      setConnected(false)
    })

    socket.on('yjs:state', (state: Uint8Array | number[]) => {
      const arr = state instanceof Uint8Array ? state : new Uint8Array(state)
      yjsStateHandlerRef.current?.(arr)
    })

    socket.on('yjs:update', (data: { update: Uint8Array | number[]; from: string }) => {
      const updateArr = data.update instanceof Uint8Array ? data.update : new Uint8Array(data.update)
      yjsUpdateHandlerRef.current?.(updateArr)
    })

    socket.on('online:users', (users: OnlineUserRaw[]) => {
      const presenceUsers = toPresenceUsers(users)
      if (user) {
        const filtered = presenceUsers.filter((u) => u.id !== user.id)
        setOnlineUsers(filtered)
      } else {
        setOnlineUsers(presenceUsers)
      }
    })

    socket.on('cursor:position', (data: { userId: number; socketId: string; username: string; position: CursorPosition }) => {
      if (user && data.userId === user.id) return
      const color = getUserColor(data.userId)
      setRemoteCursors((prev) => {
        const existing = prev.findIndex((c) => c.socketId === data.socketId)
        if (existing >= 0) {
          const next = [...prev]
          next[existing] = { ...data, color }
          return next
        }
        return [...prev, { ...data, color }]
      })
    })

    socket.on('doc:saved', () => {
      docSavedHandlerRef.current?.()
    })

    socket.on('notification', (data: NotificationSocketPayload | { type?: 'info' | 'success' | 'warning' | 'error'; message: string }) => {
      if ('title' in data && 'related_id' in data) {
        const notificationItem: NotificationItem = {
          id: data.id,
          type: data.type,
          title: data.title,
          content: data.content,
          relatedId: data.related_id,
          related_id: data.related_id,
          isRead: data.is_read,
          is_read: data.is_read,
          createdAt: data.created_at,
          created_at: data.created_at,
        }
        addNotification(notificationItem)
      } else {
        const notification: Notification = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          type: data.type || 'info',
          message: (data as { message: string }).message,
          timestamp: new Date().toISOString(),
        }
        setNotifications((prev) => [...prev, notification])
      }
    })

    const handleBeforeUnload = () => {
      if (socket.connected) {
        socket.emit('doc:leave', { docId: Number(docId) })
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      if (socket.connected) {
        socket.emit('doc:leave', { docId: Number(docId) })
      }
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
      setOnlineUsers([])
      setRemoteCursors([])
    }
  }, [docId, user, token])

  const sendYjsUpdate = useCallback(
    (targetDocId: number | string, update: Uint8Array) => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit('yjs:update', { docId: Number(targetDocId), update })
      }
    },
    []
  )

  const sendCursorPosition = useCallback(
    (targetDocId: number | string, position: CursorPosition) => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit('cursor:position', { docId: Number(targetDocId), position })
      }
    },
    []
  )

  const saveDoc = useCallback(
    (targetDocId: number | string) => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit('doc:save', { docId: Number(targetDocId) })
      }
    },
    []
  )

  const onYjsState = useCallback(
    (callback: (state: Uint8Array) => void) => {
      yjsStateHandlerRef.current = callback
    },
    []
  )

  const onYjsUpdate = useCallback(
    (callback: (update: Uint8Array) => void) => {
      yjsUpdateHandlerRef.current = callback
    },
    []
  )

  const onDocSaved = useCallback(
    (callback: () => void) => {
      docSavedHandlerRef.current = callback
    },
    []
  )

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  return {
    connected,
    onlineUsers,
    remoteCursors,
    notifications,
    sendYjsUpdate,
    sendCursorPosition,
    saveDoc,
    onYjsState,
    onYjsUpdate,
    onDocSaved,
    removeNotification,
    socket: socketRef.current,
  }
}

export { useCollaboration as default }
