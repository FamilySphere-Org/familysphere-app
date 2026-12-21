import type { Config } from './config.js';
import type { Db } from './db.js';
import type { RateLimits } from './limits.js';
import type { ProviderRegistry } from './providers/registry.js';

export interface AppDeps {
  config: Config;
  db: Db;
  providers: ProviderRegistry;
  limits: RateLimits;
}
