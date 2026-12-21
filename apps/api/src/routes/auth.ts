import { Router } from 'express';
import { z } from 'zod';
import {
  authenticate,
  changePassword,
  clearSession,
  createUser,
  deleteUser,
  issueSession,
  requireAuth,
  toPublicUser,
  updateUserProfile,
} from '../auth.js';
import { listAuditForUser, recordAudit } from '../audit.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';
import { all, get } from '../db.js';

const emailSchema = z.string().trim().toLowerCase().email('بريد إلكتروني غير صالح').max(200);
const passwordSchema = z
  .string()
  .min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل')
  .max(200, 'كلمة المرور طويلة جدًا');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'الاسم قصير جدًا').max(60, 'الاسم طويل جدًا'),
  email: emailSchema,
  password: passwordSchema,
  locale: z.enum(['ar', 'en']).optional(),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'أدخل كلمة المرور').max(200),
});

export function authRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config, limits } = deps;

  router.post('/register', limits.auth, (req, res) => {
    const input = registerSchema.parse(req.body);
    const user = createUser(db, config, input);
    issueSession(res, req, config, user);
    recordAudit(db, {
      userId: user.id,
      actorKey: actorKeyFor(req, config),
      kind: 'auth.register',
      detail: { role: user.role },
    });
    res.status(201).json({ user: toPublicUser(user) });
  });

  router.post('/login', limits.auth, (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = authenticate(db, input.email, input.password);
    issueSession(res, req, config, user);
    recordAudit(db, {
      userId: user.id,
      actorKey: actorKeyFor(req, config),
      kind: 'auth.login',
      detail: {},
    });
    res.json({ user: toPublicUser(user) });
  });

  router.post('/logout', (req, res) => {
    clearSession(res, config);
    res.json({ ok: true });
  });

  router.get('/me', (req, res) => {
    res.json({ user: req.user ?? null });
  });

  router.patch('/me', requireAuth, (req, res) => {
    const input = z
      .object({ name: z.string().trim().min(2).max(60).optional(), locale: z.enum(['ar', 'en']).optional() })
      .parse(req.body);
    const updated = updateUserProfile(db, req.user!.id, input);
    recordAudit(db, {
      userId: updated.id,
      actorKey: actorKeyFor(req, config),
      kind: 'me.update',
      detail: { fields: Object.keys(input) },
    });
    res.json({ user: toPublicUser(updated) });
  });

  router.post('/me/password', requireAuth, (req, res) => {
    const input = z
      .object({
        currentPassword: z.string().min(1).max(200),
        nextPassword: passwordSchema,
      })
      .parse(req.body);
    changePassword(db, req.user!.id, input.currentPassword, input.nextPassword);
    recordAudit(db, {
      userId: req.user!.id,
      actorKey: actorKeyFor(req, config),
      kind: 'me.password',
      detail: {},
    });
    res.json({ ok: true });
  });

  router.delete('/me', requireAuth, (req, res) => {
    const input = z.object({ confirm: z.literal('DELETE') }).parse(req.body);
    if (input.confirm !== 'DELETE') throw new AppError(400, 'CONFIRM_REQUIRED', 'التأكيد مطلوب.');
    const userId = req.user!.id;
    recordAudit(db, {
      userId,
      actorKey: actorKeyFor(req, config),
      kind: 'me.delete',
      detail: {},
    });
    deleteUser(db, userId);
    clearSession(res, config);
    res.json({ ok: true });
  });

  router.get('/me/export', requireAuth, (req, res) => {
    const userId = req.user!.id;
    const rows = all<{ collection: string; record_id: string; data: string; updated_at: number; deleted: number }>(
      db,
      'SELECT collection, record_id, data, updated_at, deleted FROM sync_records WHERE user_id = ?',
      userId,
    );
    const records = rows.map((row) => ({
      collection: row.collection,
      id: row.record_id,
      updatedAt: Number(row.updated_at),
      deleted: Boolean(row.deleted),
      data: safeParse(row.data),
    }));
    const usage = get<{ c: number }>(
      db,
      'SELECT COUNT(*) AS c FROM usage_events WHERE user_id = ?',
      userId,
    );
    res.json({
      user: req.user,
      exportedAt: new Date().toISOString(),
      records,
      usageEvents: Number(usage?.c ?? 0),
      audit: listAuditForUser(db, userId, 200),
    });
  });

  return router;
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
