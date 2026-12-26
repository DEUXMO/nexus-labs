// Motor de Fortran: lee un programa pequeño, lo revisa entero como hace un compilador y después lo ejecuta en memoria.
// Entiende lo que se enseña en los niveles FTN: print, variables, cuentas, if, select, do, textos, listas, tablas,
// funciones, subrutinas, tipos propios, módulos y memoria pedida al ejecutar. No usa red ni eval.
// Se compara con gfortran en tests/entornos/programacion/fortran/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536, MAX_SALIDA = 20000, MAX_PASOS = 1000000, MAX_LISTA = 10000, MAX_ANIDADO = 100, MAX_ANCHO = 200;
  var INT_MAX = 2147483647, INT_MIN = -2147483648;
  var NOMBRES = { integer: 'un número entero', real: 'un número con decimales', double: 'un número con decimales', logical: 'verdadero o falso', character: 'un texto' };
  // Existen en Fortran y llegan en niveles siguientes.
  var DESPUES = ('open close interface forall stop goto complex pointer target data common format block associate external intrinsic ' +
    'optional value present class abstract extends procedure submodule concurrent namelist equivalence error random_number random_seed system_clock cpu_time').split(' ');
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
  function Aviso(linea, mensaje, falta) { this.linea = linea; this.mensaje = mensaje; this.falta = falta; }
  function fallar(l, mensaje, falta) { throw new Aviso(l, mensaje, falta); }
  function aBytes(s) { return Array.from(new TextEncoder().encode(s), function (b) { return String.fromCharCode(b); }).join(''); }
  function deBytes(s) { return new TextDecoder().decode(Uint8Array.from(s, function (c) { return c.charCodeAt(0); })); }
  function esNumero(t) { return t === 'integer' || t === 'real' || t === 'double'; }
  function repetir(c, n) { return n > 0 ? new Array(n + 1).join(c) : ''; }
  function izquierda(s, w) { return repetir(' ', w - s.length) + s; }

  // ---------- Palabras del programa, por instrucciones ----------

  var SIGNOS = ['::', '**', '==', '/=', '<=', '>=', '=>', '//', '&&', '||', '!=', '+=', '-=', '*=', '++', '--'];
  var PUNTOS = { eq: '==', ne: '/=', lt: '<', le: '<=', gt: '>', ge: '>=' };

  // Fortran solo mira las 132 primeras letras de cada línea. Las notas no cuentan.
  function larga(x) {
    for (var i = 0, dentro = ''; i < 132; i++) {
      if (dentro) { if (x[i] === dentro) dentro = ''; } else if (x[i] === '!') return false; else if (x[i] === "'" || x[i] === '"') dentro = x[i];
    }
    return dentro ? true : !/^\s*(!|$)/.test(x.slice(132, 400));
  }

  function instrucciones(codigo) {
    var out = [], act = [], l = 1, i = 0, sigue = false, m;
    codigo.split('\n').forEach(function (x, k) { if (x.length > 132 && larga(x)) fallar(k + 1, 'Esta línea tiene más de 132 letras, y Fortran no lee las que sobran. Córtala: `&` al final, y sigue en la de abajo.'); });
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
      if (c === '.' && act.length && act[act.length - 1].t === 'nombre' && /^\.[a-z]/i.test(resto)) fallar(l, 'En Fortran, a un campo se llega con `%`: `' + act[act.length - 1].x + '%' + /^\.(\w+)/.exec(resto)[1] + '`.');
      if (!/^[-+*/<>=:,()[\]%]/.test(s)) fallar(l, 'No esperaba el signo `' + c + '` aquí.');
      poner('signo', s);
      i += s.length;
    }
    cerrar();
    return out;
  }

  // ---------- De palabras a programa, revisando los tipos ----------

  // Las funciones que ya trae: qué reciben y qué devuelven.
  var FUNCIONES = {
    sqrt: 'decimal', sin: 'decimal', cos: 'decimal', tan: 'decimal', exp: 'decimal', log: 'decimal', log10: 'decimal', atan: 'decimal', asin: 'decimal', acos: 'decimal', abs: 'numero',
    mod: 'dos', modulo: 'dos', sign: 'dos', atan2: 'dos', max: 'varios', min: 'varios', real: 'aReal', dble: 'aDoble', int: 'aEntero', nint: 'aEntero', floor: 'aEntero', ceiling: 'aEntero',
    sum: 'lista', product: 'lista', maxval: 'lista', minval: 'lista', maxloc: 'lista', minloc: 'lista', any: 'lista', all: 'lista', count: 'lista', size: 'cuantos',
    trim: 'texto', adjustl: 'texto', adjustr: 'texto', len: 'largo', len_trim: 'largo', index: 'busca', repeat: 'repite', achar: 'letra', char: 'letra', iachar: 'codigo', ichar: 'codigo',
    dot_product: 'punto', matmul: 'matmul', transpose: 'transpose', reshape: 'reshape', pack: 'pack', cshift: 'cshift', merge: 'merge', allocated: 'allocated', kind: 'kind', huge: 'huge'
  };
  var CIERRES = /^(end(if|do|program|select|where|function|subroutine|module|type)?|else|elseif|elsewhere|case|contains)$/;
  var DICE = { if: 'if', do: 'do', select: 'select', where: 'where', function: 'function', subroutine: 'subroutine', module: 'module', type: 'type', program: 'program' };

  function quees(t) { return tiene(NOMBRES, t) ? NOMBRES[t] : 'un dato de tipo `' + t.slice(5) + '`'; }
  function total(d) { // cuántos datos hay: 0 si es uno solo, -1 si se sabe al ejecutar
    if (!d || !d.length) return 0;
    return d.reduce(function (a, b) { return a <= 0 || b <= 0 ? -1 : a * b; }, 1);
  }
  function forma(e) { return e.d || (e.n ? [e.n] : []); }
  function dichaForma(d) { return d.length === 2 ? d[0] + ' x ' + d[1] : String(d[0]); }
  function juntar(l, a, b) {
    if (!a.n || !b.n) return a.n ? forma(a) : b.n ? forma(b) : null;
    var x = forma(a), y = forma(b);
    if (x.length !== y.length) fallar(l, 'Aquí se mezclan una lista y una tabla. Las dos tienen que tener la misma forma.');
    return x.map(function (n, i) {
      if (n > 0 && y[i] > 0 && n !== y[i]) distintas(l, x, y);
      return n > 0 ? n : y[i];
    });
  }
  function distintas(l, x, y) {
    fallar(l, x.length === 2 ? 'Las dos tablas tienen que tener la misma forma: una es de ' + dichaForma(x) + ' y la otra de ' + dichaForma(y) + '.' : 'Las dos listas tienen que ser del mismo tamaño: una tiene ' + x[0] + ' números y la otra ' + y[0] + '.');
  }

  function deFabrica() { // el módulo que trae Fortran con los tamaños de los números
    var v = Object.create(null);
    [['int32', 4], ['real32', 4], ['real64', 8]].forEach(function (q) { v[q[0]] = { t: 'integer', d: null, l: 0, escrito: q[0], fija: true, valor: q[1] }; });
    return { vars: v, procs: Object.create(null), tipos: Object.create(null) };
  }

  // prueba: líneas de Fortran que se ejecutan en vez del programa principal, para usar las funciones del alumno.
  function analizar(codigo, valores, prueba) {
    var filas = instrucciones(codigo), f = 0, t = [], p = 0, hondo = 0, ultima = 1;
    var modulos = Object.create(null); modulos.iso_fortran_env = deFabrica();
    var vars, procs, tipos, ninguna = false, guardando = false, nombre, escrito, empezo = false, dentro = null, contando = [], tramo = {};

    function abrir() { t = filas[f]; p = 0; ultima = t[0].l; }
    function ve() { return t[p]; }
    function es(v) { return t[p].t === 'signo' && t[p].v === v; }
    function esPalabra(v, k) { var x = t[p + (k || 0)]; return !!x && x.t === 'nombre' && x.v === v; }
    function come(v) { if (es(v)) { p++; return true; } return false; }
    function comePalabra(v) { if (esPalabra(v)) { p++; return true; } return false; }
    function dicho(x) { return x.t === 'fin' ? 'la línea termina' : 'hay `' + (x.t === 'texto' ? "'" + deBytes(x.v) + "'" : x.t === 'nombre' ? x.x : x.t === 'logico' ? '.' + x.v + '.' : x.v) + '`'; }
    function pide(v, por) { if (!come(v)) fallar(ve().l, por || 'Aquí falta `' + v + '`, y ' + dicho(ve()) + '.'); }
    function fin(por) { if (ve().t !== 'fin') fallar(ve().l, por || 'En esta línea sobra algo: ' + dicho(ve()) + '.'); }

    // --- Expresiones. Cada una sabe su tipo (t), su forma si es una lista o una tabla (d, y n: cuántos datos) y su línea.
    var NIVELES = [['.eqv.', '.neqv.'], ['.or.'], ['.and.'], null, ['==', '/=', '<', '<=', '>', '>='], ['//'], ['+', '-'], ['*', '/']];
    function expr() {
      if (++hondo > MAX_ANIDADO) fallar(ve().l, 'Esta cuenta tiene demasiados paréntesis, uno dentro de otro.');
      var e = nivel(0); hondo--; return e;
    }
    function nivel(k) {
      if (k === NIVELES.length) return potencia();
      if (!NIVELES[k]) { // .not.
        if (es('.not.')) { var l0 = t[p++].l, x = nivel(k); if (x.t !== 'logical') fallar(l0, '`.not.` va delante de una condición.'); return { k: 'no', a: x, t: 'logical', n: x.n, d: x.d, l: l0 }; }
        return nivel(k + 1);
      }
      var a;
      if (k === 6 && (es('-') || es('+'))) { // el signo de delante
        var s = t[p++]; a = nivel(7);
        if (!esNumero(a.t)) fallar(s.l, 'El signo `' + s.v + '` va delante de un número.');
        if (s.v === '-') a = menos(a, s.l);
      } else a = nivel(k + 1);
      while (ve().t === 'signo' && NIVELES[k].indexOf(ve().v) >= 0) {
        var o = t[p++];
        if (ve().t === 'fin') fallar(o.l, 'Después de `' + o.v + '` falta algo.');
        a = dos(o, a, (k === 6 || k === 7) && (es('-') || es('+')) ? signo() : nivel(k + 1));
        if (k === 4 && ve().t === 'signo' && NIVELES[4].indexOf(ve().v) >= 0) fallar(ve().l, 'No se pueden encadenar dos comparaciones. Une dos con `.and.`: `x > 1 .and. x < 9`.');
      }
      return a;
    }
    function menos(a, l) { return { k: 'menos', a: a, t: a.t, n: a.n, d: a.d, l: l }; }
    function signo() { var s = t[p++], a = potencia(); if (!esNumero(a.t)) fallar(s.l, 'El signo `' + s.v + '` va delante de un número.'); return s.v === '-' ? menos(a, s.l) : a; }
    function potencia() {
      var a = dato();
      if (es('%')) fallar(ve().l, 'En Fortran, el resto de una división se saca con `mod(a, b)`.');
      if (es('**')) { var o = t[p++]; return dos(o, a, es('-') || es('+') ? signo() : potencia()); }
      return a;
    }
    function dos(o, a, b) {
      var v = o.v, d = juntar(o.l, a, b), n = total(d);
      if (/^\./.test(v)) {
        if (a.t !== 'logical' || b.t !== 'logical') fallar(o.l, 'A los dos lados de `' + v + '` va una condición completa, como `x > 5`.');
        return { k: 'dos', o: v, a: a, b: b, t: 'logical', n: n, d: d, l: o.l };
      }
      if (v === '//') {
        if (a.t !== 'character' || b.t !== 'character') fallar(o.l, esNumero(a.t) && esNumero(b.t) ? '`//` une dos textos. Para dividir se usa `/`.' : '`//` une dos textos, y aquí hay ' + quees(a.t === 'character' ? b.t : a.t) + '.');
        return { k: 'dos', o: v, a: a, b: b, t: 'character', n: n, d: d, l: o.l, largo: a.largo === null || b.largo === null ? null : a.largo + b.largo };
      }
      var compara = /^(==|\/=|[<>]=?)$/.test(v);
      if (compara && a.t === 'character' && b.t === 'character') return { k: 'dos', o: v, a: a, b: b, t: 'logical', n: n, d: d, l: o.l };
      if (compara && a.t === 'logical' && b.t === 'logical') fallar(o.l, 'Dos condiciones se comparan con `.eqv.`. Si `x` ya es verdadero o falso, basta con `if (x) then`.');
      if (!esNumero(a.t) || !esNumero(b.t)) {
        fallar(o.l, 'No se puede usar `' + v + '` con ' + quees(esNumero(a.t) ? b.t : a.t) + (esNumero(a.t) || esNumero(b.t) ? ' y un número.' : '.'));
      }
      var g = a.t === 'double' || b.t === 'double' ? 'double' : a.t === 'real' || b.t === 'real' ? 'real' : 'integer';
      return { k: 'dos', o: v, a: a, b: b, g: g, t: compara ? 'logical' : g, n: n, d: d, l: o.l };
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
      if (come('(')) { var e = expr(); pide(')', 'A esta cuenta le falta un paréntesis `)`, y ' + dicho(ve()) + '.'); return { k: 'par', a: e, t: e.t, n: e.n, d: e.d, l: x.l, largo: e.largo }; }
      if (come('[')) return lista(x);
      if (x.t === 'nombre') { p++; return deNombre(x); }
      if (x.v === ']') fallar(x.l, 'Este `]` no tiene su `[`, o antes sobra una coma.');
      if (x.v === '=') fallar(x.l, 'Aquí sobra un `=`. Para comparar se escribe `==`.');
      fallar(x.l, 'Aquí falta un número, un texto o una variable, y ' + dicho(x) + '.');
    }
    // «(i * i, i = 1, 5)»: una lista escrita con un ciclo.
    function conCiclo() {
      if (!es('(')) return false;
      for (var q = p, h = 0; q < t.length; q++) {
        if (t[q].t !== 'signo') continue;
        if (t[q].v === '(' || t[q].v === '[') h++;
        else if (t[q].v === ')' || t[q].v === ']') { if (!--h) return false; } else if (h === 1 && t[q].v === '=') return t[q - 1].t === 'nombre' && t[q - 2].v === ',';
      }
      return false;
    }
    function cada() {
      var x = t[p++], v = [], q;
      for (;;) {
        v.push(conCiclo() ? cada() : expr()); pide(',');
        if (ve().t === 'nombre' && t[p + 1].t === 'signo' && t[p + 1].v === '=') break;
      }
      q = t[p++]; p++;
      quienCuenta(q);
      var r = [expr()]; pide(','); do r.push(expr()); while (come(',')); pide(')');
      hasta(r);
      var c = r.map(constante), veces = c.indexOf(null) >= 0 ? -1 : Math.max(0, Math.trunc((c[1] - c[0] + (c[2] || 1)) / (c[2] || 1))), suma = v.reduce(function (s, e) { return s < 0 || e.n < 0 ? -1 : s + (e.n || 1); }, 0);
      return { k: 'cada', v: v, i: q.v, r: r, t: v[0].t, n: veces > 0 && suma > 0 ? veces * suma : -1, l: x.l, largo: v[0].largo };
    }
    function quienCuenta(v) {
      var d = variable(v);
      if (d.t !== 'integer' || d.d) fallar(v.l, 'La variable que cuenta en un `do` es un número entero: `integer :: ' + v.x + '`.');
      cambiar(v, d);
      return d;
    }
    function hasta(r) {
      if (r.length > 3) fallar(r[0].l, 'Un `do` lleva como mucho tres números: desde, hasta y de cuánto en cuánto.');
      r.forEach(function (e) { if (e.t !== 'integer' || e.n) fallar(e.l, 'Un `do` cuenta con números enteros.'); });
    }
    function lista(x) {
      var v = [], n = 0;
      if (!es(']')) do v.push(conCiclo() ? cada() : expr()); while (come(','));
      pide(']', 'A esta lista le falta el corchete `]` del final, y ' + dicho(ve()) + '.');
      if (!v.length) fallar(x.l, 'Esta lista está vacía. Escribe los números entre los corchetes: `[1, 2, 3]`.');
      v.forEach(function (e) {
        n = n < 0 || e.n < 0 ? -1 : n + (e.n || 1);
        if (e.t !== v[0].t) fallar(e.l, esNumero(e.t) && esNumero(v[0].t) ? 'En una lista, todos los números van igual: o todos con punto decimal (`1.0`) o ninguno.' : 'En una lista, todos los datos son del mismo tipo.');
        if (e.t === 'character' && e.largo !== v[0].largo) fallar(e.l, 'En una lista de textos, todos tienen el mismo largo. Completa los cortos con espacios.');
      });
      if (n > MAX_LISTA) fallar(x.l, 'Esta lista es demasiado larga para este editor.');
      return { k: 'lista', v: v, t: v[0].t, n: n, d: [n], l: x.l, largo: v[0].largo };
    }
    function variable(x) {
      if (vars[x.v]) return vars[x.v];
      if (procs[x.v]) fallar(x.l, procs[x.v].es === 'function' ? '`' + x.x + '` es una función: se usa con paréntesis, como `' + x.x + '(…)`.' : '`' + x.x + '` es una subrutina: se usa con `call ' + x.x + '(…)`.');
      if (tiene(DE_OTRO, x.v)) fallar(x.l, DE_OTRO[x.v]);
      if (DESPUES.indexOf(x.v) >= 0) fallar(x.l, '`' + x.x + '` existe en Fortran, pero este editor todavía no la usa. En este nivel no te hace falta.');
      if (ninguna) {
        var parecida = null;
        for (var k in vars) if (cerca(k, x.v)) { parecida = k; break; }
        fallar(x.l, 'No hay ninguna variable llamada `' + x.x + '`.' + (parecida ? ' ¿Querías escribir `' + vars[parecida].escrito + '`?' : ' Declárala arriba, con su tipo: `integer` si es entera, `real` si lleva decimales.') + (guardando ? '' : ' Si es un texto, va entre comillas.'), x.v);
      }
      // Sin «implicit none», la primera letra decide: de la i a la n, entero; las demás, con decimales.
      return (vars[x.v] = { t: /^[i-n]/.test(x.v) ? 'integer' : 'real', d: null, l: x.l, escrito: x.x, sola: true });
    }
    function cambiar(x, v) { // esta variable va a recibir un valor
      if (v.fija) fallar(x.l, '`' + x.x + '` es un `parameter`: su valor no puede cambiar.');
      if (v.pasa === 'in') fallar(x.l, '`' + x.x + '` llega con `intent(in)`: solo se puede leer. Si la función tiene que cambiarla, usa `intent(inout)`.');
      if (contando.indexOf(x.v) >= 0) fallar(x.l, 'El ciclo lleva la cuenta en `' + x.x + '`, y dentro del ciclo no se puede cambiar.');
      v.cambia = true;
    }
    function cerca(a, b) { // una letra de más, de menos, cambiada o dos cruzadas
      if (a === b || Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
      var i = 0; while (i < a.length && a[i] === b[i]) i++;
      return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
        (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    }
    function deNombre(x) {
      if (es('(') && !vars[x.v]) {
        if (procs[x.v]) return propia(x);
        if (tipos[x.v]) return nuevo(x);
        if (tiene(FUNCIONES, x.v)) return llamada(x);
        if (x.v === 'float' || x.v === 'dble') fallar(x.l, 'Para convertir a decimales se escribe `real(n)`.');
        if (tiene(DE_OTRO, x.v)) fallar(x.l, DE_OTRO[x.v]);
        fallar(x.l, 'No conozco `' + x.x + '(…)`. Si es una lista, declárala arriba con su tamaño: `real :: ' + x.x + '(5)`.' + (dentro ? '' : ' Si es una función tuya, escríbela después de `contains`.'), x.v);
      }
      var v = variable(x);
      if (es('[')) fallar(x.l, 'La posición en una lista va entre paréntesis: `' + x.x + '(1)`.');
      if (v.resultado && es('(')) fallar(x.l, 'Dentro de `' + x.x + '`, ese nombre es el resultado. Para que la función se llame a sí misma, dale otro nombre al resultado: `result(r)`.');
      return referencia(x, v);
    }
    // Una variable con lo que le siga: una posición, un tramo, un campo o unas letras.
    function referencia(x, v) {
      var r = { k: 'ref', v: x.v, p: [], t: v.t, l: x.l, largo: v.largo }, suyo = v.d, junto = null, hayTramo = false, nom = x.x;
      for (;;) {
        if (es('(') && suyo) {
          p++;
          var s = []; do s.push(posicionDe(nom)); while (come(','));
          pide(')', 'Después de la posición falta el paréntesis `)`, y ' + dicho(ve()) + '.');
          if (s.length !== suyo.length) fallar(x.l, suyo.length === 2 ? '`' + nom + '` es una tabla: necesita la fila y la columna, como `' + nom + '(1, 2)`. Con dos puntos se toma todo: `' + nom + '(1, :)`.' : '`' + nom + '` es una lista de una sola fila: lleva una sola posición, como `' + nom + '(1)`.');
          var nuevas = [];
          s.forEach(function (q, i) { if (q.rango) nuevas.push(cuantosEn(q, suyo[i])); else if (q.e.n) nuevas.push(q.e.n); });
          if (nuevas.length && junto) fallar(x.l, 'Este editor no toma dos tramos a la vez.');
          r.p.push({ i: s, d: suyo });
          if (nuevas.length) { junto = nuevas; hayTramo = true; }
          suyo = null;
        } else if (es('(') && r.t === 'character' && !r.letras) {
          p++;
          if (es(')')) fallar(x.l, 'Dentro de los paréntesis van la primera y la última letra: `' + nom + '(1:3)`.');
          var q = posicionDe(nom);
          if (!q.rango || q.s) fallar(x.l, '`' + nom + '` guarda un solo texto. Para tomar una letra se repite su posición: `' + nom + '(3:3)`.');
          pide(')');
          r.letras = q; var c1 = q.de ? constante(q.de) : 1, c2 = q.a ? constante(q.a) : r.largo;
          r.largo = c1 !== null && c2 !== null && c2 !== undefined ? Math.max(0, c2 - c1 + 1) : null;
        } else if (es('%') && !tiene(NOMBRES, r.t)) {
          p++;
          var c = ve(), def = tipos[r.t.slice(5)] || v.tp || r.tp;
          if (c.t !== 'nombre') fallar(c.l, 'Después de `%` va el nombre de un campo.');
          if (!def.campos[c.v]) fallar(c.l, 'El tipo `' + def.escrito + '` no tiene un campo `' + c.x + '`. Tiene ' + def.orden.map(function (k) { return '`' + def.campos[k].escrito + '`'; }).join(', ') + '.');
          p++;
          if (suyo) { junto = suyo; suyo = null; }
          var cam = def.campos[c.v];
          r.p.push({ c: c.v }); r.t = cam.t; r.tp = cam.tp; r.largo = cam.largo; suyo = cam.d; nom = c.x;
          if (junto && suyo) fallar(c.l, 'Este editor no toma dos listas a la vez: di primero la posición.');
        } else break;
      }
      if (es('(') && nom !== x.x && junto) fallar(x.l, 'La posición va junto a la lista, antes del campo: `' + x.x + '(1)%' + nom + '`.');
      if (es('(')) fallar(x.l, '`' + nom + '` guarda un solo dato, no una lista. Entre un número y un paréntesis va un signo: `' + nom + ' * (…)`.');
      if (!tiene(NOMBRES, r.t) && !r.tp) r.tp = v.tp;
      r.d = junto || suyo || null; r.n = total(r.d); r.tramo = hayTramo;
      return r;
    }
    function posicionDe(nom) {
      var q = { e: null }, l = ve().l;
      if (come('::')) { q.rango = true; q.s = expr(); } else {
        if (!es(':')) q.e = expr();
        if (come(':')) {
          q = { rango: true, de: q.e };
          if (!es(')') && !es(',') && !es(':')) q.a = expr();
          if (come(':')) q.s = expr();
        } else if (come('::')) { q = { rango: true, de: q.e, s: expr() }; }
      }
      [q.e, q.de, q.a, q.s].forEach(function (e) { if (e && (e.t !== 'integer' || (e.n && e !== q.e) || (e.d && e.d.length > 1))) fallar(e.l || l, 'La posición en una lista es un número entero: `' + nom + '(1)` es el primero.'); });
      return q;
    }
    function cuantosEn(q, hay) {
      var de = q.de ? constante(q.de) : 1, a = q.a ? constante(q.a) : hay > 0 ? hay : null, s = q.s ? constante(q.s) : 1;
      if (de === null || a === null || s === null || (s < 0 && !q.de)) return -1;
      return Math.trunc((a - de + s) / s) > 0 ? Math.trunc((a - de + s) / s) : -1;
    }
    function fijas() { return { vars: vars, fijo: true, hondo: 0, mascara: null, paso: function () {} }; }
    function constante(e) { try { var v = valor(e, fijas()); return typeof v === 'number' ? v : null; } catch (x) { if (x instanceof Aviso) return null; throw x; } }

    // --- Lo que va entre los paréntesis de una función: datos, y a veces con nombre («dim=1»).
    function argumentos(x) {
      var a = [];
      p++;
      if (!es(')')) do {
        var con = ve().t === 'nombre' && t[p + 1].t === 'signo' && t[p + 1].v === '=' ? t[p].v : null, y = ve();
        if (con) p += 2;
        a.push({ con: con, x: y, e: expr() });
      } while (come(','));
      pide(')', 'A `' + x.x + '` le falta su paréntesis `)`, y ' + dicho(ve()) + '.');
      return a;
    }
    function llamada(x) {
      var clase = FUNCIONES[x.v], todos = argumentos(x), a = [], con = {}, nom = '`' + x.x + '`';
      todos.forEach(function (q) { if (q.con) con[q.con] = q.e; else a.push(q.e); });
      var q = a[0], pocos = { dos: 2, varios: 2, busca: 2, repite: 2, punto: 2, matmul: 2, reshape: 2, pack: 2, cshift: 2, merge: 3 }[clase] || 1;
      if (clase === 'reshape' && con.shape) { a.push(con.shape); delete con.shape; }
      if (clase === 'lista') {
        var cuenta1 = /^(any|all|count)$/.test(x.v);
        if (a.length === 2 && a[1].t === 'integer') con.dim = a.pop(); else if (a.length === 2 && !cuenta1) con.mask = a.pop();
      }
      if (clase === 'cuantos' && a.length === 2) con.dim = a.pop();
      if (clase === 'aReal' && a.length === 2) con.kind = a.pop();
      Object.keys(con).forEach(function (k) { if (!(clase === 'lista' && (k === 'dim' || k === 'mask')) && !(clase === 'cuantos' && k === 'dim') && !(clase === 'aReal' && k === 'kind')) fallar(x.l, nom + ' no usa `' + k + '=`.'); });
      if (a.length < pocos || (clase !== 'varios' && a.length > pocos)) {
        fallar(x.l, nom + ({ busca: ' necesita dos textos: dónde buscar y qué: `index(frase, \'a\')`.', repite: ' necesita un texto y cuántas veces: `repeat(\'-\', 20)`.', punto: ' necesita dos listas: `dot_product(a, b)`.', matmul: ' necesita dos tablas: `matmul(a, b)`.', reshape: ' necesita los datos y la forma: `reshape(lista, [2, 3])`.', pack: ' necesita una lista y una condición: `pack(v, v > 0)`.', cshift: ' necesita una lista y cuántos sitios: `cshift(v, 1)`.', merge: ' necesita tres cosas: `merge(si, no, condicion)`.' }[clase] || (pocos === 2 ? ' necesita dos números: `' + x.x + '(7, 2)`.' : ' necesita un solo dato entre los paréntesis.')));
      }
      var de = { k: 'fun', f: x.v, a: a, l: x.l, t: q.t, n: q.n, d: q.n ? forma(q) : null, tp: q.tp };
      function lista1(e, que) { if (!e.n) fallar(x.l, nom + ' trabaja con ' + (que || 'una lista') + ', y aquí hay un solo dato.'); }
      function pon(d) { de.d = d; de.n = total(d); return de; }
      switch (clase) {
        case 'texto': case 'largo': case 'busca': case 'repite': case 'codigo':
          if (q.t !== 'character') fallar(x.l, nom + ' trabaja con un texto, y aquí hay ' + quees(q.t) + '.');
          if (clase === 'busca' && a[1].t !== 'character') fallar(x.l, nom + ' busca un texto dentro de otro, y aquí hay ' + quees(a[1].t) + '.');
          if (clase === 'repite') { if (a[1].t !== 'integer' || a[1].n) fallar(x.l, 'Lo segundo que recibe `repeat` es cuántas veces, un número entero.'); var veces = constante(a[1]); de.largo = veces === null || q.largo === null ? null : veces * q.largo; return de; }
          if (clase !== 'texto') de.t = 'integer'; else de.largo = x.v === 'trim' ? null : q.largo;
          return de;
        case 'letra':
          if (q.t !== 'integer') fallar(x.l, nom + ' recibe el número de la letra, y aquí hay ' + quees(q.t) + '.');
          de.t = 'character'; de.largo = 1; return de;
        case 'cuantos':
          lista1(q); if (con.dim) { de.dim = constante(con.dim); if (de.dim === null || de.dim < 1 || de.dim > forma(q).length) fallar(x.l, 'Lo segundo que recibe `size` es 1 para las filas o 2 para las columnas.'); }
          de.t = 'integer'; return pon(null);
        case 'lista':
          lista1(q);
          var logica = /^(any|all|count)$/.test(x.v);
          if (logica && q.t !== 'logical') fallar(x.l, nom + ' trabaja con una condición sobre la lista, como `' + x.x + '(v > 5)`.');
          if (!logica && !esNumero(q.t)) fallar(x.l, nom + ' trabaja con una lista de números' + (q.t === 'logical' ? '. Para saber cuántos cumplen algo se usa `count`.' : '.'));
          if (con.mask) { if (con.mask.t !== 'logical') fallar(x.l, 'Lo segundo que recibe ' + nom + ' es una condición, como `v > 5`.'); juntar(x.l, q, con.mask); de.mask = con.mask; }
          de.t = x.v === 'count' || /loc$/.test(x.v) ? 'integer' : q.t;
          var ejes = forma(q).length;
          if (con.dim) {
            de.dim = constante(con.dim);
            if (de.dim === null || de.dim < 1 || de.dim > ejes) fallar(x.l, ejes === 1 ? 'Una lista solo tiene `dim=1`.' : 'En una tabla, `dim=1` junta las filas y `dim=2`, las columnas.');
            if (ejes === 2 && (con.mask || /loc$/.test(x.v))) fallar(x.l, 'Este editor no usa `dim` así en una tabla.');
            return pon(ejes === 1 ? null : [forma(q)[2 - de.dim]]);
          }
          return pon(/loc$/.test(x.v) ? [ejes] : null);
        case 'punto':
          lista1(q, 'dos listas'); lista1(a[1], 'dos listas'); numeros(a); juntar(x.l, q, a[1]);
          de.t = a[1].t === q.t ? q.t : a[1].t === 'double' || q.t === 'double' ? 'double' : 'real'; return pon(null);
        case 'matmul':
          numeros(a); var A = forma(q), B = forma(a[1]);
          if (A.length + B.length < 3) fallar(x.l, '`matmul` multiplica una tabla por otra, o por una lista.');
          de.t = a[1].t === q.t ? q.t : a[1].t === 'double' || q.t === 'double' ? 'double' : 'real';
          var c = A[A.length - 1]; if (c > 0 && B[0] > 0 && c !== B[0]) fallar(x.l, 'Para multiplicar dos tablas, las columnas de la primera (' + c + ') tienen que ser tantas como las filas de la segunda (' + B[0] + ').');
          return pon((A.length === 2 ? [A[0]] : []).concat(B.length === 2 ? [B[1]] : []));
        case 'transpose':
          if (forma(q).length !== 2) fallar(x.l, '`transpose` cambia filas por columnas, y necesita una tabla.');
          return pon([forma(q)[1], forma(q)[0]]);
        case 'reshape':
          lista1(q); var g = a[1];
          if (g.k !== 'lista' || g.t !== 'integer' || g.n < 1 || g.n > 2) fallar(x.l, 'La forma se escribe con las filas y las columnas: `reshape(lista, [2, 3])`.');
          var fr = g.v.map(constante); fr = fr.map(function (v) { return v === null ? -1 : v; });
          if (q.n > 0 && total(fr) > q.n) fallar(x.l, 'Una tabla de ' + dichaForma(fr) + ' necesita ' + total(fr) + ' datos, y aquí hay ' + q.n + '.');
          de.largo = q.largo; return pon(fr);
        case 'pack': lista1(q); if (a[1].t !== 'logical') fallar(x.l, 'Lo segundo que recibe `pack` es una condición, como `v > 5`.'); juntar(x.l, q, a[1]); de.largo = q.largo; return pon([-1]);
        case 'cshift': lista1(q); if (forma(q).length > 1 || a[1].t !== 'integer') fallar(x.l, '`cshift` recibe una lista y cuántos sitios se mueve, un entero.'); de.largo = q.largo; return de;
        case 'merge': if (a[2].t !== 'logical') fallar(x.l, 'Lo tercero que recibe `merge` es una condición.'); if (a[1].t !== q.t || (q.t === 'character' && q.largo !== a[1].largo)) fallar(x.l, 'Los dos primeros datos de `merge` son del mismo tipo' + (q.t === 'character' ? ' y del mismo largo.' : '.')); de.largo = q.largo; return pon(juntar(x.l, { n: total(juntar(x.l, q, a[1])), d: juntar(x.l, q, a[1]) }, a[2]));
        case 'allocated': if (q.k !== 'ref' || q.p.length || !vars[q.v].pedida) fallar(x.l, '`allocated` pregunta por una lista declarada con `allocatable`.'); de.t = 'logical'; return pon(null);
        case 'kind': return { k: 'num', v: q.t === 'double' ? 8 : 4, t: 'integer', n: 0, l: x.l };
        case 'huge': if (!esNumero(q.t)) fallar(x.l, nom + ' trabaja con números.'); return { k: 'num', v: q.t === 'integer' ? INT_MAX : q.t === 'real' ? 3.4028234663852886e38 : Number.MAX_VALUE, t: q.t, n: 0, l: x.l };
      }
      numeros(a);
      if (clase === 'decimal' && q.t === 'integer') fallar(x.l, nom + ' necesita un número con decimales. Si es fijo, ponle el punto: `' + x.x + '(16.0)`. Si es una variable, conviértela: `' + x.x + '(real(n))`.');
      if (clase === 'dos' || clase === 'varios') {
        a.forEach(function (e) { if (e.t !== q.t) fallar(x.l, 'En ' + nom + ', todos los números van igual: o todos enteros o todos con punto decimal.'); });
        a.forEach(function (e) { pon(juntar(x.l, de, e)); });
        if (x.v === 'atan2' && q.t === 'integer') fallar(x.l, nom + ' necesita números con decimales.');
      }
      if (clase === 'aReal') de.t = con.kind && constante(con.kind) === 8 ? 'double' : 'real'; if (clase === 'aDoble') de.t = 'double'; if (clase === 'aEntero') de.t = 'integer';
      return de;
      function numeros(v) { v.forEach(function (e) { if (!esNumero(e.t)) fallar(x.l, nom + ' trabaja con números, y aquí hay ' + quees(e.t) + '.'); }); }
    }

    // --- Funciones y subrutinas del alumno
    function propia(x, llama) {
      var pr = procs[x.v], nom = '`' + x.x + '`';
      if (!llama && pr.es !== 'function') fallar(x.l, nom + ' es una subrutina: no devuelve un valor. Se usa en su propia línea: `call ' + x.x + '(…)`.');
      if (dentro === pr && !pr.recursiva) fallar(x.l, nom + ' se llama a sí misma. Para eso, su primera línea empieza por `recursive`.');
      var todos = es('(') ? argumentos(x) : [], a = new Array(pr.recibe.length), n = 0;
      var pocos = nom + ' recibe ' + (pr.recibe.length === 0 ? 'cero datos' : pr.recibe.length === 1 ? 'un dato' : pr.recibe.length + ' datos') + (pr.recibe.length ? ' (' + pr.recibe.map(function (k) { return '`' + k + '`'; }).join(', ') + ')' : '') + ', y aquí ' + (todos.length === 1 ? 'hay uno' : todos.length ? 'hay ' + todos.length : 'no hay ninguno') + '.';
      if (todos.length !== a.length) fallar(x.l, pocos);
      todos.forEach(function (q) {
        var i = q.con ? pr.recibe.indexOf(q.con) : n++;
        if (i < 0 || a[i]) fallar(x.l, i < 0 ? nom + ' no recibe nada llamado `' + q.con + '`.' : pocos);
        a[i] = q.e;
      });
      var d = null;
      a.forEach(function (e, i) {
        var k = pr.recibe[i], v = pr.vars[k];
        if (e.t !== v.t) fallar(x.l, 'En ' + nom + ', `' + v.escrito + '` es ' + quees(v.t) + ', y aquí le llega ' + quees(e.t) + '.' + (v.t === 'real' && e.t === 'integer' ? (e.k === 'num' ? ' Escríbelo con punto: `' + e.v + '.0`.' : ' Conviértelo con `real(…)`.') : ''));
        var r1 = v.d ? v.d.length : 0, r2 = e.n ? forma(e).length : 0;
        if (pr.elemental && r2 && !r1) d = juntar(x.l, { n: total(d), d: d }, e);
        else if (r1 !== r2) fallar(x.l, 'En ' + nom + ', `' + v.escrito + '` es ' + ['un solo dato', 'una lista', 'una tabla'][r1] + ', y aquí le llega ' + ['un solo dato', 'una lista', 'una tabla'][r2] + '.');
        else if (r1) v.d.forEach(function (c, j) { if (c > 0 && forma(e)[j] > 0 && (r1 === 1 ? forma(e)[j] < c : forma(e)[j] !== c)) fallar(x.l, 'En ' + nom + ', `' + v.escrito + '` es de ' + dichaForma(v.d) + ', y aquí le llega ' + ['', 'una lista', 'una tabla'][r1] + ' de ' + dichaForma(forma(e)) + '.'); });
        if (v.pasa === 'out' || v.pasa === 'inout') {
          if (e.k !== 'ref') fallar(x.l, nom + ' le da un valor a `' + v.escrito + '`: ahí tiene que ir una variable, no una cuenta ni un número.');
          cambiar({ v: e.v, x: vars[e.v].escrito, l: x.l }, vars[e.v]);
        } else if (e.k === 'ref' && !v.pasa) vars[e.v].cambia = true;
      });
      var r = pr.res ? pr.vars[pr.res] : { t: null, d: null };
      if (!d) d = r.d;
      return { k: 'llama', pr: pr, a: a, t: r.t, tp: r.tp, d: d, n: total(d), l: x.l, largo: r.largo > 0 ? r.largo : null, uno: !!(pr.elemental && d && !r.d) };
    }
    function nuevo(x) { // «punto(1.0, 2.0)»
      var def = tipos[x.v], todos = argumentos(x), v = {}, n = 0;
      todos.forEach(function (q) {
        var k = q.con || def.orden[n++], c = def.campos[k];
        if (!c) fallar(x.l, q.con ? 'El tipo `' + def.escrito + '` no tiene un campo `' + q.con + '`.' : '`' + def.escrito + '` tiene ' + def.orden.length + ' campos, y aquí hay ' + todos.length + ' datos.');
        encaja({ x: c.escrito, l: x.l }, c, q.e); v[k] = q.e;
      });
      def.orden.forEach(function (k) { if (!v[k] && def.campos[k].inicio === undefined) fallar(x.l, 'A `' + def.escrito + '(…)` le falta el campo `' + def.campos[k].escrito + '`.'); });
      return { k: 'nuevo', def: def, v: v, t: 'type ' + def.escrito, tp: def, n: 0, l: x.l };
    }

    // --- Declaraciones
    var TIPOS = ['integer', 'real', 'logical', 'character', 'double'];
    function sigue(v) { var y = t[p + 1]; return y && y.t === 'signo' && y.v === v; }
    function esDeclaracion() {
      if (ve().t !== 'nombre' || sigue('=')) return false;
      if (ve().v === 'type') return sigue('(');
      return TIPOS.indexOf(ve().v) >= 0;
    }
    function tipoDe() {
      var x = t[p++], tipo = x.v, r = { t: tipo, largo: undefined };
      if (tipo === 'type') {
        pide('('); var q = ve(); p++;
        if (!tipos[q.v]) fallar(q.l, 'No hay ningún tipo llamado `' + (q.x || q.v) + '`. Se crea arriba, con `type :: ' + (q.x || 'nombre') + '` y `end type`.');
        pide(')'); r.tp = tipos[q.v]; r.t = 'type ' + r.tp.escrito; return r;
      }
      if (tipo === 'double') { if (!comePalabra('precision')) fallar(x.l, 'Se escribe en dos palabras: `double precision :: x`.'); }
      else if (tipo === 'character') {
        r.largo = 1;
        if (come('(')) {
          if (comePalabra('len')) pide('=');
          if (come('*')) r.largo = '*'; else if (come(':')) r.largo = ':'; else r.largo = fijo(expr(), 'El largo de un texto');
          pide(')');
        } else if (come('*')) r.largo = fijo(dato(), 'El largo de un texto');
      } else if (come('(')) {
        if (comePalabra('kind')) pide('=');
        var k = expr(), c = constante(k);
        if (c === 8 && tipo === 'real') r.t = 'double';
        else if (c !== 4) fallar(x.l, 'Este editor todavía no usa ese tamaño. Escribe solo `' + x.x + '`.');
        pide(')');
      }
      return r;
    }
    function declarar(campos) {
      var x = ve(), b = tipoDe(), fija = false, dim = null, pasa = null, pedida = false, guardada = false, base = campos || vars;
      while (come(',')) {
        if (comePalabra('parameter')) fija = true;
        else if (comePalabra('dimension')) { pide('('); dim = tamano(); }
        else if (comePalabra('allocatable')) pedida = true;
        else if (comePalabra('save')) guardada = true;
        else if (comePalabra('intent')) {
          pide('('); pasa = ve().v; p++; if (pasa === 'in' && comePalabra('out')) pasa = 'inout';
          if (!/^(in|out|inout)$/.test(pasa)) fallar(x.l, 'Entre los paréntesis de `intent` va `in`, `out` o `inout`.');
          pide(')');
        } else if (ve().t === 'nombre' && DESPUES.indexOf(ve().v) >= 0) variable(ve());
        else fallar(ve().l, 'Después de la coma puede ir `parameter`, para un dato que no cambia. Si estás creando la variable, pon `::` antes de su nombre.');
      }
      var dobles = come('::');
      if (es(':')) fallar(ve().l, 'Son dos veces dos puntos: `::`.');
      if (!dobles && (fija || pasa || pedida)) fallar(ve().l, 'Antes del nombre van `::`.');
      if (ve().t === 'fin') fallar(x.l, 'Falta el nombre de la variable: `' + x.x + ' :: edad`.');
      var cuantas = 0;
      do {
        var q = ve();
        if (q.t !== 'nombre') fallar(q.l, 'Aquí va el nombre de una variable, y ' + dicho(q) + '.' + (q.t === 'numero' && cuantas ? ' Los decimales se escriben con punto, no con coma.' : ''));
        p++; cuantas++;
        if (q.v === nombre && !campos) fallar(q.l, 'El programa ya se llama `' + q.x + '`. Ponle otro nombre a la variable.');
        var antes = tiene(base, q.v) ? base[q.v] : null, falta = antes && antes.falta;
        if (antes && !falta) fallar(q.l, antes.resultado ? 'El tipo de `' + q.x + '` ya está dicho en la primera línea de la función.' : 'La variable `' + q.x + '` ya está declarada en la línea ' + antes.l + '.');
        var d = dim; if (come('(')) d = tamano();
        var recibe = falta && dentro.recibe.indexOf(q.v) >= 0, es2 = falta && !recibe;
        var v = { t: b.t, tp: b.tp, d: d ? d.map(function (c) { return typeof c === 'number' ? c : -1; }) : null, l: q.l, escrito: q.x, fija: fija, largo: b.largo, pasa: pasa, recibe: recibe, pedida: pedida, resultado: es2 && q.v === dentro.nombre };
        if (d && d.some(function (c) { return typeof c !== 'number'; })) {
          if (d.some(function (c) { return c === ':'; })) { if (!pedida && !recibe) fallar(q.l, 'Dile a `' + q.x + '` cuántos datos caben: `(5)`. Los dos puntos son para `allocatable` o para lo que recibe una función.'); v.abierta = true; } else {
            if (!dentro) fallar(q.l, 'El tamaño de una lista es un número entero fijo, mayor que cero. Si se decide al ejecutar, usa `allocatable`.');
            v.dd = d;
          }
        } else if (pedida && b.largo !== ':') fallar(q.l, 'Una lista `allocatable` se declara sin tamaño: `' + q.x + '(:)`. El tamaño se pide después, con `allocate`.');
        if (pasa && !recibe) fallar(q.l, '`intent` es solo para lo que la función recibe entre paréntesis, y `' + q.x + '` no está ahí.');
        if (b.largo === '*' && !recibe && !fija) fallar(q.l, 'Dile a `character` cuántas letras guarda: `character(len=10) :: nombre`.');
        if (b.largo === ':' && !pedida) fallar(q.l, 'Un texto con `len=:` se declara con `allocatable`.');
        if (typeof b.largo !== 'number' && b.t === 'character') v.libre = true, v.largo = null;
        if (es('=')) {
          if (!dobles) fallar(q.l, 'Para dar un valor al declarar hacen falta los `::`: `' + x.x + ' :: ' + q.x + ' = …`.');
          if (recibe) fallar(q.l, '`' + q.x + '` llega de fuera, así que no se le da un valor al declararla.');
          p++; var ini = expr(); encaja(q, v, ini); fijos(ini);
          v.conValor = true; v.guardada = !!dentro;
          if (v.libre && fija) { v.largo = ini.largo; v.libre = false; }
          var puesto = valor(ini, fijas());
          if (campos) v.inicio = guardar(v, puesto, ini.t, q.l);
          else v.valor = guardar(v, !dentro && valores && tiene(valores, q.v) ? valores[q.v] : puesto, ini.t === 'character' || ini.t === 'logical' || !tiene(NOMBRES, ini.t) ? ini.t : valores && tiene(valores, q.v) ? 'double' : ini.t, q.l);
        } else if (fija) fallar(q.l, '`parameter` es para un dato que no cambia, así que necesita su valor aquí mismo: `' + q.x + ' = …`.');
        if (es('==')) fallar(ve().l, 'Para dar un valor se usa un solo `=`.');
        if (guardada) v.guardada = !!dentro;
        if (recibe) v.orden = antes.orden;
        base[q.v] = v;
        if (campos) campos.orden.push(q.v);
      } while (come(','));
      if (ve().t !== 'fin') fallar(ve().l, ve().t === 'nombre' ? 'Entre dos variables va una coma.' : 'En esta línea sobra algo: ' + dicho(ve()) + '.');
    }
    function tamano() {
      var d = [];
      do {
        if (come(':')) { d.push(':'); continue; }
        var e = expr(), c = e.t === 'integer' && !e.n ? constante(e) : null;
        if (es(':')) fallar(ve().l, 'Escribe solo cuántos datos caben: `(5)`.');
        if (c === null && e.t === 'integer' && !e.n && dentro) d.push(e); else d.push(fijo(e, 'El tamaño de una lista'));
      } while (come(','));
      if (d.length > 2) fallar(ve().l, 'Este editor usa listas y tablas: como mucho, filas y columnas.');
      if (total(d.map(function (c) { return typeof c === 'number' ? c : -1; })) > MAX_LISTA) fallar(ve().l, 'El tamaño de una lista es demasiado grande para este editor.');
      pide(')'); return d;
    }
    function fijo(e, que) {
      var v = e.t === 'integer' && !e.n ? constante(e) : null;
      if (v === null || v < 1) fallar(e.l, que + ' es un número entero fijo, mayor que cero.');
      if (v > MAX_LISTA) fallar(e.l, que + ' es demasiado grande para este editor.');
      return v;
    }
    function fijos(e) { // el valor inicial no puede depender de otra variable
      if (!e || typeof e !== 'object') return;
      if (e.k === 'cada') return;
      if (e.k === 'llama') fallar(e.l, 'Al declarar solo se pueden poner valores fijos. Calcula esto más abajo, en su propia línea.');
      if (e.k === 'ref') { if (!vars[e.v].fija) fallar(e.l, 'Al declarar solo se pueden poner valores fijos. Calcula esto más abajo, en su propia línea.'); return; }
      if (e.k === 'nuevo') { Object.keys(e.v).forEach(function (k) { fijos(e.v[k]); }); return; }
      if (e.a && !Array.isArray(e.a)) fijos(e.a); if (e.b) fijos(e.b);
      (Array.isArray(e.a) ? e.a : e.k === 'lista' ? e.v : []).forEach(fijos);
    }
    function encaja(q, v, e) {
      var a = v.d ? v.d.length : 0, b = e.n ? forma(e).length : 0;
      if (b && !a) fallar(q.l, '`' + q.x + '` guarda un solo dato, y a la derecha hay ' + (b === 2 ? 'una tabla.' : e.n > 0 ? 'una lista de ' + e.n + '.' : 'una lista.'));
      if (b && a !== b) fallar(q.l, a === 2 ? '`' + q.x + '` es una tabla, y a la derecha hay una lista. Dale forma con `reshape`.' : '`' + q.x + '` es una lista, y a la derecha hay una tabla.');
      if (b && !(v.pedida && !v.parte)) v.d.forEach(function (n, i) { if (n > 0 && forma(e)[i] > 0 && n !== forma(e)[i]) fallar(q.l, a === 2 ? '`' + q.x + '` es de ' + dichaForma(v.d) + ', y a la derecha hay una tabla de ' + dichaForma(forma(e)) + '.' : 'En `' + q.x + '` caben ' + n + ' datos, y a la derecha hay ' + forma(e)[i] + '.'); });
      if (esNumero(v.t) !== esNumero(e.t) || (!esNumero(v.t) && v.t !== e.t)) {
        fallar(q.l, '`' + q.x + '` guarda ' + quees(v.t) + ', y a la derecha hay ' + quees(e.t) + '.' + (v.sola ? ' Declárala arriba con su tipo.' : ''));
      }
    }
    function definirTipo() { // «type :: punto» … «end type punto»
      var x = t[p++]; come('::');
      var q = ve(); if (q.t !== 'nombre') fallar(x.l, 'Después de `type ::` va el nombre del tipo nuevo: `type :: punto`.');
      p++; fin();
      if (tipos[q.v]) fallar(q.l, 'El tipo `' + q.x + '` ya existe.');
      var campos = Object.create(null); campos.orden = [];
      for (f++; ; f++) {
        if (f >= filas.length) fallar(x.l, 'A este `type` le falta su `end type ' + q.x + '`.');
        abrir();
        if (/^end/.test(ve().v)) break;
        if (!esDeclaracion()) fallar(ve().l, 'Entre `type` y `end type` van solo los campos, cada uno con su tipo: `real :: x`.');
        declarar(campos);
      }
      cierra('type', x.l, q.v, q.x);
      if (!campos.orden.length) fallar(x.l, 'El tipo `' + q.x + '` no tiene ningún campo.');
      var orden = campos.orden; delete campos.orden;
      tipos[q.v] = { escrito: q.x, campos: campos, orden: orden };
    }

    // --- Instrucciones
    function condicion(de) {
      pide('(', 'La condición de `' + de + '` va entre paréntesis: `' + de + ' (x > 5)`.');
      var c = expr();
      if (es('=')) fallar(ve().l, 'Para comparar se usan dos iguales: `==`. Uno solo guarda un valor.');
      pide(')', 'A la condición le falta su paréntesis `)`, y ' + dicho(ve()) + '.');
      if (de === 'where') { if (c.t !== 'logical' || !c.n) fallar(c.l, 'La condición de `where` pregunta por una lista entera: `where (v < 0)`.'); return c; }
      if (c.t === 'logical' && c.n) fallar(c.l, 'Aquí se pregunta por la lista entera. Un `if` mira un dato cada vez, con su posición: `lista(i) > 5`. O usa `any` o `all`.');
      if (c.t !== 'logical') fallar(c.l, 'Entre los paréntesis va una condición, como `x > 5`.');
      return c;
    }
    function mostrar() {
      var x = t[p++], fmt = null, sigueLinea = false, en = null;
      if (x.v === 'write') {
        pide('(', 'Se escribe `write (*, *)`.');
        if (!come('*')) {
          if (ve().t !== 'nombre') fallar(x.l, 'Se escribe `write (*, *)`, con dos asteriscos.');
          en = deNombre(t[p++]);
          if (en.k !== 'ref' || en.t !== 'character' || en.n) fallar(x.l, 'Lo primero de `write` es un asterisco, para la pantalla, o una variable de texto donde escribir.');
          cambiar({ v: en.v, x: vars[en.v].escrito, l: x.l }, vars[en.v]);
        }
        pide(',', 'Se escribe `write (*, *)`, con dos asteriscos.');
        if (!come('*')) fmt = formato();
        if (come(',')) {
          if (!comePalabra('advance')) fallar(ve().l, 'Aquí puede ir `advance=\'no\'`, para seguir en la misma línea.');
          pide('='); if (ve().t !== 'texto' || !/^(no|yes)$/i.test(ve().v)) fallar(ve().l, 'Se escribe `advance=\'no\'`.');
          if (!fmt) fallar(x.l, '`advance=\'no\'` necesita un formato: `write (*, \'(a)\', advance=\'no\') \'Hola\'`.');
          sigueLinea = /no/i.test(t[p++].v);
        }
        pide(')');
      } else {
        if (es('(')) fallar(x.l, 'En Fortran, `print` no lleva paréntesis: `print *, \'Hola\'`.');
        if (!come('*')) {
          if (ve().t === 'fin') fallar(x.l, 'Después de `print` van un asterisco y una coma: `print *, \'Hola\'`.');
          if (ve().t !== 'texto' || !/^\s*\(/.test(ve().v)) fallar(x.l, 'Después de `print` van un asterisco y una coma: `print *, \'Hola\'`.' + (ve().t === 'texto' && ve().v[0] !== '(' && t[p + 1].v === ',' ? ' Si es un formato, va entre paréntesis dentro de las comillas: `\'(i5)\'`.' : ''));
          fmt = formato();
        }
        if (ve().t !== 'fin') pide(',', fmt ? 'Después del formato va una coma: `print \'(a)\', \'Hola\'`.' : 'Después de `print *` va una coma: `print *, \'Hola\'`.');
        else return { k: 'print', v: [], f: fmt, l: x.l };
        if (ve().t === 'fin') fallar(x.l, 'Después de la coma falta lo que quieres mostrar.');
      }
      var v = [];
      if (ve().t !== 'fin') {
        do v.push(conCiclo() ? cada() : expr()); while (come(','));
        if (ve().t === 'texto' || ve().t === 'nombre' || ve().t === 'numero') fallar(ve().l, 'Entre las cosas que muestras va una coma. Falta una antes de ' + dicho(ve()).replace('hay ', '') + '.');
        if (es('=')) fallar(ve().l, '`print` muestra datos, no los guarda. Haz la cuenta en otra línea.');
        fin();
      }
      return { k: 'print', v: v, f: fmt, l: x.l, junto: sigueLinea, en: en };
    }
    function formato() {
      var x = ve();
      if (x.t === 'nombre' && vars[x.v] && vars[x.v].fija && vars[x.v].t === 'character') { p++; return leerFormato(vars[x.v].valor, x.l); }
      if (x.t !== 'texto') fallar(x.l, 'El formato va entre comillas: `\'(a, f6.2)\'`.');
      p++; return leerFormato(x.v, x.l);
    }
    function leeDe() { // «read (texto, *) n»
      var x = t[p++];
      if (!come('(') || es('*')) fallar(x.l, 'Aquí nadie escribe en el teclado: los datos van en el programa. `read` sirve para sacar números de un texto: `read (texto, *) n`.');
      var q = expr(); if (q.t !== 'character' || q.n) fallar(x.l, 'Lo primero de `read` es el texto de donde se leen los números: `read (texto, *) n`.');
      pide(','); pide('*', 'Después de la coma va un asterisco: `read (texto, *) n`.'); pide(')');
      var v = [];
      do {
        var y = ve(); if (y.t !== 'nombre') fallar(x.l, 'Aquí va la variable donde se guarda lo leído, y ' + dicho(y) + '.');
        p++; guardando = true; var r = deNombre(y); guardando = false;
        if (r.k !== 'ref') fallar(x.l, 'Aquí va una variable.');
        cambiar(y, vars[y.v]); v.push(r);
      } while (come(','));
      fin();
      return { k: 'lee', de: q, v: v, l: x.l };
    }

    // Un bloque termina en una línea de cierre, que se queda sin leer.
    function bloque(de, abierto, ciclo) {
      var s = [];
      if (++hondo > MAX_ANIDADO) fallar(abierto, 'Hay demasiados bloques, uno dentro de otro.');
      while (f < filas.length) {
        abrir();
        var x = ve();
        if (x.t === 'nombre' && CIERRES.test(x.v) && !(t[1].t === 'signo' && (t[1].v === '=' || (vars[x.v] && t[1].v === '(')))) { hondo--; return s; }
        if (de === 'program' || de === 'function' || de === 'subroutine' ? false : esUnidad()) break;
        s.push.apply(s, linea(de, ciclo));
        f++;
      }
      if (de === 'program') fallar(ultima, 'Al programa le falta su última línea: `end program ' + escrito + '`.');
      fallar(abierto, 'A este `' + de + '` le falta su `end ' + de + '`, que es lo que lo cierra.');
    }
    function esUnidad() { return t.some(function (y, i) { return y.t === 'nombre' && (y.v === 'function' || y.v === 'subroutine') && i < 6 && t[i + 1].t === 'nombre'; }); }
    function cierra(que, abierto, v, x) { // «end if» o «endif»; las funciones y los tipos repiten su nombre
      var y = ve();
      if (y.v === 'end' + que) p++; else if (y.v === 'end' && esPalabra(que, 1)) p += 2;
      else if (y.v === 'end' && t[1].t === 'fin' && v) p++;
      else if (v && y.v !== 'end' && !/^end/.test(y.v)) fallar(y.l, 'No esperaba `' + y.x + '` aquí. A `' + x + '` le falta su `end ' + que + ' ' + x + '`.');
      else fallar(y.l, 'Aquí se cierra otra cosa, pero ' + (v ? '`' + x + '`' : 'el `' + que + '`') + ' de la línea ' + abierto + ' sigue abierto. Le falta su `end ' + que + (v ? ' ' + x : '') + '`.');
      if (v && ve().t === 'nombre') { if (ve().v !== v) fallar(y.l, 'Aquí se cierra `' + ve().x + '`, y lo que está abierto se llama `' + x + '`. Los dos nombres tienen que ser iguales.'); p++; }
      fin();
    }
    function linea(de, ciclo) {
      var x = ve();
      if (x.t !== 'nombre') fallar(x.l, x.t === 'texto' ? 'Un texto solo no hace nada. Para mostrarlo: `print *, \'…\'`.' : 'Una instrucción no puede empezar así: ' + dicho(x) + '.');
      var sig = t[1], asigna = sig.t === 'signo' && (sig.v === '=' || ((sig.v === '(' || sig.v === '%') && vars[x.v]));
      if (!asigna) {
        if (x.v === 'program') fallar(x.l, 'Solo puede haber una línea `program`, la primera.');
        if (x.v === 'implicit') fallar(x.l, '`implicit none` va justo después de la primera línea, antes de las variables.');
        if (x.v === 'use') fallar(x.l, '`use` va justo después de la línea `program`, antes de `implicit none`.');
        if (esDeclaracion() || (x.v === 'type' && (sig.v === '::' || sig.t === 'nombre'))) fallar(x.l, 'Las variables se declaran arriba, antes de la primera instrucción. Sube esta línea.');
        if (esUnidad()) fallar(x.l, 'Las funciones y las subrutinas van al final del programa, después de una línea que dice `contains`.');
        if (x.v === 'print' || x.v === 'write') return [mostrar()];
        if (x.v === 'read') return [leeDe()];
        if (x.v === 'if') return [si(ciclo)];
        if (x.v === 'do') return [repite()];
        if (x.v === 'select') return [elige(ciclo)];
        if (x.v === 'where') return [donde()];
        if (x.v === 'call') return [llamaA()];
        if (x.v === 'allocate' || x.v === 'deallocate') return [pideSitio()];
        if (x.v === 'return' && sig.t === 'fin') { if (!dentro) fallar(x.l, '`return` sale de una función o de una subrutina, y aquí no hay ninguna. Para terminar el programa: `stop`.'); return [{ k: 'return', l: x.l }]; }
        if (x.v === 'exit' || x.v === 'cycle') {
          p++; fin(); if (!ciclo) fallar(x.l, '`' + x.x + '` solo se usa dentro de un `do`.');
          return [{ k: x.v, l: x.l }];
        }
        if (x.v === 'stop' && sig.t === 'fin') return [{ k: 'stop', l: x.l }];
        if (x.v === 'continue' && sig.t === 'fin') return [];
        if (x.v === 'then') fallar(x.l, '`then` va al final de la línea del `if`.');
        if (procs[x.v]) fallar(x.l, procs[x.v].es === 'function' ? '`' + x.x + '` es una función: devuelve un valor, y aquí nadie lo usa. Muéstralo o guárdalo: `r = ' + x.x + '(…)`.' : 'Una subrutina se usa con `call`: `call ' + x.x + '(…)`.');
        if (tiene(DE_OTRO, x.v)) fallar(x.l, DE_OTRO[x.v]);
        if (DESPUES.indexOf(x.v) >= 0) variable(x);
        if (cerca(x.v, 'print')) fallar(x.l, 'No conozco `' + x.x + '`. ¿Querías escribir `print`?');
        if (sig.v === '==') fallar(x.l, 'Para guardar un valor se usa un solo `=`.');
        if (x.v === 'return') fallar(x.l, 'En Fortran, `return` no lleva ningún valor. La respuesta se guarda en el nombre de la función: `' + (dentro ? dentro.escrito || dentro.nombre || 'doble' : 'doble') + ' = …`.');
        if (sig.v === '::' && tipos[x.v]) fallar(x.l, 'Para usar tu tipo se escribe `type(' + x.x + ') ::`.');
        if (sig.v === '::') fallar(x.l, 'No existe el tipo `' + x.x + '`. Los que usamos son `integer`, `real`, `logical` y `character`.');
        if (vars[x.v]) fallar(x.l, sig.t === 'fin' ? 'Esta línea nombra a `' + x.x + '`, pero no hace nada con ella.' : 'Después de `' + x.x + '` esperaba un `=`, y ' + (p = 1, dicho(ve())) + '.');
        if (sig.v === '(') fallar(x.l, 'No conozco `' + x.x + '(…)`. Si es una lista, declárala arriba con su tamaño: `real :: ' + x.x + '(5)`.');
        fallar(x.l, 'No conozco la instrucción `' + x.x + '`.');
      }
      return [guarda()];
    }
    function guarda() {
      var x = t[p++], d;
      if (tiene(FUNCIONES, x.v) && es('(') && !vars[x.v]) fallar(x.l, 'A la izquierda del `=` va una variable.');
      guardando = true; variable(x);
      d = deNombre(x); guardando = false;
      cambiar(x, vars[x.v]);
      if (es('==')) fallar(x.l, 'Para guardar un valor se usa un solo `=`.');
      pide('=', 'Después de `' + x.x + '` falta el `=`.');
      if (ve().t === 'fin') fallar(x.l, 'Después del `=` falta el valor.');
      var e = expr();
      if (es('=')) fallar(ve().l, 'Solo se puede guardar en una variable por línea.');
      if (es(',') && t[p + 1].t === 'numero') fallar(ve().l, 'Los decimales se escriben con punto, no con coma.');
      if (ve().t === 'nombre' || ve().t === 'numero' || es('(')) fallar(ve().l, 'Aquí falta un signo: ' + dicho(ve()) + ' justo después de otro dato. Para multiplicar se usa `*`.');
      fin();
      encaja(x, { t: d.t, d: d.d, sola: vars[x.v].sola, pedida: vars[x.v].pedida, parte: d.p.length }, e);
      return { k: 'pon', a: d, e: e, l: x.l };
    }
    function si(ciclo) {
      var x = t[p++], ramas = [], c = condicion('if');
      if (!comePalabra('then')) {
        if (ve().t === 'fin') fallar(x.l, 'Después de la condición falta `then`: `if (x > 5) then`.');
        var q = ve();
        if (/^(if|do|end|else|integer|real|select|where)$/.test(q.v)) fallar(q.l, 'En un `if` de una sola línea va una instrucción sencilla. Si no, usa `then` y `end if`.');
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
      var x = t[p++], nodo, cuenta1 = null;
      if (comePalabra('while')) { nodo = { k: 'mientras', c: condicion('do while'), l: x.l }; fin(); }
      else if (ve().t === 'fin') nodo = { k: 'mientras', c: { k: 'num', v: true, t: 'logical', n: 0 }, l: x.l };
      else {
        var v = ve();
        if (v.t !== 'nombre') fallar(x.l, 'Un ciclo se escribe así: `do i = 1, 5`.');
        p++;
        var d = variable(v);
        if (d.t !== 'integer' || d.d) fallar(v.l, 'La variable que cuenta en un `do` es un número entero: `integer :: ' + v.x + '`.');
        cambiar(v, d);
        pide('=', 'Un ciclo se escribe así: `do ' + v.x + ' = 1, 5`.');
        var r = [expr()];
        if (!es(',')) fallar(x.l, 'Falta hasta dónde cuenta: `do ' + v.x + ' = 1, 5`. Los dos números van separados por una coma.');
        while (come(',')) r.push(expr());
        fin(); if (r.length > 3) fallar(x.l, 'Un `do` lleva como mucho tres números: desde, hasta y de cuánto en cuánto.');
        hasta(r);
        nodo = { k: 'do', v: v.v, r: r, l: x.l }; cuenta1 = v.v;
      }
      f++;
      if (cuenta1) contando.push(cuenta1);
      nodo.s = bloque('do', x.l, true);
      if (cuenta1) contando.pop();
      cierra('do', x.l);
      return nodo;
    }
    function elige(ciclo) { // «select case (x)»
      var x = t[p++], r = [], otro = false, vistos = [];
      if (!comePalabra('case')) fallar(x.l, 'Se escribe `select case (dato)`.');
      pide('(', 'Lo que se mira va entre paréntesis: `select case (dia)`.'); var e = expr(); pide(')'); fin();
      if ((e.t !== 'integer' && e.t !== 'character' && e.t !== 'logical') || e.n) fallar(x.l, '`select case` mira un número entero o un texto' + (e.t === 'real' || e.t === 'double' ? '. Con decimales se usa `if`.' : '.'));
      f++;
      for (;;) {
        if (f >= filas.length) fallar(x.l, 'A este `select` le falta su `end select`, que es lo que lo cierra.');
        abrir(); var y = ve();
        if (y.v !== 'case') { if (/^end/.test(y.v)) break; fallar(y.l, 'Dentro de `select case`, lo primero es un `case`: `case (1)`.'); }
        p++;
        var c = null;
        if (comePalabra('default')) { if (otro) fallar(y.l, 'Solo puede haber un `case default`.'); otro = true; } else {
          pide('(', 'Los valores de un `case` van entre paréntesis: `case (1)`. Para los demás: `case default`.'); c = [];
          do {
            var q = { de: es(':') ? null : expr() }; if (come(':')) { q.rango = true; q.a = es(')') || es(',') ? null : expr(); }
            [q.de, q.a].forEach(function (z) {
              if (!z) return;
              if (z.t !== e.t) fallar(y.l, 'Aquí se mira ' + quees(e.t) + ', y este `case` tiene ' + quees(z.t) + '.');
              fijos(z);
            });
            var lo = q.de ? valor(q.de, fijas()) : null, hi = q.rango ? (q.a ? valor(q.a, fijas()) : null) : lo;
            if (typeof lo === 'string') { lo = lo.replace(/ +$/, ''); if (!q.rango) hi = lo; }
            vistos.forEach(function (z) { if ((z[0] === null || hi === null || z[0] <= hi) && (z[1] === null || lo === null || lo <= z[1])) fallar(y.l, 'Este `case` repite un valor que ya está en otro.'); });
            if (lo === null || hi === null || lo <= hi) vistos.push([lo, hi]);
            c.push([lo, hi]);
          } while (come(','));
          pide(')');
        }
        fin(); f++;
        r.push({ c: c, s: bloque('select', x.l, ciclo) });
        if (ve().v !== 'case') break;
      }
      cierra('select', x.l);
      return { k: 'elige', e: e, r: r, l: x.l };
    }
    function donde() {
      var x = t[p++], r = [], c = condicion('where');
      function solo(s) { s.forEach(function (q) { if (q.k !== 'pon' || !q.a.n) fallar(q.l, 'Dentro de `where` solo se guardan listas enteras: `v = 0`.'); juntar(q.l, c, q.a); }); return s; }
      if (ve().t !== 'fin') { if (ve().t !== 'nombre') fallar(x.l, 'Después de la condición va lo que se guarda: `where (v < 0) v = 0`.'); t = t.slice(p); p = 0; return { k: 'donde', r: [{ c: c, s: solo([guarda()]) }], l: x.l }; }
      f++; r.push({ c: c, s: solo(bloque('where', x.l, false)) });
      while (ve().v === 'elsewhere' || (ve().v === 'else' && esPalabra('where', 1))) {
        p += ve().v === 'elsewhere' ? 1 : 2; var c2 = es('(') ? condicion('where') : null; fin(); f++;
        r.push({ c: c2, s: solo(bloque('where', x.l, false)) });
      }
      cierra('where', x.l);
      return { k: 'donde', r: r, l: x.l };
    }
    function llamaA() {
      var c = t[p++], x = ve();
      if (x.t !== 'nombre') fallar(c.l, 'Después de `call` va el nombre de una subrutina.');
      p++;
      if (!procs[x.v]) fallar(x.l, 'No hay ninguna subrutina llamada `' + x.x + '`. Escríbela después de `contains`.', x.v);
      if (procs[x.v].es === 'function') fallar(x.l, '`' + x.x + '` es una función: se usa en una cuenta, no con `call`.');
      var e = propia(x, true); fin();
      return { k: 'call', e: e, l: x.l };
    }
    function pideSitio() {
      var x = t[p++], v = [];
      pide('(', 'Se escribe `' + x.x + ' (' + (x.v === 'allocate' ? 'lista(5)' : 'lista') + ')`.');
      do {
        var q = ve(); if (q.t !== 'nombre') fallar(x.l, 'Aquí va el nombre de una lista, y ' + dicho(q) + '.');
        p++; var d = variable(q), r = [];
        if (!d.pedida) fallar(x.l, '`' + q.x + '` no se declaró con `allocatable`, así que su sitio ya está reservado.');
        if (x.v === 'allocate') {
          pide('(', 'Di cuántos datos caben: `allocate (' + q.x + '(5))`.');
          do { var e = expr(); if (e.t !== 'integer' || e.n) fallar(x.l, 'Cuántos datos caben es un número entero.'); r.push(e); } while (come(','));
          pide(')'); if (r.length !== d.d.length) fallar(x.l, d.d.length === 2 ? '`' + q.x + '` es una tabla: di las filas y las columnas.' : '`' + q.x + '` es una lista: di un solo tamaño.');
        }
        d.cambia = true; v.push({ v: q.v, d: r });
      } while (come(','));
      pide(')'); fin();
      return { k: x.v, v: v, l: x.l };
    }

    // --- Funciones, subrutinas y módulos
    function implicito() {
      p++;
      if (!comePalabra('none')) fallar(ve().l, 'Se escribe `implicit none`.');
      fin(); ninguna = true;
    }
    function especificar(suyas) { // las líneas de arriba: «use», «implicit none», tipos y variables
      var hayVars = false;
      for (; f < filas.length; f++) {
        abrir();
        if (ve().t !== 'nombre' || sigue('=')) return;
        if (ve().v === 'use') {
          p++; if (come(',')) { comePalabra('intrinsic'); pide('::'); } var x = ve(); if (x.t !== 'nombre') fallar(x.l, 'Después de `use` va el nombre de un módulo.');
          if (!modulos[x.v]) fallar(x.l, 'No hay ningún módulo llamado `' + x.x + '`. Va escrito antes de la línea `program`.', x.v);
          p++;
          var de = modulos[x.v], solo = null;
          if (come(',')) { if (!comePalabra('only')) fallar(x.l, 'Después de la coma va `only:` y lo que quieres usar.'); pide(':'); solo = []; do { var y = ve(); if (!de.vars[y.v] && !de.procs[y.v] && !de.tipos[y.v]) fallar(x.l, 'El módulo `' + x.x + '` no tiene nada llamado `' + (y.x || y.v) + '`.'); solo.push(y.v); p++; } while (come(',')); }
          fin(); if (hayVars || ninguna === suyas) fallar(x.l, '`use` va antes de `implicit none` y de las variables.');
          [[vars, de.vars], [procs, de.procs], [tipos, de.tipos]].forEach(function (par) { Object.keys(par[1]).forEach(function (k) { if (!solo || solo.indexOf(k) >= 0) par[0][k] = par[1][k]; }); });
        } else if (ve().v === 'implicit') { if (hayVars) fallar(ve().l, '`implicit none` va justo después de la primera línea, antes de las variables.'); implicito(); suyas = true; } else if (esDeclaracion() && !esUnidad()) { declarar(); hayVars = true; } else if (ve().v === 'type' && (sigue('::') || t[p + 1].t === 'nombre')) { definirTipo(); hayVars = true; } else return;
      }
    }
    function cabecera() { // la primera línea de una función y sus variables. El cuerpo se lee después.
      abrir();
      var x = ve(), pr = { es: null, recibe: [], recursiva: false, elemental: false, l: x.l, casa: vars }, tipo = null, y;
      while (ve().t === 'nombre' && ve().v !== 'function' && ve().v !== 'subroutine') {
        if (comePalabra('recursive')) pr.recursiva = true; else if (comePalabra('elemental')) pr.elemental = true; else if (comePalabra('pure')) pr.pura = true;
        else if (esDeclaracion()) tipo = tipoDe(); else fallar(x.l, 'Después de `contains` van funciones y subrutinas, y aquí ' + dicho(x) + '.');
      }
      if (ve().t !== 'nombre') fallar(x.l, 'Después de `contains` van funciones y subrutinas, y aquí ' + dicho(x) + '.');
      pr.es = t[p++].v; y = ve();
      if (y.t !== 'nombre') fallar(x.l, 'Después de `' + pr.es + '` va su nombre.');
      p++; pr.nombre = y.v; pr.escrito = y.x;
      if (tiene(procs, y.v)) fallar(y.l, 'Ya hay otra función o subrutina llamada `' + y.x + '`.');
      if (tiene(vars, y.v)) fallar(y.l, '`' + y.x + '` ya es una variable, declarada en la línea ' + vars[y.v].l + '. No hace falta declarar la función arriba.');
      pr.vars = Object.create(vars);
      if (es('(')) {
        p++;
        if (!es(')')) do { var q = ve(); if (q.t !== 'nombre') fallar(q.l, esDeclaracion() ? 'Entre los paréntesis van solo los nombres. Su tipo se dice debajo.' : 'Aquí va el nombre de lo que recibe, y ' + dicho(q) + '.'); if (t[p + 1].t === 'nombre') fallar(q.l, 'Entre los paréntesis van solo los nombres, separados por comas. Su tipo se dice debajo: `real, intent(in) :: x`.'); p++; if (pr.recibe.indexOf(q.v) >= 0) fallar(q.l, '`' + q.x + '` está dos veces.'); pr.recibe.push(q.v); pr.vars[q.v] = { falta: true, l: q.l, escrito: q.x }; } while (come(','));
        pide(')');
      } else if (pr.es === 'function') fallar(y.l, 'Una función lleva paréntesis, aunque no reciba nada: `function ' + y.x + '()`.');
      pr.res = pr.es === 'function' ? y.v : null; var ex = y.x;
      if (comePalabra('result')) { pide('('); if (ve().t !== 'nombre' || !pr.res) fallar(y.l, 'Se escribe `result(r)`, y solo en una función.'); pr.res = ve().v; ex = ve().x; p++; pide(')'); }
      fin();
      if (pr.res) pr.vars[pr.res] = tipo ? { t: tipo.t, tp: tipo.tp, d: null, largo: typeof tipo.largo === 'number' ? tipo.largo : tipo.largo ? null : undefined, libre: !!tipo.largo && typeof tipo.largo !== 'number', l: y.l, escrito: ex, resultado: pr.res === y.v } : { falta: true, l: y.l, escrito: ex };
      procs[y.v] = pr;
      en(pr, function () {
        f++; especificar(false);
        [].concat(pr.recibe, pr.res || []).forEach(function (k) {
          var v = pr.vars[k];
          if (!v.falta) return;
          if (!ninguna && k !== pr.res) { pr.vars[k] = { t: /^[i-n]/.test(k) ? 'integer' : 'real', d: null, l: v.l, escrito: v.escrito, sola: true, recibe: true }; return; }
          fallar(v.l, k === pr.res ? 'Falta decir qué devuelve `' + pr.escrito + '`. Ponlo delante: `real function ' + pr.escrito + '(…)`' + (k !== pr.nombre ? ', o declara `' + v.escrito + '` debajo.' : '.') : 'Falta declarar `' + v.escrito + '`, que `' + pr.escrito + '` recibe entre paréntesis: `real, intent(in) :: ' + v.escrito + '`.');
        });
        pr.desde = f;
      });
      for (; f < filas.length; f++) {
        abrir();
        if (ve().v === 'endfunction' || ve().v === 'endsubroutine' || (ve().v === 'end' && (t[1].t === 'fin' || /^(function|subroutine)$/.test(t[1].v)))) { pr.hasta = f; f++; return pr; }
        if (esUnidad() && !/^end/.test(ve().v)) break;
      }
      fallar(y.l, 'A `' + y.x + '` le falta su última línea: `end ' + pr.es + ' ' + y.x + '`.');
    }
    function en(pr, hacer) { // trabaja dentro de una función, con sus variables
      var a = [vars, dentro, ninguna, contando, nombre, procs, tipos]; vars = pr.vars; dentro = pr; contando = []; nombre = null; procs = Object.create(procs); tipos = Object.create(tipos);
      hacer();
      vars = a[0]; dentro = a[1]; ninguna = a[2]; contando = a[3]; nombre = a[4]; procs = a[5]; tipos = a[6];
    }
    function cuerpoDe(pr) {
      en(pr, function () {
        f = pr.desde; abrir();
        pr.s = bloque(pr.es, pr.l, false);
        if (f !== pr.hasta) { var y = ve(); fallar(y.l, sobra(y)); }
        cierra(pr.es, pr.l, pr.nombre, pr.escrito);
      });
    }
    function sobra(y) {
      var q = /^else/.test(y.v) ? 'if' : y.v === 'case' ? 'select' : y.v === 'elsewhere' ? 'where' : null;
      if (q) return 'Este `' + y.v + '` no tiene su `' + q + '`.';
      if (y.v === 'contains') return '`contains` va una sola vez, al final del programa.';
      return 'Este cierre sobra: no hay ningún `' + (y.v.slice(3) || t[1].v || '') + '` abierto.';
    }
    function contiene() { // desde la línea «contains»: primero todas las cabeceras
      var lista = [];
      p++; fin(); f++;
      while (f < filas.length) { abrir(); if (ve().v === 'end' || ve().v === 'endprogram' || ve().v === 'endmodule') break; lista.push(cabecera()); }
      if (!lista.length) fallar(ultima, 'Después de `contains` van funciones o subrutinas, y no hay ninguna.');
      return lista;
    }
    function buscaContains(de) { for (var i = de; i < filas.length; i++) if (filas[i][0].v === 'contains' && filas[i][1].t === 'fin') return i; return -1; }
    function modulo() {
      abrir(); p++;
      var x = ve(); if (x.t !== 'nombre') fallar(ultima, 'Después de `module` va su nombre.'); p++; fin(); f++;
      vars = Object.create(null); procs = Object.create(null); tipos = Object.create(null); ninguna = false; nombre = x.v; dentro = null;
      especificar(true);
      if (f >= filas.length) fallar(x.l, 'Al módulo le falta su última línea: `end module ' + x.x + '`.');
      if (ve().v === 'contains') { var hechas = contiene(), sale = f; hechas.forEach(cuerpoDe); f = sale; }
      if (f >= filas.length) fallar(x.l, 'Al módulo le falta su última línea: `end module ' + x.x + '`.');
      abrir();
      if (!/^end/.test(ve().v)) fallar(ve().l, 'En un módulo no van instrucciones sueltas: solo tipos, variables y, después de `contains`, funciones y subrutinas.');
      cierra('module', x.l, x.v, x.x); f++;
      modulos[x.v] = { vars: vars, procs: procs, tipos: tipos };
    }

    // --- El programa entero
    if (!filas.length) fallar(1, 'Todavía no hay nada que ejecutar. Empieza por `program`, como en el ejemplo.');
    abrir();
    while (esPalabra('module') && t[1].t === 'nombre') { modulo(); if (f >= filas.length) fallar(ultima, 'Falta el programa principal: `program` y su nombre, después del módulo.'); abrir(); }
    var x0 = ve();
    if (!esPalabra('program')) fallar(x0.l, esUnidad() ? 'Las funciones van dentro del programa, después de una línea que dice `contains`. Lo primero es `program` y su nombre.' : x0.t === 'nombre' && tiene(DE_OTRO, x0.v) ? DE_OTRO[x0.v] : 'Un programa de Fortran empieza con la palabra `program` y su nombre: `program saludo`.');
    vars = Object.create(null); procs = Object.create(null); tipos = Object.create(null); ninguna = false; dentro = null;
    p++;
    if (ve().t !== 'nombre') fallar(x0.l, 'Después de `program` va el nombre del programa: `program saludo`.');
    nombre = ve().v; escrito = ve().x; p++; fin('El nombre del programa es una sola palabra, sin espacios ni guiones.'); f++;
    especificar(true);
    var desde = f, hay = buscaContains(f), suyas = [], despues = -1;
    if (hay >= 0) { f = hay; abrir(); suyas = contiene(); despues = f; f = desde; }
    tramo = { de: desde < filas.length ? filas[desde][0].l : 0 };
    var principal = vars, cuerpo = bloque('program', x0.l, false), y = ve();
    tramo.a = y.l;
    if (y.v === 'contains' && t[1].t === 'fin') { suyas.forEach(cuerpoDe); f = despues; if (f >= filas.length) fallar(ultima, 'Al programa le falta su última línea: `end program ' + escrito + '`.'); abrir(); y = ve(); }
    if (/^(else|case|elsewhere|contains)/.test(y.v) || /^end(if|do|select|where|function|subroutine|type|module)$/.test(y.v) || (y.v === 'end' && t[1].t === 'nombre' && tiene(DICE, t[1].v) && t[1].v !== 'program')) fallar(y.l, sobra(y));
    p++;
    if (y.v === 'end' && ve().t !== 'fin' && !comePalabra('program')) fallar(y.l, 'El programa termina con `end program ' + escrito + '`.');
    if (ve().t === 'nombre') { if (ve().v !== nombre) fallar(y.l, 'El programa se llama `' + escrito + '`, y aquí dice `' + ve().x + '`. Los dos nombres tienen que ser iguales.'); p++; }
    fin();
    if (f + 1 < filas.length) { f++; abrir(); fallar(ve().l, esUnidad() ? 'Las funciones van dentro del programa: antes de `end program`, después de una línea que dice `contains`.' : 'Después de `end program` ya no va nada.'); }
    if (prueba) {
      filas = instrucciones(prueba + '\nend program'); f = 0; vars = Object.create(principal); nombre = null; ninguna = false;
      especificar(true); cuerpo = bloque('program', 1, false);
    }
    return { s: cuerpo, vars: principal, todas: vars, procs: procs, tramo: tramo };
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

  // ---------- El valor de cada expresión ----------

  function valor(e, m) {
    switch (e.k) {
      case 'num': return e.v;
      case 'par': return valor(e.a, m);
      case 'lista': case 'cada': return juntos(e, m);
      case 'ref': return leer(e, m);
      case 'nuevo': return construir(e, m);
      case 'llama': return llamar(e, m);
      case 'menos': return porCada(e, [valor(e.a, m)], function (a) { return e.t === 'integer' ? entero(-a[0], e.l) : -a[0]; }, m);
      case 'no': return porCada(e, [valor(e.a, m)], function (a) { return !a[0]; }, m);
      case 'dos':
        var a = valor(e.a, m), b = valor(e.b, m);
        m.paso(Array.isArray(a) ? a.length : Array.isArray(b) ? b.length : 1, e.l);
        return porCada(e, [a, b], function (x) { return cuenta(e, x[0], x[1]); }, m);
    }
    return deFuncion(e, m);
  }
  function deFuncion(e, m) {
    var clase = FUNCIONES[e.f], antes = m.mascara;
    if (clase === 'allocated') return m.vars[e.a[0].v].valor !== undefined;
    var junta = !/^(decimal|numero|dos|varios|aReal|aDoble|aEntero|texto|largo|busca|letra|codigo|merge)$/.test(clase);
    if (junta && antes) m.mascara = null;
    var a = e.a.map(function (x) { return valor(x, m); }), mask = e.mask ? valor(e.mask, m) : null;
    if (junta && antes) m.mascara = antes;
    m.paso(a.reduce(function (s, x) { return s + (Array.isArray(x) ? x.length : 0); }, 1), e.l);
    return junta ? conListas(e, a, mask) : porCada(e, a, function (x) { return funcion(e, x); }, m);
  }
  function juntos(e, m) { // «[1, 2, v, (i * i, i = 1, 5)]»
    var out = [];
    function mete(x) {
      if (x.k === 'cada') {
        var r = x.r.map(function (q) { return valor(q, m); }), s = r.length > 2 ? r[2] : 1, v = m.vars[x.i];
        if (s === 0) fallar(x.l, 'Un ciclo no puede contar de cero en cero: no terminaría.');
        var c = r[0], antes = v.valor; v.ciclo = m.fijo;
        for (var n = Math.max(0, Math.trunc((r[1] - r[0] + s) / s)); n > 0; n--) { m.paso(1, x.l); v.valor = c; x.v.forEach(mete); c += s; }
        v.valor = m.fijo ? antes : c; v.ciclo = false;
        return;
      }
      var y = valor(x, m);
      if (Array.isArray(y)) y.forEach(function (z) { out.push(z); }); else out.push(y);
      if (out.length > MAX_LISTA) fallar(e.l, 'Esta lista es demasiado larga para este editor.');
    }
    if (e.k === 'cada') mete(e); else e.v.forEach(mete);
    return out;
  }
  function construir(e, m) {
    var o = {};
    e.def.orden.forEach(function (k) { var c = e.def.campos[k]; o[k] = e.v[k] ? guardar(c, valor(e.v[k], m), e.v[k].t, e.l) : copia(c.inicio); });
    return o;
  }
  function copia(v) {
    if (Array.isArray(v)) { var a = v.map(copia); if (v.f) a.f = v.f; return a; }
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = copia(v[k]); }); return o; }
    return v;
  }
  function vacio(v, d) { // una variable recién creada: sus sitios existen, sus valores no
    if (d && !v.parte) { var n = total(d) > 0 ? total(d) : 0, a = new Array(n); if (d.length === 2) a.f = d.slice(); if (v.tp) for (var i = 0; i < n; i++) a[i] = vacio({ tp: v.tp }, null); return a; }
    if (v.tp) { var o = {}; v.tp.orden.forEach(function (k) { var c = v.tp.campos[k]; o[k] = c.inicio !== undefined ? copia(c.inicio) : c.pedida ? undefined : vacio(c, c.d); }); return o; }
    return undefined;
  }
  function formaDe(a) { return a.f || [a.length]; }

  function leer(e, m) {
    var v = m.vars[e.v], d = v.valor;
    if (m.fijo && !v.fija && !v.ciclo) fallar(e.l, 'Aquí va un número fijo.');
    if (e.p.length === 1 && !e.letras && !e.n && e.p[0].i && e.p[0].d.length === 1) { // lo más común: v(i)
      if (d === undefined) sinValor(e, v);
      var i = posicion(e, v, d.length, valor(e.p[0].i[0].e, m)); if (d[i] === undefined) sinValor(e, v, i + 1); return d[i];
    }
    if (d === undefined) sinValor(e, v);
    if (e.p.length || e.letras) {
      var s = lugares(e, m, false), g = s.map(function (q) {
        var x = q.o[q.k];
        if (x === undefined) sinValor(e, v, q.i);
        if (Array.isArray(x)) completa(e, v, x, m);
        if (!e.letras) return x;
        var c = letras(e, m, x.length); return x.slice(c[0] - 1, c[1]);
      });
      if (!s.forma) return g[0];
      if (s.forma.length === 2) g.f = s.forma;
      return g;
    }
    if (Array.isArray(d)) completa(e, v, d, m);
    return d;
  }
  function completa(e, v, d, m) {
    var falta = -1;
    for (var k = 0; k < d.length; k++) if (d[k] === undefined && !(m.mascara && m.mascara.length === d.length && !m.mascara[k])) { falta = k; break; }
    if (falta < 0) return;
    if (d.every(function (x) { return x === undefined; })) sinValor(e, v);
    sinValor(e, v, d.f ? (falta % d.f[0] + 1) + ', ' + (Math.floor(falta / d.f[0]) + 1) : falta + 1);
  }
  // Los sitios de la memoria a los que apunta una variable con posiciones, tramos y campos.
  function lugares(e, m, crea) {
    var v = m.vars[e.v], s = [{ o: v, k: 'valor' }], junto = null;
    e.p.forEach(function (paso) {
      if (paso.c) {
        s = [].concat.apply([], s.map(function (q) {
          var x = q.o[q.k];
          if (x === undefined) sinValor(e, v);
          if (!Array.isArray(x)) return [{ o: x, k: paso.c }];
          junto = formaDe(x);
          return x.map(function (y) { return { o: y, k: paso.c }; });
        }));
        return;
      }
      s = [].concat.apply([], s.map(function (q) {
        var a = q.o[q.k];
        if (a === undefined) { if (q.o === v) sinValor(e, v); a = q.o[q.k] = vacio({ d: paso.d }, paso.d); }
        var d = formaDe(a), ejes = paso.i.map(function (z, j) { return eje(e, v, z, d[j], m, d.length === 2 ? j + 1 : 0); });
        var nueva = []; paso.i.forEach(function (z, j) { if (z.rango || z.e.n) nueva.push(ejes[j].length); });
        if (nueva.length) junto = nueva;
        if (d.length === 1) return ejes[0].map(function (c) { return { o: a, k: c - 1, i: c }; });
        var out = [];
        ejes[1].forEach(function (c) { ejes[0].forEach(function (r) { out.push({ o: a, k: (c - 1) * d[0] + r - 1, i: r + ', ' + c }); }); });
        return out;
      }));
      m.paso(s.length, e.l);
    });
    s.forma = junto;
    return s;
  }
  function eje(e, v, z, n, m, cual) {
    if (!z.rango) {
      var x = valor(z.e, m);
      return (Array.isArray(x) ? x : [x]).map(function (i) { posicion(e, v, n, i, cual); return i; });
    }
    var s = z.s ? valor(z.s, m) : 1, de = z.de ? valor(z.de, m) : s < 0 ? n : 1, a = z.a ? valor(z.a, m) : s < 0 ? 1 : n, out = [];
    if (s === 0) fallar(e.l, 'Un tramo no puede avanzar de cero en cero.');
    var c = Math.max(0, Math.trunc((a - de + s) / s));
    if (c > 0 && (de < 1 || de > n || de + (c - 1) * s < 1 || de + (c - 1) * s > n)) fallar(e.l, 'Ese tramo no cabe en `' + v.escrito + '`, que va del 1 al ' + n + '.');
    for (var i = 0; i < c; i++) out.push(de + i * s);
    return out;
  }
  function posicion(e, v, n, i, cual) {
    if (i < 1 || i > n) {
      fallar(e.l, cual ? 'La tabla `' + v.escrito + '` tiene ' + n + (cual === 1 ? ' filas' : ' columnas') + ', y aquí se pide la ' + (cual === 1 ? 'fila ' : 'columna ') + i + '.' + (i === 0 ? ' En Fortran, la primera es la 1.' : '')
        : 'La lista `' + v.escrito + '` va del 1 al ' + n + ', y aquí se pide la posición ' + i + '.' + (i === 0 ? ' En Fortran, el primero es el 1.' : ''));
    }
    return i - 1;
  }
  function letras(e, m, n) {
    var q = e.letras, de = q.de ? valor(q.de, m) : 1, a = q.a ? valor(q.a, m) : n;
    if (a >= de && (de < 1 || a > n)) fallar(e.l, 'Este texto tiene ' + n + ' letras, y aquí se piden de la ' + de + ' a la ' + a + '.');
    return [de, Math.max(a, de - 1)];
  }
  function sinValor(e, v, i) {
    if (v.pedida && v.valor === undefined && !v.libre) fallar(e.l, '`' + v.escrito + '` todavía no tiene sitio en la memoria. Pídelo antes: `allocate (' + v.escrito + '(5))`.');
    var q = v.escrito + (i ? '(' + i + ')' : '') + (e.p || []).filter(function (x) { return x.c; }).map(function (x) { return '%' + x.c; }).join('');
    fallar(e.l, 'Aquí se usa `' + q + '`, pero todavía no tiene ningún valor.' + (v.sola ? ' No está declarada arriba: revisa si el nombre está bien escrito, y añade `implicit none` para que Fortran te avise.' : ''));
  }
  function guardar(v, d, de, l, f) { // f: la forma, si se sabe al ejecutar
    function uno(x) {
      if (x === undefined) return x;
      if (v.t === 'character') return v.largo === null || v.largo === undefined ? x : x.length > v.largo ? x.slice(0, v.largo) : x + repetir(' ', v.largo - x.length);
      if (typeof x === 'object') return copia(x);
      return convertir(x, v.t, de, l);
    }
    if (!v.d) return uno(d);
    f = f || v.d;
    if (Array.isArray(d)) {
      if (total(f) > 0 ? d.length !== total(f) : f[0] >= 0 && total(f) < 0 && f.indexOf(-1) < 0 && d.length) fallar(l, 'Aquí caben ' + Math.max(0, total(f)) + ' datos, y a la derecha hay ' + d.length + '.');
      var a = new Array(d.length); for (var k = 0; k < d.length; k++) a[k] = uno(d[k]);
      if (v.d.length === 2) a.f = d.f || f.slice();
      return a;
    }
    var out = new Array(Math.max(0, total(f)));
    for (var i = 0; i < out.length; i++) out[i] = uno(d);
    if (f.length === 2) out.f = f.slice();
    return out;
  }
  // Guarda un valor en una variable, en una posición, en un tramo o en un campo.
  function poner(r, d, de, l, m) {
    var v = m.vars[r.v], mask = m.mascara;
    if (!r.p.length && !r.letras && !(mask && v.d)) {
      if (v.pedida && v.d && Array.isArray(d)) { v.valor = guardar(v, d, de, l, formaDe(d)); return; }
      if (v.d && v.valor === undefined) sinValor({ l: l, p: [] }, v);
      if (v.d && Array.isArray(d) && (d.length !== v.valor.length || (v.valor.f && String(d.f) !== String(v.valor.f)))) fallar(l, 'En `' + v.escrito + '` caben ' + v.valor.length + ' datos, y a la derecha hay ' + d.length + '.');
      v.valor = guardar(v, d, de, l, v.d ? formaDe(v.valor) : null);
      return;
    }
    var s;
    if (r.p.length || r.letras) s = lugares(r, m, true);
    else { if (v.valor === undefined) sinValor(r, v); s = []; for (var i = 0; i < v.valor.length; i++) s.push({ o: v.valor, k: i }); s.forma = formaDe(v.valor); }
    var c = { t: r.t, tp: r.tp, largo: r.letras ? undefined : r.largo, d: null };
    if (s.forma) {
      if (Array.isArray(d) && d.length !== s.length) fallar(l, 'A la izquierda hay sitio para ' + s.length + ' datos, y a la derecha hay ' + d.length + '.');
      if (mask && mask.length !== s.length) fallar(l, 'La condición de `where` y la lista tienen que ser del mismo tamaño.');
      s.forEach(function (q, k) { if (!mask || mask[k]) escribe(q, Array.isArray(d) ? d[k] : d); });
    } else { if (r.d) { c.d = r.d; } escribe(s[0], d); }
    function escribe(q, x) {
      if (!r.letras) { q.o[q.k] = guardar(c, x, de, l, c.d && Array.isArray(q.o[q.k]) ? formaDe(q.o[q.k]) : null); return; }
      var y = q.o[q.k]; if (y === undefined) sinValor(r, v);
      var z = letras(r, m, y.length), w = z[1] - z[0] + 1;
      q.o[q.k] = y.slice(0, z[0] - 1) + (x.length > w ? x.slice(0, w) : x + repetir(' ', w - x.length)) + y.slice(z[1]);
    }
  }

  // ---------- Funciones del alumno ----------

  function llamar(e, m) {
    var pr = e.pr;
    if (m.fijo) fallar(e.l, 'Aquí va un número fijo.');
    if (e.uno) { // «elemental»: una vez por cada número
      var partes = e.a.map(function (q) { return valor(q, m); });
      return porCada(e, partes, function (x) { return entrar(e, pr, x, m); }, m);
    }
    var a = e.a.map(function (q, i) {
      var v = pr.vars[pr.recibe[i]];
      if (v.pasa === 'out') return q.k === 'ref' ? { sitio: crudo(q, m) } : undefined;
      return v.pasa === 'in' || q.k !== 'ref' ? valor(q, m) : crudo(q, m);
    });
    return entrar(e, pr, a, m);
  }
  function crudo(q, m) { // como está, aunque le falten valores
    if (q.p.length || q.letras) { var s = lugares(q, m, true), g = s.map(function (z) { var x = z.o[z.k]; if (q.letras && x !== undefined) { var c = letras(q, m, x.length); x = x.slice(c[0] - 1, c[1]); } return x; }); if (!s.forma) return g[0]; if (s.forma.length === 2) g.f = s.forma; return g; }
    var v = m.vars[q.v]; if (v.valor === undefined && v.d) sinValor(q, v); return v.valor;
  }
  function entrar(e, pr, a, m) {
    if (++m.hondo > 500) fallar(e.l, '`' + pr.escrito + '` se llama a sí misma demasiadas veces. Revisa cuándo tiene que parar.');
    m.paso(3, e.l);
    var marco = Object.create(pr.casa), fuera = m.vars, mask = m.mascara, tarde = [];
    m.mascara = null;
    Object.keys(pr.vars).forEach(function (k) {
      var v = pr.vars[k];
      if (v.fija || v.guardada) { if (v.guardada && v.valor === undefined) v.valor = vacio(v, v.pedida ? null : v.d); marco[k] = v; return; }
      var n = marco[k] = Object.assign({}, v); n.valor = undefined;
      if (!v.recibe) tarde.push(n);
    });
    a.forEach(function (x, i) {
      var v = marco[pr.recibe[i]], q = e.a[i], solo = x && x.sitio !== undefined || (x && typeof x === 'object' && 'sitio' in x), y = solo ? x.sitio : x;
      if (v.t === 'character' && v.libre) v.largo = typeof y === 'string' ? y.length : Array.isArray(y) && y.length ? String(y[0]).length : q.largo || 0;
      if (solo) { v.valor = v.d ? vacio(v, Array.isArray(y) ? formaDe(y) : null) : vacio(v, null); if (v.t === 'character' && !v.d && y === undefined && q.largo) v.largo = v.libre ? q.largo : v.largo; return; }
      v.valor = y === undefined ? vacio(v, null) : v.d ? guardar({ t: v.t, d: v.d, largo: v.largo }, y, q.t, e.l, formaDe(y)) : guardar(v, y, q.t, e.l);
    });
    m.vars = marco;
    pr.recibe.forEach(function (k) { // una lista que llega con su tamaño: «real :: v(n)»
      var v = marco[k]; if (!v.d || v.abierta || !Array.isArray(v.valor)) return;
      var f = (v.dd || v.d).map(function (c) { return typeof c === 'number' ? c : valor(c, m); }), n = Math.max(0, total(f));
      if (n > v.valor.length) fallar(e.l, 'En `' + pr.escrito + '`, `' + v.escrito + '` es de ' + n + ' datos, y le llegan ' + v.valor.length + '.');
      if (n < v.valor.length) v.valor = v.valor.slice(0, n);
      if (f.length === 2) v.valor.f = f;
    });
    tarde.forEach(function (v) { if (v.pedida) return; v.valor = vacio(v, v.dd ? v.dd.map(function (c) { return typeof c === 'number' ? c : Math.max(0, valor(c, m)); }) : v.d); });
    var r = m.hacer(pr.s), res = pr.res ? marco[pr.res].valor : null;
    if (pr.res && res === undefined) fallar(pr.l, '`' + pr.escrito + '` termina sin darle un valor a `' + marco[pr.res].escrito + '`, que es lo que devuelve.');
    if (pr.res && Array.isArray(res)) completa({ l: pr.l, p: [] }, marco[pr.res], res, m);
    m.vars = fuera;
    if (!e.uno) pr.recibe.forEach(function (k, i) { // lo que cambió vuelve a quien llamó
      var v = pr.vars[k], q = e.a[i], x = marco[k].valor;
      if (q.k !== 'ref' || v.pasa === 'in' || (!v.cambia && v.pasa !== 'out')) return;
      if (x === undefined || (v.pasa === 'out' && Array.isArray(x) && x.length && x.every(function (y) { return y === undefined; }))) { if (v.pasa === 'out') fallar(pr.l, '`' + pr.escrito + '` termina sin darle un valor a `' + v.escrito + '`, que tiene `intent(out)`.'); return; }
      if (!q.p.length && Array.isArray(x) && Array.isArray(m.vars[q.v].valor) && x.length < m.vars[q.v].valor.length) x = x.concat(m.vars[q.v].valor.slice(x.length));
      poner(q, x, v.t, e.l, m);
    });
    m.mascara = mask;
    m.hondo--;
    if (r === 'stop') throw { fin: true };
    return res;
  }

  // ---------- Las funciones que ya trae ----------

  function funcion(e, a) {
    var q = e.a[0], v = a[0], l = e.l;
    switch (e.f) {
      case 'trim': return v.replace(/ +$/, ''); case 'len': return v.length; case 'len_trim': return v.replace(/ +$/, '').length;
      case 'adjustl': var i = /^ */.exec(v)[0].length; return v.slice(i) + repetir(' ', i);
      case 'adjustr': var j = / *$/.exec(v)[0].length; return repetir(' ', j) + v.slice(0, v.length - j);
      case 'index': return v.indexOf(a[1]) + 1;
      case 'achar': case 'char': if (v < 0 || v > 255 || (e.f === 'achar' && v > 127)) fallar(l, 'No hay ninguna letra con el número ' + v + '.'); return String.fromCharCode(v);
      case 'iachar': case 'ichar': if (v.length !== 1) fallar(l, '`' + e.f + '` recibe una sola letra, y aquí hay ' + v.length + '.'); return v.charCodeAt(0);
      case 'merge': return a[2] ? v : a[1];
      case 'abs': return e.t === 'integer' ? entero(Math.abs(v), l) : Math.abs(v);
      case 'max': return Math.max.apply(null, a); case 'min': return Math.min.apply(null, a);
      case 'mod': if (a[1] === 0) fallar(l, 'Aquí se divide por cero, y eso no se puede calcular.'); return e.t === 'integer' ? v % a[1] || 0 : v % a[1];
      case 'modulo': if (a[1] === 0) fallar(l, 'Aquí se divide por cero, y eso no se puede calcular.'); var r0 = v % a[1]; if (r0 && (r0 < 0) !== (a[1] < 0)) r0 += a[1]; return e.t === 'integer' ? r0 || 0 : e.t === 'real' ? Math.fround(r0) : r0;
      case 'sign': return Math.abs(v) * (a[1] < 0 || (a[1] === 0 && 1 / a[1] < 0) ? -1 : 1) + 0;
      case 'real': return e.t === 'double' ? v : convertir(v, 'real', q.t, l); case 'dble': return v;
      case 'int': return entero(Math.trunc(v), l); case 'nint': return entero(cerca2(v), l);
      case 'floor': return entero(Math.floor(v), l); case 'ceiling': return entero(Math.ceil(v), l);
      case 'atan2': var z = Math.atan2(v, a[1]); return e.t === 'real' ? Math.fround(z) : z;
    }
    if (/^log/.test(e.f) && v === 0) fallar(l, 'El logaritmo de cero no existe.');
    var r = Math[e.f](v);
    return decimal(e.t === 'real' ? Math.fround(r) : r, l);
  }
  // Las que miran la lista entera.
  function conListas(e, a, mask) {
    var v = a[0], l = e.l, red = e.t === 'integer' ? function (x) { return entero(x, l); } : e.t === 'real' ? function (x) { return decimal(Math.fround(x), l); } : function (x) { return decimal(x, l); };
    function igual(x, y) { if (x !== y) fallar(l, 'Las dos listas tienen que ser del mismo tamaño: una tiene ' + x + ' números y la otra ' + y + '.'); }
    function reduce(x) {
      switch (e.f) {
        case 'any': return x.some(function (y) { return y; }); case 'all': return x.every(function (y) { return y; }); case 'count': return x.filter(function (y) { return y; }).length;
        case 'sum': return x.reduce(function (s, y) { return red(s + y); }, 0); case 'product': return x.reduce(function (s, y) { return red(s * y); }, 1);
      }
      if (!x.length) fallar(l, '`' + e.f + '` no encontró ningún número que mirar: la lista está vacía' + (mask ? ' o ninguno cumple la condición.' : '.'));
      return x.reduce(function (s, y) { return e.f === 'maxval' ? Math.max(s, y) : Math.min(s, y); });
    }
    function filasPorColumnas(A, B) {
      var fa = formaDe(A), fb = formaDe(B), x = fa.length === 2 ? fa : [1, fa[0]], y = fb.length === 2 ? fb : [fb[0], 1], out = [];
      igual(x[1], y[0]);
      for (var c = 0; c < y[1]; c++) for (var r = 0; r < x[0]; r++) { for (var s = 0, k = 0; k < x[1]; k++) s = red(s + red(A[k * x[0] + r] * B[c * y[0] + k])); out.push(s); }
      if (fa.length === 2 && fb.length === 2) out.f = [x[0], y[1]];
      return out;
    }
    if (mask) igual(v.length, Array.isArray(mask) ? mask.length : v.length);
    switch (e.f) {
      case 'size': return e.dim ? formaDe(v)[e.dim - 1] : v.length;
      case 'repeat': if (a[1] < 0) fallar(l, '`repeat` no puede repetir menos de cero veces.'); if (v.length * a[1] > MAX_SALIDA) fallar(l, 'Este texto es demasiado largo para este editor.'); return repetir(v, a[1]);
      case 'dot_product': igual(v.length, a[1].length); return v.reduce(function (s, x, i) { return red(s + red(x * a[1][i])); }, 0);
      case 'matmul': return filasPorColumnas(v, a[1]);
      case 'transpose': var f = v.f, t = []; for (var r = 0; r < f[0]; r++) for (var c = 0; c < f[1]; c++) t.push(v[c * f[0] + r]); t.f = [f[1], f[0]]; return t;
      case 'reshape': var g = a[1], n = g.reduce(function (x, y) { return x * y; }, 1); if (g.some(function (x) { return x < 0; }) || n > v.length) fallar(l, 'Esa forma necesita ' + n + ' datos, y aquí hay ' + v.length + '.'); var o = v.slice(0, n); if (g.length === 2) o.f = g.slice(); return o;
      case 'pack': if (Array.isArray(a[1])) igual(v.length, a[1].length); return v.slice().filter(function (x, i) { return Array.isArray(a[1]) ? a[1][i] : a[1]; });
      case 'cshift': return v.map(function (x, i) { var k = (i + a[1]) % v.length; return v[k < 0 ? k + v.length : k]; });
      case 'maxloc': case 'minloc':
        var b = -1; v.forEach(function (x, i) { if (mask && !(Array.isArray(mask) ? mask[i] : mask)) return; if (b < 0 || (e.f === 'maxloc' ? x > v[b] : x < v[b])) b = i; });
        if (e.dim) return b + 1;
        return v.f ? (b < 0 ? [0, 0] : [b % v.f[0] + 1, Math.floor(b / v.f[0]) + 1]) : [b + 1];
    }
    if (e.dim && v.f) {
      var h = v.f, s = [];
      for (var i = 0; i < h[2 - e.dim]; i++) { var fila = []; for (var j = 0; j < h[e.dim - 1]; j++) fila.push(e.dim === 1 ? v[i * h[0] + j] : v[j * h[0] + i]); s.push(reduce(fila)); }
      return s;
    }
    return reduce(mask ? v.slice().filter(function (x, i) { return Array.isArray(mask) ? mask[i] : mask; }) : v);
  }
  // Una cuenta con listas se hace número a número.
  function porCada(e, partes, hacer, m) {
    if (!e.n) return hacer(partes);
    var n = -1, f = null;
    partes.forEach(function (q) { if (!Array.isArray(q)) return; if (n >= 0 && (n !== q.length || (f && q.f && String(f) !== String(q.f)))) distintas(e.l, f || [n], q.f || [q.length]); n = q.length; f = f || q.f; });
    var out = new Array(n), mask = m && m.mascara && m.mascara.length === n ? m.mascara : null;
    for (var i = 0; i < n; i++) if (!mask || mask[i]) out[i] = hacer(partes.map(function (q) { return Array.isArray(q) ? q[i] : q; })); // eslint-disable-line no-loop-func
    if (f) out.f = f;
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
        var sinFin = s[i] === '*'; if (sinFin) i++;
        var n = numero(), c = (s[i] || '').toLowerCase();
        nada(); c = (s[i] || '').toLowerCase();
        if (sinFin && c !== '(') mal('En un formato, el asterisco va delante de un paréntesis: `*(i5)`.');
        if (c === '(') { out.push({ d: 'grupo', r: sinFin ? MAX_PASOS : n || 1, v: grupo(h + 1) }); continue; }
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

  // valores: { variable: valor } cambia lo que se puso al declararla. extra.prueba: líneas que se ejecutan en vez
  // del programa principal, para usar las funciones del alumno.
  function correr(codigo, valores, extra) {
    var texto = '', datos = {}, pasos = 0, preparado = false, prog;
    function listo(error) {
      var limpio = texto; try { limpio = deBytes(limpio); } catch (x) { /* se queda como está */ }
      return { texto: limpio, datos: datos, preparado: preparado, tramo: prog ? prog.tramo : null, error: error ? { linea: error.linea, mensaje: error.mensaje, falta: error.falta || null } : null };
    }
    var m = { vars: null, hondo: 0, mascara: null, hacer: hacer, paso: function (n, l) { pasos += n; if (pasos > MAX_PASOS) fallar(l, 'El programa no termina: lleva demasiados pasos. Revisa que el ciclo tenga un final.'); } };
    function escribe(s, l, junto) { texto += s + (junto ? '' : '\n'); if (texto.length > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto. Revisa el ciclo.'); }
    function hacer(s) {
      for (var i = 0; i < s.length; i++) { var r = una(s[i]); if (r) return r; }
      return null;
    }
    function una(s) {
      m.paso(1, s.l);
      var v, r, i;
      switch (s.k) {
        case 'pon': poner(s.a, valor(s.e, m), s.e.t, s.l, m); return null;
        case 'print': mostrar(s); return null;
        case 'lee': leerDe(s); return null;
        case 'call': llamar(s.e, m); return null;
        case 'allocate':
          s.v.forEach(function (q) {
            var w = m.vars[q.v]; if (w.valor !== undefined) fallar(s.l, '`' + w.escrito + '` ya tiene su sitio. Suéltalo antes con `deallocate (' + w.escrito + ')`.');
            var d = q.d.map(function (e) { return Math.max(0, valor(e, m)); });
            if (d.reduce(function (a, b) { return a * b; }, 1) > MAX_LISTA) fallar(s.l, 'Ese tamaño es demasiado grande para este editor.');
            w.valor = vacio(w, d);
          });
          return null;
        case 'deallocate': s.v.forEach(function (q) { var w = m.vars[q.v]; if (w.valor === undefined) fallar(s.l, '`' + w.escrito + '` no tiene ningún sitio que soltar.'); w.valor = undefined; }); return null;
        case 'si':
          for (i = 0; i < s.r.length; i++) if (!s.r[i].c || valor(s.r[i].c, m)) return hacer(s.r[i].s);
          return null;
        case 'elige':
          v = valor(s.e, m); if (typeof v === 'string') v = v.replace(/ +$/, '');
          var otro = null;
          for (i = 0; i < s.r.length; i++) {
            if (!s.r[i].c) { otro = s.r[i]; continue; }
            if (s.r[i].c.some(function (c) { return (c[0] === null || v >= c[0]) && (c[1] === null || v <= c[1]); })) return hacer(s.r[i].s); // eslint-disable-line no-loop-func
          }
          return otro ? hacer(otro.s) : null;
        case 'donde':
          var quedan = null;
          s.r.forEach(function (q) {
            var c = q.c ? valor(q.c, m) : null;
            var mask = quedan ? quedan.map(function (x, k) { return x && (!c || c[k]); }) : c;
            quedan = (quedan || c.map(function () { return true; })).map(function (x, k) { return x && !mask[k]; });
            m.mascara = mask;
            q.s.forEach(function (z) { m.paso(mask.length, z.l); poner(z.a, valor(z.e, m), z.e.t, z.l, m); });
            m.mascara = null;
          });
          return null;
        case 'mientras':
          while (valor(s.c, m)) { m.paso(1, s.l); r = hacer(s.s); if (r === 'exit') break; if (r && r !== 'cycle') return r; }
          return null;
        case 'do':
          var de = valor(s.r[0], m), a = valor(s.r[1], m), salto = s.r[2] ? valor(s.r[2], m) : 1;
          if (salto === 0) fallar(s.l, 'Un `do` no puede contar de cero en cero: no terminaría.');
          v = m.vars[s.v]; v.valor = de;
          for (var veces = Math.max(0, Math.trunc((a - de + salto) / salto)); veces > 0; veces--) {
            m.paso(1, s.l); r = hacer(s.s);
            if (r === 'exit') break; if (r && r !== 'cycle') return r;
            v.valor = v.valor + salto;
          }
          return null;
      }
      return s.k; // exit, cycle, return y stop
    }
    function mostrar(s) {
      var d = [], out = '', antes = false;
      function mete(x, t, tp) {
        if (Array.isArray(x)) x.forEach(function (y) { mete(y, t, tp); });
        else if (tp) tp.orden.forEach(function (k) { if (x[k] === undefined) fallar(s.l, 'Aquí se muestra un `' + tp.escrito + '`, pero a su campo `' + tp.campos[k].escrito + '` le falta el valor.'); mete(x[k], tp.campos[k].t, tp.campos[k].tp); });
        else d.push({ v: x, t: t });
      }
      s.v.forEach(function (e) { mete(valor(e, m), e.t, e.tp); });
      m.paso(d.length, s.l);
      if (s.f) out = conFormato(s.f, d, s.l);
      else {
        d.forEach(function (q, i) { var letra = q.t === 'character'; out += (i && antes && letra ? '' : ' ') + libre(q.v, q.t); antes = letra; });
        if (s.en && !d.length) out = '';
      }
      if (s.en) {
        if (out.indexOf('\n') >= 0) fallar(s.l, 'En una variable de texto solo cabe una línea.');
        var w = s.en, cabe = w.letras ? leer(w, m).length : w.largo;
        if (typeof cabe === 'number' && out.length > cabe) fallar(s.l, 'En ese texto caben ' + cabe + ' letras, y aquí se escriben ' + out.length + '. Hazlo más largo.');
        poner(w, out, 'character', s.l, m); return;
      }
      escribe(out, s.l, s.junto);
    }
    function leerDe(s) { // «read (texto, *) n»
      var t = valor(s.de, m), trozos = t.replace(/^[ ,]+| +$/g, '').split(/ *, *| +/).filter(function (x) { return x !== ''; }), i = 0;
      s.v.forEach(function (r) {
        var n = r.n ? lugares(r, m, true).length : 1; if (r.n && !r.p.length) n = m.vars[r.v].valor ? m.vars[r.v].valor.length : 0;
        var out = [];
        for (var k = 0; k < n; k++) {
          var x = trozos[i++];
          if (x === undefined) fallar(s.l, 'En ese texto no quedan más datos que leer.');
          if (r.t === 'character') out.push(x.replace(/^(['"])(.*)\1$/, '$2'));
          else if (r.t === 'integer' ? !/^[-+]?\d+$/.test(x) : !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(x)) fallar(s.l, 'En ese texto dice «' + deBytes(x) + '», y ahí se esperaba ' + quees(r.t) + '.');
          else out.push(r.t === 'integer' ? entero(Number(x), s.l) : Number(x));
        }
        poner(r, r.n ? out : out[0], r.t === 'character' ? 'character' : r.t === 'integer' ? 'integer' : 'double', s.l, m);
      });
    }
    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      prog = analizar(codigo, valores, extra && extra.prueba);
      preparado = true;
      for (var q = prog.todas; q; q = Object.getPrototypeOf(q)) Object.keys(q).forEach(function (k) { var v = q[k]; if (v.valor === undefined && !v.pedida) v.valor = vacio(v, v.d); }); // eslint-disable-line no-loop-func
      m.vars = prog.todas;
      hacer(prog.s);
    } catch (x) {
      if (x instanceof RangeError) x = new Aviso(1, 'El programa es demasiado enredado para este editor.');
      if (x && x.fin) return listo(null);
      if (!(x instanceof Aviso)) throw x;
      return listo(x);
    } finally {
      if (prog) Object.keys(prog.vars).forEach(function (k) {
        var v = prog.vars[k], w = v.valor;
        if (Array.isArray(w) && w.length && w.every(function (x) { return x === undefined; })) w = undefined;
        datos[k] = { tipo: v.t, n: Math.max(0, total(v.d)), valor: typeof w === 'string' ? deBytes(w).replace(/ +$/, '') : w, conValor: !!v.conValor, fija: !!v.fija, declarada: !v.sola };
      });
    }
    return listo(null);
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusFortran = api;
})(typeof self !== 'undefined' ? self : this);
