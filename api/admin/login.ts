import type { IncomingMessage, ServerResponse } from 'node:http';
import { authenticateAdmin, checkRateLimit } from '../../server/auth';

type ApiRequest = IncomingMessage & {
  body?: Record<string, unknown>;
};

export default function handler(req: ApiRequest, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  if (!checkRateLimit(`login:${clientIp}`)) {
    res.statusCode = 429;
    res.end(
      JSON.stringify({
        error: 'Bạn thử đăng nhập quá nhiều lần, vui lòng chờ 1 phút.',
      })
    );
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const result = authenticateAdmin(body.username, body.password);
  if (!result.ok) {
    res.statusCode = result.status;
    res.end(JSON.stringify({ error: result.error }));
    return;
  }

  res.statusCode = 200;
  res.end(JSON.stringify({ token: result.token, username: result.username }));
}
