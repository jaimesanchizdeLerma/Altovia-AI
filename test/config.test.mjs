import test from 'node:test';
import assert from 'node:assert/strict';
import { createConfig } from '../src/config.mjs';

test('configuration defaults to local mock and safe loopback binding', () => {
  const config = createConfig({});
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 8787);
  assert.equal(config.aiProvider, 'mock');
  assert.equal(config.adminKey, 'local-demo-only');
});

test('production refuses to start without an admin secret', () => {
  assert.throws(() => createConfig({ NODE_ENV: 'production' }), /ADMIN_KEY/);
});

test('rejects unsupported AI provider and invalid port', () => {
  assert.throws(() => createConfig({ AI_PROVIDER: 'unknown' }), /AI_PROVIDER/);
  assert.throws(() => createConfig({ PORT: '99999' }), /PORT/);
});
