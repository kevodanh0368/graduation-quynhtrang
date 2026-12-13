import crypto from 'node:crypto';

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  hashHex: string;
}

interface TokenPayload {
  sub: string;
  exp: number;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_WINDOW_MS = 60 * 1000; // 1 minute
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

export function verifyBearerToken(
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

export function isEnvConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD?.trim());
}

export function getAuthStatus(): {
  needsSetup: boolean;
  envConfigured: boolean;
} {
  const envConfigured = isEnvConfigured();
  return {
    needsSetup: !envConfigured && claimedAdmin === null,
    envConfigured,
  };
}

export function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function claimInitialAdmin(
  usernameInput: unknown,
  passwordInput: unknown
):
  | { ok: true; token: string; username: string }
  | { ok: false; status: number; error: string } {
  if (isEnvConfigured() || claimedAdmin !== null) {
    return {
      ok: false,
      status: 409,
      error: 'Tài khoản quản trị đã được thiết lập.',
    };
  }

  const username =
    typeof usernameInput === 'string' ? usernameInput.trim() : '';
  const password = typeof passwordInput === 'string' ? passwordInput : '';

  if (!username || !password) {
    return {
      ok: false,
      status: 400,
      error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
    };
  }
  if (username.length > 64 || password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Thông tin đăng nhập vượt quá độ dài cho phép.',
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasswordScrypt(password, salt);
  claimedAdmin = { username, salt, hashHex };

  return {
    ok: true,
    token: signToken(username),
    username,
  };
}

export function authenticateAdmin(
  usernameInput: unknown,
  passwordInput: unknown
):
  | { ok: true; token: string; username: string }
  | { ok: false; status: number; error: string } {
  const username =
    typeof usernameInput === 'string' ? usernameInput.trim() : '';
  const password = typeof passwordInput === 'string' ? passwordInput : '';

  if (!username || !password) {
    return {
      ok: false,
      status: 400,
      error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
    };
  }

  if (isEnvConfigured()) {
    const expectedUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
    const expectedPass = process.env.ADMIN_PASSWORD as string;
    const userOk = safeEqualStrings(username, expectedUser);
    const passOk = safeEqualStrings(password, expectedPass);
    if (!userOk || !passOk) {
      return {
        ok: false,
        status: 401,
        error: 'Sai tên đăng nhập hoặc mật khẩu.',
      };
    }
    return { ok: true, token: signToken(expectedUser), username: expectedUser };
  }

  if (!claimedAdmin) {
    return {
      ok: false,
      status: 409,
      error: 'Chưa thiết lập tài khoản quản trị lần đầu.',
    };
  }

  const derived = hashPasswordScrypt(password, claimedAdmin.salt);
  const userOk = safeEqualStrings(username, claimedAdmin.username);
  const passOk = crypto.timingSafeEqual(
    Buffer.from(derived, 'hex'),
    Buffer.from(claimedAdmin.hashHex, 'hex')
  );

  if (!userOk || !passOk) {
    return {
      ok: false,
      status: 401,
      error: 'Sai tên đăng nhập hoặc mật khẩu.',
    };
  }

  return {
    ok: true,
    token: signToken(claimedAdmin.username),
    username: claimedAdmin.username,
  };
}
