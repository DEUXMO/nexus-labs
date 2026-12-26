// Motor de Prolog: lee hechos, reglas y preguntas (?- …), y muestra las respuestas de cada pregunta en orden.
// Entiende lo que se enseña en los niveles PRO: hechos, variables, reglas, «y», «o», «no», comparar y calcular,
// listas, buscar todas las respuestas, decidir, mostrar textos y hechos que cambian. Tiene tope de pasos, de respuestas y de texto. No usa red ni eval.
// Se compara con SWI-Prolog en tests/entornos/programacion/prolog/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;
  var MAX_PASOS = 1500000;
  var MAX_RESPUESTAS = 30;
  var MAX_HONDO = 400;

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje, falta) { this.linea = linea; this.mensaje = mensaje; this.falta = falta || null; }
  function fallar(linea, mensaje, falta) { throw new Aviso(linea, mensaje, falta); }

  // ---------- Términos ----------
  // Átomo {k:'a', n}, número {k:'n', v, real}, texto {k:'s', v}, variable {k:'v', n, de}, compuesto {k:'c', n, a:[…], l}.

  var contador = 0;
  function atomo(n) { return { k: 'a', n: n }; }
  function numero(v, real) { return { k: 'n', v: v, real: !!real }; }
  function nueva(n) { return { k: 'v', n: n, de: null, id: ++contador }; }
  function comp(n, a, l) { return { k: 'c', n: n, a: a, l: l }; }
  function ver(t) { while (t.k === 'v' && t.de) t = t.de; return t; }
  var VACIA = atomo('[]');
  function lista(xs, cola) { var r = cola || VACIA; for (var i = xs.length - 1; i >= 0; i--) r = comp('[|]', [xs[i], r]); return r; }
  function clave(t) { return t.n + '/' + (t.k === 'c' ? t.a.length : 0); }

  // Prioridad y tipo de cada operador, como en Prolog.
  var ENTRE = {
    ':-': [1200, 'xfx'], '-->': [1200, 'xfx'], ';': [1100, 'xfy'], '|': [1100, 'xfy'], '->': [1050, 'xfy'], ',': [1000, 'xfy'],
    '=': [700, 'xfx'], '\\=': [700, 'xfx'], '==': [700, 'xfx'], '\\==': [700, 'xfx'], '@<': [700, 'xfx'], '@>': [700, 'xfx'], '@=<': [700, 'xfx'], '@>=': [700, 'xfx'],
    'is': [700, 'xfx'], '=:=': [700, 'xfx'], '=\\=': [700, 'xfx'], '<': [700, 'xfx'], '>': [700, 'xfx'], '=<': [700, 'xfx'], '>=': [700, 'xfx'], '=..': [700, 'xfx'],
    '+': [500, 'yfx'], '-': [500, 'yfx'], '*': [400, 'yfx'], '/': [400, 'yfx'], '//': [400, 'yfx'], 'mod': [400, 'yfx'], 'rem': [400, 'yfx'], 'div': [400, 'yfx'],
    '**': [200, 'xfx'], '^': [200, 'xfy']
  };
  var DELANTE = { ':-': [1200, 'fx'], '?-': [1200, 'fx'], 'dynamic': [1150, 'fx'], '\\+': [900, 'fy'], '-': [200, 'fy'], '+': [200, 'fy'] };

  // ---------- Palabras del programa ----------

  var RARO = {
    '!=': 'En Prolog, «distinto» se escribe `\\=`.', '<=': 'En Prolog se escribe `=<`: primero el igual y después el menor.', '=>': 'En Prolog se escribe `>=`: primero el mayor y después el igual.',
    '&&': 'En Prolog, «y» es una coma: `,`.', '&': 'En Prolog, «y» es una coma: `,`.', '||': 'En Prolog, «o» es un punto y coma: `;`.', ':=': 'Una regla se escribe con `:-`, dos puntos y un guion.',
    '<-': 'Una regla se escribe con `:-`, dos puntos y un guion.', '-:': 'Una regla se escribe con `:-`: primero los dos puntos.', ':': 'Una regla se escribe con `:-`, dos puntos y un guion.', '-?': 'Una pregunta empieza por `?-`: primero el signo `?`.',
    '?': 'Una pregunta empieza por `?-`.', '~=': 'En Prolog, «distinto» se escribe `\\=`.', '<>': 'En Prolog, «distinto» se escribe `\\=`.', '\\': 'La barra `\\` sola no significa nada. «Distinto» se escribe `\\=`, y «no» se escribe `\\+`.', '//': null, '#': 'En Prolog las notas empiezan por `%`.'
  };

  function palabras(s) {
    var out = [], i = 0, l = 1, m;
    function poner(t, v, x) { out.push({ t: t, v: v, l: l, i: i, junto: false, x: x }); }
    while (i < s.length) {
      var c = s[i], r = s.slice(i, i + 300);
      if (c === '\n') { l++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '%') { while (i < s.length && s[i] !== '\n') i++; continue; }
      if (r.slice(0, 2) === '/*') {
        var fin = s.indexOf('*/', i + 2);
        if (fin < 0) fallar(l, 'Esta nota empieza con `/*` y nunca se cierra con `*/`.');
        l += s.slice(i, fin).split('\n').length - 1;
        i = fin + 2;
        continue;
      }
      if (c === '.' && (i + 1 === s.length || /[\s%]/.test(s[i + 1]))) { poner('fin', '.'); i++; continue; }
      if (/[“”‘’«»]/.test(c)) fallar(l, 'Esas comillas son de un procesador de textos. En Prolog se usan las comillas rectas: `\'`.');
      if (c === '"' || c === "'") {
        m = (c === '"' ? /^"((?:[^"\\\n]|\\[^\n]|"")*)"/ : /^'((?:[^'\\\n]|\\[^\n]|'')*)'/).exec(s.slice(i));
        if (!m) fallar(l, 'A este texto le falta la comilla del final.');
        var v = m[1].split(c + c).join(c).replace(/\\(.)/g, function (_, e) {
          var q = { n: '\n', t: '\t', '\\': '\\', "'": "'", '"': '"' }[e];
          if (q === undefined) fallar(l, 'No conozco `\\' + e + '` dentro de un texto.');
          return q;
        });
        poner(c === '"' ? 'texto' : 'atomo', v, 'comillas');
        i += m[0].length;
      } else if ((m = /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(r))) {
        var real = /[.eE]/.test(m[0]), sigue = s[i + m[0].length] || '';
        if (/[\p{L}_]/u.test(sigue)) fallar(l, 'Un nombre no puede empezar por un número. Escribe primero una letra minúscula.');
        if (!real && Number(m[0]) > Number.MAX_SAFE_INTEGER) fallar(l, 'El número `' + m[0] + '` es demasiado grande para este editor.');
        poner('numero', Number(m[0]), real);
        i += m[0].length;
      } else if ((m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(r))) {
        poner(/^[\p{Lu}_]/u.test(m[0]) ? 'var' : 'atomo', m[0]);
        i += m[0].length;
      } else if (/[()[\]{},|!;]/.test(c)) {
        poner(c === '!' || c === ';' ? 'atomo' : 'signo', c);
        if (c === '|' && s[i + 1] === '|') fallar(l, RARO['||']);
        if (c === '!' && s[i + 1] === '=') fallar(l, RARO['!=']);
        i++;
      } else if ((m = /^[-+*/\\^<>=~:.?@#&$]+/.exec(r))) {
        var g = m[0];
        if (!tiene(ENTRE, g) && !tiene(DELANTE, g)) {
          // «=-3» o «:-\+»: dos signos pegados. En Prolog también van juntos, y es un error corriente.
          if (tiene(RARO, g) && RARO[g]) fallar(l, RARO[g]);
          fallar(l, 'No conozco el signo `' + g + '`.' + (/^(is|=|<|>|=<|>=|=:=|\\=|:-|[-+*/])[-+\\]/.test(g) ? ' Si son dos signos seguidos, sepáralos con un espacio.' : ''));
        }
        poner('atomo', g, 'signo');
        i += g.length;
      } else fallar(l, 'No esperaba el signo `' + c + '` aquí.');
      out[out.length - 1].junto = s[i] === '('; // el paréntesis va pegado: es un hecho con datos
      out[out.length - 1].f = i;
    }
    return out;
  }

  // ---------- De palabras a cláusulas ----------

  function leer(s) {
    var ts = palabras(s), p = 0, clausulas = [], vars, veces, hondo = 0;
    function hay(v) { var t = ts[p]; return !!t && t.t === 'signo' && t.v === v; }
    function mostrar(t) { return t.t === 'texto' ? 'un texto' : '`' + t.v + '`'; }
    // Una cláusula que no se entiende: casi siempre falta el punto de la línea anterior.
    function mal(t, porque) {
      var a = ts[p - 1];
      if (t && a && t.l > a.l && a.t !== 'fin' && (t.t === 'atomo' || t.t === 'var') && !(a.t === 'signo' && /[([,|]/.test(a.v)) && t.x !== 'signo') {
        fallar(a.l, 'Falta un punto `.` al final de esta línea. En Prolog cada hecho, regla o pregunta termina en punto.');
      }
      if (t && t.v === '?-' && a && a.t !== 'fin') fallar(a.l, 'Falta un punto `.` antes de la pregunta.');
      fallar(t && t.t !== 'fin' ? t.l : a ? a.l : 1, porque);
    }
    function argumentos() {
      var xs = [];
      do { xs.push(termino(999)); } while (hay(',') && ++p);
      return xs;
    }
    function primario(max) {
      var t = ts[p];
      if (!t) fallar(ts[p - 1].l, 'Falta un punto `.` al final. En Prolog cada hecho, regla o pregunta termina en punto.');
      if (++hondo > MAX_HONDO) fallar(t.l, 'Hay demasiados paréntesis unos dentro de otros.');
      try {
        if (t.t === 'fin') mal(t, ts[p - 1] && ts[p - 1].l === t.l ? 'Antes del punto falta algo.' : 'Aquí sobra un punto.');
        p++;
        if (t.t === 'numero') return [numero(t.v, t.x), 0];
        if (t.t === 'texto') return [{ k: 's', v: t.v }, 0];
        if (t.t === 'var') {
          if (t.junto) fallar(t.l, 'El nombre de un hecho o de una regla empieza por minúscula: `' + t.v.charAt(0).toLowerCase() + t.v.slice(1) + '(…)`. Con mayúscula es una variable.');
          if (t.v === '_') return [nueva('_'), 0];
          if (!tiene(vars, t.v)) { vars[t.v] = nueva(t.v); veces[t.v] = 0; }
          veces[t.v]++;
          return [vars[t.v], 0];
        }
        if (t.t === 'signo') {
          if (t.v === '(') {
            var d = termino(1200);
            if (!hay(')')) mal(ts[p], 'Falta un paréntesis `)` que cierre.');
            p++;
            return [d, 0];
          }
          if (t.v === '[') {
            if (hay(']')) { p++; return [VACIA, 0]; }
            var xs = argumentos(), cola = null;
            if (hay('|')) { p++; cola = termino(999); }
            if (!hay(']')) mal(ts[p], 'Falta un corchete `]` que cierre la lista.');
            p++;
            return [lista(xs, cola), 0];
          }
          p--;
          if (t.v === ')' || t.v === ',') fallar(t.l, t.v === ')' ? 'Sobra un paréntesis `)`, o falta algo antes de él.' : 'Falta algo antes de esta coma.');
          fallar(t.l, 'No esperaba `' + t.v + '` aquí.');
        }
        // Un átomo: un nombre suelto, con datos entre paréntesis, o un signo que va delante.
        if (t.junto && t.x !== 'signo' || t.junto && !tiene(DELANTE, t.v)) {
          p++;
          if (hay(')')) fallar(t.l, 'Entre los paréntesis de `' + t.v + '` falta un dato.');
          var a = argumentos();
          if (!hay(')')) {
            var q = ts[p];
            if (q && q.t !== 'fin' && q.t !== 'signo' && q.l === t.l) fallar(q.l, 'Los datos van separados por comas. Falta una coma antes de ' + mostrar(q) + '.');
            fallar(t.l, 'Falta el paréntesis `)` que cierra `' + t.v + '`.');
          }
          p++;
          return [comp(t.v, a, t.l), 0];
        }
        if (t.x !== 'comillas' && tiene(DELANTE, t.v)) {
          var s2 = ts[p];
          if (t.v === '-' && s2 && s2.t === 'numero' && s2.i === t.f) { p++; return [numero(-s2.v, s2.x), 0]; }
          var pr = DELANTE[t.v][0];
          if (s2 && s2.t !== 'fin' && !(s2.t === 'signo' && /[),\]|]/.test(s2.v)) && !(s2.t === 'atomo' && s2.x === 'signo' && tiene(ENTRE, s2.v) && !tiene(DELANTE, s2.v))) {
            if (pr > max) fallar(t.l, 'Aquí `' + t.v + '` va entre paréntesis, junto con lo que le sigue.');
            return [comp(t.v, [termino(DELANTE[t.v][1] === 'fy' ? pr : pr - 1)], t.l), pr];
          }
        }
        if (hay('(') && t.x !== 'signo' && !tiene(ENTRE, t.v)) fallar(t.l, 'Quita el espacio entre `' + t.v + '` y el paréntesis.');
        return [{ k: 'a', n: t.v, l: t.l }, 0];
      } finally { hondo--; }
    }
    function termino(max) {
      var x = primario(max), izq = x[0], pi = x[1];
      for (;;) {
        var t = ts[p];
        if (!t || t.t === 'fin') return izq;
        var n = t.t === 'signo' && (t.v === ',' || t.v === '|') ? t.v : t.t === 'atomo' && t.x !== 'comillas' ? t.v : null;
        if (n === null || !tiene(ENTRE, n)) return izq;
        var e = ENTRE[n], pr = e[0];
        if (pr > max || pi > (e[1] === 'yfx' ? pr : pr - 1)) return izq;
        p++;
        izq = comp(n === '|' ? ';' : n, [izq, termino(e[1] === 'xfy' ? pr : pr - 1)], t.l);
        pi = pr;
      }
    }
    while (p < ts.length) {
      vars = Object.create(null);
      veces = Object.create(null);
      var t0 = ts[p], x = termino(1200), t = ts[p];
      if (!t) fallar(ts[p - 1].l, 'Falta un punto `.` al final de esta línea. En Prolog cada hecho, regla o pregunta termina en punto.');
      if (t.t !== 'fin') {
        var a = ts[p - 1];
        if (t.t === 'signo' && t.v === ')') mal(t, 'Sobra un paréntesis `)`.');
        if (t.t === 'atomo' && /^(and|y|or|o|if|si|then|not|no)$/.test(t.v)) {
          mal(t, { and: 'En Prolog, «y» es una coma: `,`.', y: 'En Prolog, «y» es una coma: `,`.', or: 'En Prolog, «o» es un punto y coma: `;`.', o: 'En Prolog, «o» es un punto y coma: `;`.', 'if': 'En Prolog, «si» se escribe `:-`.', si: 'En Prolog, «si» se escribe `:-`.' }[t.v] || 'En Prolog, «no» se escribe `\\+`.');
        }
        if (t.t === 'atomo' && tiene(ENTRE, t.v)) mal(t, 'No esperaba `' + t.v + '` aquí. Revisa si falta un paréntesis o una coma antes.');
        if (a.t === 'atomo' && /^(not|no)$/.test(a.v)) fallar(a.l, 'En Prolog, «no» se escribe `\\+`.');
        if (t.t === 'atomo' && a.t === 'atomo' && t.l === a.l && !tiene(ENTRE, a.v)) mal(t, 'Un nombre va en una sola palabra. Puedes unirlas con un guion bajo: `' + a.v + '_' + t.v + '`.');
        mal(t, 'No esperaba ' + mostrar(t) + ' aquí. Revisa si falta una coma antes, o el punto del final.');
      }
      var fuente = s.slice(t0.i, t.i).replace(/%[^\n]*/g, '').replace(/\s+/g, ' ').trim() + '.';
      p++;
      clausulas.push({ x: x, l: t0.l, vars: vars, fuente: fuente, solas: Object.keys(veces).filter(function (n) { return veces[n] === 1 && n[0] !== '_'; }) });
    }
    return clausulas;
  }

  // ---------- Escribir un término como lo hace Prolog (writeq) ----------

  function conComillas(n) {
    if (/^\p{Ll}[\p{L}\p{N}_]*$/u.test(n) || /^[-+*/\\^<>=~:.?@#&$]+$/.test(n) || n === '[]' || n === '!' || n === ';' || n === '{}') return n;
    return "'" + n.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
  }
  function real(v) {
    if (!isFinite(v)) return isNaN(v) ? 'nan' : v > 0 ? 'inf' : '-inf';
    var s = String(v);
    if (Math.abs(v) >= 1e15 && Math.abs(v) < 1e21) s = v.toExponential();
    if (/e/.test(s)) { s = s.replace(/^(-?\d+)e/, '$1.0e').replace(/e([+-])(\d)$/, 'e$10$2'); return s; }
    return /\./.test(s) ? s : s + '.0';
  }
  function escribir(t, comillas, max) {
    var A = function (n) { return comillas ? conComillas(n) : n; };
    function op(x) { return x.k === 'a' && (tiene(ENTRE, x.n) || tiene(DELANTE, x.n)); }
    function w(x, max) {
      x = ver(x);
      if (x.k === 'v') return '_';
      if (x.k === 'n') return x.real ? real(x.v) : String(x.v);
      if (x.k === 's') return comillas ? '"' + x.v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"' : x.v;
      if (x.k === 'a') return op(x) && max < 999 ? '(' + A(x.n) + ')' : A(x.n);
      if (x.n === '[|]' && x.a.length === 2) {
        var r = [], y = x;
        while (y.k === 'c' && y.n === '[|]' && y.a.length === 2) { r.push(w(y.a[0], 999)); y = ver(y.a[1]); }
        return '[' + r.join(',') + (y.k === 'a' && y.n === '[]' ? '' : '|' + w(y, 999)) + ']';
      }
      var s, e;
      if (x.a.length === 2 && tiene(ENTRE, x.n)) {
        e = ENTRE[x.n];
        var i = w(x.a[0], e[1] === 'yfx' ? e[0] : e[0] - 1), d = w(x.a[1], e[1] === 'xfy' ? e[0] : e[0] - 1);
        var n = x.n === ',' ? ',' : A(x.n);
        var letra = /^[a-z]/.test(x.n) || x.n === '->' || x.n === ':-' || x.n === '-->';
        if (x.n === '->' || x.n === ':-' || x.n === '-->') s = i + n + d;
        else if (letra) s = i + ' ' + n + ' ' + d;
        else s = i + (x.n !== ',' && /[-+*/\\^<>=~:.?@#&$]$/.test(i) ? ' ' : '') + n + (x.n !== ',' && /^[-+*/\\^<>=~:.?@#&$]/.test(d) ? ' ' : '') + d;
        return e[0] > max ? '(' + s + ')' : s;
      }
      if (x.a.length === 1 && tiene(DELANTE, x.n)) {
        e = DELANTE[x.n];
        var arg = ver(x.a[0]), b = w(arg, e[1] === 'fy' ? e[0] : e[0] - 1);
        s = A(x.n) + ((x.n === '-' || x.n === '+') && arg.k === 'n' || /^[-+*/\\^<>=~:.?@#&$(]/.test(b) ? ' ' : '') + b;
        return e[0] > max ? '(' + s + ')' : s;
      }
      return A(x.n) + '(' + x.a.map(function (y) { return w(y, 999); }).join(',') + ')';
    }
    return w(t, max || 1200);
  }

  // ---------- Resolver ----------

  // Lo que ya viene escrito en Prolog. Si el alumno define uno con el mismo nombre, vale el suyo.
  var BIBLIOTECA = [
    'member(X, [X|_]).', 'member(X, [_|T]) :- member(X, T).',
    'append([], L, L).', 'append([H|T], L, [H|R]) :- append(T, L, R).',
    'reverse(L, R) :- reverse_(L, [], R, R).', 'reverse_([], R, R, []).', 'reverse_([H|T], A, R, [_|N]) :- reverse_(T, [H|A], R, N).',
    'last([X], X).', 'last([_,Y|T], X) :- last([Y|T], X).',
    'sum_list(L, S) :- sum_list_(L, 0, S).', 'sum_list_([], S, S).', 'sum_list_([H|T], A, S) :- B is A+H, sum_list_(T, B, S).',
    'max_list([H|T], M) :- max_list_(T, H, M).', 'max_list_([], M, M).', 'max_list_([H|T], A, M) :- B is max(A,H), max_list_(T, B, M).',
    'min_list([H|T], M) :- min_list_(T, H, M).', 'min_list_([], M, M).', 'min_list_([H|T], A, M) :- B is min(A,H), min_list_(T, B, M).',
    'sumlist(L, S) :- sum_list(L, S).', 'memberchk(X, L) :- member(X, L), !.', 'once(G) :- call(G), !.', 'ignore(G) :- call(G), !.', 'ignore(_).', 'repeat.', 'repeat :- repeat.',
    'select(X, [X|T], T).', 'select(X, [H|T], [H|R]) :- select(X, T, R).',
    'permutation(L, P) :- is_list(L), !, length(L, N), length(P, N), permutation_(L, P).', 'permutation(L, P) :- length(P, N), length(L, N), permutation_(L, P).',
    'permutation_([], []).', 'permutation_(L, [X|P]) :- select(X, L, R), permutation_(R, P).',
    'nth0(I, L, X) :- integer(I), !, I >= 0, nth_fijo_(I, L, X).', 'nth0(I, _, _) :- nonvar(I), !, nth_mal_(I).', 'nth0(I, L, X) :- nth_(L, 0, I, X).', 'nth1(I, L, X) :- integer(I), !, I >= 1, J is I-1, nth_fijo_(J, L, X).', 'nth1(I, _, _) :- nonvar(I), !, nth_mal_(I).', 'nth1(I, L, X) :- nth_(L, 1, I, X).',
    'nth_fijo_(0, [X|_], Y) :- !, X = Y.', 'nth_fijo_(I, [_|T], X) :- J is I-1, nth_fijo_(J, T, X).', 'nth_([X|_], N, N, X).', 'nth_([_|T], N, I, X) :- M is N+1, nth_(T, M, I, X).',
    'delete([], _, []).', 'delete([H|T], X, R) :- H \\= X, !, R = [H|S], delete(T, X, S).', 'delete([_|T], X, R) :- delete(T, X, R).',
    'exclude(P, L, R) :- filtra_(L, P, R, _).', 'include(P, L, R) :- filtra_(L, P, _, R).', 'partition(P, L, S, N) :- filtra_(L, P, N, S).',
    'filtra_([], _, [], []).', 'filtra_([H|T], P, N, S) :- ( call(P, H) -> S = [H|S1], N = N1 ; N = [H|N1], S = S1 ), filtra_(T, P, N1, S1).',
    'maplist(P, L) :- mapa_(L, P).', 'mapa_([], _).', 'mapa_([A|T], P) :- call(P, A), mapa_(T, P).',
    'maplist(P, L, M) :- mapa_(L, M, P).', 'mapa_([], [], _).', 'mapa_([A|T], [B|U], P) :- call(P, A, B), mapa_(T, U, P).',
    'maplist(P, L, M, N) :- mapa_(L, M, N, P).', 'mapa_([], [], [], _).', 'mapa_([A|T], [B|U], [C|V], P) :- call(P, A, B, C), mapa_(T, U, V, P).',
    'foldl(P, L, A, Z) :- pliega_(L, P, A, Z).', 'pliega_([], _, Z, Z).', 'pliega_([H|T], P, A, Z) :- call(P, H, A, B), pliega_(T, P, B, Z).',
    'numlist(A, B, L) :- A =< B, !, numeros_(A, B, L).', 'numeros_(B, B, L) :- !, L = [B].', 'numeros_(A, B, [A|T]) :- C is A+1, numeros_(C, B, T).',
    'subtract([], _, []).', 'subtract([H|T], L, R) :- memberchk(H, L), !, subtract(T, L, R).', 'subtract([H|T], L, [H|R]) :- subtract(T, L, R).',
    'intersection([], _, []).', 'intersection([H|T], L, R) :- memberchk(H, L), !, R = [H|S], intersection(T, L, S).', 'intersection([_|T], L, R) :- intersection(T, L, R).',
    'union([], L, L).', 'union([H|T], L, R) :- memberchk(H, L), !, union(T, L, R).', 'union([H|T], L, [H|R]) :- union(T, L, R).'
  ].join('\n');
  var DESPUES = ('read atom_string atom_codes number_codes sub_atom string_concat string_length split_string ' +
    'setof bagof predsort keysort functor arg copy_term catch throw consult halt nb_getval nb_setval flatten sumlist last sort ' +
    'plus print_message string_chars string_codes concat_atom listing trace discontiguous clause abolish string_to_atom term_to_atom number_vars tabling').split(' ');
  var DE_OTRO = { format: 'A `format` se le da el texto y, después, una sola lista con todos los datos: `format("~w y ~w~n", [A, B])`.', append: 'A `append` se le dan tres datos: dos listas y la unión de las dos.', len: 'El tamaño de una lista se pide con `length(Lista, N)`.', sum: 'Los números de una lista se suman con `sum_list(Lista, S)`.', contains: 'Para saber si algo está en una lista se usa `member(X, Lista)`.', print: 'Para mostrar un texto se usa `write(…)`. Para ver una respuesta basta con preguntar: `?- …`.', not: 'En Prolog, «no» se escribe `\\+`.', printf: 'Para mostrar un texto se usa `write(…)`.' };
  var CONTROL = { ',/2': 1, ';/2': 1, '->/2': 1, '\\+/1': 1, '!/0': 1, 'true/0': 1, 'fail/0': 1, 'false/0': 1, 'findall/3': 1, 'forall/2': 1, 'between/3': 1, 'aggregate_all/3': 1, 'retract/1': 1 };

  function parecido(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1 || a.length < 3) return false;
    var i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    var x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return (x.length <= 1 && y.length <= 1) || (x.length === 2 && x[0] === y[1] && x[1] === y[0]);
  }
  function orden(a, b) { // el orden de Prolog: variables, números, textos, átomos, compuestos
    a = ver(a); b = ver(b);
    var q = { v: 0, n: 1, s: 3, a: 4, c: 5 };
    if (a.k !== b.k) return q[a.k] - q[b.k];
    if (a.k === 'v') return a.id - b.id;
    if (a.k === 'n') return a.v - b.v || (a.real === b.real ? 0 : a.real ? -1 : 1);
    if (a.k === 's') return a.v < b.v ? -1 : a.v > b.v ? 1 : 0;
    if (a.k === 'a') return a.n < b.n ? -1 : a.n > b.n ? 1 : 0;
    if (a.a.length !== b.a.length) return a.a.length - b.a.length;
    if (a.n !== b.n) return a.n < b.n ? -1 : 1;
    for (var i = 0; i < a.a.length; i++) { var r = orden(a.a[i], b.a[i]); if (r) return r; }
    return 0;
  }

  function mundo() {
    var base = Object.create(null), huella = [], pasos = 0, salida = [], largo = 0, guardados = 0, copias = 0;
    function decir(s, l) { largo += s.length; if (largo > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto.'); salida.push(s); }
    function atar(v, t) { v.de = t; huella.push(v); }
    function soltar(n) { while (huella.length > n) huella.pop().de = null; }
    function igualar(a, b) {
      var pila = [a, b];
      while (pila.length) {
        b = ver(pila.pop()); a = ver(pila.pop());
        if (a === b) continue;
        if (++pasos > MAX_PASOS) fallar(0, 'vueltas');
        if (a.k === 'v') { if (b.k === 'v' && b.id > a.id) atar(b, a); else atar(a, b); continue; }
        if (b.k === 'v') { atar(b, a); continue; }
        if (a.k !== b.k) return false;
        if (a.k === 'n') { if (a.v !== b.v || a.real !== b.real) return false; continue; }
        if (a.k === 's') { if (a.v !== b.v) return false; continue; }
        if (a.n !== b.n) return false;
        if (a.k === 'c') {
          if (a.a.length !== b.a.length) return false;
          for (var i = a.a.length - 1; i >= 0; i--) pila.push(a.a[i], b.a[i]);
        }
      }
      return true;
    }
    function copiar(t, m) {
      t = ver(t);
      if (t.k === 'v') return m.get(t) || (m.set(t, nueva(t.n)), m.get(t));
      if (t.k === 'c' && ++copias > 2e7) fallar(0, 'vueltas');
      return t.k === 'c' ? comp(t.n, t.a.map(function (x) { return copiar(x, m); }), t.l) : t;
    }
    function calcular(t, l) {
      t = ver(t);
      if (t.k === 'n') return t;
      if (t.k === 'v') fallar(l, 'Aquí se calcula con ' + (t.n === '_' ? 'una variable' : '`' + t.n + '`') + ', que todavía no tiene valor. Consigue primero su valor, y pon la cuenta después.');
      if (t.k === 's') fallar(l, 'Con un texto no se pueden hacer cuentas.');
      if (t.k === 'a') { if (t.n === 'pi') return numero(Math.PI, true); if (t.n === 'e') return numero(Math.E, true); fallar(l, '`' + t.n + '` no es un número, y aquí hace falta uno.'); }
      if (t.n === '[|]') fallar(l, 'Con una lista no se pueden hacer cuentas. Primero saca un número de ella.');
      if (!(t.a.length === 1 && /^([-+]|abs|sqrt|float|round|truncate|integer|floor|ceiling)$/.test(t.n) || t.a.length === 2 && /^([-+*\/^]|\*\*|\/\/|mod|rem|div|max|min)$/.test(t.n))) {
        fallar(l, '`' + t.n + '(…)` no da un número dentro de una cuenta.' + (Object.keys(base).some(function (k) { return base[k].n === t.n; }) || tiene(DIRECTOS, t.n + '/2') ? ' Ponlo antes, como una condición aparte, y usa aquí su resultado.' : ''));
      }
      var a = calcular(t.a[0], l), b = t.a.length > 1 ? calcular(t.a[1], l) : null, r, dec;
      if (t.a.length === 1) {
        switch (t.n) {
          case '-': return numero(a.real ? -a.v : 0 - a.v, a.real);
          case '+': return a;
          case 'abs': return numero(Math.abs(a.v), a.real);
          case 'sqrt': if (a.v < 0) fallar(l, 'No existe la raíz cuadrada de un número negativo.'); return numero(Math.sqrt(a.v), true);
          case 'float': return numero(a.v, true);
          case 'round': return entero(a.v < 0 ? -Math.round(-a.v) : Math.round(a.v), l);
          case 'truncate': case 'integer': return entero(t.n === 'integer' ? (a.v < 0 ? -Math.round(-a.v) : Math.round(a.v)) : Math.trunc(a.v), l);
          case 'floor': return entero(Math.floor(a.v), l);
          case 'ceiling': return entero(Math.ceil(a.v), l);
        }
      } else if (t.a.length === 2) {
        dec = a.real || b.real;
        switch (t.n) {
          case '+': r = a.v + b.v; break;
          case '-': r = a.v - b.v; break;
          case '*': r = a.v * b.v; break;
          case '/':
            if (b.v === 0) fallar(l, 'La cuenta divide entre cero, y eso no se puede.');
            r = a.v / b.v;
            if (!dec && !Number.isInteger(r)) dec = true;
            break;
          case 'max': return a.v >= b.v && !(a.v === b.v && a.real && !b.real) ? a : b;
          case 'min': return a.v <= b.v ? a : b;
          case '**': case '^':
            if (!dec && b.v < 0 && Math.abs(a.v) !== 1) { if (t.n === '^') fallar(l, 'Un entero elevado a un número negativo no da un entero. Usa decimales: `2.0`.'); dec = true; }
            r = Math.pow(a.v, b.v);
            break;
          case '//': case 'mod': case 'rem': case 'div':
            if (dec) fallar(l, '`' + t.n + '` es solo para números enteros.');
            if (b.v === 0) fallar(l, 'La cuenta divide entre cero, y eso no se puede.');
            r = t.n === '//' ? Math.trunc(a.v / b.v) : t.n === 'div' ? Math.floor(a.v / b.v) : t.n === 'rem' ? a.v % b.v : a.v - b.v * Math.floor(a.v / b.v);
        }
        if (r !== undefined) return dec ? numero(r, true) : entero(r, l);
      }
      fallar(l, '`' + t.n + '` no es una cuenta que se pueda hacer.');
    }
    function entero(v, l) {
      if (!Number.isSafeInteger(v)) fallar(l, 'El resultado es un número demasiado grande para este editor.');
      return numero(v + 0);
    }
    function comoLista(t) {
      var xs = [];
      for (t = ver(t); t.k === 'c' && t.n === '[|]'; t = ver(t.a[1])) xs.push(t.a[0]);
      pasos += xs.length; // recorrer una lista larga también cuenta como trabajo
      return t.k === 'a' && t.n === '[]' ? xs : null;
    }
    function completa(t, quien, l) {
      var xs = comoLista(t);
      if (!xs) fallar(l, ver(t).k === 'v' ? '`' + quien + '` necesita una lista, y `' + ver(t).n + '` todavía no tiene valor.' : '`' + quien + '` necesita una lista completa, entre corchetes.');
      return xs;
    }
    function ordenada(t, quien, l) { return completa(t, quien, l).map(ver).sort(orden); }
    function sinIguales(xs) { return xs.filter(function (x, i) { return !i || orden(xs[i - 1], x) !== 0; }); }
    function plano(t, quien, l) {
      if (t.k === 'v') fallar(l, '`' + quien + '` necesita una palabra, y ' + (t.n === '_' ? 'aquí hay una variable' : '`' + t.n + '`') + ' todavía no tiene valor.');
      if (t.k === 'c') fallar(l, '`' + quien + '` necesita una palabra o un número, y le llegó `' + escribir(t, true, 999) + '`.');
      return t.k === 's' ? t.v : escribir(t, false);
    }
    // format: ~w pone un dato, ~n baja de línea. Los datos van en una lista.
    function conFormato(f, datos, l) {
      var texto = plano(ver(f), 'format', l), xs = comoLista(datos) || [datos], i = 0;
      var r = '', desde = 0;
      // Si algo falla a medias, lo que ya se había mostrado se queda.
      function mal(porque) { if (r) decir(r, l); fallar(l, porque); }
      texto.replace(/~(?:(\d+))?([\s\S]?)/g, function (todo, n, c, donde) { r += texto.slice(desde, donde); desde = donde + todo.length; r += marca(n, c); });
      function marca(n, c) {
        if (c === '~') return '~';
        if (c === 'n') return '\n'.repeat(Math.min(n === undefined ? 1 : Number(n), 1000));
        if (!/^[wpqadf]$/.test(c)) mal('No conozco `~' + (n || '') + c + '`. Usa `~w` para poner un dato y `~n` para bajar de línea.');
        if (i >= xs.length) mal('En `format` hay más marcas `~' + c + '` que datos en la lista.');
        var x = ver(xs[i++]);
        if (c === 'w' || c === 'p' || c === 'q') return escribir(x, c !== 'w');
        if (c === 'a') { if (x.k !== 'a' && x.k !== 's') mal('`~a` es solo para palabras. Usa `~w`, que sirve para todo.'); return escribir(x, false); }
        if (c === 'd') {
          if (x.k !== 'n' || x.real) mal('`~d` es solo para números enteros. Usa `~w`, que sirve para todo.');
          if (n && Number(n)) { var s = String(Math.abs(x.v)).padStart(Number(n) + 1, '0'); return (x.v < 0 ? '-' : '') + s.slice(0, -n) + '.' + s.slice(-n); }
          return String(x.v);
        }
        return calcular(x, l).v.toFixed(Math.min(n === undefined ? 6 : Number(n), 50));
      }
      r += texto.slice(desde);
      if (i < xs.length) mal('En `format` hay más datos en la lista que marcas `~w` en el texto.');
      return r;
    }
    // Hechos que cambian mientras el programa corre: solo los anunciados con «dynamic» o los que nacen con assertz.
    function cambiable(t, l) {
      var k = clave(t);
      if (tiene(DIRECTOS, k) || tiene(CONTROL, k)) fallar(l, '`' + t.n + '` ya existe en Prolog y no se puede cambiar. Usa otro nombre.');
      if (!base[k] || !base[k].mio) base[k] = { mio: true, n: t.n, cs: [], cambia: true };
      if (!base[k].cambia) fallar(l, 'Los hechos `' + t.n + '` no se pueden cambiar mientras el programa corre. Anúncialo arriba del todo: `:- dynamic ' + t.n + '/' + (t.a ? t.a.length : 0) + '.`');
      return base[k];
    }
    function borrar(q, c) { c.fuera = true; q.cs = q.cs.filter(function (x) { return x !== c; }); }
    function apuntar(t, l, primero) {
      t = copiar(t, new Map());
      var regla = t.k === 'c' && t.n === ':-' && t.a.length === 2, cabeza = regla ? ver(t.a[0]) : t;
      if (cabeza.k === 'v') fallar(l, 'Aquí se guarda ' + (cabeza.n === '_' ? 'una variable' : '`' + cabeza.n + '`') + ', que todavía no tiene valor.');
      if (cabeza.k !== 'a' && cabeza.k !== 'c') fallar(l, 'Solo se pueden guardar hechos y reglas, como `gato(luna)`.');
      var q = cambiable(cabeza, l), c = { x: t, cuerpo: regla, l: l, primero: indice(cabeza) };
      if (++guardados > 20000) fallar(l, 'vueltas');
      q.cs = primero ? [c].concat(q.cs) : q.cs.concat([c]); // una búsqueda en marcha sigue con la lista de antes
      return true;
    }
    // Los que se resuelven de una vez: sí o no.
    var DIRECTOS = {
      '=/2': function (a) { return igualar(a[0], a[1]); },
      '\\=/2': function (a) { var h = huella.length, r = igualar(a[0], a[1]); soltar(h); return !r; },
      '==/2': function (a) { return orden(a[0], a[1]) === 0; }, '\\==/2': function (a) { return orden(a[0], a[1]) !== 0; },
      '@</2': function (a) { return orden(a[0], a[1]) < 0; }, '@>/2': function (a) { return orden(a[0], a[1]) > 0; },
      '@=</2': function (a) { return orden(a[0], a[1]) <= 0; }, '@>=/2': function (a) { return orden(a[0], a[1]) >= 0; },
      'is/2': function (a, l) { return igualar(a[0], calcular(a[1], l)); },
      '=:=/2': function (a, l) { return calcular(a[0], l).v === calcular(a[1], l).v; }, '=\\=/2': function (a, l) { return calcular(a[0], l).v !== calcular(a[1], l).v; },
      '</2': function (a, l) { return calcular(a[0], l).v < calcular(a[1], l).v; }, '>/2': function (a, l) { return calcular(a[0], l).v > calcular(a[1], l).v; },
      '=</2': function (a, l) { return calcular(a[0], l).v <= calcular(a[1], l).v; }, '>=/2': function (a, l) { return calcular(a[0], l).v >= calcular(a[1], l).v; },
      'var/1': function (a) { return ver(a[0]).k === 'v'; }, 'nonvar/1': function (a) { return ver(a[0]).k !== 'v'; },
      'atom/1': function (a) { return ver(a[0]).k === 'a'; }, 'number/1': function (a) { return ver(a[0]).k === 'n'; },
      'integer/1': function (a) { var t = ver(a[0]); return t.k === 'n' && !t.real; }, 'float/1': function (a) { var t = ver(a[0]); return t.k === 'n' && t.real; },
      'atomic/1': function (a) { return /[ans]/.test(ver(a[0]).k); }, 'compound/1': function (a) { return ver(a[0]).k === 'c'; }, 'is_list/1': function (a) { return !!comoLista(a[0]); },
      'write/1': function (a, l) { decir(escribir(a[0], false), l); return true; }, 'print/1': function (a, l) { decir(escribir(a[0], true), l); return true; },
      'writeq/1': function (a, l) { decir(escribir(a[0], true), l); return true; },
      'writeln/1': function (a, l) { decir(escribir(a[0], false) + '\n', l); return true; }, 'nl/0': function (a, l) { decir('\n', l); return true; },
      'atom_length/2': function (a, l) {
        var t = ver(a[0]);
        if (t.k === 'v') fallar(l, '`atom_length` necesita saber de qué palabra se trata.');
        return igualar(a[1], numero(Array.from(t.k === 's' ? t.v : escribir(t, false)).length));
      },
      'length/2': function (a, l) {
        var xs = comoLista(a[0]), cuantos = ver(a[1]);
        if (cuantos.k !== 'v' && (cuantos.k !== 'n' || cuantos.real)) fallar(l, 'El segundo dato de `length` es el tamaño, un número entero, y le llegó `' + escribir(cuantos, true, 999) + '`.');
        if (xs) return igualar(a[1], numero(xs.length));
        // «length(L, 3)» también sirve al revés: arma una lista con tres sitios vacíos.
        var t = ver(a[0]), n = ver(a[1]), hay = 0;
        while (t.k === 'c' && t.n === '[|]') { hay++; t = ver(t.a[1]); }
        pasos += hay;
        if (t.k !== 'v') fallar(l, '`length` necesita una lista, entre corchetes, y le llegó `' + escribir(a[0], true, 999) + '`.');
        if (n.k !== 'n' || n.real) fallar(l, '`length` necesita la lista o el tamaño, y aquí no tiene ninguno de los dos.');
        if (n.v < 0) fallar(l, 'Una lista no puede tener un tamaño negativo.');
        if (n.v < hay) return false;
        if (n.v > 10000) fallar(l, 'Esa lista es demasiado larga para este editor.');
        for (xs = []; hay < n.v; hay++) xs.push(nueva('_'));
        return igualar(t, lista(xs));
      },
      'nth_mal_/1': function (a, l) { return fallar(l, 'La posición en la lista es un número entero, y le llegó `' + escribir(a[0], true, 999) + '`.'); },
      'msort/2': function (a, l) { return igualar(a[1], lista(ordenada(a[0], 'msort', l))); },
      'sort/2': function (a, l) { return igualar(a[1], lista(sinIguales(ordenada(a[0], 'sort', l)))); },
      'sort/4': function (a, l) {
        var k = ver(a[0]), o = ver(a[1]), cual = String(o.n).replace(/^@/, ''), sentido = { '<': 1, '=<': 1, '>': -1, '>=': -1 }[cual];
        if (k.k !== 'n' || k.real || k.v < 0) fallar(l, 'El primer dato de `sort` es la posición por la que se ordena. Pon `0` para ordenar por todo.');
        if (!sentido) fallar(l, 'El segundo dato de `sort` dice el orden: `@=<` de menor a mayor, o `@>=` de mayor a menor.');
        var dato = function (x) {
          x = ver(x);
          if (!k.v) return x;
          if (x.k !== 'c' || x.a.length < k.v) fallar(l, '`' + escribir(x, true, 999) + '` no tiene un dato número ' + k.v + ' por el que ordenar.');
          return x.a[k.v - 1];
        };
        var xs = completa(a[2], 'sort', l).map(function (x, i) { return [dato(x), i, x]; }).sort(function (x, y) { return sentido * orden(x[0], y[0]) || x[1] - y[1]; });
        if (cual === '<' || cual === '>') xs = xs.filter(function (x, i) { return !i || orden(xs[i - 1][0], x[0]) !== 0; });
        return igualar(a[3], lista(xs.map(function (x) { return x[2]; })));
      },
      'list_to_set/2': function (a, l) {
        var xs = completa(a[0], 'list_to_set', l);
        return igualar(a[1], lista(xs.filter(function (x, i) { pasos += i; for (var j = 0; j < i; j++) if (orden(xs[j], x) === 0) return false; return true; })));
      },
      'succ/2': function (a, l) {
        var x = ver(a[0]), y = ver(a[1]);
        if (x.k === 'n' && !x.real && x.v >= 0) return igualar(y, entero(x.v + 1, l));
        if (y.k === 'n' && !y.real && x.k === 'v') return y.v > 0 && igualar(x, numero(y.v - 1));
        return fallar(l, '`succ` necesita un número entero que no sea negativo.');
      },
      'tab/1': function (a, l) { var n = calcular(a[0], l); if (n.real) fallar(l, '`tab` necesita un número entero de espacios.'); if (n.v > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto.'); decir(n.v > 0 ? ' '.repeat(n.v) : '', l); return true; },
      'atom_chars/2': function (a, l) {
        var t = ver(a[0]);
        if (t.k !== 'v') return igualar(a[1], lista(Array.from(plano(t, 'atom_chars', l)).map(atomo)));
        return igualar(t, atomo(completa(a[1], 'atom_chars', l).map(function (x) { return plano(ver(x), 'atom_chars', l); }).join('')));
      },
      'atom_number/2': function (a, l) {
        var t = ver(a[0]), n = ver(a[1]);
        if (t.k === 'v') { if (n.k !== 'n') fallar(l, '`atom_number` necesita la palabra o el número.'); return igualar(t, atomo(escribir(n, false))); }
        var s = plano(t, 'atom_number', l), m = /^[+-]?\d+(\.\d+)?$/.exec(s);
        return !!m && igualar(n, m[1] ? numero(Number(s), true) : entero(Number(s), l));
      },
      'atom_concat/3': function (a, l) { return igualar(a[2], atomo(plano(ver(a[0]), 'atom_concat', l) + plano(ver(a[1]), 'atom_concat', l))); },
      'upcase_atom/2': function (a, l) { return igualar(a[1], atomo(plano(ver(a[0]), 'upcase_atom', l).toUpperCase())); },
      'atomic_list_concat/2': function (a, l) { return igualar(a[1], atomo(completa(a[0], 'atomic_list_concat', l).map(function (x) { return plano(ver(x), 'atomic_list_concat', l); }).join(''))); },
      'atomic_list_concat/3': function (a, l) {
        var sep = plano(ver(a[1]), 'atomic_list_concat', l), xs = comoLista(a[0]);
        if (xs && xs.every(function (x) { return ver(x).k !== 'v'; })) return igualar(a[2], atomo(xs.map(function (x) { return plano(ver(x), 'atomic_list_concat', l); }).join(sep)));
        if (!sep) fallar(l, 'Para partir una palabra hace falta un separador, como `\'-\'`.');
        return igualar(a[0], lista(plano(ver(a[2]), 'atomic_list_concat', l).split(sep).map(atomo)));
      },
      'format/1': function (a, l) { decir(conFormato(a[0], VACIA, l), l); return true; },
      'format/2': function (a, l) { decir(conFormato(a[0], a[1], l), l); return true; },
      'assertz/1': function (a, l) { return apuntar(a[0], l, false); }, 'assert/1': function (a, l) { return apuntar(a[0], l, false); }, 'asserta/1': function (a, l) { return apuntar(a[0], l, true); },
      'retractall/1': function (a, l) {
        var t = ver(a[0]);
        if (t.k !== 'a' && t.k !== 'c') fallar(l, '`retractall` necesita el hecho que hay que borrar.');
        var q = cambiable(t, l);
        q.cs.slice().forEach(function (c) {
          var h = huella.length, x = copiar(c.x, new Map());
          if (igualar(c.cuerpo ? x.a[0] : x, t)) borrar(q, c);
          soltar(h);
        });
        return true;
      },
      'dynamic/1': function (a, l) {
        var t = ver(a[0]);
        if (t.k === 'c' && (t.n === ',' && t.a.length === 2)) return DIRECTOS['dynamic/1']([t.a[0]], l) && DIRECTOS['dynamic/1']([t.a[1]], l);
        var n = t.k === 'c' && t.n === '/' && t.a.length === 2 && ver(t.a[0]), q = n && ver(t.a[1]);
        if (!n || n.k !== 'a' || q.k !== 'n' || q.real) fallar(l, 'Se escribe el nombre, una barra y cuántos datos lleva: `:- dynamic puntos/1.`');
        var k = n.n + '/' + q.v;
        if (!base[k] || !base[k].mio) base[k] = { mio: true, n: n.n, cs: [] };
        base[k].cambia = true;
        return true;
      }
    };

    function agregar(c, mio) {
      var x = c.x, cabeza = x, cuerpo = null;
      if (x.k === 'c' && x.n === ':-' && x.a.length === 2) { cabeza = x.a[0]; cuerpo = x.a[1]; }
      if (cabeza.k === 'v') fallar(c.l, 'Un hecho empieza por minúscula. `' + cabeza.n + '`, con mayúscula, es una variable.');
      if (cabeza.k !== 'a' && cabeza.k !== 'c') fallar(c.l, 'Esto no es un hecho ni una regla. Un hecho se escribe así: `gato(luna).`');
      var k = clave(cabeza);
      if (mio && (tiene(DIRECTOS, k) || tiene(CONTROL, k) || cabeza.k === 'c' && tiene(ENTRE, cabeza.n) && cabeza.a.length === 2)) {
        if (cabeza.n === ',') fallar(c.l, 'A la izquierda de `:-` va una sola cosa. Si son dos hechos, sepáralos con un punto.');
        if (cabeza.n === '-->') fallar(c.l, 'El signo `-->` existe en Prolog, pero este editor todavía no lo usa.');
        if (tiene(ENTRE, cabeza.n) && cabeza.a) fallar(c.l, 'Esta línea compara o calcula, pero no es un hecho ni una pregunta. Las preguntas empiezan por `?-`.');
        fallar(c.l, '`' + cabeza.n + '` ya existe en Prolog y no se puede cambiar. Usa otro nombre.');
      }
      if (!base[k] || (mio && !base[k].mio)) base[k] = { mio: mio, n: cabeza.n, cs: [] };
      base[k].cs.push({ x: x, cuerpo: !!cuerpo, l: c.l, primero: indice(cabeza) });
    }
    function indice(t) { // para descartar pronto las cláusulas que no pueden servir
      if (t.k !== 'c') return null;
      var x = ver(t.a[0]);
      return x.k === 'v' ? null : x.k === 'n' ? 'n' + x.v + x.real : x.k === 's' ? 's' + x.v : x.k + x.n + '/' + (x.a ? x.a.length : 0);
    }
    function desconocido(t, l) {
      var n = t.n, cuantos = t.k === 'c' ? t.a.length : 0;
      var datos = function (q) { return q === 1 ? '1 dato' : q + ' datos'; };
      if (tiene(DE_OTRO, n)) fallar(l, DE_OTRO[n]);
      var suyo = Object.keys(base).concat(Object.keys(DIRECTOS), Object.keys(CONTROL)).filter(function (k) { return k.replace(/\/\d+$/, '') === n && !(base[k] && base[k].mio); }).map(function (k) { return Number(k.split('/').pop()); });
      if (suyo.length && !/_$/.test(n)) fallar(l, 'A `' + n + '` se le ' + (Math.max.apply(null, suyo) === 1 ? 'da ' : 'dan ') + suyo.sort().filter(function (x, i) { return suyo.indexOf(x) === i; }).join(' o ') + (Math.max.apply(null, suyo) === 1 ? ' dato' : ' datos') + ', y aquí lleva ' + datos(cuantos) + '.');
      var otros = Object.keys(base).filter(function (k) { return base[k].mio; });
      var mismo = otros.filter(function (k) { return base[k].n === n; })[0];
      if (mismo) fallar(l, '`' + n + '` está en tu programa con ' + datos(Number(mismo.split('/').pop())) + ' entre paréntesis, y aquí lleva ' + datos(cuantos) + '.');
      if (DESPUES.indexOf(n) >= 0) fallar(l, '`' + n + '` existe en Prolog, pero este editor todavía no lo usa. En este nivel no te hace falta.');
      var cerca = otros.filter(function (k) { return parecido(base[k].n, n); })[0];
      fallar(l, 'No hay ningún hecho ni regla que se llame `' + n + '`' + (cuantos ? ' con ' + datos(cuantos) : '') + '.' + (cerca ? ' ¿Querías escribir `' + base[cerca].n + '`?' : ' Revisa que esté escrito igual que arriba.'), { nombre: n, datos: cuantos });
    }

    // Busca respuestas de una en una. Devuelve una función: true si hay otra respuesta, false si ya no quedan.
    // «sigue» es una lista enlazada de metas {t, l, corte, s}; cada alternativa guarda de dónde continuar.
    function buscar(meta, linea) {
      var inicio = huella.length;
      var puntos = [{ h: inicio, sigue: { t: meta, l: linea, corte: 0, s: null } }];
      return function () {
        siguiente: while (puntos.length) {
          var q = puntos.pop(), sigue;
          soltar(q.h);
          if (q.fin) continue;
          if (q.gen) { // alternativas que se van creando: cláusulas o between
            sigue = q.gen(q);
            if (!sigue) continue;
            if (sigue === FIN) sigue = null;
          } else sigue = q.sigue;
          while (sigue) {
            if (++pasos > MAX_PASOS) fallar(sigue.l, 'vueltas');
            var g = sigue, t = ver(g.t), l = t.l || g.l, s = g.s;
            if (t.k === 'v') fallar(l, 'Aquí hay una variable sola donde debería ir una pregunta.');
            if (t.k !== 'a' && t.k !== 'c') fallar(l, 'Aquí hay ' + (t.k === 'n' ? 'un número' : 'un texto') + ' donde debería ir una condición.');
            var a = t.a || [], k = clave(t);
            if (k === 'true/0') { sigue = s; continue; }
            if (k === 'fail/0' || k === 'false/0') continue siguiente;
            if (k === ',/2') { sigue = { t: a[0], l: l, corte: g.corte, s: { t: a[1], l: l, corte: g.corte, s: s } }; continue; }
            if (k === '!/0') { puntos.length = g.corte; sigue = s; continue; }
            if (k === ';/2') {
              var si = ver(a[0]);
              if (si.k === 'c' && si.n === '->' && si.a.length === 2) {
                puntos.push({ h: huella.length, sigue: { t: a[1], l: l, corte: g.corte, s: s } });
                var b1 = puntos.length - 1;
                puntos.push({ h: huella.length, fin: true });
                sigue = { t: si.a[0], l: l, corte: b1 + 1, s: { t: atomo('!'), l: l, corte: b1, s: { t: si.a[1], l: l, corte: g.corte, s: s } } };
              } else {
                puntos.push({ h: huella.length, sigue: { t: a[1], l: l, corte: g.corte, s: s } });
                sigue = { t: a[0], l: l, corte: g.corte, s: s };
              }
              continue;
            }
            if (k === '->/2') { var b2 = puntos.length; sigue = { t: a[0], l: l, corte: b2, s: { t: atomo('!'), l: l, corte: b2, s: { t: a[1], l: l, corte: g.corte, s: s } } }; continue; }
            if (k === '\\+/1' || k === 'not/1' && !base[k]) {
              var h = huella.length, hay = buscar(a[0], l)();
              soltar(h);
              if (hay) continue siguiente;
              sigue = s;
              continue;
            }
            if (t.n === 'call' && a.length) {
              var c0 = ver(a[0]);
              if (c0.k === 'v') fallar(l, (c0.n === '_' ? 'Aquí hace falta el nombre de una regla' : '`' + c0.n + '`, con mayúscula, es una variable sin valor') + '. El nombre de una regla empieza por minúscula.');
              if (a.length > 1 && c0.k !== 'a' && c0.k !== 'c' || c0.n === '[|]') fallar(l, 'Aquí hace falta el nombre de una regla, y hay `' + escribir(c0, true, 999) + '`.');
              if (a.length > 1) c0 = comp(c0.n, (c0.a || []).concat(a.slice(1)), l);
              sigue = { t: c0, l: l, corte: puntos.length, s: s };
              continue;
            }
            if (k === 'findall/3') {
              var hf = huella.length, otra = buscar(a[1], l), xs = [];
              while (otra()) { xs.push(copiar(a[0], new Map())); if (xs.length > 20000) fallar(l, 'vueltas'); }
              soltar(hf);
              if (!igualar(a[2], lista(xs))) continue siguiente;
              sigue = s;
              continue;
            }
            if (k === 'aggregate_all/3') {
              var que = ver(a[0]), tipo = clave(que);
              if (!/^(count\/0|(sum|max|min)\/1|(max|min)\/2|bag\/1|set\/1)$/.test(tipo)) fallar(l, '`aggregate_all` empieza por lo que quieres saber: `count`, `sum(X)`, `max(X)` o `min(X)`.');
              var ga = huella.length, mas = buscar(a[1], l), gs = [], res = null, con = null;
              while (mas()) {
                if (tipo === 'count/0') gs.push(1);
                else if (tipo === 'bag/1' || tipo === 'set/1') gs.push(copiar(que.a[0], new Map()));
                else {
                  var v1 = calcular(que.a[0], l);
                  if (que.n === 'sum') res = res ? calcular(comp('+', [res, v1]), l) : v1;
                  else if (!res || (que.n === 'max' ? v1.v > res.v : v1.v < res.v)) { res = v1; con = que.a[1] ? copiar(que.a[1], new Map()) : null; }
                }
                if (gs.length > 20000) fallar(l, 'vueltas');
              }
              soltar(ga);
              if (tipo === 'count/0') res = numero(gs.length);
              else if (tipo === 'bag/1') res = lista(gs);
              else if (tipo === 'set/1') res = lista(sinIguales(gs.sort(orden)));
              else if (que.n === 'sum') res = res || numero(0);
              if (!res) continue siguiente; // max y min de nada no contestan
              if (!igualar(a[2], con ? comp(que.n, [res, con]) : res)) continue siguiente;
              sigue = s;
              continue;
            }
            if (k === 'retract/1') {
              var rt = ver(a[0]), rr = rt.k === 'c' && rt.n === ':-' && rt.a.length === 2, rc = rr ? ver(rt.a[0]) : rt;
              if (rc.k !== 'a' && rc.k !== 'c') fallar(l, '`retract` necesita el hecho que hay que borrar.');
              sigue = quitar(puntos, cambiable(rc, l), rt, rr, s);
              if (!sigue) continue siguiente;
              if (sigue === FIN) sigue = null;
              continue;
            }
            if (k === 'forall/2') {
              var ha = huella.length, falla = buscar(comp(',', [a[0], comp('\\+', [a[1]], l)], l), l)();
              soltar(ha);
              if (falla) continue siguiente;
              sigue = s;
              continue;
            }
            if (k === 'between/3') {
              var tope = ver(a[1]), de = calcular(a[0], l), hasta = tope.k === 'a' && /^inf(inite)?$/.test(tope.n) ? numero(Infinity) : calcular(a[1], l);
              var cual = ver(a[2]);
              if (de.real || hasta.real || cual.k !== 'v' && (cual.k !== 'n' || cual.real)) fallar(l, '`between` es solo para números enteros.');
              sigue = entre(puntos, a[2], de.v, hasta.v, s);
              if (!sigue) continue siguiente;
              if (sigue === FIN) sigue = null;
              continue;
            }
            if (tiene(DIRECTOS, k) && !(base[k] && base[k].mio)) {
              if (!DIRECTOS[k](a, l)) continue siguiente;
              sigue = s;
              continue;
            }
            var pred = base[k];
            if (!pred) desconocido(t, l);
            sigue = clausulas(puntos, pred, t, l, s);
            if (!sigue) continue siguiente;
            if (sigue === FIN) sigue = null;
          }
          return true;
        }
        return false;
      };
    }
    var FIN = {};
    function entre(puntos, x, v, hasta, s) {
      function dar(q) {
        while (v <= hasta) {
          if (++pasos > MAX_PASOS) fallar(0, 'vueltas');
          var este = v++;
          if (v <= hasta) puntos.push({ h: huella.length, gen: dar });
          if (igualar(x, numero(este))) return s || FIN;
          if (v <= hasta) { soltar(puntos.pop().h); } else return null;
        }
        return null;
      }
      return dar();
    }
    function quitar(puntos, pred, t, regla, s) {
      var i = 0, cs = pred.cs;
      function dar() {
        while (i < cs.length) {
          var c = cs[i++], h = huella.length;
          if (++pasos > MAX_PASOS) fallar(0, 'vueltas');
          if (c.fuera || !regla && c.cuerpo) continue;
          var x = copiar(c.x, new Map());
          if (igualar(regla && !c.cuerpo ? comp(':-', [x, atomo('true')]) : x, t)) {
            borrar(pred, c);
            if (i < cs.length) puntos.push({ h: h, gen: dar });
            return s || FIN;
          }
          soltar(h);
        }
        return null;
      }
      return dar();
    }
    function clausulas(puntos, pred, meta, l, s) {
      var i = 0, cs = pred.cs, n = cs.length, ind = indice(meta);
      function dar() {
        while (i < n) {
          var c = cs[i++];
          if (++pasos > MAX_PASOS) fallar(l, 'vueltas');
          if (c.fuera || ind !== null && c.primero !== null && c.primero !== ind) continue;
          var hondo = puntos.length, h = huella.length;
          var queda = false;
          for (var j = i; j < n; j++) if (ind === null || cs[j].primero === null || cs[j].primero === ind) { queda = true; break; }
          if (queda) puntos.push({ h: h, gen: dar });
          var x = copiar(c.x, new Map());
          if (igualar(c.cuerpo ? x.a[0] : x, meta)) {
            if (!c.cuerpo) return s || FIN;
            return { t: x.a[1], l: pred.mio ? c.l : l, corte: hondo, s: s };
          }
          if (queda) puntos.pop();
          soltar(h);
        }
        return null;
      }
      return dar();
    }

    return {
      agregar: agregar,
      salida: salida,
      directo: function (k, a, l) { return DIRECTOS[k](a, l); },
      preguntar: function (meta, vars, l, solo) {
        pasos = copias = 0;
        var r = [], nombres = Object.keys(vars).filter(function (n) { return n[0] !== '_'; });
        var otra = buscar(meta, l);
        try {
          while (otra()) {
            var antes = largo, dicho = salida.splice(0).join('');
            if (r.length >= MAX_RESPUESTAS) { r.push('…'); break; }
            if (dicho) r.push(dicho.replace(/\n$/, ''));
            r.push(nombres.filter(function (n) { return ver(vars[n]).k !== 'v'; }).map(function (n) { return n + ' = ' + escribir(vars[n], true, 699); }).join(', ') || 'true');
            largo = antes + r[r.length - 1].length;
            if (largo > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto.');
            if (solo) break;
          }
        } catch (e) {
          if (e instanceof RangeError) e = new Aviso(l, 'vueltas');
          if (!(e instanceof Aviso)) throw e;
          if (e.mensaje === 'vueltas') e.mensaje = 'La búsqueda dio demasiadas vueltas y se detuvo. Suele pasar con una regla que se llama a sí misma sin acercarse nunca al final.';
          if (!e.linea) e.linea = l;
          var queda = salida.splice(0).join('');
          if (queda) r.push(queda.replace(/\n$/, ''));
          soltar(0);
          e.respuestas = r;
          throw e;
        }
        var resto = salida.splice(0).join('');
        if (resto) r.push(resto.replace(/\n$/, ''));
        soltar(0);
        if (!r.length || (resto && r.length === 1)) r.push('false');
        return r;
      }
    };
  }

  var biblioteca = null;
  // Un error dentro de la biblioteca se cuenta en la línea del alumno que la usó.
  function sinLinea(t) { t.l = 0; (t.a || []).forEach(sinLinea); }

  // extra: { agrega: 'hechos.', consultas: ['pregunta', …] }, para que el comprobador pregunte a las reglas del alumno.
  function correr(codigo, extra) {
    var r = { lineas: [], preguntas: 0, hechos: 0, respuestas: [], solas: [], error: null, preparado: false };
    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      var cs = leer(codigo), m = mundo(), dudas = [];
      if (!biblioteca) { biblioteca = leer(BIBLIOTECA); biblioteca.forEach(function (c) { sinLinea(c.x); }); }
      biblioteca.forEach(function (c) { m.agregar(c, false); });
      cs.concat(extra && extra.agrega ? leer(extra.agrega) : []).forEach(function (c) {
        if (c.x.k === 'c' && c.x.a.length === 1 && (c.x.n === '?-' || c.x.n === ':-')) {
          var o = c.x.a[0];
          if (o.k === 'c' && o.n === 'dynamic' && o.a.length === 1) m.directo('dynamic/1', o.a, c.l);
          else dudas.push(c);
        } else {
          m.agregar(c, true);
          r.hechos++;
          // Una variable que sale una sola vez en una regla suele ser una errata. Prolog también lo avisa.
          if (c.x.k === 'c' && c.x.n === ':-') c.solas.forEach(function (n) { r.solas.push({ nombre: n, linea: c.l }); });
        }
      });
      r.preparado = true;
      if (!extra) dudas.forEach(function (c) {
        var orden = c.x.n === ':-';
        if (!orden) { r.preguntas++; r.lineas.push(c.fuente); }
        try {
          var x = m.preguntar(c.x.a[0], c.vars, c.l, orden);
          if (orden) x = x.slice(0, -1);
          x.forEach(function (t) { t.split('\n').forEach(function (u) { r.lineas.push(u); }); });
        } catch (e) {
          if (e instanceof Aviso) (e.respuestas || []).forEach(function (t) { r.lineas.push(t); });
          throw e;
        }
      });
      ((extra && extra.consultas) || []).forEach(function (q) {
        var c = leer(q + ' .')[0];
        r.respuestas.push(m.preguntar(c.x, c.vars, c.l));
      });
    } catch (e) {
      if (!(e instanceof Aviso)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje, falta: e.falta };
    }
    return r;
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusProlog = api;
})(typeof self !== 'undefined' ? self : this);
