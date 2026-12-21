import type { IconName } from '../components/Icon';
import type { Locale } from '../i18n';

export interface Localized {
  ar: string;
  en: string;
}

export interface Feature {
  icon: IconName;
  title: Localized;
  body: Localized;
}

export function pick(value: Localized, locale: Locale): string {
  return value[locale];
}

export const FEATURES: Feature[] = [
  {
    icon: 'chat',
    title: { ar: 'محادثة منظمة', en: 'Organised chat' },
    body: {
      ar: 'محادثات متعددة، بحث فوري، نسخ الإجابة، ووكلاء متخصصون لكل نوع من العمل.',
      en: 'Multiple conversations, instant search, answer copying, and specialised agents for each kind of work.',
    },
  },
  {
    icon: 'sparkles',
    title: { ar: 'وكلاء متخصصون', en: 'Specialised agents' },
    body: {
      ar: 'باحث، كاتب، ملخّص، مخطّط، ومحلّل ملفات — كل وكيل له قواعد واضحة ولا ينفّذ إجراءً دون تأكيدك.',
      en: 'Research, writing, summarising, planning and file analysis — each with clear rules and no action without your confirmation.',
    },
  },
  {
    icon: 'tasks',
    title: { ar: 'مهام وملاحظات ومشاريع', en: 'Tasks, notes and projects' },
    body: {
      ar: 'حوّل أي اقتراح من المحادثة إلى مهمة بضغطة، ونظّم عملك في مشاريع بسيطة.',
      en: 'Turn any suggestion from chat into a task in one tap, and organise work into simple projects.',
    },
  },
  {
    icon: 'wifiOff',
    title: { ar: 'يعمل دون إنترنت', en: 'Works offline' },
    body: {
      ar: 'الواجهة والبيانات المحلية تعمل بلا شبكة، وتُزامَن التغييرات تلقائيًا عند عودتها.',
      en: 'The interface and local data work with no network, and changes sync automatically when it returns.',
    },
  },
  {
    icon: 'shield',
    title: { ar: 'خصوصية بالتصميم', en: 'Privacy by design' },
    body: {
      ar: 'نص محادثاتك لا يُخزَّن على الخادم. سجل التدقيق يحفظ نوع الطلب وزمنه فقط.',
      en: 'Your chat text is not stored on the server. The audit log keeps only the request type and time.',
    },
  },
  {
    icon: 'key',
    title: { ar: 'مزوّدون شفافون', en: 'Transparent providers' },
    body: {
      ar: 'لا يظهر أي مزوّد متصلًا قبل ضبط مفتاحه واختباره، ووضع العرض معلَّم بوضوح دائمًا.',
      en: 'No provider shows as connected before its key is set and tested, and demo mode is always clearly labelled.',
    },
  },
];

export const STEPS: { title: Localized; body: Localized }[] = [
  {
    title: { ar: 'اختر وكيلًا', en: 'Pick an agent' },
    body: {
      ar: 'باحث للتحقق، كاتب للصياغة، مخطّط للتنفيذ، أو مساعد عام لكل شيء.',
      en: 'Research to verify, writing to draft, planner to execute, or the general assistant for anything.',
    },
  },
  {
    title: { ar: 'اكتب أو أرفق', en: 'Write or attach' },
    body: {
      ar: 'اكتب سؤالك، أو أرفق ملفًا نصيًا صغيرًا ليحلله الوكيل معك.',
      en: 'Write your question, or attach a small text file for the agent to analyse with you.',
    },
  },
  {
    title: { ar: 'نظّم واحفظ', en: 'Organise and keep' },
    body: {
      ar: 'حوّل الاقتراحات إلى مهام أو ملاحظات، وستبقى محفوظة حتى بلا اتصال.',
      en: 'Turn suggestions into tasks or notes, and they stay saved even offline.',
    },
  },
];

export const FAQS: { q: Localized; a: Localized }[] = [
  {
    q: { ar: 'هل يعمل رِفد دون إنترنت فعلًا؟', en: 'Does Rifd really work offline?' },
    a: {
      ar: 'الواجهة والمحادثات المحفوظة والمهام والملاحظات تعمل دون اتصال. أما إرسال سؤال إلى نموذج سحابي فيتطلب اتصالًا، ولا نوهمك بغير ذلك.',
      en: 'The interface, saved chats, tasks and notes work offline. Sending a question to a cloud model needs a connection, and we never pretend otherwise.',
    },
  },
  {
    q: { ar: 'هل تحفظون محتوى محادثاتي؟', en: 'Do you store my chat content?' },
    a: {
      ar: 'لا. يُحفظ نص المحادثة في متصفحك، ويُزامَن مع حسابك فقط إذا سجّلت الدخول. الخادم يسجّل نوع الطلب وزمنه واسم المزوّد بلا محتوى.',
      en: 'No. Chat text is stored in your browser and syncs to your account only if you sign in. The server records the request type, time and provider name without content.',
    },
  },
  {
    q: { ar: 'هل أحتاج حسابًا أو بطاقة بنكية؟', en: 'Do I need an account or a card?' },
    a: {
      ar: 'لا. يمكنك استخدام وضع العرض محليًا دون حساب. الحساب اختياري للمزامنة، والدفع غير مفعّل حتى يضبطه المالك.',
      en: 'No. You can use demo mode locally without an account. An account is optional for sync, and payments stay off until the owner configures them.',
    },
  },
  {
    q: { ar: 'أي النماذج متاحة الآن؟', en: 'Which models are available now?' },
    a: {
      ar: 'وضع العرض متاح دائمًا، ومزوّدو OpenAI وAnthropic يظهران فقط بعد ضبط مفتاحهما واختبارهما. صفحة الحالة تعرض الحقيقة كما هي.',
      en: 'Demo mode is always available. OpenAI and Anthropic appear only after their keys are set and tested. The status page shows the truth as it is.',
    },
  },
];
