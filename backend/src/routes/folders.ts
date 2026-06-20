import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import db from '../db/sqlite';

const router = Router();

function buildTree(items: any[], parentId: number | null = null): any[] {
  return items
    .filter((item) => item.parent_id === parentId)
    .map((item) => ({
      ...item,
      children: buildTree(items, item.id),
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
}

router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const userId = req.user!.id;
  const folders = db
    .prepare('SELECT * FROM folders WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(userId);
  res.json({ folders });
});

router.get('/tree', authenticateToken, (req: AuthRequest, res: Response) => {
  const userId = req.user!.id;
  const folders = db
    .prepare('SELECT * FROM folders WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(userId);
  const tree = buildTree(folders);
  res.json({ tree });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.id;

  const folder = db.prepare('SELECT * FROM folders WHERE id = ? AND user_id = ?').get(id, userId);
  if (!folder) {
    res.status(404).json({ error: '文件夹不存在' });
    return;
  }

  res.json({ folder });
});

router.post('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const { name, parent_id = null, sort_order = 0 } = req.body;
  const userId = req.user!.id;

  if (!name || !name.trim()) {
    res.status(400).json({ error: '文件夹名称不能为空' });
    return;
  }

  if (parent_id !== null) {
    const parent = db.prepare('SELECT id FROM folders WHERE id = ? AND user_id = ?').get(parent_id, userId);
    if (!parent) {
      res.status(400).json({ error: '父文件夹不存在' });
      return;
    }
  }

  const result = db
    .prepare(
      'INSERT INTO folders (name, parent_id, user_id, sort_order) VALUES (?, ?, ?, ?)'
    )
    .run(name, parent_id, userId, sort_order);

  const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ folder });
});

router.put('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { name, parent_id, sort_order } = req.body;
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM folders WHERE id = ? AND user_id = ?').get(id, userId) as any;
  if (!existing) {
    res.status(404).json({ error: '文件夹不存在' });
    return;
  }

  if (parent_id !== undefined && parent_id !== null) {
    if (Number(parent_id) === Number(id)) {
      res.status(400).json({ error: '不能将文件夹设为自己的父文件夹' });
      return;
    }
    const parent = db.prepare('SELECT id FROM folders WHERE id = ? AND user_id = ?').get(parent_id, userId);
    if (!parent) {
      res.status(400).json({ error: '父文件夹不存在' });
      return;
    }
  }

  const fields: string[] = [];
  const values: any[] = [];

  if (name !== undefined) {
    fields.push('name = ?');
    values.push(name);
  }
  if (parent_id !== undefined) {
    fields.push('parent_id = ?');
    values.push(parent_id);
  }
  if (sort_order !== undefined) {
    fields.push('sort_order = ?');
    values.push(sort_order);
  }

  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(Number(id));

  db.prepare(`UPDATE folders SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(id);
  res.json({ folder });
});

router.delete('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM folders WHERE id = ? AND user_id = ?').get(id, userId);
  if (!existing) {
    res.status(404).json({ error: '文件夹不存在' });
    return;
  }

  db.prepare('DELETE FROM folders WHERE id = ? AND user_id = ?').run(id, userId);
  res.json({ success: true });
});

export default router;
