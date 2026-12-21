import { all, get, run, type Db } from './db.js';

export type UsageKind = 'chat' | 'compare' | 'file';

export interface UsageInput {
  actorKey: string;
  userId?: string | null;
  kind: UsageKind;
  provider?: string | null;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
}

export function recordUsage(db: Db, input: UsageInput): void {
  run(
    db,
    `INSERT INTO usage_events (actor_key, user_id, kind, provider, model, input_tokens, output_tokens, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.actorKey,
    input.userId ?? null,
    input.kind,
    input.provider ?? null,
    input.model ?? null,
    input.inputTokens ?? null,
    input.outputTokens ?? null,
    new Date().toISOString(),
  );
}

const WINDOW_MS = 24 * 60 * 60 * 1000;

export function windowStart(): string {
  return new Date(Date.now() - WINDOW_MS).toISOString();
}

export function countUsage(db: Db, actorKey: string, kind: UsageKind, since = windowStart()): number {
  return Number(
    get<{ c: number }>(
      db,
      'SELECT COUNT(*) AS c FROM usage_events WHERE actor_key = ? AND kind = ? AND created_at >= ?',
      actorKey,
      kind,
      since,
    )?.c ?? 0,
  );
}

export function usageToday(db: Db, actorKey: string): { messages: number; compare: number; files: number } {
  const since = windowStart();
  return {
    messages: countUsage(db, actorKey, 'chat', since),
    compare: countUsage(db, actorKey, 'compare', since),
    files: countUsage(db, actorKey, 'file', since),
  };
}

export interface UsagePoint {
  date: string;
  messages: number;
  compare: number;
  files: number;
}

export function usageSeries(db: Db, actorKey: string, days = 7): UsagePoint[] {
  const safeDays = Math.min(Math.max(days, 1), 30);
  const start = new Date(Date.now() - (safeDays - 1) * 24 * 60 * 60 * 1000);
  start.setUTCHours(0, 0, 0, 0);
  const rows = all<{ day: string; kind: string; c: number }>(
    db,
    `SELECT substr(created_at, 1, 10) AS day, kind, COUNT(*) AS c
       FROM usage_events
      WHERE actor_key = ? AND created_at >= ?
      GROUP BY day, kind`,
    actorKey,
    start.toISOString(),
  );
  const map = new Map<string, UsagePoint>();
  for (let i = 0; i < safeDays; i += 1) {
    const date = new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    map.set(date, { date, messages: 0, compare: 0, files: 0 });
  }
  for (const row of rows) {
    const point = map.get(row.day);
    if (!point) continue;
    if (row.kind === 'chat') point.messages += Number(row.c);
    if (row.kind === 'compare') point.compare += Number(row.c);
    if (row.kind === 'file') point.files += Number(row.c);
  }
  return [...map.values()];
}

export function countMessagesSince(db: Db, since: string): number {
  return Number(
    get<{ c: number }>(db, "SELECT COUNT(*) AS c FROM usage_events WHERE kind = 'chat' AND created_at >= ?", since)?.c ?? 0,
  );
}
