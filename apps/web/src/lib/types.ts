export type Locale = 'ar' | 'en';
export type AgentId = 'general' | 'search' | 'writing' | 'summarize' | 'planning' | 'files';

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  planId: string;
  locale: Locale;
  createdAt: string;
}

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
    configured?: boolean;
    stripePriceId?: string | null;
  };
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

export interface ChatResponse {
  answer: ChatAnswer;
  usage: { used: number; limit: number; plan: Plan };
  search: { enabled: boolean; disabled: boolean };
}

export interface CompareResult {
  ok: boolean;
  providerId: string;
  providerName: string;
  model: string;
  text?: string;
  error?: string;
  latencyMs?: number;
  demo?: boolean;
  citations?: Citation[];
}

export interface CompareResponse {
  results: CompareResult[];
  usage: { used: number; limit: number; plan: Plan };
}

export interface UsageSummary {
  messages: number;
  compare: number;
  files: number;
}

export interface UsagePoint {
  date: string;
  messages: number;
  compare: number;
  files: number;
}

export interface UsageResponse {
  plan: Plan;
  usage: UsageSummary;
  series: UsagePoint[];
  anonymous: boolean;
  window: string;
}

export interface AuditEntry {
  id: number;
  userId: string | null;
  kind: string;
  detail: unknown;
  createdAt: string;
}

export interface MetaResponse {
  appName: string;
  appNameEn: string;
  version: string;
  providers: {
    id: string;
    name: string;
    kind: 'demo' | 'cloud';
    configured: boolean;
    verified: boolean | null;
    models: string[];
    envVar: string | null;
  }[];
  plans: Plan[];
  billing: { enabled: boolean; testMode: boolean; priceConfigured: boolean };
  search: { enabled: boolean };
  registrationOpen: boolean;
  demoProvider: boolean;
}

export interface SyncChange {
  collection: string;
  id: string;
  updatedAt: number;
  deleted: boolean;
  data: unknown;
}

export interface SyncPushResponse {
  applied: number;
  ignored: { collection: string; id: string; reason: string }[];
  serverTime: number;
}

export interface SyncPullResponse {
  changes: SyncChange[];
  serverTime: number;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  planId: string;
  locale: string;
  createdAt: string;
  messages: number;
}

export interface AdminOverview {
  users: number;
  admins: number;
  messages24h: number;
  syncRecords: number;
  providers: ProviderInfo[];
  plans: Plan[];
  audit: AuditEntry[];
  billing: { enabled: boolean };
  search: { enabled: boolean };
}
