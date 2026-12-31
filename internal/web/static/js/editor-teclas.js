// Teclas de un editor de verdad, iguales en todos los editores del curso (docs/ENTORNOS.md):
// Tab sangra, Mayús + Tab quita sangría, Enter salta de línea conservando la sangría y F5 ejecuta.
// Escape y después Tab saca el foco del editor: sin eso, quien solo usa el teclado quedaría encerrado.
// En el teléfono, cuyo teclado no trae Tab ni F5, la barra de debajo del editor los pone primero.
(function (root) {
  'use strict';

  // o: { sangria() → texto, abre() → RegExp o null (la línea que termina así abre un bloque),
  //      cierra() → RegExp o null (else, elif…: vuelve a la altura de su bloque), baja() → RegExp o null
  //      (tras return, break…: la siguiente va un nivel menos), correr(), barra: elemento }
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
      var aviso = new Event('input', { bubbles: true });
      aviso.nexusTeclas = true; // lo escribió este archivo: no es un cambio de fuera
      texto.dispatchEvent(aviso);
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

    // Enter pone la sangría que toca, pero es solo una sugerencia. Quien copia el ejemplo de la guía
    // escribe él mismo los espacios de cada línea: en cuanto lo hace en una línea nueva, sus espacios
    // reemplazan a los del editor y, desde ahí, Enter ya no sangra solo. Sin esto quedaba el doble de
    // sangría o una línea de más dentro del bloque, y Python (o un compose.yml) fallaba aunque se copiara bien.
    var sugerida = null; // { inicio, largo }: la sangría que puso el último Enter, mientras siga intacta
    var copia = false; // el estudiante sangra a mano: Enter solo salta de línea

    function enSugerida() {
      if (!sugerida || texto.selectionStart !== texto.selectionEnd) return false;
      var fin = sugerida.inicio + sugerida.largo;
      return texto.selectionStart === fin && /^[ \t]*$/.test(texto.value.slice(sugerida.inicio, fin));
    }

    // Quita la sangría sugerida y deja el cursor al principio de la línea, más «despues» letras.
    function quitarSugerida(despues) {
      var inicio = sugerida.inicio;
      var largo = sugerida.largo;
      sugerida = null;
      copia = true;
      texto.setSelectionRange(inicio, inicio + largo);
      insertar('');
      texto.setSelectionRange(inicio + despues, inicio + despues);
    }

    function tab(quitar) {
      var varias = texto.value.slice(texto.selectionStart, texto.selectionEnd).indexOf('\n') >= 0;
      if (!quitar && !varias && enSugerida()) quitarSugerida(0);
      sugerida = null;
      if (quitar || varias) lineas(quitar); else insertar(sangria());
    }

    // Sangría de la línea más cercana hacia arriba con menos sangría que «propia» (la que abre el bloque).
    function sangriaDelBloque(v, desde, propia) {
      var previas = v.slice(0, Math.max(0, desde - 1)).split('\n').reverse();
      for (var i = 0; i < previas.length; i++) {
        var l = previas[i];
        if (!l.trim()) continue;
        var suya = l.match(/^[ \t]*/)[0];
        if (suya.length < propia.length) return suya;
      }
      return '';
    }

    // else, elif, except y finally vuelven a la altura de su if o su try al escribir los dos puntos.
    function alinearCierre() {
      var cierra = o.cierra && o.cierra();
      if (!cierra || texto.selectionStart !== texto.selectionEnd) return;
      var v = texto.value;
      var pos = texto.selectionStart;
      var desde = v.lastIndexOf('\n', pos - 1) + 1;
      var finLinea = v.indexOf('\n', pos);
      if (pos !== (finLinea < 0 ? v.length : finLinea)) return;
      var linea = v.slice(desde, pos);
      if (!cierra.test(linea)) return;
      var previa = v.slice(0, Math.max(0, desde - 1)).split('\n').reverse().filter(function (l) { return l.trim(); })[0];
      if (previa === undefined) return;
      var propia = linea.match(/^[ \t]*/)[0];
      var abre = o.abre && o.abre();
      // Solo si quedó a la altura de la línea de antes, que es lo que deja Enter dentro del bloque.
      if (!propia || propia !== previa.match(/^[ \t]*/)[0] || (abre && abre.test(previa))) return;
      var nueva = sangriaDelBloque(v, desde, propia);
      texto.setSelectionRange(desde, desde + propia.length);
      insertar(nueva);
      var fin = pos - propia.length + nueva.length;
      texto.setSelectionRange(fin, fin);
    }

    // Empezar de nuevo (editor vacío o todo el texto reemplazado de una vez) vuelve a la sangría automática.
    texto.addEventListener('beforeinput', function () {
      var v = texto.value;
      if (!v || (texto.selectionStart === 0 && texto.selectionEnd === v.length)) { copia = false; sugerida = null; }
    });

    texto.addEventListener('input', function (e) {
      // Un cambio que no llega del teclado (otro reto, «Reiniciar», un robot de pruebas) también.
      var deFuera = !e.inputType && !e.nexusTeclas;
      if (deFuera || !texto.value || (e.inputType === 'insertText' && e.data && e.data.length > 1 && texto.value === e.data)) { copia = false; sugerida = null; }
      var espacio = e.inputType === 'insertText' && /^[ \t]+$/.test(e.data || '');
      if (sugerida && espacio) {
        // El espacio ya se escribió después de la sangría sugerida: se queda el del estudiante.
        var fin = sugerida.inicio + sugerida.largo;
        if (texto.selectionStart === texto.selectionEnd && texto.selectionStart === fin + e.data.length &&
            /^[ \t]*$/.test(texto.value.slice(sugerida.inicio, fin)) && texto.value.slice(fin, texto.selectionStart) === e.data) {
          quitarSugerida(e.data.length);
          return;
        }
      }
      if (!espacio) sugerida = null;
      if (e.inputType === 'insertText' && e.data === ':') alinearCierre();
    });
    // Perder el foco no la olvida: quien cambia de aplicación tras Enter y vuelve sigue en la misma línea.
    texto.addEventListener('mousedown', function () { sugerida = null; });

    // Retroceso dentro de la sangría: quita un nivel entero, no un espacio (en el teléfono son cuatro toques menos).
    function retroceder() {
      if (texto.selectionStart !== texto.selectionEnd) return false;
      var pos = texto.selectionStart;
      var desde = texto.value.lastIndexOf('\n', pos - 1) + 1;
      var antes = texto.value.slice(desde, pos);
      var s = sangria();
      if (!antes || !/^ +$/.test(antes) || s.indexOf('\t') >= 0) return false;
      var quitar = antes.length % s.length || s.length;
      if (quitar <= 1) return false;
      sugerida = null;
      texto.setSelectionRange(pos - quitar, pos);
      insertar('');
      return true;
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
      } else if (texto.readOnly) { // en un archivo de solo lectura Tab sale del editor, como en cualquier texto
      } else if (e.key === 'Tab' && !sale) {
        e.preventDefault();
        tab(e.shiftKey);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        var antes = texto.value.slice(0, texto.selectionStart);
        var linea = antes.slice(antes.lastIndexOf('\n') + 1);
        var abre = o.abre && o.abre();
        var baja = o.baja && o.baja();
        e.preventDefault();
        var puesta = '';
        if (!copia) {
          puesta = linea.match(/^[ \t]*/)[0];
          if (abre && abre.test(linea)) puesta += sangria();
          else if (baja && baja.test(linea)) puesta = puesta.slice(0, Math.max(0, puesta.length - sangria().length));
        }
        sugerida = null;
        insertar('\n' + puesta);
        if (puesta) sugerida = { inicio: texto.selectionStart - puesta.length, largo: puesta.length };
      } else if (e.key === 'Backspace' && !e.shiftKey) {
        if (retroceder()) e.preventDefault();
      } else if (/^(Arrow|Home|End|Page|Delete)/.test(e.key)) {
        sugerida = null;
      }
    });
  }

  root.NexusTeclas = { poner: poner };
})(window);
