import { PRICES_CENTS } from './pricing.mjs';

export const SECTORS = Object.freeze([
  'Salón de belleza y estética',
  'Clínica dental',
  'Fisioterapia y salud',
  'Restaurante y cafetería',
  'Taller y motor',
  'Formación y academia',
  'Otro comercio local',
]);

const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export function normalizeWebsite(raw) {
  let value = text(raw, 300);
  if (!value) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    if (!hostname.includes('.') || hostname.length > 253) return null;
    return hostname;
  } catch {
    return null;
  }
}

/** Validates untrusted browser input and calculates the amount from the server price table. */
export function validateOrder(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'invalid_request' };
  if (text(body.company_website, 120)) return { error: 'invalid_request' };

  const businessName = text(body.business_name, 120);
  const websiteUrl = normalizeWebsite(body.website_url);
  const sector = text(body.sector, 80);
  const contactName = text(body.contact_name, 120);
  const email = text(body.email, 160).toLowerCase();
  const phone = text(body.phone, 30);
  const plan = text(body.plan, 20).toLowerCase();
  const mode = text(body.mode, 20).toLowerCase();
  const paymentMethod = text(body.payment_method, 20).toLowerCase() || 'transfer';

  if (businessName.length < 2) return { error: 'business_name' };
  if (!websiteUrl) return { error: 'website_url' };
  if (!SECTORS.includes(sector)) return { error: 'sector' };
  if (contactName.length < 3) return { error: 'contact_name' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return { error: 'email' };
  if (phone.replace(/\D/g, '').length < 7) return { error: 'phone' };
  if (!PRICES_CENTS[plan] || !PRICES_CENTS[plan][mode]) return { error: 'plan_mode' };
  if (!['transfer', 'bizum', 'invoice'].includes(paymentMethod)) return { error: 'payment_method' };
  if (body.consented !== true) return { error: 'consent_required' };

  return {
    value: {
      business_name: businessName,
      website_url: websiteUrl,
      sector,
      contact_name: contactName,
      email,
      phone,
      plan,
      mode,
      payment_method: paymentMethod,
      total_cents: PRICES_CENTS[plan][mode],
    },
  };
}
