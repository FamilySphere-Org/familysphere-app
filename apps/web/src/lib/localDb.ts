import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AgentId, CompareResult } from './types';

export type Collection = 'conversations' | 'messages' | 'tasks' | 'notes' | 'projects';

export interface BaseRecord {
  id: string;
  updatedAt: number;
  deleted: boolean;
  createdAt: number;
}

export interface ConversationRecord extends BaseRecord {
  title: string;
  agent: AgentId;
  providerId: string;
  model: string;
}

export interface MessageMeta {
  providerId?: string;
  providerName?: string;
  model?: string;
  demo?: boolean;
  latencyMs?: number;
  citations?: { title: string; url: string }[];
  error?: string;
  compare?: CompareResult[];
  usage?: { inputTokens?: number; outputTokens?: number };
  fileNames?: string[];
  offline?: boolean;
  pendingText?: string;
}

export interface MessageRecord extends BaseRecord {
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  meta?: MessageMeta;
}

export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'low' | 'normal' | 'high';

export interface TaskRecord extends BaseRecord {
  title: string;
  notes?: string;
  status: TaskStatus;
  dueDate?: string;
  projectId?: string;
  priority: TaskPriority;
}

export interface NoteRecord extends BaseRecord {
  title: string;
  content: string;
  tags: string[];
}

export interface ProjectRecord extends BaseRecord {
  name: string;
  description?: string;
  color: string;
}

export interface PendingEntry {
  key: string;
  collection: Collection;
  id: string;
  updatedAt: number;
}

interface MetaEntry {
  key: string;
  value: unknown;
}

interface RifdDB extends DBSchema {
  conversations: { key: string; value: ConversationRecord };
  messages: { key: string; value: MessageRecord; indexes: { 'by-conversation': string } };
  tasks: { key: string; value: TaskRecord };
  notes: { key: string; value: NoteRecord };
  projects: { key: string; value: ProjectRecord };
  pending: { key: string; value: PendingEntry };
  meta: { key: string; value: MetaEntry };
}

type UntypedDb = {
  put(store: string, value: unknown): Promise<unknown>;
  get(store: string, key: string): Promise<unknown>;
  getAll(store: string): Promise<unknown[]>;
  getAllFromIndex(store: string, index: string, query: string): Promise<unknown[]>;
  count(store: string): Promise<number>;
  clear(store: string): Promise<void>;
};

let scope = 'guest';
let dbPromise: Promise<IDBPDatabase<RifdDB>> | null = null;

export function newId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function now(): number {
  return Date.now();
}

function databaseName(scopeKey: string): string {
  return `rifd-local-${scopeKey}`;
}

export function setLocalScope(userId: string | null): void {
  const next = userId ? `u-${userId}` : 'guest';
  if (next !== scope) {
    scope = next;
    dbPromise = null;
  }
}

export function getLocalScope(): string {
  return scope;
}

function upgrade(database: IDBPDatabase<RifdDB>): void {
  if (!database.objectStoreNames.contains('conversations')) {
    database.createObjectStore('conversations', { keyPath: 'id' });
  }
  if (!database.objectStoreNames.contains('messages')) {
    const messages = database.createObjectStore('messages', { keyPath: 'id' });
    messages.createIndex('by-conversation', 'conversationId');
  }
  if (!database.objectStoreNames.contains('tasks')) {
    database.createObjectStore('tasks', { keyPath: 'id' });
  }
  if (!database.objectStoreNames.contains('notes')) {
    database.createObjectStore('notes', { keyPath: 'id' });
  }
  if (!database.objectStoreNames.contains('projects')) {
    database.createObjectStore('projects', { keyPath: 'id' });
  }
  if (!database.objectStoreNames.contains('pending')) {
    database.createObjectStore('pending', { keyPath: 'key' });
  }
  if (!database.objectStoreNames.contains('meta')) {
    database.createObjectStore('meta', { keyPath: 'key' });
  }
}

export function getDb(): Promise<IDBPDatabase<RifdDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RifdDB>(databaseName(scope), 1, { upgrade });
  }
  return dbPromise;
}

async function raw(): Promise<UntypedDb> {
  return (await getDb()) as unknown as UntypedDb;
}

function notify(collection: Collection): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('rifd:local-change', { detail: { collection } }));
  }
}

export async function putRecord(collection: Collection, record: BaseRecord, markPending = true): Promise<void> {
  const database = await raw();
  await database.put(collection, record);
  if (markPending) {
    await database.put('pending', {
      key: `${collection}:${record.id}`,
      collection,
      id: record.id,
      updatedAt: record.updatedAt,
    } satisfies PendingEntry);
  }
  notify(collection);
}

export async function getRecord<T extends BaseRecord>(collection: Collection, id: string): Promise<T | undefined> {
  const database = await raw();
  return (await database.get(collection, id)) as T | undefined;
}

export async function listAll<T extends BaseRecord>(collection: Collection, includeDeleted = false): Promise<T[]> {
  const database = await raw();
  const rows = (await database.getAll(collection)) as T[];
  return includeDeleted ? rows : rows.filter((row) => !row.deleted);
}

export async function listMessages(conversationId: string, includeDeleted = false): Promise<MessageRecord[]> {
  const database = await raw();
  const rows = (await database.getAllFromIndex('messages', 'by-conversation', conversationId)) as MessageRecord[];
  return rows
    .filter((row) => includeDeleted || !row.deleted)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function softDelete(collection: Collection, id: string): Promise<void> {
  const record = await getRecord<BaseRecord>(collection, id);
  if (!record) return;
  await putRecord(collection, { ...record, deleted: true, updatedAt: now() });
}

export async function markPending(collection: Collection, id: string, updatedAt: number): Promise<void> {
  const database = await raw();
  await database.put('pending', {
    key: `${collection}:${id}`,
    collection,
    id,
    updatedAt,
  } satisfies PendingEntry);
}

export async function listPending(): Promise<PendingEntry[]> {
  const database = await raw();
  return (await database.getAll('pending')) as PendingEntry[];
}

export async function clearPending(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const tx = (await getDb()).transaction('pending', 'readwrite');
  await Promise.all(keys.map((key) => tx.store.delete(key)));
  await tx.done;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const database = await raw();
  const row = (await database.get('meta', key)) as MetaEntry | undefined;
  return row?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const database = await raw();
  await database.put('meta', { key, value } satisfies MetaEntry);
}

export async function countRecords(): Promise<number> {
  const database = await raw();
  const collections: Collection[] = ['conversations', 'messages', 'tasks', 'notes', 'projects'];
  const counts = await Promise.all(collections.map((collection) => database.count(collection)));
  return counts.reduce((total, value) => total + value, 0);
}

export async function clearLocalData(): Promise<void> {
  const database = await raw();
  const collections: (Collection | 'pending' | 'meta')[] = [
    'conversations',
    'messages',
    'tasks',
    'notes',
    'projects',
    'pending',
    'meta',
  ];
  for (const collection of collections) {
    await database.clear(collection);
  }
  notify('tasks');
}

export async function exportLocalData(): Promise<Record<string, unknown>> {
  const database = await raw();
  const result: Record<string, unknown> = {};
  for (const collection of ['conversations', 'messages', 'tasks', 'notes', 'projects'] as Collection[]) {
    result[collection] = await database.getAll(collection);
  }
  return result;
}

/** يطبّق تغييرًا قادمًا من الخادم دون إعادته إلى طابور الرفع. */
export async function applyRemoteChange(change: {
  collection: string;
  id: string;
  updatedAt: number;
  deleted: boolean;
  data: unknown;
}): Promise<void> {
  const collection = change.collection as Collection;
  if (!['conversations', 'messages', 'tasks', 'notes', 'projects'].includes(collection)) return;
  const local = await getRecord<BaseRecord>(collection, change.id);
  if (local && local.updatedAt > change.updatedAt) return;
  const payload = change.data as BaseRecord | null;
  if (!payload || typeof payload !== 'object') return;
  const record: BaseRecord = {
    ...payload,
    id: change.id,
    updatedAt: change.updatedAt,
    deleted: change.deleted,
  };
  await putRecord(collection, record, false);
}

/** ينقل مساحة عمل الزائر إلى حساب جديد على هذا الجهاز مرة واحدة. */
export async function transferGuestWorkspace(userId: string): Promise<number> {
  const target = await openDB<RifdDB>(databaseName(`u-${userId}`), 1, { upgrade });
  const alreadyDone = await target.get('meta', 'guestTransferred');
  if (alreadyDone) return 0;

  const guest = await openDB<RifdDB>(databaseName('guest'), 1, { upgrade });
  const targetConversations = await target.count('conversations');
  let copied = 0;

  if (targetConversations === 0) {
    const collections: Collection[] = ['conversations', 'messages', 'tasks', 'notes', 'projects'];
    for (const collection of collections) {
      const rows = (await guest.getAll(collection as never)) as unknown as BaseRecord[];
      for (const record of rows) {
        await target.put(collection as never, record as never);
        await target.put('pending', {
          key: `${collection}:${record.id}`,
          collection,
          id: record.id,
          updatedAt: record.updatedAt,
        });
        copied += 1;
      }
    }
  }

  await target.put('meta', { key: 'guestTransferred', value: Date.now() });
  return copied;
}

export async function deleteLocalDatabase(userId: string | null): Promise<void> {
  await deleteDB(databaseName(userId ? `u-${userId}` : 'guest'));
}
