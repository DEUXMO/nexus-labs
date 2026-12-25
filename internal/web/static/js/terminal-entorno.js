// Terminal de una línea para los entornos de comandos (Git, Linux y Seguridad): Enter ejecuta y las
// flechas recuperan lo escrito. El borrador del alumno es la lista de comandos, uno por línea: cada vez
// se repite entera sobre el estado inicial, así el resultado es siempre el mismo al volver a abrir el reto.
(function (root) {
  'use strict';

  // o: { entrada, salida, boton, max, vacio, correr(texto) → {ok, salida}, alCambiar(texto) }
  function crear(o) {
    var lineas = [];
    var posicion = 0;
    var oculto = 0; // letras que «clear» quitó de la vista
    var ultimo = null;

    function texto() { return lineas.join('\n'); }

    function repetir() {
      ultimo = o.correr(texto());
      o.salida.textContent = lineas.length ? ultimo.salida.slice(oculto) : o.vacio;
      o.salida.scrollTop = o.salida.scrollHeight;
      return ultimo;
    }

    function agregar(crudo) {
      var nuevas = String(crudo).split(/\r?\n/).map(function (l) { return l.trim(); })
        .filter(function (l) { return l && l[0] !== '#'; });
      if (!nuevas.length) return ultimo;
      if (nuevas.length === 1 && nuevas[0] === 'clear') {
        oculto = lineas.length ? ultimo.salida.length : 0;
        o.salida.textContent = '';
        return ultimo;
      }
      if (lineas.length + nuevas.length > o.max) {
        o.salida.textContent += '\n\nLlegaste a ' + o.max + ' comandos en este reto. Pulsa «Reiniciar» para empezar de nuevo.';
        o.salida.scrollTop = o.salida.scrollHeight;
        return ultimo;
      }
      lineas = lineas.concat(nuevas);
      posicion = lineas.length;
      repetir();
      o.alCambiar(texto());
      return ultimo;
    }

    // Lo que quedó escrito sin pulsar Enter también cuenta al comprobar.
    function enviar() {
      var v = o.entrada.value;
      o.entrada.value = '';
      return v.trim() ? agregar(v) : ultimo;
    }

    o.entrada.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        enviar();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        posicion = Math.max(0, Math.min(lineas.length, posicion + (e.key === 'ArrowUp' ? -1 : 1)));
        o.entrada.value = lineas[posicion] || '';
      }
    });
    // Un campo de una línea juntaría varios comandos pegados: aquí se ejecutan uno a uno.
    o.entrada.addEventListener('paste', function (e) {
      var pegado = e.clipboardData ? e.clipboardData.getData('text') : '';
      if (!/\n/.test(pegado.trim())) return;
      e.preventDefault();
      agregar(o.entrada.value + pegado);
      o.entrada.value = '';
    });
    o.boton.addEventListener('click', function () { enviar(); o.entrada.focus(); });
    o.salida.addEventListener('click', function () {
      if (!String(root.getSelection())) o.entrada.focus();
    });

    return {
      texto: texto,
      agregar: agregar,
      enviar: enviar,
      cargar: function (codigo) {
        lineas = String(codigo || '').split(/\r?\n/).filter(function (l) { return l.trim() && l.trim()[0] !== '#'; });
        posicion = lineas.length;
        oculto = 0;
        o.entrada.value = '';
        return repetir();
      }
    };
  }

  root.NexusTerminal = { crear: crear };
})(window);
