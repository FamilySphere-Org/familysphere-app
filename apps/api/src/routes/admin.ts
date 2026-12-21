import { Router } from 'express';
import { z } from 'zod';
import { listRecentAudit, recordAudit } from '../audit.js';
import { requireAdmin, setUserPlan, toPublicUser } from '../auth.js';
import { all, get, type Db } from '../db.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';
import { plansSchema, publicPlan, readPlan, readPlans, writePlans } from '../plans.js';
import { countMessagesSince, windowStart } from '../usageStore.js';

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  plan_id: string;
  locale: string;
  created_at: string;
  messages: number;
}

export function adminRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config, providers } = deps;

  router.use(requireAdmin);

  router.get('/overview', (_req, res) => {
    const since = windowStart();
    const users = get<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM users');
    const admins = get<{ c: number }>(db, "SELECT COUNT(*) AS c FROM users WHERE role = 'admin'");
    const syncRecords = get<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM sync_records');
    res.json({
      users: Number(users?.c ?? 0),
      admins: Number(admins?.c ?? 0),
      messages24h: countMessagesSince(db, since),
      syncRecords: Number(syncRecords?.c ?? 0),
      providers: providers.list(),
      plans: readPlans(db).map(publicPlan),
      audit: listRecentAudit(db, 30),
      billing: { enabled: Boolean(config.stripe) },
      search: { enabled: Boolean(config.tavilyKey) },
    });
  });

  router.get('/plans', (_req, res) => {
    res.json({ plans: readPlans(db) });
  });

  router.put('/plans', (req, res) => {
    const body = z.object({ plans: plansSchema }).parse(req.body);
    const ids = new Set(body.plans.map((plan) => plan.id));
    if (ids.size !== body.plans.length) {
      throw new AppError(400, 'PLAN_IDS_DUPLICATE', 'معرّفات الخطط يجب أن تكون فريدة.');
    }
    if (!body.plans.some((plan) => plan.id === 'free')) {
      throw new AppError(400, 'PLAN_FREE_REQUIRED', 'يجب أن تبقى خطة مجانية بمعرّف free.');
    }
    writePlans(db, body.plans);
    recordAudit(db, {
      userId: req.user!.id,
      actorKey: actorKeyFor(req, config),
      kind: 'admin.plans.update',
      detail: { plans: body.plans.map((plan) => plan.id) },
    });
    res.json({ plans: readPlans(db) });
  });

  router.get('/users', (_req, res) => {
    const rows = all<AdminUserRow>(
      db,
      `SELECT u.id, u.email, u.name, u.role, u.plan_id, u.locale, u.created_at,
              (SELECT COUNT(*) FROM usage_events e WHERE e.user_id = u.id AND e.kind = 'chat') AS messages
         FROM users u
        ORDER BY u.created_at DESC
        LIMIT 200`,
    );
    res.json({
      users: rows.map((row) => ({
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        planId: row.plan_id,
        locale: row.locale,
        createdAt: row.created_at,
        messages: Number(row.messages),
      })),
    });
  });

  router.post('/users/:id/plan', (req, res) => {
    const id = String(req.params.id);
    const body = z.object({ planId: z.string().min(1).max(32) }).parse(req.body);
    const plan = readPlan(db, body.planId);
    if (plan.id !== body.planId) {
      throw new AppError(400, 'PLAN_UNKNOWN', 'الخطة المطلوبة غير موجودة.');
    }
    const user = get<{ id: string }>(db, 'SELECT id FROM users WHERE id = ?', id);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'المستخدم غير موجود.');
    setUserPlan(db, id, body.planId);
    recordAudit(db, {
      userId: req.user!.id,
      actorKey: actorKeyFor(req, config),
      kind: 'admin.user.plan',
      detail: { targetUser: id, planId: body.planId },
    });
    res.json({ ok: true });
  });

  router.get('/users/:id', (req, res) => {
    const id = String(req.params.id);
    const row = get<AdminUserRow>(
      db,
      `SELECT u.id, u.email, u.name, u.role, u.plan_id, u.locale, u.created_at,
              (SELECT COUNT(*) FROM usage_events e WHERE e.user_id = u.id AND e.kind = 'chat') AS messages
         FROM users u WHERE u.id = ?`,
      id,
    );
    if (!row) throw new AppError(404, 'USER_NOT_FOUND', 'المستخدم غير موجود.');
    res.json({
      user: {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        planId: row.plan_id,
        locale: row.locale,
        createdAt: row.created_at,
        messages: Number(row.messages),
      },
    });
  });

  router.get('/audit', (req, res) => {
    const limit = z.coerce.number().int().min(1).max(500).default(100).parse(req.query.limit ?? 100);
    res.json({ entries: listRecentAudit(db, limit) });
  });

  return router;
}

export function adminUserCount(db: Db): number {
  return Number(get<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM users')?.c ?? 0);
}

export function publicUserForAdmin(user: Parameters<typeof toPublicUser>[0]) {
  return toPublicUser(user);
}
