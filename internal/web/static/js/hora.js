// Día y hora locales de la actividad (inicio y panel). Sin JavaScript se ve la fecha que escribe el servidor.
(function () {
  'use strict';

  Array.prototype.forEach.call(document.querySelectorAll('.actividad time, .admin-registro time'), function (t) {
    var d = new Date(t.getAttribute('datetime'));
    if (isNaN(d)) return;
    var ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    var dia = d.toDateString() === new Date().toDateString() ? 'Hoy'
      : d.toDateString() === ayer.toDateString() ? 'Ayer' : d.toLocaleDateString('es');
    t.textContent = dia + ', ' + d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  });
})();
