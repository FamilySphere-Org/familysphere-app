import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { attachUser, csrfGuard } from './auth.js';
import { loadConfig, type Config } from './config.js';
import { openDatabase, type Db } from './db.js';
import type { AppDeps } from './deps.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { buildRateLimits, type RateLimits } from './limits.js';
import { ProviderRegistry } from './providers/registry.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { billingRoutes, billingWebhookHandler } from './routes/billing.js';
import { chatRoutes } from './routes/chat.js';
import { fileRoutes } from './routes/files.js';
import { healthHandler, metaRoutes } from './routes/meta.js';
import { providerRoutes } from './routes/providers.js';
import { syncRoutes } from './routes/sync.js';
import { usageRoutes } from './routes/usage.js';

export interface BuildAppOptions {
  config?: Config;
  db?: Db;
  providers?: ProviderRegistry;
  limits?: RateLimits;
}

export function buildApp(options: BuildAppOptions = {}): Express {
  const config = options.config ?? loadConfig();
  const db = options.db ?? openDatabase(config.dbPath);
  const providers = options.providers ?? new ProviderRegistry(config);
  const limits = options.limits ?? buildRateLimits(config);
  const deps: AppDeps = { config, db, providers, limits };

  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  if (config.corsOrigin) {
    app.use(
      cors({
        origin: config.corsOrigin.split(',').map((origin) => origin.trim()),
        credentials: true,
      }),
    );
  }

  // مسار Stripe يحتاج الجسم الخام للتحقق من التوقيع، لذا يُسجَّل قبل express.json.
  app.post('/api/billing/webhook', express.raw({ type: 'application/json', limit: '1mb' }), billingWebhookHandler(deps));

  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());
  app.use(attachUser(db, config));
  app.use(csrfGuard);

  app.get('/api/health', healthHandler(db));
  app.use('/api', limits.global);

  app.use('/api/auth', authRoutes(deps));
  app.use('/api', chatRoutes(deps));
  app.use('/api/providers', providerRoutes(deps));
  app.use('/api/sync', syncRoutes(deps));
  app.use('/api/usage', usageRoutes(deps));
  app.use('/api/files', fileRoutes(deps));
  app.use('/api/admin', adminRoutes(deps));
  app.use('/api/billing', billingRoutes(deps));
  app.use('/api', metaRoutes(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
