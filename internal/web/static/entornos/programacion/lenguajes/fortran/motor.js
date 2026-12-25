// Motor de Fortran: lee un programa pequeño, lo revisa entero como hace un compilador y después lo ejecuta en memoria.
// Entiende lo que se enseña en los niveles FTN: print, variables, cuentas, if, do y listas de números. No usa red ni eval.
// Se compara con gfortran en tests/entornos/programacion/fortran/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536, MAX_SALIDA = 20000, MAX_PASOS = 1000000, MAX_LISTA = 10000, MAX_ANIDADO = 100, MAX_ANCHO = 200;
  var INT_MAX = 2147483647, INT_MIN = -2147483648;
  var NOMBRES = { integer: 'un número entero', real: 'un número con decimales', double: 'un número con decimales', logical: 'verdadero o falso', character: 'un texto' };
  // Existen en Fortran y llegan en niveles siguientes.
  var DESPUES = ('subroutine function call module use contains read open close allocate allocatable deallocate type interface ' +
    'where forall select case return stop goto complex pointer target intent save data common format block associate external intrinsic').split(' ');
  // Se escriben así en otros lenguajes.
  var DE_OTRO = {
    printf: 'En Fortran, para mostrar algo se usa `print *, \'Hola\'`.', echo: 'En Fortran, para mostrar algo se usa `print *, \'Hola\'`.',
    display: 'En Fortran, para mostrar algo se usa `print *, \'Hola\'`.', puts: 'En Fortran, para mostrar algo se usa `print *, \'Hola\'`.',
    int: 'En Fortran, un número entero se declara con `integer :: edad`.', float: 'En Fortran, un número con decimales se declara con `real :: precio`.',
    string: 'En Fortran, un texto se declara con su largo: `character(len=10) :: nombre`.', char: 'En Fortran, un texto se declara con su largo: `character(len=10) :: nombre`.',
    let: 'En Fortran, una variable se crea con su tipo: `integer :: edad`.', var: 'En Fortran, una variable se crea con su tipo: `integer :: edad`.',
    for: 'En Fortran, el ciclo se escribe `do i = 1, 5` y termina en `end do`.', while: 'En Fortran se escribe `do while (condición)` y termina en `end do`.',
    elif: 'En Fortran se escribe `else if (condición) then`.', '#include': 'Eso es de C. Un programa de Fortran empieza con `program` y su nombre.'
  };

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  function fallar(l, mensaje) { throw new Aviso(l, mensaje); }
  function aBytes(s) { return Array.from(new TextEncoder().encode(s), function (b) { return String.fromCharCode(b); }).join(''); }
  function deBytes(s) { return new TextDecoder().decode(Uint8Array.from(s, function (c) { return c.charCodeAt(0); })); }
  function esNumero(t) { return t === 'integer' || t === 'real' || t === 'double'; }
  function repetir(c, n) { return n > 0 ? new Array(n + 1).join(c) : ''; }
  function izquierda(s, w) { return repetir(' ', w - s.length) + s; }

  // ---------- Palabras del programa, por instrucciones ----------

  var SIGNOS = ['::', '**', '==', '/=', '<=', '>=', '=>', '//', '&&', '||', '!=', '+=', '-=', '*=', '++', '--'];
  var PUNTOS = { eq: '==', ne: '/=', lt: '<', le: '<=', gt: '>', ge: '>=' };

  function instrucciones(codigo) {
    var out = [], act = [], l = 1, i = 0, sigue = false, m;
    function poner(t, v, x) { act.push({ t: t, v: v, l: l, x: x, i: i }); sigue = false; }
    function cerrar() { if (act.length) { act.push({ t: 'fin', v: 'el final de la línea', l: act[act.length - 1].l }); out.push(act); act = []; } }
    while (i < codigo.length) {
      var c = codigo[i], resto = codigo.slice(i, i + 200);
      if (c === '\n') { if (!sigue) cerrar(); l++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '!' && codigo[i + 1] !== '=') { while (i < codigo.length && codigo[i] !== '\n') i++; continue; }
      if (c === '&') {
        if (codigo[i + 1] === '&') fallar(l, 'En Fortran, «y» se escribe `.and.`.');
        if (sigue || !act.length) { i++; continue; } // el «&» que repite el corte al empezar la línea siguiente
        if (!/^&\s*(!.*)?(\n|$)/.test(codigo.slice(i))) fallar(l, 'El signo `&` va al final de la línea, cuando la instrucción sigue en la de abajo.');
        sigue = true; i++; continue;
      }
      if (c === ';') { cerrar(); i++; continue; }
      if (c === '"' || c === "'") {
        m = (c === '"' ? /^"((?:[^"\n]|"")*)"/ : /^'((?:[^'\n]|'')*)'/).exec(codigo.slice(i));
        if (!m) fallar(l, 'A este texto le falta la comilla `' + c + '` del final.');
        poner('texto', aBytes(m[1].split(c + c).join(c)));
        i += m[0].length; continue;
      }
      if (/[“”‘’«»]/.test(c)) fallar(l, 'Esas comillas son de un procesador de textos. En Fortran se usan las comillas rectas: `\'`.');
      m = /^\.([a-z]+)\./i.exec(resto);
      if (m) {
        var p = m[1].toLowerCase();
        if (p === 'true' || p === 'false') poner('logico', p === 'true');
        else if (tiene(PUNTOS, p)) poner('signo', PUNTOS[p]);
        else if (/^(and|or|not|eqv|neqv)$/.test(p)) poner('signo', '.' + p + '.');
        else fallar(l, 'No conozco `' + m[0] + '`. Entre puntos van `.and.`, `.or.`, `.not.`, `.true.` y `.false.`.');
        i += m[0].length; continue;
      }
      m = /^(\d+\.(?![a-z]+\.)\d*|\.\d+|\d+)([edED][+-]?\d+)?(_\d)?/i.exec(resto);
      if (m) {
        var tras = /^[A-Za-z_]\w*/.exec(resto.slice(m[0].length));
        if (tras) fallar(l, '`' + m[0] + tras[0] + '` no es un número ni un nombre. Un nombre no puede empezar por un número.');
        var doble = /d/i.test(m[2] || '') || m[3] === '_8', real = doble || /[.eE]/.test(m[1] + (m[2] || ''));
        var n = Number(m[1] + (m[2] || '').replace(/d/i, 'e'));
        if (!real && n > INT_MAX) fallar(l, 'El número `' + m[0] + '` no cabe en un `integer`, que llega hasta 2147483647.');
        if (real && !doble) n = Math.fround(n);
        if (!isFinite(n)) fallar(l, 'El número `' + m[0] + '` es demasiado grande.');
        poner('numero', n, doble ? 'double' : real ? 'real' : 'integer');
        i += m[0].length; continue;
      }
      m = /^[A-Za-z]\w*/.exec(codigo.slice(i));
      if (m) {
        if (/\p{L}/u.test(codigo[i + m[0].length] || '')) fallar(l, 'Los nombres en Fortran se escriben sin tildes ni ñ. Dentro de un texto, entre comillas, sí puedes usarlas.');
        poner('nombre', m[0].toLowerCase(), m[0]);
        i += m[0].length; continue;
      }
      if (/\p{L}/u.test(c)) fallar(l, 'Los nombres en Fortran se escriben sin tildes ni ñ. Dentro de un texto, entre comillas, sí puedes usarlas.');
      if (c === '#') fallar(l, /^#\s*include/.test(resto) ? DE_OTRO['#include'] : 'En Fortran, una nota empieza con `!`.');
      if (c === '/' && codigo[i + 1] === '/' && !act.length) fallar(l, 'En Fortran, una nota empieza con `!`.');
      var s = SIGNOS.filter(function (x) { return resto.indexOf(x) === 0; })[0] || c;
      // En «[1.0/2.0]» no hay lío; «(/ 1, 2 /)» es la forma antigua de los corchetes.
      if (resto.indexOf('(/') === 0 && resto[2] !== '=') { poner('signo', '['); i += 2; continue; }
      if (resto.indexOf('/)') === 0) { poner('signo', ']'); i += 2; continue; }
      if (s === '!=') fallar(l, 'En Fortran, «distinto de» se escribe `/=`.');
      if (s === '||') fallar(l, 'En Fortran, «o» se escribe `.or.`.');
      if (s === '+=' || s === '-=' || s === '*=') {
        var quien = act.length === 1 && act[0].t === 'nombre' ? act[0].x : 'total';
        fallar(l, 'En Fortran no existe `' + s + '`. Se escribe entero: `' + quien + ' = ' + quien + ' ' + s[0] + ' …`.');
      }
      if (s === '++' || s === '--') fallar(l, 'En Fortran no existe `' + s + '`. Se escribe `i = i ' + s[0] + ' 1`.');
      if (c === '{' || c === '}') fallar(l, 'En Fortran no se usan llaves. Cada bloque termina con su `end`: `end if`, `end do`.');
      if (c === '^') fallar(l, 'En Fortran, un exponente se escribe con dos asteriscos: `x**2`.');
      if (!/^[-+*/<>=:,()[\]%]/.test(s) || c === '%') fallar(l, c === '%' ? 'En Fortran, el resto de una división se saca con `mod(a, b)`.' : 'No esperaba el signo `' + c + '` aquí.');
      poner('signo', s);
      i += s.length;
    }
    cerrar();
    return out;
  }

  // ---------- De palabras a programa, revisando los tipos ----------

  // Las funciones que ya sabe: qué reciben y qué devuelven.
  var FUNCIONES = {
    sqrt: 'decimal', sin: 'decimal', cos: 'decimal', tan: 'decimal', exp: 'decimal', log: 'decimal', abs: 'numero',
    mod: 'dos', max: 'varios', min: 'varios', real: 'aReal', dble: 'aDoble', int: 'aEntero', nint: 'aEntero', floor: 'aEntero', ceiling: 'aEntero',
    sum: 'lista', product: 'lista', maxval: 'lista', minval: 'lista', size: 'cuantos', trim: 'texto', len: 'largo', len_trim: 'largo'
  };

  function analizar(codigo) {
    var filas = instrucciones(codigo), f = 0, t = [], p = 0, hondo = 0;
    var vars = Object.create(null), ninguna = false, guardando = false, nombre, ultima = 1;

    function abrir() { t = filas[f]; p = 0; ultima = t[0].l; }
    function ve() { return t[p]; }
    function es(v) { return t[p].t === 'signo' && t[p].v === v; }
    function esPalabra(v, k) { var x = t[p + (k || 0)]; return !!x && x.t === 'nombre' && x.v === v; }
    function come(v) { if (es(v)) { p++; return true; } return false; }
    function comePalabra(v) { if (esPalabra(v)) { p++; return true; } return false; }
    function dicho(x) { return x.t === 'fin' ? 'la línea termina' : 'hay `' + (x.t === 'texto' ? "'" + deBytes(x.v) + "'" : x.t === 'nombre' ? x.x : x.t === 'logico' ? '.' + x.v + '.' : x.v) + '`'; }
    function pide(v, por) { if (!come(v)) fallar(ve().l, por || 'Aquí falta `' + v + '`, y ' + dicho(ve()) + '.'); }
    function fin(por) { if (ve().t !== 'fin') fallar(ve().l, por || 'En esta línea sobra algo: ' + dicho(ve()) + '.'); }

    // --- Expresiones. Cada una sabe su tipo (t), si es una lista (n: cuántos) y su línea.
    var NIVELES = [['.eqv.', '.neqv.'], ['.or.'], ['.and.'], null, ['==', '/=', '<', '<=', '>', '>='], ['//'], ['+', '-'], ['*', '/']];
    function expr() {
      if (++hondo > MAX_ANIDADO) fallar(ve().l, 'Esta cuenta tiene demasiados paréntesis, uno dentro de otro.');
      var e = nivel(0); hondo--; return e;
    }
    function nivel(k) {
      if (k === NIVELES.length) return potencia();
      if (!NIVELES[k]) { // .not.
        if (es('.not.')) { var l0 = t[p++].l, x = nivel(k); if (x.t !== 'logical') fallar(l0, '`.not.` va delante de una condición.'); return { k: 'no', a: x, t: 'logical', n: x.n, l: l0 }; }
        return nivel(k + 1);
      }
      var a;
      if (k === 6 && (es('-') || es('+'))) { // el signo de delante
        var s = t[p++]; a = nivel(7);
        if (!esNumero(a.t)) fallar(s.l, 'El signo `' + s.v + '` va delante de un número.');
        if (s.v === '-') a = { k: 'menos', a: a, t: a.t, n: a.n, l: s.l };
      } else a = nivel(k + 1);
      while (ve().t === 'signo' && NIVELES[k].indexOf(ve().v) >= 0) {
        var o = t[p++];
        if (ve().t === 'fin') fallar(o.l, 'Después de `' + o.v + '` falta algo.');
        a = dos(o, a, (k === 6 || k === 7) && (es('-') || es('+')) ? signo() : nivel(k + 1));
        if (k === 4 && ve().t === 'signo' && NIVELES[4].indexOf(ve().v) >= 0) fallar(ve().l, 'No se pueden encadenar dos comparaciones. Une dos con `.and.`: `x > 1 .and. x < 9`.');
      }
      return a;
    }
    function signo() { var s = t[p++], a = potencia(); if (!esNumero(a.t)) fallar(s.l, 'El signo `' + s.v + '` va delante de un número.'); return s.v === '-' ? { k: 'menos', a: a, t: a.t, n: a.n, l: s.l } : a; }
    function potencia() {
      var a = dato();
      if (es('**')) { var o = t[p++]; return dos(o, a, es('-') || es('+') ? signo() : potencia()); }
      return a;
    }
    function cuantos(o, a, b) {
      if (a.n && b.n && a.n !== b.n) fallar(o.l, 'Las dos listas tienen que ser del mismo tamaño: una tiene ' + a.n + ' números y la otra ' + b.n + '.');
      return a.n || b.n || 0;
    }
    function dos(o, a, b) {
      var n = cuantos(o, a, b), v = o.v;
      if (/^\./.test(v)) {
        if (a.t !== 'logical' || b.t !== 'logical') fallar(o.l, 'A los dos lados de `' + v + '` va una condición completa, como `x > 5`.');
        return { k: 'dos', o: v, a: a, b: b, t: 'logical', n: n, l: o.l };
      }
      if (v === '//') {
        if (a.t !== 'character' || b.t !== 'character') fallar(o.l, '`//` une dos textos. Para dividir se usa `/`.');
        return { k: 'dos', o: v, a: a, b: b, t: 'character', n: n, l: o.l, largo: a.largo === null || b.largo === null ? null : a.largo + b.largo };
      }
      var compara = /^(==|\/=|[<>]=?)$/.test(v);
      if (compara && a.t === 'character' && b.t === 'character') return { k: 'dos', o: v, a: a, b: b, t: 'logical', n: n, l: o.l };
      if (compara && a.t === 'logical' && b.t === 'logical') fallar(o.l, 'Dos condiciones se comparan con `.eqv.`. Si `x` ya es verdadero o falso, basta con `if (x) then`.');
      if (!esNumero(a.t) || !esNumero(b.t)) {
        fallar(o.l, 'No se puede usar `' + v + '` con ' + NOMBRES[esNumero(a.t) ? b.t : a.t] + (esNumero(a.t) || esNumero(b.t) ? ' y un número.' : '.'));
      }
      var g = a.t === 'double' || b.t === 'double' ? 'double' : a.t === 'real' || b.t === 'real' ? 'real' : 'integer';
      return { k: 'dos', o: v, a: a, b: b, g: g, t: compara ? 'logical' : g, n: n, l: o.l };
    }
    function dato() {
      var x = ve();
      if (x.t === 'numero') {
        p++;
        if (ve().t === 'numero') fallar(ve().l, 'Entre `' + x.v + '` y `' + ve().v + '` falta un signo o una coma.');
        return { k: 'num', v: x.v, t: x.x, n: 0, l: x.l };
      }
      if (x.t === 'texto') { p++; return { k: 'num', v: x.v, t: 'character', n: 0, l: x.l, largo: x.v.length }; }
      if (x.t === 'logico') { p++; return { k: 'num', v: x.v, t: 'logical', n: 0, l: x.l }; }
      if (come('(')) { var e = expr(); pide(')', 'A esta cuenta le falta un paréntesis `)`, y ' + dicho(ve()) + '.'); return { k: 'par', a: e, t: e.t, n: e.n, l: x.l, largo: e.largo }; }
      if (come('[')) return lista(x);
      if (x.t === 'nombre') { p++; return deNombre(x); }
      if (x.v === ']') fallar(x.l, 'Este `]` no tiene su `[`, o antes sobra una coma.');
      if (x.v === '=') fallar(x.l, 'Aquí sobra un `=`. Para comparar se escribe `==`.');
      fallar(x.l, 'Aquí falta un número, un texto o una variable, y ' + dicho(x) + '.');
    }
    function lista(x) {
      var v = [];
      if (!es(']')) do v.push(expr()); while (come(','));
      pide(']', 'A esta lista le falta el corchete `]` del final, y ' + dicho(ve()) + '.');
      if (!v.length) fallar(x.l, 'Esta lista está vacía. Escribe los números entre los corchetes: `[1, 2, 3]`.');
      if (v.length > MAX_LISTA) fallar(x.l, 'Esta lista es demasiado larga para este editor.');
      v.forEach(function (e) {
        if (e.n) fallar(e.l, 'Este editor todavía no usa una lista dentro de otra.');
        if (e.t !== v[0].t) fallar(e.l, esNumero(e.t) && esNumero(v[0].t) ? 'En una lista, todos los números van igual: o todos con punto decimal (`1.0`) o ninguno.' : 'En una lista, todos los datos son del mismo tipo.');
        if (e.t === 'character' && e.largo !== v[0].largo) fallar(e.l, 'En una lista de textos, todos tienen el mismo largo. Completa los cortos con espacios.');
      });
      return { k: 'lista', v: v, t: v[0].t, n: v.length, l: x.l, largo: v[0].largo };
    }
    function variable(x) {
      if (vars[x.v]) return vars[x.v];
      if (tiene(DE_OTRO, x.v)) fallar(x.l, DE_OTRO[x.v]);
      if (DESPUES.indexOf(x.v) >= 0) fallar(x.l, '`' + x.x + '` existe en Fortran, pero este editor todavía no la usa. En este nivel no te hace falta.');
      if (ninguna) {
        var parecida = Object.keys(vars).filter(function (k) { return cerca(k, x.v); })[0];
        fallar(x.l, 'No hay ninguna variable llamada `' + x.x + '`.' + (parecida ? ' ¿Querías escribir `' + vars[parecida].escrito + '`?' : ' Declárala arriba, con su tipo: `integer` si es entera, `real` si lleva decimales.') + (guardando ? '' : ' Si es un texto, va entre comillas.'));
      }
      // Sin «implicit none», la primera letra decide: de la i a la n, entero; las demás, con decimales.
      return (vars[x.v] = { t: /^[i-n]/.test(x.v) ? 'integer' : 'real', n: 0, l: x.l, escrito: x.x, sola: true });
    }
    function cerca(a, b) { // una letra de más, de menos, cambiada o dos cruzadas
      if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
      var i = 0; while (i < a.length && a[i] === b[i]) i++;
      return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
        (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    }
    function deNombre(x) {
      if (es('(') && !vars[x.v]) {
        if (tiene(FUNCIONES, x.v)) return llamada(x);
        if (tiene(DE_OTRO, x.v)) fallar(x.l, DE_OTRO[x.v]);
        fallar(x.l, 'No conozco `' + x.x + '(…)`. Si es una lista, declárala arriba con su tamaño: `real :: ' + x.x + '(5)`.');
      }
      var v = variable(x);
      if (es('[')) fallar(x.l, 'La posición en una lista va entre paréntesis: `' + x.x + '(1)`.');
      if (!es('(')) return { k: 'var', v: x.v, t: v.t, n: v.n, l: x.l, largo: v.largo };
      if (!v.n) fallar(x.l, '`' + x.x + '` guarda un solo dato, no una lista. Entre un número y un paréntesis va un signo: `' + x.x + ' * (…)`.');
      p++;
      var a = es(':') ? null : expr(), tramo = come(':'), b = tramo && !es(')') ? expr() : null;
      if (es(',')) fallar(ve().l, 'Este editor todavía no usa tablas de filas y columnas. En este nivel cada lista tiene una sola fila.');
      pide(')', 'Después de la posición falta el paréntesis `)`, y ' + dicho(ve()) + '.');
      [a, b].forEach(function (e) { if (e && (e.t !== 'integer' || e.n)) fallar(e.l, 'La posición en una lista es un número entero: `' + x.x + '(1)` es el primero.'); });
      if (!tramo) return { k: 'uno', v: x.v, i: a, t: v.t, n: 0, l: x.l, largo: v.largo };
      var de = a ? constante(a) : 1, hasta = b ? constante(b) : v.n;
      if (de === null || hasta === null) fallar(x.l, 'En este editor, un tramo de la lista se escribe con números fijos: `' + x.x + '(2:4)`.');
      if (de < 1 || hasta > v.n || hasta < de) fallar(x.l, 'Ese tramo no cabe en `' + x.x + '`, que va del 1 al ' + v.n + '.');
      return { k: 'tramo', v: x.v, de: de, t: v.t, n: hasta - de + 1, l: x.l, largo: v.largo };
    }
    function constante(e) { try { var v = valor(e, null); return typeof v === 'number' ? v : null; } catch (x) { if (x instanceof Aviso) return null; throw x; } }
    function llamada(x) {
      var clase = FUNCIONES[x.v], a = [], nom = '`' + x.x + '`';
      p++;
      if (!es(')')) do a.push(expr()); while (come(','));
      pide(')', 'A ' + nom + ' le falta su paréntesis `)`, y ' + dicho(ve()) + '.');
      var q = a[0], pocos = { dos: 2, varios: 2 }[clase] || 1;
      if (a.length < pocos || (clase !== 'varios' && a.length > pocos)) fallar(x.l, nom + (pocos === 2 ? ' necesita dos números: `' + x.x + '(7, 2)`.' : ' necesita un solo dato entre los paréntesis.'));
      var de = { k: 'fun', f: x.v, a: a, l: x.l, t: q.t, n: q.n };
      if (clase === 'texto' || clase === 'largo') {
        if (q.t !== 'character') fallar(x.l, nom + ' trabaja con un texto, y aquí hay ' + NOMBRES[q.t] + '.');
        if (clase === 'largo') de.t = 'integer'; else de.largo = null;
        return de;
      }
      if (clase === 'lista' || clase === 'cuantos') {
        if (!q.n) fallar(x.l, nom + ' trabaja con una lista, y aquí hay un solo dato.');
        if (clase === 'cuantos') de.t = 'integer'; else if (!esNumero(q.t)) fallar(x.l, nom + ' trabaja con una lista de números.');
        de.n = 0; return de;
      }
      a.forEach(function (e) { if (!esNumero(e.t)) fallar(x.l, nom + ' trabaja con números, y aquí hay ' + NOMBRES[e.t] + '.'); });
      if (clase === 'decimal' && q.t === 'integer') fallar(x.l, nom + ' necesita un número con decimales. Si es fijo, ponle el punto: `' + x.x + '(16.0)`. Si es una variable, conviértela: `' + x.x + '(real(n))`.');
      if (clase === 'dos' || clase === 'varios') {
        a.forEach(function (e) { if (e.t !== q.t) fallar(x.l, 'En ' + nom + ', todos los números van igual: o todos enteros o todos con punto decimal.'); });
        a.forEach(function (e) { de.n = cuantos(x, de, e); });
      }
      if (clase === 'aReal') de.t = 'real'; if (clase === 'aDoble') de.t = 'double'; if (clase === 'aEntero') de.t = 'integer';
      return de;
    }

    // --- Declaraciones
    var TIPOS = ['integer', 'real', 'logical', 'character', 'double'];
    function esDeclaracion() {
      if (ve().t !== 'nombre' || TIPOS.indexOf(ve().v) < 0 || (t[p + 1].t === 'signo' && t[p + 1].v === '=')) return false;
      return true;
    }
    function declarar() {
      var x = t[p++], tipo = x.v, largo = 1, fija = false, dim = 0;
      if (tipo === 'double') { if (!comePalabra('precision')) fallar(x.l, 'Se escribe en dos palabras: `double precision :: x`.'); }
      else if (tipo === 'character') {
        if (come('(')) { if (comePalabra('len')) pide('='); if (es('*') || es(':')) fallar(x.l, 'Dile a `character` cuántas letras guarda: `character(len=10) :: nombre`.'); largo = fijo(expr(), 'El largo de un texto'); pide(')'); }
        else if (come('*')) largo = fijo(dato(), 'El largo de un texto');
      } else if (come('(')) {
        if (comePalabra('kind')) pide('=');
        var k = expr();
        if (k.v === 8 && tipo === 'real') tipo = 'double';
        else if (k.v !== 4) fallar(x.l, 'Este editor todavía no usa ese tamaño. Escribe solo `' + x.x + '`.');
        pide(')');
      }
      while (come(',')) {
        if (comePalabra('parameter')) fija = true;
        else if (comePalabra('dimension')) { pide('('); dim = tamano(); }
        else if (ve().t === 'nombre' && DESPUES.indexOf(ve().v) >= 0) variable(ve());
        else fallar(ve().l, 'Después de la coma puede ir `parameter`, para un dato que no cambia. Si estás creando la variable, pon `::` antes de su nombre.');
      }
      var dobles = come('::');
      if (es(':')) fallar(ve().l, 'Son dos veces dos puntos: `::`.');
      if (!dobles && fija) fallar(ve().l, 'Antes del nombre van `::`.');
      if (ve().t === 'fin') fallar(x.l, 'Falta el nombre de la variable: `' + x.x + ' :: edad`.');
      var sent = [];
      do {
        var q = ve();
        if (q.t !== 'nombre') fallar(q.l, 'Aquí va el nombre de una variable, y ' + dicho(q) + '.' + (q.t === 'numero' && sent.length ? ' Los decimales se escriben con punto, no con coma.' : ''));
        p++;
        if (q.v === nombre) fallar(q.l, 'El programa ya se llama `' + q.x + '`. Ponle otro nombre a la variable.');
        if (vars[q.v]) fallar(q.l, 'La variable `' + q.x + '` ya está declarada en la línea ' + vars[q.v].l + '.');
        var n = dim; if (come('(')) n = tamano();
        var v = { t: tipo, n: n, l: q.l, escrito: q.x, fija: fija, largo: tipo === 'character' ? largo : undefined }, ini = null;
        if (es('=')) {
          if (!dobles) fallar(q.l, 'Para dar un valor al declarar hacen falta los `::`: `' + x.x + ' :: ' + q.x + ' = …`.');
          p++; ini = expr(); encaja(q, v, ini); fijos(ini);
          v.conValor = true;
        } else if (fija) fallar(q.l, '`parameter` es para un dato que no cambia, así que necesita su valor aquí mismo: `' + q.x + ' = …`.');
        if (es('==')) fallar(ve().l, 'Para dar un valor se usa un solo `=`.');
        vars[q.v] = v;
        if (ini) { if (fija) v.valor = guardar(v, valor(ini, null), ini.t); sent.push({ k: 'pon', v: q.v, e: ini, l: q.l, ini: true }); }
      } while (come(','));
      if (ve().t !== 'fin') fallar(ve().l, ve().t === 'nombre' ? 'Entre dos variables va una coma.' : 'En esta línea sobra algo: ' + dicho(ve()) + '.');
      return sent;
    }
    function tamano() { var n = fijo(expr(), 'El tamaño de una lista'); if (es(',')) fallar(ve().l, 'Este editor todavía no usa tablas de filas y columnas. En este nivel cada lista tiene una sola fila.'); if (es(':')) fallar(ve().l, 'Escribe solo cuántos datos caben: `(5)`.'); pide(')'); return n; }
    function fijo(e, que) {
      var v = e.t === 'integer' && !e.n ? constante(e) : null;
      if (v === null || v < 1) fallar(e.l, que + ' es un número entero fijo, mayor que cero.');
      if (v > MAX_LISTA) fallar(e.l, que + ' es demasiado grande para este editor.');
      return v;
    }
    function fijos(e) { // el valor inicial no puede depender de otra variable
      if (e.k === 'var' || e.k === 'uno' || e.k === 'tramo') { if (!vars[e.v].fija) fallar(e.l, 'Al declarar solo se pueden poner valores fijos. Calcula esto más abajo, en su propia línea.'); if (e.i) fijos(e.i); }
      if (e.a && !Array.isArray(e.a)) fijos(e.a); if (e.b) fijos(e.b);
      (Array.isArray(e.a) ? e.a : e.k === 'lista' ? e.v : []).forEach(fijos);
    }
    function encaja(q, v, e) {
      if (e.n && !v.n) fallar(q.l, '`' + q.x + '` guarda un solo dato, y a la derecha hay una lista de ' + e.n + '.');
      if (e.n && e.n !== v.n) fallar(q.l, 'En `' + q.x + '` caben ' + v.n + ' datos, y a la derecha hay ' + e.n + '.');
      if (esNumero(v.t) !== esNumero(e.t) || (!esNumero(v.t) && v.t !== e.t)) {
        fallar(q.l, '`' + q.x + '` guarda ' + NOMBRES[v.t] + ', y a la derecha hay ' + NOMBRES[e.t] + '.' + (v.sola ? ' Declárala arriba con su tipo.' : ''));
      }
    }

    // --- Instrucciones
    function condicion(de) {
      pide('(', 'La condición de `' + de + '` va entre paréntesis: `' + de + ' (x > 5)`.');
      var c = expr();
      if (es('=')) fallar(ve().l, 'Para comparar se usan dos iguales: `==`. Uno solo guarda un valor.');
      pide(')', 'A la condición le falta su paréntesis `)`, y ' + dicho(ve()) + '.');
      if (c.t === 'logical' && c.n) fallar(c.l, 'Aquí se pregunta por la lista entera. Un `if` mira un dato cada vez, con su posición: `lista(i) > 5`.');
      if (c.t !== 'logical') fallar(c.l, 'Entre los paréntesis va una condición, como `x > 5`.');
      return c;
    }
    function mostrar() {
      var x = t[p++], fmt = null;
      if (x.v === 'write') {
        pide('(', 'Se escribe `write (*, *)`.'); pide('*'); pide(',', 'Se escribe `write (*, *)`, con dos asteriscos.');
        if (!come('*')) fmt = formato();
        pide(')');
      } else {
        if (es('(')) fallar(x.l, 'En Fortran, `print` no lleva paréntesis: `print *, \'Hola\'`.');
        if (!come('*')) {
          if (ve().t === 'fin') fallar(x.l, 'Después de `print` van un asterisco y una coma: `print *, \'Hola\'`.');
          if (ve().t !== 'texto' || !/^\s*\(/.test(ve().v)) fallar(x.l, 'Después de `print` van un asterisco y una coma: `print *, \'Hola\'`.');
          fmt = formato();
        }
        if (ve().t !== 'fin') pide(',', 'Después de `print ' + (fmt ? 'y el formato' : '*') + '` va una coma: `print *, \'Hola\'`.');
        else return { k: 'print', v: [], f: fmt, l: x.l };
        if (ve().t === 'fin') fallar(x.l, 'Después de la coma falta lo que quieres mostrar.');
      }
      var v = [];
      if (ve().t !== 'fin') {
        do v.push(expr()); while (come(','));
        if (ve().t === 'texto' || ve().t === 'nombre' || ve().t === 'numero') fallar(ve().l, 'Entre las cosas que muestras va una coma. Falta una antes de ' + dicho(ve()).replace('hay ', '') + '.');
        if (es('=')) fallar(ve().l, '`print` muestra datos, no los guarda. Haz la cuenta en otra línea.');
        fin();
      }
      return { k: 'print', v: v, f: fmt, l: x.l };
    }
    function formato() { var x = ve(); if (x.t !== 'texto') fallar(x.l, 'El formato va entre comillas: `\'(a, f6.2)\'`.'); p++; return leerFormato(x.v, x.l); }

    // Un bloque termina en una línea de cierre, que se queda sin leer.
    function bloque(de, abierto, ciclo) {
      var s = [];
      if (++hondo > MAX_ANIDADO) fallar(abierto, 'Hay demasiados bloques, uno dentro de otro.');
      while (f < filas.length) {
        abrir();
        var x = ve();
        if (x.t === 'nombre' && t[1].v !== '=' && (/^end(if|do|program)?$/.test(x.v) || (x.v === 'else' || x.v === 'elseif'))) { hondo--; return s; }
        s.push.apply(s, linea(de, ciclo));
        f++;
      }
      if (de === 'program') fallar(ultima, 'Al programa le falta su última línea: `end program ' + vars_nombre + '`.');
      fallar(abierto, 'A este `' + de + '` le falta su `end ' + de + '`, que es lo que lo cierra.');
    }
    var vars_nombre, empezo = false;
    function cierra(que, abierto) { // «end if» o «endif»
      var x = ve();
      if (x.v === 'end' + que) { p++; } else if (x.v === 'end' && esPalabra(que, 1)) { p += 2; } else {
        fallar(x.l, 'Aquí se cierra otra cosa, pero el `' + que + '` de la línea ' + abierto + ' sigue abierto. Le falta su `end ' + que + '`.');
      }
      fin();
    }
    function linea(de, ciclo) {
      var x = ve();
      if (x.t !== 'nombre') fallar(x.l, x.t === 'texto' ? 'Un texto solo no hace nada. Para mostrarlo: `print *, \'…\'`.' : 'Una instrucción no puede empezar así: ' + dicho(x) + '.');
      var sig = t[1], asigna = sig.t === 'signo' && (sig.v === '=' || (sig.v === '(' && vars[x.v]));
      if (!asigna) {
        if (x.v === 'program') fallar(x.l, 'Solo puede haber una línea `program`, la primera.');
        if (x.v === 'implicit') {
          p++;
          if (!comePalabra('none')) fallar(x.l, 'Se escribe `implicit none`.');
          fin(); if (empezo || Object.keys(vars).length) fallar(x.l, '`implicit none` va justo después de la línea `program`, antes de las variables.');
          ninguna = true; return [];
        }
        if (esDeclaracion()) {
          if (de !== 'program' || empezo) fallar(x.l, 'Las variables se declaran arriba, antes de la primera instrucción. Sube esta línea.');
          return declarar();
        }
        empezo = true;
        if (x.v === 'print' || x.v === 'write') return [mostrar()];
        if (x.v === 'if') return [si(ciclo)];
        if (x.v === 'do') return [repite()];
        if (x.v === 'exit' || x.v === 'cycle') {
          p++; fin(); if (!ciclo) fallar(x.l, '`' + x.x + '` solo se usa dentro de un `do`.');
          return [{ k: x.v, l: x.l }];
        }
        if (x.v === 'stop' && sig.t === 'fin') return [{ k: 'stop', l: x.l }];
        if (x.v === 'continue' && sig.t === 'fin') return [];
        if (x.v === 'then') fallar(x.l, '`then` va al final de la línea del `if`.');
        if (tiene(DE_OTRO, x.v)) fallar(x.l, DE_OTRO[x.v]);
        if (DESPUES.indexOf(x.v) >= 0) variable(x);
        if (cerca(x.v, 'print')) fallar(x.l, 'No conozco `' + x.x + '`. ¿Querías escribir `print`?');
        if (sig.v === '==') fallar(x.l, 'Para guardar un valor se usa un solo `=`.');
        if (sig.v === '::') fallar(x.l, 'No existe el tipo `' + x.x + '`. Los que usamos son `integer`, `real`, `logical` y `character`.');
        if (vars[x.v]) fallar(x.l, sig.t === 'fin' ? 'Esta línea nombra a `' + x.x + '`, pero no hace nada con ella.' : 'Después de `' + x.x + '` esperaba un `=`, y ' + (p = 1, dicho(ve())) + '.');
        fallar(x.l, 'No conozco la instrucción `' + x.x + '`.');
      }
      empezo = true;
      return [guarda()];
    }
    function guarda() {
      var x = t[p++], d;
      if (tiene(FUNCIONES, x.v) && es('(') && !vars[x.v]) fallar(x.l, 'A la izquierda del `=` va una variable.');
      guardando = true; variable(x); guardando = false;
      d = deNombre(x);
      if (vars[x.v].fija) fallar(x.l, '`' + x.x + '` es un `parameter`: su valor no puede cambiar.');
      if (es('==')) fallar(x.l, 'Para guardar un valor se usa un solo `=`.');
      pide('=', 'Después de `' + x.x + '` falta el `=`.');
      if (ve().t === 'fin') fallar(x.l, 'Después del `=` falta el valor.');
      var e = expr();
      if (es('=')) fallar(ve().l, 'Solo se puede guardar en una variable por línea.');
      if (es(',') && t[p + 1].t === 'numero') fallar(ve().l, 'Los decimales se escriben con punto, no con coma.');
      if (ve().t === 'nombre' || ve().t === 'numero' || es('(')) fallar(ve().l, 'Aquí falta un signo: ' + dicho(ve()) + ' justo después de otro dato. Para multiplicar se usa `*`.');
      fin();
      encaja(x, { t: d.t, n: d.n, sola: vars[x.v].sola }, e);
      return { k: 'pon', v: x.v, i: d.k === 'uno' ? d.i : null, de: d.k === 'tramo' ? d.de : 1, n: d.n, e: e, l: x.l };
    }
    function si(ciclo) {
      var x = t[p++], ramas = [], c = condicion('if');
      if (!comePalabra('then')) {
        if (ve().t === 'fin') fallar(x.l, 'Después de la condición falta `then`: `if (x > 5) then`.');
        var q = ve();
        if (/^(if|do|end|else|integer|real)$/.test(q.v)) fallar(q.l, 'En un `if` de una sola línea va una instrucción sencilla. Si no, usa `then` y `end if`.');
        t = t.slice(p); p = 0;
        return { k: 'si', r: [{ c: c, s: linea('if', ciclo) }], l: x.l };
      }
      if (ve().t !== 'fin') fallar(ve().l, 'Después de `then` se pasa a la línea siguiente.');
      f++;
      ramas.push({ c: c, s: bloque('if', x.l, ciclo) });
      for (;;) {
        var y = ve(), otro = y.v === 'elseif' || (y.v === 'else' && esPalabra('if', 1));
        if (y.v !== 'else' && y.v !== 'elseif') break;
        if (ramas[ramas.length - 1].c === null) fallar(y.l, 'Después de `else` ya solo puede ir `end if`.');
        p += y.v === 'elseif' ? 1 : otro ? 2 : 1;
        c = null;
        if (otro) { c = condicion('else if'); if (!comePalabra('then')) fallar(y.l, 'Después de la condición falta `then`: `else if (x > 5) then`.'); }
        else if (es('(')) fallar(y.l, '`else` no lleva condición. Si quieres preguntar otra cosa: `else if (…) then`.');
        fin(); f++;
        ramas.push({ c: c, s: bloque('if', x.l, ciclo) });
      }
      cierra('if', x.l);
      return { k: 'si', r: ramas, l: x.l };
    }
    function repite() {
      var x = t[p++], nodo;
      if (comePalabra('while')) { nodo = { k: 'mientras', c: condicion('do while'), l: x.l }; fin(); }
      else if (ve().t === 'fin') nodo = { k: 'mientras', c: { k: 'num', v: true, t: 'logical', n: 0 }, l: x.l };
      else {
        var v = ve();
        if (v.t !== 'nombre') fallar(x.l, 'Un ciclo se escribe así: `do i = 1, 5`.');
        p++;
        var d = variable(v);
        if (d.t !== 'integer' || d.n) fallar(v.l, 'La variable que cuenta en un `do` es un número entero: `integer :: ' + v.x + '`.');
        if (d.fija) fallar(v.l, '`' + v.x + '` es un `parameter`: su valor no puede cambiar.');
        pide('=', 'Un ciclo se escribe así: `do ' + v.x + ' = 1, 5`.');
        var r = [expr()];
        if (!es(',')) fallar(x.l, 'Falta hasta dónde cuenta: `do ' + v.x + ' = 1, 5`. Los dos números van separados por una coma.');
        while (come(',')) r.push(expr());
        fin(); if (r.length > 3) fallar(x.l, 'Un `do` lleva como mucho tres números: desde, hasta y de cuánto en cuánto.');
        r.forEach(function (e) { if (e.t !== 'integer' || e.n) fallar(e.l, 'Un `do` cuenta con números enteros.'); });
        nodo = { k: 'do', v: v.v, r: r, l: x.l };
      }
      f++;
      nodo.s = bloque('do', x.l, true);
      cierra('do', x.l);
      return nodo;
    }

    // --- El programa entero
    if (!filas.length) fallar(1, 'Todavía no hay nada que ejecutar. Empieza por `program`, como en el ejemplo.');
    abrir();
    var x0 = ve();
    if (!esPalabra('program')) fallar(x0.l, x0.t === 'nombre' && tiene(DE_OTRO, x0.v) ? DE_OTRO[x0.v] : 'Un programa de Fortran empieza con la palabra `program` y su nombre: `program saludo`.');
    p++;
    if (ve().t !== 'nombre') fallar(x0.l, 'Después de `program` va el nombre del programa: `program saludo`.');
    nombre = ve().v; vars_nombre = ve().x; p++; fin('El nombre del programa es una sola palabra, sin espacios ni guiones.'); f++;
    var cuerpo = bloque('program', x0.l, false), y = ve();
    if (/^else/.test(y.v)) fallar(y.l, 'Este `else` no tiene su `if`.');
    if (/^end(if|do)$/.test(y.v) || (y.v === 'end' && (esPalabra('if', 1) || esPalabra('do', 1)))) fallar(y.l, 'Este cierre sobra: no hay ningún `' + (/do/.test(y.v + (t[1].v || '')) ? 'do' : 'if') + '` abierto.');
    p++;
    if (y.v === 'end' && ve().t !== 'fin' && !comePalabra('program')) fallar(y.l, 'El programa termina con `end program ' + vars_nombre + '`.');
    if (ve().t === 'nombre') { if (ve().v !== nombre) fallar(y.l, 'El programa se llama `' + vars_nombre + '`, y aquí dice `' + ve().x + '`. Los dos nombres tienen que ser iguales.'); p++; }
    fin();
    if (f + 1 < filas.length) fallar(filas[f + 1][0].l, 'Después de `end program` ya no va nada.');
    return { s: cuerpo, vars: vars };
  }

  // ---------- Cuentas ----------

  function entero(v, l) {
    if (v > INT_MAX || v < INT_MIN || v !== v) fallar(l, 'El resultado no cabe en un `integer`, que llega hasta 2147483647.');
    return v + 0 || 0;
  }
  function potenciaEntera(a, n, red) { // multiplica paso a paso, como hace Fortran con un exponente entero
    var m = Math.abs(n), r = m % 2 ? a : 1;
    while ((m = Math.floor(m / 2))) { a = red(a * a); if (m % 2) r = red(r * a); }
    return n < 0 ? red(1 / r) : r;
  }
  function cuenta(e, a, b) {
    var o = e.o, l = e.l, g = e.g;
    switch (o) {
      case '.and.': return a && b; case '.or.': return a || b; case '.eqv.': return a === b; case '.neqv.': return a !== b;
      case '//': return a + b;
    }
    if (typeof a === 'string') { var w = Math.max(a.length, b.length); a += repetir(' ', w - a.length); b += repetir(' ', w - b.length); }
    else if (g === 'real') { a = Math.fround(a); b = e.b.t === 'integer' && o === '**' ? b : Math.fround(b); }
    switch (o) {
      case '==': return a === b; case '/=': return a !== b; case '<': return a < b; case '<=': return a <= b; case '>': return a > b; case '>=': return a >= b;
    }
    var red = g === 'real' ? Math.fround : function (v) { return v; }, r;
    if (o === '/' && b === 0) fallar(l, 'Aquí se divide por cero, y eso no se puede calcular.');
    if (g === 'integer') {
      if (o === '**') {
        if (b < 0) { if (a === 0) fallar(l, 'Aquí se divide por cero, y eso no se puede calcular.'); return a === 1 ? 1 : a === -1 ? (b % 2 ? -1 : 1) : 0; }
        return entero(Math.pow(a, b), l);
      }
      return entero(o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : Math.trunc(a / b), l);
    }
    if (o === '**') r = e.b.t === 'integer' ? potenciaEntera(a, b, red) : red(Math.pow(a, b));
    else r = red(o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : a / b);
    return decimal(r, l);
  }
  function decimal(r, l) {
    if (r !== r) fallar(l, 'Esta cuenta no tiene resultado: por ejemplo, la raíz de un número negativo.');
    if (!isFinite(r)) fallar(l, 'El resultado de esta cuenta es demasiado grande.');
    return r;
  }
  function convertir(v, a, de, l) {
    if (a === 'integer' && de !== 'integer') return entero(Math.trunc(v), l);
    if (a === 'real' && de !== 'real') return decimal(Math.fround(v), l);
    return v;
  }
  function cerca2(v) { return v < 0 ? -Math.floor(-v + 0.5) : Math.floor(v + 0.5); }
  function funcion(e, a) {
    var q = e.a[0], v = a[0], l = e.l;
    switch (e.f) {
      case 'trim': return v.replace(/ +$/, ''); case 'len': return v.length; case 'len_trim': return v.replace(/ +$/, '').length;
      case 'size': return v.length;
      case 'sum': case 'product':
        return v.reduce(function (s, x) { var r = e.f === 'sum' ? s + x : s * x; return e.t === 'integer' ? entero(r, l) : decimal(e.t === 'real' ? Math.fround(r) : r, l); }, e.f === 'sum' ? 0 : 1);
      case 'maxval': return v.reduce(function (s, x) { return Math.max(s, x); }); case 'minval': return v.reduce(function (s, x) { return Math.min(s, x); });
      case 'abs': return e.t === 'integer' ? entero(Math.abs(v), l) : Math.abs(v);
      case 'max': return Math.max.apply(null, a); case 'min': return Math.min.apply(null, a);
      case 'mod': if (a[1] === 0) fallar(l, 'Aquí se divide por cero, y eso no se puede calcular.'); return e.t === 'integer' ? v % a[1] || 0 : v % a[1];
      case 'real': return convertir(v, 'real', q.t, l); case 'dble': return v;
      case 'int': return entero(Math.trunc(v), l); case 'nint': return entero(cerca2(v), l);
      case 'floor': return entero(Math.floor(v), l); case 'ceiling': return entero(Math.ceil(v), l);
    }
    if (e.f === 'log' && v === 0) fallar(l, 'El logaritmo de cero no existe.');
    var r = Math[e.f](v);
    return decimal(e.t === 'real' ? Math.fround(r) : r, l);
  }
  // Una cuenta con listas se hace número a número.
  function porCada(n, partes, hacer) {
    if (!n) return hacer(partes);
    var out = new Array(n);
    for (var i = 0; i < n; i++) out[i] = hacer(partes.map(function (q) { return Array.isArray(q) ? q[i] : q; })); // eslint-disable-line no-loop-func
    return out;
  }
  function valor(e, m) {
    switch (e.k) {
      case 'num': return e.v;
      case 'par': return valor(e.a, m);
      case 'lista': return e.v.map(function (x) { return valor(x, m); });
      case 'var': case 'uno': case 'tramo': return leer(e, m);
      case 'menos': return porCada(e.n, [valor(e.a, m)], function (a) { return e.t === 'integer' ? entero(-a[0], e.l) : -a[0]; });
      case 'no': return porCada(e.n, [valor(e.a, m)], function (a) { return !a[0]; });
      case 'dos':
        if (m) m.paso(e.n || 1, e.l);
        return porCada(e.n, [valor(e.a, m), valor(e.b, m)], function (a) { return cuenta(e, a[0], a[1]); });
    }
    var a = e.a.map(function (x) { return valor(x, m); });
    if (m) m.paso(Array.isArray(a[0]) ? a[0].length : 1, e.l);
    return /^(lista|cuantos)$/.test(FUNCIONES[e.f]) ? funcion(e, a) : porCada(e.n, a, function (x) { return funcion(e, x); });
  }
  function leer(e, m) {
    if (!m) fallar(e.l, 'Aquí va un número fijo.');
    var v = m.vars[e.v], d = v.valor;
    if (e.k === 'uno') { var i = posicion(e, v, valor(e.i, m)); if (d === undefined || d[i] === undefined) sinValor(e, v, i + 1); return d[i]; }
    if (d === undefined) sinValor(e, v);
    if (e.k === 'tramo') d = d.slice(e.de - 1, e.de - 1 + e.n);
    if (e.n) for (var k = 0; k < d.length; k++) if (d[k] === undefined) sinValor(e, v, k + (e.de || 1));
    return d;
  }
  function posicion(e, v, i) {
    if (i < 1 || i > v.n) {
      fallar(e.l, 'La lista `' + v.escrito + '` va del 1 al ' + v.n + ', y aquí se pide la posición ' + i + '.' + (i === 0 ? ' En Fortran, el primero es el 1.' : ''));
    }
    return i - 1;
  }
  function sinValor(e, v, i) {
    var q = v.escrito + (i ? '(' + i + ')' : '');
    fallar(e.l, 'Aquí se usa `' + q + '`, pero todavía no tiene ningún valor.' + (v.sola ? ' No está declarada arriba: revisa si el nombre está bien escrito, y añade `implicit none` para que Fortran te avise.' : ''));
  }
  function guardar(v, d, de, l) {
    function uno(x) {
      if (v.t !== 'character') return convertir(x, v.t, de, l);
      return x.length > v.largo ? x.slice(0, v.largo) : x + repetir(' ', v.largo - x.length);
    }
    if (!v.n) return uno(d);
    var out = new Array(v.n);
    for (var i = 0; i < v.n; i++) out[i] = uno(Array.isArray(d) ? d[i] : d);
    return out;
  }

  // ---------- Cómo se ven los datos ----------

  // Redondea un texto de cifras exactas a n cifras; el empate va a la cifra par, como en gfortran.
  function redondear(cifras, n) {
    var resto = cifras.slice(n), a = cifras.slice(0, n), sube = resto[0] > '5' || (resto[0] === '5' && (/[1-9]/.test(resto.slice(1)) || (n > 0 && +a[n - 1] % 2 === 1)));
    if (!sube) return a;
    var i = n - 1, d = a.split('');
    while (i >= 0 && d[i] === '9') d[i--] = '0';
    if (i < 0) d.unshift('1'); else d[i] = String(+d[i] + 1);
    return d.join('');
  }
  function fijoCon(v, d) { // v ≥ 0, con d decimales
    if (v >= 1e21) return BigInt(v).toString() + '.' + repetir('0', d);
    var s = v.toFixed(100).split('.'), ent = s[0], q = redondear(ent + s[1], ent.length + d);
    return q.slice(0, q.length - d) + '.' + (d ? q.slice(-d) : '');
  }
  function conExponente(v, d) { // una cifra, punto y d más
    if (v === 0) return { c: repetir('0', d + 1), e: 0 };
    var m = /^(\d)\.(\d+)e([+-]\d+)$/.exec(v.toExponential(100)), q = redondear(m[1] + m[2], d + 1), e = +m[3];
    if (q.length > d + 1) { q = q.slice(0, d + 1); e++; }
    return { c: q, e: e };
  }
  function negativo(v) { return v < 0 || (v === 0 && 1 / v < 0); }
  function libre(v, t) { // como lo enseña «print *»
    if (t === 'character') return v;
    if (t === 'logical') return v ? 'T' : 'F';
    if (t === 'integer') return izquierda(String(v), 11);
    var cifras = t === 'real' ? 9 : 17, ancho = t === 'real' ? 16 : 25, a = Math.abs(v), sg = negativo(v) ? '-' : '';
    var q = conExponente(a, cifras - 1);
    if (a !== 0 && (q.e < -1 || q.e >= cifras)) return izquierda(sg + q.c[0] + '.' + q.c.slice(1) + 'E' + (q.e < 0 ? '-' : '+') + ('00' + Math.abs(q.e)).slice(t === 'real' ? -2 : -3), ancho);
    var s = a === 0 ? '0.' + repetir('0', cifras - 1) : q.e < 0 ? '0.' + q.c : q.c.slice(0, q.e + 1) + '.' + q.c.slice(q.e + 1);
    return izquierda(sg + s, ancho - (t === 'real' ? 4 : 5)) + repetir(' ', t === 'real' ? 4 : 5);
  }
  function leerFormato(s, l) {
    var i = 0;
    function mal(por) { fallar(l, por || 'No entiendo este formato: `' + deBytes(s) + '`. Un ejemplo: `\'(a, f6.2)\'`.'); }
    function nada() { while (s[i] === ' ') i++; }
    function numero() { nada(); var m = /^\d+/.exec(s.slice(i)); if (!m) return null; i += m[0].length; if (+m[0] > MAX_ANCHO) mal('Ese ancho es demasiado grande para este editor.'); return +m[0]; }
    function grupo(h) {
      var out = [];
      if (h > 5) mal();
      i++;
      for (;;) {
        nada();
        if (i >= s.length) mal('Al formato le falta su paréntesis `)`.');
        if (s[i] === ')') { i++; return out; }
        if (s[i] === ',') { i++; continue; }
        if (s[i] === '/') { out.push({ d: '/' }); i++; continue; }
        if (s[i] === "'" || s[i] === '"') { var q = s.indexOf(s[i], i + 1); if (q < 0) mal(); out.push({ d: 'lit', v: s.slice(i + 1, q) }); i = q + 1; continue; }
        var n = numero(), c = (s[i] || '').toLowerCase();
        nada(); c = (s[i] || '').toLowerCase();
        if (c === '(') { out.push({ d: 'grupo', r: n || 1, v: grupo(h + 1) }); continue; }
        if (c === 'x') { i++; out.push({ d: 'x', w: n || 1 }); continue; }
        var es2 = /^es/i.test(s.slice(i));
        if (!/^[aifl]$/.test(c) && !es2) mal(/^[eg]$/.test(c) ? 'Este editor todavía no usa `' + c + '` en un formato. Prueba con `f8.2`.' : null);
        i += es2 ? 2 : 1;
        var w = numero(), dec = null;
        if (s[i] === '.') { i++; dec = numero(); if (dec === null) mal(); }
        if (c === 'f' && (w === null || dec === null)) mal('En un formato, `f` lleva el ancho total y los decimales: `f6.2`.');
        if (es2 && (!w || dec === null)) mal('En un formato, `es` lleva el ancho total y los decimales: `es10.3`.');
        if ((c === 'i' || c === 'l') && w === null) mal('En un formato, `' + c + '` lleva el ancho: `' + c + '5`.');
        out.push({ d: es2 ? 'es' : c, w: w, p: dec, r: n || 1 });
      }
    }
    nada();
    var g = grupo(0); nada();
    if (i < s.length) mal();
    return g;
  }
  function conFormato(g, datos, l) {
    var out = '', hueco = 0, k = 0, usado = false, tope = 0, FIN = {};
    function mete(s) { out += repetir(' ', hueco) + s; hueco = 0; }
    function campo(x, q) {
      var v = q.v, w = x.w, s, tipo = NOMBRES[q.t], a = { a: 'textos', i: 'números enteros', f: 'números con decimales', es: 'números con decimales', l: 'verdadero o falso' }[x.d];
      if ((x.d === 'a') !== (q.t === 'character') || (x.d === 'i') !== (q.t === 'integer') || (x.d === 'l') !== (q.t === 'logical')) fallar(l, 'En el formato, `' + x.d + '` es para ' + a + ', y ahí le toca ' + tipo + '.');
      if (x.d === 'a') return w === null ? v : v.length > w ? v.slice(0, w) : izquierda(v, w);
      if (x.d === 'l') return izquierda(v ? 'T' : 'F', w);
      if (x.d === 'i') { s = String(Math.abs(v)); if (x.p !== null) s = repetir('0', x.p - s.length) + s; s = (v < 0 ? '-' : '') + s; }
      else if (x.d === 'es') { var e = conExponente(Math.abs(v), x.p), z = Math.abs(e.e); s = (negativo(v) ? '-' : '') + e.c[0] + '.' + e.c.slice(1) + (z > 99 ? '' : 'E') + (e.e < 0 ? '-' : '+') + (z < 10 ? '0' + z : z); }
      else {
        s = fijoCon(Math.abs(v), x.p);
        var sg = negativo(v) ? '-' : '';
        if (s[0] === '0' && s[1] === '.' && x.p > 0 && (w === 0 || (sg + s).length > w)) s = s.slice(1);
        s = sg + s;
      }
      return w === 0 ? s : s.length > w ? repetir('*', w) : izquierda(s, w);
    }
    function pasa(items) {
      for (var i = 0; i < items.length; i++) {
        var x = items[i], r;
        if (x.d === 'lit') mete(x.v);
        else if (x.d === 'x') hueco += x.w;
        else if (x.d === '/') { out += '\n'; hueco = 0; }
        else for (r = 0; r < x.r; r++) {
          if (++tope > MAX_PASOS) fallar(l, 'Este formato repite demasiado.');
          if (x.d === 'grupo') { pasa(x.v); continue; }
          if (k >= datos.length) throw FIN;
          usado = true; mete(campo(x, datos[k++]));
        }
      }
    }
    try {
      pasa(g);
      // Si quedan datos, se repite desde el último grupo, en otra línea.
      var ult = g.length - 1; while (ult >= 0 && g[ult].d !== 'grupo') ult--;
      while (k < datos.length) { if (!usado) fallar(l, 'Este formato no tiene sitio para los datos: usa `a`, `i5` o `f6.2`.'); usado = false; out += '\n'; hueco = 0; pasa(ult < 0 ? g : g.slice(ult)); }
    } catch (x) { if (x !== FIN) throw x; }
    return out;
  }

  // ---------- Ejecutar ----------

  function correr(codigo, valores) {
    var texto = '', datos = {}, pasos = 0, preparado = false, prog;
    function listo(error) {
      var limpio = texto; try { limpio = deBytes(texto); } catch (x) { /* se queda como está */ }
      return { texto: limpio, datos: datos, preparado: preparado, error: error ? { linea: error.linea, mensaje: error.mensaje } : null };
    }
    var m = { vars: null, paso: function (n, l) { pasos += n; if (pasos > MAX_PASOS) fallar(l, 'El programa no termina: lleva demasiados pasos. Revisa que el ciclo tenga un final.'); } };
    function escribe(s, l) { texto += s + '\n'; if (texto.length > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto. Revisa el ciclo.'); }
    function hacer(s) {
      for (var i = 0; i < s.length; i++) { var r = una(s[i]); if (r) return r; }
      return null;
    }
    function una(s) {
      m.paso(1, s.l);
      var v, r, i;
      switch (s.k) {
        case 'pon':
          v = m.vars[s.v];
          var e = valor(s.e, m);
          if (s.ini && valores && tiene(valores, s.v)) { v.valor = guardar(v, valores[s.v], 'double', s.l); return null; }
          if (s.i) { i = posicion(s, v, valor(s.i, m)); if (!v.valor) v.valor = new Array(v.n); v.valor[i] = guardar({ t: v.t, largo: v.largo, n: 0 }, e, s.e.t, s.l); return null; }
          if (!v.n) { v.valor = guardar(v, e, s.e.t, s.l); return null; }
          r = guardar({ t: v.t, largo: v.largo, n: s.n || v.n }, e, s.e.t, s.l);
          if (s.ini || !v.valor) v.valor = v.valor || new Array(v.n);
          v.valor = v.valor.slice(); for (i = 0; i < r.length; i++) v.valor[(s.de || 1) - 1 + i] = r[i];
          return null;
        case 'print': return mostrar(s);
        case 'si':
          for (i = 0; i < s.r.length; i++) if (!s.r[i].c || valor(s.r[i].c, m)) return hacer(s.r[i].s);
          return null;
        case 'mientras':
          while (valor(s.c, m)) { m.paso(1, s.l); r = hacer(s.s); if (r === 'exit') break; if (r === 'stop') return r; }
          return null;
        case 'do':
          var de = valor(s.r[0], m), a = valor(s.r[1], m), salto = s.r[2] ? valor(s.r[2], m) : 1;
          if (salto === 0) fallar(s.l, 'Un `do` no puede contar de cero en cero: no terminaría.');
          v = m.vars[s.v]; v.valor = de;
          for (var veces = Math.max(0, Math.trunc((a - de + salto) / salto)); veces > 0; veces--) {
            m.paso(1, s.l); r = hacer(s.s);
            if (r === 'exit') break; if (r === 'stop') return r;
            v.valor = v.valor + salto;
          }
          return null;
      }
      return s.k; // exit, cycle y stop
    }
    function mostrar(s) {
      var d = [], out = '', antes = false;
      s.v.forEach(function (e) { var v = valor(e, m); (e.n ? v : [v]).forEach(function (x) { d.push({ v: x, t: e.t }); }); });
      m.paso(d.length, s.l);
      if (s.f) { escribe(conFormato(s.f, d, s.l), s.l); return null; }
      d.forEach(function (q, i) { var letras = q.t === 'character'; out += (i && antes && letras ? '' : ' ') + libre(q.v, q.t); antes = letras; });
      escribe(out, s.l);
      return null;
    }
    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      prog = analizar(codigo);
      preparado = true;
      m.vars = prog.vars;
      hacer(prog.s);
    } catch (x) {
      if (x instanceof RangeError) x = new Aviso(1, 'El programa es demasiado enredado para este editor.');
      if (!(x instanceof Aviso)) throw x;
      return listo(x);
    } finally {
      if (prog) Object.keys(prog.vars).forEach(function (k) {
        var v = prog.vars[k];
        datos[k] = { tipo: v.t, n: v.n, valor: typeof v.valor === 'string' ? deBytes(v.valor).replace(/ +$/, '') : v.valor, conValor: !!v.conValor, fija: !!v.fija, declarada: !v.sola };
      });
    }
    return listo(null);
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusFortran = api;
})(typeof self !== 'undefined' ? self : this);
