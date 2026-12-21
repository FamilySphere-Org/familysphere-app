import { Router } from 'express';
import type { RequestHandler } from 'express';
import type { AppDeps } from '../deps.js';
import { get } from '../db.js';
import { publicPlan, readPlans } from '../plans.js';

const VERSION = '1.0.0';

export function metaRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config, providers } = deps;

  router.get('/meta', (_req, res) => {
    const plans = readPlans(db);
    res.json({
      appName: 'رِفد',
      appNameEn: 'Rifd',
      version: VERSION,
      providers: providers.list().map((provider) => ({
        id: provider.id,
        name: provider.name,
        kind: provider.kind,
        configured: provider.configured,
        verified: provider.verified,
        models: provider.models,
        envVar: provider.envVar,
      })),
      plans: plans.map(publicPlan),
      billing: {
        enabled: Boolean(config.stripe),
        testMode: true,
        priceConfigured: plans.some((plan) => Boolean(plan.price.stripePriceId)),
      },
      search: { enabled: Boolean(config.tavilyKey) },
      registrationOpen: true,
      demoProvider: config.demoProvider,
    });
  });

  return router;
}

export function healthHandler(db: AppDeps['db']): RequestHandler {
  return (_req, res) => {
    try {
      get<{ ok: number }>(db, 'SELECT 1 AS ok');
      res.json({ ok: true, version: VERSION, time: new Date().toISOString(), database: 'ok' });
    } catch {
      res.status(503).json({ ok: false, version: VERSION, database: 'unavailable' });
    }
  };
}
