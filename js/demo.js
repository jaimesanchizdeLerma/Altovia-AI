/* Altovia — Demo interactiva (simulación ilustrativa) */
(function () {
  "use strict";

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var form = $('#demoForm');
  var scanPanel = $('#scanPanel');
  var resultPanel = $('#resultPanel');
  var errorEl = $('#formError');

  /* ── Validación ─────────────────────────────────────────── */
  function normalizeUrl(raw) {
    var v = String(raw || '').trim();
    if (!v) return null;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(v)) v = 'https://' + v;
    try {
      var u = new URL(v);
      if (!/^https?:$/.test(u.protocol)) return null;
      if (!u.hostname.includes('.')) return null;
      return u.hostname.replace(/^www\./, '');
    } catch (e) { return null; }
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    errorEl.textContent = '';
    var name = $('#bizName').value.trim();
    var url = normalizeUrl($('#bizUrl').value);
    var sector = $('#sector').value;
    if (name.length < 2) { errorEl.textContent = 'Escribe el nombre de tu negocio.'; return; }
    if (!url) { errorEl.textContent = 'Introduce una web pública válida (ej.: www.tunegocio.com).'; return; }
    if (!sector) { errorEl.textContent = 'Selecciona el sector de tu negocio.'; return; }
    startScan(name, url, sector, $('#goal').value);
  });

  /* ── Simulación de escaneo ──────────────────────────────── */
  var SCAN_LINES = [
    '→ Conectando con {url}…',
    '✓ Presencia digital localizada (solo información pública)',
    '✓ Identidad de marca interpretada: colores, tono y estilo',
    '✓ Catálogo de servicios comprendido y ordenado',
    '✓ Reputación y señales de confianza revisadas',
    '✓ Oportunidades de conversión detectadas',
    '✎ Componiendo tu paquete comercial personalizado…',
    '✓ Maqueta ilustrativa lista — bienvenido a bordo'
  ];

  function startScan(name, host, sector, goal) {
    form.hidden = true;
    scanPanel.hidden = false;
    resultPanel.hidden = true;
    $('#stepLbl1').classList.remove('active');
    $('#stepLbl2').classList.add('active');
    $('#scanName').textContent = name;

    var log = $('#scanLog');
    var bar = $('#progressBar');
    var wrap = $('#progressBarWrap');
    log.innerHTML = '';
    bar.style.width = '0%';

    var total = SCAN_LINES.length;
    SCAN_LINES.forEach(function (line, i) {
      window.setTimeout(function () {
        var li = document.createElement('li');
        li.textContent = line.replace('{url}', host);
        log.appendChild(li);
        var pct = Math.round(((i + 1) / total) * 100);
        bar.style.width = pct + '%';
        wrap.setAttribute('aria-valuenow', String(pct));
        if (i === total - 1) window.setTimeout(function () { showResult(name, host, sector, goal); }, 700);
      }, 450 * (i + 1));
    });
  }

  /* ── Resultado ───────────────────────────────────────────── */
  function showResult(name, host, sector, goal) {
    scanPanel.hidden = true;
    resultPanel.hidden = false;
    $('#stepLbl2').classList.remove('active');
    $('#stepLbl3').classList.add('active');

    $('#resultName').textContent = name;
    $('#mockUrl').textContent = host;
    $$('.biz-fill').forEach(function (el) { el.textContent = name; });

    // Semilla de respuestas del asistente según sector
    window.__demoContext = { name: name, sector: sector, goal: goal };

    resetChat(name);
    buildAgenda();
    try { if (resultPanel.scrollIntoView) resultPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* entorno sin scrollIntoView */ }
  }

  $('#restartDemo').addEventListener('click', function () {
    resultPanel.hidden = true;
    form.hidden = false;
    form.reset();
    $('#stepLbl3').classList.remove('active');
    $('#stepLbl1').classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ── Pestañas de la maqueta ─────────────────────────────── */
  $$('.mock-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      $$('.mock-tab').forEach(function (t) { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', String(t === tab)); });
      $$('.mock-pane').forEach(function (p) { p.classList.toggle('active', p.id === tab.dataset.pane); });
    });
  });

  /* ── Chat de muestra ────────────────────────────────────── */
  var chatBody = $('#chatBody');
  var chatForm = $('#chatForm');
  var chatInput = $('#chatInput');
  var chatHistory = [];
  var chatBusy = false;
  var assistantMode = $('#assistantMode');

  window.fetch('/api/health').then(function (res) { return res.json(); }).then(function (data) {
    if (assistantMode && data && data.ok) {
      assistantMode.textContent = data.ai_provider === 'openai'
        ? (data.ai_ready ? 'Asistente conectado · proveedor LLM configurado en el servidor.' : 'Proveedor LLM seleccionado, pero falta su clave en la configuración local.')
        : 'Asistente conectado a la API local · proveedor mock, sin llamadas externas.';
    }
  }).catch(function () {
    if (assistantMode) assistantMode.textContent = 'API local no disponible. Arranca el servidor con npm start.';
  });

  function addBubble(text, who) {
    var div = document.createElement('div');
    div.className = 'bubble ' + who;
    div.textContent = text;
    chatBody.appendChild(div);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  function resetChat(name) {
    chatBody.innerHTML = '';
    var greeting = '¡Hola! Soy el asistente de ' + name + '. Esta demo consulta una ficha sintética desde el servidor; prueba con «horarios», «precios» o «reservar».';
    chatHistory = [{ role: 'assistant', content: greeting }];
    addBubble(greeting, 'bot');
  }

  function demoTenantId() {
    var sector = (window.__demoContext && window.__demoContext.sector) || '';
    if (/belleza|est[eé]tica/i.test(sector)) return 'beauty-demo';
    if (/restaurante|cafeter[ií]a/i.test(sector)) return 'cafe-demo';
    return 'local-demo';
  }

  chatForm.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var q = chatInput.value.trim();
    if (!q || chatBusy) return;
    addBubble(q, 'user');
    chatHistory.push({ role: 'user', content: q });
    chatHistory = chatHistory.slice(-8);
    chatInput.value = '';
    chatBusy = true;
    chatInput.disabled = true;
    var submitButton = chatForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    window.fetch('/api/assistant/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: demoTenantId(), messages: chatHistory })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || !data.ok) throw new Error(data.error || 'assistant_unavailable');
        return data;
      });
    }).then(function (data) {
      chatHistory.push({ role: 'assistant', content: data.reply });
      chatHistory = chatHistory.slice(-8);
      addBubble(data.reply, 'bot');
    }).catch(function () {
      addBubble('No he podido conectar con el asistente. Comprueba que el servidor local está activo e inténtalo otra vez.', 'bot');
    }).finally(function () {
      chatBusy = false;
      chatInput.disabled = false;
      if (submitButton) submitButton.disabled = false;
      chatInput.focus();
    });
  });

  /* ── Agenda de muestra ───────────────────────────────────── */
  var dayChips = $('#dayChips');
  var slotChips = $('#slotChips');
  var bookBtn = $('#fakeBookBtn');
  var bookResult = $('#fakeBookResult');
  var chosenDay = null, chosenSlot = null;
  var SLOTS = ['09:30', '11:00', '12:30', '17:00', '18:30', '19:30'];
  var DAY_NAMES = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

  function refreshBookBtn() { bookBtn.disabled = !(chosenDay && chosenSlot); }

  function buildAgenda() {
    dayChips.innerHTML = ''; slotChips.innerHTML = ''; bookResult.textContent = '';
    chosenDay = null; chosenSlot = null; refreshBookBtn();
    var today = new Date();
    for (var i = 1; i <= 10; i++) {
      var d = new Date(today); d.setDate(today.getDate() + i);
      if (d.getDay() === 0) continue; // domingo cerrado (ejemplo)
      (function (date) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'mock-tab';
        b.textContent = DAY_NAMES[date.getDay()] + ' ' + date.getDate() + '/' + (date.getMonth() + 1);
        b.addEventListener('click', function () {
          chosenDay = b.textContent;
          $$('button', dayChips).forEach(function (x) { x.classList.toggle('active', x === b); });
          refreshBookBtn();
        });
        dayChips.appendChild(b);
      })(d);
    }
    SLOTS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mock-tab'; b.textContent = s;
      b.addEventListener('click', function () {
        chosenSlot = s;
        $$('button', slotChips).forEach(function (x) { x.classList.toggle('active', x === b); });
        refreshBookBtn();
      });
      slotChips.appendChild(b);
    });
  }

  bookBtn.addEventListener('click', function () {
    var ref = 'ALT-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    bookResult.textContent = '✓ Reserva de muestra confirmada: ' + chosenDay + ' a las ' + chosenSlot + ' · Ref. ' + ref + ' (datos ficticios, no se ha enviado nada).';
    bookBtn.disabled = true;
  });
})();
