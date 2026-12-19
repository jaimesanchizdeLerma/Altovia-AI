import test from 'node:test';
import assert from 'node:assert/strict';
import { AssistantError, createAssistant } from '../src/assistant.mjs';

test('mock assistant answers from synthetic profile and labels facts as fictional', async () => {
  const assistant = createAssistant({ provider: 'mock' });
  const result = await assistant.reply({
    tenantId: 'beauty-demo',
    messages: [{ role: 'user', content: '¿Cuál es el horario del sábado?' }],
  });
  assert.equal(result.provider, 'mock');
  assert.match(result.reply, /dato ficticio/i);
  assert.match(result.reply, /09:30/);
});

test('mock assistant declines to invent missing information', async () => {
  const assistant = createAssistant({ provider: 'mock' });
  const result = await assistant.reply({
    tenantId: 'local-demo',
    messages: [{ role: 'user', content: '¿Cuál es la dirección?' }],
  });
  assert.match(result.reply, /No hay una dirección verificada/i);
});

test('medical questions receive a safety fallback', async () => {
  const assistant = createAssistant({ provider: 'mock' });
  const result = await assistant.reply({
    tenantId: 'beauty-demo',
    messages: [{ role: 'user', content: '¿Qué tratamiento médico me recomiendas?' }],
  });
  assert.match(result.reply, /No puedo diagnosticar/i);
});

test('optional LLM adapter sends requests server-side and normalizes reply', async () => {
  let capturedUrl;
  let capturedOptions;
  const assistant = createAssistant({
    provider: 'openai',
    apiKey: 'unit-test-key-only',
    model: 'test-model',
    fetchImpl: async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return { ok: true, json: async () => ({ choices: [{ message: { content: '  Respuesta de prueba  ' } }] }) };
    },
  });
  const result = await assistant.reply({
    tenantId: 'cafe-demo',
    messages: [{ role: 'user', content: '¿Tenéis menú?' }],
  });
  assert.equal(capturedUrl, 'https://api.openai.com/v1/chat/completions');
  assert.equal(capturedOptions.headers.Authorization, 'Bearer unit-test-key-only');
  assert.equal(result.provider, 'openai');
  assert.equal(result.reply, 'Respuesta de prueba');
  const sent = JSON.parse(capturedOptions.body);
  assert.match(sent.messages[0].content, /No inventes precios/i);
  assert.match(sent.messages[0].content, /ficticios/i);
});

test('LLM mode refuses to run without a server key', async () => {
  const assistant = createAssistant({ provider: 'openai', apiKey: '' });
  await assert.rejects(
    assistant.reply({ messages: [{ role: 'user', content: 'Hola' }] }),
    (error) => error instanceof AssistantError && error.code === 'provider_not_configured',
  );
});
