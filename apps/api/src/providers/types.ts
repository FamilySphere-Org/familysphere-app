import type { ChatMessage } from '../types.js';

export interface ProviderRequest {
  model: string;
  messages: ChatMessage[];
  maxTokens?: number;
  locale: 'ar' | 'en';
  agent?: string;
}

export interface ProviderResponse {
  text: string;
  model: string;
  usage?: { inputTokens?: number; outputTokens?: number };
}

export interface Provider {
  readonly id: string;
  readonly name: string;
  readonly kind: 'demo' | 'cloud';
  readonly envVar: string | null;
  readonly models: string[];
  readonly note: { ar: string; en: string };
  readonly configured: boolean;
  chat(req: ProviderRequest): Promise<ProviderResponse>;
  test(): Promise<ProviderResponse>;
}

export class ProviderError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 502) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.status = status;
  }
}
