import type { Config } from '../config.js';
import { AppError } from '../errors.js';
import type { ChatMessage, ProviderInfo } from '../types.js';
import { AnthropicProvider } from './anthropic.js';
import { DemoProvider } from './demo.js';
import { OpenAiProvider } from './openai.js';
import { ProviderError, type Provider, type ProviderResponse } from './types.js';

interface TestRecord {
  at: number;
  ok: boolean;
  message: string;
  model?: string;
}

const TEST_TTL_MS = 15 * 60 * 1000;

export interface RegistryChatResult extends ProviderResponse {
  providerId: string;
  providerName: string;
  demo: boolean;
  latencyMs: number;
}

export interface TestResult {
  ok: boolean;
  latencyMs: number;
  message: string;
  model?: string;
}

export class ProviderRegistry {
  private readonly providers = new Map<string, Provider>();
  private readonly tests = new Map<string, TestRecord>();

  constructor(config: Config, extra: Provider[] = []) {
    if (config.demoProvider) this.register(new DemoProvider());
    if (config.openai) this.register(new OpenAiProvider(config.openai));
    if (config.anthropic) this.register(new AnthropicProvider(config.anthropic));
    for (const provider of extra) this.register(provider);
  }

  register(provider: Provider): void {
    this.providers.set(provider.id, provider);
  }

  get(id: string): Provider | undefined {
    return this.providers.get(id);
  }

  list(): ProviderInfo[] {
    return [...this.providers.values()].map((provider) => {
      const test = this.tests.get(provider.id);
      const fresh = test && Date.now() - test.at < TEST_TTL_MS ? test : undefined;
      return {
        id: provider.id,
        name: provider.name,
        kind: provider.kind,
        configured: provider.configured,
        verified: fresh ? fresh.ok : null,
        lastTestedAt: fresh ? new Date(fresh.at).toISOString() : null,
        models: provider.models,
        envVar: provider.envVar,
        noteAr: provider.note.ar,
        noteEn: provider.note.en,
      };
    });
  }

  cloudProviders(): Provider[] {
    return [...this.providers.values()].filter((provider) => provider.kind === 'cloud' && provider.configured);
  }

  defaultProvider(): Provider | undefined {
    return this.cloudProviders()[0] ?? this.get('demo') ?? [...this.providers.values()][0];
  }

  async chat(
    providerId: string,
    model: string | undefined,
    messages: ChatMessage[],
    locale: 'ar' | 'en',
    agent?: string,
    maxTokens?: number,
  ): Promise<RegistryChatResult> {
    const provider = this.get(providerId);
    if (!provider) {
      throw new AppError(400, 'PROVIDER_UNKNOWN', 'المزوّد المطلوب غير معروف.');
    }
    if (!provider.configured) {
      throw new AppError(503, 'PROVIDER_NOT_CONFIGURED', 'هذا المزوّد غير مُهيّأ على الخادم بعد.');
    }
    const chosenModel = model && provider.models.includes(model) ? model : provider.models[0];
    if (!chosenModel) {
      throw new AppError(503, 'PROVIDER_NO_MODEL', 'لا يوجد نموذج مُعدّ لهذا المزوّد.');
    }
    const startedAt = Date.now();
    try {
      const response = await provider.chat({
        model: chosenModel,
        messages,
        locale,
        maxTokens,
        agent,
      });
      return {
        ...response,
        providerId: provider.id,
        providerName: provider.name,
        demo: provider.kind === 'demo',
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      if (error instanceof ProviderError) {
        throw new AppError(error.status, error.code, error.message);
      }
      throw new AppError(502, 'PROVIDER_ERROR', 'تعذّر الحصول على إجابة من المزوّد.');
    }
  }

  async test(providerId: string): Promise<TestResult> {
    const provider = this.get(providerId);
    if (!provider) throw new AppError(404, 'PROVIDER_UNKNOWN', 'المزوّد غير معروف.');
    if (!provider.configured) {
      throw new AppError(503, 'PROVIDER_NOT_CONFIGURED', 'لا يمكن اختبار مزوّد بلا مفتاح مُعدّ.');
    }
    const startedAt = Date.now();
    try {
      const response = await provider.test();
      const latencyMs = Date.now() - startedAt;
      const record: TestRecord = {
        at: Date.now(),
        ok: true,
        message: 'نجح الاتصال بالمزوّد.',
        model: response.model,
      };
      this.tests.set(provider.id, record);
      return { ok: true, latencyMs, message: record.message, model: response.model };
    } catch (error) {
      const latencyMs = Date.now() - startedAt;
      const message = error instanceof ProviderError ? error.message : 'فشل اختبار المزوّد.';
      this.tests.set(provider.id, { at: Date.now(), ok: false, message });
      if (error instanceof ProviderError) {
        throw new AppError(502, error.code, message, { latencyMs });
      }
      throw new AppError(502, 'PROVIDER_ERROR', message, { latencyMs });
    }
  }
}
