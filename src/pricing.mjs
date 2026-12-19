// Amounts are authoritative on the server. The browser never sets an order total.
export const PRICES_CENTS = Object.freeze({
  impulso: Object.freeze({ once: 39000, bundle: 89000 }),
  negocio: Object.freeze({ once: 79000, bundle: 139200 }),
  premier: Object.freeze({ once: 169000, bundle: 259800 }),
});

export const PLAN_NAMES = Object.freeze({
  impulso: 'IMPULSO',
  negocio: 'NEGOCIO',
  premier: 'PREMIER',
});

export const ORDER_STATUSES = Object.freeze([
  'pending_payment',
  'paid',
  'in_production',
  'delivered',
  'cancelled',
]);
