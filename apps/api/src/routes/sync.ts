import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth.js';
import { recordAudit } from '../audit.js';
import { all, get, run, tx } from '../db.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';

export const SYNC_COLLECTIONS = ['conversations', 'messages', 'tasks', 'notes', 'projects'] as const;
const collectionSchema = z.enum(SYNC_COLLECTIONS);

const recordSchema = z.object({
  collection: collectionSchema,
  id: z.string().min(1).max(80),
  updatedAt: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  deleted: z.boolean().default(false),
  data: z.unknown(),
});

const pushSchema = z.object({ changes: z.array(recordSchema).max(200) });

interface SyncRow {
  collection: string;
  record_id: string;
  data: string;
  updated_at: number;
  deleted: number;
}

function parseData(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function syncRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config } = deps;

  router.use(requireAuth);

  router.post('/push', (req, res) => {
    const body = pushSchema.parse(req.body);
    const userId = req.user!.id;
    const ignored: { collection: string; id: string; reason: string }[] = [];

    const applied = tx(db, () => {
      let count = 0;
      for (const change of body.changes) {
        const serialized = JSON.stringify(change.data ?? null);
        if (serialized.length > 120_000) {
          ignored.push({ collection: change.collection, id: change.id, reason: 'RECORD_TOO_LARGE' });
          continue;
        }
        const changed = run(
          db,
          `INSERT INTO sync_records (user_id, collection, record_id, data, updated_at, deleted)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, collection, record_id) DO UPDATE SET
             data = excluded.data,
             updated_at = excluded.updated_at,
             deleted = excluded.deleted
           WHERE excluded.updated_at >= sync_records.updated_at`,
          userId,
          change.collection,
          change.id,
          serialized,
          change.updatedAt,
          change.deleted ? 1 : 0,
        );
        if (changed > 0) count += 1;
        else ignored.push({ collection: change.collection, id: change.id, reason: 'STALE_RECORD' });
      }
      return count;
    });

    recordAudit(db, {
      userId,
      actorKey: actorKeyFor(req, config),
      kind: 'sync.push',
      detail: { received: body.changes.length, applied, ignored: ignored.length },
    });

    res.json({ applied, ignored, serverTime: Date.now() });
  });

  router.get('/pull', (req, res) => {
    const since = z.coerce.number().int().min(0).default(0).parse(req.query.since ?? 0);
    const rows = all<SyncRow>(
      db,
      `SELECT collection, record_id, data, updated_at, deleted
         FROM sync_records
        WHERE user_id = ? AND updated_at > ?
        ORDER BY updated_at ASC
        LIMIT 1000`,
      req.user!.id,
      since,
    );
    res.json({
      changes: rows.map((row) => ({
        collection: row.collection,
        id: row.record_id,
        updatedAt: Number(row.updated_at),
        deleted: Boolean(row.deleted),
        data: parseData(row.data),
      })),
      serverTime: Date.now(),
    });
  });

  router.get('/status', (req, res) => {
    const rows = all<{ collection: string; c: number; last: number | null }>(
      db,
      `SELECT collection, COUNT(*) AS c, MAX(updated_at) AS last
         FROM sync_records WHERE user_id = ? GROUP BY collection`,
      req.user!.id,
    );
    const counts: Record<string, { count: number; lastUpdatedAt: number | null }> = {};
    for (const row of rows) {
      counts[row.collection] = { count: Number(row.c), lastUpdatedAt: row.last ? Number(row.last) : null };
    }
    res.json({ counts, collections: SYNC_COLLECTIONS });
  });

  router.post('/reset', (req, res) => {
    z.object({ confirm: z.literal('DELETE') }).parse(req.body);
    const removed = run(db, 'DELETE FROM sync_records WHERE user_id = ?', req.user!.id);
    recordAudit(db, {
      userId: req.user!.id,
      actorKey: actorKeyFor(req, config),
      kind: 'sync.reset',
      detail: { removed },
    });
    res.json({ ok: true, removed });
  });

  return router;
}

export function countSyncRecords(db: AppDeps['db'], userId: string): number {
  return Number(
    get<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM sync_records WHERE user_id = ?', userId)?.c ?? 0,
  );
}

export function assertCollection(value: string): asserts value is (typeof SYNC_COLLECTIONS)[number] {
  if (!SYNC_COLLECTIONS.includes(value as (typeof SYNC_COLLECTIONS)[number])) {
    throw new AppError(400, 'SYNC_COLLECTION_UNKNOWN', 'مجموعة مزامنة غير معروفة.');
  }
}
