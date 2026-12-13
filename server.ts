import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  authenticateAdmin,
  checkRateLimit,
  claimInitialAdmin,
  getAuthStatus,
  verifyBearerToken,
} from './server/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/admin/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  app.post('/api/admin/setup', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`setup:${clientIp}`)) {
      res.status(429).json({ error: 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.' });
      return;
    }
    const { username, password } = (req.body || {}) as Record<string, unknown>;
    const result = claimInitialAdmin(username, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, username: result.username });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`login:${clientIp}`)) {
      res.status(429).json({ error: 'Bạn thử đăng nhập quá nhiều lần, vui lòng chờ 1 phút.' });
      return;
    }
    const { username, password } = (req.body || {}) as Record<string, unknown>;
    const result = authenticateAdmin(username, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, username: result.username });
  });

  app.get('/api/admin/me', (req, res) => {
    const verified = verifyBearerToken(req.headers.authorization);
    if (!verified) {
      res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
      return;
    }
    res.json({ authenticated: true, username: verified.username });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
