import type { CloudProviderConfig } from '../config.js';
import { ProviderError, type Provider, type ProviderRequest, type ProviderResponse } from './types.js';

interface AnthropicPayload {
  content?: { type?: string; text?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { message?: string; type?: string };
}

export class AnthropicProvider implements Provider {
  readonly id = 'anthropic';
  readonly name = 'Anthropic';
  readonly kind = 'cloud' as const;
  readonly envVar = 'ANTHROPIC_API_KEY';
  readonly note = {
    ar: 'واجهة Anthropic الرسمية. تُستخدم فقط عند ضبط ANTHROPIC_API_KEY واختبارها.',
    en: 'Official Anthropic API. Used only when ANTHROPIC_API_KEY is set and tested.',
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
      throw new ProviderError('PROVIDER_NOT_CONFIGURED', 'مزوّد Anthropic غير مُهيّأ على هذا الخادم.', 503);
    }
    const system = req.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');
    const messages = req.messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({ role: message.role, content: message.content }));

    let response: Response;
    try {
      response = await fetch(`${this.cfg.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: {
          'x-api-key': this.cfg.apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: req.model,
          max_tokens: req.maxTokens ?? 1400,
          system: system || undefined,
          messages,
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new ProviderError('PROVIDER_TIMEOUT', 'انتهت مهلة انتظار المزوّد. حاول مرة أخرى.', 504);
      }
      throw new ProviderError('PROVIDER_UNAVAILABLE', 'تعذّر الاتصال بخدمة Anthropic. تحقق من الشبكة.', 502);
    }

    if (!response.ok) {
      let detail = '';
      try {
        const payload = (await response.json()) as AnthropicPayload;
        detail = payload.error?.message?.slice(0, 200) ?? '';
      } catch {
        detail = '';
      }
      if (detail) console.warn(`[rifd] anthropic ${response.status}: ${detail}`);
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError('PROVIDER_AUTH', 'مفتاح Anthropic مرفوض. تحقق من صلاحية المفتاح.', 502);
      }
      if (response.status === 429) {
        throw new ProviderError('PROVIDER_RATE_LIMIT', 'المزوّد يحدّ الطلبات حاليًا. أعد المحاولة بعد قليل.', 429);
      }
      if (response.status === 404) {
        throw new ProviderError('PROVIDER_MODEL_NOT_FOUND', 'اسم النموذج غير متاح لدى المزوّد.', 502);
      }
      throw new ProviderError('PROVIDER_ERROR', 'تعذّر الحصول على إجابة من المزوّد. حاول لاحقًا.', 502);
    }

    const payload = (await response.json()) as AnthropicPayload;
    const text = (payload.content ?? [])
      .filter((block) => block.type === 'text' && block.text)
      .map((block) => block.text)
      .join('\n')
      .trim();
    if (!text) {
      throw new ProviderError('PROVIDER_BAD_RESPONSE', 'وصل رد فارغ من المزوّد. أعد المحاولة.', 502);
    }
    return {
      text,
      model: req.model,
      usage: {
        inputTokens: payload.usage?.input_tokens,
        outputTokens: payload.usage?.output_tokens,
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
