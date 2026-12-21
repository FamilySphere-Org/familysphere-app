import type { Localized } from './marketing';

export interface LegalSection {
  title: Localized;
  body: Localized[];
}

export const LEGAL_UPDATED = '2026-12-21';

export const TERMS: LegalSection[] = [
  {
    title: { ar: 'طبيعة الخدمة', en: 'Nature of the service' },
    body: [
      {
        ar: 'رِفد تطبيق مساعد ذكاء اصطناعي. الإجابات تُولَّد آليًا وقد تكون غير دقيقة أو ناقصة، ولا تُعدّ نصيحة قانونية أو طبية أو مالية.',
        en: 'Rifd is an AI assistant app. Answers are generated automatically and may be inaccurate or incomplete; they are not legal, medical or financial advice.',
      },
    ],
  },
  {
    title: { ar: 'حسابك ومسؤوليتك', en: 'Your account and responsibility' },
    body: [
      {
        ar: 'أنت مسؤول عن سرية كلمة مرورك وعن كل نشاط يجري عبر حسابك. يجب أن تكون البيانات التي تدخلها مشروعة وألا تنتهك حقوق الآخرين.',
        en: 'You are responsible for keeping your password confidential and for all activity through your account. Data you enter must be lawful and must not infringe others’ rights.',
      },
    ],
  },
  {
    title: { ar: 'الاستخدام المقبول', en: 'Acceptable use' },
    body: [
      {
        ar: 'يُمنع استخدام الخدمة لإنتاج محتوى ضار أو مخالف للقانون، أو لمحاولة تجاوز حدود الاستخدام أو اختراق الخدمة أو إساءة استخدام مزوّدي النماذج.',
        en: 'You may not use the service to produce harmful or unlawful content, to bypass usage limits, to attack the service, or to abuse model providers.',
      },
    ],
  },
  {
    title: { ar: 'المزوّدون الخارجيون', en: 'Third-party providers' },
    body: [
      {
        ar: 'عند تفعيل مزوّد ذكاء اصطناعي، تُرسَل رسائلك إلى واجهته الرسمية وتخضع لشروطه وسياسة خصوصيته. لا نتحكم في تلك الخدمات ولا نضمن استمرارها.',
        en: 'When an AI provider is enabled, your messages are sent to its official API and are subject to its terms and privacy policy. We do not control those services and cannot guarantee their availability.',
      },
    ],
  },
  {
    title: { ar: 'حدود الاستخدام والخطط', en: 'Usage limits and plans' },
    body: [
      {
        ar: 'تُطبَّق حدود استخدام متجددة كل 24 ساعة، وتظهر داخل التطبيق. قد تتغير الحدود أو الأسعار من لوحة الإدارة، ولا يبدأ أي دفع حقيقي قبل إعداد المالك وربط مزوّد الدفع.',
        en: 'Usage limits renew every 24 hours and are visible in the app. Limits or prices may change from the admin panel, and no real payment starts before the owner configures a payment provider.',
      },
    ],
  },
  {
    title: { ar: 'إخلاء المسؤولية', en: 'Disclaimer' },
    body: [
      {
        ar: 'تُقدَّم الخدمة «كما هي» دون ضمانات صريحة أو ضمنية. لا نضمن أن تكون الإجابات صحيحة أو خالية من الانقطاع، ومسؤولية التحقق من النتائج قبل الاعتماد عليها تقع عليك.',
        en: 'The service is provided “as is” without express or implied warranties. We do not guarantee that answers are correct or uninterrupted; you are responsible for verifying results before relying on them.',
      },
    ],
  },
  {
    title: { ar: 'إنهاء الاستخدام', en: 'Termination' },
    body: [
      {
        ar: 'يمكنك حذف حسابك من الإعدادات في أي وقت. وقد نوقف الوصول عند إساءة الاستخدام أو عند الحاجة لحماية الخدمة والمستخدمين.',
        en: 'You can delete your account from Settings at any time. We may suspend access for abuse or when needed to protect the service and its users.',
      },
    ],
  },
  {
    title: { ar: 'التغييرات على الشروط', en: 'Changes to these terms' },
    body: [
      {
        ar: 'قد نحدّث هذه الشروط. سيظهر تاريخ التحديث أعلى الصفحة، ويُعدّ استمرارك في الاستخدام موافقة على النسخة المحدّثة.',
        en: 'We may update these terms. The update date appears at the top of the page, and continued use means acceptance of the updated version.',
      },
    ],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    title: { ar: 'ما نحفظه على جهازك', en: 'What we store on your device' },
    body: [
      {
        ar: 'المحادثات والمهام والملاحظات والمشاريع وتفضيلات المظهر واللغة تُحفظ في IndexedDB داخل متصفحك. تبقى متاحة دون اتصال، ويمكنك تصديرها أو مسحها من الإعدادات.',
        en: 'Chats, tasks, notes, projects and appearance/language preferences are stored in IndexedDB inside your browser. They remain available offline and can be exported or cleared from Settings.',
      },
    ],
  },
  {
    title: { ar: 'ما يُرسَل إلى الخادم', en: 'What is sent to the server' },
    body: [
      {
        ar: 'عند إرسال سؤال إلى نموذج، يُرسَل نص المحادثة الحديثة إلى خادم رِفد ثم إلى مزوّد النموذج المختار عبر واجهته الرسمية. دون تسجيل دخول لا يُخزَّن النص على الخادم. عند تسجيل الدخول تُزامَن مساحة عملك — بما فيها المحادثات — إلى قاعدة بيانات خادمك لتظهر على أجهزتك، ويمكنك حذفها من الإعدادات. سجل التدقيق لا يحتوي نص الرسائل.',
        en: 'When you send a question to a model, the recent conversation text goes to the Rifd server and then to the chosen model provider through its official API. Without signing in, the text is not stored on the server. When you sign in, your workspace — including chats — syncs to your server database so it appears on your devices, and you can delete it from Settings. The audit log contains no message text.',
      },
    ],
  },
  {
    title: { ar: 'الحساب والمزامنة', en: 'Account and sync' },
    body: [
      {
        ar: 'الحساب اختياري. عند تفعيله نحفظ بريدك واسمك وكلمة مرور مشفّرة (scrypt) ونسخة من مساحة عملك لمزامنتها بين أجهزتك. يمكنك حذف الحساب والبيانات المزامنة نهائيًا من الإعدادات.',
        en: 'An account is optional. When enabled we store your email, name, a hashed password (scrypt) and a copy of your workspace to sync across devices. You can permanently delete the account and synced data from Settings.',
      },
    ],
  },
  {
    title: { ar: 'ملفات تحليل النصوص', en: 'Text analysis files' },
    body: [
      {
        ar: 'عند إرفاق ملف نصي يُستخرج نصه على الخادم ولا يُحفظ هناك. يُضمَّن النص المستخرج في رسالتك ويُرسَل إلى المزوّد عند إرسالها. الحد الأقصى 2 ميغابايت وأنواع نصية محددة فقط.',
        en: 'When you attach a text file, its text is extracted on the server and not stored there. The extracted text is embedded in your message and sent to the provider when you send it. The limit is 2 MB and only specific text types are accepted.',
      },
    ],
  },
  {
    title: { ar: 'ملفات تعريف الارتباط', en: 'Cookies' },
    body: [
      {
        ar: 'نستخدم كوكي جلسة واحدة (httpOnly) لتسجيل الدخول فقط. لا نستخدم كوكيز إعلانية أو تتبّعًا عبر المواقع.',
        en: 'We use a single httpOnly session cookie for sign-in only. We use no advertising cookies or cross-site tracking.',
      },
    ],
  },
  {
    title: { ar: 'الأمان', en: 'Security' },
    body: [
      {
        ar: 'نستخدم تشفير كلمات المرور، وكوكي جلسة آمنًا، وتحققًا من المدخلات، وتحديدًا لمعدّل الطلبات، وترويسات حماية. نسخة المزامنة تُخزَّن في قاعدة بيانات الخادم دون تشفير على مستوى الحقول، لذا استخدم خادمًا موثوقًا ونسخًا احتياطية محمية. لا يوجد نظام آمن تمامًا.',
        en: 'We use password hashing, a secure session cookie, input validation, rate limiting and security headers. The synced copy is stored in the server database without field-level encryption, so use a trusted server and protected backups. No system is perfectly secure.',
      },
    ],
  },
  {
    title: { ar: 'حقوقك', en: 'Your rights' },
    body: [
      {
        ar: 'يمكنك الوصول إلى بياناتك وتصديرها وتصحيحها وحذفها من الإعدادات. للطلبات المتعلقة بالخصوصية تواصل مع مالك الخادم الذي تستخدم نسخته من رِفد.',
        en: 'You can access, export, correct and delete your data from Settings. For privacy requests, contact the owner of the Rifd server you use.',
      },
    ],
  },
  {
    title: { ar: 'الأطفال', en: 'Children' },
    body: [
      {
        ar: 'الخدمة غير موجّهة للأطفال دون 13 عامًا، ولا نجمع بياناتهم عن قصد. إذا علمت أن طفلًا أنشأ حسابًا فاطلب من مالك الخادم حذفه.',
        en: 'The service is not directed to children under 13, and we do not knowingly collect their data. If you learn a child created an account, ask the server owner to delete it.',
      },
    ],
  },
];
