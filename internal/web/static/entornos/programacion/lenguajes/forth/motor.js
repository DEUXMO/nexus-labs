// Motor de Forth: una pila de números y palabras que la usan. Entiende lo que se enseña en los niveles FOR:
// cuentas, mover la pila, mostrar, crear palabras nuevas y decidir con if. Todavía no hay ciclos, así que un programa
// siempre termina; aun así tiene tope de pasos y de texto. Los números son de 64 bits, como en gforth. Sin red ni eval.
// Se compara con gforth en tests/entornos/programacion/forth/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;
  var MAX_PASOS = 2000000;
  var MAX_PILA = 1000;

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  function fallar(linea, mensaje) { throw new Aviso(linea, mensaje); }
  var CERO = BigInt(0), UNO = BigInt(1), DOS = BigInt(2);
  function cabe(n) { return BigInt.asIntN(64, n); }
  function si(b) { return b ? BigInt(-1) : CERO; }
  function piso(a, b) { var q = a / b; return a % b !== CERO && (a < CERO) !== (b < CERO) ? q - UNO : q; }

  // Cada palabra: cuántos números necesita y qué deja (p es la pila, ya con ellos dentro).
  function dos(f) { return [2, function (p) { var b = p.pop(), a = p.pop(); p.push(cabe(f(a, b))); }]; }
  function uno(f) { return [1, function (p) { p.push(cabe(f(p.pop()))); }]; }
  function entre(f) { return [2, function (p, l) { if (p[p.length - 1] === CERO) fallar(l, 'La cuenta divide entre cero, y eso no se puede.'); f(p); }]; }
  var PALABRAS = {
    '+': dos(function (a, b) { return a + b; }), '-': dos(function (a, b) { return a - b; }), '*': dos(function (a, b) { return a * b; }),
    '/': entre(function (p) { var b = p.pop(), a = p.pop(); p.push(cabe(piso(a, b))); }),
    'mod': entre(function (p) { var b = p.pop(), a = p.pop(); p.push(a - b * piso(a, b)); }),
    '/mod': entre(function (p) { var b = p.pop(), a = p.pop(), q = piso(a, b); p.push(a - b * q, cabe(q)); }),
    'min': dos(function (a, b) { return a < b ? a : b; }), 'max': dos(function (a, b) { return a > b ? a : b; }),
    'negate': uno(function (a) { return -a; }), 'abs': uno(function (a) { return a < CERO ? -a : a; }),
    '1+': uno(function (a) { return a + UNO; }), '1-': uno(function (a) { return a - UNO; }), '2*': uno(function (a) { return a * DOS; }), '2/': uno(function (a) { return a >> UNO; }),
    'dup': [1, function (p) { p.push(p[p.length - 1]); }], 'drop': [1, function (p) { p.pop(); }],
    'swap': [2, function (p) { var b = p.pop(), a = p.pop(); p.push(b, a); }], 'over': [2, function (p) { p.push(p[p.length - 2]); }],
    'rot': [3, function (p) { var c = p.pop(), b = p.pop(), a = p.pop(); p.push(b, c, a); }], '-rot': [3, function (p) { var c = p.pop(), b = p.pop(), a = p.pop(); p.push(c, a, b); }],
    'nip': [2, function (p) { var b = p.pop(); p.pop(); p.push(b); }], 'tuck': [2, function (p) { var b = p.pop(), a = p.pop(); p.push(b, a, b); }],
    '2dup': [2, function (p) { p.push(p[p.length - 2], p[p.length - 1]); }], '2drop': [2, function (p) { p.pop(); p.pop(); }], '?dup': [1, function (p) { if (p[p.length - 1] !== CERO) p.push(p[p.length - 1]); }],
    '=': dos(function (a, b) { return si(a === b); }), '<>': dos(function (a, b) { return si(a !== b); }), '<': dos(function (a, b) { return si(a < b); }), '>': dos(function (a, b) { return si(a > b); }),
    '<=': dos(function (a, b) { return si(a <= b); }), '>=': dos(function (a, b) { return si(a >= b); }),
    '0=': uno(function (a) { return si(a === CERO); }), '0<>': uno(function (a) { return si(a !== CERO); }), '0<': uno(function (a) { return si(a < CERO); }), '0>': uno(function (a) { return si(a > CERO); }),
    'and': dos(function (a, b) { return a & b; }), 'or': dos(function (a, b) { return a | b; }), 'xor': dos(function (a, b) { return a ^ b; }), 'invert': uno(function (a) { return ~a; }),
    'true': [0, function (p) { p.push(si(true)); }], 'false': [0, function (p) { p.push(CERO); }],
    '.': [1, function (p, l, decir) { decir(p.pop() + ' ', l); }], 'cr': [0, function (p, l, decir) { decir('\n', l); }], 'space': [0, function (p, l, decir) { decir(' ', l); }],
    'spaces': [1, function (p, l, decir) { var n = p.pop(); if (n > BigInt(200)) fallar(l, 'Son demasiados espacios.'); decir(' '.repeat(Math.max(0, Number(n))), l); }],
    'emit': [1, function (p, l, decir) { var n = p.pop(); if (n < BigInt(32) || n > BigInt(126)) fallar(l, '`emit` muestra la letra de ese número, y aquí solo valen del 32 al 126.'); decir(String.fromCharCode(Number(n)), l); }],
    '.s': [0, function (p, l, decir) { decir('<' + p.length + '> ' + p.slice(-8).map(function (n) { return n + ' '; }).join(''), l); }], 'depth': [0, function (p) { p.push(BigInt(p.length)); }]
  };
  var ESPECIALES = { ':': 1, ';': 1, 'if': 1, 'else': 1, 'then': 1, '."': 1, '(': 1, '\\': 1 };
  var DESPUES = ('do loop +loop ?do i j leave begin until while repeat again recurse exit variable constant value to @ ! +! ? create does> allot cells , c@ c! here case of endof endcase ' +
    's" type key accept count .r u. >r r> r@ immediate postpone [ ] literal include bye words see forget f. fvariable 2swap 2over pick roll within lshift rshift char [char] bl hex decimal').split(' ');
  var DE_OTRO = {
    print: 'En Forth, para mostrar un número se usa un punto: `.`. Para un texto, `." Hola"`.', printf: 'En Forth, para mostrar un número se usa un punto: `.`.', echo: 'En Forth, para mostrar un número se usa un punto: `.`.',
    '==': 'En Forth, para comparar se usa un solo igual: `=`.', '!=': 'En Forth, «distinto» se escribe `<>`.', '=>': 'En Forth se escribe `>=`: primero el mayor.', '=<': 'En Forth se escribe `<=`: primero el menor.',
    '%': 'En Forth, el resto de una división se saca con `mod`.', 'x': 'En Forth, para multiplicar se usa `*`.', '//': 'En Forth las notas empiezan por `\\` y un espacio.', '#': 'En Forth las notas empiezan por `\\` y un espacio.', '--': 'En Forth las notas empiezan por `\\` y un espacio.',
    'not': 'En Forth, «no» se escribe `0=`.', 'end': 'En Forth, un `if` se cierra con `then`.', 'endif': 'En Forth, un `if` se cierra con `then`.', 'fi': 'En Forth, un `if` se cierra con `then`.', 'elseif': 'En Forth no hay `elseif`: dentro del `else` se pone otro `if`.',
    '{': 'En Forth no se usan llaves: una palabra empieza por `:` y termina en `;`.', '}': 'En Forth no se usan llaves: una palabra empieza por `:` y termina en `;`.', ')': 'Sobra este paréntesis. Una nota se escribe `( así )`, con un espacio a cada lado.'
  };

  function esNumero(t) { return /^-?\d+$/.test(t); }
  function parecido(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1 || a.length < 3) return false;
    var i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    var x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return (x.length <= 1 && y.length <= 1) || (x.length === 2 && x[0] === y[1] && x[1] === y[0]);
  }
  function numeros(n) { return n === 1 ? 'un número' : n === 2 ? 'dos números' : n === 3 ? 'tres números' : n + ' números'; }

  // extra: { llama: 'palabra', pila: [..] }, para que el comprobador use las palabras del alumno.
  function correr(codigo, extra) {
    var r = { texto: '', pila: [], porLinea: [], error: null, usadas: Object.create(null), deja: null };
    var pila = [], salida = [], largo = 0, pasos = 0, propias = Object.create(null);
    function decir(s, l) { largo += s.length; if (largo > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto.'); salida.push(s); }

    function desconocida(t, l) {
      if (tiene(DE_OTRO, t.toLowerCase())) fallar(l, DE_OTRO[t.toLowerCase()]);
      if (DESPUES.indexOf(t.toLowerCase()) >= 0) fallar(l, '`' + t + '` existe en Forth, pero este editor todavía no la usa. En este nivel no te hace falta.');
      if (/^\."./.test(t)) fallar(l, 'Después de `."` va un espacio: `." Hola"`.');
      if (/^["'“”‘’«]/.test(t)) fallar(l, 'Para mostrar un texto se escribe `."`, un espacio, el texto y una comilla: `." Hola"`.');
      if (/^:./.test(t)) fallar(l, 'Después de los dos puntos va un espacio: `: ' + t.slice(1) + '`.');
      if (/^\(./.test(t)) fallar(l, 'Después del paréntesis va un espacio: `( ' + t.slice(1) + '`.');
      if (/^\\./.test(t)) fallar(l, 'Después de la barra va un espacio: `\\ ' + t.slice(1) + '`.');
      if (/.;$/.test(t)) fallar(l, 'Antes del punto y coma va un espacio: `' + t.slice(0, -1) + ' ;`.');
      if (/^-?\d+[.,]\d+$/.test(t)) fallar(l, 'En este nivel los números son enteros, sin decimales.');
      if (/^-?\d+\.$/.test(t)) fallar(l, 'Entre el número y el punto va un espacio: `' + t.slice(0, -1) + ' .`.');
      if (/^\S*\d\S*[-+*/.]\S*$|^\S*[-+*/]\S*\d\S*$/.test(t) && /^[\w\-+*/.]+$/.test(t)) fallar(l, 'En Forth todo va separado por espacios, y primero van los números: `5 3 +`.');
      var cerca = Object.keys(propias).concat(Object.keys(PALABRAS)).filter(function (n) { return parecido(n, t.toLowerCase()); })[0];
      fallar(l, 'Forth no conoce la palabra `' + t + '`.' + (cerca ? ' ¿Querías escribir `' + cerca + '`?' : ' Revisa que esté bien escrita, o créala antes de usarla.'));
    }

    // De texto a pasos. Cada paso: {k:'n', v} número, {k:'p', n} palabra, {k:'t', v} texto, {k:'si', a, b}.
    function hacer(lista, donde) {
      for (var i = 0; i < lista.length; i++) {
        var q = lista[i], l = donde || q.l;
        if (++pasos > MAX_PASOS) fallar(l, 'El programa da demasiados pasos y se detuvo.');
        if (q.k === 'n') pila.push(q.v);
        else if (q.k === 't') decir(q.v, l);
        else if (q.k === 'si') {
          if (!pila.length) falta('if', 1, l);
          hacer(pila.pop() !== CERO ? q.a : q.b, donde);
        } else if (q.k === 'mia') hacer(q.d.pasos, null);
        else {
          var p = PALABRAS[q.n];
          if (pila.length < p[0]) falta(q.n, p[0], l);
          p[1](pila, l, decir);
        }
        if (pila.length > MAX_PILA) fallar(l, 'La pila está llena: hay demasiados números sin usar.');
      }
    }
    function falta(n, cuantos, l) {
      fallar(l, '`' + n + '` necesita ' + numeros(cuantos) + ' en la pila, y ' + (pila.length ? 'solo hay ' + (pila.length === 1 ? 'uno' : pila.length) : 'está vacía') + '.' +
        (n === '.' ? ' Al mostrar un número, el punto lo saca de la pila.' : /^[-+*/]$/.test(n) ? ' Primero van los números y después la cuenta: `5 3 ' + n + '`.' : ''));
    }

    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      var lineas = codigo.split('\n'), def = null, bloques = null;
      for (var l = 1; l <= lineas.length; l++) {
        var s = lineas[l - 1], i = 0;
        for (;;) {
          while (/\s/.test(s[i] || '')) i++;
          if (i >= s.length) break;
          var j = i;
          while (j < s.length && !/\s/.test(s[j])) j++;
          var t = s.slice(i, j), m = t.toLowerCase(), paso = null, fin;
          i = j;
          r.usadas[m] = true;
          if (m === '\\') break;
          if (m === '(') {
            fin = s.indexOf(')', i);
            if (fin < 0) fallar(l, 'A esta nota le falta el paréntesis `)` que la cierra, en la misma línea.');
            i = fin + 1;
            continue;
          }
          if (m === '."') {
            fin = s.indexOf('"', i + 1);
            if (fin < 0) fallar(l, 'A este texto le falta la comilla `"` del final.');
            paso = { k: 't', v: s.slice(i + 1, fin), l: l };
            i = fin + 1;
          } else if (m === ':') {
            if (def) fallar(l, 'La palabra `' + def.n + '`, de la línea ' + def.l + ', no está cerrada: le falta un espacio y un punto y coma `;` al final.');
            var mm = /^\s+(\S+)/.exec(s.slice(i));
            if (!mm) fallar(l, 'Después de `:` va el nombre de la palabra nueva.');
            if (esNumero(mm[1])) fallar(l, 'Un número no puede ser el nombre de una palabra. Después de `:` va el nombre: `: doble 2 * ;`.');
            def = { n: mm[1].toLowerCase(), l: l, pasos: [] };
            if (tiene(ESPECIALES, def.n)) fallar(l, 'Después de `:` va el nombre de la palabra nueva, y `' + mm[1] + '` no puede serlo.');
            bloques = [{ lista: def.pasos }];
            i += mm[0].length;
            continue;
          } else if (m === ';') {
            if (!def) fallar(l, 'Este punto y coma no cierra ninguna palabra. En Forth, `;` solo se usa al final de una definición que empieza por `:`.');
            if (bloques.length > 1) fallar(bloques[bloques.length - 1].l, 'A este `if` le falta su `then`, que es lo que lo cierra.');
            propias[def.n] = def;
            def = null;
            continue;
          } else if (m === 'if' || m === 'else' || m === 'then') {
            if (!def) fallar(l, '`' + m + '` solo se puede usar dentro de una palabra, entre `:` y `;`.');
            var b = bloques[bloques.length - 1];
            if (m === 'if') { paso = { k: 'si', a: [], b: [], l: l }; b.lista.push(paso); bloques.push({ q: paso, lista: paso.a, l: l }); continue; }
            if (!b.q) fallar(l, 'Este `' + m + '` no tiene un `if` antes.');
            if (m === 'then') bloques.pop();
            else { if (b.sino) fallar(l, 'Este `if` ya tiene un `else`.'); b.sino = true; b.lista = b.q.b; }
            continue;
          } else if (propias[m]) paso = { k: 'mia', d: propias[m], l: l };
          else if (tiene(PALABRAS, m)) paso = { k: 'p', n: m, l: l };
          else if (esNumero(m)) {
            var v = BigInt(m);
            if (cabe(v) !== v) fallar(l, 'El número `' + t + '` es demasiado grande.');
            paso = { k: 'n', v: v, l: l };
          } else if (def && def.n === m) fallar(def.l, l > def.l ? 'La palabra `' + def.n + '` no está cerrada: le falta un espacio y un punto y coma `;` al final.' : 'La palabra `' + t + '` se usa a sí misma antes de estar terminada.');
          else desconocida(t, l);
          if (def) bloques[bloques.length - 1].lista.push(paso);
          else hacer([paso]);
        }
        r.porLinea[l - 1] = def || !s.replace(/\\\s.*|\(\s[^)]*\)/g, '').trim() || /(^|\s);\s*$/.test(s) ? null : pila.map(String);
      }
      if (def) fallar(def.l, 'La palabra `' + def.n + '` no está cerrada: le falta un espacio y un punto y coma `;` al final.');
      if (extra) {
        if (!propias[extra.llama]) r.falta = extra.llama;
        else {
          pila = extra.pila.map(BigInt);
          salida = [];
          hacer([{ k: 'mia', d: propias[extra.llama], l: propias[extra.llama].l }]);
          r.deja = pila.map(Number);
        }
      }
    } catch (e) {
      if (e instanceof RangeError) e = new Aviso(l, 'El programa da demasiados pasos y se detuvo.');
      if (!(e instanceof Aviso)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje };
    }
    r.pila = pila.map(String);
    r.texto = salida.join('');
    return r;
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusForth = api;
})(typeof self !== 'undefined' ? self : this);
