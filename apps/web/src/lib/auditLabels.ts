import type { Locale } from '../i18n';

const LABELS: Record<string, { ar: string; en: string }> = {
  'auth.register': { ar: 'إنشاء حساب', en: 'Account created' },
  'auth.login': { ar: 'تسجيل دخول', en: 'Signed in' },
  'me.update': { ar: 'تحديث الملف الشخصي', en: 'Profile updated' },
  'me.password': { ar: 'تغيير كلمة المرور', en: 'Password changed' },
  'me.delete': { ar: 'حذف الحساب', en: 'Account deleted' },
  'chat.request': { ar: 'طلب إلى نموذج', en: 'Model request' },
  'chat.compare': { ar: 'مقارنة نماذج', en: 'Model comparison' },
  'file.extract': { ar: 'تحليل ملف', en: 'File analysed' },
  'sync.push': { ar: 'رفع تغييرات', en: 'Changes pushed' },
  'sync.reset': { ar: 'مسح بيانات المزامنة', en: 'Synced data cleared' },
  'provider.test': { ar: 'اختبار مزوّد', en: 'Provider tested' },
  'admin.plans.update': { ar: 'تعديل الخطط', en: 'Plans updated' },
  'admin.user.plan': { ar: 'تغيير خطة مستخدم', en: 'User plan changed' },
  'billing.checkout': { ar: 'بدء الدفع', en: 'Checkout started' },
  'billing.activated': { ar: 'تفعيل الاشتراك', en: 'Subscription activated' },
  'billing.cancelled': { ar: 'إلغاء الاشتراك', en: 'Subscription cancelled' },
};

export function auditLabel(kind: string, locale: Locale): string {
  return LABELS[kind]?.[locale] ?? kind;
}

export function auditDetail(kind: string, detail: unknown, locale: Locale): string {
  if (!detail || typeof detail !== 'object') return '';
  const value = detail as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof value.provider === 'string') parts.push(value.provider);
  if (typeof value.model === 'string' && value.model) parts.push(value.model);
  if (typeof value.agent === 'string') parts.push(value.agent);
  if (typeof value.demo === 'boolean' && value.demo) parts.push(locale === 'ar' ? 'عرض تجريبي' : 'demo');
  if (typeof value.name === 'string') parts.push(value.name);
  if (typeof value.planId === 'string') parts.push(value.planId);
  if (typeof value.ok === 'boolean') parts.push(value.ok ? (locale === 'ar' ? 'نجح' : 'ok') : locale === 'ar' ? 'فشل' : 'failed');
  if (kind === 'sync.push' && typeof value.applied === 'number') {
    parts.push(locale === 'ar' ? `${value.applied} تغيير` : `${value.applied} changes`);
  }
  return parts.join(' · ');
}
