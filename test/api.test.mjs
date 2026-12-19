import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.mjs';
import { createAssistant } from '../src/assistant.mjs';
import { createRateLimiter } from '../src/rate-limit.mjs';
import { createStore } from '../src/store.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ADMIN_KEY = 'unit-test-admin-key-only';

async function launch(t) {
  const directory = await mkdtemp(join(tmpdir(), 'altovia-ai-test-'));
  const store = createStore({ filePath: join(directory, 'orders.json'), seedOnEmpty: false });
  const server = createServer(createApp({
    rootDir: projectRoot,
    store,
    assistant: createAssistant({ provider: 'mock' }),
    adminKey: ADMIN_KEY,
    limiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
  }));
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolveClose) => server.close(resolveClose));
    await rm(directory, { recursive: true, force: true });
  });
  return baseUrl;
}

const orderPayload = (overrides = {}) => ({
  business_name: 'Comercio de prueba',
  website_url: 'https://www.example.test/servicios',
  sector: 'Salón de belleza y estética',
  contact_name: 'Revisora Demo',
  email: 'reviewer@example.test',
  phone: '+34 600 111 222',
  plan: 'negocio',
  mode: 'bundle',
  payment_method: 'transfer',
  consented: true,
  total_cents: 1,
  ...overrides,
});

test('health endpoint identifies demo and serves security headers', async (t) => {
  const base = await launch(t);
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, mode: 'showcase', ai_provider: 'mock', ai_ready: true });
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'SAMEORIGIN');
});

test('order API validates input and calculates the amount server-side', async (t) => {
  const base = await launch(t);
  const invalid = await fetch(`${base}/api/orders`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(orderPayload({ consented: false })),
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'consent_required');

  const created = await fetch(`${base}/api/orders`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(orderPayload()),
  });
  assert.equal(created.status, 201);
  const order = await created.json();
  assert.equal(order.ok, true);
  assert.match(order.ref, /^ALT-[A-Z0-9]{6}$/);
  assert.equal(order.total_cents, 139200);
  assert.equal(order.email_sent, false);
});

test('admin endpoints require a key and enforce order state transitions', async (t) => {
  const base = await launch(t);
  const denied = await fetch(`${base}/api/admin/orders`);
  assert.equal(denied.status, 401);

  const createdResponse = await fetch(`${base}/api/orders`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(orderPayload()),
  });
  const created = await createdResponse.json();

  const listResponse = await fetch(`${base}/api/admin/orders?status=pending_payment`, {
    headers: { 'x-admin-key': ADMIN_KEY },
  });
  assert.equal(listResponse.status, 200);
  const list = await listResponse.json();
  assert.equal(list.orders.length, 1);
  assert.equal(list.orders[0].ref, created.ref);

  const paid = await fetch(`${base}/api/admin/orders/${created.ref}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ status: 'paid' }),
  });
  assert.equal(paid.status, 200);
  assert.equal((await paid.json()).order.status, 'paid');

  const production = await fetch(`${base}/api/admin/orders/${created.ref}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ status: 'in_production' }),
  });
  assert.equal(production.status, 200);

  const invalidTransition = await fetch(`${base}/api/admin/orders/${created.ref}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ status: 'cancelled' }),
  });
  assert.equal(invalidTransition.status, 409);
  assert.equal((await invalidTransition.json()).error, 'invalid_transition');
});

test('assistant API validates messages and returns the local mock reply', async (t) => {
  const base = await launch(t);
  const bad = await fetch(`${base}/api/assistant/chat`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: 'no' }] }),
  });
  assert.equal(bad.status, 400);

  const response = await fetch(`${base}/api/assistant/chat`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ tenantId: 'beauty-demo', messages: [{ role: 'user', content: '¿Qué horario tenéis?' }] }),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.provider, 'mock');
  assert.match(data.reply, /ficticio/i);
});

test('static root is served without exposing local hidden files', async (t) => {
  const base = await launch(t);
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.match(await home.text(), /Altovia AI/);

  const hidden = await fetch(`${base}/.env`);
  assert.equal(hidden.status, 404);
});
