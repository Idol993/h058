import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import db from '../db/sqlite';

const router = Router();

router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const users = db
    .prepare(
      'SELECT id, username, display_name, avatar FROM users ORDER BY id ASC'
    )
    .all();

  res.json({ users });
});

export default router;
