/* Client-side fallback for GitHub Pages. No secrets or real transactions. */
(function () {
  "use strict";

  var STORE_KEY = "altovia_static_demo_orders";
  var ADMIN_KEY = "local-demo-only";
  var originalFetch = window.fetch.bind(window);

  function seedOrders() {
    var existing = window.localStorage.getItem(STORE_KEY);
    if (existing) return JSON.parse(existing);
    var now = Date.now();
    var seed = [
      {
        ref: "ALT-DEMO01", business_name: "Clínica Dental Arcoíris",
        website_url: "clinicaejemplo.com", sector: "Clínica dental",
        contact_name: "Ana Demo", email: "ana@example.com", phone: "+34 600 000 001",
        plan: "negocio", mode: "bundle", total_cents: 139200,
        status: "pending_payment", email_sent: false,
        created_at: new Date(now - 1000 * 60 * 45).toISOString()
      },
      {
        ref: "ALT-DEMO02", business_name: "Café Parque",
        website_url: "cafeejemplo.com", sector: "Restaurante y cafetería",
        contact_name: "Luis Demo", email: "luis@example.com", phone: "+34 600 000 002",
        plan: "impulso", mode: "once", total_cents: 39000,
        status: "in_production", email_sent: false,
        created_at: new Date(now - 1000 * 60 * 60 * 22).toISOString()
      },
      {
        ref: "ALT-DEMO03", business_name: "Estudio Brisa",
        website_url: "brisaejemplo.com", sector: "Salón de belleza y estética",
        contact_name: "Marta Demo", email: "marta@example.com", phone: "+34 600 000 003",
        plan: "premier", mode: "bundle", total_cents: 259800,
        status: "delivered", email_sent: false,
        created_at: new Date(now - 1000 * 60 * 60 * 48).toISOString()
      }
    ];
    window.localStorage.setItem(STORE_KEY, JSON.stringify(seed));
    return seed;
  }

  function readOrders() {
    try { return seedOrders(); } catch (_) { return []; }
  }

  function saveOrders(orders) {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(orders));
  }

  function response(status, body) {
    return Promise.resolve(new Response(JSON.stringify(body), {
      status: status,
      headers: { "Content-Type": "application/json" }
    }));
  }

  function mockReply(message, tenantId) {
    var text = String(message || "").toLowerCase();
    var beauty = tenantId === "beauty-demo";
    var cafe = tenantId === "cafe-demo";
    var name = beauty ? "Estudio Brisa" : cafe ? "Café Parque" : "Negocio local";
    if (/hola|buenas|hey|saludos/.test(text)) {
      return "¡Hola! Soy el asistente de " + name + " (dato ficticio). Puedo explicar horarios, precios de muestra o el flujo de reservas.";
    }
    if (/horario|horarios|abren|abierto|cierran/.test(text)) {
      return beauty
        ? "El horario de muestra es lunes a sábado, de 09:30 a 20:00. Es un dato ficticio y no representa un negocio real."
        : cafe
          ? "El horario de muestra es lunes a viernes, de 08:00 a 18:00. Es un dato ficticio y no representa un negocio real."
          : "No tengo un horario verificado para este negocio de ejemplo. En una implantación real cargaríamos ese dato antes de publicarlo.";
    }
    if (/precio|precios|tarifa|tarifas|cuesta|coste|cuanto/.test(text)) {
      return beauty
        ? "Precios de muestra: consulta de bienestar 45 €; experiencia premium 89 €. Son ficticios."
        : cafe
          ? "Precios de muestra: desayuno 6 €; menú 14 €. Son ficticios."
          : "No hay tarifas verificadas en esta ficha de ejemplo. Prefiero no inventar un precio.";
    }
    if (/reserv|cita|hueco|agenda/.test(text)) {
      return "La agenda de la demo es ilustrativa y no confirma una cita real. En producción se conectaría con el calendario del negocio.";
    }
    if (/dolor|sintoma|diagnost|tratamiento|medicamento/.test(text)) {
      return "No puedo diagnosticar ni recomendar tratamientos médicos. Esta demo no sustituye a un profesional sanitario.";
    }
    return "No encuentro ese dato en la información ficticia de esta demo. Puedo ayudarte con horarios, precios de muestra o el flujo de reservas.";
  }

  window.fetch = function (input, options) {
    var url = typeof input === "string" ? input : input.url;
    var method = (options && options.method || "GET").toUpperCase();
    var headers = options && options.headers || {};
    var adminKey = headers["x-admin-key"] || headers["X-Admin-Key"] || "";

    if (url === "/api/health") {
      return response(200, { ok: true, mode: "showcase", ai_provider: "mock", ai_ready: true });
    }

    if (url === "/api/assistant/chat" && method === "POST") {
      try {
        var payload = JSON.parse(options.body || "{}");
        var messages = payload.messages || [];
        var question = "";
        for (var i = messages.length - 1; i >= 0; i--) {
          if (messages[i].role === "user") { question = messages[i].content; break; }
        }
        if (!question) return response(400, { ok: false, error: "invalid_messages" });
        return response(200, { ok: true, reply: mockReply(question, payload.tenantId), provider: "mock" });
      } catch (_) {
        return response(400, { ok: false, error: "invalid_request" });
      }
    }

    if (url === "/api/orders" && method === "POST") {
      try {
        var order = JSON.parse(options.body || "{}");
        var prices = { impulso: { once: 39000, bundle: 89000 }, negocio: { once: 79000, bundle: 139200 }, premier: { once: 169000, bundle: 259800 } };
        var plan = prices[order.plan];
        if (!plan) return response(400, { ok: false, error: "plan_mode" });
        var total = order.mode === "bundle" ? plan.bundle : plan.once;
        if (!order.consented) return response(400, { ok: false, error: "consent_required" });
        if (order.company_website) return response(400, { ok: false, error: "invalid_request" });
        var random = Math.floor(100000 + Math.random() * 900000).toString(36).toUpperCase();
        var record = {
          ref: "ALT-" + random,
          business_name: order.business_name,
          website_url: order.website_url,
          sector: order.sector,
          contact_name: order.contact_name,
          email: order.email,
          phone: order.phone,
          plan: order.plan,
          mode: order.mode,
          payment_method: order.payment_method,
          total_cents: total,
          status: "pending_payment",
          email_sent: false,
          created_at: new Date().toISOString()
        };
        var orders = readOrders();
        orders.unshift(record);
        saveOrders(orders);
        return response(201, { ok: true, ref: record.ref, total_cents: total, email_sent: false });
      } catch (_) {
        return response(400, { ok: false, error: "invalid_request" });
      }
    }

    if (url === "/api/admin/orders" && method === "GET") {
      if (adminKey !== ADMIN_KEY) return response(401, { ok: false, error: "unauthorized" });
      return response(200, { ok: true, orders: readOrders() });
    }

    var updateMatch = /^\/api\/admin\/orders\/([^/?]+)$/.exec(url);
    if (updateMatch && method === "PATCH") {
      if (adminKey !== ADMIN_KEY) return response(401, { ok: false, error: "unauthorized" });
      try {
        var update = JSON.parse(options.body || "{}");
        var allowed = ["paid", "in_production", "delivered", "cancelled"];
        if (allowed.indexOf(update.status) === -1) return response(400, { ok: false, error: "invalid_status" });
        var ref = decodeURIComponent(updateMatch[1]);
        var list = readOrders();
        var found = false;
        list.forEach(function (item) {
          if (item.ref === ref) { item.status = update.status; found = true; }
        });
        if (!found) return response(404, { ok: false, error: "not_found" });
        saveOrders(list);
        return response(200, { ok: true, order: list.find(function (item) { return item.ref === ref; }) });
      } catch (_) {
        return response(400, { ok: false, error: "invalid_request" });
      }
    }

    return originalFetch(input, options);
  };
})();
