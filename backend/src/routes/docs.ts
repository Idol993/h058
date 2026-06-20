import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import db from '../db/sqlite';

const router = Router();

router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const { folder_id } = req.query;

  let docs;
  if (folder_id !== undefined) {
    const fid = folder_id === 'null' ? null : Number(folder_id);
    docs = db
      .prepare(
        `SELECT d.id, d.folder_id, d.title, d.is_deleted, d.created_at, d.updated_at, MAX(v.version) as version
         FROM docs d
         LEFT JOIN versions v ON d.id = v.doc_id
         WHERE (d.folder_id = ? OR (? IS NULL AND d.folder_id IS NULL)) AND d.is_deleted = 0
         GROUP BY d.id
         ORDER BY d.updated_at DESC`
      )
      .all(fid, fid);
  } else {
    docs = db
      .prepare(
        `SELECT d.id, d.folder_id, d.title, d.is_deleted, d.created_at, d.updated_at, MAX(v.version) as version
         FROM docs d
         LEFT JOIN versions v ON d.id = v.doc_id
         WHERE d.is_deleted = 0
         GROUP BY d.id
         ORDER BY d.updated_at DESC`
      )
      .all();
  }

  res.json({ docs });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  const doc = db
    .prepare(
      `SELECT d.*, MAX(v.version) as version
       FROM docs d
       LEFT JOIN versions v ON d.id = v.doc_id
       WHERE d.id = ? AND d.is_deleted = 0
       GROUP BY d.id`
    )
    .get(id) as any;

  if (!doc) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  res.json({ doc });
});

router.post('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const { title = '未命名文档', content = '', folder_id = null, yjs_state = null } = req.body;
  const userId = req.user!.id;

  const result = db
    .prepare(
      'INSERT INTO docs (title, content, folder_id, user_id, yjs_state) VALUES (?, ?, ?, ?, ?)'
    )
    .run(title, content, folder_id, userId, yjs_state ? Buffer.from(yjs_state) : null);

  const doc = db.prepare('SELECT * FROM docs WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ doc });
});

router.put('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { title, content, folder_id, yjs_state } = req.body;
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM docs WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  const fields: string[] = [];
  const values: any[] = [];

  if (title !== undefined) {
    fields.push('title = ?');
    values.push(title);
  }
  if (content !== undefined) {
    fields.push('content = ?');
    values.push(content);
  }
  if (folder_id !== undefined) {
    fields.push('folder_id = ?');
    values.push(folder_id);
  }
  if (yjs_state !== undefined) {
    fields.push('yjs_state = ?');
    values.push(yjs_state ? Buffer.from(yjs_state) : null);
  }

  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(Number(id));

  db.prepare(`UPDATE docs SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  const versionRow = db.prepare('SELECT COALESCE(MAX(version), 0) + 1 as next_version FROM versions WHERE doc_id = ?').get(id) as any;
  const nextVersion = versionRow.next_version;

  db.prepare(
    'INSERT INTO versions (doc_id, user_id, title, content, yjs_state, version, description) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    Number(id),
    userId,
    title !== undefined ? title : existing.title,
    content !== undefined ? content : existing.content,
    yjs_state !== undefined ? (yjs_state ? Buffer.from(yjs_state) : null) : existing.yjs_state,
    nextVersion,
    '自动保存版本'
  );

  const MAX_VERSIONS = 50;
  if (nextVersion > MAX_VERSIONS) {
    const minVersionToKeep = nextVersion - MAX_VERSIONS;
    db.prepare(
      'DELETE FROM versions WHERE doc_id = ? AND version < ?'
    ).run(Number(id), minVersionToKeep);
  }

  const doc = db
    .prepare(
      `SELECT d.*, MAX(v.version) as version
       FROM docs d
       LEFT JOIN versions v ON d.id = v.doc_id
       WHERE d.id = ?
       GROUP BY d.id`
    )
    .get(id);
  res.json({ doc });
});

router.delete('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  const existing = db.prepare('SELECT * FROM docs WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  db.prepare('UPDATE docs SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  res.json({ success: true });
});

router.get('/:id/versions', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  const doc = db.prepare('SELECT id FROM docs WHERE id = ?').get(id);
  if (!doc) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  const versions = db
    .prepare(
      `SELECT v.id, v.version, v.title, v.description, v.created_at, u.username, u.display_name
       FROM versions v
       LEFT JOIN users u ON v.user_id = u.id
       WHERE v.doc_id = ?
       ORDER BY v.version DESC`
    )
    .all(id);

  res.json({ versions });
});

router.get('/:id/versions/:versionId', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id, versionId } = req.params;

  const doc = db.prepare('SELECT id FROM docs WHERE id = ?').get(id);
  if (!doc) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  const version = db
    .prepare('SELECT * FROM versions WHERE id = ? AND doc_id = ?')
    .get(versionId, id);

  if (!version) {
    res.status(404).json({ error: '版本不存在' });
    return;
  }

  res.json({ version });
});

router.post('/:id/rollback', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { version_id } = req.body;
  const userId = req.user!.id;

  const doc = db.prepare('SELECT * FROM docs WHERE id = ?').get(id) as any;
  if (!doc) {
    res.status(404).json({ error: '文档不存在' });
    return;
  }

  const version = db.prepare('SELECT * FROM versions WHERE id = ? AND doc_id = ?').get(version_id, id) as any;
  if (!version) {
    res.status(404).json({ error: '版本不存在' });
    return;
  }

  const versionRow = db.prepare('SELECT COALESCE(MAX(version), 0) + 1 as next_version FROM versions WHERE doc_id = ?').get(id) as any;
  const nextVersion = versionRow.next_version;

  db.prepare(
    'INSERT INTO versions (doc_id, user_id, title, content, yjs_state, version, description) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    Number(id),
    userId,
    doc.title,
    doc.content,
    doc.yjs_state,
    nextVersion,
    '回滚前自动保存'
  );

  const MAX_VERSIONS = 50;
  if (nextVersion > MAX_VERSIONS) {
    const minVersionToKeep = nextVersion - MAX_VERSIONS;
    db.prepare(
      'DELETE FROM versions WHERE doc_id = ? AND version < ?'
    ).run(Number(id), minVersionToKeep);
  }

  db.prepare(
    'UPDATE docs SET title = ?, content = ?, yjs_state = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(version.title, version.content, version.yjs_state, Number(id));

  const updatedDoc = db
    .prepare(
      `SELECT d.*, MAX(v.version) as version
       FROM docs d
       LEFT JOIN versions v ON d.id = v.doc_id
       WHERE d.id = ?
       GROUP BY d.id`
    )
    .get(id);
  res.json({ doc: updatedDoc });
});

export default router;
