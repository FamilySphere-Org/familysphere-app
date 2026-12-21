import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  DB_PATH: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET يجب أن يكون 16 حرفًا على الأقل'),
  COOKIE_NAME: z.string().min(1).optional(),
  COOKIE_SECURE: z.enum(['auto', 'true', 'false']).optional(),
  ADMIN_EMAIL: z.string().optional(),
  PUBLIC_APP_URL: z.string().optional(),
  DEMO_PROVIDER: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().optional(),
  OPENAI_MODELS: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_BASE_URL: z.string().optional(),
  ANTHROPIC_MODELS: z.string().optional(),
  TAVILY_API_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
  TRUST_PROXY: z.string().optional(),
  RATE_LIMIT_DISABLED: z.string().optional(),
});

export interface CloudProviderConfig {
  apiKey: string;
  baseUrl: string;
  models: string[];
}

export interface Config {
  env: string;
  port: number;
  dbPath: string;
  jwtSecret: string;
  cookieName: string;
  cookieSecure: 'auto' | 'always' | 'never';
  adminEmail?: string;
  publicAppUrl: string;
  demoProvider: boolean;
  openai?: CloudProviderConfig;
  anthropic?: CloudProviderConfig;
  tavilyKey?: string;
  stripe?: { secretKey: string; webhookSecret?: string };
  corsOrigin?: string;
  trustProxy: boolean;
  rateLimitDisabled: boolean;
}

function splitList(raw: string | undefined, fallback: string): string[] {
  const list = (raw ?? fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length > 0 ? list : fallback.split(',').map((item) => item.trim());
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`إعدادات البيئة غير صالحة — ${issues}`);
  }
  const e = parsed.data;
  const adminEmail = e.ADMIN_EMAIL?.trim().toLowerCase() || undefined;
  const cookieSecure = e.COOKIE_SECURE === 'true' ? 'always' : e.COOKIE_SECURE === 'false' ? 'never' : 'auto';

  return {
    env: e.NODE_ENV ?? 'development',
    port: e.PORT ?? 4000,
    dbPath: e.DB_PATH ?? './data/rifd.db',
    jwtSecret: e.JWT_SECRET,
    cookieName: e.COOKIE_NAME ?? 'rifd_session',
    cookieSecure,
    adminEmail,
    publicAppUrl: (e.PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
    demoProvider: (e.DEMO_PROVIDER ?? 'true') !== 'false',
    openai: e.OPENAI_API_KEY
      ? {
          apiKey: e.OPENAI_API_KEY,
          baseUrl: (e.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''),
          models: splitList(e.OPENAI_MODELS, 'gpt-4o-mini,gpt-4.1-mini'),
        }
      : undefined,
    anthropic: e.ANTHROPIC_API_KEY
      ? {
          apiKey: e.ANTHROPIC_API_KEY,
          baseUrl: (e.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com').replace(/\/$/, ''),
          models: splitList(e.ANTHROPIC_MODELS, 'claude-sonnet-4-5,claude-haiku-4-5'),
        }
      : undefined,
    tavilyKey: e.TAVILY_API_KEY || undefined,
    stripe: e.STRIPE_SECRET_KEY
      ? { secretKey: e.STRIPE_SECRET_KEY, webhookSecret: e.STRIPE_WEBHOOK_SECRET || undefined }
      : undefined,
    corsOrigin: e.CORS_ORIGIN || undefined,
    trustProxy: (e.TRUST_PROXY ?? '1') === '1',
    rateLimitDisabled: (e.RATE_LIMIT_DISABLED ?? 'false') === 'true',
  };
}
