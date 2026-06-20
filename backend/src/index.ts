import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import authRouter from './middleware/auth';
import docsRouter from './routes/docs';
import foldersRouter from './routes/folders';
import commentsRouter from './routes/comments';
import searchRouter from './routes/search';
import usersRouter from './routes/users';
import { initCollaboration, notificationsRouter } from './websocket/collab';
import { initDb } from './db/sqlite';

async function start() {
  await initDb();

  const app = express();
  const server = http.createServer(app);
  const PORT = process.env.PORT || 3001;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'H058 协作文档后端服务运行正常' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/docs', docsRouter);
  app.use('/api/folders', foldersRouter);
  app.use('/api/comments', commentsRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/notifications', notificationsRouter);

  app.use((req, res) => {
    res.status(404).json({ error: '接口不存在' });
  });

  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('服务器错误:', err);
    res.status(500).json({ error: '服务器内部错误', message: err.message });
  });

  initCollaboration(server);

  server.listen(PORT, () => {
    console.log(`H058 后端服务已启动`);
    console.log(`HTTP 服务: http://localhost:${PORT}`);
    console.log(`WebSocket 服务: ws://localhost:${PORT}`);
    console.log(`健康检查: http://localhost:${PORT}/api/health`);
    console.log('');
    console.log('测试用户:');
    console.log('  user1 / 123456');
    console.log('  user2 / 123456');
    console.log('  user3 / 123456');
  });
}

start().catch((err) => {
  console.error('启动失败:', err);
  process.exit(1);
});

export default start;
