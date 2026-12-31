// Guía rápida: busca mientras se escribe y copia una ficha. Sin JavaScript la página busca con su botón.
(function () {
  'use strict';

  var formulario = document.getElementById('guia-buscar');
  var campo = document.getElementById('guia-q');
  var tema = document.getElementById('guia-de');
  var cuenta = document.getElementById('guia-cuenta');

  // ---------- Copiar ----------

  function ponerBotones() {
    if (!navigator.clipboard) return; // sin él, se selecciona el texto a mano
    Array.prototype.forEach.call(document.querySelectorAll('.guia-ficha'), function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'guia-copiar';
      b.textContent = 'Copiar';
      b.setAttribute('aria-label', 'Copiar: ' + f.querySelector('h2').textContent);
      f.appendChild(b);
    });
  }
  var espera = null;
  document.getElementById('guia-fichas').addEventListener('click', function (e) {
    var b = e.target.closest('.guia-copiar');
    if (!b) return;
    navigator.clipboard.writeText(b.parentNode.querySelector('code').textContent).then(function () { avisar('Copiado'); }, function () { avisar('No se pudo copiar'); });
    function avisar(texto) {
      clearTimeout(espera);
      Array.prototype.forEach.call(document.querySelectorAll('.guia-copiar[data-hecho]'), limpiar);
      b.setAttribute('data-hecho', texto === 'Copiado' ? 'si' : 'no');
      b.textContent = texto;
      document.getElementById('guia-aviso').textContent = texto;
      espera = setTimeout(function () { limpiar(b); }, 2000);
    }
    function limpiar(x) {
      x.removeAttribute('data-hecho');
      x.textContent = 'Copiar';
      document.getElementById('guia-aviso').textContent = '';
    }
  });
  var aviso = document.createElement('p');
  aviso.id = 'guia-aviso';
  aviso.className = 'solo-lectores';
  aviso.setAttribute('role', 'status');
  formulario.after(aviso);
  ponerBotones();

  // ---------- Buscar mientras se escribe ----------

  var pedido = null;
  var reloj = null;
  function buscar() {
    clearTimeout(reloj);
    if (pedido) pedido.abort();
    pedido = new AbortController();
    var url = '/guia?de=' + encodeURIComponent(tema.value) + (campo.value.trim() ? '&q=' + encodeURIComponent(campo.value.trim()) : '');
    fetch(url, { credentials: 'same-origin', signal: pedido.signal })
      .then(function (r) {
        if (!r.ok || r.redirected) throw new Error('servidor');
        return r.text();
      })
      .then(function (html) {
        var nueva = new DOMParser().parseFromString(html, 'text/html');
        ['guia-temas', 'guia-fichas'].forEach(function (id) {
          document.getElementById(id).replaceChildren.apply(document.getElementById(id), nueva.getElementById(id).childNodes);
        });
        cuenta.textContent = nueva.getElementById('guia-cuenta').textContent;
        history.replaceState(null, '', url);
        ponerBotones();
      })
      .catch(function (e) {
        if (e.name !== 'AbortError') location.href = url; // que lo resuelva la página entera
      });
  }
  campo.addEventListener('input', function () {
    clearTimeout(reloj);
    reloj = setTimeout(buscar, 200);
  });
  formulario.addEventListener('submit', function (e) { e.preventDefault(); buscar(); });
  // Elegir otro tema en el teléfono empieza de cero, igual que los enlaces del computador.
  tema.addEventListener('change', function () { location.href = '/guia?de=' + encodeURIComponent(tema.value); });
  formulario.classList.add('guia-con-js');
})();
