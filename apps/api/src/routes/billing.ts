import { Router } from 'express';
import type { RequestHandler } from 'express';
import Stripe from 'stripe';
import { z } from 'zod';
import { requireAuth } from '../auth.js';
import { recordAudit } from '../audit.js';
import { run } from '../db.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';
import { publicPlan, readPlan, readPlans } from '../plans.js';

function stripeClient(config: AppDeps['config']): Stripe {
  if (!config.stripe) {
    throw new AppError(503, 'BILLING_DISABLED', 'الدفع غير مفعّل على هذا الخادم بعد. يضبط المالك مفتاح Stripe أولًا.');
  }
  return new Stripe(config.stripe.secretKey, { maxNetworkRetries: 1 });
}

export function billingRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config } = deps;

  router.get('/status', requireAuth, (req, res) => {
    res.json({
      configured: Boolean(config.stripe),
      webhookConfigured: Boolean(config.stripe?.webhookSecret),
      testMode: true,
      planId: req.user!.planId,
      plans: readPlans(db).map(publicPlan),
    });
  });

  router.post('/checkout', requireAuth, async (req, res, next) => {
    try {
      const body = z.object({ planId: z.string().min(1).max(32) }).parse(req.body);
      const plan = readPlan(db, body.planId);
      if (plan.id !== body.planId) {
        throw new AppError(404, 'PLAN_UNKNOWN', 'الخطة المطلوبة غير موجودة.');
      }
      if (!config.stripe) {
        throw new AppError(
          503,
          'BILLING_DISABLED',
          'الدفع غير مفعّل على هذا الخادم. يضبط المالك مفتاح Stripe في وضع الاختبار أولًا.',
        );
      }
      if (!plan.price.stripePriceId) {
        throw new AppError(
          409,
          'PRICE_NOT_CONFIGURED',
          'لم يضبط المالك سعر هذه الخطة في Stripe بعد. لا يمكن بدء الدفع.',
        );
      }

      const stripe = stripeClient(config);
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ price: plan.price.stripePriceId, quantity: 1 }],
        success_url: `${config.publicAppUrl}/app/settings?checkout=success`,
        cancel_url: `${config.publicAppUrl}/pricing?checkout=cancelled`,
        client_reference_id: req.user!.id,
        customer_email: req.user!.email,
        metadata: { userId: req.user!.id, planId: plan.id },
        subscription_data: { metadata: { userId: req.user!.id, planId: plan.id } },
      });

      recordAudit(db, {
        userId: req.user!.id,
        actorKey: actorKeyFor(req, config),
        kind: 'billing.checkout',
        detail: { planId: plan.id, sessionId: session.id },
      });

      res.json({ url: session.url });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export function billingWebhookHandler(deps: AppDeps): RequestHandler {
  return async (req, res) => {
    const { db, config } = deps;
    if (!config.stripe?.webhookSecret) {
      res.status(503).json({ error: { code: 'BILLING_DISABLED', message: 'Webhook غير مُهيّأ.' } });
      return;
    }
    const signature = req.get('stripe-signature');
    if (!signature) {
      res.status(400).json({ error: { code: 'WEBHOOK_SIGNATURE', message: 'توقيع Stripe مفقود.' } });
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripeClient(config).webhooks.constructEvent(
        req.body as Buffer,
        signature,
        config.stripe.webhookSecret,
      );
    } catch {
      res.status(400).json({ error: { code: 'WEBHOOK_SIGNATURE', message: 'توقيع Stripe غير صالح.' } });
      return;
    }

    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId ?? session.client_reference_id ?? undefined;
        const planId = session.metadata?.planId;
        if (userId && planId) {
          const plan = readPlan(db, planId);
          if (plan.id === planId) {
            run(
              db,
              'UPDATE users SET plan_id = ?, updated_at = ? WHERE id = ?',
              planId,
              new Date().toISOString(),
              userId,
            );
            recordAudit(db, {
              userId,
              actorKey: 'stripe:webhook',
              kind: 'billing.activated',
              detail: { planId, sessionId: session.id },
            });
          }
        }
      }

      if (event.type === 'customer.subscription.deleted') {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId;
        if (userId) {
          run(
            db,
            "UPDATE users SET plan_id = 'free', updated_at = ? WHERE id = ?",
            new Date().toISOString(),
            userId,
          );
          recordAudit(db, {
            userId,
            actorKey: 'stripe:webhook',
            kind: 'billing.cancelled',
            detail: { subscriptionId: subscription.id },
          });
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error('[rifd] billing webhook failed:', error instanceof Error ? error.message : error);
      res.status(500).json({ error: { code: 'WEBHOOK_FAILED', message: 'تعذّرت معالجة الحدث.' } });
    }
  };
}
