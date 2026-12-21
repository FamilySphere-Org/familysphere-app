import type {
  AdminOverview,
  AdminUser,
  AuditEntry,
  ChatResponse,
  CompareResponse,
  MetaResponse,
  Plan,
  ProviderInfo,
  SyncPullResponse,
  SyncPushResponse,
  UsageResponse,
  User,
} from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  timeoutMs?: number;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'x-rifd-client': 'web' };
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const timeout = options.timeoutMs ?? 90_000;
  const signal = options.signal ?? AbortSignal.timeout(timeout);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      credentials: 'include',
      signal,
    });
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === 'TimeoutError') {
      throw new ApiError(0, 'TIMEOUT', 'انتهت مهلة الاتصال بالخادم.');
    }
    if (name === 'AbortError') {
      throw new ApiError(0, 'ABORTED', 'أُوقف الطلب.');
    }
    throw new ApiError(0, 'NETWORK', 'تعذّر الاتصال بالخادم.');
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  const payload: unknown = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text();

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'HTTP_ERROR',
      error?.message ?? `HTTP ${response.status}`,
      error?.details,
    );
  }

  return payload as T;
}

export interface ChatPayload {
  messages: { role: 'user' | 'assistant'; content: string }[];
  agent: string;
  provider?: string;
  model?: string;
  locale: string;
}

export const api = {
  meta: () => apiRequest<MetaResponse>('/meta'),

  me: () => apiRequest<{ user: User | null }>('/auth/me'),
  login: (email: string, password: string) =>
    apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name: string, email: string, password: string, locale: string) =>
    apiRequest<{ user: User }>('/auth/register', { method: 'POST', body: { name, email, password, locale } }),
  logout: () => apiRequest<{ ok: true }>('/auth/logout', { method: 'POST' }),
  updateProfile: (input: { name?: string; locale?: string }) =>
    apiRequest<{ user: User }>('/auth/me', { method: 'PATCH', body: input }),
  changePassword: (currentPassword: string, nextPassword: string) =>
    apiRequest<{ ok: true }>('/auth/me/password', { method: 'POST', body: { currentPassword, nextPassword } }),
  deleteAccount: () => apiRequest<{ ok: true }>('/auth/me', { method: 'DELETE', body: { confirm: 'DELETE' } }),
  exportAccount: () => apiRequest<Record<string, unknown>>('/auth/me/export'),

  providers: () =>
    apiRequest<{ providers: ProviderInfo[]; defaultProviderId: string | null; search: { enabled: boolean } }>(
      '/providers',
    ),
  testProvider: (id: string) =>
    apiRequest<{ ok: boolean; latencyMs: number; message: string; model?: string }>(`/providers/${id}/test`, {
      method: 'POST',
    }),

  chat: (payload: ChatPayload, signal?: AbortSignal) =>
    apiRequest<ChatResponse>('/chat', { method: 'POST', body: payload, signal }),
  compare: (payload: {
    messages: { role: 'user' | 'assistant'; content: string }[];
    agent: string;
    locale: string;
    targets: { provider: string; model?: string }[];
  }) => apiRequest<CompareResponse>('/chat/compare', { method: 'POST', body: payload }),

  usage: (days = 7) => apiRequest<UsageResponse>(`/usage?days=${days}`),
  audit: (limit = 50) => apiRequest<{ entries: AuditEntry[] }>(`/usage/audit?limit=${limit}`),

  syncPush: (changes: { collection: string; id: string; updatedAt: number; deleted: boolean; data: unknown }[]) =>
    apiRequest<SyncPushResponse>('/sync/push', { method: 'POST', body: { changes } }),
  syncPull: (since: number) => apiRequest<SyncPullResponse>(`/sync/pull?since=${since}`),
  syncStatus: () =>
    apiRequest<{ counts: Record<string, { count: number; lastUpdatedAt: number | null }> }>('/sync/status'),
  syncReset: () => apiRequest<{ ok: true; removed: number }>('/sync/reset', { method: 'POST', body: { confirm: 'DELETE' } }),

  extractFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<{ name: string; text: string; chars: number; truncated: boolean; limit: number }>(
      '/files/extract',
      { method: 'POST', formData, timeoutMs: 60_000 },
    );
  },

  adminOverview: () => apiRequest<AdminOverview>('/admin/overview'),
  adminPlans: () => apiRequest<{ plans: Plan[] }>('/admin/plans'),
  adminSavePlans: (plans: Plan[]) => apiRequest<{ plans: Plan[] }>('/admin/plans', { method: 'PUT', body: { plans } }),
  adminUsers: () => apiRequest<{ users: AdminUser[] }>('/admin/users'),
  adminSetPlan: (userId: string, planId: string) =>
    apiRequest<{ ok: true }>(`/admin/users/${userId}/plan`, { method: 'POST', body: { planId } }),
  adminAudit: (limit = 100) => apiRequest<{ entries: AuditEntry[] }>(`/admin/audit?limit=${limit}`),

  billingStatus: () =>
    apiRequest<{ configured: boolean; webhookConfigured: boolean; testMode: boolean; planId: string; plans: Plan[] }>(
      '/billing/status',
    ),
  checkout: (planId: string) => apiRequest<{ url: string }>('/billing/checkout', { method: 'POST', body: { planId } }),
};
