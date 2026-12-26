// Inicio: filtros y búsqueda de rutas, y la hora local de la última actividad (también en /admin).
// Sin JavaScript se ven todas las rutas y el día de cada reto.
(function () {
  'use strict';

  Array.prototype.forEach.call(document.querySelectorAll('.actividad time, .admin-actividad time, .admin-fuentes time'), function (t) {
    var d = new Date(t.getAttribute('datetime'));
    if (isNaN(d)) return;
    var ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    var dia = d.toDateString() === new Date().toDateString() ? 'Hoy'
      : d.toDateString() === ayer.toDateString() ? 'Ayer' : d.toLocaleDateString('es');
    t.textContent = dia + ', ' + d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  });

  // Radar: tocar la gráfica elige la ruta que queda en esa dirección. Se mira la dirección y no el punto porque,
  // con poco avance, los puntos quedan juntos en el centro. Sin JavaScript se elige en la lista.
  var dibujo = document.querySelector('.radar-dibujo');
  if (dibujo) {
    var ejes = document.querySelectorAll('.radar-lista input');
    dibujo.addEventListener('click', function (e) {
      var p = new DOMPoint(e.clientX, e.clientY).matrixTransform(dibujo.getScreenCTM().inverse());
      var vuelta = Math.atan2(p.x - 210, 194 - p.y) / (2 * Math.PI); // 0 es arriba y crece como el reloj
      ejes[Math.round((vuelta + 1) * ejes.length) % ejes.length].click();
    });
  }

  var filtros = document.getElementById('rutas-filtros');
  if (!filtros) return;
  var botones = Array.prototype.slice.call(filtros.querySelectorAll('[data-filtro]'));
  var tarjetas = Array.prototype.slice.call(document.querySelectorAll('.ruta-tarjeta'));
  var buscador = document.getElementById('buscar-ruta');
  var cuenta = document.getElementById('rutas-cuenta');
  var filtro = '';

  // «Programacion» encuentra «Programación».
  function simple(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }

  function aplicar() {
    var buscado = simple(buscador.value);
    var ver = 0;
    tarjetas.forEach(function (t) {
      var texto = simple(t.querySelector('h3').textContent + ' ' + t.querySelector('.ruta-tarjeta-resumen').textContent);
      t.hidden = !((!filtro || t.getAttribute('data-estado') === filtro) && texto.indexOf(buscado) >= 0);
      if (!t.hidden) ver += 1;
    });
    document.getElementById('rutas-mas').hidden = !!(filtro || buscado);
    document.getElementById('rutas-vacio').hidden = ver > 0;
    cuenta.textContent = ver === 1 ? '1 ruta' : ver + ' rutas';
  }

  botones.forEach(function (b) {
    b.addEventListener('click', function () {
      filtro = b.getAttribute('data-filtro');
      botones.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      aplicar();
    });
  });
  buscador.addEventListener('input', aplicar);
  filtros.hidden = false;
  aplicar(); // al volver atrás, el navegador puede traer escrita la búsqueda
})();
