import { ApiError } from './api';
import type { DictKey } from '../i18n';

const MAP: Record<string, DictKey> = {
  NETWORK: 'error.network',
  TIMEOUT: 'error.timeout',
  AUTH_REQUIRED: 'error.authRequired',
  PLAN_LIMIT: 'error.planLimit',
  PROVIDER_NOT_CONFIGURED: 'error.providerNotConfigured',
  PROVIDER_REQUIRES_AUTH: 'error.providerRequiresAuth',
  RATE_LIMITED: 'error.rateLimited',
  BILLING_DISABLED: 'error.billingDisabled',
  PRICE_NOT_CONFIGURED: 'error.priceNotConfigured',
  FILE_TOO_LARGE: 'error.fileTooLarge',
  FILE_TYPE_UNSUPPORTED: 'error.fileType',
  INVALID_CREDENTIALS: 'error.invalidCredentials',
  EMAIL_TAKEN: 'error.emailTaken',
  VALIDATION_ERROR: 'error.validation',
  PROVIDER_AUTH: 'error.providerAuth',
  PROVIDER_UNAVAILABLE: 'error.providerUnavailable',
  PROVIDER_TIMEOUT: 'error.timeout',
  MESSAGE_TOO_LONG: 'error.validation',
  CSRF_REQUIRED: 'error.generic',
};

export function errorKey(code?: string): DictKey {
  if (!code) return 'error.generic';
  return MAP[code] ?? 'error.generic';
}

export function describeError(error: unknown, t: (key: DictKey) => string): string {
  if (error instanceof ApiError) return t(errorKey(error.code));
  return t('error.generic');
}
