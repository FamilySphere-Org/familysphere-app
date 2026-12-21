import {
  listAll,
  listMessages,
  newId,
  now,
  putRecord,
  softDelete,
  type ConversationRecord,
  type MessageMeta,
  type MessageRecord,
  type NoteRecord,
  type ProjectRecord,
  type TaskPriority,
  type TaskRecord,
  type TaskStatus,
} from './localDb';
import type { AgentId } from './types';

export const DEFAULT_AGENT: AgentId = 'general';

export function createConversation(input?: Partial<Pick<ConversationRecord, 'title' | 'agent' | 'providerId' | 'model'>>): ConversationRecord {
  const timestamp = now();
  return {
    id: newId(),
    title: input?.title?.trim() || 'محادثة جديدة',
    agent: input?.agent ?? DEFAULT_AGENT,
    providerId: input?.providerId ?? '',
    model: input?.model ?? '',
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: false,
  };
}

export async function saveConversation(record: ConversationRecord): Promise<void> {
  await putRecord('conversations', { ...record, updatedAt: now() });
}

export async function listConversations(): Promise<ConversationRecord[]> {
  const rows = await listAll<ConversationRecord>('conversations');
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function renameConversation(id: string, title: string): Promise<void> {
  const rows = await listAll<ConversationRecord>('conversations');
  const record = rows.find((row) => row.id === id);
  if (!record) return;
  await saveConversation({ ...record, title: title.trim().slice(0, 120) || record.title });
}

export async function deleteConversation(id: string): Promise<void> {
  const messages = await listMessages(id);
  for (const message of messages) {
    await softDelete('messages', message.id);
  }
  await softDelete('conversations', id);
}

export async function addMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  meta?: MessageMeta,
): Promise<MessageRecord> {
  const timestamp = now();
  const record: MessageRecord = {
    id: newId(),
    conversationId,
    role,
    content,
    meta,
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: false,
  };
  await putRecord('messages', record);
  return record;
}

export function createTask(input: {
  title: string;
  notes?: string;
  status?: TaskStatus;
  dueDate?: string;
  projectId?: string;
  priority?: TaskPriority;
}): TaskRecord {
  const timestamp = now();
  return {
    id: newId(),
    title: input.title.trim().slice(0, 200),
    notes: input.notes?.slice(0, 4000),
    status: input.status ?? 'todo',
    dueDate: input.dueDate,
    projectId: input.projectId,
    priority: input.priority ?? 'normal',
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: false,
  };
}

export async function saveTask(task: TaskRecord): Promise<void> {
  await putRecord('tasks', { ...task, updatedAt: now() });
}

export async function listTasks(): Promise<TaskRecord[]> {
  const rows = await listAll<TaskRecord>('tasks');
  return rows.sort((a, b) => {
    const order: Record<TaskStatus, number> = { todo: 0, doing: 1, done: 2 };
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return b.updatedAt - a.updatedAt;
  });
}

export async function setTaskStatus(id: string, status: TaskStatus): Promise<void> {
  const rows = await listAll<TaskRecord>('tasks');
  const task = rows.find((row) => row.id === id);
  if (!task) return;
  await saveTask({ ...task, status });
}

export async function deleteTask(id: string): Promise<void> {
  await softDelete('tasks', id);
}

export function createNote(input: { title?: string; content?: string; tags?: string[] }): NoteRecord {
  const timestamp = now();
  return {
    id: newId(),
    title: input.title?.trim().slice(0, 160) || 'ملاحظة',
    content: input.content ?? '',
    tags: input.tags ?? [],
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: false,
  };
}

export async function saveNote(note: NoteRecord): Promise<void> {
  await putRecord('notes', { ...note, updatedAt: now() });
}

export async function listNotes(): Promise<NoteRecord[]> {
  const rows = await listAll<NoteRecord>('notes');
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteNote(id: string): Promise<void> {
  await softDelete('notes', id);
}

export function createProject(input: { name: string; description?: string; color?: string }): ProjectRecord {
  const timestamp = now();
  return {
    id: newId(),
    name: input.name.trim().slice(0, 120),
    description: input.description?.slice(0, 600),
    color: input.color ?? '#0d7a63',
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: false,
  };
}

export async function saveProject(project: ProjectRecord): Promise<void> {
  await putRecord('projects', { ...project, updatedAt: now() });
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const rows = await listAll<ProjectRecord>('projects');
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteProject(id: string): Promise<void> {
  await softDelete('projects', id);
}
