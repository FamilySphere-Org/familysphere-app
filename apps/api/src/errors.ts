import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'المسار المطلوب غير موجود.' } });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'البيانات المُرسلة غير صالحة.',
        details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      },
    });
    return;
  }
  const type = (err as { type?: string } | null)?.type;
  if (type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'حجم الطلب أكبر من المسموح.' } });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'صيغة JSON غير صالحة.' } });
    return;
  }
  if (type === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'حجم الملف أكبر من 2 ميغابايت.' } });
    return;
  }
  // لا نسجّل محتوى الطلبات أو الرسائل، فقط الخطأ نفسه.
  console.error('[rifd] unexpected error:', err instanceof Error ? err.stack : err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'حدث خطأ غير متوقع في الخادم.' } });
};
