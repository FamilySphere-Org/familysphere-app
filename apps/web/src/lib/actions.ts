import { createNote, createProject, createTask, deleteTask, saveNote, saveProject, saveTask } from './repo';

export type ActionType = 'create_task' | 'create_note' | 'create_project' | 'delete_task';

export interface ProposedAction {
  type: ActionType;
  title: string;
  note?: string;
  dueDate?: string;
  taskId?: string;
}

const BLOCK_PATTERN = /```rifd-action\s*([\s\S]*?)```/gi;
const DONE_KEY = 'rifd.actions.done';

function asString(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, max);
}

export function normalizeAction(value: unknown): ProposedAction | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const type = raw.type;
  if (type !== 'create_task' && type !== 'create_note' && type !== 'create_project' && type !== 'delete_task') {
    return null;
  }
  const title = asString(raw.title, 200) ?? asString(raw.name, 120) ?? '';
  if (!title) return null;
  const note = asString(raw.note ?? raw.content ?? raw.description, 2000);
  const dueDateRaw = asString(raw.dueDate, 10);
  const dueDate = dueDateRaw && /^\d{4}-\d{2}-\d{2}$/.test(dueDateRaw) ? dueDateRaw : undefined;
  const taskId = asString(raw.taskId ?? raw.id, 80);
  if (type === 'delete_task' && !taskId) return null;
  return { type, title, note, dueDate, taskId };
}

/** يفصل كتل الإجراءات عن نص الإجابة ويعرضها كبطاقات تأكيد. */
export function parseAssistantContent(raw: string): { text: string; actions: ProposedAction[] } {
  const actions: ProposedAction[] = [];
  const text = raw
    .replace(BLOCK_PATTERN, (_match, json: string) => {
      try {
        const action = normalizeAction(JSON.parse(json.trim()));
        if (action) actions.push(action);
      } catch {
        // كتلة غير صالحة: تُحذف بصمت ولا تُنفَّذ.
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { text, actions };
}

export function actionKey(messageId: string, index: number): string {
  return `${messageId}:${index}`;
}

function readDone(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function isActionDone(key: string): boolean {
  return Boolean(readDone()[key]);
}

export function markActionDone(key: string): void {
  try {
    const done = readDone();
    done[key] = Date.now();
    localStorage.setItem(DONE_KEY, JSON.stringify(done));
  } catch {
    // تجاهل أخطاء التخزين
  }
}

export async function executeAction(action: ProposedAction): Promise<{ summary: string }> {
  switch (action.type) {
    case 'create_task': {
      await saveTask(createTask({ title: action.title, notes: action.note, dueDate: action.dueDate }));
      return { summary: action.title };
    }
    case 'create_note': {
      await saveNote(createNote({ title: action.title, content: action.note ?? '' }));
      return { summary: action.title };
    }
    case 'create_project': {
      await saveProject(createProject({ name: action.title, description: action.note }));
      return { summary: action.title };
    }
    case 'delete_task': {
      await deleteTask(action.taskId!);
      return { summary: action.title };
    }
  }
}
