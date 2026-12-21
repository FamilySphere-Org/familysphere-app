import type { Request } from 'express';

export type Locale = 'ar' | 'en';
export type Role = 'user' | 'admin';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  plan_id: string;
  locale: Locale;
  created_at: string;
  updated_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  planId: string;
  locale: Locale;
  createdAt: string;
}

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ProviderInfo {
  id: string;
  name: string;
  kind: 'demo' | 'cloud';
  configured: boolean;
  verified: boolean | null;
  lastTestedAt: string | null;
  models: string[];
  envVar: string | null;
  noteAr: string;
  noteEn: string;
}

export interface Citation {
  title: string;
  url: string;
}

export interface ChatAnswer {
  providerId: string;
  providerName: string;
  model: string;
  text: string;
  demo: boolean;
  latencyMs: number;
  usage?: { inputTokens?: number; outputTokens?: number };
  citations?: Citation[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

export type AuthedRequest = Request & { user: PublicUser };
