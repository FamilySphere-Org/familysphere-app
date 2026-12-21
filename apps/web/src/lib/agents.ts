import type { IconName } from '../components/Icon';
import type { AgentId } from './types';

export interface AgentDefinition {
  id: AgentId;
  label: { ar: string; en: string };
  description: { ar: string; en: string };
  icon: IconName;
}

export const AGENTS: AgentDefinition[] = [
  {
    id: 'general',
    label: { ar: 'مساعد عام', en: 'General' },
    description: { ar: 'أسئلة عامة وشرح وتفكير منظم', en: 'General questions, explanations and structured thinking' },
    icon: 'sparkles',
  },
  {
    id: 'search',
    label: { ar: 'باحث', en: 'Research' },
    description: { ar: 'بحث في الويب مع مصادر عند تفعيله', en: 'Web research with sources when enabled' },
    icon: 'search',
  },
  {
    id: 'writing',
    label: { ar: 'كاتب', en: 'Writing' },
    description: { ar: 'صياغة وتحسين النصوص', en: 'Drafting and improving text' },
    icon: 'edit',
  },
  {
    id: 'summarize',
    label: { ar: 'ملخّص', en: 'Summarize' },
    description: { ar: 'تلخيص نصوص ومستندات', en: 'Summarizing texts and documents' },
    icon: 'notes',
  },
  {
    id: 'planning',
    label: { ar: 'مخطّط', en: 'Planner' },
    description: { ar: 'خطط ومهام قابلة للتنفيذ', en: 'Actionable plans and tasks' },
    icon: 'tasks',
  },
  {
    id: 'files',
    label: { ar: 'محلّل ملفات', en: 'Files' },
    description: { ar: 'تحليل نص ملف مرفق', en: 'Analyzing attached file text' },
    icon: 'paperclip',
  },
];

export function agentLabel(id: AgentId, locale: 'ar' | 'en'): string {
  return AGENTS.find((agent) => agent.id === id)?.label[locale] ?? id;
}
