import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createApp } from './src/app.mjs';
import { createAssistant } from './src/assistant.mjs';
import { createConfig, loadEnvFile } from './src/config.mjs';
import { createStore } from './src/store.mjs';

await loadEnvFile();
const config = createConfig();
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const store = createStore({ filePath: config.storeFile });
const assistant = createAssistant({
  provider: config.aiProvider,
  apiKey: config.openaiApiKey,
  model: config.openaiModel,
  baseUrl: config.openaiBaseUrl,
});
const server = createServer(createApp({
  rootDir: projectRoot,
  store,
  assistant,
  adminKey: config.adminKey,
}));

server.listen(config.port, config.host, () => {
  console.log(`Altovia AI showcase listening on http://${config.host}:${config.port}`);
  console.log(`Assistant provider: ${config.aiProvider}; demo data: ${config.storeFile}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  server.closeAllConnections?.();
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
