import { ApiError, api } from './api';
import {
  applyRemoteChange,
  clearPending,
  getMeta,
  getRecord,
  listPending,
  setMeta,
  type BaseRecord,
  type Collection,
} from './localDb';

export type SyncState = 'idle' | 'syncing' | 'synced' | 'pending' | 'offline' | 'error' | 'local';

export interface SyncStatus {
  state: SyncState;
  pending: number;
  lastSyncAt: number | null;
  error?: string;
}

const listeners = new Set<(status: SyncStatus) => void>();
let current: SyncStatus = { state: 'idle', pending: 0, lastSyncAt: null };
let syncing = false;

function emit(next: Partial<SyncStatus>): void {
  current = { ...current, ...next };
  for (const listener of listeners) listener(current);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('rifd:sync', { detail: current }));
  }
}

export function getSyncStatus(): SyncStatus {
  return current;
}

export function subscribeSync(listener: (status: SyncStatus) => void): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshSyncStatus(userId: string | null): Promise<SyncStatus> {
  const pending = (await listPending()).length;
  const lastSyncAt = (await getMeta<number>(`lastSyncAt:${userId ?? 'guest'}`)) ?? null;
  if (!userId) {
    emit({ state: 'local', pending: 0, lastSyncAt: null });
    return current;
  }
  if (!navigator.onLine) {
    emit({ state: 'offline', pending, lastSyncAt });
    return current;
  }
  emit({
    state: pending > 0 ? 'pending' : current.state === 'syncing' ? 'syncing' : 'synced',
    pending,
    lastSyncAt,
  });
  return current;
}

export async function syncNow(userId: string | null): Promise<SyncStatus> {
  if (!userId) {
    return refreshSyncStatus(null);
  }
  if (!navigator.onLine) {
    emit({ state: 'offline' });
    return current;
  }
  if (syncing) return current;

  syncing = true;
  emit({ state: 'syncing', error: undefined });

  try {
    const pending = await listPending();
    type Change = { collection: string; id: string; updatedAt: number; deleted: boolean; data: unknown };
    const chunks: { changes: Change[]; keys: string[]; bytes: number }[] = [];
    let current: { changes: Change[]; keys: string[]; bytes: number } = { changes: [], keys: [], bytes: 0 };

    for (const entry of pending) {
      const record = await getRecord<BaseRecord>(entry.collection as Collection, entry.id);
      if (!record) {
        current.keys.push(entry.key);
        continue;
      }
      const change: Change = {
        collection: entry.collection,
        id: entry.id,
        updatedAt: record.updatedAt,
        deleted: record.deleted,
        data: record,
      };
      const size = JSON.stringify(change).length;
      if (current.changes.length >= 50 || (current.bytes + size > 120_000 && current.changes.length > 0)) {
        chunks.push(current);
        current = { changes: [], keys: [], bytes: 0 };
      }
      current.changes.push(change);
      current.keys.push(entry.key);
      current.bytes += size;
    }
    chunks.push(current);

    for (const chunk of chunks) {
      if (chunk.changes.length > 0) {
        await api.syncPush(chunk.changes);
      }
      await clearPending(chunk.keys);
    }

    const cursorKey = `syncCursor:${userId}`;
    const since = (await getMeta<number>(cursorKey)) ?? 0;
    const pull = await api.syncPull(since);
    for (const change of pull.changes) {
      await applyRemoteChange(change);
    }
    await setMeta(cursorKey, pull.serverTime);
    await setMeta(`lastSyncAt:${userId}`, Date.now());

    emit({ state: 'synced', pending: 0, lastSyncAt: Date.now(), error: undefined });
  } catch (error) {
    const offline = error instanceof ApiError && error.code === 'NETWORK';
    emit({
      state: offline ? 'offline' : 'error',
      error: error instanceof Error ? error.message : 'sync failed',
    });
  } finally {
    syncing = false;
  }

  return current;
}
