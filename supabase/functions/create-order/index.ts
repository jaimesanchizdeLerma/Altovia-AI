// Altovia — create-order (PÚBLICO)
// Crea un pedido real en la tabla public.orders (service role, RLS sin policies).
// Validación completa en servidor. Importe calculado aquí, NUNCA del cliente.
// Aviso por email al equipo: 1) hook de Gmail (Apps Script) si existe GMAIL_HOOK_URL+GMAIL_HOOK_TOKEN;
// 2) Resend si existe RESEND_API_KEY; si no hay ninguna, el pedido se guarda igualmente (email_sent=false).
const ALLOWED_ORIGINS = new Set((Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const PRICES: Record<string, Record<string, number>> = {
  impulso: { once: 39000,  bundle: 89000  },
  negocio: { once: 79000,  bundle: 139200 },
  premier: { once: 169000, bundle: 259800 },
};
const SECTORS = ["Salón de belleza y estética","Clínica dental","Fisioterapia y salud","Restaurante y cafetería","Taller y motor","Formación y academia","Otro comercio local"];

const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const normalizeUrl = (raw: string): string | null => {
  let v = raw.trim();
  if (!v) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(v)) v = "https://" + v;
  try {
    const u = new URL(v);
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.replace(/^www\./, "");
    return h.includes(".") ? h : null;
  } catch { return null; }
};
const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const genRef = () => "ALT-" + Array.from(crypto.getRandomValues(new Uint8Array(6))).map((b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("");
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const json = (obj: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(obj), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ ok: false, error: "invalid_json" }, 400, origin); }

  // Honeypot anti-bots: invisible para humanos; si viene relleno, se rechaza sin crear nada.
  if (clean(body.company_website, 120) !== "") return json({ ok: false, error: "invalid_request" }, 400, origin);

  const business_name = clean(body.business_name, 120);
  const website_url = normalizeUrl(clean(body.website_url, 300));
  const sector = clean(body.sector, 80);
  const contact_name = clean(body.contact_name, 120);
  const email = clean(body.email, 160).toLowerCase();
  const phone = clean(body.phone, 30);
  const plan = clean(body.plan, 20);
  const mode = clean(body.mode, 20);
  const payment_method = clean(body.payment_method, 20) || "transfer";
  const consented = body.consented === true;

  if (business_name.length < 2) return json({ ok: false, error: "business_name" }, 400, origin);
  if (!website_url) return json({ ok: false, error: "website_url" }, 400, origin);
  if (!SECTORS.includes(sector)) return json({ ok: false, error: "sector" }, 400, origin);
  if (contact_name.length < 3) return json({ ok: false, error: "contact_name" }, 400, origin);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json({ ok: false, error: "email" }, 400, origin);
  if (phone.replace(/\D/g, "").length < 7) return json({ ok: false, error: "phone" }, 400, origin);
  if (!PRICES[plan] || !PRICES[plan][mode]) return json({ ok: false, error: "plan_mode" }, 400, origin);
  if (!["transfer", "bizum", "invoice"].includes(payment_method)) return json({ ok: false, error: "payment_method" }, 400, origin);
  if (!consented) return json({ ok: false, error: "consent_required" }, 400, origin);

  const total_cents = PRICES[plan][mode];
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  for (let attempt = 0; attempt < 4; attempt++) {
    const ref = genRef();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
      method: "POST",
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ ref, business_name, website_url, sector, contact_name, email, phone, plan, mode, total_cents, payment_method, status: "pending_payment" }),
    });
    if (res.status === 409) continue;
    if (!res.ok) { console.error("insert_failed", res.status, await res.text()); return json({ ok: false, error: "db_error" }, 500, origin); }

    const emailSent = await maybeSendEmail({ ref, business_name, website_url, sector, contact_name, email, phone, plan, mode, total_cents, payment_method });
    if (emailSent) {
      await fetch(`${SUPABASE_URL}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}`, {
        method: "PATCH",
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email_sent: true }),
      });
    }
    return json({ ok: true, ref, total_cents, email_sent: emailSent }, 201, origin);
  }
  return json({ ok: false, error: "ref_conflict" }, 500, origin);
});

async function sendViaGmailHook(o: { ref: string; business_name: string; website_url: string; sector: string; contact_name: string; email: string; phone: string; plan: string; mode: string; total_cents: number; payment_method: string }): Promise<boolean> {
  const url = Deno.env.get("GMAIL_HOOK_URL");
  const token = Deno.env.get("GMAIL_HOOK_TOKEN");
  if (!url || !token) return false; // Gmail no configurado: el pedido se guarda igual
  try {
    const html = buildEmailHtml(o);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, subject: `Nuevo pedido ${o.ref} — ${o.business_name}`, body_html: html, reply_to: o.email }),
    });
    if (!res.ok) { console.error("gmail_hook_failed", res.status, await res.text()); return false; }
    const d = await res.json().catch(() => ({}));
    if (!d || d.ok !== true) { console.error("gmail_hook_not_ok", JSON.stringify(d)); return false; }
    return true;
  } catch (e) { console.error("gmail_hook_exception", e); return false; }
}

function buildEmailHtml(o: { ref: string; business_name: string; website_url: string; sector: string; contact_name: string; email: string; phone: string; plan: string; mode: string; total_cents: number; payment_method: string }): string {
  const parts = (o.total_cents / 100).toFixed(2).split(".");
  const euros = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + parts[1] + " €";
  return `<h2>Nuevo pedido Altovia — ${esc(o.ref)}</h2>
<p><strong>Negocio:</strong> ${esc(o.business_name)}<br><strong>Web:</strong> ${esc(o.website_url)}<br><strong>Sector:</strong> ${esc(o.sector)}</p>
<p><strong>Contacto:</strong> ${esc(o.contact_name)} · ${esc(o.email)} · ${esc(o.phone)}</p>
<p><strong>Plan:</strong> ${esc(o.plan.toUpperCase())} · ${o.mode === "bundle" ? "Implantación + 12 meses de mantenimiento" : "Pago único de implantación"} · <strong>${esc(euros)}</strong></p>
<p><strong>Pago preferido:</strong> ${o.payment_method === "bizum" ? "Bizum" : o.payment_method === "invoice" ? "Factura (empresa)" : "Transferencia bancaria"} — pendiente de recibir</p>
<p style="color:#666">Pedido registrado en el panel de Altovia (/admin.html). Sin pago no entra en producción.</p>`;
}

async function maybeSendEmail(o: { ref: string; business_name: string; website_url: string; sector: string; contact_name: string; email: string; phone: string; plan: string; mode: string; total_cents: number; payment_method: string }): Promise<boolean> {
  if (await sendViaGmailHook(o)) return true;
  const key = Deno.env.get("RESEND_API_KEY");
  const to = Deno.env.get("NOTIFY_EMAIL");
  if (!key || !to) { console.warn("email no configurado (ni Gmail hook ni Resend): el pedido queda guardado igualmente"); return false; }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: Deno.env.get("RESEND_FROM") ?? "Altovia <onboarding@resend.dev>", to: [to], reply_to: o.email, subject: `Nuevo pedido ${o.ref} — ${o.business_name}`, html: buildEmailHtml(o) }),
    });
    if (!res.ok) { console.error("resend_failed", res.status, await res.text()); return false; }
    return true;
  } catch (e) { console.error("resend_exception", e); return false; }
}
