// En el teléfono las partes de una ruta van en una fila que se desliza: al abrir la página y al elegir una,
// la elegida queda a la vista. Sin JavaScript se desliza a mano y todo funciona igual.
document.addEventListener('DOMContentLoaded', function () {
  var fila = document.querySelector('.partes-tarjetas');
  if (!fila) return;
  function centrar() {
    var elegida = fila.querySelector('input:checked');
    if (!elegida || fila.scrollWidth <= fila.clientWidth) return;
    var tarjeta = elegida.closest('.parte-tarjeta');
    fila.scrollLeft = tarjeta.offsetLeft - fila.offsetLeft - (fila.clientWidth - tarjeta.offsetWidth) / 2;
  }
  fila.addEventListener('change', centrar);
  centrar();
});

// Niveles en orden: «Ver requisito» dice en un aviso qué falta para abrir el nivel. Sin JavaScript, o si el
// navegador no tiene <dialog>, el enlace abre la página que explica lo mismo.
document.addEventListener('DOMContentLoaded', function () {
  var aviso = document.getElementById('requisito');
  if (!aviso || !aviso.showModal) return;
  var id = function (x) { return document.getElementById('requisito-' + x); };
  document.addEventListener('click', function (e) {
    var enlace = e.target.closest && e.target.closest('[data-requisito]');
    if (!enlace || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var d = enlace.dataset, faltan = d.irRetos - d.irHechos;
    var texto = document.getElementById(enlace.getAttribute('aria-describedby')).textContent;
    id('titulo').textContent = d.requisito;
    id('texto').textContent = texto + ' Vas en el Nivel ' + d.irNivel + ' · ' + d.irNombre + ': ' + d.irHechos + ' de ' + d.irRetos +
      ' retos, ' + (faltan === 1 ? 'falta 1.' : 'faltan ' + faltan + '.');
    id('avance').max = d.irRetos;
    id('avance').value = d.irHechos;
    id('ir').textContent = 'Ir al Nivel ' + d.irNivel + ' →';
    id('ir').href = d.ir;
    aviso.showModal();
  });
  id('cerrar').addEventListener('click', function () { aviso.close(); });
  aviso.addEventListener('click', function (e) { if (e.target === aviso) aviso.close(); });
});
