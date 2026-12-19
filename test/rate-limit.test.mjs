import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../src/rate-limit.mjs';

test('fixed-window limiter allows the configured amount and resets after window', () => {
  let now = 1000;
  const allow = createRateLimiter({ limit: 2, windowMs: 100, now: () => now });
  assert.equal(allow('client-a'), true);
  assert.equal(allow('client-a'), true);
  assert.equal(allow('client-a'), false);
  assert.equal(allow('client-b'), true);
  now += 100;
  assert.equal(allow('client-a'), true);
});
