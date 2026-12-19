/* Altovia AI — Panel local de portfolio
   Lee y actualiza registros sintéticos a través de la API same-origin.
   La clave demo solo permanece en esta pestaña (sessionStorage). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var BASE = (window.ALTOVIA_CONFIG && window.ALTOVIA_CONFIG.apiBaseUrl) || '/api';
  var SESSION_KEY = 'altovia_showcase_admin_key';
  var STATUS_LABEL = { pending_payment: 'Pendiente', paid: 'Cobrado', in_production: 'En producción', delivered: 'Entregado', cancelled: 'Cancelado' };
  var PLAN_LABEL = { impulso: 'IMPULSO', negocio: 'NEGOCIO', premier: 'PREMIER' };
  var MODE_LABEL = { once: 'Pago único', bundle: '+12 meses mant.' };

  var gateForm = $('#gateForm');
  var panel = $('#panelApp');
  var logoutBtn = $('#logoutBtn');
  var currentFilter = 'all';
  var ordersCache = [];

  function adminKey() { return window.sessionStorage.getItem(SESSION_KEY) || ''; }

  function fmtMoney(cents) {
    var fixed = (Number(cents || 0) / 100).toFixed(2);
    var parts = fixed.split('.');
    var intStr = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return intStr + ',' + parts[1] + ' €';
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return iso; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]); }); }

  /* ── Carga de pedidos ─────────────────────────────────── */
  function loadOrders() {
    var err = $('#panelError');
    err.textContent = '';
    var url = BASE + '/admin/orders';
    return window.fetch(url, { headers: { 'x-admin-key': adminKey() } })
      .then(function (res) {
        if (res.status === 401) { throw new Error('unauthorized'); }
        return res.json();
      })
      .then(function (data) {
        if (!data.ok) throw new Error(data.error || 'error');
        ordersCache = data.orders || [];
        renderKpis(ordersCache);
        renderOrders();
        return true;
      })
      .catch(function (e) {
        if (e && e.message === 'unauthorized') {
          window.sessionStorage.removeItem(SESSION_KEY);
          showGate('Clave incorrecta o caducada. Vuelve a entrar.');
          return false;
        }
        err.textContent = 'No se pudieron cargar los pedidos. Revisa la conexión e inténtalo de nuevo.';
        return false;
      });
  }

  function renderKpis(orders) {
    $('#kTotal').textContent = String(orders.length);
    $('#kPending').textContent = String(orders.filter(function (o) { return o.status === 'pending_payment'; }).length);
    $('#kProduction').textContent = String(orders.filter(function (o) { return o.status === 'in_production'; }).length);
    var revenue = orders
      .filter(function (o) { return o.status === 'paid' || o.status === 'in_production' || o.status === 'delivered'; })
      .reduce(function (acc, o) { return acc + (o.total_cents || 0); }, 0);
    $('#kRevenue').textContent = fmtMoney(revenue);
  }

  function renderOrders() {
    var list = $('#ordersList');
    var empty = $('#emptyState');
    var filtered = currentFilter === 'all' ? ordersCache : ordersCache.filter(function (o) { return o.status === currentFilter; });
    empty.hidden = filtered.length !== 0;
    list.innerHTML = filtered.map(function (o) {
      var actions = [];
      if (o.status === 'pending_payment') {
        actions.push('<button class="mini" data-action="paid" data-ref="' + esc(o.ref) + '">✓ Confirmar pago</button>');
        actions.push('<button class="mini danger" data-action="cancelled" data-ref="' + esc(o.ref) + '">✕ Cancelar</button>');
      } else if (o.status === 'paid') {
        actions.push('<button class="mini" data-action="in_production" data-ref="' + esc(o.ref) + '">→ En producción</button>');
        actions.push('<button class="mini danger" data-action="cancelled" data-ref="' + esc(o.ref) + '">✕ Cancelar</button>');
      } else if (o.status === 'in_production') {
        actions.push('<button class="mini" data-action="delivered" data-ref="' + esc(o.ref) + '">✓ Entregado</button>');
      }
      return (
        '<article class="order">' +
          '<div>' +
            '<h3>' + esc(o.business_name) + ' <span class="pill ' + esc(o.status) + '">' + esc(STATUS_LABEL[o.status] || o.status) + '</span></h3>' +
            '<p class="meta"><strong>' + esc(o.ref) + '</strong> · ' + esc(fmtDate(o.created_at)) + ' · ' + esc(PLAN_LABEL[o.plan] || o.plan) + ' · ' + esc(MODE_LABEL[o.mode] || o.mode) + ' · <strong>' + esc(fmtMoney(o.total_cents)) + '</strong></p>' +
            '<p class="meta"><a href="https://' + esc(o.website_url) + '" target="_blank" rel="noopener nofollow">' + esc(o.website_url) + '</a> · ' + esc(o.sector) + '</p>' +
            '<p class="meta">' + esc(o.contact_name) + ' · <a href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a> · <a href="tel:' + esc(o.phone) + '">' + esc(o.phone) + '</a>' + (o.email_sent ? ' · ✉ avisado' : '') + '</p>' +
            (o.notes ? '<p class="meta">Notas: ' + esc(o.notes) + '</p>' : '') +
          '</div>' +
          '<div class="order-actions">' + actions.join('') + '</div>' +
        '</article>'
      );
    }).join('');

    $$('.order-actions .mini[data-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ref = btn.getAttribute('data-ref');
        var status = btn.getAttribute('data-action');
        if (status === 'cancelled' && !window.confirm('¿Cancelar el pedido ' + ref + '?')) return;
        btn.disabled = true;
        window.fetch(BASE + '/admin/orders/' + encodeURIComponent(ref), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey() },
          body: JSON.stringify({ status: status })
        }).then(function (res) {
          if (res.status === 401) throw new Error('unauthorized');
          return res.json();
        }).then(function (data) {
          if (!data.ok) throw new Error(data.error || 'error');
          return loadOrders();
        }).catch(function () {
          $('#panelError').textContent = 'No se pudo actualizar el pedido. Inténtalo de nuevo.';
          btn.disabled = false;
        });
      });
    });
  }

  /* ── Navegación gate / panel ──────────────────────────── */
  function showGate(msg) {
    gateForm.hidden = false;
    panel.hidden = true;
    logoutBtn.hidden = true;
    $('#gateError').textContent = msg || '';
  }
  function showPanel() {
    gateForm.hidden = true;
    panel.hidden = false;
    logoutBtn.hidden = false;
  }

  gateForm.addEventListener('submit', function (ev) {
    ev.preventDefault();
    $('#gateError').textContent = '';
    var key = $('#adminKey').value.trim();
    if (key.length < 8) { $('#gateError').textContent = 'Clave demasiado corta.'; return; }
    window.sessionStorage.setItem(SESSION_KEY, key);
    $('#gateBtn').disabled = true;
    loadOrders().then(function (ok) {
      $('#gateBtn').disabled = false;
      if (ok) showPanel();
    });
  });

  logoutBtn.addEventListener('click', function () {
    window.sessionStorage.removeItem(SESSION_KEY);
    showGate('');
    $('#adminKey').value = '';
  });

  $('#refreshBtn').addEventListener('click', loadOrders);

  $$('#filterBar .filter').forEach(function (btn) {
    btn.addEventListener('click', function () {
      currentFilter = btn.getAttribute('data-filter');
      $$('#filterBar .filter').forEach(function (b) { b.classList.toggle('active', b === btn); });
      loadOrders();
    });
  });

  // Auto-refresh cada 30 s mientras el panel está visible
  window.setInterval(function () { if (!panel.hidden) loadOrders(); }, 30000);

  // Si ya hay clave en esta pestaña, entrar directamente
  if (adminKey()) { loadOrders().then(function (ok) { if (ok) showPanel(); }); }
})();
