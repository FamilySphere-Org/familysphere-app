import { all, get, run, type Db } from './db.js';

export interface AuditInput {
  userId?: string | null;
  actorKey: string;
  kind: string;
  detail?: unknown;
}

export interface AuditEntry {
  id: number;
  userId: string | null;
  kind: string;
  detail: unknown;
  createdAt: string;
}

interface AuditRow {
  id: number;
  user_id: string | null;
  kind: string;
  detail: string | null;
  created_at: string;
}

function mapRow(row: AuditRow): AuditEntry {
  let detail: unknown = null;
  if (row.detail) {
    try {
      detail = JSON.parse(row.detail);
    } catch {
      detail = null;
    }
  }
  return { id: Number(row.id), userId: row.user_id, kind: row.kind, detail, createdAt: row.created_at };
}

export function recordAudit(db: Db, input: AuditInput): void {
  run(
    db,
    'INSERT INTO audit_log (user_id, actor_key, kind, detail, created_at) VALUES (?, ?, ?, ?, ?)',
    input.userId ?? null,
    input.actorKey,
    input.kind,
    input.detail === undefined ? null : JSON.stringify(input.detail),
    new Date().toISOString(),
  );
}

export function listAuditForUser(db: Db, userId: string, limit = 50): AuditEntry[] {
  const rows = all<AuditRow>(
    db,
    'SELECT id, user_id, kind, detail, created_at FROM audit_log WHERE user_id = ? ORDER BY id DESC LIMIT ?',
    userId,
    Math.min(Math.max(limit, 1), 200),
  );
  return rows.map(mapRow);
}

export function listRecentAudit(db: Db, limit = 100): AuditEntry[] {
  const rows = all<AuditRow>(
    db,
    'SELECT id, user_id, kind, detail, created_at FROM audit_log ORDER BY id DESC LIMIT ?',
    Math.min(Math.max(limit, 1), 500),
  );
  return rows.map(mapRow);
}

export function countAudit(db: Db): number {
  return Number(get<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM audit_log')?.c ?? 0);
}
