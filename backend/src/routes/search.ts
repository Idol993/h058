import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import db from '../db/sqlite';

const router = Router();

router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const { q } = req.query;
  const userId = req.user!.id;

  if (!q || typeof q !== 'string' || !q.trim()) {
    res.status(400).json({ error: '搜索关键词不能为空' });
    return;
  }

  const query = q.trim();
  const likeQuery = `%${query}%`;

  const results = db
    .prepare(
      `SELECT id, folder_id, title, created_at, updated_at
       FROM docs
       WHERE user_id = ? AND is_deleted = 0
         AND (title LIKE ? OR content LIKE ?)
       ORDER BY
         CASE WHEN title LIKE ? THEN 0 ELSE 1 END,
         updated_at DESC
       LIMIT 50`
    )
    .all([userId, likeQuery, likeQuery, likeQuery]);

  const resultsWithSnippets = results.map((doc: any) => {
    const fullDoc = db.prepare('SELECT content FROM docs WHERE id = ?').get([doc.id]) as any;
    let snippet = '';
    if (fullDoc && fullDoc.content) {
      const idx = fullDoc.content.toLowerCase().indexOf(query.toLowerCase());
      if (idx !== -1) {
        const start = Math.max(0, idx - 30);
        const end = Math.min(fullDoc.content.length, idx + query.length + 30);
        snippet = (start > 0 ? '...' : '') + fullDoc.content.slice(start, end) + (end < fullDoc.content.length ? '...' : '');
      } else if (fullDoc.content.length > 100) {
        snippet = fullDoc.content.slice(0, 100) + '...';
      } else {
        snippet = fullDoc.content;
      }
    }
    return { ...doc, snippet };
  });

  res.json({ results: resultsWithSnippets });
});

export default router;
