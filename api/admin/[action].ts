import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  hashHex: string;
}

interface TokenPayload {
  sub: string;
  exp: number;
}

type VercelRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 12;

const fallbackSigningKey = crypto.randomBytes(32).toString('hex');
let claimedAdmin: ClaimedAdminRecord | null = null;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getSigningKey(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  const adminPass = process.env.ADMIN_PASSWORD?.trim();
  if (adminPass) {
    return crypto
      .createHmac('sha256', 'ky-yeu-admin-session-key-v1')
      .update(adminPass)
      .digest('hex');
  }
  return fallbackSigningKey;
}

function safeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function signToken(username: string): string {
  const payload: TokenPayload = {
    sub: username,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyBearerToken(
  authHeader?: string | string[]
): { username: string } | null {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encodedPayload)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (
    sigBufA.length !== sigBufB.length ||
    !crypto.timingSafeEqual(sigBufA, sigBufB)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<TokenPayload>;
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return { username: parsed.sub };
  } catch {
    return null;
  }
}

function isEnvConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD?.trim());
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

async function readJsonBody(
  req: VercelRequest
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      return JSON.parse(req.body.toString('utf8')) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    total += buf.length;
    if (total > 16 * 1024) break;
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<
      string,
      unknown
    >;
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function getAction(req: VercelRequest): string {
  const q = req.query?.action;
  if (typeof q === 'string' && q) return q;
  if (Array.isArray(q) && q[0]) return q[0];
  try {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    const parts = pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return '';
  }
}

function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(',')[0]
    ?.trim();
  return first || req.socket?.remoteAddress || 'unknown';
}

export default async function handler(
  req: VercelRequest,
  res: ServerResponse
): Promise<void> {
  const action = getAction(req);
  const method = (req.method || 'GET').toUpperCase();

  if (action === 'status' && method === 'GET') {
    const envConfigured = isEnvConfigured();
    sendJson(res, 200, {
      needsSetup: !envConfigured && claimedAdmin === null,
      envConfigured,
    });
    return;
  }

  if (action === 'me' && method === 'GET') {
    const verified = verifyBearerToken(req.headers.authorization);
    if (!verified) {
      sendJson(res, 401, {
        error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
      });
      return;
    }
    sendJson(res, 200, { authenticated: true, username: verified.username });
    return;
  }

  if (action === 'setup' && method === 'POST') {
    if (!checkRateLimit(`setup:${getClientIp(req)}`)) {
      sendJson(res, 429, {
        error: 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.',
      });
      return;
    }
    if (isEnvConfigured() || claimedAdmin !== null) {
      sendJson(res, 409, { error: 'Tài khoản quản trị đã được thiết lập.' });
      return;
    }
    const body = await readJsonBody(req);
    const username =
      typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password) {
      sendJson(res, 400, {
        error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
      });
      return;
    }
    if (username.length > 64 || password.length > 128) {
      sendJson(res, 400, {
        error: 'Thông tin đăng nhập vượt quá độ dài cho phép.',
      });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(password, salt);
    claimedAdmin = { username, salt, hashHex };
    sendJson(res, 200, { token: signToken(username), username });
    return;
  }

  if (action === 'login' && method === 'POST') {
    if (!checkRateLimit(`login:${getClientIp(req)}`)) {
      sendJson(res, 429, {
        error: 'Bạn thử đăng nhập quá nhiều lần, vui lòng chờ 1 phút.',
      });
      return;
    }
    const body = await readJsonBody(req);
    const username =
      typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password) {
      sendJson(res, 400, {
        error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
      });
      return;
    }

    if (isEnvConfigured()) {
      const expectedUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
      const expectedPass = process.env.ADMIN_PASSWORD as string;
      if (
        !safeEqualStrings(username, expectedUser) ||
        !safeEqualStrings(password, expectedPass)
      ) {
        sendJson(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu.' });
        return;
      }
      sendJson(res, 200, {
        token: signToken(expectedUser),
        username: expectedUser,
      });
      return;
    }

    if (!claimedAdmin) {
      sendJson(res, 409, {
        error:
          'Chưa thiết lập tài khoản quản trị. Hãy thêm biến ADMIN_USERNAME và ADMIN_PASSWORD trên Vercel hoặc tải lại trang để thiết lập.',
      });
      return;
    }

    const derived = hashPasswordScrypt(password, claimedAdmin.salt);
    const userOk = safeEqualStrings(username, claimedAdmin.username);
    const passOk = crypto.timingSafeEqual(
      Buffer.from(derived, 'hex'),
      Buffer.from(claimedAdmin.hashHex, 'hex')
    );
    if (!userOk || !passOk) {
      sendJson(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu.' });
      return;
    }
    sendJson(res, 200, {
      token: signToken(claimedAdmin.username),
      username: claimedAdmin.username,
    });
    return;
  }

  sendJson(res, 404, { error: 'Không tìm thấy API quản trị.' });
}
