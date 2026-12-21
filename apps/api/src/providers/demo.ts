import type { ChatMessage } from '../types.js';
import type { Provider, ProviderRequest, ProviderResponse } from './types.js';

const NOTICE = {
  ar: '⚠️ وضع العرض التجريبي: هذه إجابة مبنية على قوالب محلية داخل رِفد، وليست صادرة عن نموذج ذكاء اصطناعي. لتفعيل إجابات حقيقية أضف مفتاح مزوّد في متغيرات بيئة الخادم.',
  en: '⚠️ Demo mode: this answer is built from local templates inside Rifd, not produced by an AI model. Add a provider key in the server environment variables to enable real answers.',
};

function lastUserMessage(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.role === 'user') return message.content.trim();
  }
  return '';
}

function excerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function demoBody(agent: string, question: string, locale: 'ar' | 'en'): string {
  if (locale === 'en') {
    const q = excerpt(question) || '(no question)';
    switch (agent) {
      case 'search':
        return `**Your question:** “${q}”\n\nLive web search is not enabled on this server, so no sources can be cited. To enable it, set \`TAVILY_API_KEY\` on the server.\n\n**How to research this safely:**\n1. Define the exact question and its scope.\n2. Prefer primary sources (official docs, standards, filings).\n3. Record the access date for every source.\n4. Separate facts from your own conclusions.`;
      case 'writing':
        return `**Your request:** “${q}”\n\n**Draft outline:**\n1. Opening that states the benefit in one sentence.\n2. Two or three concrete points with examples.\n3. A short closing with a clear next step.\n\nSet a provider key to generate a real draft in your tone.`;
      case 'summarize':
        return `**Text to summarize:** “${q}”\n\n**Summary template:**\n- Core idea: …\n- Key points: …\n- Missing or needs verification: …\n\nAttach a text file or paste the full text with a real provider enabled for an actual summary.`;
      case 'planning':
        return `**Goal:** “${q}”\n\n**Plan template:**\n1. Phase 1 — clarify the goal and constraints.\n2. Phase 2 — execute the smallest useful step.\n3. Phase 3 — review results and adjust.\n\nUse the confirmation card to turn any step into a real task.`;
      case 'files':
        return `**File analysis:** “${q}”\n\nNo file text was analyzed in demo mode. Attach a .txt, .md, .csv, .json or .html file (up to 2 MB) and enable a provider key for a real analysis.`;
      default:
        return `**Your question:** “${q}”\n\n**Thinking framework:**\n1. What exactly are you deciding or learning?\n2. What do you already know, and what is missing?\n3. What is the smallest next step you can verify?\n4. What would change your mind?`;
    }
  }

  const q = excerpt(question) || '(لا يوجد سؤال)';
  switch (agent) {
    case 'search':
      return `**سؤالك:** «${q}»\n\nالبحث الحي غير مفعّل على هذا الخادم، لذلك لا يمكن الاستشهاد بمصادر. لتفعيله يضبط المالك المتغير \`TAVILY_API_KEY\` على الخادم.\n\n**كيف تبحث بأمان:**\n1. حدّد السؤال بدقة ونطاقه الزمني.\n2. قدّم المصادر الأولية (وثائق رسمية، معايير، تقارير).\n3. سجّل تاريخ الاطّلاع لكل مصدر.\n4. افصل الحقائق عن استنتاجاتك.`;
    case 'writing':
      return `**طلبك:** «${q}»\n\n**مخطط مسوّدة:**\n1. افتتاحية تذكر الفائدة في جملة واحدة.\n2. فكرتان أو ثلاث بأمثلة ملموسة.\n3. خاتمة قصيرة بخطوة تالية واضحة.\n\nأضف مفتاح مزوّد لتوليد مسوّدة حقيقية بنبرتك.`;
    case 'summarize':
      return `**النص المطلوب تلخيصه:** «${q}»\n\n**قالب التلخيص:**\n- الفكرة المركزية: …\n- النقاط الأساسية: …\n- ما لم يُذكر أو يحتاج تحققًا: …\n\nأرفق ملفًا نصيًا أو الصق النص كاملًا مع تفعيل مزوّد للحصول على تلخيص فعلي.`;
    case 'planning':
      return `**الهدف:** «${q}»\n\n**قالب خطة:**\n1. المرحلة الأولى — توضيح الهدف والقيود.\n2. المرحلة الثانية — تنفيذ أصغر خطوة مفيدة.\n3. المرحلة الثالثة — مراجعة النتائج والتعديل.\n\nاستخدم بطاقة التأكيد لتحويل أي خطوة إلى مهمة حقيقية.`;
    case 'files':
      return `**تحليل الملف:** «${q}»\n\nلم يُحلَّل نص أي ملف في وضع العرض. أرفق ملفًا نصيًا (.txt أو .md أو .csv أو .json أو .html) بحجم أقصى 2 ميغابايت، وفعّل مفتاح مزوّد لتحليل حقيقي.`;
    default:
      return `**سؤالك:** «${q}»\n\n**إطار تفكير مقترح:**\n1. ما القرار أو المعرفة التي تحتاجها بالضبط؟\n2. ماذا تعرف الآن، وما الناقص؟\n3. ما أصغر خطوة تالية يمكن التحقق منها؟\n4. ما الذي قد يغيّر رأيك؟`;
  }
}

export class DemoProvider implements Provider {
  readonly id = 'demo';
  readonly name = 'وضع العرض';
  readonly kind = 'demo' as const;
  readonly envVar = null;
  readonly models = ['rifd-demo'];
  readonly note = {
    ar: 'إجابات بقوالب محلية واضحة التمييز، لا تتصل بأي نموذج ذكاء اصطناعي.',
    en: 'Clearly labelled local template answers; no AI model is contacted.',
  };
  readonly configured = true;

  async chat(req: ProviderRequest): Promise<ProviderResponse> {
    const agent = req.agent ?? 'general';
    const question = lastUserMessage(req.messages);
    const body = demoBody(agent, question, req.locale);
    return {
      text: `${NOTICE[req.locale]}\n\n${body}`,
      model: this.models[0]!,
    };
  }

  async test(): Promise<ProviderResponse> {
    return { text: 'ok', model: this.models[0]! };
  }
}
