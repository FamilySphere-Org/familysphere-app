import type { CloudProviderConfig } from '../config.js';
import { ProviderError, type Provider, type ProviderRequest, type ProviderResponse } from './types.js';

interface OpenAiPayload {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string; type?: string };
}

function mapStatus(status: number): { code: string; message: string } {
  if (status === 401 || status === 403) {
    return { code: 'PROVIDER_AUTH', message: 'مفتاح المزوّد مرفوض. تحقق من صلاحية المفتاح في إعدادات الخادم.' };
  }
  if (status === 429) {
    return { code: 'PROVIDER_RATE_LIMIT', message: 'المزوّد يحدّ الطلبات حاليًا. أعد المحاولة بعد قليل.' };
  }
  if (status === 404) {
    return { code: 'PROVIDER_MODEL_NOT_FOUND', message: 'اسم النموذج غير متاح لدى المزوّد. اختر نموذجًا آخر.' };
  }
  return { code: 'PROVIDER_ERROR', message: 'تعذّر الحصول على إجابة من المزوّد. حاول مجددًا لاحقًا.' };
}

export class OpenAiProvider implements Provider {
  readonly id = 'openai';
  readonly name = 'OpenAI';
  readonly kind = 'cloud' as const;
  readonly envVar = 'OPENAI_API_KEY';
  readonly note = {
    ar: 'واجهة OpenAI الرسمية. تُستخدم فقط عند ضبط OPENAI_API_KEY واختبارها.',
    en: 'Official OpenAI API. Used only when OPENAI_API_KEY is set and tested.',
  };

  constructor(private readonly cfg: CloudProviderConfig) {}

  get configured(): boolean {
    return Boolean(this.cfg.apiKey);
  }

  get models(): string[] {
    return this.cfg.models;
  }

  async chat(req: ProviderRequest): Promise<ProviderResponse> {
    if (!this.configured) {
      throw new ProviderError('PROVIDER_NOT_CONFIGURED', 'مزوّد OpenAI غير مُهيّأ على هذا الخادم.', 503);
    }
    let response: Response;
    try {
      response = await fetch(`${this.cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.cfg.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: req.model,
          messages: req.messages.map((message) => ({ role: message.role, content: message.content })),
          temperature: 0.4,
          max_tokens: req.maxTokens ?? 1400,
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new ProviderError('PROVIDER_TIMEOUT', 'انتهت مهلة انتظار المزوّد. حاول مرة أخرى.', 504);
      }
      throw new ProviderError('PROVIDER_UNAVAILABLE', 'تعذّر الاتصال بخدمة OpenAI. تحقق من الشبكة.', 502);
    }

    if (!response.ok) {
      let detail = '';
      try {
        const payload = (await response.json()) as OpenAiPayload;
        detail = payload.error?.message?.slice(0, 200) ?? '';
      } catch {
        detail = '';
      }
      const mapped = mapStatus(response.status);
      if (detail) console.warn(`[rifd] openai ${response.status}: ${detail}`);
      throw new ProviderError(mapped.code, mapped.message, response.status === 429 ? 429 : 502);
    }

    const payload = (await response.json()) as OpenAiPayload;
    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new ProviderError('PROVIDER_BAD_RESPONSE', 'وصل رد فارغ من المزوّد. أعد المحاولة.', 502);
    }
    return {
      text,
      model: req.model,
      usage: {
        inputTokens: payload.usage?.prompt_tokens,
        outputTokens: payload.usage?.completion_tokens,
      },
    };
  }

  async test(): Promise<ProviderResponse> {
    return this.chat({
      model: this.models[0] ?? '',
      messages: [{ role: 'user', content: 'Reply with the single word: ok' }],
      maxTokens: 8,
      locale: 'en',
    });
  }
}
