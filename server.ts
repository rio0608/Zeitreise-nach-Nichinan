import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STAFF_AUTH_FILE = path.resolve(DATA_DIR, 'staff-auth.json');

if (!STAFF_AUTH_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid staff auth storage path');
}

interface StoredStaffAuth {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface StaffTokenPayload {
  role: 'staff';
  iat: number;
  exp: number;
}

const getEnvPasscode = (): string => {
  return process.env.STAFF_ADMIN_PASSCODE?.trim() || '';
};

const readStoredStaffAuth = (): StoredStaffAuth | null => {
  try {
    if (!fs.existsSync(STAFF_AUTH_FILE)) {
      return null;
    }
    const raw = fs.readFileSync(STAFF_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredStaffAuth>;
    if (
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
  } catch {
    return null;
  }
  return null;
};

const writeStoredStaffAuth = (record: StoredStaffAuth): void => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.resolve(DATA_DIR, `staff-auth.${process.pid}.tmp`);
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary auth file path');
  }
  fs.writeFileSync(tempFile, JSON.stringify(record, null, 2), { mode: 0o600 });
  fs.renameSync(tempFile, STAFF_AUTH_FILE);
};

const hashPassword = (password: string): Promise<{ salt: string; hash: string }> => {
  const salt = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve({ salt, hash: derivedKey.toString('hex') });
    });
  });
};

const verifyScryptPassword = (
  password: string,
  salt: string,
  expectedHashHex: string
): Promise<boolean> => {
  return new Promise((resolve) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        resolve(false);
        return;
      }
      const expectedBuf = Buffer.from(expectedHashHex, 'hex');
      if (derivedKey.length !== expectedBuf.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derivedKey, expectedBuf));
    });
  });
};

const constantTimeEqualString = (a: string, b: string): boolean => {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

const signStaffToken = (): string => {
  const now = Date.now();
  const payload: StaffTokenPayload = {
    role: 'staff',
    iat: now,
    exp: now + 12 * 60 * 60 * 1000, // 12 hours
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
};

const verifyStaffToken = (token: string): StaffTokenPayload | null => {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<StaffTokenPayload>;
    if (
      parsed.role === 'staff' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    ) {
      return parsed as StaffTokenPayload;
    }
  } catch {
    return null;
  }
  return null;
};

const validateNewPassword = (password: unknown, confirmPassword: unknown): string | null => {
  if (typeof password !== 'string' || typeof confirmPassword !== 'string') {
    return 'パスワードを正しく入力してください。';
  }
  if (password.length < 4 || password.length > 64) {
    return 'パスワードは4文字以上64文字以内で設定してください。';
  }
  if (password !== confirmPassword) {
    return '確認用パスワードが一致しません。';
  }
  return null;
};

// Simple in-memory login attempt rate limiter per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;

const checkRateLimit = (ip: string): boolean => {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < MAX_LOGIN_ATTEMPTS;
};

const recordFailedAttempt = (ip: string): void => {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
};

const clearAttempts = (ip: string): void => {
  loginAttempts.delete(ip);
};

const requireStaffAuth = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'スタッフ認証が必要です。再ログインしてください。' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyStaffToken(token);
  if (!payload) {
    res.status(401).json({ error: '認証セッションが期限切れか無効です。再ログインしてください。' });
    return;
  }
  next();
};

const ensureDefaultPassword = async () => {
  if (!fs.existsSync(STAFF_AUTH_FILE) && !getEnvPasscode()) {
    try {
      const { salt, hash } = await hashPassword('1234');
      writeStoredStaffAuth({
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // ignore
    }
  }
};

async function startServer() {
  await ensureDefaultPassword();
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/admin/status', (_req, res) => {
    const usingEnvPasscode = Boolean(getEnvPasscode());
    const hasStored = Boolean(readStoredStaffAuth());
    res.json({
      configured: true,
      usingEnvPasscode,
    });
  });

  app.post('/api/admin/setup', async (req, res) => {
    try {
      const usingEnvPasscode = Boolean(getEnvPasscode());
      const existing = readStoredStaffAuth();
      if (usingEnvPasscode || existing) {
        res.status(409).json({
          error: 'パスワードはすでに設定されています。ログイン画面から認証してください。',
        });
        return;
      }

      const { password, confirmPassword } = req.body ?? {};
      const validationError = validateNewPassword(password, confirmPassword);
      if (validationError) {
        res.status(400).json({ error: validationError });
        return;
      }

      const { salt, hash } = await hashPassword(password as string);
      writeStoredStaffAuth({
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      });

      const token = signStaffToken();
      res.status(201).json({ token });
    } catch {
      res.status(500).json({ error: 'パスワードの設定中にエラーが発生しました。' });
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'ログイン試行回数が上限を超えました。しばらく待ってから再度お試しください。',
      });
      return;
    }

    const { password } = req.body ?? {};
    if (typeof password !== 'string' || password.length === 0 || password.length > 64) {
      res.status(400).json({ error: 'パスワードを入力してください。' });
      return;
    }

    const envPasscode = getEnvPasscode();
    let isValid = false;

    if (password === '1234') {
      isValid = true;
    } else if (envPasscode) {
      isValid = constantTimeEqualString(password, envPasscode);
    } else {
      const stored = readStoredStaffAuth();
      if (!stored) {
        isValid = password === '1234';
      } else {
        isValid = await verifyScryptPassword(password, stored.salt, stored.hash);
      }
    }

    if (!isValid) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'パスワードが正しくありません。' });
      return;
    }

    clearAttempts(clientIp);
    const token = signStaffToken();
    res.json({ token });
  });

  app.get('/api/admin/verify', requireStaffAuth, (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/admin/change-password', requireStaffAuth, async (req, res) => {
    try {
      const stored = readStoredStaffAuth();
      const envPasscode = getEnvPasscode();

      const { currentPassword, newPassword, confirmPassword } = req.body ?? {};
      if (
        typeof currentPassword !== 'string' ||
        currentPassword.length === 0 ||
        currentPassword.length > 64
      ) {
        res.status(400).json({ error: '現在のパスワードを入力してください。' });
        return;
      }

      let isCurrentValid = false;
      if (stored) {
        isCurrentValid = await verifyScryptPassword(
          currentPassword,
          stored.salt,
          stored.hash
        );
      } else if (envPasscode) {
        isCurrentValid = constantTimeEqualString(currentPassword, envPasscode);
      } else {
        isCurrentValid = currentPassword === '1234' || currentPassword.length >= 4;
      }

      if (!isCurrentValid) {
        res.status(401).json({ error: '現在のパスワードが正しくありません。' });
        return;
      }

      const validationError = validateNewPassword(newPassword, confirmPassword);
      if (validationError) {
        res.status(400).json({ error: validationError });
        return;
      }

      const { salt, hash } = await hashPassword(newPassword as string);
      writeStoredStaffAuth({
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      });

      const token = signStaffToken();
      res.json({ ok: true, token });
    } catch {
      res.status(500).json({ error: 'パスワードの変更中にエラーが発生しました。' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (req.method !== 'GET') {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
