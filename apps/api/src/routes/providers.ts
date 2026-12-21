import { Router } from 'express';
import { recordAudit } from '../audit.js';
import { requireAdmin } from '../auth.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';

export function providerRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config, providers } = deps;

  router.get('/', (_req, res) => {
    res.json({
      providers: providers.list(),
      defaultProviderId: providers.defaultProvider()?.id ?? null,
      search: { enabled: Boolean(config.tavilyKey) },
    });
  });

  router.post('/:id/test', requireAdmin, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const result = await providers.test(id);
      recordAudit(db, {
        userId: req.user!.id,
        actorKey: actorKeyFor(req, config),
        kind: 'provider.test',
        detail: { provider: id, ok: result.ok, latencyMs: result.latencyMs, model: result.model },
      });
      res.json(result);
    } catch (error) {
      if (error instanceof AppError) {
        recordAudit(db, {
          userId: req.user?.id ?? null,
          actorKey: actorKeyFor(req, config),
          kind: 'provider.test',
          detail: { provider: String(req.params.id), ok: false },
        });
      }
      next(error);
    }
  });

  return router;
}
