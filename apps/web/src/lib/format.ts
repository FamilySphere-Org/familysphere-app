export function formatDateTime(value: string | number, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatDate(value: string | number, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-GB', { dateStyle: 'medium' }).format(date);
}

export function formatRelative(value: string | number, locale: string, now = Date.now()): string {
  const date = new Date(value).getTime();
  if (Number.isNaN(date)) return '';
  const diffSeconds = Math.round((date - now) / 1000);
  const abs = Math.abs(diffSeconds);
  const formatter = new Intl.RelativeTimeFormat(locale === 'ar' ? 'ar' : 'en', { numeric: 'auto' });
  if (abs < 60) return formatter.format(diffSeconds, 'second');
  if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86_400) return formatter.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 2_592_000) return formatter.format(Math.round(diffSeconds / 86_400), 'day');
  return formatter.format(Math.round(diffSeconds / 2_592_000), 'month');
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en').format(value);
}

export function formatPrice(amount: number | null, currency: string, locale: string): string | null {
  if (amount === null || Number.isNaN(amount)) return null;
  try {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
