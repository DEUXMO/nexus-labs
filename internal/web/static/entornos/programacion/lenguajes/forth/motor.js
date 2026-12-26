// Motor de Forth: una pila de números y palabras que la usan. Entiende lo que se enseña en los niveles FOR:
// cuentas, mover la pila, mostrar, crear palabras, decidir, repetir, guardar en memoria, textos y palabras que crean
// palabras. Tiene tope de pasos, de texto y de memoria. Los números son de 64 bits, como en gforth. Sin red ni eval.
// Se compara con gforth en tests/entornos/programacion/forth/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;
  var MAX_PASOS = 2000000;
  var MAX_PILA = 1000;
  var MAX_MEMORIA = 65536;
  var BASE = 100000; // la primera dirección: así una dirección no se confunde con un número pequeño
  var FICHAS = 900000000; // lo que deja «'»: una ficha para «execute»

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje, falta) { this.linea = linea; this.mensaje = mensaje; this.falta = falta || null; }
  function fallar(linea, mensaje, falta) { throw new Aviso(linea, mensaje, falta); }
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
    'emit': [1, function (p, l, decir) { var n = p.pop(); if ((n < BigInt(32) || n > BigInt(126)) && n !== BigInt(10)) fallar(l, '`emit` muestra la letra de ese número, y aquí solo valen del 32 al 126.'); decir(String.fromCharCode(Number(n)), l); }],
    '.r': [2, function (p, l, decir) { var n = Number(p.pop()); if (n > 200) fallar(l, 'Son demasiados espacios.'); decir(String(p.pop()).padStart(n), l); }],
    '*/': [3, function (p, l) { var c = p.pop(), b = p.pop(), a = p.pop(); if (c === CERO) fallar(l, 'La cuenta divide entre cero, y eso no se puede.'); p.push(cabe(piso(a * b, c))); }],
    'lshift': dos(function (a, b) { return b < CERO || b > BigInt(63) ? CERO : a << b; }), 'rshift': dos(function (a, b) { return b < CERO || b > BigInt(63) ? CERO : BigInt.asUintN(64, a) >> b; }),
    'within': [3, function (p) { var c = p.pop(), b = p.pop(), a = p.pop(); p.push(si(BigInt.asUintN(64, a - b) < BigInt.asUintN(64, c - b))); }],
    '2swap': [4, function (p) { var d = p.pop(), c = p.pop(), b = p.pop(), a = p.pop(); p.push(c, d, a, b); }], '2over': [4, function (p) { p.push(p[p.length - 4], p[p.length - 3]); }],
    'pick': [1, function (p, l) { var n = Number(p.pop()); if (n < 0 || n >= p.length) fallar(l, '`pick` copia el número que está en esa posición de la pila, y no hay tantos.'); p.push(p[p.length - 1 - n]); }],
    'bl': [0, function (p) { p.push(BigInt(32)); }], 'cells': uno(function (a) { return a * BigInt(8); }), 'cell+': uno(function (a) { return a + BigInt(8); }), 'cell': [0, function (p) { p.push(BigInt(8)); }],
    'chars': uno(function (a) { return a; }), 'char+': uno(function (a) { return a + UNO; }),
    '.s': [0, function (p, l, decir) { decir('<' + p.length + '> ' + p.slice(-8).map(function (n) { return n + ' '; }).join(''), l); }], 'depth': [0, function (p) { p.push(BigInt(p.length)); }]
  };
  // Las que tocan la memoria. m es la memoria del programa.
  var MEMORIA = {
    '@': [1, function (p, l, d, m) { p.push(m.leer(p.pop(), 8, l, '@')); }], 'c@': [1, function (p, l, d, m) { p.push(m.leer(p.pop(), 1, l, 'c@')); }],
    '!': [2, function (p, l, d, m) { var a = p.pop(); m.poner(a, p.pop(), 8, l, '!'); }], 'c!': [2, function (p, l, d, m) { var a = p.pop(); m.poner(a, p.pop(), 1, l, 'c!'); }],
    '+!': [2, function (p, l, d, m) { var a = p.pop(), n = p.pop(); m.poner(a, cabe(m.leer(a, 8, l, '+!', n) + n), 8, l, '+!'); }],
    '?': [1, function (p, l, d, m) { d(m.leer(p.pop(), 8, l, '?') + ' ', l); }],
    ',': [1, function (p, l, d, m) { m.anadir(p.pop(), 8, l); }], 'c,': [1, function (p, l, d, m) { m.anadir(p.pop(), 1, l); }],
    'allot': [1, function (p, l, d, m) { m.reservar(Number(p.pop()), l); }], 'here': [0, function (p, l, d, m) { p.push(BigInt(m.aqui())); }],
    'type': [2, function (p, l, d, m) { var n = Number(p.pop()); d(m.texto(p.pop(), n, l, 'type'), l); }],
    'fill': [3, function (p, l, d, m) { var c = p.pop(), n = Number(p.pop()); m.llenar(p.pop(), n, c, l, 'fill'); }], 'erase': [2, function (p, l, d, m) { var n = Number(p.pop()); m.llenar(p.pop(), n, CERO, l, 'erase'); }]
  };
  // Las que se leen de una forma especial. Las que valen 2 solo existen dentro de una palabra, entre «:» y «;».
  var ESPECIALES = {
    ':': 1, ';': 1, '."': 1, 's"': 1, '(': 1, '\\': 1, 'variable': 1, 'constant': 1, 'value': 1, 'to': 1, 'create': 1, 'defer': 1, 'is': 1, "'": 1, 'char': 1, 'execute': 1,
    'if': 2, 'else': 2, 'then': 2, 'do': 2, '?do': 2, 'loop': 2, '+loop': 2, 'i': 2, 'j': 2, 'leave': 2, 'unloop': 2, 'begin': 2, 'until': 2, 'while': 2, 'repeat': 2, 'again': 2, 'recurse': 2, 'exit': 2,
    'case': 2, 'of': 2, 'endof': 2, 'endcase': 2, '>r': 2, 'r>': 2, 'r@': 2, 'does>': 2, '[char]': 2, "[']": 2
  };
  var CIERRA = { 'si': ['if', 'then'], 'do': ['do', 'loop'], 'begin': ['begin', 'until` o su `repeat'], 'while': ['begin', 'repeat'], 'caso': ['case', 'endcase'], 'of': ['of', 'endof'] };
  var DESPUES = ('key accept count u. u.r immediate postpone [ ] literal include bye words see forget f. fvariable roll hex decimal base 2>r 2r> 2@ 2! 2constant 2variable compare search ' +
    'evaluate abort abort" throw catch random ms page at-xy marker noname :noname um* m* fm/mod sm/rem */mod under+ +to synonym [if] [then] -loop -do bounds move cmove holds #s <# #>').split(' ');
  var DE_OTRO = {
    print: 'En Forth, para mostrar un número se usa un punto: `.`. Para un texto, `." Hola"`.', printf: 'En Forth, para mostrar un número se usa un punto: `.`.', echo: 'En Forth, para mostrar un número se usa un punto: `.`.',
    '==': 'En Forth, para comparar se usa un solo igual: `=`.', '!=': 'En Forth, «distinto» se escribe `<>`.', '=>': 'En Forth se escribe `>=`: primero el mayor.', '=<': 'En Forth se escribe `<=`: primero el menor.',
    '%': 'En Forth, el resto de una división se saca con `mod`.', 'x': 'En Forth, para multiplicar se usa `*`.', '//': 'En Forth las notas empiezan por `\\` y un espacio.', '#': 'En Forth las notas empiezan por `\\` y un espacio.', '--': 'En Forth las notas empiezan por `\\` y un espacio.',
    'not': 'En Forth, «no» se escribe `0=`.', 'end': 'En Forth, un `if` se cierra con `then`.', 'endif': 'En Forth, un `if` se cierra con `then`.', 'fi': 'En Forth, un `if` se cierra con `then`.', 'elseif': 'En Forth no hay `elseif`: dentro del `else` se pone otro `if`.',
    'for': 'En Forth se repite con `do` … `loop`: `5 0 do i . loop`.', 'next': 'En Forth, un `do` se cierra con `loop`.', 'wend': 'En Forth, un `begin` … `while` se cierra con `repeat`.', 'break': 'En Forth, para salir de un ciclo se usa `leave`.', 'return': 'En Forth, para salir de una palabra se usa `exit`.', 'var': 'En Forth se escribe `variable` y el nombre.', 'const': 'En Forth se escribe el valor, `constant` y el nombre: `7 constant dias`.', 'switch': 'En Forth se escribe `case` … `endcase`.', '++': 'En Forth, para sumar uno a una variable se escribe `1 puntos +!`.', '{': 'En Forth no se usan llaves: una palabra empieza por `:` y termina en `;`.', '}': 'En Forth no se usan llaves: una palabra empieza por `:` y termina en `;`.', ')': 'Sobra este paréntesis. Una nota se escribe `( así )`, con un espacio a cada lado.'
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

  function memoria() {
    var bytes = new Uint8Array(1024), vista = new DataView(bytes.buffer), bloques = [], fin = 0;
    function crecer(n, l) {
      if (n > MAX_MEMORIA) fallar(l, 'El programa pidió demasiada memoria para este editor.');
      if (n <= bytes.length) return;
      var otra = new Uint8Array(Math.min(MAX_MEMORIA, Math.max(n, bytes.length * 2)));
      otra.set(bytes);
      bytes = otra;
      vista = new DataView(bytes.buffer);
    }
    // Entre un bloque y otro queda un hueco sin dueño, como la ficha que gforth guarda ahí: salirse de una lista se nota.
    function abrir(nombre, l, texto) { fin = (fin + 31) >> 3 << 3; crecer(fin, l); bloques.push({ n: nombre, de: fin, a: fin, texto: !!texto }); return BASE + fin; }
    function donde(a) {
      a = Number(a) - BASE;
      for (var i = bloques.length - 1; i >= 0; i--) if (a >= bloques[i].de && a <= bloques[i].a) return bloques[i];
      return null;
    }
    function sitio(a, n, l, quien, valor) {
      var b = donde(a), d = Number(a) - BASE;
      if (b && d + n <= b.a) return d;
      if (/!$/.test(quien) && valor !== undefined && donde(valor)) fallar(l, '`' + quien + '` va al revés: primero el número y después dónde guardarlo, como en `5 ' + (donde(valor).n || 'sitio') + ' ' + quien + '`.');
      if (b || bloques.some(function (q) { return d > q.a && d < q.a + 4096 || d < q.de && d > q.de - 4096; })) {
        var cerca = b || bloques.filter(function (q) { return q.de <= d; }).pop();
        if (cerca && cerca.texto) fallar(l, /^[@!]$/.test(quien) ? '`' + quien + '` toma una casilla entera, 8 bytes, y se sale del texto. Para una sola letra se usa `c' + quien + '`.' : '`' + quien + '` se sale del texto. La primera letra es la 0, así que en una palabra de 4 letras la última es la 3.');
        fallar(l, '`' + quien + '` se sale de lo que guardaste' + (cerca && cerca.n ? ' en `' + cerca.n + '`' : '') + '. La primera casilla es la 0, así que en una lista de 3 la última es la 2.');
      }
      return fallar(l, '`' + quien + '` necesita la dirección de una variable o de una lista, y en la pila hay un ' + a + '.' + (quien === '@' ? ' Quizá ya tenías el valor.' : ''));
    }
    return {
      abrir: abrir, donde: donde,
      leer: function (a, n, l, quien, valor) { var d = sitio(a, n, l, quien, valor); return n === 8 ? vista.getBigInt64(d, true) : BigInt(bytes[d]); },
      poner: function (a, v, n, l, quien) { var d = sitio(a, n, l, quien, v); if (n === 8) vista.setBigInt64(d, v, true); else bytes[d] = Number(BigInt.asUintN(8, v)); },
      reservar: function (n, l) {
        if (!bloques.length) abrir('', l);
        if (n < 0) fallar(l, '`allot` reserva sitio, y el número no puede ser negativo.');
        var b = bloques[bloques.length - 1];
        crecer(fin + n, l);
        fin += n;
        b.a = fin;
      },
      anadir: function (v, n, l) { if (!bloques.length) abrir('', l); this.reservar(n, l); if (n === 8) vista.setBigInt64(fin - 8, v, true); else bytes[fin - 1] = Number(BigInt.asUintN(8, v)); },
      aqui: function () { if (!bloques.length) abrir('', 0); return BASE + fin; },
      texto: function (a, n, l, quien) {
        if (n <= 0) return '';
        if (donde(BigInt(n)) && !donde(a)) fallar(l, '`' + quien + '` necesita primero la dirección y después el tamaño, y aquí van al revés.');
        var d = sitio(a, n, l, quien);
        return new TextDecoder().decode(bytes.slice(d, d + n));
      },
      llenar: function (a, n, c, l, quien) { if (n <= 0) return; var d = sitio(a, n, l, quien); bytes.fill(Number(BigInt.asUintN(8, c)), d, d + n); }
    };
  }

  // extra: { prueba: 'código que se escribe detrás' } para que el comprobador use lo que creó el alumno.
  function correr(codigo, extra) {
    var r = { texto: '', pila: [], vista: [], porLinea: [], error: null, usadas: Object.create(null), deja: null, direccion: null };
    var pila = [], retorno = [], ciclos = [], salida = [], largo = 0, pasos = 0, girando = 0, propias = Object.create(null), fichas = [], ultima = null;
    var mem = memoria(), ent = null, def = null, bloques = null;
    function decir(s, l) { largo += s.length; if (largo > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto.' + (ciclos.length || girando ? ' Suele pasar con un ciclo que no termina.' : '')); salida.push(s); }
    function ver(n) { var f = fichas[Number(n) - FICHAS]; if (f) return "' " + (f.d ? f.d.n : f.n || f.k); var b = mem.donde(n), d = b && Number(n) - BASE - b.de; return b && b.texto ? 'texto' : b && b.n && d < Math.max(1, b.a - b.de) ? b.n + (d ? '+' + d : '') : String(n); }

    function desconocida(t, l) {
      if (tiene(DE_OTRO, t.toLowerCase())) fallar(l, DE_OTRO[t.toLowerCase()]);
      if (DESPUES.indexOf(t.toLowerCase()) >= 0) fallar(l, '`' + t + '` existe en Forth, pero este editor todavía no la usa. En este nivel no te hace falta.');
      if (/^\."./.test(t)) fallar(l, 'Después de `."` va un espacio: `." Hola"`.');
      if (/^s"./i.test(t)) fallar(l, 'Después de `s"` va un espacio: `s" Hola"`.');
      if (/^["'“”‘’«]/.test(t)) fallar(l, 'Para mostrar un texto se escribe `."`, un espacio, el texto y una comilla: `." Hola"`.');
      if (/^:./.test(t)) fallar(l, 'Después de los dos puntos va un espacio: `: ' + t.slice(1) + '`.');
      if (/^\(./.test(t)) fallar(l, 'Después del paréntesis va un espacio: `( ' + t.slice(1) + '`.');
      if (/^\\./.test(t)) fallar(l, 'Después de la barra va un espacio: `\\ ' + t.slice(1) + '`.');
      if (/.;$/.test(t)) fallar(l, 'Antes del punto y coma va un espacio: `' + t.slice(0, -1) + ' ;`.');
      if (/^-?\d+[.,]\d+$/.test(t)) fallar(l, 'En Forth los números son enteros, sin decimales.');
      if (/^-?\d+[.,]$/.test(t)) fallar(l, 'Entre el número y ' + (t.slice(-1) === '.' ? 'el punto' : 'la coma') + ' va un espacio: `' + t.slice(0, -1) + ' ' + t.slice(-1) + '`.');
      if (/.[@!]$/.test(t) && propias[t.slice(0, -1).toLowerCase()]) fallar(l, 'Va un espacio en medio: `' + t.slice(0, -1) + ' ' + t.slice(-1) + '`.');
      if (/^\S*\d\S*[-+*/.]\S*$|^\S*[-+*/]\S*\d\S*$/.test(t) && /^[\w\-+*/.]+$/.test(t)) fallar(l, 'En Forth todo va separado por espacios, y primero van los números: `5 3 +`.');
      var cerca = Object.keys(propias).concat(Object.keys(PALABRAS), Object.keys(MEMORIA), Object.keys(ESPECIALES)).filter(function (n) { return parecido(n, t.toLowerCase()); })[0];
      fallar(l, 'Forth no conoce la palabra `' + t + '`.' + (cerca ? ' ¿Querías escribir `' + cerca + '`?' : ' Revisa que esté bien escrita, o créala antes de usarla.'), t.toLowerCase());
    }

    // De texto a pasos. Cada paso: {k:'n', v} número, {k:'p', n} palabra, {k:'t', v} texto, {k:'si', a, b}, {k:'mia', d}…
    // Devuelve 'leave' o 'exit' si hay que salir de un ciclo o de la palabra.
    function hacer(lista, donde) {
      for (var i = 0; i < lista.length; i++) {
        var q = lista[i], l = donde || q.l, sale;
        if (++pasos > MAX_PASOS) fallar(l, 'El programa da demasiados pasos y se detuvo.' + (ciclos.length || girando || q.k === 'mia' ? ' Suele pasar con un ciclo que no termina: mira qué tiene que cambiar para que acabe.' : ''));
        switch (q.k) {
          case 'n': pila.push(q.v); break;
          case 't': decir(q.v, l); break;
          case 'si':
            if (!pila.length) falta('if', 1, l);
            if ((sale = hacer(pila.pop() !== CERO ? q.a : q.b, donde))) return sale;
            break;
          case 'do':
            if ((sale = repetir(q, l, donde))) return sale;
            break;
          case 'begin':
            girando++;
            if ((sale = girar(q, l, donde))) return sale;
            girando--;
            break;
          case 'caso':
            if (!pila.length) falta('case', 1, l);
            var hecho = false;
            for (var c = 0; c < q.ramas.length && !hecho; c++) {
              if ((sale = hacer(q.ramas[c].de, donde))) return sale;
              if (pila.length < 2) falta('of', 2, q.ramas[c].l);
              if (pila[pila.length - 2] === pila[pila.length - 1]) {
                pila.length -= 2;
                if ((sale = hacer(q.ramas[c].a, donde))) return sale;
                hecho = true;
              } else pila.pop();
            }
            if (!hecho) {
              if ((sale = hacer(q.resto, donde))) return sale;
              if (!pila.length) fallar(l, 'Al llegar a `endcase` tiene que quedar en la pila el número que se comparaba, porque `endcase` lo tira.');
              pila.pop();
            }
            break;
          case 'i': case 'j':
            var ci = ciclos[ciclos.length - (q.k === 'i' ? 1 : 2)];
            if (q.k === 'i' && retorno.length > ci.r) fallar(l, 'Entre `>r` y `r>` no se puede usar `i`: los dos usan la misma pila escondida.');
            pila.push(ci.i);
            break;
          case 'unloop': fallar(l, '`unloop` suelta el ciclo, y tiene que ir justo antes de `exit`: `unloop exit`.'); break;
          case 'sale': return q.v;
          case 'mia':
            if ((sale = usar(q.d, l))) return sale;
            break;
          case 'direccion': pila.push(BigInt(q.v)); break;
          case 'crear': crear(q.n, l); break;
          case 'poner': // to, is
            if (!pila.length) falta(q.n, 1, l);
            if (q.n === 'is') q.d.de = ficha(pila.pop(), l, 'is'); else q.d.v = pila.pop();
            break;
          case 'execute':
            if (!pila.length) falta('execute', 1, l);
            hacer([ficha(pila.pop(), l, 'execute')], l);
            break;
          case 'hace':
            if (!ultima || ultima.k !== 'crea') fallar(l, '`does>` va detrás de `create`: dice qué harán las palabras recién creadas.');
            ultima.hace = q.a;
            return 'exit';
          case '>r':
            if (!pila.length) falta('>r', 1, l);
            retorno.push(pila.pop());
            break;
          case 'r>': case 'r@':
            if (retorno.length <= Math.max(q.d.r, ciclos.length > q.d.c ? ciclos[ciclos.length - 1].r : 0)) fallar(l, '`' + q.k + '` recupera lo que guardó `>r`, y ' + (ciclos.length > q.d.c ? 'dentro de este ciclo' : 'en esta palabra') + ' no hay nada guardado.');
            pila.push(q.k === 'r>' ? retorno.pop() : retorno[retorno.length - 1]);
            break;
          default:
            var p = tiene(PALABRAS, q.n) ? PALABRAS[q.n] : MEMORIA[q.n];
            if (pila.length < p[0]) falta(q.n, p[0], l);
            if ((q.n === '.' || q.n === '.r') && !r.direccion) { var b = mem.donde(pila[pila.length - (q.n === '.' ? 1 : 2)]); if (b && b.n) r.direccion = b.n; }
            p[1](pila, l, decir, mem);
        }
        if (pila.length > MAX_PILA) fallar(l, 'La pila está llena: hay demasiados números sin usar.' + (ciclos.length || girando ? ' Un ciclo está dejando algo en cada vuelta.' : ''));
      }
    }
    function girar(q, l, donde) {
      for (var sale; ;) {
        if (++pasos > MAX_PASOS) fallar(q.l, 'Este ciclo da demasiadas vueltas y se detuvo. Mira qué tiene que cambiar en cada vuelta para que acabe.');
        if ((sale = hacer(q.a, donde))) { girando--; return sale; }
        if (q.cierra === 'again') continue;
        if (!pila.length) falta(q.cierra === 'repeat' ? 'while' : 'until', 1, q.lc || l);
        var sigue = pila.pop() !== CERO;
        if (q.cierra === 'until') { if (sigue) return; continue; }
        if (!sigue) return;
        if ((sale = hacer(q.b, donde))) { girando--; return sale; }
      }
    }
    function repetir(q, l, donde) {
      if (pila.length < 2) falta(q.salta ? '?do' : 'do', 2, l);
      var c = { i: pila.pop(), r: retorno.length }, limite = pila.pop(), empieza = c.i, sale;
      if (q.salta && c.i === limite) return;
      ciclos.push(c);
      for (;;) {
        if (++pasos > MAX_PASOS) {
          fallar(q.l, 'Este ciclo da demasiadas vueltas y se detuvo.' + (empieza === limite ? ' El principio y el final son iguales: para que en ese caso no dé ninguna vuelta se usa `?do`.' : empieza > limite && !q.paso ? ' Primero va el final y después el principio: `5 0 do` cuenta de 0 a 4.' : ''));
        }
        sale = hacer(q.a, donde);
        if (sale === 'exit') { ciclos.pop(); return sale; }
        if (sale === 'leave') break;
        if (retorno.length !== c.r) fallar(q.l, 'En cada vuelta, lo que se guarda con `>r` tiene que salir con `r>` antes de terminar.');
        var n = UNO;
        if (q.paso) { if (!pila.length) falta('+loop', 1, q.lc); n = pila.pop(); }
        var x = c.i - limite;
        c.i = cabe(c.i + n);
        if (q.paso ? (n < CERO ? x >= CERO && x + n < CERO : x < CERO && x + n >= CERO) : c.i === limite) break;
      }
      ciclos.pop();
    }
    function usar(d, l) {
      if (d.k === 'palabra') {
        var ra = d.r, ca = d.c, hay = retorno.length;
        d.r = hay;
        d.c = ciclos.length;
        hacer(d.pasos, null);
        if (retorno.length > hay) fallar(d.l, 'En `' + d.n + '` se guarda algo con `>r` y no se recupera con `r>`.');
        d.r = ra;
        d.c = ca;
      } else if (d.k === 'constante') pila.push(d.v);
      else if (d.k === 'aplazada') { if (!d.de) fallar(l, '`' + d.n + '` todavía no sabe qué hacer. Díselo así: `\' palabra is ' + d.n + '`.'); hacer([d.de], l); }
      else { pila.push(BigInt(d.v)); if (d.hace) hacer(d.hace, null); }
    }
    function nombre(quien, l) { // el nombre que va detrás de «variable», «create», «:»…
      var m = /^\s+(\S+)/.exec(ent.s.slice(ent.i));
      if (!m) fallar(l, 'Después de `' + quien + '` va un nombre, en la misma línea.');
      ent.i += m[0].length;
      return m[1];
    }
    function nueva(quien, l) {
      var n = nombre(quien, l), m = n.toLowerCase();
      if (esNumero(n)) fallar(l, 'Un número no puede ser el nombre de una palabra. Después de `' + quien + '` va el nombre' + (quien === ':' ? ': `: doble 2 * ;`.' : ': `' + (quien === 'constant' || quien === 'value' ? n + ' ' : '') + quien + ' puntos`.'));
      if (tiene(ESPECIALES, m)) fallar(l, 'Después de `' + quien + '` va el nombre de la palabra nueva, y `' + n + '` no puede serlo.');
      return m;
    }
    function crear(quien, l) {
      if ((quien === 'constant' || quien === 'value') && !pila.length) fallar(l, 'Antes de `' + quien + '` va el valor: `7 ' + quien + ' dias`.');
      var n = nueva(quien, l);
      if (quien === 'constant' || quien === 'value') ultima = { k: 'constante', n: n, v: pila.pop(), cambia: quien === 'value' };
      else if (quien === 'defer') ultima = { k: 'aplazada', n: n, de: null };
      else { ultima = { k: quien === 'create' ? 'crea' : 'variable', n: n, v: mem.abrir(n, l) }; if (quien === 'variable') mem.anadir(CERO, 8, l); }
      propias[n] = ultima;
    }
    function paso(m, t, l) { // una palabra ya conocida, hecha paso
      if (propias[m]) return { k: 'mia', d: propias[m], l: l };
      if (tiene(PALABRAS, m) || tiene(MEMORIA, m)) return { k: 'p', n: m, l: l };
      if (m === 'execute') return { k: 'execute', l: l };
      return null;
    }
    function hacerFicha(t, l, quien) {
      var p = paso(t.toLowerCase(), t, l);
      if (!p) { if (tiene(ESPECIALES, t.toLowerCase()) || esNumero(t)) fallar(l, 'Después de `' + quien + '` va el nombre de una palabra, y `' + t + '` no sirve aquí.'); desconocida(t, l); }
      fichas.push(p);
      return BigInt(FICHAS + fichas.length - 1);
    }
    function ficha(n, l, quien) {
      return fichas[Number(n) - FICHAS] || fallar(l, '`' + quien + '` necesita una palabra guardada con `\'`, y en la pila hay un ' + n + '.');
    }
    function falta(n, cuantos, l) {
      fallar(l, '`' + n + '` necesita ' + numeros(cuantos) + ' en la pila, y ' + (pila.length ? 'solo hay ' + (pila.length === 1 ? 'uno' : pila.length) : 'está vacía') + '.' +
        (n === '.' ? ' Al mostrar un número, el punto lo saca de la pila.' : /^[-+*/]$/.test(n) ? ' Primero van los números y después la cuenta: `5 3 ' + n + '`.' : n === '!' || n === '+!' ? ' Primero el número y después la variable: `5 puntos ' + n + '`.' : n === 'do' || n === '?do' ? ' Primero el final y después el principio: `5 0 ' + n + '`.' : ''));
    }
    function sinCerrar(b) { // un bloque que se quedó abierto
      var q = CIERRA[b.tipo];
      fallar(b.l, 'A este `' + (b.tipo === 'do' && b.q.salta ? '?do' : q[0]) + '` le falta su `' + q[1] + '`, que es lo que lo cierra.');
    }
    function guardarTexto(v, l) { var a = mem.abrir('', l, true), bs = new TextEncoder().encode(v); mem.reservar(bs.length, l); for (var i = 0; i < bs.length; i++) mem.poner(BigInt(a + i), BigInt(bs[i]), 1, l, 'c!'); return [{ k: 'direccion', v: a, l: l }, { k: 'n', v: BigInt(bs.length), l: l }]; }

    // Las palabras de control. Devuelve el paso que hay que añadir, o nada si solo abre o cierra.
    function control(m, l) {
      var b = bloques[bloques.length - 1], p, j;
      function abrir(paso, tipo, lista) { b.lista.push(paso); bloques.push({ tipo: tipo, q: paso, lista: lista, l: l }); }
      function pide(tipos, antes) {
        if (tipos.indexOf(b.tipo) >= 0) return;
        if (b.tipo && b.tipo !== 'hace' && bloques.some(function (x) { return tipos.indexOf(x.tipo) >= 0; })) sinCerrar(b);
        fallar(l, 'Este `' + m + '` no tiene un `' + antes + '` antes.');
      }
      var enCiclos = bloques.filter(function (x) { return x.tipo === 'do'; }).length;
      switch (m) {
        case 'if': p = { k: 'si', a: [], b: [], l: l }; abrir(p, 'si', p.a); return;
        case 'else': pide(['si'], 'if'); if (b.sino) fallar(l, 'Este `if` ya tiene un `else`.'); b.sino = true; b.lista = b.q.b; return;
        case 'then': pide(['si'], 'if'); bloques.pop(); return;
        case 'do': case '?do': p = { k: 'do', a: [], l: l, salta: m === '?do' }; abrir(p, 'do', p.a); return;
        case 'loop': case '+loop': pide(['do'], 'do'); b.q.paso = m === '+loop'; b.q.lc = l; bloques.pop(); return;
        case 'begin': p = { k: 'begin', a: [], b: [], l: l }; abrir(p, 'begin', p.a); return;
        case 'until': case 'again':
          if (b.tipo === 'while') fallar(l, 'Un `begin` … `while` se cierra con `repeat`, no con `' + m + '`.');
          pide(['begin'], 'begin'); b.q.cierra = m; b.q.lc = l; bloques.pop(); return;
        case 'while': pide(['begin'], 'begin'); b.tipo = 'while'; b.lista = b.q.b; b.q.lc = l; return;
        case 'repeat': if (b.tipo === 'begin') fallar(l, 'Antes de `repeat` hace falta un `while`, que decide si se sigue. Para repetir hasta que algo se cumpla se usa `until`.'); pide(['while'], 'begin'); b.q.cierra = m; bloques.pop(); return;
        case 'case': p = { k: 'caso', ramas: [], resto: [], l: l }; b.lista.push(p); bloques.push({ tipo: 'caso', q: p, lista: p.resto, l: l }); return;
        case 'of': pide(['caso'], 'case'); p = { de: b.q.resto, a: [], l: l }; b.q.ramas.push(p); b.q.resto = b.lista = []; bloques.push({ tipo: 'of', lista: p.a, l: l }); return;
        case 'endof': pide(['of'], 'of'); bloques.pop(); return;
        case 'endcase': pide(['caso'], 'case'); bloques.pop(); return;
        case 'i': case 'j':
          if (enCiclos < (m === 'i' ? 1 : 2)) fallar(l, m === 'i' ? '`i` solo vale dentro de un ciclo `do` … `loop` de esta misma palabra.' : '`j` es la cuenta del ciclo de fuera: hacen falta dos ciclos, uno dentro de otro.');
          return { k: m, l: l };
        case 'leave': if (!enCiclos) fallar(l, '`leave` sale de un ciclo `do` … `loop`, y aquí no hay ninguno.'); return { k: 'sale', v: 'leave', l: l };
        case 'unloop': if (!enCiclos) fallar(l, '`unloop` solo se usa dentro de un ciclo `do` … `loop`, justo antes de `exit`.'); return { k: 'unloop', l: l };
        case 'exit':
          for (j = 0; b.lista.length && b.lista[b.lista.length - 1].k === 'unloop'; j++) b.lista.pop();
          if (j !== enCiclos) fallar(l, enCiclos ? 'Para salir de la palabra desde un ciclo `do` hay que soltarlo antes: `unloop exit`.' : '`unloop` solo se usa dentro de un ciclo `do` … `loop`.');
          return { k: 'sale', v: 'exit', l: l };
        case 'recurse': return { k: 'mia', d: def, l: l };
        case 'does>':
          if (bloques.length > 1) sinCerrar(b);
          p = { k: 'hace', a: [], l: l }; b.lista.push(p); b.tipo = 'hace'; b.lista = p.a; return;
        case '>r': case 'r>': case 'r@': return { k: m, d: def, l: l };
      }
    }

    // Lee y ejecuta un texto, línea por línea.
    function leer(texto, prueba) {
      var lineas = texto.split('\n');
      for (var l = 1; l <= lineas.length; l++) {
        var s = lineas[l - 1];
        ent = { s: s, i: 0 };
        for (;;) {
          while (/\s/.test(s[ent.i] || '')) ent.i++;
          if (ent.i >= s.length) break;
          var j = ent.i;
          while (j < s.length && !/\s/.test(s[j])) j++;
          var t = s.slice(ent.i, j), m = t.toLowerCase(), pasosDe = null, fin, p;
          ent.i = j;
          if (!prueba) r.usadas[m] = true;
          if (propias[m] && m !== '\\' && m !== '(') pasosDe = [paso(m, t, l)];
          else if (m === '\\') break;
          else if (m === '(') {
            fin = s.indexOf(')', ent.i);
            if (fin < 0) fallar(l, 'A esta nota le falta el paréntesis `)` que la cierra, en la misma línea.');
            ent.i = fin + 1;
            continue;
          } else if (m === '."' || m === 's"') {
            fin = s.indexOf('"', ent.i + 1);
            if (fin < 0) fallar(l, 'A este texto le falta la comilla `"` del final.');
            var v = s.slice(ent.i + 1, fin);
            pasosDe = m === '."' ? [{ k: 't', v: v, l: l }] : guardarTexto(v, l);
            ent.i = fin + 1;
          } else if (m === ':') {
            if (def) fallar(l, 'La palabra `' + def.n + '`, de la línea ' + def.l + ', no está cerrada: le falta un espacio y un punto y coma `;` al final.');
            if (!/^\s+\S/.test(s.slice(ent.i))) fallar(l, 'Después de `:` va el nombre de la palabra nueva.');
            def = { k: 'palabra', n: nueva(':', l), l: l, pasos: [], r: 0, c: 0 };
            bloques = [{ lista: def.pasos }];
            continue;
          } else if (m === ';') {
            if (!def) fallar(l, 'Este punto y coma no cierra ninguna palabra. En Forth, `;` solo se usa al final de una definición que empieza por `:`.');
            if (bloques.length > 1) sinCerrar(bloques[bloques.length - 1]);
            propias[def.n] = ultima = def;
            def = null;
            continue;
          } else if (ESPECIALES[m] === 2) {
            if (!def) {
              fallar(l, m === '[char]' ? 'Fuera de una palabra se usa `char`, sin corchetes.' : m === "[']" ? 'Fuera de una palabra se usa `\'`, sin corchetes.' : '`' + t + '` solo se puede usar dentro de una palabra, entre `:` y `;`.');
            }
            if (m === '[char]') pasosDe = [{ k: 'n', v: BigInt(nombre(t, l).codePointAt(0)), l: l }];
            else if (m === "[']") pasosDe = [{ k: 'n', v: hacerFicha(nombre(t, l), l, t), l: l }];
            else if ((p = control(m, l))) pasosDe = [p];
            else continue;
          } else if (m === 'char' || m === "'") {
            if (def) fallar(l, m === 'char' ? 'Dentro de una palabra se usa `[char]`, con corchetes.' : 'Dentro de una palabra se usa `[\']`, con corchetes.');
            pasosDe = [{ k: 'n', v: m === 'char' ? BigInt(nombre(t, l).codePointAt(0)) : hacerFicha(nombre(t, l), l, t), l: l }];
          } else if (m === 'to' || m === 'is') {
            var a = nombre(t, l), d = propias[a.toLowerCase()];
            if (a === ';') fallar(l, 'Después de `' + m + '` va el nombre de lo que se cambia: `' + m + (m === 'to' ? ' nivel`.' : ' aviso`.'));
            if (!d) desconocida(a, l);
            if (m === 'to' ? !d.cambia : d.k !== 'aplazada') fallar(l, m === 'to' ? '`to` solo cambia lo que se creó con `value`.' + (d.k === 'variable' ? ' `' + a + '` es una variable: se cambia con `!`.' : d.k === 'constante' ? ' `' + a + '` es una constante, y no cambia.' : '') : '`is` solo sirve con lo que se creó con `defer`.');
            pasosDe = [{ k: 'poner', n: m, d: d, l: l }];
          } else if (ESPECIALES[m] === 1 && m !== 'execute') pasosDe = [{ k: 'crear', n: m, l: l }];
          else if ((p = paso(m, t, l))) pasosDe = [p];
          else if (esNumero(m)) {
            var n = BigInt(m);
            if (cabe(n) !== n) fallar(l, 'El número `' + t + '` es demasiado grande.');
            pasosDe = [{ k: 'n', v: n, l: l }];
          } else if (def && def.n === m) fallar(def.l, l > def.l ? 'La palabra `' + def.n + '` no está cerrada: le falta un espacio y un punto y coma `;` al final.' : 'La palabra `' + t + '` se usa a sí misma antes de estar terminada. Para eso está `recurse`.');
          else desconocida(t, l);
          if (def) Array.prototype.push.apply(bloques[bloques.length - 1].lista, pasosDe);
          else hacer(pasosDe);
        }
        if (!prueba) r.porLinea[l - 1] = def || !s.replace(/\\\s.*|\(\s[^)]*\)/g, '').trim() || /(^|\s);\s*$/.test(s) ? null : pila.map(ver);
      }
      if (def) fallar(def.l, 'La palabra `' + def.n + '` no está cerrada: le falta un espacio y un punto y coma `;` al final.');
    }

    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      leer(codigo, false);
      if (extra) {
        pila = [];
        salida = [];
        largo = pasos = 0;
        r.direccion = null;
        leer(extra.prueba, true);
        r.deja = pila.map(Number);
      }
    } catch (e) {
      if (e instanceof RangeError) e = new Aviso(def ? def.l : null, 'Una palabra se llama a sí misma demasiadas veces y el programa se detuvo. Mira cuándo tiene que parar.');
      if (!(e instanceof Aviso)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje, falta: e.falta };
    }
    r.pila = pila.map(String);
    r.vista = pila.map(ver);
    r.texto = salida.join('');
    return r;
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusForth = api;
})(typeof self !== 'undefined' ? self : this);
