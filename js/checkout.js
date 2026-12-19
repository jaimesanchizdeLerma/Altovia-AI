/* Altovia AI — Checkout de portfolio
   El servidor local valida y guarda pedidos sintéticos. Calcula el importe
   desde su tabla interna. No hay cobro, notificaciones ni datos de producción. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };

  var ENDPOINT = (window.ALTOVIA_CONFIG && window.ALTOVIA_CONFIG.apiBaseUrl)
    ? window.ALTOVIA_CONFIG.apiBaseUrl + '/orders'
    : null;

  var PLANS = {
    impulso: { name: 'IMPULSO', once: 390, bundle: 890, maint: 500 },
    negocio: { name: 'NEGOCIO', once: 790, bundle: 1392, maint: 602 },
    premier: { name: 'PREMIER', once: 1690, bundle: 2598, maint: 908 }
  };
  // Formato determinista es-ES (punto de miles, coma decimal) — sin depender de CLDR/minimumGroupingDigits
  var group = function (intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var fmt = function (n) { return group(String(Math.round(n))) + ' €'; };
  var fmt2 = function (n) {
    var fixed = Number(n).toFixed(2);
    var parts = fixed.split('.');
    return group(parts[0]) + ',' + parts[1] + ' €';
  };

  var planSelect = $('#planSelect');
  var modeSelect = $('#modeSelect');
  var payBtn = $('#payBtn');

  function currentPlan() { return PLANS[planSelect.value] || PLANS.negocio; }

  function renderSummary() {
    var p = currentPlan();
    var bundle = modeSelect.value === 'bundle';
    $('#sumPlanName').textContent = p.name;
    $('#sumBase').textContent = fmt(p.once);
    $('#sumMaintRow').hidden = !bundle;
    $('#sumMaint').textContent = fmt(p.maint);
    var total = bundle ? p.bundle : p.once;
    $('#sumTotal').textContent = fmt(total);
    return total;
  }

  var params = new URLSearchParams(window.location.search);
  var qPlan = params.get('plan');
  if (qPlan && PLANS[qPlan]) planSelect.value = qPlan;
  planSelect.addEventListener('change', renderSummary);
  modeSelect.addEventListener('change', renderSummary);
  renderSummary();

  function normalizeUrl(raw) {
    var v = String(raw || '').trim();
    if (!v) return null;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(v)) v = 'https://' + v;
    try { var u = new URL(v); return /^https?:$/i.test(u.protocol) && u.hostname.indexOf('.') > -1 ? u.hostname.replace(/^www\./i, '') : null; }
    catch (e) { return null; }
  }

  var form = $('#orderForm');
  var err = $('#orderError');

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    err.textContent = '';

    if (!ENDPOINT) { err.textContent = 'Configuración incompleta: falta la URL de la API (js/config.js).'; return; }

    var biz = $('#oBiz').value.trim();
    var url = normalizeUrl($('#oUrl').value);
    var sector = $('#oSector').value;
    var name = $('#oName').value.trim();
    var email = $('#oEmail').value.trim();
    var phone = $('#oPhone').value.trim();

    if (biz.length < 2) return fail('Indica el nombre de tu negocio.');
    if (!url) return fail('Introduce una web pública válida.');
    if (!sector) return fail('Selecciona el sector.');
    if (name.length < 3) return fail('Indica tu nombre y apellidos.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return fail('El email no parece válido.');
    if (phone.replace(/\D/g, '').length < 7) return fail('El teléfono no parece válido.');
    if (!$('#oConsent').checked) return fail('Debes aceptar los términos y la política de privacidad.');

    var payload = {
      business_name: biz,
      website_url: url,
      sector: sector,
      contact_name: name,
      email: email,
      phone: phone,
      plan: planSelect.value,
      mode: modeSelect.value,
      payment_method: $('#oPayMethod').value,
      consented: true,
      company_website: ($('#oCompanyWebsite') || {}).value || '' // honeypot
    };

    payBtn.disabled = true;
    payBtn.textContent = 'Registrando tu pedido…';

    window.fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().then(function (data) { return { status: res.status, data: data }; });
    }).then(function (out) {
      if (out.status >= 200 && out.status < 300 && out.data && out.data.ok) {
        var p = currentPlan();
        var euros = fmt2(out.data.total_cents / 100);
        $('#orderRef').textContent = out.data.ref;
        $('#okBiz').textContent = biz;
        $('#okUrl').textContent = url;
        $('#okPlan').textContent = p.name;
        $('#okMode').textContent = modeSelect.value === 'bundle' ? 'Implantación + 12 meses mantenimiento' : 'Pago único de implantación';
        $('#okTotal').textContent = euros + ' (IVA no incluido)';
        $('#okEmailNote').textContent = out.data.email_sent
          ? 'Aviso enviado por la integración configurada.'
          : 'Registro local de demostración. No se envió un email ni se procesó ningún pago.';
        $('#checkoutFlow').hidden = true;
        $('#orderSuccess').hidden = false;
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* sin scrollTo */ }
        return;
      }
      var msg = (out.data && out.data.error) || 'Error desconocido';
      var map = { business_name: 'Revisa el nombre del negocio.', website_url: 'Revisa la web indicada.', sector: 'Selecciona un sector válido.', contact_name: 'Revisa tu nombre.', email: 'El email no parece válido.', phone: 'Revisa tu teléfono.', plan_mode: 'Plan o modalidad no válidos.', payment_method: 'Método de pago no válido.', consent_required: 'Debes aceptar los términos.', invalid_request: 'Revisa el formulario.' };
      fail(map[msg] || 'No se pudo registrar el pedido (' + msg + '). Inténtalo de nuevo.');
      payBtn.disabled = false;
      payBtn.textContent = 'Confirmar pedido';
    }).catch(function () {
      fail('No hay conexión con el servicio de pedidos. Comprueba tu internet e inténtalo de nuevo.');
      payBtn.disabled = false;
      payBtn.textContent = 'Confirmar pedido';
    });

    function fail(msg) { err.textContent = msg; }
  });
})();
