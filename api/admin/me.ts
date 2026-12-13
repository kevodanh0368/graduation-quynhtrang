import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyBearerToken } from '../../server/auth';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  const verified = verifyBearerToken(req.headers.authorization);
  if (!verified) {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' }));
    return;
  }

  res.statusCode = 200;
  res.end(JSON.stringify({ authenticated: true, username: verified.username }));
}
