// «Ordenar sangría»: pone la sangría que le toca a cada línea, sin tocar nada más del código.
// Solo en los lenguajes donde se puede hacer sin adivinar: Python (respeta los bloques que ya hay) y los de
// llaves (JavaScript, TypeScript y C). Lo que va dentro de un texto de varias líneas no se toca nunca.
(function (root) {
  'use strict';

  // Lee una línea a partir del estado con el que empieza: { texto: cierre pendiente o '', pila: [líneas que abrieron], sigue }.
  // Devuelve el código de la línea sin textos ni comentarios.
  function leerLinea(l, n, est, lang) {
    var py = lang === 'py';
    var limpio = '';
    var i = 0;
    est.sigue = false;
    while (i < l.length) {
      if (est.texto) {
        if (l[i] === '\\' && est.texto !== '*/') { i += 2; continue; }
        if (l.startsWith(est.texto, i)) { i += est.texto.length; est.texto = ''; limpio += '"'; continue; }
        i += 1;
        continue;
      }
      var c = l[i];
      if (py ? c === '#' : l.startsWith('//', i)) break;
      if (!py && l.startsWith('/*', i)) { est.texto = '*/'; i += 2; continue; }
      if (py && (l.startsWith('"""', i) || l.startsWith("'''", i))) { est.texto = l.slice(i, i + 3); i += 3; continue; }
      if (c === '`' && (lang === 'js' || lang === 'ts')) { est.texto = '`'; i += 1; continue; }
      if (c === '"' || c === "'") {
        i += 1;
        while (i < l.length && l[i] !== c) i += l[i] === '\\' ? 2 : 1;
        i += 1;
        limpio += '"';
        continue;
      }
      if (c === '/' && (lang === 'js' || lang === 'ts') && /(^|[(,=:[!&|?{};+*%~^<>-]|\breturn)\s*$/.test(limpio)) {
        for (var clase = false, i2 = i + 1; i2 < l.length && (clase || l[i2] !== '/'); i2 += 1) {
          if (l[i2] === '\\') i2 += 1; else if (l[i2] === '[') clase = true; else if (l[i2] === ']') clase = false;
        }
        i = i2 + 1;
        limpio += '"';
        continue;
      }
      if ('([{'.indexOf(c) >= 0) est.pila.push({ linea: n, caso: false });
      else if (')]}'.indexOf(c) >= 0) est.pila.pop();
      else if (c === '\\' && i === l.trimEnd().length - 1) est.sigue = true;
      limpio += c;
      i += 1;
    }
    return limpio.trim();
  }

  function ancho(l) {
    for (var i = 0, a = 0; l[i] === ' ' || l[i] === '\t'; i += 1) a += l[i] === '\t' ? 4 - a % 4 : 1;
    return a;
  }

  function python(lineas) {
    var est = { texto: '', pila: [], sigue: false };
    var niveles = [0];
    var corrimiento = 0;
    var sueltas = []; // comentarios que esperan a la línea que viene
    var salida = [];
    for (var n = 0; n < lineas.length; n += 1) {
      var l = lineas[n];
      var dentroDeTexto = !!est.texto;
      var continua = est.pila.length > 0 || est.sigue;
      var limpio = leerLinea(l, n, est, 'py');
      if (dentroDeTexto) { salida.push(l); continue; }
      var a = ancho(l);
      var resto = est.texto ? l.trimStart() : l.trim();
      if (!resto) { salida.push(''); continue; }
      if (continua) { salida.push(' '.repeat(Math.max(0, a + corrimiento)) + resto); continue; }
      if (!limpio && !est.texto) { sueltas.push({ n: n, a: a, resto: resto }); salida.push(l); continue; }
      if (a > niveles[niveles.length - 1]) niveles.push(a);
      while (a < niveles[niveles.length - 1]) niveles.pop();
      if (a !== niveles[niveles.length - 1]) return { linea: n + 1 }; // no se sabe a qué bloque pertenece
      sueltas.forEach(ponerSuelta);
      sueltas = [];
      var nueva = (niveles.length - 1) * 4;
      corrimiento = nueva - a;
      salida.push(' '.repeat(nueva) + resto);
    }
    sueltas.forEach(ponerSuelta);
    return salida;

    function ponerSuelta(s) {
      for (var k = niveles.length - 1; k > 0 && niveles[k] > s.a;) k -= 1;
      salida[s.n] = ' '.repeat(k * 4) + s.resto;
    }
  }

  function llaves(lineas, lang, sangria) {
    var est = { texto: '', pila: [], sigue: false };
    var anterior = '';
    return lineas.map(function (l, n) {
      if (est.texto) { anterior = leerLinea(l, n, est, lang) || anterior; return l; }
      var antes = est.pila.slice();
      var resto = l.trimStart();
      var limpio = leerLinea(l, n, est, lang);
      if (!est.texto) resto = resto.trimEnd();
      if (!resto) return '';
      if (lang === 'c' && resto[0] === '#') return resto;
      var cierra = (limpio.match(/^[)\]}]+/) || [''])[0].length;
      var abiertos = antes.slice(0, Math.max(0, antes.length - cierra));
      var caso = /^(case\b.*|default\s*):/.test(limpio);
      var dueno = abiertos[abiertos.length - 1];
      var nivel = 0;
      abiertos.forEach(function (b, k) {
        if (k === 0 || b.linea !== abiertos[k - 1].linea) nivel += 1; // dos llaves abiertas en la misma línea sangran una vez
        if (b.caso && !(caso && b === dueno)) nivel += 1;
      });
      if (caso && dueno) dueno.caso = true;
      if (limpio) {
        var suelta = /^(else|do)$|^(\}\s*)?(else\s+)?(if|for|while)\b.*\)$|^\}\s*else$/.test(anterior) && limpio[0] !== '{';
        var parte = /(^|[^+])\+$|(^|[^-])-$|[=*%&|?<]$|=>$/.test(anterior) || /^(\.[A-Za-z_]|\?|&&|\|\||[+*%](?![+]))/.test(limpio);
        if ((suelta || parte) && !cierra) nivel += 1;
        anterior = limpio;
      }
      return sangria.repeat(nivel) + resto;
    });
  }

  // Devuelve { codigo, cambios } o { linea } si una línea de Python no casa con ningún bloque.
  function ordenar(codigo, lang, sangria) {
    var lineas = codigo.split('\n');
    var r = lang === 'py' ? python(lineas) : llaves(lineas, lang, sangria || '  ');
    if (!Array.isArray(r)) return r;
    return { codigo: r.join('\n'), cambios: r.filter(function (l, i) { return l !== lineas[i]; }).length };
  }

  root.NexusOrdenar = { ordenar: ordenar, lenguajes: ['py', 'js', 'ts', 'c'] };
})(typeof window === 'undefined' ? globalThis : window);
