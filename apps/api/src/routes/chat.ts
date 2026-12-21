import { Router } from 'express';
import { z } from 'zod';
import { AGENT_IDS, buildSystemPrompt, type AgentId } from '../agents.js';
import { recordAudit } from '../audit.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';
import { publicPlan, readPlan } from '../plans.js';
import type { ChatAnswer, ChatMessage, Citation, Locale } from '../types.js';
import { countUsage, recordUsage } from '../usageStore.js';
import { searchWeb, type SearchResult } from '../websearch.js';

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1, 'الرسالة فارغة').max(20000, 'الرسالة طويلة جدًا'),
});

const chatSchema = z.object({
  messages: z.array(messageSchema).min(1, 'أرسل رسالة واحدة على الأقل').max(40),
  agent: z.enum(AGENT_IDS).default('general'),
  provider: z.string().min(1).max(32).optional(),
  model: z.string().min(1).max(120).optional(),
  locale: z.enum(['ar', 'en']).default('ar'),
});

const compareSchema = z.object({
  messages: z.array(messageSchema).min(1).max(40),
  agent: z.enum(AGENT_IDS).default('general'),
  locale: z.enum(['ar', 'en']).default('ar'),
  targets: z
    .array(z.object({ provider: z.string().min(1).max(32), model: z.string().min(1).max(120).optional() }))
    .min(2, 'المقارنة تحتاج مزوّدين على الأقل')
    .max(3, 'الحد الأقصى ثلاثة مزوّدين في المقارنة'),
});

function historySlice(messages: { role: 'user' | 'assistant'; content: string }[], maxChars: number): ChatMessage[] {
  const trimmed = messages.slice(-20).map((message) => ({
    role: message.role,
    content: message.content.slice(0, maxChars),
  }));
  return trimmed;
}

function lastUserText(messages: { role: string; content: string }[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.role === 'user') return message.content;
  }
  return '';
}

export function chatRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config, providers, limits } = deps;

  router.post('/chat', limits.chat, async (req, res, next) => {
    try {
      const body = chatSchema.parse(req.body);
      const plan = readPlan(db, req.user?.planId);
      const actorKey = actorKeyFor(req, config);
      const used = countUsage(db, actorKey, 'chat');

      if (plan.limits.messagesPerDay === 0 || used >= plan.limits.messagesPerDay) {
        throw new AppError(429, 'PLAN_LIMIT', 'وصلت إلى حد الرسائل في خطتك الحالية.', {
          planId: plan.id,
          limit: plan.limits.messagesPerDay,
          used,
        });
      }

      const tooLong = body.messages.find((message) => message.content.length > plan.limits.maxMessageChars);
      if (tooLong) {
        throw new AppError(413, 'MESSAGE_TOO_LONG', 'إحدى الرسائل أطول من حد خطتك.', {
          limit: plan.limits.maxMessageChars,
        });
      }

      const anonymousDefault = providers.get('demo')?.id;
      const providerId =
        body.provider ?? (req.user ? providers.defaultProvider()?.id : anonymousDefault ?? providers.defaultProvider()?.id);
      if (!providerId) {
        throw new AppError(503, 'NO_PROVIDER', 'لا يوجد أي مزوّد متاح على هذا الخادم.');
      }
      const provider = providers.get(providerId);
      if (!provider) {
        throw new AppError(400, 'PROVIDER_UNKNOWN', 'المزوّد المطلوب غير معروف.');
      }
      if (provider.kind === 'cloud' && !req.user) {
        throw new AppError(401, 'PROVIDER_REQUIRES_AUTH', 'سجّل الدخول لاستخدام مزوّد ذكاء اصطناعي حقيقي.');
      }
      if (!provider.configured) {
        throw new AppError(503, 'PROVIDER_NOT_CONFIGURED', 'هذا المزوّد غير مُهيّأ على الخادم بعد.');
      }

      let searchResults: SearchResult[] | undefined;
      let searchDisabled = false;
      if (body.agent === 'search') {
        if (config.tavilyKey && req.user) {
          try {
            searchResults = await searchWeb(config.tavilyKey, lastUserText(body.messages));
          } catch (error) {
            console.warn('[rifd] web search failed:', error instanceof Error ? error.message : error);
            searchDisabled = true;
          }
        } else {
          searchDisabled = true;
        }
      }

      const systemPrompt = buildSystemPrompt(body.agent as AgentId, {
        locale: body.locale as Locale,
        searchResults,
        searchDisabled,
      });

      const messages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        ...historySlice(body.messages, plan.limits.maxMessageChars),
      ];

      const result = await providers.chat(
        provider.id,
        body.model,
        messages,
        body.locale as Locale,
        body.agent,
        1400,
      );

      recordUsage(db, {
        actorKey,
        userId: req.user?.id ?? null,
        kind: 'chat',
        provider: result.providerId,
        model: result.model,
        inputTokens: result.usage?.inputTokens ?? null,
        outputTokens: result.usage?.outputTokens ?? null,
      });
      recordAudit(db, {
        userId: req.user?.id ?? null,
        actorKey,
        kind: 'chat.request',
        detail: {
          provider: result.providerId,
          model: result.model,
          agent: body.agent,
          demo: result.demo,
          latencyMs: result.latencyMs,
          search: Boolean(searchResults?.length),
        },
      });

      const citations: Citation[] | undefined = searchResults?.map((result) => ({
        title: result.title,
        url: result.url,
      }));

      const answer: ChatAnswer = {
        providerId: result.providerId,
        providerName: result.providerName,
        model: result.model,
        text: result.text,
        demo: result.demo,
        latencyMs: result.latencyMs,
        usage: result.usage,
        citations: citations?.length ? citations : undefined,
      };

      res.json({
        answer,
        usage: { used: used + 1, limit: plan.limits.messagesPerDay, plan: publicPlan(plan) },
        search: { enabled: Boolean(searchResults?.length), disabled: searchDisabled },
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/chat/compare', limits.chat, async (req, res, next) => {
    try {
      const body = compareSchema.parse(req.body);
      if (!req.user) {
        throw new AppError(401, 'AUTH_REQUIRED', 'المقارنة بين النماذج تتطلب تسجيل الدخول.');
      }
      const plan = readPlan(db, req.user.planId);
      const actorKey = actorKeyFor(req, config);
      const used = countUsage(db, actorKey, 'compare');
      if (plan.limits.comparePerDay === 0) {
        throw new AppError(403, 'PLAN_LIMIT', 'مقارنة الإجابات غير متاحة في خطتك الحالية.', {
          planId: plan.id,
          limit: 0,
        });
      }
      if (used >= plan.limits.comparePerDay) {
        throw new AppError(429, 'PLAN_LIMIT', 'وصلت إلى حد المقارنات في خطتك الحالية.', {
          planId: plan.id,
          limit: plan.limits.comparePerDay,
          used,
        });
      }

      for (const target of body.targets) {
        const provider = providers.get(target.provider);
        if (!provider || !provider.configured) {
          throw new AppError(400, 'PROVIDER_NOT_CONFIGURED', 'أحد المزوّدين المختارين غير مُهيّأ.');
        }
        if (provider.kind === 'demo') {
          throw new AppError(400, 'COMPARE_DEMO', 'لا يمكن مقارنة وضع العرض بنموذج حقيقي.');
        }
      }

      let searchResults: SearchResult[] | undefined;
      let searchDisabled = false;
      if (body.agent === 'search') {
        if (config.tavilyKey) {
          try {
            searchResults = await searchWeb(config.tavilyKey, lastUserText(body.messages));
          } catch {
            searchDisabled = true;
          }
        } else {
          searchDisabled = true;
        }
      }

      const systemPrompt = buildSystemPrompt(body.agent as AgentId, {
        locale: body.locale as Locale,
        searchResults,
        searchDisabled,
      });
      const messages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        ...historySlice(body.messages, plan.limits.maxMessageChars),
      ];

      const settled = await Promise.all(
        body.targets.map(async (target) => {
          const provider = providers.get(target.provider)!;
          try {
            const result = await providers.chat(
              provider.id,
              target.model,
              messages,
              body.locale as Locale,
              body.agent,
              1400,
            );
            return {
              ok: true as const,
              providerId: result.providerId,
              providerName: result.providerName,
              model: result.model,
              text: result.text,
              demo: result.demo,
              latencyMs: result.latencyMs,
              citations: searchResults?.map((item) => ({ title: item.title, url: item.url })),
            };
          } catch (error) {
            return {
              ok: false as const,
              providerId: provider.id,
              providerName: provider.name,
              model: target.model ?? provider.models[0] ?? '',
              error: error instanceof AppError ? error.message : 'تعذّر الحصول على إجابة من هذا المزوّد.',
            };
          }
        }),
      );

      recordUsage(db, {
        actorKey,
        userId: req.user.id,
        kind: 'compare',
        provider: body.targets.map((target) => target.provider).join(','),
        model: body.targets.map((target) => target.model ?? '').join(','),
      });
      recordAudit(db, {
        userId: req.user.id,
        actorKey,
        kind: 'chat.compare',
        detail: { targets: body.targets, agent: body.agent },
      });

      res.json({
        results: settled,
        usage: { used: used + 1, limit: plan.limits.comparePerDay, plan: publicPlan(plan) },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
