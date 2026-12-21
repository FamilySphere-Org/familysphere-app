import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLocalData,
  getRecord,
  listPending,
  putRecord,
  setLocalScope,
  type TaskRecord,
} from './localDb';
import { getSyncStatus, syncNow } from './sync';

const USER = 'sync-test-user';

function makeTask(id: string, updatedAt: number, title = 'مهمة دون اتصال'): TaskRecord {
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

/** استجابة JSON مصغّرة تكفي ما يستخدمه طبقة api. */
function jsonResponse(payload: unknown, status = 200): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => 'application/json' },
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  } as unknown as Response;
}

function setOnline(value: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}

beforeEach(async () => {
  setLocalScope(USER);
  await clearLocalData();
  setOnline(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setOnline(true);
});

describe('استمرارية البيانات عند انقطاع الشبكة', () => {
  it('يحفظ البيانات محليًا ويبقيها في الطابور عند العمل دون اتصال', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    setOnline(false);

    await putRecord('tasks', makeTask('offline-task', 1000));
    const status = await syncNow(USER);

    expect(status.state).toBe('offline');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await listPending()).toHaveLength(1);

    // محاكاة إعادة تحميل الصفحة: إغلاق الاتصال بقاعدة البيانات وإعادة فتحه.
    setLocalScope('reload-simulation');
    setLocalScope(USER);

    expect((await getRecord<TaskRecord>('tasks', 'offline-task'))?.title).toBe('مهمة دون اتصال');
    expect(await listPending()).toHaveLength(1);
  });

  it('يحتفظ بالبيانات والطابور عندما ينقطع الاتصال أثناء الرفع', async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchSpy);

    await putRecord('tasks', makeTask('net-fail', 2000, 'مهمة فشل رفعها'));

    const status = await syncNow(USER);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(status.state).toBe('offline');
    expect(getSyncStatus().state).toBe('offline');
    expect(await listPending()).toHaveLength(1);
    expect((await getRecord<TaskRecord>('tasks', 'net-fail'))?.title).toBe('مهمة فشل رفعها');
  });

  it('يفرّغ الطابور بعد نجاح المزامنة دون فقدان البيانات المحلية', async () => {
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/sync/push')) return jsonResponse({ applied: 1, ignored: [], serverTime: 3000 });
      if (url.includes('/api/sync/pull')) return jsonResponse({ changes: [], serverTime: 3000 });
      throw new TypeError(`unexpected request: ${url}`);
    });
    vi.stubGlobal('fetch', fetchSpy);

    await putRecord('tasks', makeTask('synced-task', 2500, 'مهمة ستُزامن'));

    const status = await syncNow(USER);

    expect(status.state).toBe('synced');
    expect(await listPending()).toHaveLength(0);
    expect((await getRecord<TaskRecord>('tasks', 'synced-task'))?.title).toBe('مهمة ستُزامن');
  });
});
