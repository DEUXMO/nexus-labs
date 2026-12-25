(function (root) {
  'use strict';

  // Un bucle que no termina bloquea la pestaña entera y nada de fuera puede pararlo. Por eso, antes de
  // ejecutar app.js, cada while, do…while, for y for…of pasa por una guardia que lo corta a tiempo:
  //   while (x)          → while (__nexusSigue() && (x))
  //   for (a; b; c)      → for (a; __nexusSigue() && (b); c)
  //   for (const x of y) → for (const x of __nexusLista(y))
  // Solo se añade texto dentro del paréntesis: las líneas y las llaves del alumno no se mueven.

  // Palabras tras las que «/» empieza una expresión regular y no una división.
  var ANTES_DE_REGEX = /^(return|typeof|case|in|of|do|else|void|delete|throw|new|instanceof|await|yield)$/;
  var PALABRA = /[\w$\u00aa-\uffff]/;

  // Separa el código en fichas { t: texto, i: posición }, sin espacios ni comentarios.
  // Las cadenas y las expresiones regulares son una sola ficha; de las plantillas se lee lo que va en ${ }.
  function fichas(js) {
    var out = [];
    var pila = []; // qué abrió cada llave o paréntesis: '(', 'cab' (paréntesis de if/while/for), '{' o '`'
    var cierre = ''; // qué se acaba de cerrar
    var i = 0;
    var n = js.length;

    function poner(t, en) { out.push({ t: t, i: en }); }

    function plantilla() { // i está justo después de «`» o de la «}» que cierra un ${ }
      while (i < n) {
        if (js[i] === '\\') { i += 2; continue; }
        if (js[i] === '`') { i++; return; }
        if (js[i] === '$' && js[i + 1] === '{') { pila.push('`'); poner('${', i); i += 2; return; }
        i++;
      }
    }

    function esRegex() {
      var a = out[out.length - 1];
      if (!a) return true;
      if (a.t === ')') return cierre === 'cab';
      if (a.t === ']' || a.t === '""' || a.t === '++' || a.t === '--') return false;
      if (a.t === '}') return cierre !== '`';
      if (!PALABRA.test(a.t[0])) return true;
      var previa = out[out.length - 2];
      return ANTES_DE_REGEX.test(a.t) && !(previa && /^\??\.$/.test(previa.t));
    }

    while (i < n) {
      var c = js[i];
      var en = i;
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && js[i + 1] === '/') { while (i < n && !/[\n\r\u2028\u2029]/.test(js[i])) i++; continue; }
      if (c === '/' && js[i + 1] === '*') { i = js.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue; }
      if (c === '"' || c === "'") {
        i++;
        while (i < n && js[i] !== c && js[i] !== '\n') i += js[i] === '\\' ? 2 : 1;
        i++;
        poner('""', en);
        continue;
      }
      if (c === '`') { i++; poner('""', en); plantilla(); continue; }
      if (c === '/' && esRegex()) {
        var clase = false;
        i++;
        while (i < n && js[i] !== '\n' && (clase || js[i] !== '/')) {
          if (js[i] === '\\') i++;
          else if (js[i] === '[') clase = true;
          else if (js[i] === ']') clase = false;
          i++;
        }
        i++;
        while (i < n && PALABRA.test(js[i])) i++;
        poner('""', en);
        continue;
      }
      if (PALABRA.test(c)) {
        while (i < n && PALABRA.test(js[i])) i++;
        poner(js.slice(en, i), en);
        continue;
      }
      if (c === '(') {
        var a = out[out.length - 1];
        var b = out[out.length - 2];
        pila.push(a && /^(if|while|for|with|await)$/.test(a.t) && !(b && /^\??\.$/.test(b.t)) && (a.t !== 'await' || (b && b.t === 'for')) ? 'cab' : '(');
      } else if (c === '{') {
        pila.push('{');
      } else if (c === ')' || c === '}') {
        cierre = pila.pop();
        if (c === '}' && cierre === '`') { i++; poner('}$', en); plantilla(); poner('""', i); continue; }
      }
      var dos = js.substr(i, 2);
      if (dos === '++' || dos === '--' || dos === '?.') { i += 2; poner(dos, en); continue; }
      i++;
      poner(c, en);
    }
    return out;
  }

  function proteger(js) {
    var f = fichas(String(js || ''));
    var cambios = [];
    function insertar(en, texto) { cambios.push({ en: en, texto: texto, orden: cambios.length }); }

    f.forEach(function (x, k) {
      if (x.t !== 'while' && x.t !== 'for') return;
      var previa = f[k - 1];
      if ((previa && /^\??\.$/.test(previa.t)) || !f[k + 1] || f[k + 1].t !== '(') return;
      var hondo = 0;
      var puntos = [];
      var de = null;
      var fin = null;
      for (var j = k + 1; j < f.length && !fin; j++) {
        var t = f[j].t;
        if (/^(\(|\[|\{|\$\{)$/.test(t)) hondo++;
        else if (/^(\)|\]|\}|\}\$)$/.test(t)) { if (--hondo === 0) fin = f[j]; }
        else if (hondo === 1 && t === ';') puntos.push(f[j]);
        else if (hondo === 1 && t === 'of' && !de && !/^(\(|const|let|var|\??\.)$/.test(f[j - 1].t)) de = f[j];
      }
      if (!fin) return; // paréntesis sin cerrar: el navegador ya dará el error de sintaxis
      if (x.t === 'while') {
        insertar(f[k + 1].i + 1, '__nexusSigue() && (');
        insertar(fin.i, ')');
      } else if (puntos.length === 2) {
        var vacia = f.every(function (y) { return y.i <= puntos[0].i || y.i >= puntos[1].i; });
        insertar(puntos[0].i + 1, vacia ? ' __nexusSigue() ' : ' __nexusSigue() && (');
        if (!vacia) insertar(puntos[1].i, ')');
      } else if (de) {
        insertar(de.i + 2, ' __nexusLista(');
        insertar(fin.i, ')');
      }
    });

    cambios.sort(function (a, b) { return a.en - b.en || a.orden - b.orden; });
    var out = '';
    var desde = 0;
    cambios.forEach(function (x) { out += js.slice(desde, x.en) + x.texto; desde = x.en; });
    return out + String(js || '').slice(desde);
  }

  // No corre aquí: se copia como texto en la página del alumno, antes de su código.
  function guardia() {
    var LIMITE = 700; // milisegundos seguidos que puede ocupar la página
    var inicio = 0;
    window.__nexusBucle = false;
    window.__nexusSigue = function () {
      var ahora = performance.now();
      if (!inicio) {
        inicio = ahora;
        // Al soltar la página empieza otra cuenta: un bucle que espera con un temporizador es válido.
        setTimeout(function () { inicio = 0; }, 0);
      }
      if (ahora - inicio > LIMITE) {
        // Lo que dibujó un bucle sin fin puede ser enorme: se quita antes de que el navegador lo pinte.
        if (!window.__nexusBucle && document.body) document.body.textContent = '';
        window.__nexusBucle = true;
        throw new Error('un bucle no termina nunca y lo detuve. Revisa que la condición del while o del for llegue a ser falsa.');
      }
      return true;
    };
    window.__nexusLista = function (lista) {
      if (lista === null || lista === undefined || typeof lista[Symbol.iterator] !== 'function') {
        throw new TypeError('lo que recorres con for...of no es una lista.');
      }
      return (function* () { for (var x of lista) { window.__nexusSigue(); yield x; } })();
    };
  }

  root.WebBucles = { proteger: proteger, guardia: '(' + guardia + ')();' };
})(typeof globalThis !== 'undefined' ? globalThis : window);
