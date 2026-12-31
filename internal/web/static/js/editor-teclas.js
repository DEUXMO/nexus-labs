// Teclas de un editor de verdad, iguales en todos los editores del curso (docs/ENTORNOS.md):
// Tab sangra, Mayús + Tab quita sangría, Enter salta de línea conservando la sangría y F5 ejecuta.
// Escape y después Tab saca el foco del editor: sin eso, quien solo usa el teclado quedaría encerrado.
// En el teléfono, cuyo teclado no trae Tab ni F5, la barra de debajo del editor los pone primero.
(function (root) {
  'use strict';

  // o: { sangria() → texto, abre() → RegExp o null (la línea que termina así abre un bloque), correr(), barra: elemento }
  function poner(texto, o) {
    var sangria = o.sangria || function () { return '  '; };
    var salir = false;

    var ayuda = document.createElement('p');
    ayuda.className = 'solo-lectores';
    ayuda.id = texto.id + '-teclas';
    ayuda.textContent = 'Tab añade sangría y Mayús + Tab la quita.' + (o.correr ? ' F5 ejecuta.' : '') + ' Para salir del editor con el teclado, pulsa Escape y después Tab.';
    ayuda.style.top = '0'; // sin esto queda bajo el código y alarga el editor
    texto.after(ayuda);
    texto.setAttribute('aria-describedby', ayuda.id);

    function insertar(trozo) {
      // execCommand conserva el «deshacer» del navegador; si no existe, se inserta a mano.
      if (trozo ? document.execCommand('insertText', false, trozo) : document.execCommand('delete')) return;
      texto.setRangeText(trozo, texto.selectionStart, texto.selectionEnd, 'end');
      texto.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Cambia la sangría de todas las líneas elegidas y las deja elegidas.
    function lineas(quitar) {
      var v = texto.value;
      var ini = texto.selectionStart;
      var fin = texto.selectionEnd;
      var desde = v.lastIndexOf('\n', ini - 1) + 1;
      // Si la selección acaba al principio de una línea, esa línea no cuenta.
      var tope = fin > ini && v[fin - 1] === '\n' ? fin - 1 : fin;
      var hasta = v.indexOf('\n', tope);
      if (hasta < 0) hasta = v.length;
      var s = sangria();
      var antes = v.slice(desde, hasta).split('\n');
      var despues = antes.map(function (l) {
        if (!quitar) return l ? s + l : l;
        return l[0] === '\t' ? l.slice(1) : l.slice(Math.min(s.length, l.length - l.replace(/^ +/, '').length));
      });
      var nuevo = despues.join('\n');
      if (nuevo === antes.join('\n')) return;
      texto.setSelectionRange(desde, hasta);
      insertar(nuevo);
      if (ini === fin) {
        var pos = Math.max(desde, ini + despues[0].length - antes[0].length);
        texto.setSelectionRange(pos, pos);
      } else {
        texto.setSelectionRange(desde, desde + nuevo.length);
      }
    }

    function tab(quitar) {
      var varias = texto.value.slice(texto.selectionStart, texto.selectionEnd).indexOf('\n') >= 0;
      if (quitar || varias) lineas(quitar); else insertar(sangria());
    }

    if (o.barra) {
      o.barra.addEventListener('mousedown', function (e) { e.preventDefault(); }); // el teclado no se cierra
      var tecla = function (nombre, explica, hacer) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = nombre;
        b.setAttribute('aria-label', nombre + ': ' + explica);
        b.addEventListener('click', function () { texto.focus(); hacer(); });
        return b;
      };
      o.barra.prepend(tecla('Tab', 'añadir sangría', function () { tab(false); }), tecla('F5', 'ejecutar', o.correr));
    }

    texto.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { salir = true; return; }
      if (e.key === 'Shift') return; // Escape y después Mayús + Tab también sale, hacia atrás
      var sale = salir;
      salir = false;
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (e.key === 'F5' && !e.shiftKey) {
        e.preventDefault(); // en el navegador recargaría la página
        if (o.correr && !e.repeat) o.correr();
      } else if (e.key === 'Tab' && !sale) {
        e.preventDefault();
        tab(e.shiftKey);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        var antes = texto.value.slice(0, texto.selectionStart);
        var linea = antes.slice(antes.lastIndexOf('\n') + 1);
        var abre = o.abre && o.abre();
        e.preventDefault();
        insertar('\n' + linea.match(/^[ \t]*/)[0] + (abre && abre.test(linea) ? sangria() : ''));
      }
    });
  }

  root.NexusTeclas = { poner: poner };
})(window);
