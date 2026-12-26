// Terminal de una línea para los entornos de comandos (Git, Linux y Seguridad): Enter ejecuta y las
// flechas recuperan lo escrito. El borrador del alumno es la lista de comandos, uno por línea: cada vez
// se repite entera sobre el estado inicial, así el resultado es siempre el mismo al volver a abrir el reto.
(function (root) {
  'use strict';

  // o: { entrada, salida, boton, max, vacio, correr(texto) → {ok, salida}, alCambiar(texto), alEnviar() }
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
      if (!v.trim()) return ultimo;
      if (o.alEnviar) o.alEnviar(); // lo que responda se lee en la terminal
      return agregar(v);
    }

    o.entrada.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        enviar();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        mover(e.key === 'ArrowUp' ? -1 : 1);
      }
    });
    function mover(cuanto) {
      posicion = Math.max(0, Math.min(lineas.length, posicion + cuanto));
      o.entrada.value = lineas[posicion] || '';
    }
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
      anterior: function () { mover(-1); },
      cargar: function (codigo) {
        lineas = String(codigo || '').split(/\r?\n/).filter(function (l) { return l.trim() && l.trim()[0] !== '#'; });
        posicion = lineas.length;
        oculto = 0;
        o.entrada.value = '';
        return repetir();
      }
    };
  }

  // Teléfono: pestañas que cambian lo que se ve en el taller (data-vista). Devuelve la función para elegir una.
  function vistas(taller, pestanas) {
    var botones = Array.prototype.slice.call(pestanas.querySelectorAll('button'));
    function elegir(nombre) {
      taller.setAttribute('data-vista', nombre);
      botones.forEach(function (b) {
        var activa = b.getAttribute('data-vista') === nombre;
        b.setAttribute('aria-selected', activa ? 'true' : 'false');
        b.tabIndex = activa ? 0 : -1;
      });
    }
    pestanas.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) elegir(b.getAttribute('data-vista'));
    });
    pestanas.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var i = botones.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : -1);
      var b = botones[(i + botones.length) % botones.length];
      elegir(b.getAttribute('data-vista'));
      b.focus();
    });
    return elegir;
  }

  // Teléfono: atajos que escriben un comando sin ejecutarlo. La barra «|» de data-escribe dice dónde queda el
  // cursor. El teclado del teléfono no tiene flechas: «↑» trae el comando anterior.
  function atajos(caja, entrada, terminal) {
    caja.addEventListener('mousedown', function (e) { e.preventDefault(); }); // el teclado no se cierra
    caja.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-anterior')) {
        terminal.anterior();
        entrada.focus();
        return;
      }
      var partes = b.getAttribute('data-escribe').split('|');
      entrada.value = partes.join('');
      entrada.focus();
      entrada.setSelectionRange(partes[0].length, partes[0].length);
    });
  }

  root.NexusTerminal = { crear: crear, vistas: vistas, atajos: atajos };
})(window);
