import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWebsite, validateOrder } from '../src/validation.mjs';

const validPayload = () => ({
  business_name: 'Negocio de ejemplo',
  website_url: 'https://www.example.test/catalogo',
  sector: 'Salón de belleza y estética',
  contact_name: 'Persona Demo',
  email: 'Reviewer@Example.test',
  phone: '+34 600 111 222',
  plan: 'negocio',
  mode: 'bundle',
  payment_method: 'transfer',
  consented: true,
  total_cents: 1,
});

test('normalizes a public HTTP(S) hostname and removes www', () => {
  assert.equal(normalizeWebsite('www.Example.test/path?q=1'), 'example.test');
  assert.equal(normalizeWebsite('http://example.test'), 'example.test');
});

test('rejects unsafe schemes, credentials and malformed hosts', () => {
  assert.equal(normalizeWebsite('javascript:alert(1)'), null);
  assert.equal(normalizeWebsite('https://user:pass@example.test'), null);
  assert.equal(normalizeWebsite('not a url'), null);
  assert.equal(normalizeWebsite('https://localhost'), null);
});

test('validates order and calculates amount from server price table', () => {
  const result = validateOrder(validPayload());
  assert.equal(result.error, undefined);
  assert.equal(result.value.website_url, 'example.test');
  assert.equal(result.value.email, 'reviewer@example.test');
  assert.equal(result.value.total_cents, 139200);
  assert.notEqual(result.value.total_cents, 1);
});

test('rejects missing consent and bot honeypot', () => {
  const noConsent = validPayload();
  noConsent.consented = false;
  assert.equal(validateOrder(noConsent).error, 'consent_required');

  const bot = validPayload();
  bot.company_website = 'filled by bot';
  assert.equal(validateOrder(bot).error, 'invalid_request');
});

test('rejects unlisted plans, methods and sectors', () => {
  const badPlan = validPayload();
  badPlan.plan = 'enterprise';
  assert.equal(validateOrder(badPlan).error, 'plan_mode');

  const badMethod = validPayload();
  badMethod.payment_method = 'card';
  assert.equal(validateOrder(badMethod).error, 'payment_method');

  const badSector = validPayload();
  badSector.sector = 'unknown';
  assert.equal(validateOrder(badSector).error, 'sector');
});
