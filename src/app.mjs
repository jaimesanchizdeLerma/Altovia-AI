import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { ORDER_STATUSES } from './pricing.mjs';
import { createRateLimiter } from './rate-limit.mjs';
import { validateOrder } from './validation.mjs';

const REF_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MIME_TYPES = Object.freeze({
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
});

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function safeKeyEqual(expected, actual) {
  const left = createHash('sha256').update(String(expected || '')).digest();
  const right = createHash('sha256').update(String(actual || '')).digest();
  return timingSafeEqual(left, right) && String(expected || '').length > 0;
}

async function readJson(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const error = new Error('body_too_large');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('invalid_json');
    error.statusCode = 400;
    throw error;
  }
}

function makeReference() {
  const bytes = randomBytes(6);
  return `ALT-${Array.from(bytes, (byte) => REF_ALPHABET[byte % REF_ALPHABET.length]).join('')}`;
}

async function serveStatic(req, res, rootDir, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
    return;
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendJson(res, 400, { ok: false, error: 'invalid_path' });
    return;
  }
  if (decoded.includes('\0') || decoded.split('/').some((part) => part.startsWith('.'))) {
    sendJson(res, 404, { ok: false, error: 'not_found' });
    return;
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const absolute = resolve(rootDir, relative);
  if (absolute !== rootDir && !absolute.startsWith(`${rootDir}${sep}`)) {
    sendJson(res, 404, { ok: false, error: 'not_found' });
    return;
  }
  try {
    const body = await readFile(absolute);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(absolute).toLowerCase()] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      sendJson(res, 404, { ok: false, error: 'not_found' });
      return;
    }
    throw error;
  }
}

function rateLimited(limiter, scope, req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  if (limiter(`${scope}:${ip}`)) return false;
  sendJson(res, 429, { ok: false, error: 'rate_limited' });
  return true;
}

async function requireAdmin(req, res, adminKey) {
  if (safeKeyEqual(adminKey, req.headers['x-admin-key'])) return true;
  sendJson(res, 401, { ok: false, error: 'unauthorized' });
  return false;
}

export function createApp({
  rootDir,
  store,
  assistant,
  adminKey,
  limiter = createRateLimiter(),
  maxBodyBytes = 32 * 1024,
} = {}) {
  if (!rootDir || !store || !assistant || typeof adminKey !== 'string') {
    throw new Error('rootDir, store, assistant and adminKey are required');
  }
  const safeRoot = resolve(rootDir);

  return async function handler(req, res) {
    setSecurityHeaders(res);
    let url;
    try {
      url = new URL(req.url || '/', 'http://localhost');
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid_path' });
      return;
    }
    const { pathname } = url;

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, mode: 'showcase', ai_provider: assistant.provider, ai_ready: assistant.ready });
        return;
      }

      if (pathname === '/api/orders' && req.method === 'POST') {
        if (rateLimited(limiter, 'orders', req, res)) return;
        const body = await readJson(req, maxBodyBytes);
        const result = validateOrder(body);
        if (result.error) {
          sendJson(res, 400, { ok: false, error: result.error });
          return;
        }
        let saved = false;
        let order;
        for (let attempt = 0; attempt < 4 && !saved; attempt += 1) {
          order = {
            ...result.value,
            ref: makeReference(),
            status: 'pending_payment',
            email_sent: false,
            notes: 'Pedido de demostración; no se procesa ningún pago ni se envía email.',
            created_at: new Date().toISOString(),
          };
          saved = await store.addOrder(order);
        }
        if (!saved) {
          sendJson(res, 500, { ok: false, error: 'ref_conflict' });
          return;
        }
        sendJson(res, 201, { ok: true, ref: order.ref, total_cents: order.total_cents, email_sent: false });
        return;
      }

      if (pathname === '/api/assistant/chat' && req.method === 'POST') {
        if (rateLimited(limiter, 'assistant', req, res)) return;
        const body = await readJson(req, maxBodyBytes);
        const messages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
        const validMessages = messages.length > 0 && messages.every((message) =>
          message && typeof message === 'object' &&
          ['user', 'assistant'].includes(message.role) &&
          typeof message.content === 'string' && message.content.trim().length > 0 &&
          message.content.length <= 600
        ) && messages.at(-1)?.role === 'user';
        if (!validMessages) {
          sendJson(res, 400, { ok: false, error: 'invalid_messages' });
          return;
        }
        try {
          const result = await assistant.reply({
            tenantId: typeof body.tenantId === 'string' ? body.tenantId.slice(0, 40) : 'local-demo',
            messages,
          });
          sendJson(res, 200, { ok: true, ...result });
        } catch (error) {
          const code = error?.code === 'provider_not_configured' ? 'ai_not_configured' : 'ai_unavailable';
          const status = code === 'ai_not_configured' ? 503 : 502;
          sendJson(res, status, { ok: false, error: code });
        }
        return;
      }

      if (pathname === '/api/admin/orders' && req.method === 'GET') {
        if (!await requireAdmin(req, res, adminKey)) return;
        const status = url.searchParams.get('status') || '';
        if (status && !ORDER_STATUSES.includes(status)) {
          sendJson(res, 400, { ok: false, error: 'status' });
          return;
        }
        sendJson(res, 200, { ok: true, orders: await store.listOrders(status || undefined) });
        return;
      }

      const updateMatch = pathname.match(/^\/api\/admin\/orders\/(ALT-[A-Z0-9]{6})$/);
      if (updateMatch && req.method === 'PATCH') {
        if (!await requireAdmin(req, res, adminKey)) return;
        const body = await readJson(req, maxBodyBytes);
        const status = typeof body.status === 'string' ? body.status.trim() : '';
        const notes = body.notes === undefined ? undefined : String(body.notes).slice(0, 1000);
        if (!ORDER_STATUSES.includes(status)) {
          sendJson(res, 400, { ok: false, error: 'status' });
          return;
        }
        const result = await store.updateOrder(updateMatch[1], status, notes);
        if (result.error === 'not_found') {
          sendJson(res, 404, { ok: false, error: 'not_found' });
          return;
        }
        if (result.error === 'invalid_transition') {
          sendJson(res, 409, { ok: false, error: 'invalid_transition', current_status: result.current_status });
          return;
        }
        sendJson(res, 200, { ok: true, order: result.order });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: 'not_found' });
        return;
      }
      await serveStatic(req, res, safeRoot, pathname);
    } catch (error) {
      const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
      const code = status === 413 ? 'body_too_large' : status === 400 ? 'invalid_json' : 'internal_error';
      if (!res.headersSent) sendJson(res, status, { ok: false, error: code });
      else res.destroy();
      if (status >= 500) console.error('request_failed', error?.name || 'Error');
    }
  };
}
