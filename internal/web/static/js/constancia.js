// Constancia: imprimirla y copiar su enlace. Sin JavaScript los botones no salen y se usa el menú del navegador.
(function () {
  'use strict';

  var imprimir = document.getElementById('constancia-imprimir');
  if (imprimir) {
    imprimir.hidden = false;
    imprimir.addEventListener('click', function () { window.print(); });
  }

  var copiar = document.getElementById('constancia-copiar');
  if (!copiar || !navigator.clipboard) return; // sin él, el enlace se selecciona a mano
  copiar.hidden = false;
  var aviso = document.getElementById('constancia-aviso');
  var reloj = null;
  copiar.addEventListener('click', function () {
    navigator.clipboard.writeText(document.getElementById('constancia-enlace').textContent)
      .then(function () { decir('Copiado'); }, function () { decir('No se pudo copiar'); });
  });
  function decir(texto) {
    clearTimeout(reloj);
    copiar.textContent = aviso.textContent = texto;
    reloj = setTimeout(function () { copiar.textContent = 'Copiar enlace'; aviso.textContent = ''; }, 2000);
  }
})();
