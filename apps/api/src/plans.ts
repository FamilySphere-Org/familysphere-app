import { z } from 'zod';
import { getSetting, setSetting, type Db } from './db.js';

export interface PlanLimits {
  messagesPerDay: number;
  comparePerDay: number;
  filesPerDay: number;
  maxMessageChars: number;
}

export interface Plan {
  id: string;
  name: { ar: string; en: string };
  tagline: { ar: string; en: string };
  limits: PlanLimits;
  features: { ar: string[]; en: string[] };
  price: {
    amount: number | null;
    currency: string;
    interval: 'month' | 'year';
    stripePriceId: string | null;
  };
}

export const planSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[a-z0-9_-]+$/, 'معرّف الخطة يجب أن يكون أحرفًا إنجليزية صغيرة وأرقامًا فقط'),
  name: z.object({ ar: z.string().min(1).max(60), en: z.string().min(1).max(60) }),
  tagline: z.object({ ar: z.string().min(1).max(160), en: z.string().min(1).max(160) }),
  limits: z.object({
    messagesPerDay: z.number().int().min(0).max(100000),
    comparePerDay: z.number().int().min(0).max(100000),
    filesPerDay: z.number().int().min(0).max(100000),
    maxMessageChars: z.number().int().min(500).max(50000),
  }),
  features: z.object({
    ar: z.array(z.string().min(1).max(160)).max(12),
    en: z.array(z.string().min(1).max(160)).max(12),
  }),
  price: z.object({
    amount: z.number().min(0).max(1000000).nullable(),
    currency: z.string().length(3),
    interval: z.enum(['month', 'year']),
    stripePriceId: z.string().max(120).nullable(),
  }),
});

export const plansSchema = z.array(planSchema).min(1).max(6);

/**
 * الأسعار تبدأ فارغة (null) عن قصد: لا يخترع النظام سعرًا.
 * يضبط المالك السعر ومعرّف سعر Stripe من لوحة الإدارة.
 */
export const DEFAULT_PLANS: Plan[] = [
  {
    id: 'free',
    name: { ar: 'المجانية', en: 'Free' },
    tagline: { ar: 'ابدأ الآن بلا بطاقة بنكية', en: 'Start now, no card required' },
    limits: { messagesPerDay: 20, comparePerDay: 0, filesPerDay: 3, maxMessageChars: 8000 },
    features: {
      ar: ['20 رسالة يوميًا', 'المحادثات والمهام والملاحظات محليًا', 'العمل دون إنترنت', 'مزوّد العرض التجريبي'],
      en: ['20 messages per day', 'Local chats, tasks and notes', 'Works offline', 'Demo provider'],
    },
    price: { amount: null, currency: 'USD', interval: 'month', stripePriceId: null },
  },
  {
    id: 'pro',
    name: { ar: 'المتقدّمة', en: 'Pro' },
    tagline: { ar: 'استخدام يومي مكثّف ومقارنة النماذج', en: 'Heavy daily use and model comparison' },
    limits: { messagesPerDay: 500, comparePerDay: 100, filesPerDay: 50, maxMessageChars: 20000 },
    features: {
      ar: [
        '500 رسالة يوميًا',
        'مقارنة إجابات حتى ثلاثة نماذج',
        'تحليل ملفات نصية أكبر',
        'مزامنة الحساب بين الأجهزة',
      ],
      en: [
        '500 messages per day',
        'Compare answers from up to three models',
        'Larger text-file analysis',
        'Account sync across devices',
      ],
    },
    price: { amount: null, currency: 'USD', interval: 'month', stripePriceId: null },
  },
];

export function readPlans(db: Db): Plan[] {
  const stored = getSetting<unknown>(db, 'plans');
  const parsed = plansSchema.safeParse(stored);
  return parsed.success ? parsed.data : DEFAULT_PLANS;
}

export function readPlan(db: Db, id: string | null | undefined): Plan {
  const plans = readPlans(db);
  return plans.find((plan) => plan.id === id) ?? plans[0] ?? DEFAULT_PLANS[0]!;
}

export function writePlans(db: Db, plans: Plan[]): void {
  setSetting(db, 'plans', plans);
}

export function publicPlan(plan: Plan) {
  return {
    id: plan.id,
    name: plan.name,
    tagline: plan.tagline,
    limits: plan.limits,
    features: plan.features,
    price: {
      amount: plan.price.amount,
      currency: plan.price.currency,
      interval: plan.price.interval,
      configured: Boolean(plan.price.stripePriceId),
    },
  };
}
