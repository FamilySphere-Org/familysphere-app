import { describe, expect, it } from 'vitest';
import {
  applyRemoteChange,
  clearLocalData,
  getRecord,
  listAll,
  listPending,
  putRecord,
  setLocalScope,
  softDelete,
  type TaskRecord,
} from './localDb';

function makeTask(id: string, updatedAt: number, title = 'مهمة'): TaskRecord {
  return {
    id,
    title,
    status: 'todo',
    priority: 'normal',
    createdAt: updatedAt,
    updatedAt,
    deleted: false,
  };
}

describe('local workspace', () => {
  it('stores records, tombstones them and queues sync changes', async () => {
    setLocalScope('test-store');
    await clearLocalData();

    await putRecord('tasks', makeTask('task-1', 1000));
    expect(await listAll<TaskRecord>('tasks')).toHaveLength(1);
    expect(await listPending()).toHaveLength(1);

    await softDelete('tasks', 'task-1');
    const visible = await listAll<TaskRecord>('tasks');
    expect(visible).toHaveLength(0);
    const tombstone = await getRecord<TaskRecord>('tasks', 'task-1');
    expect(tombstone?.deleted).toBe(true);
    expect(tombstone?.updatedAt).toBeGreaterThan(1000);
  });

  it('keeps a newer local record over an older remote change', async () => {
    setLocalScope('test-remote');
    await clearLocalData();
    await putRecord('tasks', makeTask('task-2', 5000, 'محلي'), false);

    await applyRemoteChange({
      collection: 'tasks',
      id: 'task-2',
      updatedAt: 4000,
      deleted: false,
      data: makeTask('task-2', 4000, 'قديم'),
    });
    expect((await getRecord<TaskRecord>('tasks', 'task-2'))?.title).toBe('محلي');

    await applyRemoteChange({
      collection: 'tasks',
      id: 'task-2',
      updatedAt: 6000,
      deleted: false,
      data: makeTask('task-2', 6000, 'أحدث'),
    });
    expect((await getRecord<TaskRecord>('tasks', 'task-2'))?.title).toBe('أحدث');
  });

  it('isolates workspaces per account scope', async () => {
    setLocalScope('test-account-a');
    await clearLocalData();
    await putRecord('tasks', makeTask('shared-id', 1000, 'حساب أ'));

    setLocalScope('test-account-b');
    await clearLocalData();
    expect(await listAll<TaskRecord>('tasks')).toHaveLength(0);

    setLocalScope('test-account-a');
    expect((await getRecord<TaskRecord>('tasks', 'shared-id'))?.title).toBe('حساب أ');
  });
});
