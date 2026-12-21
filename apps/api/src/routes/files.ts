import { extname } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { recordAudit } from '../audit.js';
import type { AppDeps } from '../deps.js';
import { AppError } from '../errors.js';
import { actorKeyFor } from '../ip.js';
import { readPlan } from '../plans.js';
import { countUsage, recordUsage } from '../usageStore.js';

const ALLOWED = new Set(['.txt', '.md', '.markdown', '.csv', '.json', '.html', '.htm', '.yaml', '.yml', '.log']);

function cleanText(raw: string, ext: string): string {
  let text = raw.replace(/\u0000/g, '');
  if (ext === '.html' || ext === '.htm') {
    text = text
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function fileRoutes(deps: AppDeps): Router {
  const router = Router();
  const { db, config, limits } = deps;
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  });

  router.post('/extract', limits.files, upload.single('file'), (req, res, next) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'FILE_REQUIRED', 'لم يصل أي ملف. أرفق ملفًا نصيًا.');
      }
      const plan = readPlan(db, req.user?.planId);
      const actorKey = actorKeyFor(req, config);
      const used = countUsage(db, actorKey, 'file');
      if (plan.limits.filesPerDay === 0 || used >= plan.limits.filesPerDay) {
        throw new AppError(429, 'PLAN_LIMIT', 'وصلت إلى حد تحليل الملفات في خطتك الحالية.', {
          planId: plan.id,
          limit: plan.limits.filesPerDay,
          used,
        });
      }

      const originalName = req.file.originalname || 'file';
      const ext = extname(originalName).toLowerCase();
      if (!ALLOWED.has(ext)) {
        throw new AppError(415, 'FILE_TYPE_UNSUPPORTED', 'نوع الملف غير مدعوم. المسموح: txt, md, csv, json, html, yaml, log.', {
          allowed: [...ALLOWED],
        });
      }

      const text = cleanText(req.file.buffer.toString('utf8'), ext);
      if (!text) {
        throw new AppError(422, 'FILE_EMPTY', 'لم نتمكن من قراءة نص من هذا الملف.');
      }

      const limit = Math.min(plan.limits.maxMessageChars * 2, 40_000);
      const truncated = text.length > limit;
      const content = truncated ? text.slice(0, limit) : text;

      recordUsage(db, {
        actorKey,
        userId: req.user?.id ?? null,
        kind: 'file',
      });
      recordAudit(db, {
        userId: req.user?.id ?? null,
        actorKey,
        kind: 'file.extract',
        detail: { name: originalName.slice(0, 120), chars: content.length, truncated },
      });

      res.json({
        name: originalName.slice(0, 120),
        text: content,
        chars: content.length,
        truncated,
        limit,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
