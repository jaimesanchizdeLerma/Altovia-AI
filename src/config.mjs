import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** Load a small .env file without dependencies. Existing process env wins. */
export async function loadEnvFile(filePath = resolve(process.cwd(), '.env'), env = process.env) {
  let source;
  try {
    source = await readFile(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return env;
    throw error;
  }

  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || line.trimStart().startsWith('#')) continue;
    const [, key] = match;
    if (env[key] !== undefined) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    env[key] = value;
  }
  return env;
}

export function createConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const port = Number.parseInt(env.PORT || '8787', 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535');

  const aiProvider = (env.AI_PROVIDER || 'mock').toLowerCase();
  if (!['mock', 'openai'].includes(aiProvider)) throw new Error('AI_PROVIDER must be mock or openai');
  const adminKey = env.ADMIN_KEY || (nodeEnv === 'production' ? '' : 'local-demo-only');
  if (nodeEnv === 'production' && !adminKey) throw new Error('Set ADMIN_KEY before starting in production mode');

  return Object.freeze({
    nodeEnv,
    host: env.HOST || '127.0.0.1',
    port,
    adminKey,
    aiProvider,
    openaiApiKey: env.OPENAI_API_KEY || '',
    openaiModel: env.OPENAI_MODEL || 'gpt-4o-mini',
    openaiBaseUrl: (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    storeFile: resolve(env.STORE_FILE || resolve(process.cwd(), '.local', 'demo-store.json')),
  });
}
