// Motor de C: lee un programa pequeño, lo revisa entero como hace un compilador y después lo ejecuta en memoria.
// Entiende lo que se enseña en los niveles C: printf, puts, int, double, float, char, textos, cuentas, if y else.
// Todavía no hay ciclos ni funciones propias, así que un programa siempre termina. No usa red ni eval.
// Se compara con gcc en tests/entornos/programacion/c/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;
  var MAX_ANCHO = 200;
  var MAX_ANIDADO = 200;
  var INT_MAX = 2147483647, INT_MIN = -2147483648;
  var TIPOS = { int: 'int', double: 'double', float: 'float', char: 'char' };
  // Existen en C y llegan en niveles siguientes.
  var DESPUES = ('for while do switch case default break continue goto struct union enum typedef static extern register volatile ' +
    'long short unsigned signed void sizeof inline restrict auto scanf malloc free strlen strcmp strcpy fgets getchar sprintf ' +
    'abs pow sqrt rand srand time exit').split(' ');
  // Se escriben así en otros lenguajes.
  var DE_OTRO = {
    print: 'En C se escribe `printf`, con una f al final.', println: 'En C se escribe `printf`, y el salto de línea se pone con `\\n`.',
    echo: 'En C, para mostrar algo se usa `printf`.', cout: 'Eso es de C++. En C, para mostrar algo se usa `printf`.',
    string: 'En C no existe `string`. Un texto se guarda así: `char nombre[] = "Ana";`.',
    String: 'En C no existe `String`. Un texto se guarda así: `char nombre[] = "Ana";`.',
    str: 'En C no existe `str`. Un texto se guarda así: `char nombre[] = "Ana";`.',
    bool: 'Aquí todavía no se usa `bool`. Guarda un 1 para sí y un 0 para no, en un `int`.',
    let: 'En C, para crear una variable se escribe su tipo: `int edad = 20;`.', var: 'En C, para crear una variable se escribe su tipo: `int edad = 20;`.',
    elif: 'En C se escribe `else if`, en dos palabras.', elseif: 'En C se escribe `else if`, en dos palabras.',
    then: 'En C no hay `then`: después de la condición van las llaves `{ }`.',
    and: 'En C, «y» se escribe `&&`.', or: 'En C, «o» se escribe `||`.', not: 'En C, «no» se escribe `!`.',
    True: 'En C no existe `True`: usa 1.', False: 'En C no existe `False`: usa 0.', true: 'Aquí todavía no se usa `true`: usa 1.', false: 'Aquí todavía no se usa `false`: usa 0.'
  };

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  function fallar(linea, mensaje) { throw new Aviso(linea, mensaje); }
  function aBytes(s) { return Array.from(new TextEncoder().encode(s)); }
  function despues(l, v) { fallar(l, '`' + v + '` existe en C, pero este editor todavía no la usa. En este nivel no te hace falta.'); }

  // ---------- Palabras del programa ----------

  var SIGNOS = ['<<=', '>>=', '++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '->'];

  function escapes(crudo, l) {
    return crudo.replace(/\\([\s\S])/g, function (_, c) {
      var v = { n: '\n', t: '\t', '"': '"', "'": "'", '\\': '\\' }[c];
      if (v === undefined) fallar(l, 'No conozco `\\' + c + '` dentro de un texto. Para saltar de línea se usa `\\n`; para una barra, `\\\\`.');
      return v;
    });
  }

  function palabras(codigo) {
    var out = [], i = 0, l = 1, incluye = false, m;
    function poner(t, v, extra) { out.push({ t: t, v: v, l: l, x: extra }); }
    while (i < codigo.length) {
      var c = codigo[i], resto = codigo.slice(i, i + 400);
      if (c === '\n') { l++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (resto.slice(0, 2) === '//') { while (i < codigo.length && codigo[i] !== '\n') i++; continue; }
      if (resto.slice(0, 2) === '/*') {
        var fin = codigo.indexOf('*/', i + 2);
        if (fin < 0) fallar(l, 'Esta nota empieza con `/*` y nunca se cierra con `*/`.');
        l += codigo.slice(i, fin).split('\n').length - 1;
        i = fin + 2;
        continue;
      }
      if (c === '#') {
        var linea = codigo.slice(i).split('\n')[0];
        directiva(linea, l);
        if (out.length) fallar(l, '`#include` va arriba del todo, antes de `int main`.');
        incluye = true;
        i += linea.length;
        continue;
      }
      if (c === '"') {
        m = /^"((?:[^"\\\n]|\\[^\n])*)"/.exec(codigo.slice(i));
        if (!m) fallar(l, 'A este texto le falta la comilla `"` del final.');
        poner('texto', escapes(m[1], l));
        i += m[0].length;
        continue;
      }
      if (c === "'") {
        m = /^'((?:[^'\\\n]|\\[^\n])*)'/.exec(codigo.slice(i));
        if (!m) fallar(l, 'A esta letra le falta la comilla `\'` del final.');
        var letra = escapes(m[1], l);
        if (letra.length !== 1 || letra.charCodeAt(0) > 127) {
          fallar(l, letra.length > 1 ? 'Las comillas simples son para una sola letra. Un texto va entre comillas dobles: `"' + m[1] + '"`.'
            : letra ? 'La letra `' + letra + '` no cabe en un `char`. Usa una letra sin tilde.' : 'Entre las comillas simples falta la letra.');
        }
        poner('letra', letra.charCodeAt(0));
        i += m[0].length;
        continue;
      }
      if (/[“”‘’«»]/.test(c)) fallar(l, 'Esas comillas son de un procesador de textos. En C se usan las comillas rectas: `"`.');
      m = /^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?([A-Za-z_]\w*)?/.exec(resto);
      if (m) {
        if (m[3] && !(m[3] === 'f' && /[.eE]/.test(m[0]))) fallar(l, '`' + m[0] + '` no es un número ni un nombre. El nombre de una variable no puede empezar por un número.');
        if (/^0\d/.test(m[0]) && !/[.eE]/.test(m[0])) fallar(l, 'Quita el cero de delante en `' + m[0] + '`. En C, un número que empieza por 0 se lee en otra base (octal).');
        if (codigo[i + m[0].length] === ',' && /^,\d/.test(codigo.slice(i + m[0].length)) && !/[.eE]/.test(m[0]) && enDeclaracion(out)) {
          fallar(l, 'Los decimales se escriben con punto, no con coma: `' + m[0] + '.' + /^\d+/.exec(codigo.slice(i + m[0].length + 1))[0] + '`.');
        }
        var real = /[.eE]/.test(m[0]);
        var n = Number(m[1] + (m[2] || ''));
        if (!real && n > INT_MAX) fallar(l, 'El número `' + m[0] + '` no cabe en un `int`, que llega hasta 2147483647.');
        if (!isFinite(n)) fallar(l, 'El número `' + m[0] + '` es demasiado grande.');
        poner('numero', m[3] === 'f' ? Math.fround(n) : n, m[3] === 'f' ? 'float' : real ? 'double' : 'int');
        i += m[0].length;
        continue;
      }
      m = /^[A-Za-z_]\w*/.exec(codigo.slice(i));
      if (m) {
        if (/[^\x00-\x7f]/.test(codigo[i + m[0].length] || '') && /\p{L}/u.test(codigo[i + m[0].length])) sinTildes(l);
        poner('nombre', m[0]);
        i += m[0].length;
        continue;
      }
      if (/\p{L}/u.test(c)) sinTildes(l);
      var s = SIGNOS.filter(function (x) { return resto.indexOf(x) === 0; })[0] || c;
      if (!/^[-+*/%=!<>&|^~?:;,.(){}[\]]/.test(s)) fallar(l, 'No esperaba el signo `' + c + '` aquí.');
      poner('signo', s);
      i += s.length;
    }
    out.push({ t: 'fin', v: 'el final del programa', l: l });
    out.incluye = incluye;
    return out;
  }
  function sinTildes(l) { fallar(l, 'Los nombres en C se escriben sin tildes ni ñ. Dentro de un texto, entre comillas, sí puedes usarlas.'); }
  // «int a = 3,5» o «a = 3,5»: la coma está en el sitio de los decimales.
  function enDeclaracion(out) { var p = out[out.length - 1]; return !!p && p.t === 'signo' && /^([-+*/]?=|[-+*/<>])$/.test(p.v); }

  function directiva(linea, l) {
    var s = linea.replace(/\/\/.*|\/\*.*?\*\//g, '').trim();
    var m = /^#\s*include\s*(?:<([^>]*)>|"([^"]*)")\s*(.*)$/.exec(s);
    if (m) {
      var b = (m[1] !== undefined ? m[1] : m[2]).trim();
      if (m[3]) fallar(l, 'La línea de `#include` termina en `>`. Quita `' + m[3] + '`.');
      if (b === 'stdio.h') return;
      if (/^(stdlib|string|math|stdbool|ctype|time|limits|stdint)\.h$/.test(b)) fallar(l, '`' + b + '` existe en C, pero este editor todavía no la usa. En este nivel basta con `#include <stdio.h>`.');
      fallar(l, 'No existe la biblioteca `' + b + '`. Escribe `#include <stdio.h>`.');
    }
    if (/^#\s*include/.test(s)) fallar(l, 'El nombre va entre los signos `<` y `>`: `#include <stdio.h>`.');
    if (/^#\s*define\b/.test(s)) despues(l, '#define');
    fallar(l, 'No conozco esa línea que empieza por `#`. Al principio del programa va `#include <stdio.h>`.');
  }

  // ---------- Revisar: del texto a un árbol con tipos ----------

  function esNumero(t) { return tiene(TIPOS, t); }
  function esEntero(t) { return t === 'int' || t === 'char'; }
  function comun(a, b) { return a === 'double' || b === 'double' ? 'double' : a === 'float' || b === 'float' ? 'float' : 'int'; }
  function parecido(a, b) {
    if (a.toLowerCase() === b.toLowerCase()) return true;
    if (Math.abs(a.length - b.length) > 1 || a.length < 3) return false;
    var i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    var x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return (x.length <= 1 && y.length <= 1) || (x.length === 2 && x[0] === y[1] && x[1] === y[0]);
  }
  function nombreTipo(t) {
    return { int: 'un número entero (`int`)', char: 'una letra (`char`)', double: 'un número con decimales (`double`)', float: 'un número con decimales (`float`)', texto: 'un texto' }[t];
  }

  function analizar(codigo) {
    var ts = palabras(codigo), p = 0, ambitos = [], hondo = 0;
    function ver(n) { return ts[Math.min(p + (n || 0), ts.length - 1)]; }
    function es(v, n) { var t = ver(n); return (t.t === 'signo' || t.t === 'nombre') && t.v === v; }
    function comer(v) { if (!es(v)) return false; p++; return true; }
    function anterior() { return ts[p - 1] || ts[0]; }
    function mostrar(t) { return t.t === 'fin' ? 'se acaba el programa' : t.t === 'texto' ? 'hay un texto' : 'hay `' + (t.t === 'letra' ? "'" + String.fromCharCode(t.v) + "'" : t.v) + '`'; }
    function pedir(v, donde) {
      if (comer(v)) return;
      var a = anterior();
      if (v === ';') {
        if (es('=') && a.t === 'nombre') fallar(a.l, 'Aquí no se puede guardar un valor: revisa el lado izquierdo del `=`.');
        fallar(a.l, 'Falta el punto y coma `;` al final de esta instrucción.');
      }
      if (v === '}') fallar(ver().l, 'Falta una llave `}` que cierre un bloque. Cada `{` necesita la suya.');
      fallar(a.l, 'Falta `' + v + '`' + (donde ? ' ' + donde : '') + ', y en su lugar ' + mostrar(ver()) + '.');
    }
    function buscar(n) { for (var i = ambitos.length - 1; i >= 0; i--) if (tiene(ambitos[i], n)) return ambitos[i][n]; return null; }
    function desconocido(t) {
      if (tiene(DE_OTRO, t.v)) fallar(t.l, DE_OTRO[t.v]);
      if (DESPUES.indexOf(t.v) >= 0) despues(t.l, t.v);
      if (es('(', 0) && /^(printf|puts|putchar)$/i.test(t.v)) fallar(t.l, 'Se escribe `' + t.v.toLowerCase() + '`, todo en minúsculas.');
      if (es('(', 0)) fallar(t.l, 'No conozco `' + t.v + '(…)`. En este nivel se usan `printf` y `puts`' + (parecido('printf', t.v) || parecido('puts', t.v) ? '; revisa que esté bien escrito' : '') + '.');
      var cerca = [];
      ambitos.forEach(function (a) { Object.keys(a).forEach(function (n) { if (parecido(n, t.v)) cerca.push(n); }); });
      fallar(t.l, 'No existe ninguna variable llamada `' + t.v + '`.' + (cerca.length ? ' ¿Querías escribir `' + cerca[0] + '`? Las mayúsculas también cuentan.'
        : ' Créala antes de usarla, con su tipo: `int ' + t.v + ' = 0;`. Si era un texto, ponlo entre comillas.'));
    }

    // Expresiones, de lo que se calcula al final a lo que se calcula primero.
    function numerico(e, op) {
      if (e.tipo === 'texto') fallar(e.l, op === '==' || op === '!=' ? 'En C los textos no se comparan con `' + op + '`. Eso llega en otro nivel: aquí compara números o letras.'
        : 'Con un texto no se puede usar `' + op + '`: es para números.');
      return e;
    }
    function convertir(e, a, l, que) {
      if (e.tipo === 'texto') {
        fallar(l, que + ' guarda ' + nombreTipo(a) + ', y le estás dando un texto.' + (a === 'char' ? ' Una letra va entre comillas simples: `\'A\'`. Para un texto entero, `char nombre[] = "Ana";`.' : ' Si es un número, quítale las comillas.'));
      }
      return e.tipo === a ? e : { k: 'cambio', a: a, e: e, tipo: a, l: l };
    }
    function expresion() {
      if (++hondo > MAX_ANIDADO) fallar(ver().l, 'Hay demasiados paréntesis unos dentro de otros.');
      var izq = condicional(), t = ver();
      if (t.t === 'signo' && /^([-+*/%]?=)$/.test(t.v)) {
        if (izq.k !== 'var') fallar(t.l, 'A la izquierda de `' + t.v + '` va el nombre de una variable.' + (t.v === '=' ? ' Para comparar se usa `==`.' : ''));
        if (izq.v.tipo === 'texto') fallar(t.l, 'En C, un texto ya creado no se cambia con `=`. Dale su valor al crearlo: `char ' + izq.v.n + '[] = "Ana";`.');
        if (izq.v.fijo) fallar(t.l, '`' + izq.v.n + '` es `const`: su valor no se puede cambiar.');
        p++;
        var der = expresion(), val = der;
        if (t.v !== '=') val = binaria(t.v[0], izq, der, t.l);
        izq = { k: 'guardar', v: izq.v, e: convertir(val, izq.v.tipo, t.l, '`' + izq.v.n + '`'), tipo: izq.v.tipo, l: t.l };
      } else if (t.t === 'signo' && /^(<<|>>|&|\||\^)=?$/.test(t.v)) {
        fallar(t.l, t.v === '&' ? 'Para decir «y» se escriben dos: `&&`.' : t.v === '|' ? 'Para decir «o» se escriben dos: `||`.' : 'El signo `' + t.v + '` existe en C, pero este editor todavía no lo usa.');
      }
      hondo--;
      return izq;
    }
    function condicional() {
      var c = logica(0);
      if (!es('?')) return c;
      var l = ver().l;
      numerico(c, '?');
      p++;
      var a = expresion();
      pedir(':', 'entre los dos valores');
      var b = condicional();
      if (a.tipo === 'texto' && b.tipo === 'texto') return { k: 'elegir', c: c, a: a, b: b, tipo: 'texto', l: l };
      if (a.tipo === 'texto' || b.tipo === 'texto') fallar(l, 'Los dos valores tienen que ser del mismo tipo: dos números o dos textos.');
      var t = comun(a.tipo, b.tipo);
      return { k: 'elegir', c: c, a: convertir(a, t, l, ''), b: convertir(b, t, l, ''), tipo: t, l: l };
    }
    var NIVELES = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    function logica(n) {
      if (n === NIVELES.length) return unaria();
      var izq = logica(n + 1);
      while (ver().t === 'signo' && NIVELES[n].indexOf(ver().v) >= 0) {
        var t = ver();
        p++;
        if (t.v === '==' && es('=')) fallar(t.l, 'En C se compara con dos iguales: `==`.');
        if (es('=') || (t.v === '<' && es('>'))) fallar(t.l, 'El signo `' + t.v + ver().v + '` no existe. ' + (es('>') ? 'Para «distinto» se usa `!=`.' : 'Se escribe en otro orden.'));
        izq = binaria(t.v, izq, logica(n + 1), t.l);
      }
      if (n === 3 && es('=') && ver(1).v === '>' && ver(1).t === 'signo') fallar(ver().l, 'Se escribe `>=`: primero el mayor y después el igual.');
      if (n === 3 && es('=') && ver(1).v === '<' && ver(1).t === 'signo') fallar(ver().l, 'Se escribe `<=`: primero el menor y después el igual.');
      return izq;
    }
    function binaria(op, a, b, l) {
      numerico(a, op);
      numerico(b, op);
      if (op === '&&' || op === '||') return { k: 'logica', op: op, a: a, b: b, tipo: 'int', l: l };
      if (op === '%' && !(esEntero(a.tipo) && esEntero(b.tipo))) fallar(l, '`%` da el resto de una división entre enteros, y aquí hay un número con decimales.');
      var t = comun(a.tipo, b.tipo);
      return { k: 'cuenta', op: op, a: convertir(a, t, l, ''), b: convertir(b, t, l, ''), en: t, tipo: /^[-+*/%]$/.test(op) ? t : 'int', l: l };
    }
    function unaria() {
      var t = ver();
      if (++hondo > MAX_ANIDADO * 4) fallar(t.l, 'Hay demasiados signos seguidos.');
      var r;
      if (t.t === 'signo' && (t.v === '-' || t.v === '+' || t.v === '!')) {
        p++;
        var e = numerico(unaria(), t.v);
        r = t.v === '!' ? { k: 'no', e: e, tipo: 'int', l: t.l } : { k: 'signo', menos: t.v === '-', e: e, tipo: comun(e.tipo, 'int'), l: t.l };
      } else if (t.t === 'signo' && (t.v === '++' || t.v === '--')) {
        p++;
        r = sumarUno(unaria(), t, true);
      } else if (t.t === 'signo' && t.v === '(' && ver(1).t === 'nombre' && tiene(TIPOS, ver(1).v) && es(')', 2)) {
        var a = ver(1).v;
        p += 3;
        var c = unaria();
        if (c.tipo === 'texto') fallar(t.l, 'Un texto no se puede convertir en número así.');
        r = { k: 'cambio', a: a, e: c, tipo: a, l: t.l };
      } else if (t.t === 'signo' && (t.v === '&' || t.v === '*')) {
        fallar(t.l, t.v === '&' ? '`&` delante de una variable existe en C, pero este editor todavía no lo usa. Quítalo.' : 'No esperaba el signo `*` aquí. Va entre dos números.');
      } else r = posfija();
      hondo--;
      return r;
    }
    function sumarUno(e, t, antes) {
      if (e.k !== 'var') fallar(t.l, '`' + t.v + '` va junto al nombre de una variable.');
      if (e.v.tipo === 'texto') fallar(t.l, 'Con un texto no se puede usar `' + t.v + '`: es para números.');
      if (e.v.fijo) fallar(t.l, '`' + e.v.n + '` es `const`: su valor no se puede cambiar.');
      return { k: 'uno', v: e.v, mas: t.v === '++' ? 1 : -1, antes: antes, tipo: e.v.tipo, l: t.l };
    }
    function posfija() {
      var e = simple();
      if (es('[')) fallar(ver().l, 'Los corchetes `[ ]` después de una variable existen en C, pero este editor todavía no los usa.');
      while (ver().t === 'signo' && (ver().v === '++' || ver().v === '--')) { var t = ver(); p++; e = sumarUno(e, t, false); }
      return e;
    }
    function simple() {
      var t = ver();
      if (t.t === 'numero') { p++; return { k: 'valor', v: t.v, tipo: t.x, l: t.l }; }
      if (t.t === 'letra') { p++; return { k: 'valor', v: t.v, tipo: 'int', letra: true, l: t.l }; }
      if (t.t === 'texto') return texto();
      if (comer('(')) {
        var e = expresion();
        if (!es(')')) fallar(anterior().l, 'Falta un paréntesis `)` que cierre.');
        p++;
        return e.k === 'var' ? { k: 'var', v: e.v, tipo: e.tipo, l: e.l } : e;
      }
      if (t.t === 'nombre') {
        p++;
        if (/^(printf|puts|putchar)$/.test(t.v)) fallar(t.l, '`' + t.v + '` va sola, en su propia instrucción.');
        var v = buscar(t.v);
        if (!v || es('(')) desconocido(t);
        return { k: 'var', v: v, tipo: v.tipo, l: t.l };
      }
      if (t.t === 'fin') fallar(anterior().l, 'El programa se acaba antes de tiempo: aquí falta algo.');
      fallar(t.v === ';' || t.v === ')' ? anterior().l : t.l, 'Aquí falta un valor antes de `' + t.v + '`.');
    }
    function texto() {
      var l = ver().l, s = '';
      while (ver().t === 'texto') { s += ver().v; p++; }
      return { k: 'texto', v: aBytes(s), tipo: 'texto', l: l };
    }

    // Instrucciones.
    function argumentos(fn) {
      var args = [];
      pedir('(', 'después de `' + fn + '`');
      if (!es(')')) {
        do { args.push(expresion()); } while (comer(','));
      }
      if (!es(')')) {
        if (ver().t === 'fin' || ver().v === ';' || ver().l !== anterior().l) fallar(anterior().l, 'Falta el paréntesis `)` que cierra `' + fn + '`.');
        fallar(ver().l, 'Dentro de `' + fn + '` los datos van separados por comas. Falta una coma antes de ' + (ver().t === 'texto' ? 'el texto' : '`' + ver().v + '`') + '.');
      }
      p++;
      return args;
    }
    function llamada(t) {
      if (!ts.incluye) fallar(t.l, 'Para usar `' + t.v + '` hace falta `#include <stdio.h>` en la primera línea.');
      var args = argumentos(t.v), r = { k: t.v, l: t.l };
      if (t.v === 'printf') {
        if (!args.length || args[0].tipo !== 'texto') {
          var a = args[0];
          fallar(t.l, 'Lo primero dentro de `printf` es un texto entre comillas.' + (a && a.k === 'var' ? ' Para mostrar `' + a.v.n + '`: `printf("' + marca(a.v.tipo) + '\\n", ' + a.v.n + ');`.' : ''));
        }
        if (args[0].k !== 'texto') fallar(t.l, 'Lo primero dentro de `printf` es un texto entre comillas. Para mostrar esta variable: `printf("%s\\n", …);`.');
        r.partes = formato(args[0].v, args.slice(1), t.l);
      } else {
        if (args.length !== 1) fallar(t.l, '`' + t.v + '` lleva un solo dato entre los paréntesis.');
        if (t.v === 'puts' && args[0].tipo !== 'texto') fallar(t.l, '`puts` solo muestra textos. Para un número usa `printf("' + marca(args[0].tipo) + '\\n", …);`.');
        r.e = t.v === 'puts' ? args[0] : convertir(args[0], 'int', t.l, '`putchar`');
      }
      pedir(';');
      return r;
    }
    function marca(t) { return { int: '%d', char: '%c', texto: '%s' }[t] || '%f'; }
    function formato(bytes, args, l) {
      var s = String.fromCharCode.apply(null, bytes), partes = [], n = 0, re = /%([-+ 0#]*)(\d*)(?:\.(\d*))?(l{0,2})([\s\S]?)/g, ultimo = 0, m;
      while ((m = re.exec(s))) {
        if (m.index > ultimo) partes.push({ s: s.slice(ultimo, m.index) });
        ultimo = re.lastIndex;
        if (m[0] === '%%') { partes.push({ s: '%' }); continue; }
        if (!/[difcs]/.test(m[5]) || !m[5] || /#/.test(m[1]) || (m[4] && !(m[5] === 'f' && m[4] === 'l'))) {
          fallar(l, 'No conozco `' + m[0].replace(/\s+$/, '') + '` dentro de `printf`. Se usan `%d` para enteros, `%f` para decimales, `%c` para una letra y `%s` para un texto.' + (/^%\s*$/.test(m[0]) || !m[5] ? ' Para mostrar el signo de porcentaje, escribe `%%`.' : ''));
        }
        if (/[cs]/.test(m[5]) && /[0+ ]/.test(m[1])) fallar(l, 'En `' + m[0] + '` sobra `' + m[1].replace('-', '') + '`: eso es para números.');
        if (m[5] === 'c' && m[3] !== undefined) fallar(l, 'En `' + m[0] + '` sobra el punto: una letra no tiene decimales.');
        var ancho = Number(m[2] || 0), prec = m[3] === undefined ? null : Number(m[3] || 0);
        if (ancho > MAX_ANCHO || prec > 60) fallar(l, 'El tamaño de `' + m[0] + '` es demasiado grande.');
        var e = args[n++];
        if (!e) fallar(l, 'A este `printf` le falta un dato: hay ' + n + (n === 1 ? ' marca' : ' marcas') + ' con `%` en el texto y ' + args.length + (args.length === 1 ? ' dato' : ' datos') + ' después.');
        var debe = m[5] === 'f' ? 'decimal' : m[5] === 's' ? 'texto' : 'entero';
        var es2 = e.tipo === 'texto' ? 'texto' : esEntero(e.tipo) ? 'entero' : 'decimal';
        if (debe !== es2) {
          fallar(e.l, '`' + m[0] + '` es para ' + { decimal: 'números con decimales', texto: 'textos', entero: m[5] === 'c' ? 'una letra' : 'números enteros' }[debe] + ', y ' +
            (e.k === 'var' ? '`' + e.v.n + '`' : 'ese dato') + ' es ' + nombreTipo(e.letra ? 'char' : e.tipo) + '. Usa `' + (es2 === 'decimal' ? '%.2f' : marca(e.letra ? 'char' : e.tipo)) + '`.');
        }
        partes.push({ f: m[5] === 'i' ? 'd' : m[5], ops: m[1], ancho: ancho, prec: prec, e: e });
      }
      if (ultimo < s.length) partes.push({ s: s.slice(ultimo) });
      if (args.length > n) fallar(l, 'A este `printf` le sobran datos: hay ' + n + (n === 1 ? ' marca' : ' marcas') + ' con `%` en el texto y ' + args.length + (args.length === 1 ? ' dato' : ' datos') + ' después. Cada dato necesita su marca, como `' + marca(args[n].tipo) + '`.');
      return partes;
    }
    // «precio x cantidad», «2 total»: dos valores seguidos, sin nada en medio.
    function faltaSigno() {
      var a = anterior(), b = ver();
      if (a.l !== b.l || !/^(nombre|numero)$/.test(a.t) || !/^(nombre|numero)$/.test(b.t)) return;
      fallar(b.l, b.v === 'x' || b.v === 'X' ? 'Para multiplicar se usa el asterisco: `*`.' : 'Falta un signo entre `' + a.v + '` y `' + b.v + '`, como `+` o `*`.');
    }
    function declaracion() {
      var out = [], fijo = false, t;
      while (es('const')) { fijo = true; p++; }
      t = ver();
      if (t.t !== 'nombre' || !tiene(TIPOS, t.v)) { p++; if (t.t === 'nombre') desconocido(t); fallar(t.l, 'Después de `const` va el tipo: `const int MAXIMO = 10;`.'); }
      p++;
      if (es('const')) { fijo = true; p++; }
      do {
        if (es('*')) fallar(ver().l, 'El asterisco `*` aquí existe en C, pero este editor todavía no lo usa.' + (t.v === 'char' ? ' Para un texto escribe `char nombre[] = "Ana";`.' : ''));
        var n = ver();
        if (n.t !== 'nombre') fallar(n.t === 'signo' || n.t === 'fin' ? anterior().l : n.l, n.t === 'numero' || n.t === 'texto' ? 'Después de `' + t.v + '` va el nombre de la variable, y ' + mostrar(n) + '.' : 'Falta el nombre de la variable después de `' + anterior().v + '`.');
        if (tiene(TIPOS, n.v) || /^(if|else|return|const|int|main|printf|puts|putchar)$/.test(n.v) || DESPUES.slice(0, 27).indexOf(n.v) >= 0) fallar(n.l, '`' + n.v + '` es una palabra de C y no puede ser el nombre de una variable.');
        p++;
        if (es('(')) fallar(n.l, 'Crear funciones propias llega en otro nivel. En este, todo va dentro de `main`.');
        var aqui = ambitos[ambitos.length - 1];
        if (tiene(aqui, n.v)) fallar(n.l, 'La variable `' + n.v + '` ya existe. Para cambiar su valor escribe `' + n.v + ' = …;`, sin el tipo delante.');
        var v = { n: n.v, tipo: TIPOS[t.v], fijo: fijo, l: n.l, principal: ambitos.length === 1 }, e = null;
        if (es('[')) {
          var l = ver().l, largo = null;
          p++;
          if (t.v !== 'char') fallar(l, 'Las listas con corchetes existen en C, pero este editor todavía no las usa. En este nivel, los corchetes son solo para textos.');
          if (ver().t === 'numero' && ver().x === 'int') { largo = ver().v; p++; }
          pedir(']', 'después de `[`');
          if (!comer('=')) fallar(l, 'Dale su texto al crearlo: `char ' + n.v + '[] = "Ana";`.');
          if (ver().t !== 'texto') fallar(ver().l, 'El valor de `' + n.v + '` es un texto: va entre comillas dobles.');
          e = texto();
          if (largo !== null && (largo > 10000 || largo < 1)) fallar(l, 'Ese tamaño no sirve para un texto de este editor. Puedes dejar los corchetes vacíos: `[]`.');
          if (largo !== null && e.v.length + 1 > largo) fallar(l, 'El texto no cabe: tiene ' + e.v.length + ' letras y hay que sumar un sitio más para el final. Puedes dejar los corchetes vacíos: `[]`.');
          v.tipo = 'texto';
        } else {
          aqui[n.v] = v; // en C el nombre ya existe a la derecha de su propio «=»
          if (comer('=')) {
            var iguales = ver();
            e = expresion();
            if (t.v === 'char' && e.k === 'texto') fallar(iguales.l, e.v.length === 1 ? 'Una letra va entre comillas simples: `\'' + String.fromCharCode(e.v[0]) + '\'`.' : 'En un `char` cabe una sola letra. Para un texto pon corchetes: `char ' + n.v + '[] = "…";`.');
            e = convertir(e, v.tipo, n.l, '`' + n.v + '`');
          } else if (fijo) fallar(n.l, '`' + n.v + '` es `const`: necesita su valor al crearla.');
        }
        aqui[n.v] = v;
        out.push({ k: 'crear', v: v, e: e, l: n.l });
      } while (comer(','));
      if (e) faltaSigno();
      if (ver().t === 'nombre' && ver().l === anterior().l && anterior().t === 'nombre') fallar(ver().l, 'El nombre de una variable va en una sola palabra. Puedes unirlas con un guion bajo: `' + anterior().v + '_' + ver().v + '`.');
      pedir(';');
      return out;
    }
    function bloque() {
      var out = [];
      ambitos.push(Object.create(null));
      while (!es('}')) {
        if (ver().t === 'fin') fallar(anterior().l, 'Falta una llave `}`: cada `{` necesita la suya.');
        out = out.concat(instruccion());
      }
      p++;
      ambitos.pop();
      return out;
    }
    function condicion() {
      if (!es('(')) fallar(anterior().l, 'La condición del `if` va entre paréntesis: `if (edad >= 18)`.');
      p++;
      if (es(')')) fallar(ver().l, 'Falta la condición entre los paréntesis del `if`.');
      var c = numerico(expresion(), 'if');
      if (!es(')')) fallar(anterior().l, 'Falta el paréntesis `)` que cierra la condición del `if`.');
      p++;
      return c;
    }
    function cuerpo() {
      if (ver().t === 'nombre' && (tiene(TIPOS, ver().v) || es('const'))) fallar(ver().l, 'Una variable no se puede crear justo detrás de `if` o `else` sin llaves. Ponlas: `{ }`.');
      return instruccion();
    }
    function instruccion() {
      var t = ver();
      if (++hondo > MAX_ANIDADO) fallar(t.l, 'Hay demasiados bloques unos dentro de otros.');
      var r = una(t);
      hondo--;
      return r;
    }
    function una(t) {
      if (comer(';')) return [];
      if (comer('{')) return [{ k: 'bloque', c: bloque(), l: t.l }];
      if (t.t === 'nombre') {
        if (tiene(TIPOS, t.v) || t.v === 'const') return declaracion();
        if (comer('if')) {
          var c = condicion(), si = cuerpo(), no = [];
          if (comer('else')) {
            if (es('(')) fallar(t.l, '`else` no lleva condición. Si quieres preguntar otra cosa, usa `else if (…)`.');
            no = cuerpo();
          }
          return [{ k: 'si', c: c, a: si, b: no, l: t.l }];
        }
        if (t.v === 'else') fallar(t.l, 'Este `else` no tiene un `if` justo antes. Mira si sobra un `;` después de la condición, o si faltan las llaves.');
        if (comer('return')) {
          var e = null;
          if (es(';')) fallar(t.l, '`main` termina con `return 0;`: falta el 0.');
          e = convertir(expresion(), 'int', t.l, '`main`');
          pedir(';');
          return [{ k: 'volver', e: e, l: t.l }];
        }
        if (/^(printf|puts|putchar)$/.test(t.v) && !buscar(t.v)) { p++; return [llamada(t)]; }
        if (ver(1).t === 'nombre' && !buscar(t.v)) { p++; desconocido(t); }
      }
      if (t.t === 'signo' && t.v === '}') fallar(t.l, 'Sobra una llave `}`.');
      if (t.t === 'texto') fallar(t.l, 'Hay un texto suelto. Para mostrarlo usa `printf`.');
      var x = expresion();
      if (!/^(guardar|uno)$/.test(x.k)) {
        faltaSigno();
        if (es(';')) fallar(t.l, x.k === 'cuenta' && x.op === '==' ? 'Esta línea compara, pero no guarda nada. Para guardar un valor se usa un solo `=`.' : 'Esta línea calcula algo, pero no lo guarda ni lo muestra.');
      } else faltaSigno();
      pedir(';');
      return [{ k: 'hacer', e: x, l: t.l }];
    }
    function programa() {
      var t = ver();
      if (t.t === 'fin') fallar(1, 'El programa está vacío. Empieza por `#include <stdio.h>`.');
      if (es('include')) fallar(t.l, 'A `include` le falta el signo `#` delante: `#include <stdio.h>`.');
      if (es('void') && es('main', 1)) fallar(t.l, '`main` se escribe con `int` delante: `int main(void)`.');
      if (es('main')) fallar(t.l, 'Delante de `main` va `int`: `int main(void)`.');
      if (!es('int') || ver(1).t !== 'nombre' || !es('(', 2)) {
        if (t.t === 'nombre' && (tiene(TIPOS, t.v) || t.v === 'const')) fallar(t.l, 'En este nivel, las variables se crean dentro de `main`, entre sus llaves.');
        if (es('int')) fallar(t.l, 'Después de `int` va `main(void)`.');
        fallar(t.l, 'Las instrucciones van dentro de `int main(void) { … }`.');
      }
      if (!es('main', 1)) fallar(t.l, parecido('main', ver(1).v) ? 'Se escribe `main`, en minúsculas y sin letras cambiadas.' : 'Un programa en C empieza por `int main(void)`. Crear otras funciones llega en otro nivel.');
      p += 3;
      comer('void');
      if (!es(')')) fallar(t.l, 'Entre los paréntesis de `main` va `void`: `int main(void)`.');
      p++;
      if (!es('{')) fallar(anterior().l, es(';') ? 'Después de `int main(void)` no va `;`: va una llave `{`.' : 'Falta la llave `{` que abre `main`.');
      p++;
      var c = bloque();
      if (ver().t !== 'fin') fallar(ver().l, es('}') ? 'Sobra una llave `}`.' : 'Esto quedó fuera de `main`. Revisa dónde se cierra su llave `}`.');
      return c;
    }
    return programa();
  }

  // ---------- Ejecutar ----------

  // Un número con sus decimales, redondeado como lo hace C: se mira su valor exacto y, en un empate, gana el par.
  function conDecimales(x, d) {
    if (!isFinite(x)) return isNaN(x) ? 'nan' : 'inf';
    var v = new DataView(new ArrayBuffer(8));
    v.setFloat64(0, Math.abs(x));
    var alto = v.getUint32(0), e = alto >>> 20 & 2047;
    var m = BigInt(alto & 0xfffff) * BigInt(4294967296) + BigInt(v.getUint32(4));
    if (e) m += BigInt(1) << BigInt(52); else e = 1;
    e -= 1075;
    var n = m * BigInt(10) ** BigInt(d);
    if (e >= 0) n <<= BigInt(e);
    else {
      var divisor = BigInt(1) << BigInt(-e), q = n / divisor, r = (n % divisor) * BigInt(2);
      n = r > divisor || (r === divisor && q % BigInt(2) === BigInt(1)) ? q + BigInt(1) : q;
    }
    var s = n.toString();
    if (!d) return s;
    s = s.padStart(d + 1, '0');
    return s.slice(0, -d) + '.' + s.slice(-d);
  }

  function correr(codigo, entradas) {
    var r = { texto: '', datos: Object.create(null), error: null, preparado: false, pasos: [] };
    var salida = [], vivos = [], principales = [];
    function entero(n, l) {
      if (n > INT_MAX || n < INT_MIN) fallar(l, 'El resultado, ' + n + ', no cabe en un `int`: llega de -2147483648 a 2147483647.');
      return n + 0;
    }
    function cambiar(x, de, a, l) {
      if (a === 'double' || de === a) return x;
      if (a === 'float') return Math.fround(x);
      if (de === 'double' || de === 'float') {
        x = Math.trunc(x) + 0;
        var tope = a === 'char' ? 127 : INT_MAX;
        if (!(x <= tope && x >= -tope - 1)) fallar(l, (isFinite(x) ? 'El número ' + x : 'Ese resultado') + ' no cabe en un `' + a + '`, que va de ' + (-tope - 1) + ' a ' + tope + '.');
      }
      return a === 'char' ? x << 24 >> 24 : x;
    }
    // En C es falso solo el cero: 0.0/0.0 (nan) cuenta como verdadero, al revés que en JavaScript.
    function cierto(e) { return valor(e) !== 0; }
    function valor(e) {
      var a, b, x;
      switch (e.k) {
        case 'valor': case 'texto': return e.v;
        case 'var':
          if (e.v.valor === undefined) fallar(e.l, 'La variable `' + e.v.n + '` todavía no tiene ningún valor. En C hay que dárselo antes de usarla: `' + e.v.n + ' = …;`.');
          return e.v.valor;
        case 'cambio': return cambiar(valor(e.e), e.e.tipo, e.a, e.l);
        case 'guardar': return (e.v.valor = valor(e.e));
        case 'uno':
          a = valor({ k: 'var', v: e.v, l: e.l });
          x = a + e.mas;
          e.v.valor = e.tipo === 'int' ? entero(x, e.l) : cambiar(x, e.tipo === 'char' ? 'int' : 'double', e.tipo, e.l);
          return e.antes ? e.v.valor : a;
        case 'signo': a = valor(e.e); return !e.menos ? a : e.tipo === 'int' ? entero(0 - a, e.l) : -a;
        case 'no': return cierto(e.e) ? 0 : 1;
        case 'logica': return (e.op === '&&' ? cierto(e.a) && cierto(e.b) : cierto(e.a) || cierto(e.b)) ? 1 : 0;
        case 'elegir': return valor(cierto(e.c) ? e.a : e.b);
      }
      a = valor(e.a);
      b = valor(e.b);
      switch (e.op) {
        case '==': return a === b ? 1 : 0;
        case '!=': return a !== b ? 1 : 0;
        case '<': return a < b ? 1 : 0;
        case '>': return a > b ? 1 : 0;
        case '<=': return a <= b ? 1 : 0;
        case '>=': return a >= b ? 1 : 0;
      }
      if (e.en === 'int') {
        if ((e.op === '/' || e.op === '%') && b === 0) fallar(e.l, 'El programa divide entre cero, y eso lo detiene.');
        if (e.op === '*' && Math.abs(a * b) > INT_MAX + 1) return entero(a * b, e.l);
        return entero(e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : e.op === '/' ? Math.trunc(a / b) : a % b, e.l);
      }
      x = e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : a / b;
      return e.en === 'float' ? Math.fround(x) : x;
    }
    function escribir(bytes, l) {
      if (salida.length + bytes.length > MAX_SALIDA) fallar(l, 'El programa muestra demasiado texto.');
      for (var i = 0; i < bytes.length; i++) salida.push(bytes[i]);
    }
    function ascii(s) { return Array.from(s, function (c) { return c.charCodeAt(0); }); }
    function conFormato(q) {
      var v = valor(q.e), signo = '', c;
      if (q.f === 's') c = q.prec === null ? v : v.slice(0, q.prec);
      else if (q.f === 'c') c = [v & 255];
      else {
        var menos = v < 0 || Object.is(v, -0);
        if (q.f === 'd') c = q.prec === 0 && v === 0 ? '' : String(Math.abs(v)).padStart(q.prec || 0, '0');
        else c = conDecimales(v, q.prec === null ? 6 : q.prec);
        if (q.f === 'd') menos = v < 0;
        if (c === 'nan') menos = true; // 0.0/0.0 en un procesador x86
        signo = menos ? '-' : q.ops.indexOf('+') >= 0 ? '+' : q.ops.indexOf(' ') >= 0 ? ' ' : '';
        if (q.ops.indexOf('0') >= 0 && q.ops.indexOf('-') < 0 && !(q.f === 'd' && q.prec !== null) && /^\d/.test(c)) c = c.padStart(q.ancho - signo.length, '0');
        c = ascii(signo + c);
      }
      var falta = ascii(' '.repeat(Math.max(0, q.ancho - c.length)));
      return q.ops.indexOf('-') >= 0 ? c.concat(falta) : falta.concat(c);
    }
    function anotar(l) {
      if (r.pasos.length >= 200) return;
      var vars = Object.create(null);
      vivos.forEach(function (v) { if (v.valor !== undefined) vars[v.n] = ver(v); });
      r.pasos.push({ linea: l, vars: vars });
    }
    function ver(v) {
      if (v.tipo === 'texto') return '"' + leer(v.valor) + '"';
      if (v.tipo === 'char') return v.valor > 31 && v.valor < 127 ? "'" + String.fromCharCode(v.valor) + "'" : String(v.valor);
      return v.tipo === 'int' ? String(v.valor) : String(v.tipo === 'float' ? Number(v.valor.toPrecision(7)) : v.valor);
    }
    // Devuelve true si el programa terminó con return.
    function hacer(lista) {
      var alEmpezar = vivos.length;
      for (var i = 0; i < lista.length; i++) {
        var s = lista[i];
        switch (s.k) {
          case 'crear':
            s.v.valor = s.e ? valor(s.e) : undefined;
            if (s.v.principal) {
              principales.push(s.v);
              if (entradas && tiene(entradas, s.v.n) && s.e) s.v.valor = s.v.tipo === 'texto' ? aBytes(String(entradas[s.v.n])) : entradas[s.v.n];
              s.v.conValor = !!s.e;
            }
            vivos.push(s.v);
            break;
          case 'hacer': valor(s.e); break;
          case 'printf': s.partes.forEach(function (q) { escribir(q.s !== undefined ? ascii(q.s) : conFormato(q), s.l); }); break;
          case 'puts': escribir(valor(s.e).concat(10), s.l); break;
          case 'putchar': escribir([valor(s.e) & 255], s.l); break;
          case 'bloque': if (hacer(s.c)) return true; continue;
          case 'si':
            var c = cierto(s.c);
            anotar(s.l);
            if (hacer(c ? s.a : s.b)) return true;
            continue;
          case 'volver': valor(s.e); anotar(s.l); return true;
        }
        anotar(s.l);
      }
      vivos.length = alEmpezar;
      return false;
    }
    function leer(bytes) { return new TextDecoder().decode(new Uint8Array(bytes)); }
    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      var programa = analizar(codigo);
      r.preparado = true;
      hacer(programa);
    } catch (e) {
      if (!(e instanceof Aviso)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje };
    }
    r.texto = leer(salida);
    principales.forEach(function (v) {
      r.datos[v.n] = { tipo: v.tipo, conValor: v.conValor, valor: v.valor === undefined ? null : v.tipo === 'texto' ? leer(v.valor) : v.tipo === 'char' ? String.fromCharCode(v.valor & 255) : v.valor };
    });
    return r;
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusC = api;
})(typeof self !== 'undefined' ? self : this);
