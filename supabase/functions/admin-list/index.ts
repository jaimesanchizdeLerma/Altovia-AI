// Altovia — admin-list (PRIVADO)
// Lista pedidos para el panel de recepción. Requiere header x-admin-key
// (comparación en tiempo constante vía SHA-256). Sin clave válida → 401.
const ALLOWED_ORIGINS = new Set((Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "content-type, x-admin-key",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
});
const json = (obj: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(obj), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
const safeKeyEqual = async (provided: string, expected: string) => {
  if (!expected || provided.length > 256) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
};
const STATUSES = ["pending_payment", "paid", "in_production", "delivered", "cancelled"];
const clean = (v: unknown, max = 40) => String(v ?? "").trim().slice(0, max);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return json({ ok: false, error: "method_not_allowed" }, 405, origin);

  const expected = Deno.env.get("ADMIN_KEY") ?? "";
  const provided = req.headers.get("x-admin-key") ?? "";
  if (!(await safeKeyEqual(provided, expected))) return json({ ok: false, error: "unauthorized" }, 401, origin);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const status = clean(new URL(req.url).searchParams.get("status") ?? "", 30);
  const filter = STATUSES.includes(status) ? `&status=eq.${status}` : "";

  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?select=ref,created_at,business_name,website_url,sector,contact_name,email,phone,plan,mode,total_cents,currency,payment_method,status,notes,email_sent&order=created_at.desc&limit=200${filter}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  });
  if (!res.ok) { console.error("list_failed", res.status, await res.text()); return json({ ok: false, error: "db_error" }, 500, origin); }
  return json({ ok: true, orders: await res.json() }, 200, origin);
});
