/* Altovia — utilidades compartidas */
(function () {
  "use strict";

  // Año dinámico en el footer
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = String(new Date().getFullYear());

  // Conmutador de contratación: pago único ↔ +12 meses mantenimiento
  var sw = document.getElementById('billingSwitch');
  if (sw) {
    var amounts = document.querySelectorAll('.amount[data-once]');
    var notes = document.querySelectorAll('.price-note[data-once]');
    sw.addEventListener('click', function () {
      var bundle = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(bundle));
      amounts.forEach(function (el) { el.textContent = bundle ? el.dataset.bundle : el.dataset.once; });
      notes.forEach(function (el) { el.textContent = bundle ? el.dataset.bundle : el.dataset.once; });
    });
  }
})();
