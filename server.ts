import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STAFF_AUTH_FILE = path.resolve(DATA_DIR, 'staff-auth.json');
const RESERVATIONS_FILE = path.resolve(DATA_DIR, 'reservations.json');
const DELETED_RESERVATIONS_FILE = path.resolve(DATA_DIR, 'deleted-reservations.json');

if (!STAFF_AUTH_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid staff auth storage path');
}
if (!RESERVATIONS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid reservations storage path');
}
if (!DELETED_RESERVATIONS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid deleted reservations storage path');
}

interface ReservationOptionDetail {
  name: string;
  unitPrice: number;
  count: number;
  subtotal: number;
}

interface StoredReservation {
  id: string;
  ticketNumber: string;
  spotId: string;
  spotName: string;
  customerName: string;
  phone: string;
  date: string;
  slotCategory: 'day' | 'sunset' | 'night';
  timeRange: string;
  adultCount: number;
  childCount: number;
  selectedOption?: string;
  selectedOptionsDetail?: ReservationOptionDetail[];
  totalAmount: number;
  paymentMethod: 'credit_card' | 'paypay' | 'local_pay';
  status: 'valid' | 'used' | 'cancelled';
  bookedAt: string;
  usedAt?: string;
}

interface StaffPasswordRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface StoredStaffAuth {
  global?: StaffPasswordRecord;
  spots: Record<string, StaffPasswordRecord>;
}

interface StaffTokenPayload {
  role: 'staff';
  spotId: string | null;
  iat: number;
  exp: number;
}

interface AuthenticatedStaffRequest extends Request {
  staffPayload?: StaffTokenPayload;
}

const getEnvPasscode = (): string => {
  return process.env.STAFF_ADMIN_PASSCODE?.trim() || '';
};

const isValidPasswordRecord = (v: unknown): v is StaffPasswordRecord => {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<StaffPasswordRecord>;
  return (
    typeof r.salt === 'string' &&
    r.salt.length > 0 &&
    typeof r.hash === 'string' &&
    r.hash.length > 0
  );
};

const readStoredStaffAuth = (): StoredStaffAuth => {
  try {
    if (!fs.existsSync(STAFF_AUTH_FILE)) {
      return { spots: {} };
    }
    const raw = fs.readFileSync(STAFF_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { spots: {} };
    }

    // Legacy flat format migration: { salt, hash, updatedAt }
    if (isValidPasswordRecord(parsed)) {
      return {
        global: {
          salt: parsed.salt,
          hash: parsed.hash,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        },
        spots: {},
      };
    }

    const spotsOut: Record<string, StaffPasswordRecord> = {};
    if (parsed.spots && typeof parsed.spots === 'object') {
      for (const [key, val] of Object.entries(parsed.spots as Record<string, unknown>)) {
        if (isValidPasswordRecord(val)) {
          spotsOut[key] = {
            salt: val.salt,
            hash: val.hash,
            updatedAt: typeof val.updatedAt === 'string' ? val.updatedAt : '',
          };
        }
      }
    }

    const globalRecord = isValidPasswordRecord(parsed.global)
      ? {
          salt: parsed.global.salt,
          hash: parsed.global.hash,
          updatedAt: typeof parsed.global.updatedAt === 'string' ? parsed.global.updatedAt : '',
        }
      : undefined;

    return {
      global: globalRecord,
      spots: spotsOut,
    };
  } catch {
    return { spots: {} };
  }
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

const signStaffToken = (spotId: string | null = null): string => {
  const now = Date.now();
  const payload: StaffTokenPayload = {
    role: 'staff',
    spotId: spotId && spotId.trim() ? spotId.trim() : null,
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
      return {
        role: 'staff',
        spotId: typeof parsed.spotId === 'string' && parsed.spotId.trim() ? parsed.spotId.trim() : null,
        iat: Number(parsed.iat) || 0,
        exp: parsed.exp,
      };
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
  (req as AuthenticatedStaffRequest).staffPayload = payload;
  next();
};

const normalizeSpotId = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 64 ? trimmed : null;
};

const verifyPasswordForScope = async (
  password: string,
  spotId: string | null
): Promise<boolean> => {
  const stored = readStoredStaffAuth();
  if (spotId && stored.spots[spotId]) {
    return verifyScryptPassword(password, stored.spots[spotId].salt, stored.spots[spotId].hash);
  }
  if (stored.global) {
    return verifyScryptPassword(password, stored.global.salt, stored.global.hash);
  }
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return constantTimeEqualString(password, envPasscode);
  }
  return false;
};

const getOffsetJstDateStr = (offsetDays: number = 0): string => {
  const now = new Date();
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  jst.setUTCDate(jst.getUTCDate() + offsetDays);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(jst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatNowJst = (): string => {
  try {
    return new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
  } catch {
    return new Date().toLocaleString('ja-JP');
  }
};

const buildInitialSampleReservations = (): StoredReservation[] => [];

let reservationsCache: StoredReservation[] | null = null;
const sseClients = new Set<Response>();

const writeReservationsAtomic = (list: StoredReservation[]): void => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.resolve(
    DATA_DIR,
    `reservations.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
  );
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary reservations file path');
  }
  fs.writeFileSync(tempFile, JSON.stringify(list, null, 2), { mode: 0o600 });
  fs.renameSync(tempFile, RESERVATIONS_FILE);
};

const loadReservations = (): StoredReservation[] => {
  try {
    if (fs.existsSync(RESERVATIONS_FILE)) {
      const raw = fs.readFileSync(RESERVATIONS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        reservationsCache = parsed as StoredReservation[];
        return reservationsCache;
      }
    }
  } catch {
    // fallback to cache or initial
  }
  if (reservationsCache) {
    return reservationsCache;
  }
  const initial = buildInitialSampleReservations();
  try {
    writeReservationsAtomic(initial);
  } catch {
    // ignore disk error on readonly fs
  }
  reservationsCache = initial;
  return reservationsCache;
};

const saveReservations = (nextList: StoredReservation[]): void => {
  reservationsCache = nextList;
  writeReservationsAtomic(nextList);
};

const loadDeletedReservationIds = (): string[] => {
  try {
    if (fs.existsSync(DELETED_RESERVATIONS_FILE)) {
      const raw = fs.readFileSync(DELETED_RESERVATIONS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string').slice(-500);
      }
    }
  } catch {
    // ignore
  }
  return [];
};

const recordDeletedReservationId = (id: string): void => {
  if (!id) return;
  const current = new Set(loadDeletedReservationIds());
  current.add(id);
  const next = Array.from(current).slice(-500);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tempFile = path.resolve(
      DATA_DIR,
      `deleted-reservations.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
    );
    if (!tempFile.startsWith(DATA_DIR + path.sep)) {
      return;
    }
    fs.writeFileSync(tempFile, JSON.stringify(next, null, 2), { mode: 0o600 });
    fs.renameSync(tempFile, DELETED_RESERVATIONS_FILE);
  } catch {
    // ignore
  }
};

const broadcastReservationsChanged = (): void => {
  const payload = `event: reservations_changed\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
};

const generateUniqueTicketNumber = (existing: StoredReservation[]): string => {
  const usedNumbers = new Set(existing.map((r) => r.ticketNumber));
  for (let attempt = 0; attempt < 25; attempt++) {
    const num = 1000 + crypto.randomInt(9000);
    const candidate = `NCN-${num}`;
    if (!usedNumbers.has(candidate)) {
      return candidate;
    }
  }
  return `NCN-${10000 + crypto.randomInt(90000)}`;
};

const validateReservationPayload = (
  body: unknown
): { ok: true; data: Omit<StoredReservation, 'id' | 'ticketNumber' | 'status' | 'usedAt'> } | { ok: false; error: string } => {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: '予約データが不正です。' };
  }
  const raw = body as Record<string, unknown>;

  const spotId = typeof raw.spotId === 'string' ? raw.spotId.trim() : '';
  const spotName = typeof raw.spotName === 'string' ? raw.spotName.trim() : '';
  const customerName = typeof raw.customerName === 'string' ? raw.customerName.trim() : '';
  const phone = typeof raw.phone === 'string' ? raw.phone.trim() : '';
  const date = typeof raw.date === 'string' ? raw.date.trim() : '';
  const slotCategory = raw.slotCategory;
  const timeRange = typeof raw.timeRange === 'string' ? raw.timeRange.trim() : '';
  const paymentMethod = raw.paymentMethod;

  if (!spotId || spotId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(spotId)) {
    return { ok: false, error: '施設IDが不正です。' };
  }
  if (!spotName || spotName.length > 160) {
    return { ok: false, error: '施設名が不正です。' };
  }
  if (!customerName || customerName.length > 100) {
    return { ok: false, error: '代表者お名前を入力してください。' };
  }
  if (!phone || !/^[0-9+\-() ]{6,24}$/.test(phone)) {
    return { ok: false, error: '電話番号を正しく入力してください。' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: '予約日付の形式が不正です。' };
  }
  if (slotCategory !== 'day' && slotCategory !== 'sunset' && slotCategory !== 'night') {
    return { ok: false, error: '時間帯区分が不正です。' };
  }
  if (!timeRange || timeRange.length > 50) {
    return { ok: false, error: '時間枠を指定してください。' };
  }
  if (
    paymentMethod !== 'credit_card' &&
    paymentMethod !== 'paypay' &&
    paymentMethod !== 'local_pay'
  ) {
    return { ok: false, error: 'お支払い方法が不正です。' };
  }

  const adultCount = Number(raw.adultCount);
  const childCount = Number(raw.childCount);
  if (
    !Number.isInteger(adultCount) ||
    adultCount < 0 ||
    adultCount > 500 ||
    !Number.isInteger(childCount) ||
    childCount < 0 ||
    childCount > 500
  ) {
    return { ok: false, error: '人数は0〜500の整数で指定してください。' };
  }

  const totalGuests = adultCount + childCount;
  if (totalGuests < 1 || totalGuests > 500) {
    return { ok: false, error: '合計人数は1名以上で指定してください。' };
  }

  if (spotId === 'spot-sunmesse' && totalGuests < 15) {
    return {
      ok: false,
      error: 'サンメッセ日南の事前予約は合計15名以上の団体様のみご予約いただけます。',
    };
  }

  const totalAmount = Number(raw.totalAmount);
  if (!Number.isFinite(totalAmount) || totalAmount < 0 || totalAmount > 10_000_000) {
    return { ok: false, error: '合計金額が不正です。' };
  }

  const selectedOption =
    typeof raw.selectedOption === 'string' && raw.selectedOption.trim().length > 0
      ? raw.selectedOption.trim().slice(0, 500)
      : undefined;

  let selectedOptionsDetail: ReservationOptionDetail[] | undefined;
  if (Array.isArray(raw.selectedOptionsDetail)) {
    selectedOptionsDetail = raw.selectedOptionsDetail.slice(0, 20).flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const rec = item as Record<string, unknown>;
      const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 200) : '';
      const unitPrice = Number(rec.unitPrice);
      const count = Number(rec.count);
      const subtotal = Number(rec.subtotal);
      if (
        !name ||
        !Number.isFinite(unitPrice) ||
        !Number.isInteger(count) ||
        count < 0 ||
        !Number.isFinite(subtotal)
      ) {
        return [];
      }
      return [{ name, unitPrice, count, subtotal }];
    });
  }

  const bookedAt =
    typeof raw.bookedAt === 'string' && raw.bookedAt.trim().length > 0
      ? raw.bookedAt.trim().slice(0, 64)
      : formatNowJst();

  return {
    ok: true,
    data: {
      spotId,
      spotName,
      customerName,
      phone,
      date,
      slotCategory,
      timeRange,
      adultCount,
      childCount,
      selectedOption,
      selectedOptionsDetail,
      totalAmount: Math.round(totalAmount),
      paymentMethod,
      bookedAt,
    },
  };
};

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'example.jp',
  'example.co.jp',
  'test.com',
  'test.jp',
  'test.org',
  'test.net',
  'invalid',
  'localhost',
  'sample.com',
  'dummy.com',
  'fake.com',
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'yopmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
]);

const BLOCKED_LOCAL_PARTS = new Set([
  'test',
  'testing',
  'sample',
  'dummy',
  'fake',
  'asdf',
  'qwerty',
  'none',
  'null',
  'user',
  'example',
]);

const resolveMxWithTimeout = async (
  domain: string,
  timeoutMs: number = 4000
): Promise<Array<{ exchange: string; priority: number }>> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error('DNS lookup timeout') as NodeJS.ErrnoException;
          err.code = 'ETIMEOUT';
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

// Simple in-memory rate limit for email domain verification
const emailVerifyAttempts = new Map<string, { count: number; resetAt: number }>();
const checkEmailVerifyRateLimit = (ip: string): boolean => {
  const now = Date.now();
  const entry = emailVerifyAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    emailVerifyAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) {
    return false;
  }
  entry.count += 1;
  return true;
};

async function startServer() {
  loadReservations();
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/auth/verify-email', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkEmailVerifyRateLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: '確認回数が上限を超えました。少し待ってから再度お試しください。',
      });
      return;
    }

    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!rawEmail || rawEmail.length > 254) {
      res.status(400).json({
        ok: false,
        error: '有効なメールアドレスを入力してください。',
      });
      return;
    }

    const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
    if (!emailPattern.test(rawEmail)) {
      res.status(400).json({
        ok: false,
        error: 'メールアドレスの形式が正しくありません（例: user@gmail.com）。',
      });
      return;
    }

    const lower = rawEmail.toLowerCase();
    const atIdx = lower.lastIndexOf('@');
    const localPart = lower.slice(0, atIdx);
    const domain = lower.slice(atIdx + 1);
    const tld = domain.split('.').pop() || '';

    if (
      localPart.length < 2 ||
      localPart.includes('..') ||
      localPart.startsWith('.') ||
      localPart.endsWith('.')
    ) {
      res.status(400).json({
        ok: false,
        error: '実在する有効なメールアドレスを入力してください。',
      });
      return;
    }

    if (
      BLOCKED_LOCAL_PARTS.has(localPart) ||
      /^(.)\1{2,}$/.test(localPart)
    ) {
      res.status(400).json({
        ok: false,
        error: 'テスト用・仮のメールアドレスではログインできません。実際のアカウントを入力してください。',
      });
      return;
    }

    if (
      !/^[a-z]{2,24}$/.test(tld) ||
      tld === 'test' ||
      tld === 'invalid' ||
      tld === 'example' ||
      tld === 'localhost' ||
      BLOCKED_EMAIL_DOMAINS.has(domain)
    ) {
      res.status(400).json({
        ok: false,
        error: 'このドメイン（テスト用・使い捨て等）ではログインできません。実在するアカウントのメールアドレスを入力してください。',
      });
      return;
    }

    try {
      const records = await resolveMxWithTimeout(domain);
      const validMx = records.filter((r) => r.exchange && r.exchange.trim() !== '' && r.exchange !== '.');
      if (validMx.length === 0) {
        res.status(400).json({
          ok: false,
          error: `ドメイン「${domain}」には実在するメールサーバーが見つかりませんでした。正しいメールアドレスを入力してください。`,
        });
        return;
      }

      const isGoogleMailDomain = validMx.some((r) => {
        const ex = r.exchange.toLowerCase();
        return ex.includes('google.com') || ex.includes('googlemail.com');
      });

      res.json({
        ok: true,
        email: rawEmail,
        domain,
        isGoogleMailDomain,
      });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'SERVFAIL') {
        res.status(400).json({
          ok: false,
          error: `ドメイン「${domain}」は存在しないかメールを受信できません。実際に存在するアカウントを入力してください。`,
        });
        return;
      }
      res.status(503).json({
        ok: false,
        error: 'メールサーバーの実在確認に失敗しました。通信環境を確認のうえ再度お試しください。',
      });
    }
  });

  app.get('/api/reservations/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/reservations', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const spotIdFilter =
      typeof req.query.spotId === 'string' ? req.query.spotId.trim() : '';
    const all = loadReservations();
    const list = spotIdFilter ? all.filter((r) => r.spotId === spotIdFilter) : all;
    const deletedIds = loadDeletedReservationIds();
    res.json({ reservations: list, deletedIds });
  });

  app.post('/api/reservations/lookup', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const idsRaw = req.body?.ids;
    if (!Array.isArray(idsRaw)) {
      res.status(400).json({ error: 'ids array is required' });
      return;
    }
    const validIds = idsRaw
      .filter(
        (v): v is string =>
          typeof v === 'string' && /^NCN-[A-Za-z0-9-]{4,40}$/.test(v.trim())
      )
      .slice(0, 50);

    if (validIds.length === 0) {
      res.json({ reservations: [] });
      return;
    }

    const idSet = new Set(validIds);
    const all = loadReservations();
    const matched = all.filter((r) => idSet.has(r.id));
    res.json({ reservations: matched });
  });

  app.post('/api/reservations', (req, res) => {
    try {
      const validated = validateReservationPayload(req.body);
      if ('error' in validated) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const rawBody = req.body as Record<string, unknown>;
      const existing = loadReservations();
      const deletedSet = new Set(loadDeletedReservationIds());

      if (rawBody.preserveId === true && typeof rawBody.id === 'string') {
        const candidateId = rawBody.id.trim();
        if (/^NCN-\d{8}-[A-Za-z0-9]{4,24}$/.test(candidateId)) {
          if (deletedSet.has(candidateId)) {
            res.status(200).json({ deleted: true, reservation: null });
            return;
          }
          const already = existing.find((r) => r.id === candidateId);
          if (already) {
            res.status(200).json({ reservation: already });
            return;
          }
          const rawTicket =
            typeof rawBody.ticketNumber === 'string' &&
            /^NCN-[0-9]{4,6}$/.test(rawBody.ticketNumber.trim()) &&
            !existing.some((r) => r.ticketNumber === rawBody.ticketNumber!.toString().trim())
              ? rawBody.ticketNumber.trim()
              : generateUniqueTicketNumber(existing);
          const preservedStatus =
            rawBody.status === 'used' || rawBody.status === 'cancelled' ? rawBody.status : 'valid';
          const preservedUsedAt =
            typeof rawBody.usedAt === 'string' && rawBody.usedAt.trim()
              ? rawBody.usedAt.trim().slice(0, 64)
              : undefined;

          const restoredReservation: StoredReservation = {
            id: candidateId,
            ticketNumber: rawTicket,
            ...validated.data,
            status: preservedStatus,
            usedAt: preservedUsedAt,
          };

          saveReservations([restoredReservation, ...existing]);
          broadcastReservationsChanged();
          res.status(201).json({ reservation: restoredReservation });
          return;
        }
      }

      const dateCompact = validated.data.date.replace(/-/g, '');
      const id = `NCN-${dateCompact}-${crypto.randomBytes(6).toString('hex')}`;
      const ticketNumber = generateUniqueTicketNumber(existing);

      const newReservation: StoredReservation = {
        id,
        ticketNumber,
        ...validated.data,
        status: 'valid',
      };

      saveReservations([newReservation, ...existing]);
      broadcastReservationsChanged();
      res.status(201).json({ reservation: newReservation });
    } catch {
      res.status(500).json({ error: '予約の保存中にエラーが発生しました。' });
    }
  });

  app.patch('/api/reservations/:id/status', requireStaffAuth, (req, res) => {
    try {
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!targetId || targetId.length > 64) {
        res.status(400).json({ error: '予約IDが不正です。' });
        return;
      }

      const { status, assignedSpotId, paymentMethod, allowCrossSpot } = req.body ?? {};
      if (status !== 'valid' && status !== 'used' && status !== 'cancelled') {
        res.status(400).json({ error: 'ステータス値が不正です。' });
        return;
      }
      if (
        paymentMethod !== undefined &&
        paymentMethod !== 'credit_card' &&
        paymentMethod !== 'paypay' &&
        paymentMethod !== 'local_pay'
      ) {
        res.status(400).json({ error: 'お支払い方法が不正です。' });
        return;
      }

      const list = loadReservations();
      const idx = list.findIndex((r) => r.id === targetId || r.ticketNumber === targetId);
      if (idx === -1) {
        res.status(404).json({ error: '該当する予約チケットが見つかりません。' });
        return;
      }

      const tokenSpotId = (req as AuthenticatedStaffRequest).staffPayload?.spotId || null;
      const effectiveSpotLock =
        allowCrossSpot === true
          ? null
          : tokenSpotId ||
            (typeof assignedSpotId === 'string' && assignedSpotId.trim().length > 0
              ? assignedSpotId.trim()
              : null);
      const target = list[idx];
      if (effectiveSpotLock && target.spotId !== effectiveSpotLock) {
        res.status(403).json({
          error: `他施設（${target.spotName}）のチケットは当施設では受付できません。`,
        });
        return;
      }

      const updated: StoredReservation = {
        ...target,
        status,
        paymentMethod: paymentMethod ?? target.paymentMethod,
        usedAt: status === 'used' ? formatNowJst() : target.usedAt,
      };
      const nextList = [...list];
      nextList[idx] = updated;
      saveReservations(nextList);
      broadcastReservationsChanged();
      res.json({ reservation: updated });
    } catch {
      res.status(500).json({ error: '予約ステータスの更新中にエラーが発生しました。' });
    }
  });

  app.post('/api/reservations/checkin-qr', requireStaffAuth, (req, res) => {
    try {
      const { ticketOrId, assignedSpotId, paymentMethod, fallbackReservation } = req.body ?? {};
      const key = typeof ticketOrId === 'string' ? ticketOrId.trim() : '';
      if (!key || key.length > 64) {
        res.status(400).json({ error: 'チケット番号が不正です。' });
        return;
      }
      if (
        paymentMethod !== undefined &&
        paymentMethod !== 'credit_card' &&
        paymentMethod !== 'paypay' &&
        paymentMethod !== 'local_pay'
      ) {
        res.status(400).json({ error: 'お支払い方法が不正です。' });
        return;
      }

      const list = loadReservations();
      const idx = list.findIndex(
        (r) =>
          r.id.toLowerCase() === key.toLowerCase() ||
          r.ticketNumber.toLowerCase() === key.toLowerCase()
      );

      const tokenSpotId = (req as AuthenticatedStaffRequest).staffPayload?.spotId || null;
      const effectiveSpotLock =
        tokenSpotId ||
        (typeof assignedSpotId === 'string' && assignedSpotId.trim().length > 0
          ? assignedSpotId.trim()
          : null);

      if (idx !== -1) {
        const target = list[idx];
        if (effectiveSpotLock && target.spotId !== effectiveSpotLock) {
          res.status(403).json({
            error: `他施設（${target.spotName}）のチケットは当施設では受付・決済できません。`,
          });
          return;
        }

        const updated: StoredReservation = {
          ...target,
          status: 'used',
          paymentMethod: paymentMethod ?? target.paymentMethod,
          usedAt: formatNowJst(),
        };
        const nextList = [...list];
        nextList[idx] = updated;
        saveReservations(nextList);
        broadcastReservationsChanged();
        res.json({ reservation: updated });
        return;
      }

      if (fallbackReservation && typeof fallbackReservation === 'object') {
        const validated = validateReservationPayload(fallbackReservation);
        if ('error' in validated) {
          res.status(400).json({ error: validated.error });
          return;
        }
        if (effectiveSpotLock && validated.data.spotId !== effectiveSpotLock) {
          res.status(403).json({
            error: `他施設（${validated.data.spotName}）のチケットは当施設では受付・決済できません。`,
          });
          return;
        }
        const rawFallback = fallbackReservation as Record<string, unknown>;
        const rawId =
          typeof rawFallback.id === 'string' && /^NCN-[A-Za-z0-9-]{4,40}$/.test(rawFallback.id)
            ? rawFallback.id
            : `NCN-${validated.data.date.replace(/-/g, '')}-${crypto.randomBytes(6).toString('hex')}`;
        const rawTicket =
          typeof rawFallback.ticketNumber === 'string' &&
          /^NCN-[0-9]{4,6}$/.test(rawFallback.ticketNumber)
            ? rawFallback.ticketNumber
            : generateUniqueTicketNumber(list);

        const createdUsed: StoredReservation = {
          id: rawId,
          ticketNumber: rawTicket,
          ...validated.data,
          paymentMethod: paymentMethod ?? validated.data.paymentMethod,
          status: 'used',
          usedAt: formatNowJst(),
        };
        saveReservations([createdUsed, ...list]);
        broadcastReservationsChanged();
        res.json({ reservation: createdUsed });
        return;
      }

      res.status(404).json({ error: '該当する予約チケットが見つかりません。' });
    } catch {
      res.status(500).json({ error: '受付処理中にエラーが発生しました。' });
    }
  });

  app.delete('/api/reservations/:id', (req, res) => {
    try {
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!targetId || targetId.length > 64) {
        res.status(400).json({ error: '予約IDが不正です。' });
        return;
      }

      const authHeader = req.headers.authorization;
      const isStaff =
        Boolean(authHeader && authHeader.startsWith('Bearer ')) &&
        Boolean(verifyStaffToken(authHeader!.slice('Bearer '.length).trim()));
      const isUnguessableTicketToken = /^NCN-\d{8}-[a-f0-9]{12}$/.test(targetId);

      if (!isStaff && !isUnguessableTicketToken) {
        res.status(401).json({ error: '削除権限がありません。' });
        return;
      }

      const list = loadReservations();
      const filtered = list.filter((r) => r.id !== targetId);
      recordDeletedReservationId(targetId);
      if (filtered.length !== list.length) {
        saveReservations(filtered);
        broadcastReservationsChanged();
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: '予約の取消処理中にエラーが発生しました。' });
    }
  });

  app.get('/api/admin/status', (_req, res) => {
    const usingEnvPasscode = Boolean(getEnvPasscode());
    const stored = readStoredStaffAuth();
    res.json({
      configured: usingEnvPasscode || Boolean(stored.global),
      usingEnvPasscode,
    });
  });

  app.post('/api/admin/setup', async (req, res) => {
    try {
      const usingEnvPasscode = Boolean(getEnvPasscode());
      const existing = readStoredStaffAuth();
      if (usingEnvPasscode || existing.global) {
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
        ...existing,
        global: {
          salt,
          hash,
          updatedAt: new Date().toISOString(),
        },
      });

      const token = signStaffToken(null);
      res.status(201).json({ token, spotId: null });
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

    const { password, spotId } = req.body ?? {};
    if (typeof password !== 'string' || password.length === 0 || password.length > 64) {
      res.status(400).json({ error: 'パスワードを入力してください。' });
      return;
    }

    const normalizedSpotId = normalizeSpotId(spotId);
    const isValid = await verifyPasswordForScope(password, normalizedSpotId);

    if (!isValid) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'パスワードが正しくありません。' });
      return;
    }

    clearAttempts(clientIp);
    const token = signStaffToken(normalizedSpotId);
    res.json({ token, spotId: normalizedSpotId });
  });

  app.post('/api/admin/select-spot', requireStaffAuth, async (req, res) => {
    try {
      const { spotId, password } = req.body ?? {};
      const normalizedSpotId = normalizeSpotId(spotId);
      const staffPayload = (req as AuthenticatedStaffRequest).staffPayload;

      if (!normalizedSpotId) {
        const token = signStaffToken(null);
        res.json({ ok: true, token, spotId: null });
        return;
      }

      const stored = readStoredStaffAuth();
      const customSpotRecord = stored.spots[normalizedSpotId];
      if (customSpotRecord && staffPayload?.spotId !== normalizedSpotId) {
        if (typeof password !== 'string' || password.length === 0) {
          res.status(401).json({
            ok: false,
            requiresPassword: true,
            error: 'この観光スポットには専用パスワードが設定されています。パスワードを入力してください。',
          });
          return;
        }
        const ok = await verifyScryptPassword(
          password,
          customSpotRecord.salt,
          customSpotRecord.hash
        );
        if (!ok) {
          res.status(401).json({
            ok: false,
            requiresPassword: true,
            error: '観光スポットのパスワードが正しくありません。',
          });
          return;
        }
      }

      const token = signStaffToken(normalizedSpotId);
      res.json({ ok: true, token, spotId: normalizedSpotId });
    } catch {
      res.status(500).json({ error: '観光スポットの切り替え中にエラーが発生しました。' });
    }
  });

  app.get('/api/admin/verify', requireStaffAuth, (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/admin/change-password', requireStaffAuth, async (req, res) => {
    try {
      const staffPayload = (req as AuthenticatedStaffRequest).staffPayload;
      const { currentPassword, newPassword, confirmPassword, spotId } = req.body ?? {};
      const targetSpotId = normalizeSpotId(spotId);

      // If caller logged into a specific spot token, they can only change that spot's password
      if (staffPayload?.spotId && targetSpotId !== staffPayload.spotId) {
        res.status(403).json({
          error: '登録中の観光スポット以外のパスワードは変更できません。',
        });
        return;
      }

      if (
        typeof currentPassword !== 'string' ||
        currentPassword.length === 0 ||
        currentPassword.length > 64
      ) {
        res.status(400).json({ error: '現在のパスワードを入力してください。' });
        return;
      }

      const isCurrentValid = await verifyPasswordForScope(currentPassword, targetSpotId);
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
      const stored = readStoredStaffAuth();
      const updatedRecord: StaffPasswordRecord = {
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };

      if (targetSpotId) {
        writeStoredStaffAuth({
          ...stored,
          spots: {
            ...stored.spots,
            [targetSpotId]: updatedRecord,
          },
        });
      } else {
        writeStoredStaffAuth({
          ...stored,
          global: updatedRecord,
        });
      }

      const token = signStaffToken(targetSpotId);
      res.json({ ok: true, token, spotId: targetSpotId });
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
    app.use((req, res) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.status(404).type('text/plain').send('Not Found');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
