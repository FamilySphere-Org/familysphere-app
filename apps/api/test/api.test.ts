import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig, type Config } from '../src/config.js';
import { openDatabase, type Db } from '../src/db.js';
import { DEFAULT_PLANS, writePlans } from '../src/plans.js';
import { ProviderRegistry } from '../src/providers/registry.js';
import type { Provider } from '../src/providers/types.js';

const fakeCloud: Provider = {
  id: 'fake',
  name: 'Fake Cloud',
  kind: 'cloud',
  envVar: 'FAKE_KEY',
  models: ['fake-1'],
  note: { ar: 'مزوّد اختباري', en: 'test provider' },
  configured: true,
  async chat() {
    return { text: 'إجابة من مزوّد اختباري', model: 'fake-1' };
  },
  async test() {
    return { text: 'ok', model: 'fake-1' };
  },
};

let dir: string;
let db: Db;
let config: Config;
let app: Express;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'rifd-test-'));
  config = loadConfig({
    NODE_ENV: 'test',
    JWT_SECRET: 'test-secret-1234567890-abcdef',
    DB_PATH: join(dir, 'test.db'),
    DEMO_PROVIDER: 'true',
    RATE_LIMIT_DISABLED: 'true',
    COOKIE_SECURE: 'false',
  });
  db = openDatabase(config.dbPath);
  app = buildApp({ config, db, providers: new ProviderRegistry(config, [fakeCloud]) });
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function client(req: request.Test): request.Test {
  return req.set('x-rifd-client', 'web');
}

async function register(email = 'owner@example.com', password = 'strong-pass-1') {
  const agent = request.agent(app);
  const res = await client(agent.post('/api/auth/register')).send({
    name: 'مالك النظام',
    email,
    password,
  });
  return { agent, res };
}

describe('health and meta', () => {
  it('serves health with database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.database).toBe('ok');
  });

  it('lists providers and plans without secrets', async () => {
    const res = await request(app).get('/api/meta');
    expect(res.status).toBe(200);
    const ids = res.body.providers.map((provider: { id: string }) => provider.id);
    expect(ids).toContain('demo');
    expect(ids).toContain('fake');
    expect(ids).not.toContain('openai');
    expect(JSON.stringify(res.body)).not.toContain('sk-');
    expect(res.body.plans).toHaveLength(2);
    expect(res.body.billing.enabled).toBe(false);
  });
});

describe('authentication', () => {
  it('registers the first user as admin and keeps a session', async () => {
    const { agent, res } = await register();
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
    expect(res.body.user.email).toBe('owner@example.com');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(res.body.user.id);
  });

  it('rejects duplicate emails, weak passwords and bad credentials', async () => {
    await register();
    const duplicate = await client(request(app).post('/api/auth/register')).send({
      name: 'آخر',
      email: 'owner@example.com',
      password: 'another-pass-1',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('EMAIL_TAKEN');

    const weak = await client(request(app).post('/api/auth/register')).send({
      name: 'ضعيف',
      email: 'weak@example.com',
      password: '123',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    const wrong = await client(request(app).post('/api/auth/login')).send({
      email: 'owner@example.com',
      password: 'wrong-password',
    });
    expect(wrong.status).toBe(401);
  });

  it('rejects state-changing requests without the client header', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'whatever1' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REQUIRED');
  });
});

describe('chat providers', () => {
  it('answers with the demo provider and marks it as demo', async () => {
    const res = await client(request(app).post('/api/chat')).send({
      messages: [{ role: 'user', content: 'كيف أنظم أسبوعي؟' }],
      agent: 'planning',
      locale: 'ar',
    });
    expect(res.status).toBe(200);
    expect(res.body.answer.demo).toBe(true);
    expect(res.body.answer.providerId).toBe('demo');
    expect(res.body.answer.text).toContain('وضع العرض التجريبي');
    expect(res.body.usage.used).toBe(1);
  });

  it('requires a session for cloud providers and allows it after login', async () => {
    const anonymous = await client(request(app).post('/api/chat')).send({
      messages: [{ role: 'user', content: 'مرحبًا' }],
      provider: 'fake',
      locale: 'ar',
    });
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('PROVIDER_REQUIRES_AUTH');

    const { agent } = await register();
    const signedIn = await client(agent.post('/api/chat')).send({
      messages: [{ role: 'user', content: 'مرحبًا' }],
      provider: 'fake',
      locale: 'ar',
    });
    expect(signedIn.status).toBe(200);
    expect(signedIn.body.answer.demo).toBe(false);
    expect(signedIn.body.answer.providerName).toBe('Fake Cloud');
  });

  it('enforces the plan message limit', async () => {
    const plans = structuredClone(DEFAULT_PLANS);
    plans[0]!.limits.messagesPerDay = 1;
    writePlans(db, plans);

    const first = await client(request(app).post('/api/chat')).send({
      messages: [{ role: 'user', content: 'أول رسالة' }],
      locale: 'ar',
    });
    expect(first.status).toBe(200);

    const second = await client(request(app).post('/api/chat')).send({
      messages: [{ role: 'user', content: 'ثاني رسالة' }],
      locale: 'ar',
    });
    expect(second.status).toBe(429);
    expect(second.body.error.code).toBe('PLAN_LIMIT');
  });

  it('does not store message content in the audit log', async () => {
    const { agent } = await register();
    const secretText = 'نص-خاص-جدا-12345';
    await client(agent.post('/api/chat')).send({
      messages: [{ role: 'user', content: secretText }],
      locale: 'ar',
    });
    const audit = await agent.get('/api/usage/audit');
    expect(audit.status).toBe(200);
    expect(JSON.stringify(audit.body)).not.toContain(secretText);
    expect(audit.body.entries[0].kind).toBe('chat.request');
  });

  it('blocks comparison on the free plan', async () => {
    const { agent } = await register();
    const res = await client(agent.post('/api/chat/compare')).send({
      messages: [{ role: 'user', content: 'قارن' }],
      targets: [{ provider: 'fake' }, { provider: 'fake' }],
      locale: 'ar',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PLAN_LIMIT');
  });
});

describe('sync', () => {
  it('requires authentication', async () => {
    const res = await client(request(app).post('/api/sync/push')).send({ changes: [] });
    expect(res.status).toBe(401);
  });

  it('applies newest records and ignores stale ones', async () => {
    const { agent } = await register();
    const base = Date.now();
    const push = await client(agent.post('/api/sync/push')).send({
      changes: [
        { collection: 'tasks', id: 'task-1', updatedAt: base, deleted: false, data: { title: 'مهمة' } },
        { collection: 'tasks', id: 'task-1', updatedAt: base - 5000, deleted: false, data: { title: 'قديمة' } },
      ],
    });
    expect(push.status).toBe(200);
    expect(push.body.applied).toBe(1);
    expect(push.body.ignored).toHaveLength(1);
    expect(push.body.ignored[0].reason).toBe('STALE_RECORD');

    const pull = await agent.get('/api/sync/pull?since=0');
    expect(pull.status).toBe(200);
    expect(pull.body.changes).toHaveLength(1);
    expect(pull.body.changes[0].data.title).toBe('مهمة');
  });

  it('rejects unknown collections', async () => {
    const { agent } = await register();
    const res = await client(agent.post('/api/sync/push')).send({
      changes: [{ collection: 'secrets', id: 'x', updatedAt: Date.now(), deleted: false, data: {} }],
    });
    expect(res.status).toBe(400);
  });
});

describe('account and admin', () => {
  it('requires an explicit confirmation to delete an account', async () => {
    const { agent } = await register();
    const missing = await client(agent.delete('/api/auth/me')).send({});
    expect(missing.status).toBe(400);

    const deleted = await client(agent.delete('/api/auth/me')).send({ confirm: 'DELETE' });
    expect(deleted.status).toBe(200);
    const me = await agent.get('/api/auth/me');
    expect(me.body.user).toBeNull();
  });

  it('lets only admins edit plans', async () => {
    const owner = await register('owner@example.com');
    const member = await register('member@example.com');

    const forbidden = await client(member.agent.put('/api/admin/plans')).send({ plans: DEFAULT_PLANS });
    expect(forbidden.status).toBe(403);

    const plans = structuredClone(DEFAULT_PLANS);
    plans[1]!.limits.messagesPerDay = 777;
    const allowed = await client(owner.agent.put('/api/admin/plans')).send({ plans });
    expect(allowed.status).toBe(200);
    expect(allowed.body.plans[1].limits.messagesPerDay).toBe(777);
  });
});

describe('file extraction', () => {
  it('extracts text from supported files and rejects unsupported ones', async () => {
    const ok = await client(request(app).post('/api/files/extract')).attach(
      'file',
      Buffer.from('سطر أول\n\n\nسطر ثانٍ'),
      { filename: 'note.txt', contentType: 'text/plain' },
    );
    expect(ok.status).toBe(200);
    expect(ok.body.text).toBe('سطر أول\n\nسطر ثانٍ');
    expect(ok.body.truncated).toBe(false);

    const rejected = await client(request(app).post('/api/files/extract')).attach(
      'file',
      Buffer.from('%PDF-1.4'),
      { filename: 'doc.pdf', contentType: 'application/pdf' },
    );
    expect(rejected.status).toBe(415);
    expect(rejected.body.error.code).toBe('FILE_TYPE_UNSUPPORTED');
  });
});
