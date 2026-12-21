import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Request } from 'express';
import type { Config } from './config.js';

function actorKey(req: Request): string {
  if (req.user) return `user:${req.user.id}`;
  return `ip:${ipKeyGenerator(req.ip ?? '0.0.0.0')}`;
}

export interface RateLimits {
  global: ReturnType<typeof rateLimit>;
  auth: ReturnType<typeof rateLimit>;
  chat: ReturnType<typeof rateLimit>;
  files: ReturnType<typeof rateLimit>;
}

export function buildRateLimits(config: Config): RateLimits {
  const disabled = config.rateLimitDisabled;
  const make = (windowMs: number, limit: number, message: string) =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: actorKey,
      skip: () => disabled,
      message: { error: { code: 'RATE_LIMITED', message } },
    });

  return {
    global: make(60_000, 240, 'طلبات كثيرة جدًا. انتظر قليلًا ثم أعد المحاولة.'),
    auth: make(15 * 60_000, 12, 'محاولات كثيرة. انتظر 15 دقيقة قبل المحاولة مجددًا.'),
    chat: make(60_000, 20, 'أرسلت رسائل كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.'),
    files: make(60 * 60_000, 30, 'تجاوزت عدد الملفات المسموح في الساعة.'),
  };
}
