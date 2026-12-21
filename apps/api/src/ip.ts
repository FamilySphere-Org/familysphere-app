import crypto from 'node:crypto';
import type { Request } from 'express';
import type { Config } from './config.js';

export function hashIp(config: Config, ip: string): string {
  return crypto.createHmac('sha256', config.jwtSecret).update(ip || 'unknown').digest('hex').slice(0, 32);
}

/** مفتاح مجهول الهوية للمستخدم أو للجهاز، يُستخدم في الحدود والاستخدام. */
export function actorKeyFor(req: Request, config: Config): string {
  if (req.user) return `user:${req.user.id}`;
  return `ip:${hashIp(config, req.ip ?? '')}`;
}
