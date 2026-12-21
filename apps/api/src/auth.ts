import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import type { Config } from './config.js';
import { all, get, run, type Db } from './db.js';
import { AppError } from './errors.js';
import type { Locale, PublicUser, Role, UserRecord } from './types.js';

const SESSION_DAYS = 7;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export function toPublicUser(row: UserRecord): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    planId: row.plan_id,
    locale: row.locale,
    createdAt: row.created_at,
  };
}

export function findUserByEmail(db: Db, email: string): UserRecord | undefined {
  return get<UserRecord>(db, 'SELECT * FROM users WHERE email = ?', email.trim().toLowerCase());
}

export function findUserById(db: Db, id: string): UserRecord | undefined {
  return get<UserRecord>(db, 'SELECT * FROM users WHERE id = ?', id);
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  locale?: Locale;
}

export function createUser(db: Db, config: Config, input: RegisterInput): UserRecord {
  const email = input.email.trim().toLowerCase();
  if (findUserByEmail(db, email)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'هذا البريد مسجَّل بالفعل. جرّب تسجيل الدخول.');
  }
  const admins = get<{ c: number }>(db, "SELECT COUNT(*) AS c FROM users WHERE role = 'admin'");
  const isAdmin = config.adminEmail
    ? email === config.adminEmail
    : Number(admins?.c ?? 0) === 0;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  run(
    db,
    `INSERT INTO users (id, email, name, password_hash, role, plan_id, locale, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'free', ?, ?, ?)`,
    id,
    email,
    input.name.trim(),
    hashPassword(input.password),
    isAdmin ? 'admin' : 'user',
    input.locale ?? 'ar',
    now,
    now,
  );
  const created = findUserById(db, id);
  if (!created) throw new AppError(500, 'USER_CREATE_FAILED', 'تعذّر إنشاء الحساب.');
  return created;
}

export function authenticate(db: Db, email: string, password: string): UserRecord {
  const user = findUserByEmail(db, email);
  // نقارن دائمًا لتفادي كشف وجود البريد من فرق التوقيت.
  const hash = user?.password_hash ?? 'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);
  const ok = verifyPassword(password, hash);
  if (!user || !ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }
  return user;
}

export function updateUserProfile(
  db: Db,
  userId: string,
  input: { name?: string; locale?: Locale },
): UserRecord {
  const user = findUserById(db, userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'الحساب غير موجود.');
  run(
    db,
    'UPDATE users SET name = ?, locale = ?, updated_at = ? WHERE id = ?',
    input.name?.trim() || user.name,
    input.locale ?? user.locale,
    new Date().toISOString(),
    userId,
  );
  return findUserById(db, userId)!;
}

export function changePassword(db: Db, userId: string, currentPassword: string, nextPassword: string): void {
  const user = findUserById(db, userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'الحساب غير موجود.');
  if (!verifyPassword(currentPassword, user.password_hash)) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'كلمة المرور الحالية غير صحيحة.');
  }
  run(
    db,
    'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    hashPassword(nextPassword),
    new Date().toISOString(),
    userId,
  );
}

export function deleteUser(db: Db, userId: string): void {
  run(db, 'DELETE FROM sync_records WHERE user_id = ?', userId);
  run(db, 'DELETE FROM users WHERE id = ?', userId);
}

export function setUserPlan(db: Db, userId: string, planId: string): void {
  run(
    db,
    'UPDATE users SET plan_id = ?, updated_at = ? WHERE id = ?',
    planId,
    new Date().toISOString(),
    userId,
  );
}

export function setUserRole(db: Db, userId: string, role: Role): void {
  run(db, 'UPDATE users SET role = ?, updated_at = ? WHERE id = ?', role, new Date().toISOString(), userId);
}

function cookieOptions(config: Config, req: Request): CookieOptions {
  const secure =
    config.cookieSecure === 'always' ? true : config.cookieSecure === 'never' ? false : req.secure;
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function issueSession(res: Response, req: Request, config: Config, user: UserRecord): void {
  const token = jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: user.id,
    expiresIn: `${SESSION_DAYS}d`,
    issuer: 'rifd',
  });
  res.cookie(config.cookieName, token, cookieOptions(config, req));
}

export function clearSession(res: Response, config: Config): void {
  res.clearCookie(config.cookieName, { path: '/' });
}

export function attachUser(db: Db, config: Config): RequestHandler {
  return (req, _res, next) => {
    const token = (req.cookies as Record<string, string> | undefined)?.[config.cookieName];
    if (token) {
      try {
        const payload = jwt.verify(token, config.jwtSecret, { issuer: 'rifd' });
        const subject = typeof payload === 'string' ? null : payload.sub;
        if (subject) {
          const row = findUserById(db, String(subject));
          if (row) req.user = toPublicUser(row);
        }
      } catch {
        // جلسة منتهية أو غير صالحة: نكمل كزائر.
      }
    }
    next();
  };
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new AppError(401, 'AUTH_REQUIRED', 'هذا الإجراء يتطلب تسجيل الدخول.'));
    return;
  }
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new AppError(401, 'AUTH_REQUIRED', 'هذا الإجراء يتطلب تسجيل الدخول.'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new AppError(403, 'ADMIN_REQUIRED', 'هذه الصفحة متاحة لمدير النظام فقط.'));
    return;
  }
  next();
};

/** يمنع الطلبات المتغيّرة القادمة من مواقع أخرى (حماية إضافية مع الكوكي). */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  if (req.path === '/api/billing/webhook') {
    next();
    return;
  }
  if (req.get('x-rifd-client') !== 'web') {
    next(new AppError(403, 'CSRF_REQUIRED', 'طلب غير موثوق: الترويسة المطلوبة غير موجودة.'));
    return;
  }
  next();
};

export function countUsers(db: Db): number {
  return Number(get<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM users')?.c ?? 0);
}

export function listUsers(db: Db, limit = 100): UserRecord[] {
  return all<UserRecord>(db, 'SELECT * FROM users ORDER BY created_at DESC LIMIT ?', limit);
}
