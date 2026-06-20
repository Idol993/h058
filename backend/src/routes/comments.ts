import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import db from '../db/sqlite';

const router = Router();

router.get('/:docId', authenticateToken, (req: AuthRequest, res: Response) => {
  const { docId } = req.params;
  const userId = req.user!.id;

  const doc = db.prepare('SELECT id FROM docs WHERE id = ? AND user_id = ?').get(docId, userId);
  if (!doc) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  const comments = db
    .prepare(
      `SELECT c.*, u.username, u.display_name, u.avatar
       FROM comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.doc_id = ?
       ORDER BY c.created_at ASC`
    )
    .all(docId);

  res.json({ comments });
});

router.post('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const { doc_id, content, position = null, parent_id = null } = req.body;
  const userId = req.user!.id;

  if (!doc_id || !content || !content.trim()) {
    res.status(400).json({ error: '文档ID和评论内容不能为空' });
    return;
  }

  const doc = db.prepare('SELECT id FROM docs WHERE id = ? AND user_id = ?').get(doc_id, userId);
  if (!doc) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  if (parent_id !== null) {
    const parent = db.prepare('SELECT id FROM comments WHERE id = ? AND doc_id = ?').get(parent_id, doc_id);
    if (!parent) {
      res.status(400).json({ error: '父评论不存在' });
      return;
    }
  }

  const result = db
    .prepare(
      'INSERT INTO comments (doc_id, user_id, content, position, parent_id) VALUES (?, ?, ?, ?, ?)'
    )
    .run(doc_id, userId, content, position, parent_id);

  const comment = db
    .prepare(
      `SELECT c.*, u.username, u.display_name, u.avatar
       FROM comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json({ comment });
});

router.put('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { content } = req.body;
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM comments WHERE id = ? AND user_id = ?').get(id, userId) as any;
  if (!existing) {
    res.status(404).json({ error: '评论不存在或无权修改' });
    return;
  }

  if (!content || !content.trim()) {
    res.status(400).json({ error: '评论内容不能为空' });
    return;
  }

  db.prepare(
    'UPDATE comments SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(content, Number(id));

  const comment = db
    .prepare(
      `SELECT c.*, u.username, u.display_name, u.avatar
       FROM comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`
    )
    .get(id);

  res.json({ comment });
});

router.delete('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM comments WHERE id = ? AND user_id = ?').get(id, userId);
  if (!existing) {
    res.status(404).json({ error: '评论不存在或无权删除' });
    return;
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(id);
  res.json({ success: true });
});

export default router;
