import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PRICES_CENTS } from './pricing.mjs';

const TRANSITIONS = Object.freeze({
  pending_payment: ['paid', 'cancelled'],
  paid: ['in_production', 'cancelled'],
  in_production: ['delivered'],
  delivered: [],
  cancelled: [],
});

const clone = (value) => JSON.parse(JSON.stringify(value));

function demoSeed(now = Date.now()) {
  const date = (daysAgo) => new Date(now - daysAgo * 86_400_000).toISOString();
  return [
    {
      ref: 'ALT-DEMO01', business_name: 'Estudio Brisa · DEMO', website_url: 'estudio-brisa.example',
      sector: 'Salón de belleza y estética', contact_name: 'Contacto de ejemplo', email: 'demo1@example.test',
      phone: '+34 600 000 101', plan: 'negocio', mode: 'bundle', total_cents: PRICES_CENTS.negocio.bundle,
      payment_method: 'transfer', status: 'pending_payment', notes: 'Registro ficticio para explorar el panel.',
      email_sent: false, created_at: date(0),
    },
    {
      ref: 'ALT-DEMO02', business_name: 'Café Parque · DEMO', website_url: 'cafe-parque.example',
      sector: 'Restaurante y cafetería', contact_name: 'Contacto de ejemplo', email: 'demo2@example.test',
      phone: '+34 600 000 102', plan: 'impulso', mode: 'once', total_cents: PRICES_CENTS.impulso.once,
      payment_method: 'bizum', status: 'in_production', notes: 'Registro ficticio para explorar el panel.',
      email_sent: false, created_at: date(1),
    },
    {
      ref: 'ALT-DEMO03', business_name: 'Taller Norte · DEMO', website_url: 'taller-norte.example',
      sector: 'Taller y motor', contact_name: 'Contacto de ejemplo', email: 'demo3@example.test',
      phone: '+34 600 000 103', plan: 'premier', mode: 'once', total_cents: PRICES_CENTS.premier.once,
      payment_method: 'transfer', status: 'delivered', notes: 'Registro ficticio para explorar el panel.',
      email_sent: false, created_at: date(3),
    },
  ];
}

/** JSON persistence is for the isolated portfolio demo only; production uses a database. */
export function createStore({ filePath, seedOnEmpty = true } = {}) {
  if (!filePath) throw new Error('filePath is required');
  let state;
  let loading;
  let writeQueue = Promise.resolve();

  async function persist() {
    await mkdir(dirname(filePath), { recursive: true });
    const tempPath = `${filePath}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
    await rename(tempPath, filePath);
  }

  async function ensureLoaded() {
    if (state) return state;
    if (!loading) {
      loading = (async () => {
        try {
          const raw = await readFile(filePath, 'utf8');
          const parsed = JSON.parse(raw);
          if (!parsed || !Array.isArray(parsed.orders)) throw new Error('Invalid local demo store format');
          state = { orders: parsed.orders };
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          state = { orders: seedOnEmpty ? demoSeed() : [] };
          await persist();
        }
        return state;
      })();
    }
    try {
      return await loading;
    } finally {
      loading = undefined;
    }
  }

  async function mutate(mutator) {
    let release;
    const previous = writeQueue;
    writeQueue = new Promise((resolve) => { release = resolve; });
    await previous;
    try {
      await ensureLoaded();
      const result = await mutator(state);
      await persist();
      return result;
    } finally {
      release();
    }
  }

  return Object.freeze({
    async listOrders(status) {
      const current = await ensureLoaded();
      return clone(current.orders
        .filter((order) => !status || order.status === status)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)));
    },

    async addOrder(order) {
      return mutate((current) => {
        if (current.orders.some((item) => item.ref === order.ref)) return false;
        current.orders.push(clone(order));
        return true;
      });
    },

    async updateOrder(ref, status, notes) {
      return mutate((current) => {
        const order = current.orders.find((item) => item.ref === ref);
        if (!order) return { error: 'not_found' };
        if (order.status !== status && !TRANSITIONS[order.status]?.includes(status)) {
          return { error: 'invalid_transition', current_status: order.status };
        }
        order.status = status;
        if (notes !== undefined) order.notes = String(notes).trim().slice(0, 1000);
        order.updated_at = new Date().toISOString();
        return { order: clone(order) };
      });
    },
  });
}
