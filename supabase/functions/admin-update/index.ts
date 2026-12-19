// Altovia — admin-update (PRIVADO)
// Cambia el estado / notas de un pedido. Requiere x-admin-key (comparación SHA-256).
const ALLOWED_ORIGINS = new Set((Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "content-type, x-admin-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
const clean = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);

  const expected = Deno.env.get("ADMIN_KEY") ?? "";
  const provided = req.headers.get("x-admin-key") ?? "";
  if (!(await safeKeyEqual(provided, expected))) return json({ ok: false, error: "unauthorized" }, 401, origin);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ ok: false, error: "invalid_json" }, 400, origin); }
  const ref = clean(body.ref, 10).toUpperCase();
  const status = clean(body.status, 30);
  const notes = body.notes === undefined ? undefined : clean(body.notes, 1000);
  if (!/^ALT-[A-Z0-9]{6}$/.test(ref)) return json({ ok: false, error: "ref" }, 400, origin);
  if (!STATUSES.includes(status)) return json({ ok: false, error: "status" }, 400, origin);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const patch: Record<string, unknown> = { status };
  if (notes !== undefined) patch.notes = notes;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}`, {
    method: "PATCH",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) { console.error("update_failed", res.status, await res.text()); return json({ ok: false, error: "db_error" }, 500, origin); }
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return json({ ok: false, error: "not_found" }, 404, origin);
  return json({ ok: true, order: rows[0] }, 200, origin);
});
