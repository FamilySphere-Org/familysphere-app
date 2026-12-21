import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth.js';
import { listAuditForUser } from '../audit.js';
import type { AppDeps } from '../deps.js';
import { actorKeyFor } from '../ip.js';
import { publicPlan, readPlan } from '../plans.js';
import { usageSeries, usageToday } from '../usageStore.js';

export function usageRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config } = deps;

  router.get('/', (req, res) => {
    const plan = readPlan(db, req.user?.planId);
    const actorKey = actorKeyFor(req, config);
    const days = z.coerce.number().int().min(1).max(30).default(7).parse(req.query.days ?? 7);
    res.json({
      plan: publicPlan(plan),
      usage: usageToday(db, actorKey),
      series: usageSeries(db, actorKey, days),
      anonymous: !req.user,
      window: '24h',
    });
  });

  router.get('/audit', requireAuth, (req, res) => {
    const limit = z.coerce.number().int().min(1).max(200).default(50).parse(req.query.limit ?? 50);
    res.json({ entries: listAuditForUser(db, req.user!.id, limit) });
  });

  return router;
}
