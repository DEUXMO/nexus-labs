// Motor de C: lee un programa pequeño, lo revisa entero como hace un compilador y después lo ejecuta en memoria.
// Entiende lo que se enseña en los niveles C: tipos, ciclos, funciones, listas, textos, punteros, estructuras y
// memoria pedida con malloc. Vigila lo que C deja pasar: salirse de una lista, usar una variable sin valor o memoria
// ya liberada. Un programa que no termina se corta. No usa red ni eval.
// Se compara con gcc en tests/entornos/programacion/c/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;
  var MAX_ANCHO = 200;
  var MAX_ANIDADO = 200;
  var MAX_PASOS = 1500000;
  var MAX_LLAMADAS = 900;
  var MAX_MEMORIA = 1 << 20;
  var INT_MAX = 2147483647, INT_MIN = -2147483648;
  var LONG_MAX = (BigInt(1) << BigInt(63)) - BigInt(1), LONG_MIN = -(BigInt(1) << BigInt(63));

  // ---------- Tipos ----------

  function numero(n, tam, rango, sin) { return { k: 'num', n: n, tam: tam, rango: rango, sin: !!sin, entero: rango > 0, gordo: tam === 8 && rango > 0 }; }
  var T = {
    'void': { k: 'void', n: 'void', tam: 1 },
    bool: numero('bool', 1, 1, true),
    char: numero('char', 1, 2), 'signed char': numero('signed char', 1, 2), 'unsigned char': numero('unsigned char', 1, 2, true),
    short: numero('short', 2, 3), 'unsigned short': numero('unsigned short', 2, 3, true),
    int: numero('int', 4, 4), 'unsigned int': numero('unsigned int', 4, 4, true),
    long: numero('long', 8, 5), 'unsigned long': numero('unsigned long', 8, 5, true),
    'long long': numero('long long', 8, 6), 'unsigned long long': numero('unsigned long long', 8, 6, true),
    float: numero('float', 4, 0), double: numero('double', 8, 0)
  };
  // Los tipos se escriben con varias palabras en cualquier orden: aquí van ordenadas.
  var ESCRITOS = {
    'void': 'void', bool: 'bool', char: 'char', 'char signed': 'signed char', 'char unsigned': 'unsigned char',
    short: 'short', 'int short': 'short', 'short signed': 'short', 'int short signed': 'short', 'short unsigned': 'unsigned short', 'int short unsigned': 'unsigned short',
    int: 'int', signed: 'int', 'int signed': 'int', unsigned: 'unsigned int', 'int unsigned': 'unsigned int',
    long: 'long', 'int long': 'long', 'long signed': 'long', 'int long signed': 'long', 'long unsigned': 'unsigned long', 'int long unsigned': 'unsigned long',
    'long long': 'long long', 'int long long': 'long long', 'long long signed': 'long long', 'long long unsigned': 'unsigned long long', 'int long long unsigned': 'unsigned long long',
    float: 'float', double: 'double'
  };
  var PALABRA_TIPO = /^(void|bool|_Bool|char|short|int|long|signed|unsigned|float|double|struct|enum|const)$/;
  function puntero(a) { return { k: 'ptr', a: a, tam: 8 }; }
  function lista(a, n) { return { k: 'arr', a: a, n: n, tam: n === null ? 0 : a.tam * n }; }
  function fijo(t) { return t.fijo ? t : t.k === 'arr' ? lista(fijo(t.a), t.n) : Object.assign({}, t, { fijo: true }); }
  function esNum(t) { return t.k === 'num'; }
  function esDir(t) { return t.k === 'ptr' || t.k === 'arr'; }
  function esLetra(t) { return t.k === 'num' && t.tam === 1 && t.n !== 'bool'; }
  function esTexto(t) { return esDir(t) && esLetra(t.a); }
  function igualTipo(a, b) {
    if (a.k !== b.k) return false;
    if (a.k === 'num') return a.n === b.n;
    if (a.k === 'ptr') return igualTipo(a.a, b.a);
    if (a.k === 'arr') return a.n === b.n && igualTipo(a.a, b.a);
    if (a.k === 'struct') return a.campos === b.campos && a.id === b.id;
    return true;
  }
  function enC(t) {
    if (t.k === 'num' || t.k === 'void') return t.n;
    if (t.k === 'ptr' && t.a.k === 'arr') return enC(t.a.a) + ' (*)[' + (t.a.n === null ? '' : t.a.n) + ']';
    if (t.k === 'ptr') return enC(t.a) + (t.a.k === 'ptr' ? '*' : ' *');
    if (t.k === 'arr') return enC(t.a) + '[]';
    return t.alias || 'struct ' + t.n;
  }
  function comun(a, b) {
    if (a.n === 'double' || b.n === 'double') return T.double;
    if (a.n === 'float' || b.n === 'float') return T.float;
    a = promover(a); b = promover(b);
    if (a.n === b.n) return a;
    if (a.sin === b.sin) return a.rango > b.rango ? a : b;
    var u = a.sin ? a : b, s = a.sin ? b : a;
    return u.rango >= s.rango ? u : s.tam > u.tam ? s : T['unsigned ' + s.n];
  }
  function promover(t) { return t.entero && t.tam < 4 ? T.int : t; }

  // Existen en C y no están en este editor.
  var NO_ESTA = 'goto union extern register volatile inline restrict auto typeof'.split(' ');
  var TECLADO = /^(scanf|getchar|gets|fgets|sscanf|fscanf|getc|fgetc)$/;
  // Se escriben así en otros lenguajes.
  var DE_OTRO = {
    print: 'En C se escribe `printf`, con una f al final.', println: 'En C se escribe `printf`, y el salto de línea se pone con `\\n`.',
    echo: 'En C, para mostrar algo se usa `printf`.', cout: 'Eso es de C++. En C, para mostrar algo se usa `printf`.',
    string: 'En C no existe `string`. Un texto se guarda así: `char nombre[] = "Ana";`.',
    String: 'En C no existe `String`. Un texto se guarda así: `char nombre[] = "Ana";`.',
    str: 'En C no existe `str`. Un texto se guarda así: `char nombre[] = "Ana";`.',
    let: 'En C, para crear una variable se escribe su tipo: `int edad = 20;`.', var: 'En C, para crear una variable se escribe su tipo: `int edad = 20;`.',
    elif: 'En C se escribe `else if`, en dos palabras.', elseif: 'En C se escribe `else if`, en dos palabras.',
    then: 'En C no hay `then`: después de la condición van las llaves `{ }`.',
    and: 'En C, «y» se escribe `&&`.', or: 'En C, «o» se escribe `||`.', not: 'En C, «no» se escribe `!`.',
    True: 'En C no existe `True`: usa 1.', False: 'En C no existe `False`: usa 0.',
    null: 'En C se escribe `NULL`, en mayúsculas.', None: 'En C se escribe `NULL`, en mayúsculas.', nullptr: 'Eso es de C++. En C se escribe `NULL`.',
    'new': 'Eso es de C++. En C, la memoria se pide con `malloc`.', 'delete': 'Eso es de C++. En C, la memoria se devuelve con `free`.',
    'function': 'En C, una función empieza por el tipo de lo que devuelve: `int sumar(int a, int b)`.', def: 'En C, una función empieza por el tipo de lo que devuelve: `int sumar(int a, int b)`.',
    func: 'En C, una función empieza por el tipo de lo que devuelve: `int sumar(int a, int b)`.', 'class': 'En C no hay clases. Para juntar datos se usa `struct`.',
    len: 'En C no existe `len`. El largo de un texto lo da `strlen`, de `<string.h>`.', length: 'En C no existe `length`. El largo de un texto lo da `strlen`, de `<string.h>`.'
  };

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  function Fin() { }
  function fallar(linea, mensaje) { throw new Aviso(linea, mensaje); }
  function aBytes(s) { return Array.from(new TextEncoder().encode(s)); }
  function noEsta(l, v) { fallar(l, '`' + v + '` existe en C, pero este editor no la usa. Para estos retos no hace falta.'); }
  function sinTeclado(l, v) { fallar(l, '`' + v + '` lee del teclado, y este editor no tiene. Pon el dato en una variable al empezar.'); }

  // Lo que trae cada biblioteca. d: double, i: int, s: texto que solo se lee, m: texto que se cambia, v: cualquier dirección, n: tamaño.
  var FUNCIONES = {};
  function biblioteca(cab, texto) {
    texto.split(' ').forEach(function (x) {
      var p = x.split(':');
      FUNCIONES[p[0]] = { n: p[0], cab: cab, da: p[1][0], pide: p[1].slice(1).split('') };
    });
  }
  biblioteca('math.h', 'sqrt:dd pow:ddd fabs:dd floor:dd ceil:dd round:dd trunc:dd fmod:ddd fmax:ddd fmin:ddd sin:dd cos:dd tan:dd exp:dd log:dd log10:dd');
  biblioteca('stdlib.h', 'malloc:vn calloc:vnn realloc:vvn free:0v abs:ii labs:ll rand:i srand:0u atoi:is atof:ds exit:0i');
  biblioteca('string.h', 'strlen:ns strcmp:iss strncmp:issn strcpy:mms strncpy:mmsn strcat:mms strncat:mmsn strchr:msi strrchr:msi strstr:mss memset:vvin memcpy:vvvn memmove:vvvn');
  biblioteca('ctype.h', 'toupper:ii tolower:ii isalpha:ii isdigit:ii isalnum:ii isspace:ii isupper:ii islower:ii ispunct:ii');
  var CLASE = {
    d: T.double, i: T.int, l: T.long, u: T['unsigned int'], n: T['unsigned long'], s: puntero(fijo(T.char)), m: puntero(T.char), v: puntero(T.void), 0: T.void
  };
  var MUESTRAN = /^(printf|puts|putchar)$/;
  var CABECERAS = {
    'stdio.h': 1, 'stdlib.h': 1, 'string.h': 1, 'math.h': 1, 'ctype.h': 1, 'stdbool.h': 1, 'limits.h': 1, 'stddef.h': 1, 'float.h': 1
  };
  var CONSTANTES = {
    NULL: ['stdio.h', 'stdlib.h', 'string.h', 'stddef.h'], true: ['stdbool.h'], false: ['stdbool.h'],
    INT_MAX: ['limits.h'], INT_MIN: ['limits.h'], CHAR_MAX: ['limits.h'], CHAR_MIN: ['limits.h'], UINT_MAX: ['limits.h'], LONG_MAX: ['limits.h'], LONG_MIN: ['limits.h'],
    M_PI: ['math.h'], EXIT_SUCCESS: ['stdlib.h'], EXIT_FAILURE: ['stdlib.h'], RAND_MAX: ['stdlib.h'], DBL_MAX: ['float.h'], BUFSIZ: []
  };
  var VALORES = {
    true: [1, T.int], false: [0, T.int], INT_MAX: [INT_MAX, T.int], INT_MIN: [INT_MIN, T.int], CHAR_MAX: [127, T.int], CHAR_MIN: [-128, T.int],
    UINT_MAX: [4294967295, T['unsigned int']], LONG_MAX: [LONG_MAX, T.long], LONG_MIN: [LONG_MIN, T.long],
    M_PI: [Math.PI, T.double], EXIT_SUCCESS: [0, T.int], EXIT_FAILURE: [1, T.int], RAND_MAX: [INT_MAX, T.int], DBL_MAX: [Number.MAX_VALUE, T.double]
  };

  // ---------- Palabras del programa ----------

  var SIGNOS = ['<<=', '>>=', '...', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '->'];

  function escapes(crudo, l) {
    return crudo.replace(/\\([\s\S])/g, function (_, c) {
      var v = { n: '\n', t: '\t', '"': '"', "'": "'", '\\': '\\', 0: '\0', r: '\r', a: '\x07', b: '\b', '?': '?' }[c];
      if (v === undefined) fallar(l, 'No conozco `\\' + c + '` dentro de un texto. Para saltar de línea se usa `\\n`; para una barra, `\\\\`.');
      return v;
    });
  }

  function palabras(codigo) {
    var out = [], i = 0, l = 1, incluye = Object.create(null), define = Object.create(null), m, hondos = 0, listas = [], destino = out, inicio = true;
    function poner(t, v, extra) {
      if (t === 'nombre' && destino === out && define[v]) {
        if (out.length > 200000) fallar(l, 'El programa es demasiado largo para este editor.');
        define[v].forEach(function (x) { out.push({ t: x.t, v: x.v, l: l, x: x.x }); });
        return;
      }
      destino.push({ t: t, v: v, l: l, x: extra });
    }
    while (i < codigo.length || destino !== out) {
      var c = codigo[i], resto = codigo.slice(i, i + 400);
      if (destino !== out && (c === '\n' || i >= codigo.length)) {
        if (!destino.length) fallar(l, 'A `#define ' + destino.nombre + '` le falta su valor: `#define ' + destino.nombre + ' 10`.');
        if (destino[destino.length - 1].v === ';') fallar(l, '`#define` no lleva punto y coma al final: se copiaría en cada sitio donde uses `' + destino.nombre + '`.');
        if (destino[0].v === '=' && destino[0].t === 'signo') fallar(l, '`#define` no lleva `=`. Se escribe `#define ' + destino.nombre + ' ' + (destino[1] ? destino[1].v : 10) + '`.');
        var cambiado = [];
        destino.forEach(function (x) { if (x.t === 'nombre' && define[x.v]) cambiado = cambiado.concat(define[x.v]); else cambiado.push(x); });
        if (cambiado.length > 2000) fallar(l, 'Ese `#define` es demasiado largo.');
        define[destino.nombre] = cambiado;
        destino = out;
        continue;
      }
      if (c === '\n') { l++; i++; inicio = true; continue; }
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
        if (!inicio) fallar(l, 'La línea que empieza por `#` va sola, en su propia línea.');
        var d = directiva(linea, l);
        if (d.incluye) {
          if (out.length) fallar(l, '`#include` va arriba del todo, antes de `int main`.');
          incluye[d.incluye] = true;
          i += linea.length;
        } else {
          if (define[d.define]) fallar(l, '`' + d.define + '` ya está definido más arriba.');
          destino = [];
          destino.nombre = d.define;
          i += d.largo;
        }
        continue;
      }
      inicio = false;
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
      m = /^(0[xX][0-9a-fA-F]+|\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?([A-Za-z_]\w*)?/.exec(resto);
      if (m) {
        var base16 = /^0x/i.test(m[1]), real = !base16 && /[.eE]/.test(m[1] + (m[2] || '')), cola = (m[3] || '').toLowerCase();
        if (cola && !(real ? cola === 'f' : /^(u|l|ul|lu|ll|ull|llu)$/.test(cola))) fallar(l, '`' + m[0] + '` no es un número ni un nombre. El nombre de una variable no puede empezar por un número.');
        if (/^0\d/.test(m[1]) && !real) fallar(l, 'Quita el cero de delante en `' + m[0] + '`. En C, un número que empieza por 0 se lee en otra base (octal).');
        if (codigo[i + m[0].length] === ',' && !hondos && /^,\d/.test(codigo.slice(i + m[0].length)) && !real && enDeclaracion(out)) {
          fallar(l, 'Los decimales se escriben con punto, no con coma: `' + m[0] + '.' + /^\d+/.exec(codigo.slice(i + m[0].length + 1))[0] + '`.');
        }
        if (real) {
          var n = Number(m[1] + (m[2] || ''));
          if (!isFinite(n)) fallar(l, 'El número `' + m[0] + '` es demasiado grande.');
          poner('numero', cola === 'f' ? Math.fround(n) : n, cola === 'f' ? T.float : T.double);
        } else {
          var g = BigInt(m[1]), sin = cola.indexOf('u') >= 0, tipo;
          if (g > BigInt.asUintN(64, BigInt(-1)) || (g > LONG_MAX && !sin)) fallar(l, 'El número `' + m[0] + '` es demasiado grande, incluso para un `long`.');
          tipo = sin ? (cola.indexOf('ll') >= 0 ? T['unsigned long long'] : cola.indexOf('l') >= 0 || g > BigInt(4294967295) ? T['unsigned long'] : T['unsigned int'])
            : cola === 'll' ? T['long long'] : cola === 'l' || g > BigInt(base16 ? 4294967295 : INT_MAX) ? T.long : g > BigInt(INT_MAX) ? T['unsigned int'] : T.int;
          poner('numero', tipo.gordo ? g : Number(g), tipo);
        }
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
      // Dentro de paréntesis o de una lista de valores, una coma separa datos: no son decimales mal escritos.
      if (s === '(') hondos++;
      else if (s === ')') hondos = Math.max(0, hondos - 1);
      else if (s === '{') { var de = out[out.length - 1]; listas.push(!!de && /^[=,{]$/.test(de.v) && de.t === 'signo'); if (listas[listas.length - 1]) hondos++; } else if (s === '}') { if (listas.pop()) hondos--; }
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
      if (tiene(CABECERAS, b)) return { incluye: b };
      if (/^(time|stdint|inttypes|assert|errno|signal|stdarg|setjmp|locale|unistd|pthread)\.h$/.test(b)) fallar(l, '`' + b + '` existe en C, pero este editor no la usa. Para estos retos no hace falta.');
      fallar(l, 'No existe la biblioteca `' + b + '`. ' + (/^(studio|stdio|sdtio|stido|estdio|stdoi)(\.h)?$/.test(b) || !/\.h$/.test(b) ? 'Se escribe `#include <stdio.h>`.' : 'Las de estos retos son `stdio.h`, `stdlib.h`, `string.h`, `math.h` y `ctype.h`.'));
    }
    if (/^#\s*include/.test(s)) fallar(l, 'El nombre va entre los signos `<` y `>`: `#include <stdio.h>`.');
    m = /^#\s*define\s+([A-Za-z_]\w*)/.exec(linea);
    if (m) {
      if (linea[m[0].length] === '(') fallar(l, 'Un `#define` con paréntesis existe en C, pero este editor no lo usa. Haz una función.');
      if (linea[m[0].length] !== undefined && !/\s/.test(linea[m[0].length])) fallar(l, 'Entre `' + m[1] + '` y su valor va un espacio: `#define ' + m[1] + ' 10`.');
      return { define: m[1], largo: m[0].length };
    }
    if (/^#\s*define\b/.test(s)) fallar(l, 'Después de `#define` va un nombre y su valor: `#define MAXIMO 10`.');
    if (/^#\s*(if|ifdef|ifndef|endif|else|elif|undef|pragma|error)\b/.test(s)) fallar(l, 'Las líneas `' + /^#\s*\w+/.exec(s)[0] + '` existen en C, pero este editor no las usa.');
    fallar(l, 'No conozco esa línea que empieza por `#`. Al principio del programa va `#include <stdio.h>`.');
  }

  // ---------- Revisar: del texto a un árbol con tipos ----------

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
    if (esTexto(t)) return 'un texto';
    if (t.k === 'arr') return 'una lista';
    if (t.k === 'ptr') return 'una dirección (`' + enC(t) + '`)';
    if (t.k === 'struct') return 'un `' + enC(t) + '`';
    if (t.k === 'void') return 'nada (`void`)';
    if (t.n === 'char') return 'una letra (`char`)';
    return 'un número ' + (t.entero ? 'entero' : 'con decimales') + ' (`' + t.n + '`)';
  }

  function analizar(codigo) {
    var ts = palabras(codigo), p = 0, ambitos = [Object.create(null)], hondo = 0, structs = 0;
    var funciones = Object.create(null), globales = [], actual = null, ciclos = 0, eleccion = null, constantes = [];
    var llamadas = [];

    function ver(n) { return ts[Math.min(p + (n || 0), ts.length - 1)]; }
    function es(v, n) { var t = ver(n); return (t.t === 'signo' || t.t === 'nombre') && t.v === v; }
    function comer(v) { if (!es(v)) return false; p++; return true; }
    function anterior() { return ts[p - 1] || ts[0]; }
    function escrito(t) { return t.t === 'letra' ? "'" + String.fromCharCode(t.v) + "'" : String(t.v); }
    function mostrar(t) { return t.t === 'fin' ? 'se acaba el programa' : t.t === 'texto' ? 'hay un texto' : 'hay `' + escrito(t) + '`'; }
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
    function buscar(n) { for (var i = ambitos.length - 1; i >= 0; i--) if (ambitos[i][n]) return ambitos[i][n]; return null; }
    function incluida(cabs) { return cabs.some(function (c) { return ts.incluye[c]; }); }
    function faltaCabecera(l, n, cab) { fallar(l, 'Para usar `' + n + '` hace falta `#include <' + cab + '>`' + (cab === 'stdio.h' ? ' en la primera línea.' : ' al principio del programa.')); }
    function desconocido(t) {
      if (tiene(DE_OTRO, t.v)) fallar(t.l, DE_OTRO[t.v]);
      if (NO_ESTA.indexOf(t.v) >= 0) noEsta(t.l, t.v);
      if (TECLADO.test(t.v)) sinTeclado(t.l, t.v);
      if (/^(time|clock|system|fopen|fclose|fprintf|qsort|bsearch|strtok|strdup|atol|perror|assert|memcmp)$/.test(t.v) && es('(')) noEsta(t.l, t.v);
      if (/^(case|default)$/.test(t.v)) fallar(t.l, '`' + t.v + '` va dentro de las llaves de un `switch`.');
      if (es('(', 0) && /^(printf|puts|putchar)$/i.test(t.v)) fallar(t.l, 'Se escribe `' + t.v.toLowerCase() + '`, todo en minúsculas.');
      var cerca = [];
      if (es('(', 0)) {
        Object.keys(funciones).concat(Object.keys(FUNCIONES), 'printf', 'puts').forEach(function (n) { if (parecido(n, t.v)) cerca.push(n); });
        for (var i = p; i < ts.length; i++) {
          // Está escrita más abajo: C lee de arriba abajo.
          if (ts[i].t === 'nombre' && ts[i].v === t.v && ts[i + 1] && ts[i + 1].v === '(' && ts[i - 1].t !== 'fin' && (esTipo(ts[i - 1]) || ts[i - 1].v === '*') && ts[i].l !== t.l) {
            fallar(t.l, 'La función `' + t.v + '` está escrita más abajo, y C lee de arriba abajo. Ponla antes, o escribe arriba su primera línea terminada en `;`.');
          }
        }
        fallar(t.l, 'No existe ninguna función llamada `' + t.v + '`.' + (cerca.length ? ' ¿Querías escribir `' + cerca[0] + '`?' : ''));
      }
      if (buscar('struct ' + t.v)) fallar(t.l, 'Aquí falta la palabra `struct`: `struct ' + t.v + '`. Para usar solo `' + t.v + '` hay que crearlo con `typedef`.');
      if (ver().t === 'nombre' && ver().l === t.l) {
        ambitos.forEach(function (a) { Object.keys(a).forEach(function (n) { if (a[n].esTipo && parecido(n, t.v)) cerca.push(n); }); });
        fallar(t.l, 'No existe ningún tipo llamado `' + t.v + '`.' + (cerca.length ? ' ¿Querías escribir `' + cerca[0] + '`? Las mayúsculas también cuentan.' : ' Si es una ficha, escríbela arriba, antes de usarla.'));
      }
      ambitos.forEach(function (a) { Object.keys(a).forEach(function (n) { if (parecido(n, t.v)) cerca.push(n); }); });
      if (!cerca.length) ambitos.slice().reverse().forEach(function (a) {
        Object.keys(a).forEach(function (n) {
          var y = a[n].tipo, st = y && !a[n].esTipo && (y.k === 'ptr' || y.k === 'arr' ? y.a : y);
          if (st && st.k === 'struct' && st.campos.some(function (c) { return c.n === t.v; })) fallar(t.l, '`' + t.v + '` es un dato de una ficha. Escribe también de cuál: `' + n + (y.k === 'struct' ? '.' : a[n].lista || y.k === 'arr' ? '[0].' : '->') + t.v + '`.');
        });
      });
      if (funciones[t.v]) fallar(t.l, '`' + t.v + '` es una función: para usarla van los paréntesis, `' + t.v + '(…)`.');
      fallar(t.l, 'No existe ninguna variable llamada `' + t.v + '`.' + (cerca.length ? ' ¿Querías escribir `' + cerca[0] + '`? Las mayúsculas también cuentan.'
        : /^[A-Z][A-Z_\d]+$/.test(t.v) ? ' Si es un valor fijo, ponle nombre arriba: `#define ' + t.v + ' 10`.'
        : ' Créala antes de usarla, con su tipo: `int ' + t.v + ' = 0;`. Si era un texto, ponlo entre comillas.'));
    }

    // ---------- Nombres de tipos ----------

    function esTipo(t) {
      if (t.t !== 'nombre') return false;
      if (PALABRA_TIPO.test(t.v) || t.v === 'size_t') return true;
      var x = buscar(t.v);
      return !!x && x.esTipo === true;
    }
    function empiezaTipo(n) { var t = ver(n); return esTipo(t) || (t.t === 'nombre' && /^(static|typedef)$/.test(t.v)); }
    // Las palabras del principio de una declaración: el tipo, sin asteriscos ni corchetes.
    function base() {
      var palabras = [], tipo = null, cte = false, l = ver().l, primero = ver();
      for (;;) {
        var t = ver();
        if (t.t !== 'nombre') break;
        if (t.v === 'const') { cte = true; p++; continue; }
        if (t.v === 'struct') { if (tipo || palabras.length) break; p++; tipo = estructura(t); continue; }
        if (t.v === 'enum') { if (tipo || palabras.length) break; p++; tipo = enumeracion(t); continue; }
        if (PALABRA_TIPO.test(t.v)) {
          if (tipo) break;
          if (t.v === 'bool' && !ts.incluye['stdbool.h']) faltaCabecera(t.l, 'bool', 'stdbool.h');
          palabras.push(t.v === '_Bool' ? 'bool' : t.v);
          p++;
          continue;
        }
        if (tipo || palabras.length) break;
        if (t.v === 'size_t' && !buscar('size_t')) {
          if (!incluida(['stdio.h', 'stdlib.h', 'string.h', 'stddef.h'])) faltaCabecera(t.l, 'size_t', 'stddef.h');
          tipo = T['unsigned long']; p++; continue;
        }
        var x = buscar(t.v);
        if (x && x.esTipo) { tipo = x.tipo; p++; continue; }
        break;
      }
      if (palabras.length) {
        var clave = palabras.slice().sort().join(' ');
        if (clave === 'long double' || clave === 'double long') noEsta(l, 'long double');
        if (!tiene(ESCRITOS, clave)) fallar(l, '`' + palabras.join(' ') + '` no es un tipo de C. Usa uno solo, como `int` o `double`.');
        tipo = T[ESCRITOS[clave]];
      }
      if (!tipo) {
        var q = ver();
        if (q.t === 'nombre' && q !== primero) p++;
        if (q.t === 'nombre' && !es('=') && !es(';')) { if (q === primero) p++; desconocido(q); }
        fallar(l, 'Después de `const` va el tipo: `const int MAXIMO = 10;`.');
      }
      return cte ? fijo(tipo) : tipo;
    }
    function nombreNuevo(n, despues) {
      if (n.t !== 'nombre') {
        fallar(n.t === 'signo' || n.t === 'fin' ? anterior().l : n.l, n.t === 'numero' || n.t === 'texto' ? 'Después de `' + despues + '` va el nombre de la variable, y ' + mostrar(n) + '.' : 'Falta el nombre de la variable después de `' + escrito(anterior()) + '`.');
      }
      if (PALABRA_TIPO.test(n.v) || /^(if|else|return|main|for|while|do|switch|case|default|break|continue|sizeof|typedef|static)$/.test(n.v) || MUESTRAN.test(n.v) || NO_ESTA.indexOf(n.v) >= 0) fallar(n.l, '`' + n.v + '` es una palabra de C y no puede ser el nombre de una variable.');
    }
    function estrellas(t) {
      for (var n = 0; es('*'); n++) { p++; if (n > 5) fallar(anterior().l, 'Hay demasiados `*` seguidos.'); t = puntero(t); while (comer('const')) t = fijo(t); }
      if (es('(') && es('*', 1)) fallar(ver().l, 'Una dirección de función, como `(*f)`, existe en C, pero este editor no la usa.');
      return t;
    }
    // Los corchetes de una declaración, de fuera hacia dentro. Devuelve los tamaños: número, nodo (se sabe al ejecutar) o null.
    function corchetes() {
      var out = [];
      while (es('[')) {
        var l = ver().l;
        p++;
        if (comer(']')) { out.push({ n: null, l: l }); continue; }
        var e = valorDe(expresion());
        if (!esNum(e.tipo) || !e.tipo.entero) fallar(l, 'Entre los corchetes va cuántas casillas tiene la lista: un número entero.');
        if (!es(']')) fallar(anterior().l, 'Falta el corchete `]` que cierra.');
        p++;
        var c = fijoYa(e);
        if (c !== null) {
          if (c < 1) fallar(l, 'Una lista necesita al menos una casilla, y aquí pide ' + c + '.');
          if (c > MAX_MEMORIA) fallar(l, 'Esa lista es demasiado grande para este editor.');
        }
        out.push({ n: c === null ? e : Number(c), l: l });
      }
      return out;
    }
    function conCorchetes(t, tam) {
      for (var i = tam.length - 1; i >= 0; i--) {
        if (i > 0 && tam[i].n === null) fallar(tam[i].l, 'Solo el primer par de corchetes puede ir vacío. En los demás va el tamaño.');
        if (typeof tam[i].n === 'object' && tam[i].n && tam.length > 1) fallar(tam[i].l, 'En una tabla de varias dimensiones, el tamaño va con números o con un `#define`.');
        var v = typeof tam[i].n === 'object' && tam[i].n;
        t = lista(t, v ? null : tam[i].n);
        if (v) t.alEjecutar = v;
        if (t.tam > MAX_MEMORIA) fallar(tam[i].l, 'Esa lista es demasiado grande para este editor.');
      }
      return t;
    }
    // El valor de una expresión que ya se sabe sin ejecutar nada, o null.
    function fijoYa(e) {
      if (!constante(e)) return null;
      try { return evaluarFijo(e); } catch (x) { if (x instanceof Aviso) throw x; return null; }
    }
    function constante(e) {
      if (e.k === 'valor') return esNum(e.tipo);
      if (e.k === 'tam') return true;
      if (e.k === 'cambio' || e.k === 'signo' || e.k === 'no' || e.k === 'alreves') return esNum(e.tipo) && constante(e.e);
      if (e.k === 'cuenta' || e.k === 'logica') return constante(e.a) && constante(e.b);
      if (e.k === 'elegir') return constante(e.c) && constante(e.a) && constante(e.b);
      return false;
    }
    function estructura(t) {
      var n = ver(), nombre = null, tipo = null, aqui = ambitos[ambitos.length - 1];
      if (n.t === 'nombre') { nombre = n.v; p++; }
      if (nombre) tipo = buscar('struct ' + nombre);
      if (!es('{')) {
        if (!nombre) fallar(t.l, 'Después de `struct` va su nombre: `struct Punto`.');
        if (!tipo) {
          // «struct Nodo *» se puede nombrar antes de escribirla.
          if (!es('*') && !es(';')) {
            var cerca = [];
            ambitos.forEach(function (a) { Object.keys(a).forEach(function (k) { if (k.indexOf('struct ') === 0 && parecido(k.slice(7), nombre)) cerca.push(k); }); });
            fallar(n.l, 'No existe ningún `struct ' + nombre + '`.' + (cerca.length ? ' ¿Querías escribir `' + cerca[0] + '`?' : ' Escríbelo antes de usarlo.'));
          }
          tipo = aqui['struct ' + nombre] = { k: 'struct', n: nombre, campos: [], tam: 0, alin: 1, id: ++structs, aMedias: true };
        }
        return tipo;
      }
      if (tipo && !tipo.aMedias && aqui['struct ' + nombre]) fallar(n.l, 'El `struct ' + nombre + '` ya existe más arriba.');
      if (!tipo || !tipo.aMedias) tipo = { k: 'struct', n: nombre || '(sin nombre)', campos: [], tam: 0, alin: 1, id: ++structs, aMedias: true };
      if (nombre) aqui['struct ' + nombre] = tipo;
      p++;
      var d = 0;
      while (!es('}')) {
        var q = ver();
        if (q.t === 'fin') fallar(t.l, 'Al `struct` le falta su llave `}` del final.');
        if (!esTipo(q)) { if (q.t === 'nombre' && ver(1).t === 'nombre') { p++; desconocido(q); } fallar(q.l, 'Dentro de un `struct` va cada dato con su tipo, como `int edad;`.'); }
        var b = base();
        do {
          var ct = estrellas(b), cn = ver();
          nombreNuevo(cn, escrito(anterior()));
          p++;
          ct = conCorchetes(ct, corchetes());
          if (ct.k === 'arr' && ct.n === null) fallar(cn.l, 'Dentro de un `struct`, la lista `' + cn.v + '` necesita su tamaño entre los corchetes.');
          if (ct.k === 'void' || (ct.k === 'struct' && ct.aMedias)) fallar(cn.l, ct.k === 'void' ? '`' + cn.v + '` no puede ser `void`.' : 'Un `struct` no puede llevarse a sí mismo dentro. Sí puede llevar una dirección: `struct ' + ct.n + ' *' + cn.v + ';`.');
          if (tipo.campos.some(function (c) { return c.n === cn.v; })) fallar(cn.l, 'El dato `' + cn.v + '` está dos veces en este `struct`.');
          if (es('=')) fallar(cn.l, 'Dentro del `struct` no se dan valores: solo se dice qué datos lleva. El valor se da al crear la variable.');
          var al = alineacion(ct);
          d = Math.ceil(d / al) * al;
          tipo.campos.push({ n: cn.v, tipo: ct, d: d });
          d += ct.tam;
          tipo.alin = Math.max(tipo.alin, al);
        } while (comer(','));
        pedir(';');
      }
      p++;
      if (!tipo.campos.length) fallar(t.l, 'Este `struct` está vacío: escribe dentro sus datos.');
      tipo.tam = Math.ceil(d / tipo.alin) * tipo.alin;
      tipo.aMedias = false;
      return tipo;
    }
    function alineacion(t) { return t.k === 'arr' ? alineacion(t.a) : t.k === 'struct' ? t.alin : t.tam; }
    function enumeracion(t) {
      var n = ver();
      if (n.t === 'nombre') p++;
      if (!comer('{')) {
        if (n.t !== 'nombre' || !buscar('enum ' + n.v)) fallar(t.l, n.t === 'nombre' ? 'No existe ningún `enum ' + n.v + '`. Escríbelo antes de usarlo.' : 'Después de `enum` van sus nombres entre llaves: `enum { ROJO, VERDE };`.');
        return buscar('enum ' + n.v).es;
      }
      var aqui = ambitos[ambitos.length - 1], sigue = 0, tipo = Object.assign({}, T.int, { nombres: Object.create(null) });
      if (n.t === 'nombre') aqui['enum ' + n.v] = { esEnum: true, es: tipo };
      while (!es('}')) {
        var c = ver();
        nombreNuevo(c, 'enum');
        p++;
        if (aqui[c.v]) fallar(c.l, '`' + c.v + '` ya existe.');
        if (comer('=')) {
          var e = valorDe(condicional()), v = esNum(e.tipo) && e.tipo.entero ? fijoYa(e) : null;
          if (v === null) fallar(c.l, 'El valor de `' + c.v + '` tiene que ser un número entero.');
          sigue = Number(v);
        }
        if (!tipo.nombres[sigue]) tipo.nombres[sigue] = c.v;
        aqui[c.v] = { fijoEn: sigue++, tipo: T.int, n: c.v };
        if (!comer(',')) break;
      }
      pedir('}', 'al final del `enum`');
      return tipo;
    }
    // Un tipo escrito entre paréntesis, para sizeof o para convertir: «int», «char *», «struct Nodo».
    function tipoSuelto() {
      var t = estrellas(base());
      return conCorchetes(t, corchetes());
    }

    // ---------- Expresiones, de lo que se calcula al final a lo que se calcula primero ----------

    function nombreDe(e) {
      if (e.k === 'var') return e.v.n;
      if (e.k === 'en') { var a = nombreDe(e.a); return a ? a + '[' + (e.i.k === 'valor' && !e.i.letra ? e.i.v : e.i.k === 'var' ? e.i.v.n : '…') + ']' : ''; }
      if (e.k === 'campo') { var b = nombreDe(e.a); return b ? b + (e.flecha ? '->' : '.') + e.c.n : ''; }
      if (e.k === 'mirar') { var c = nombreDe(e.e); return c ? '*' + c : ''; }
      if (e.k === 'primera') return nombreDe(e.e);
      return '';
    }
    // Una lista usada como valor es la dirección de su primera casilla.
    function valorDe(e) {
      if (e.tipo.k === 'arr') return { k: 'primera', e: e, tipo: puntero(e.tipo.a), l: e.l, era: e.tipo };
      return e;
    }
    function nulo(e) { return e.k === 'nulo' || (e.k === 'valor' && e.tipo.n === 'int' && e.v === 0 && !e.letra); }
    function deNumero(e, op) {
      e = valorDe(e);
      if (esNum(e.tipo)) return e;
      if (e.tipo.k === 'void') fallar(e.l, 'Esa función no devuelve nada (`void`), así que no se puede usar como un valor.');
      if (e.tipo.k === 'struct') fallar(e.l, 'Con un `struct` entero no se puede usar `' + op + '`. Usa uno de sus datos, como `' + (nombreDe(e) || 'x') + '.' + e.tipo.campos[0].n + '`.');
      if (esTexto(e.tipo)) fallar(e.l, 'Con un texto no se puede usar `' + op + '`: es para números.');
      fallar(e.l, 'Con ' + (e.era ? 'una lista entera' : 'una dirección') + ' no se puede usar `' + op + '`.' + (e.era ? ' Elige una casilla: `' + (nombreDe(e) || 'lista') + '[0]`.' : ' Para usar el valor guardado allí, pon `*` delante.'));
    }
    // Lo que se pregunta en un if, un while o a los lados de && y ||: un número o una dirección.
    function pregunta(e, op) { e = valorDe(e); return e.tipo.k === 'ptr' ? e : deNumero(e, op); }
    function convertir(e, a, l, que) {
      e = valorDe(e);
      var guarda = /^La función/.test(que) ? ' devuelve ' : ' guarda ';
      var de = e.tipo;
      if (de.k === 'void') fallar(l, que + ' necesita un valor, y esa función no devuelve nada (`void`).');
      if (esNum(a)) {
        if (!esNum(de)) {
          if (de.k === 'ptr' && esTexto(de)) fallar(l, que + guarda + nombreTipo(a) + ', y le estás dando un texto.' + (a.n === 'char' ? ' Una letra va entre comillas simples: `\'A\'`. Para un texto entero, `char nombre[] = "Ana";`.' : ' Si es un número, quítale las comillas.'));
          if (e.era) fallar(l, que + guarda + nombreTipo(a) + ', y le estás dando una lista entera. Elige una casilla: `' + (nombreDe(e) || 'lista') + '[0]`.');
          fallar(l, que + guarda + nombreTipo(a) + ', y le estás dando ' + nombreTipo(de) + '.' + (de.k === 'ptr' ? ' Para el valor guardado allí, pon `*` delante.' : ''));
        }
        if (e.k === 'valor' && a.entero && de.entero && de.tam > 4 && a.tam <= 4 && !a.sin) fallar(l, 'El número ' + e.v + ' no cabe en un `' + a.n + '`' + (a.n === 'int' ? ', que llega hasta 2147483647. Usa `long`.' : '.'));
        return de.n === a.n ? e : { k: 'cambio', a: a, e: e, tipo: a, l: l };
      }
      if (a.k === 'struct') {
        if (de.k !== 'struct' || de.id !== a.id) fallar(l, que + guarda + nombreTipo(a) + ', y le estás dando ' + nombreTipo(de) + '.');
        return e;
      }
      if (nulo(e)) return { k: 'nulo', tipo: a, l: l };
      if (de.k !== 'ptr') {
        fallar(l, que + guarda + 'una dirección (`' + enC(a) + '`), y le estás dando ' + nombreTipo(de) + '.' + (e.k === 'mirar' ? ' Quita el `*`: así das la dirección, y no lo que hay allí.' : e.lugar && igualTipo(a.a, de) ? ' Para dar su dirección, pon `&` delante: `&' + (nombreDe(e) || 'x') + '`.' : e.lugar && esTexto(a) && de.k === 'struct' ? de.campos.filter(function (c) { return esTexto(c.tipo); }).slice(0, 1).map(function (c) { return ' El texto está dentro de la ficha: `' + (nombreDe(e) || 'x') + '.' + c.n + '`.'; }).join('') : ''));
      }
      if (e.k === 'llamar' && e.f.de && de.a.k === 'void') e.para = a.a;
      var literal = e.k === 'primera' && e.e.k === 'texto';
      if (de.a.fijo && !a.a.fijo && a.a.k !== 'void' && !literal) fallar(l, que + ' podría cambiar ese dato, y es `const`. Usa `const ' + enC(a) + '`.');
      if (a.a.k !== 'void' && de.a.k !== 'void' && !igualTipo(a.a, de.a)) fallar(l, que + guarda + 'la dirección de `' + enC(a.a) + '`, y le estás dando la de `' + enC(de.a) + '`.');
      return e;
    }
    function cambiable(e, l, op) {
      if (!e.lugar) fallar(l, op === '=' ? 'A la izquierda de `=` va el nombre de una variable. Para comparar se usa `==`.' : /=$/.test(op) ? 'A la izquierda de `' + op + '` va el nombre de una variable.' : '`' + op + '` va junto al nombre de una variable.');
      if (e.tipo.k === 'arr') {
        fallar(l, esTexto(e.tipo) ? 'En C, un texto ya creado no se cambia con `' + op + '`. ' + (op === '=' ? e.k === 'campo' ? 'Cópialo dentro con `strcpy`: `strcpy(' + nombreDe(e) + ', …)`.' : 'Dale su valor al crearlo, `char ' + (nombreDe(e) || 'nombre') + '[] = "Ana";`, o cópialo con `strcpy`.' : '')
          : 'Una lista entera no se cambia con `' + op + '`. Cambia sus casillas una por una.');
      }
      if (e.tipo.fijo) fallar(l, (nombreDe(e) ? '`' + nombreDe(e) + '`' : 'Ese dato') + ' es `const`: su valor no se puede cambiar.');
      return e;
    }
    function expresion() {
      if (++hondo > MAX_ANIDADO) fallar(ver().l, 'Hay demasiados paréntesis unos dentro de otros.');
      var izq = condicional(), t = ver();
      if (t.t === 'signo' && /^([-+*/%&|^]|<<|>>)?=$/.test(t.v)) {
        cambiable(izq, t.l, t.v);
        p++;
        var der = expresion(), quien = nombreDe(izq) ? '`' + nombreDe(izq) + '`' : 'Ese sitio';
        if (t.v === '=') izq = { k: 'guardar', a: izq, e: convertir(der, izq.tipo, t.l, quien), tipo: izq.tipo, l: t.l };
        else {
          var op = t.v.slice(0, -1), antes = { k: 'previo', tipo: izq.tipo, l: t.l, de: izq };
          var c = binaria(op, antes, der, t.l);
          izq = { k: 'operar', a: izq, antes: antes, e: convertir(c, izq.tipo, t.l, quien), tipo: izq.tipo, l: t.l };
        }
      }
      hondo--;
      return izq;
    }
    function conComas() {
      var e = expresion();
      while (es(',')) { var l = ver().l; p++; var b = valorDe(expresion()); e = { k: 'coma', a: e, b: b, tipo: b.tipo, l: l }; }
      return e;
    }
    function condicional() {
      var c = logica(0);
      if (!es('?')) return c;
      var l = ver().l;
      c = pregunta(c, '?');
      p++;
      var a = valorDe(expresion());
      pedir(':', 'entre los dos valores');
      var b = valorDe(condicional());
      if (esNum(a.tipo) && esNum(b.tipo)) {
        var t = comun(a.tipo, b.tipo);
        return { k: 'elegir', c: c, a: convertir(a, t, l, ''), b: convertir(b, t, l, ''), tipo: t, l: l };
      }
      if (nulo(a) && b.tipo.k === 'ptr') a = { k: 'nulo', tipo: b.tipo, l: l };
      if (nulo(b) && a.tipo.k === 'ptr') b = { k: 'nulo', tipo: a.tipo, l: l };
      if (a.tipo.k !== b.tipo.k || (a.tipo.k === 'ptr' && !igualTipo(a.tipo.a, b.tipo.a)) || (a.tipo.k === 'struct' && a.tipo.id !== b.tipo.id)) fallar(l, 'Los dos valores tienen que ser del mismo tipo: dos números o dos textos.');
      return { k: 'elegir', c: c, a: a, b: b, tipo: a.tipo.k === 'ptr' && b.tipo.a.fijo ? b.tipo : a.tipo, l: l };
    }
    var NIVELES = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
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
      if (n === 6 && es('=') && ver(1).v === '>' && ver(1).t === 'signo') fallar(ver().l, 'Se escribe `>=`: primero el mayor y después el igual.');
      if (n === 6 && es('=') && ver(1).v === '<' && ver(1).t === 'signo') fallar(ver().l, 'Se escribe `<=`: primero el menor y después el igual.');
      return izq;
    }
    function escrito_(e) { return e.k === 'primera' && e.e.k === 'texto'; }
    function deComparar(e) { return e.k === 'logica' || (e.k === 'cuenta' && /^([<>]=?|[=!]=)$/.test(e.op)); }
    function binaria(op, a, b, l) {
      if (op === '&&' || op === '||') return { k: 'logica', op: op, a: pregunta(a, op), b: pregunta(b, op), tipo: T.int, l: l };
      if ((op === '&' || op === '|') && (deComparar(a) || deComparar(b))) fallar(l, op === '&' ? 'Para decir «y» se escriben dos: `&&`.' : 'Para decir «o» se escriben dos: `||`.');
      a = valorDe(a);
      b = valorDe(b);
      var da = a.tipo.k === 'ptr', db = b.tipo.k === 'ptr';
      if (/^([<>]=?|[=!]=)$/.test(op) && (da || db)) {
        if (op === '==' || op === '!=') {
          if (da && nulo(b)) return { k: 'mismo', op: op, a: a, b: { k: 'nulo', tipo: a.tipo, l: l }, tipo: T.int, l: l };
          if (db && nulo(a)) return { k: 'mismo', op: op, a: { k: 'nulo', tipo: b.tipo, l: l }, b: b, tipo: T.int, l: l };
        }
        if ((da && esTexto(a.tipo)) || (db && esTexto(b.tipo))) {
          // Dos punteros a letras sí se pueden comparar; dos textos con ==, no: compara sus direcciones.
          if (escrito_(a) || escrito_(b) || (a.era && b.era)) fallar(l, 'En C los textos no se comparan con `' + op + '`: eso compara dónde están, no lo que dicen. Usa `strcmp(a, b) == 0`, de `<string.h>`.');
          if (!(da && db)) fallar(l, 'Aquí se compara un texto con ' + nombreTipo(da ? b.tipo : a.tipo) + '. Para mirar una letra del texto, elige su casilla: `texto[0]`.');
        }
        if (!(da && db)) fallar(l, 'Aquí se compara una ' + (a.era || b.era ? 'lista entera' : 'dirección') + ' con ' + nombreTipo(da ? b.tipo : a.tipo) + '.' + (a.era || b.era ? ' Elige una casilla: `' + (nombreDe(a.era ? a : b) || 'lista') + '[0]`.' : ' Para el valor guardado allí, pon `*` delante.'));
        if (a.tipo.a.k !== 'void' && b.tipo.a.k !== 'void' && !igualTipo(a.tipo.a, b.tipo.a)) fallar(l, 'Aquí se comparan direcciones de tipos distintos.');
        return { k: 'mismo', op: op, a: a, b: b, tipo: T.int, l: l };
      }
      if ((op === '+' || op === '-') && (da || db)) {
        if (da && db && op === '-') {
          if (!igualTipo(a.tipo.a, b.tipo.a)) fallar(l, 'Aquí se restan direcciones de tipos distintos.');
          return { k: 'distancia', a: a, b: b, tam: a.tipo.a.tam, tipo: T.long, l: l };
        }
        if ((da && db) || escrito_(a) || escrito_(b) || (op === '-' && db)) fallar(l, (da && esTexto(a.tipo)) || (db && esTexto(b.tipo)) ? 'En C los textos no se unen con `' + op + '`. Muéstralos en el mismo `printf`, o únelos con `strcat`.' : 'Dos direcciones no se pueden sumar.');
        var dir = da ? a : b, num = deNumero(da ? b : a, op);
        if (!num.tipo.entero) fallar(l, 'Una dirección se mueve un número entero de casillas.');
        if (dir.tipo.a.k === 'void') fallar(l, 'Con una dirección `void *` no se sabe cuánto ocupa cada casilla. Guárdala antes en su tipo, como `int *`.');
        return { k: 'mover', a: dir, i: num, menos: op === '-', tipo: dir.tipo, l: l };
      }
      a = deNumero(a, op);
      b = deNumero(b, op);
      if (/^(<<|>>|&|\||\^)$/.test(op)) {
        if (!a.tipo.entero || !b.tipo.entero) fallar(l, '`' + op + '` trabaja con los bits de números enteros, y aquí hay uno con decimales.');
        if (op === '<<' || op === '>>') { var ta = promover(a.tipo); return { k: 'cuenta', op: op, a: convertir(a, ta, l, ''), b: convertir(b, T.long, l, ''), en: ta, tipo: ta, l: l }; }
      }
      if (op === '%' && !(a.tipo.entero && b.tipo.entero)) fallar(l, '`%` da el resto de una división entre enteros, y aquí hay un número con decimales.' + (ts.incluye['math.h'] ? ' Para eso está `fmod`.' : ''));
      var t = comun(a.tipo, b.tipo);
      return { k: 'cuenta', op: op, a: convertir(a, t, l, ''), b: convertir(b, t, l, ''), en: t, tipo: /^([<>]=?|[=!]=)$/.test(op) ? T.int : t, l: l };
    }
    function unaria() {
      var t = ver();
      if (++hondo > MAX_ANIDADO * 4) fallar(t.l, 'Hay demasiados signos seguidos.');
      var r, e;
      if (t.t === 'signo' && (t.v === '-' || t.v === '+')) {
        p++;
        e = deNumero(unaria(), t.v);
        var pt = promover(e.tipo);
        r = { k: 'signo', menos: t.v === '-', e: convertir(e, pt, t.l, ''), tipo: pt, l: t.l };
        if (e.k === 'valor' && !e.letra && t.v === '-' && e.tipo.n === 'long' && e.v === BigInt(INT_MAX) + BigInt(1)) r = { k: 'valor', v: -e.v, tipo: T.long, l: t.l, justo: true };
      } else if (t.t === 'signo' && t.v === '!') {
        p++;
        r = { k: 'no', e: pregunta(unaria(), '!'), tipo: T.int, l: t.l };
      } else if (t.t === 'signo' && t.v === '~') {
        p++;
        e = deNumero(unaria(), '~');
        if (!e.tipo.entero) fallar(t.l, '`~` trabaja con los bits de un número entero.');
        r = { k: 'alreves', e: convertir(e, promover(e.tipo), t.l, ''), tipo: promover(e.tipo), l: t.l };
      } else if (t.t === 'signo' && (t.v === '++' || t.v === '--')) {
        p++;
        r = sumarUno(unaria(), t, true);
      } else if (t.t === 'signo' && t.v === '&') {
        p++;
        e = unaria();
        if (e.k === 'funcion') fallar(t.l, 'La dirección de una función existe en C, pero este editor no la usa.');
        if (!e.lugar) fallar(t.l, '`&` da la dirección de una variable, y ahí no hay una.');
        r = { k: 'donde', e: e, tipo: puntero(e.tipo), l: t.l };
      } else if (t.t === 'signo' && t.v === '*') {
        p++;
        e = valorDe(unaria());
        if (e.tipo.k !== 'ptr') fallar(t.l, '`*` va delante de una dirección, y ' + (nombreDe(e) ? '`' + nombreDe(e) + '`' : 'eso') + ' es ' + nombreTipo(e.tipo) + '.');
        if (e.tipo.a.k === 'void') fallar(t.l, 'De una dirección `void *` no se puede leer: no dice qué hay allí. Guárdala antes en su tipo, como `int *`.');
        r = { k: 'mirar', e: e, tipo: e.tipo.a, l: t.l, lugar: true };
      } else if (t.t === 'signo' && t.v === '(' && esTipo(ver(1))) {
        p++;
        var a = tipoSuelto();
        if (!es(')')) fallar(anterior().l, 'Falta un paréntesis `)` que cierre.');
        p++;
        if (es('{')) fallar(t.l, 'Dar los datos con el tipo entre paréntesis existe en C, pero este editor no lo usa. Crea la variable con sus datos.');
        var c = valorDe(unaria());
        if (a.k === 'void') r = { k: 'cambio', a: a, e: c, tipo: a, l: t.l };
        else if (a.k === 'struct' || a.k === 'arr') fallar(t.l, 'No se puede convertir a `' + enC(a) + '`.');
        else if (a.k === 'ptr') {
          if (nulo(c)) r = { k: 'nulo', tipo: a, l: t.l };
          else if (c.tipo.k !== 'ptr') fallar(t.l, 'Un número no se puede convertir en una dirección aquí.');
          else r = { k: 'cambio', a: a, e: c, tipo: a, l: t.l };
        } else {
          if (c.tipo.k === 'ptr') fallar(t.l, esTexto(c.tipo) ? 'Un texto no se puede convertir en número así. Para eso está `atoi`, de `<stdlib.h>`.' : 'Una dirección no se convierte en número aquí. Para verla, usa `%p`.');
          c = deNumero(c, '(' + enC(a) + ')');
          r = { k: 'cambio', a: a, e: c, tipo: a, l: t.l };
        }
      } else if (t.t === 'nombre' && t.v === 'sizeof') {
        p++;
        var st, x = null;
        if (es('(') && esTipo(ver(1))) { p++; st = tipoSuelto(); if (!es(')')) fallar(anterior().l, 'Falta un paréntesis `)` que cierre.'); p++; } else { x = unaria(); st = x.tipo; }
        if (st.k === 'void' || st.aMedias) fallar(t.l, 'Eso no tiene tamaño.');
        r = { k: 'tam', v: BigInt(st.tam), e: st.k === 'arr' && st.n === null ? x : null, tipo: T['unsigned long'], l: t.l };
      } else r = posfija();
      hondo--;
      return r;
    }
    function sumarUno(e, t, antes) {
      cambiable(e, t.l, t.v);
      if (e.tipo.k === 'struct') deNumero(e, t.v);
      if (e.tipo.k === 'ptr' && e.tipo.a.k === 'void') fallar(t.l, 'Con una dirección `void *` no se sabe cuánto ocupa cada casilla.');
      return { k: 'uno', a: e, mas: t.v === '++' ? 1 : -1, antes: antes, tipo: e.tipo, l: t.l };
    }
    function posfija() {
      var e = simple();
      for (;;) {
        var t = ver();
        if (t.t !== 'signo') return e;
        if (t.v === '[') {
          p++;
          if (es(']')) fallar(t.l, 'Entre los corchetes falta el número de la casilla: `' + (nombreDe(e) || 'lista') + '[0]`.');
          var i = conComas();
          if (i.k === 'coma') fallar(t.l, 'En C, cada número va en sus propios corchetes: `tabla[1][2]`.');
          if (!es(']')) fallar(anterior().l, 'Falta el corchete `]` que cierra.');
          p++;
          if (!esDir(e.tipo)) fallar(t.l, (nombreDe(e) ? '`' + nombreDe(e) + '`' : 'Eso') + ' es ' + nombreTipo(e.tipo) + ', no una lista: no lleva corchetes.');
          i = deNumero(i, '[ ]');
          if (!i.tipo.entero) fallar(t.l, 'El número de la casilla tiene que ser entero, y ese lleva decimales.');
          var va = e.tipo.a;
          if (va.k === 'void') fallar(t.l, 'De una dirección `void *` no se puede leer. Guárdala antes en su tipo, como `int *`.');
          e = { k: 'en', a: e, i: i, tipo: va, l: t.l, lugar: true };
          continue;
        }
        if (t.v === '.' || t.v === '->') {
          p++;
          var n = ver();
          if (n.t !== 'nombre') fallar(t.l, 'Después de `' + t.v + '` va el nombre del dato.');
          p++;
          var st = t.v === '.' ? e.tipo : valorDe(e).tipo.a;
          if (t.v === '.' && e.tipo.k === 'ptr' && e.tipo.a.k === 'struct' && e.k === 'var' && e.v.lista) fallar(t.l, '`' + e.v.n + '` es una lista de fichas. Elige primero la casilla: `' + e.v.n + '[0].' + n.v + '`.');
          if (t.v === '.' && e.tipo.k === 'ptr' && e.tipo.a.k === 'struct') fallar(t.l, '`' + (nombreDe(e) || 'eso') + '` es una dirección: para llegar a sus datos se usa la flecha, `' + (nombreDe(e) || 'x') + '->' + n.v + '`.');
          if (t.v === '->' && e.tipo.k === 'struct') fallar(t.l, '`' + (nombreDe(e) || 'eso') + '` no es una dirección: sus datos se piden con un punto, `' + (nombreDe(e) || 'x') + '.' + n.v + '`.');
          if (!st || st.k !== 'struct') fallar(t.l, (nombreDe(e) ? '`' + nombreDe(e) + '`' : 'Eso') + ' es ' + nombreTipo(e.tipo) + ', y no tiene datos dentro.' + (e.tipo.k === 'arr' && e.tipo.a.k === 'struct' ? ' Elige antes una casilla: `' + (nombreDe(e) || 'lista') + '[0].' + n.v + '`.' : ''));
          if (st.aMedias) fallar(t.l, 'El `struct ' + st.n + '` se nombra, pero nunca se escribe qué datos lleva.');
          var c = st.campos.filter(function (x) { return x.n === n.v; })[0];
          if (!c) {
            var cerca = st.campos.filter(function (x) { return parecido(x.n, n.v); })[0];
            fallar(n.l, '`' + enC(st) + '` no tiene ningún dato llamado `' + n.v + '`.' + (cerca ? ' ¿Querías escribir `' + cerca.n + '`?' : ' Tiene ' + st.campos.map(function (x) { return '`' + x.n + '`'; }).join(', ') + '.'));
          }
          e = { k: 'campo', a: t.v === '->' ? valorDe(e) : e, flecha: t.v === '->', c: c, tipo: st.fijo ? fijo(c.tipo) : c.tipo, l: t.l, lugar: t.v === '->' || !!e.lugar || true };
          continue;
        }
        if (t.v === '++' || t.v === '--') { p++; e = sumarUno(e, t, false); continue; }
        return e;
      }
    }
    function simple() {
      var t = ver();
      if (t.t === 'numero') { p++; return { k: 'valor', v: t.v, tipo: t.x, l: t.l }; }
      if (t.t === 'letra') { p++; return { k: 'valor', v: t.v, tipo: T.int, letra: true, l: t.l }; }
      if (t.t === 'texto') return texto();
      if (comer('(')) {
        if (es(')')) fallar(t.l, 'Entre los paréntesis falta algo.');
        var e = conComas();
        if (!es(')')) { faltaSigno(); fallar(anterior().l, 'Falta un paréntesis `)` que cierre.'); }
        p++;
        return Object.assign({}, e, { letra: false, entre: true });
      }
      if (t.t === 'nombre') {
        p++;
        var v = buscar(t.v);
        if (MUESTRAN.test(t.v) && !v) fallar(t.l, '`' + t.v + '` va sola, en su propia instrucción.');
        if (es('(') && !(v && v.tipo && !v.esTipo)) return llamar(t);
        if (v && v.fijoEn !== undefined) return { k: 'valor', v: v.fijoEn, tipo: T.int, l: t.l };
        if (v && v.esTipo) fallar(t.l, '`' + t.v + '` es un tipo, no una variable. Para crear una, escribe después su nombre.');
        if (!v && tiene(CONSTANTES, t.v)) {
          if (!incluida(CONSTANTES[t.v])) faltaCabecera(t.l, t.v, CONSTANTES[t.v][0]);
          if (t.v === 'NULL') return { k: 'nulo', tipo: puntero(T.void), l: t.l };
          return { k: 'valor', v: VALORES[t.v][0], tipo: VALORES[t.v][1], l: t.l };
        }
        if (v && es('(')) fallar(t.l, '`' + t.v + '` es una variable, no una función: no lleva paréntesis.');
        if (!v) desconocido(t);
        return { k: 'var', v: v, tipo: v.tipo, l: t.l, lugar: true };
      }
      if (t.t === 'fin') fallar(anterior().l, 'El programa se acaba antes de tiempo: aquí falta algo.');
      if (t.v === '{') fallar(t.l, 'Una lista de valores entre llaves solo se puede dar al crear la variable.');
      fallar(t.v === ';' || t.v === ')' ? anterior().l : t.l, 'Aquí falta un valor antes de `' + t.v + '`.');
    }
    function texto() {
      var l = ver().l, s = '';
      while (ver().t === 'texto') { s += ver().v; p++; }
      var b = aBytes(s), e = { k: 'texto', v: b, tipo: lista(fijo(T.char), b.length + 1), l: l, lugar: true };
      return e;
    }
    function llamar(t) {
      var f = funciones[t.v];
      if (!f) {
        if (!tiene(FUNCIONES, t.v)) desconocido(t);
        if (t.v === 'snprintf' || t.v === 'sprintf') noEsta(t.l, t.v);
        var b = FUNCIONES[t.v];
        if (!ts.incluye[b.cab]) faltaCabecera(t.l, t.v, b.cab);
        f = { n: t.v, de: b, da: CLASE[b.da], params: b.pide.map(function (c) { return { tipo: CLASE[c], n: '' }; }) };
      } else if (t.v === 'main') fallar(t.l, '`main` empieza sola: no se llama desde el programa.');
      var antes = p, args = argumentos(t.v), faltan = f.params.length;
      if (args.length !== faltan) {
        fallar(t.l, faltan ? '`' + t.v + '` necesita ' + faltan + (faltan === 1 ? ' dato' : ' datos') + ' entre los paréntesis' + (f.de ? '' : ' (' + f.params.map(function (x) { return x.n || enC(x.tipo); }).join(', ') + ')') + ', y le ' + (args.length === 1 ? 'das 1' : 'das ' + args.length) + '.'
          : '`' + t.v + '` no recibe datos: sus paréntesis van vacíos.');
      }
      var r = { k: 'llamar', f: f, args: args.map(function (a, i) {
        return convertir(a, f.params[i].tipo, a.l, f.params[i].n ? 'El dato `' + f.params[i].n + '` de `' + t.v + '`' : 'El dato ' + (args.length > 1 ? i + 1 + ' ' : '') + 'de `' + t.v + '`');
      }), tipo: f.da, l: t.l };
      if (!f.de) llamadas.push({ f: f, l: t.l });
      else r.sinTam = !ts.slice(antes, p).some(function (x) { return x.t === 'nombre' && x.v === 'sizeof'; });
      return r;
    }

    // ---------- Instrucciones ----------

    function argumentos(fn) {
      var args = [];
      pedir('(', 'después de `' + fn + '`');
      if (!es(')')) {
        do {
          if (es(')')) fallar(ver().l, 'Sobra una coma antes de `)`.');
          if (esTipo(ver()) && ver().t === 'nombre' && ver(1).t === 'nombre') fallar(ver().l, 'Al llamar a `' + fn + '` van solo los datos, sin su tipo delante.');
          args.push(expresion());
        } while (comer(','));
      }
      if (!es(')')) {
        faltaSigno();
        if (ver().t === 'fin' || ver().v === ';' || ver().v === '{' || ver().l !== anterior().l) fallar(anterior().l, 'Falta el paréntesis `)` que cierra `' + fn + '`.');
        fallar(ver().l, 'Dentro de `' + fn + '` los datos van separados por comas. Falta una coma antes de ' + (ver().t === 'texto' ? 'el texto' : '`' + escrito(ver()) + '`') + '.');
      }
      p++;
      return args;
    }
    function llamada(t) {
      if (!ts.incluye['stdio.h']) faltaCabecera(t.l, t.v, 'stdio.h');
      var args = argumentos(t.v), r = { k: t.v, l: t.l };
      if (t.v === 'printf') {
        if (!args.length || args[0].k !== 'texto') {
          var a = args[0];
          fallar(t.l, 'Lo primero dentro de `printf` es un texto entre comillas.' + (a && nombreDe(a) ? ' Para mostrar `' + nombreDe(a) + '`: `printf("' + marca(valorDe(a).tipo) + '\\n", ' + nombreDe(a) + ');`.' : ''));
        }
        r.partes = formato(args[0].v, args.slice(1), t.l);
      } else {
        if (args.length !== 1) fallar(t.l, '`' + t.v + '` lleva un solo dato entre los paréntesis.');
        var d = valorDe(args[0]);
        if (t.v === 'puts' && !esTexto(d.tipo)) fallar(t.l, '`puts` solo muestra textos. Para un número usa `printf("' + marca(d.tipo) + '\\n", …);`.');
        r.e = t.v === 'puts' ? d : convertir(d, T.int, t.l, '`putchar`');
      }
      return r;
    }
    function marca(t) {
      if (esTexto(t)) return '%s';
      if (t.k === 'ptr') return '%p';
      return { 'char': '%c', long: '%ld', 'unsigned long': '%zu', 'long long': '%lld', 'unsigned long long': '%llu', 'unsigned int': '%u', float: '%f', double: '%f' }[t.n] || '%d';
    }
    function formato(bytes, args, l) {
      var s = String.fromCharCode.apply(null, bytes), partes = [], n = 0, re = /%([-+ 0#]*)(\*|\d*)(?:\.(\*|\d*))?(hh|h|ll|l|z)?([\s\S]?)/g, ultimo = 0, m;
      while ((m = re.exec(s))) {
        if (m.index > ultimo) partes.push({ s: s.slice(ultimo, m.index) });
        ultimo = re.lastIndex;
        if (m[0] === '%%') { partes.push({ s: '%' }); continue; }
        var largo = m[4] || '', f = m[5];
        if (!/[diuxXocsfFeEgGp]/.test(f) || !f || /#/.test(m[1]) || /^h/.test(largo) || (largo && !(/[diuxXo]/.test(f) || (f === 'f' && largo === 'l')))) {
          fallar(l, 'No conozco `' + m[0].replace(/\s+$/, '') + '` dentro de `printf`. Se usan `%d` para enteros, `%f` para decimales, `%c` para una letra y `%s` para un texto.' + (/^%\s*$/.test(m[0]) || !f ? ' Para mostrar el signo de porcentaje, escribe `%%`.' : ''));
        }
        if (/[csp]/.test(f) && /[0+ ]/.test(m[1])) fallar(l, 'En `' + m[0] + '` sobra `' + m[1].replace('-', '') + '`: eso es para números.');
        if (/[cp]/.test(f) && m[3] !== undefined) fallar(l, 'En `' + m[0] + '` sobra el punto: ' + (f === 'c' ? 'una letra' : 'una dirección') + ' no tiene decimales.');
        var estrella = [null, null];
        [m[2], m[3]].forEach(function (x, i) {
          if (x !== '*') return;
          var a = args[n++];
          if (!a) fallar(l, 'A este `printf` le falta un dato: el `*` de `' + m[0] + '` también necesita el suyo.');
          estrella[i] = convertir(a, T.int, a.l, 'El `*` de `' + m[0] + '`');
        });
        var ancho = Number(m[2] === '*' ? 0 : m[2] || 0), prec = m[3] === undefined || m[3] === '*' ? null : Number(m[3] || 0);
        if (ancho > MAX_ANCHO || prec > 60) fallar(l, 'El tamaño de `' + m[0] + '` es demasiado grande.');
        var e = args[n++];
        if (!e) fallar(l, 'A este `printf` le falta un dato: hay ' + n + (n === 1 ? ' marca' : ' marcas') + ' con `%` en el texto y ' + args.length + (args.length === 1 ? ' dato' : ' datos') + ' después.');
        e = valorDe(e);
        var t = e.tipo, quien = nombreDe(e) ? '`' + nombreDe(e) + '`' : 'ese dato', bien;
        if (t.k === 'void') fallar(e.l, 'Esa función no devuelve nada (`void`): no hay nada que mostrar.');
        if (t.k === 'struct') fallar(e.l, 'Un `' + enC(t) + '` entero no se puede mostrar. Muestra sus datos uno por uno, como `' + (nombreDe(e) || 'x') + '.' + t.campos[0].n + '`.');
        if (/[fFeEgG]/.test(f)) bien = esNum(t) && !t.entero;
        else if (f === 's') bien = esTexto(t);
        else if (f === 'p') bien = t.k === 'ptr';
        else if (f === 'c') bien = esNum(t) && t.entero && t.tam <= 4;
        else bien = esNum(t) && t.entero && (largo === '' ? t.tam <= 4 : largo === 'll' ? /long long/.test(t.n) : t.tam === 8 && !/long long/.test(t.n));
        if (!bien) {
          var sirve = e.letra ? '%c' : t.k === 'num' && !t.entero ? '%.2f' : marca(t);
          var para = /[fFeEgG]/.test(f) ? 'números con decimales' : f === 's' ? 'textos' : f === 'p' ? 'direcciones' : f === 'c' ? 'una letra' : largo ? 'números de tipo `' + (largo === 'z' ? 'size_t' : largo === 'l' ? 'long' : 'long long') + '`' : 'números enteros';
          fallar(e.l, '`' + m[0] + '` es para ' + para + ', y ' + quien + ' es ' + (e.era && !esTexto(t) ? 'una lista entera. Muestra sus casillas una por una, como `' + (nombreDe(e) || 'lista') + '[0]`.' : (e.letra ? nombreTipo(T.char) : nombreTipo(t)) + '. Usa `' + sirve + '`.'));
        }
        partes.push({ f: f === 'i' ? 'd' : f, ops: m[1], ancho: ancho, prec: prec, conAncho: estrella[0], conPrec: estrella[1], e: e });
      }
      if (ultimo < s.length) partes.push({ s: s.slice(ultimo) });
      if (args.length > n) fallar(l, 'A este `printf` le sobran datos: hay ' + n + (n === 1 ? ' marca' : ' marcas') + ' con `%` en el texto y ' + args.length + (args.length === 1 ? ' dato' : ' datos') + ' después. Cada dato necesita su marca, como `' + marca(valorDe(args[n]).tipo) + '`.');
      return partes;
    }
    // «precio x cantidad», «2 total»: dos valores seguidos, sin nada en medio.
    function faltaSigno() {
      var a = anterior(), b = ver();
      if (a.l !== b.l || !/^(nombre|numero)$/.test(a.t) || !/^(nombre|numero)$/.test(b.t)) return;
      fallar(b.l, b.v === 'x' || b.v === 'X' ? 'Para multiplicar se usa el asterisco: `*`.' : 'Falta un signo entre `' + escrito(a) + '` y `' + escrito(b) + '`, como `+` o `*`.');
    }
    // El valor con que se crea una variable: una expresión, un texto o una lista entre llaves.
    // Devuelve una lista de { d: sitio, e: expresión, tipo } y completa el tamaño de una lista con corchetes vacíos.
    function inicio(v, tipo, out, d) {
      if (tipo.k === 'arr' && esLetra(tipo.a) && (ver().t === 'texto' || (es('{') && ver(1).t === 'texto'))) {
        var llave = comer('{'), e = texto();
        if (llave) pedir('}');
        if (tipo.n !== null && e.v.length + 1 > tipo.n) fallar(e.l, 'El texto no cabe: tiene ' + e.v.length + ' letras y hay que sumar un sitio más para el final. Puedes dejar los corchetes vacíos: `[]`.');
        if (tipo.n === null) tipo = lista(tipo.a, e.v.length + 1);
        out.push({ d: d, letras: e.v });
        return tipo;
      }
      if (es('{')) {
        var l = ver().l, i = 0, tope = 0;
        p++;
        if (tipo.k !== 'arr' && tipo.k !== 'struct') {
          if (es('}')) fallar(l, 'Dentro de las llaves falta el valor.');
          var uno = expresion();
          if (es(',')) fallar(l, '`' + v.n + '` guarda un solo valor. Para varios hace falta una lista: `' + enC(tipo) + ' ' + v.n + '[]`.');
          pedir('}');
          out.push({ d: d, e: convertir(uno, tipo, l, '`' + v.n + '`'), tipo: tipo });
          return tipo;
        }
        while (!es('}')) {
          if (ver().t === 'fin' || es(';')) fallar(anterior().l, 'A la lista de valores le falta su llave `}` del final.');
          if (tipo.k === 'struct' && es('.')) {
            p++;
            var n = ver();
            i = tipo.campos.map(function (c) { return c.n; }).indexOf(n.v);
            if (i < 0) fallar(n.l, '`' + enC(tipo) + '` no tiene ningún dato llamado `' + n.v + '`.');
            p++;
            pedir('=', 'después de `.' + n.v + '`');
          } else if (tipo.k === 'arr' && es('[')) {
            p++;
            var c = fijoYa(valorDe(condicional()));
            if (c === null || c < 0) fallar(l, 'Entre los corchetes va el número de la casilla.');
            i = Number(c);
            pedir(']');
            pedir('=', 'después de los corchetes');
          }
          if (tipo.k === 'arr') {
            if (tipo.n !== null && i >= tipo.n) fallar(ver().l, '`' + v.n + '` tiene ' + tipo.n + (tipo.n === 1 ? ' casilla' : ' casillas') + ', y aquí hay más valores.');
            inicio(v, tipo.a, out, d + i * tipo.a.tam);
          } else {
            if (i >= tipo.campos.length) fallar(ver().l, '`' + enC(tipo) + '` tiene ' + tipo.campos.length + (tipo.campos.length === 1 ? ' dato' : ' datos') + ', y aquí hay más valores.');
            inicio({ n: tipo.campos[i].n }, tipo.campos[i].tipo, out, d + tipo.campos[i].d);
          }
          i++;
          tope = Math.max(tope, i);
          if (i > 20000) fallar(l, 'Esa lista es demasiado grande para este editor.');
          if (!comer(',')) break;
        }
        if (!es('}')) { faltaSigno(); fallar(anterior().l, ver().v === ';' || ver().t === 'fin' ? 'A la lista de valores le falta su llave `}` del final.' : 'Los valores van separados por comas. Falta una antes de `' + escrito(ver()) + '`.'); }
        p++;
        if (tipo.k === 'arr' && tipo.n === null) {
          if (!tope) fallar(l, 'Con los corchetes vacíos, la lista toma su tamaño de los valores, y no hay ninguno.');
          tipo = lista(tipo.a, tope);
        }
        out.relleno = true;
        return tipo;
      }
      if (tipo.k === 'arr') {
        var q = ver(), x = expresion();
        fallar(q.l, esLetra(tipo.a) ? 'El valor de `' + v.n + '` es un texto: va entre comillas dobles.' + (x.k === 'var' && esTexto(x.tipo) ? ' Para copiar otro texto se usa `strcpy`.' : '')
          : x.tipo.k === 'arr' ? 'Una lista no se copia con `=`. Copia sus casillas una por una, con un ciclo.' : 'Los valores de una lista van entre llaves: `' + enC(tipo.a) + ' ' + v.n + '[] = {1, 2, 3};`.');
      }
      var iguales = ver(), e2 = expresion();
      if (tipo.n === 'char' && e2.k === 'texto') fallar(iguales.l, e2.v.length === 1 ? 'Una letra va entre comillas simples: `\'' + String.fromCharCode(e2.v[0]) + '\'`.' : 'En un `char` cabe una sola letra. Para un texto pon corchetes: `char ' + v.n + '[] = "…";`.');
      out.push({ d: d, e: convertir(e2, tipo, iguales.l, '`' + v.n + '`'), tipo: tipo });
      return tipo;
    }
    function nueva(n, tipo, l) {
      var v = { n: n, tipo: tipo, l: l, global: !actual, principal: !actual || (actual.n === 'main' && ambitos.length === 2) };
      if (actual) v.i = actual.vars++;
      return v;
    }
    function declaracion(b, clase) {
      var out = [], primera = true;
      do {
        var tipo = estrellas(b), n = ver(), aqui = ambitos[ambitos.length - 1], ini = null;
        if (primera && n.t === 'signo' && n.v === ';') {
          if (b.k === 'struct') break;
          if (anterior().v === '}') break;
        }
        if (!actual && anterior().v === '}' && (n.t !== 'nombre' || PALABRA_TIPO.test(n.v))) fallar(anterior().l, 'Después de la llave `}` que cierra el `' + (b.k === 'struct' ? 'struct' : 'enum') + '` va un punto y coma: `};`.');
        nombreNuevo(n, escrito(anterior()));
        p++;
        if (es('(') && actual) {
          if (!es(')', 1) && !esTipo(ver(1))) fallar(n.l, 'Para darle un valor a `' + n.v + '` se usa `=`, no paréntesis.');
          fallar(n.l, 'Una función no se escribe dentro de otra. Ponla fuera, antes de `' + actual.n + '`.');
        }
        if (aqui[n.v] && !(clase === 'param')) fallar(n.l, aqui[n.v].esTipo ? '`' + n.v + '` ya es el nombre de un tipo.' : 'La variable `' + n.v + '` ya existe. Para cambiar su valor escribe `' + n.v + ' = …;`, sin el tipo delante.');
        if (funciones[n.v] && !actual) fallar(n.l, 'Ya hay una función llamada `' + n.v + '`.');
        var tam = corchetes();
        tipo = conCorchetes(tipo, tam);
        if (tipo.k === 'void') fallar(n.l, 'Una variable no puede ser `void`. Usa `int`, `double` o `char`.');
        if (tipo.k === 'struct' && tipo.aMedias) fallar(n.l, 'El `struct ' + tipo.n + '` se nombra, pero todavía no se ha escrito qué datos lleva.');
        var v = nueva(n.v, tipo, n.l), sinValor = tipo.fijo || (tipo.k === 'arr' && tipo.a.fijo);
        v.estatica = clase === 'static' && !!actual;
        if (tipo.k !== 'arr') aqui[n.v] = v; // en C el nombre ya existe a la derecha de su propio «=»
        if (comer('=')) {
          if (tipo.alEjecutar) fallar(n.l, 'Una lista cuyo tamaño es una variable no puede recibir valores al crearla. Dáselos después, con un ciclo.');
          ini = [];
          if (tipo.k !== 'arr' && es('{') && tipo.k !== 'struct' && tipo.k === 'ptr') fallar(ver().l, 'Una dirección no se crea con una lista entre llaves. Usa corchetes: `' + enC(tipo.a) + ' ' + n.v + '[] = {…};`.');
          tipo = v.tipo = inicio(v, tipo, ini, 0);
          if (v.global || v.estatica) {
            ini.forEach(function (x) {
              if (x.e && !constante(x.e) && !/^(nulo|primera|donde)$/.test(x.e.k)) fallar(n.l, 'El valor con que se crea `' + n.v + '` tiene que ser fijo, porque ' + (v.global ? 'está fuera de las funciones' : 'es `static`') + '. Dale un número, y cámbialo dentro de `main`.');
            });
          }
        } else if (tipo.k === 'arr' && tipo.n === null && !tipo.alEjecutar) {
          fallar(n.l, esLetra(tipo.a) ? 'Dale su texto al crearlo: `char ' + n.v + '[] = "Ana";`.' : 'Di cuántas casillas tiene `' + n.v + '`, como `[5]`, o dale sus valores: `= {1, 2, 3}`.');
        } else if (sinValor) fallar(n.l, '`' + n.v + '` es `const`: necesita su valor al crearla.');
        if (tipo.alEjecutar && !actual) fallar(n.l, 'Fuera de las funciones, el tamaño de una lista tiene que ser un número fijo o un `#define`.');
        aqui[n.v] = v;
        out.push({ k: 'crear', v: v, ini: ini, l: n.l });
        primera = false;
      } while (comer(','));
      if (out.length && out[out.length - 1].ini) faltaSigno();
      if (ver().t === 'nombre' && ver().l === anterior().l && anterior().t === 'nombre') fallar(ver().l, 'El nombre de una variable va en una sola palabra. Puedes unirlas con un guion bajo: `' + anterior().v + '_' + ver().v + '`.');
      if (es('{') && anterior().v === ')') fallar(ver().l, 'Aquí sobra algo.');
      return out;
    }
    function tipoNuevo() { // typedef
      p++;
      var b = base();
      do {
        var t = estrellas(b), n = ver(), aqui = ambitos[ambitos.length - 1];
        if (n.t !== 'nombre' || PALABRA_TIPO.test(n.v)) fallar(anterior().l, 'Al `typedef` le falta el nombre nuevo, antes del punto y coma.');
        nombreNuevo(n, 'typedef');
        p++;
        t = conCorchetes(t, corchetes());
        if (t.k === 'struct' && !t.alias) { t.alias = n.v; }
        if (aqui[n.v]) fallar(n.l, '`' + n.v + '` ya existe.');
        aqui[n.v] = { esTipo: true, tipo: t };
      } while (comer(','));
      pedir(';');
      return [];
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
    function condicion(de) {
      if (!es('(')) fallar(anterior().l, 'La condición del `' + de + '` va entre paréntesis: `' + de + ' (edad >= 18)`.');
      p++;
      if (es(')')) fallar(ver().l, 'Falta la condición entre los paréntesis del `' + de + '`.');
      var c = pregunta(conComas(), de);
      if (!es(')')) { faltaSigno(); fallar(anterior().l, 'Falta el paréntesis `)` que cierra la condición del `' + de + '`.'); }
      p++;
      return c;
    }
    function cuerpo() {
      if (empiezaTipo() && !(ver().t === 'nombre' && es('(', 1))) fallar(ver().l, 'Una variable no se puede crear justo detrás de `if`, `else` o un ciclo sin llaves. Ponlas: `{ }`.');
      return instruccion();
    }
    function vuelta(f) { var antes = eleccion; ciclos++; eleccion = null; var c = f(); ciclos--; eleccion = antes; return c; }
    function vacio(l, de) {
      // «while (x);» o «for (…);» seguido de un bloque: el punto y coma dejó al ciclo sin cuerpo.
      if (es(';') && ver(1).v === '{' && ver(1).t === 'signo') fallar(l, 'Sobra el `;` después de los paréntesis del `' + de + '`: el ciclo se queda vacío y el bloque de abajo no se repite.');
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
      var c, e;
      if (t.t === 'nombre') {
        if (t.v === 'typedef') return tipoNuevo();
        if (empiezaTipo() && !(buscar(t.v) && buscar(t.v).esTipo && !(ver(1).t === 'nombre' || es('*', 1)))) {
          var clase = comer('static') ? 'static' : '';
          var d = declaracion(base(), clase);
          pedir(';');
          return d;
        }
        if (comer('if')) {
          c = condicion('if');
          var si = cuerpo(), no = [];
          if (comer('else')) {
            if (es('(')) fallar(t.l, '`else` no lleva condición. Si quieres preguntar otra cosa, usa `else if (…)`.');
            no = cuerpo();
          }
          return [{ k: 'si', c: c, a: si, b: no, l: t.l }];
        }
        if (t.v === 'else') fallar(t.l, 'Este `else` no tiene un `if` justo antes. Mira si sobra un `;` después de la condición, o si faltan las llaves.');
        if (comer('while')) {
          c = condicion('while');
          vacio(t.l, 'while');
          return [{ k: 'mientras', c: c, a: vuelta(cuerpo), l: t.l }];
        }
        if (comer('do')) {
          var hace = vuelta(cuerpo);
          if (!es('while')) fallar(anterior().l, 'Un `do` termina con su condición: `} while (…);`.');
          p++;
          c = condicion('while');
          pedir(';');
          return [{ k: 'hacer_mientras', c: c, a: hace, l: t.l }];
        }
        if (comer('for')) return [ciclo(t)];
        if (comer('switch')) return [segun(t)];
        if (t.v === 'case' || t.v === 'default') return [caso(t)];
        if (comer('break') || comer('continue')) {
          if (!ciclos && !(t.v === 'break' && eleccion)) fallar(t.l, '`' + t.v + '` va dentro de un ciclo' + (t.v === 'break' ? ' o de un `switch`.' : '.'));
          pedir(';');
          return [{ k: t.v === 'break' ? 'romper' : 'seguir', l: t.l }];
        }
        if (comer('return')) {
          var da = actual.da;
          if (es(';')) {
            if (da.k !== 'void') fallar(t.l, actual.n === 'main' ? '`main` termina con `return 0;`: falta el 0.' : 'La función `' + actual.n + '` devuelve ' + nombreTipo(da) + ': falta el valor después de `return`.');
            p++;
            return [{ k: 'volver', e: null, l: t.l }];
          }
          if (da.k === 'void') fallar(t.l, 'La función `' + actual.n + '` es `void`: no devuelve nada. Escribe `return;` solo, o cambia `void` por el tipo de lo que devuelve.');
          e = convertir(expresion(), da, t.l, actual.n === 'main' ? '`main`' : 'La función `' + actual.n + '`');
          faltaSigno();
          pedir(';');
          return [{ k: 'volver', e: e, l: t.l }];
        }
        if (MUESTRAN.test(t.v) && !buscar(t.v)) { p++; var r = llamada(t); pedir(';'); return [r]; }
        if (ver(1).t === 'nombre' && !buscar(t.v)) { p++; desconocido(t); }
      }
      if (t.t === 'signo' && t.v === '}') fallar(t.l, 'Sobra una llave `}`.');
      if (t.t === 'texto') fallar(t.l, 'Hay un texto suelto. Para mostrarlo usa `printf`.');
      e = suelta(t);
      pedir(';');
      return [{ k: 'hacer', e: e, l: t.l }];
    }
    // Una expresión que se usa como instrucción: tiene que hacer algo.
    function suelta(t) {
      var x = conComas();
      (function mira(e) {
        if (e.k === 'coma') { mira(e.a); mira(e.b); return; }
        faltaSigno();
        if (!/^(guardar|operar|uno|llamar)$/.test(e.k) && !(e.k === 'cambio' && e.a.k === 'void')) {
          if (es(';') || es(')') || es(',')) {
            fallar(t.l, e.k === 'cuenta' && e.op === '==' ? 'Esta línea compara, pero no guarda nada. Para guardar un valor se usa un solo `=`.' : e.k === 'mirar' && e.e.k === 'uno' ? 'Esta línea mueve la dirección, pero no cambia el valor. Para sumarle uno al valor: `(*' + (nombreDe(e.e.a) || 'p') + ')++;`.' : 'Esta línea calcula algo, pero no lo guarda ni lo muestra.');
          }
        }
      })(x);
      return x;
    }
    function ciclo(t) {
      if (!es('(')) fallar(t.l, 'Después de `for` van sus tres partes entre paréntesis: `for (int i = 0; i < 10; i++)`.');
      p++;
      ambitos.push(Object.create(null));
      var a = [], c = null, s = null, partes = 'Las tres partes del `for` van separadas por punto y coma: `for (int i = 0; i < 10; i++)`.';
      if (!es(';')) {
        if (es(')')) fallar(t.l, partes);
        if (empiezaTipo()) a = declaracion(base(), '');
        else a = [{ k: 'hacer', e: suelta(t), l: t.l }];
      }
      if (!es(';')) fallar(t.l, partes);
      p++;
      if (!es(';')) {
        if (es(')')) fallar(t.l, partes);
        c = pregunta(conComas(), 'for');
        if (c.k === 'guardar' && c.e.k === 'valor') fallar(t.l, 'La parte del medio del `for` pregunta, y con un solo `=` guarda. Para comparar se usa `==`, `<` o `>`.');
      }
      if (!es(';')) { faltaSigno(); fallar(t.l, partes); }
      p++;
      if (!es(')')) s = { k: 'hacer', e: suelta(t), l: t.l };
      if (!es(')')) fallar(t.l, es(';') ? 'Después de la tercera parte del `for` no va punto y coma.' : 'Falta el paréntesis `)` que cierra el `for`.');
      p++;
      vacio(t.l, 'for');
      var h = vuelta(cuerpo);
      ambitos.pop();
      return { k: 'para', ini: a, c: c, s: s, a: h, l: t.l };
    }
    function segun(t) {
      if (!es('(')) fallar(t.l, 'Lo que mira el `switch` va entre paréntesis: `switch (opcion)`.');
      p++;
      var e = deNumero(conComas(), 'switch');
      if (!e.tipo.entero) fallar(t.l, 'Un `switch` mira un número entero o una letra, y ese lleva decimales.');
      if (!es(')')) fallar(anterior().l, 'Falta el paréntesis `)` que cierra el `switch`.');
      p++;
      if (!es('{')) fallar(anterior().l, 'Después de `switch (…)` va una llave `{`.');
      p++;
      var antes = eleccion, s = eleccion = { tipo: promover(e.tipo), casos: [], sino: null, cuantos: 0 };
      if (!es('case') && !es('default') && !es('}')) fallar(ver().l, 'Dentro del `switch`, lo primero es un `case` con su valor: `case 1:`.');
      var cs = ciclos, c = bloque();
      ciclos = cs;
      eleccion = antes;
      s.casos.map(function (x) { return x.m; }).concat(s.sino || []).forEach(function (m) { if (c.indexOf(m) < 0) fallar(m.l, 'Este `case` quedó dentro de otro bloque. Ponlo directamente entre las llaves del `switch`.'); });
      return { k: 'segun', e: convertir(e, s.tipo, t.l, ''), casos: s.casos, sino: s.sino, c: c, l: t.l };
    }
    function caso(t) {
      p++;
      if (!eleccion) desconocido(t);
      var m = { k: 'marca', l: t.l };
      if (t.v === 'case') {
        if (ver().t === 'texto') fallar(t.l, 'Un `case` lleva un número o una letra, no un texto.');
        var e = valorDe(condicional()), v = esNum(e.tipo) && e.tipo.entero ? fijoYa(e) : null;
        if (v === null) fallar(t.l, 'Un `case` lleva un valor fijo, como `case 1:` o `case \'a\':`. ' + (deComparar(e) ? 'Para comparar con `<` o `>` usa `if`.' : 'Una variable no sirve ahí.'));
        if (deComparar(e)) fallar(t.l, 'Un `case` lleva un valor fijo, como `case 1:`. Para comparar usa `if`.');
        v = eleccion.tipo.gordo ? BigInt(v) : Number(v);
        if (eleccion.casos.some(function (x) { return x.v === v; })) fallar(t.l, 'El `case ' + (e.letra ? "'" + String.fromCharCode(Number(v)) + "'" : v) + '` está dos veces.');
        eleccion.casos.push({ v: v, m: m });
      } else {
        if (eleccion.sino) fallar(t.l, 'Este `switch` ya tiene un `default`.');
        eleccion.sino = m;
      }
      if (!es(':')) fallar(t.l, es(';') ? 'Un `' + t.v + '` termina en dos puntos `:`, no en punto y coma.' : 'Después de `' + t.v + (t.v === 'case' ? ' …' : '') + '` van dos puntos: `:`.');
      p++;
      return m;
    }

    // ---------- Lo que va fuera de las funciones ----------

    function parametros(f) {
      var out = [];
      p++;
      if (es('void') && es(')', 1)) { p += 2; return out; }
      if (comer(')')) return out;
      do {
        var t = ver();
        if (es('...')) fallar(t.l, 'Una función con `...` existe en C, pero este editor no la usa.');
        if (es(')')) fallar(t.l, 'Sobra una coma antes de `)`.');
        if (!esTipo(t)) {
          if (t.t === 'nombre' && ver(1).t === 'nombre') { p++; desconocido(t); }
          fallar(t.l, 'Cada dato que recibe `' + f + '` lleva su tipo delante: `int ' + (t.t === 'nombre' ? t.v : 'a') + '`.');
        }
        var tipo = estrellas(base()), n = ver(), nombre = '';
        if (n.t === 'nombre') { nombreNuevo(n, escrito(anterior())); nombre = n.v; p++; }
        var tam = corchetes().map(function (x, i) { return i === 0 ? { n: null, l: x.l } : x; }), conLista = tam.length > 0;
        tipo = conCorchetes(tipo, tam);
        if (tipo.k === 'arr') tipo = puntero(tipo.a);
        if (tipo.k === 'void') fallar(t.l, 'Un dato no puede ser `void`.');
        if (tipo.k === 'struct' && tipo.aMedias) fallar(t.l, 'El `struct ' + tipo.n + '` todavía no se ha escrito.');
        if (nombre && out.some(function (x) { return x.n === nombre; })) fallar(n.l, 'Hay dos datos llamados `' + nombre + '`.');
        out.push({ n: nombre, tipo: tipo, l: t.l, lista: conLista });
      } while (comer(','));
      if (!es(')')) fallar(anterior().l, es(';') ? 'Los datos de una función van separados por comas, no por punto y coma.' : 'Falta el paréntesis `)` que cierra los datos de `' + f + '`.');
      p++;
      return out;
    }
    function funcion(da, n) {
      if (n.v !== 'main') {
        nombreNuevo(n, 'int');
        if (tiene(FUNCIONES, n.v) && ts.incluye[FUNCIONES[n.v].cab]) fallar(n.l, '`' + n.v + '` ya existe en `' + FUNCIONES[n.v].cab + '`. Ponle otro nombre.');
        if (ambitos[0][n.v]) fallar(n.l, 'Ya hay algo llamado `' + n.v + '`.');
      } else if (da.n !== 'int') fallar(n.l, '`main` se escribe con `int` delante: `int main(void)`.');
      var antes = funciones[n.v], params = parametros(n.v);
      if (n.v === 'main' && params.length) fallar(n.l, 'Entre los paréntesis de `main` va `void`: `int main(void)`.');
      if (antes) {
        var igual = igualTipo(antes.da, da) && antes.params.length === params.length && antes.params.every(function (x, i) { return igualTipo(x.tipo, params[i].tipo); });
        if (!igual) fallar(n.l, 'La función `' + n.v + '` no coincide con la línea de arriba que la anuncia. Tienen que llevar los mismos tipos, en el mismo orden.');
        if (antes.c && !es(';')) fallar(n.l, 'La función `' + n.v + '` ya está escrita más arriba.');
      }
      var f = antes || { n: n.v, da: da, params: params, l: n.l, vars: 0, c: null };
      funciones[n.v] = f;
      if (comer(';')) {
        if (es('{')) fallar(anterior().l, 'Después de `' + enC(da) + ' ' + n.v + '(' + (params.length ? '…' : 'void') + ')` no va `;`: va una llave `{`.');
        return;
      }
      if (!es('{')) fallar(anterior().l, 'Falta la llave `{` que abre `' + n.v + '`.');
      p++;
      f.params = params;
      f.vars = 0;
      actual = f;
      ambitos.push(Object.create(null));
      params.forEach(function (x) {
        if (!x.n) fallar(x.l, 'A un dato de `' + n.v + '` le falta el nombre.');
        x.v = ambitos[1][x.n] = nueva(x.n, x.tipo, x.l);
        x.v.lista = x.lista;
        x.v.principal = false;
      });
      // Los datos y las variables de la función comparten sitio, como en C.
      var out = [];
      while (!es('}')) {
        if (ver().t === 'fin') fallar(anterior().l, 'Falta una llave `}`: cada `{` necesita la suya.');
        out = out.concat(instruccion());
      }
      p++;
      ambitos.pop();
      actual = null;
      f.c = out;
      f.fin = anterior().l;
    }
    function programa() {
      var t = ver();
      if (t.t === 'fin') fallar(1, 'El programa está vacío. Empieza por `#include <stdio.h>`.');
      if (es('include')) fallar(t.l, 'A `include` le falta el signo `#` delante: `#include <stdio.h>`.');
      if (es('define')) fallar(t.l, 'A `define` le falta el signo `#` delante: `#define MAXIMO 10`.');
      if (es('void') && es('main', 1)) fallar(t.l, '`main` se escribe con `int` delante: `int main(void)`.');
      if (es('main')) fallar(t.l, 'Delante de `main` va `int`: `int main(void)`.');
      while (ver().t !== 'fin') {
        t = ver();
        if (t.v === 'typedef' && t.t === 'nombre') { tipoNuevo(); continue; }
        if (!empiezaTipo()) {
          if (es('}')) fallar(t.l, 'Sobra una llave `}`.');
          if (es(';')) { p++; continue; }
          if (es('main') && es('(', 1)) fallar(t.l, 'Delante de `main` va `int`: `int main(void)`.');
          if (t.t === 'nombre' && es('(', 1) && !MUESTRAN.test(t.v) && !/^(if|while|for|switch|return)$/.test(t.v) && !funciones[t.v]) {
            for (var i = p, h = 0; i < ts.length; i++) { if (ts[i].v === '(') h++; if (ts[i].v === ')' && !--h) break; }
            if (ts[i + 1] && ts[i + 1].v === '{') fallar(t.l, 'Delante de `' + t.v + '` va el tipo de lo que devuelve, como `int`, o `void` si no devuelve nada.');
          }
          if (t.t === 'nombre' && ver(1).t === 'nombre' && !/^(if|else|while|for|switch|return|do)$/.test(t.v)) { p++; desconocido(t); }
          fallar(t.l, funciones.main ? 'Esto quedó fuera de `main`. Revisa dónde se cierra su llave `}`.' : 'Las instrucciones van dentro de `int main(void) { … }`.');
        }
        var clase = comer('static') ? 'static' : '', b = base(), marca_ = p, da = estrellas(b), n = ver();
        if (n.t === 'nombre' && es('(', 1)) {
          p++;
          funcion(da, n);
          continue;
        }
        p = marca_;
        if (n.t === 'signo' && n.v === '(') fallar(t.l, 'Después de `' + enC(b) + '` va el nombre de la función: `int main(void)`.');
        if (n.t === 'nombre' && n.v === 'main') fallar(t.l, 'Después de `main` van los paréntesis: `int main(void)`.');
        globales = globales.concat(declaracion(b, clase));
        pedir(';');
      }
      if (!funciones.main || !funciones.main.c) {
        var casi = Object.keys(funciones).filter(function (x) { return parecido(x, 'main'); })[0];
        fallar(casi ? funciones[casi].l : 1, casi ? 'Se escribe `main`, en minúsculas y sin letras cambiadas.' : 'Falta la función `main`: por ahí empieza todo programa en C.');
      }
      llamadas.forEach(function (x) { if (!x.f.c) fallar(x.l, 'La función `' + x.f.n + '` está anunciada, pero no escrita: faltan sus llaves con lo que hace.'); });
      return { funciones: funciones, globales: globales };
    }
    return programa();
  }

  // ---------- Cuentas ----------

  // El entero más cercano a |x| por 10 elevado a k, redondeado como lo hace C: con el valor exacto y, en un empate, al par.
  function redondear(x, k) {
    var v = new DataView(new ArrayBuffer(8));
    v.setFloat64(0, Math.abs(x));
    var alto = v.getUint32(0), e = alto >>> 20 & 2047;
    var m = BigInt(alto & 0xfffff) * BigInt(4294967296) + BigInt(v.getUint32(4));
    if (e) m += BigInt(1) << BigInt(52); else e = 1;
    e -= 1075;
    var arriba = m, abajo = BigInt(1);
    if (k >= 0) arriba *= BigInt(10) ** BigInt(k); else abajo *= BigInt(10) ** BigInt(-k);
    if (e >= 0) arriba <<= BigInt(e); else abajo <<= BigInt(-e);
    var q = arriba / abajo, r = (arriba % abajo) * BigInt(2);
    return r > abajo || (r === abajo && q % BigInt(2) === BigInt(1)) ? q + BigInt(1) : q;
  }
  function conDecimales(x, d) {
    if (!isFinite(x)) return isNaN(x) ? 'nan' : 'inf';
    var s = redondear(x, d).toString();
    if (!d) return s;
    s = s.padStart(d + 1, '0');
    return s.slice(0, -d) + '.' + s.slice(-d);
  }
  // Notación científica, como %e.
  function conPotencia(x, d) {
    if (!isFinite(x)) return isNaN(x) ? 'nan' : 'inf';
    var e = x === 0 ? 0 : Number(Math.abs(x).toExponential().split('e')[1]), s = redondear(x, d - e).toString();
    if (s.length > d + 1) { e++; s = redondear(x, d - e).toString(); }
    s = s.padStart(d + 1, '0');
    return s[0] + (d ? '.' + s.slice(1) : '') + 'e' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(2, '0');
  }
  function masCorto(x, prec) {
    if (!isFinite(x)) return conDecimales(x, 0);
    var P = prec === null ? 6 : prec || 1, e = Number(conPotencia(x, P - 1).split('e')[1]);
    var s = P > e && e >= -4 ? conDecimales(x, P - 1 - e) : conPotencia(x, P - 1);
    return s.replace(/^(\d+\.\d*?)0*(e.*)?$/, function (_, a, b) { return a.replace(/\.$/, '') + (b || ''); });
  }

  function entraEn(x, t, l) { // el resultado de una cuenta entre enteros
    if (t.gordo) {
      if (t.sin) return BigInt.asUintN(64, x);
      if (x > LONG_MAX || x < LONG_MIN) fallar(l, 'El resultado, ' + x + ', no cabe ni en un `long`.');
      return x;
    }
    if (t.sin) return x >>> 0;
    if (x > INT_MAX || x < INT_MIN) fallar(l, 'El resultado, ' + x + ', no cabe en un `int`: llega de -2147483648 a 2147483647.');
    return x + 0;
  }
  function cambiar(x, de, a, l) {
    if (de.n === a.n) return x;
    if (a.n === 'bool') return x !== 0 && x !== BigInt(0) ? 1 : 0;
    if (!a.entero) { x = Number(x); return a.n === 'float' ? Math.fround(x) : x; }
    if (!de.entero) {
      x = Math.trunc(x) + 0;
      var arriba = a.gordo ? Math.pow(2, a.sin ? 64 : 63) : Math.pow(2, a.tam * 8 - (a.sin ? 0 : 1)), abajo = a.sin ? 0 : -arriba;
      if (!(x < arriba && x >= abajo)) fallar(l, (isFinite(x) ? 'El número ' + x : 'Ese resultado') + ' no cabe en un `' + a.n + '`' + (a.gordo ? '.' : ', que va de ' + abajo + ' a ' + (arriba - 1) + '.'));
      return a.gordo ? BigInt(x) : x;
    }
    if (a.gordo) return a.sin ? BigInt.asUintN(64, BigInt(x)) : BigInt.asIntN(64, BigInt(x));
    if (typeof x === 'bigint') x = Number(BigInt.asIntN(32, x));
    if (a.tam === 4) return a.sin ? x >>> 0 : x | 0;
    if (a.tam === 2) return a.sin ? x & 65535 : x << 16 >> 16;
    return a.sin ? x & 255 : x << 24 >> 24;
  }
  function cuenta(op, a, b, en, l) {
    switch (op) {
      case '==': return a === b ? 1 : 0;
      case '!=': return a !== b ? 1 : 0;
      case '<': return a < b ? 1 : 0;
      case '>': return a > b ? 1 : 0;
      case '<=': return a <= b ? 1 : 0;
      case '>=': return a >= b ? 1 : 0;
    }
    if (!en.entero) {
      var x = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
      return en.n === 'float' ? Math.fround(x) : x;
    }
    if (op === '<<' || op === '>>') {
      var bits = en.tam * 8, n = Number(b);
      if (n < 0 || n >= bits) fallar(l, 'Un `' + en.n + '` tiene ' + bits + ' bits: se pueden mover de 0 a ' + (bits - 1) + ' sitios, y aquí son ' + n + '.');
      if (op === '>>') return en.gordo ? a >> b : en.sin ? a >>> n : a >> n;
      if (!en.sin && a < 0) fallar(l, 'Mover a la izquierda los bits de un número negativo no tiene un resultado seguro en C.');
      return en.gordo ? entraEn(a << b, en, l) : en.sin ? a << n >>> 0 : entraEn(a * Math.pow(2, n), en, l);
    }
    if (op === '&') return en.gordo ? a & b : en.sin ? (a & b) >>> 0 : a & b;
    if (op === '|') return en.gordo ? a | b : en.sin ? (a | b) >>> 0 : a | b;
    if (op === '^') return en.gordo ? a ^ b : en.sin ? (a ^ b) >>> 0 : a ^ b;
    if ((op === '/' || op === '%') && Number(b) === 0) fallar(l, 'El programa divide entre cero, y eso lo detiene.');
    if (en.gordo) return entraEn(op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : a % b, en, l);
    if (op === '*' && en.sin) return Math.imul(a, b) >>> 0;
    return entraEn(op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc(a / b) : a % b, en, l);
  }
  function negar(x, t, l) { return t.entero ? entraEn(t.gordo ? -x : 0 - x, t, l) : -x; }
  // Una cuenta hecha solo con números escritos: se sabe antes de ejecutar.
  function evaluarFijo(e) {
    switch (e.k) {
      case 'valor': case 'tam': return e.v;
      case 'cambio': return cambiar(evaluarFijo(e.e), e.e.tipo, e.a, e.l);
      case 'signo': return e.menos ? negar(evaluarFijo(e.e), e.tipo, e.l) : evaluarFijo(e.e);
      case 'no': return Number(evaluarFijo(e.e)) === 0 ? 1 : 0;
      case 'alreves': return cambiar(~evaluarFijo(e.e), e.tipo.gordo ? T.long : T.int, e.tipo, e.l);
      case 'logica': return e.op === '&&' ? (Number(evaluarFijo(e.a)) !== 0 && Number(evaluarFijo(e.b)) !== 0 ? 1 : 0) : Number(evaluarFijo(e.a)) !== 0 || Number(evaluarFijo(e.b)) !== 0 ? 1 : 0;
      case 'elegir': return evaluarFijo(Number(evaluarFijo(e.c)) !== 0 ? e.a : e.b);
    }
    return cuenta(e.op, evaluarFijo(e.a), evaluarFijo(e.b), e.en, e.l);
  }

  // ---------- Ejecutar ----------

  var CERO = { cero: true }; // una casilla puesta a cero sin saber todavía de qué tipo es
  var ROMPER = 1, SEGUIR = 2, VOLVER = 3;

  // correr(código, valores para las variables de main, { fn, args } para llamar a una sola función)
  function correr(codigo, entradas, llama) {
    var r = { texto: '', datos: Object.create(null), error: null, preparado: false, funciones: [], sinLiberar: [] };
    var salida = [], pila = [], principales = [], pedidos = [], marco = [], hondo = 0, pasos = 0, ocupado = 0, siguiente = 64, devuelto, enCiclo = 0, azar = null;

    // ---------- Memoria: cada variable, lista o trozo pedido con malloc es un objeto con sus casillas ----------

    function objeto(n, tam, tipo, clase, l) {
      ocupado += tam;
      if (ocupado > MAX_MEMORIA) fallar(l, 'El programa pide demasiada memoria para este editor.');
      var o = { n: n, tam: tam, tipo: tipo, clase: clase, v: [], t: [], vivo: true, ceros: false, l: l, dir: siguiente };
      siguiente += Math.ceil((tam + 16) / 16) * 16;
      return o;
    }
    function morir(o) { if (o.vivo) { o.vivo = false; ocupado -= o.tam; } }
    function sitio(o, d, tam, tipo, l, escribe) {
      if (!o.vivo) {
        fallar(l, o.clase === 'malloc' ? 'Aquí se usa memoria que ya se devolvió con `free`. Después de `free` esa dirección no sirve.'
          : 'La variable `' + o.n + '` ya no existe: vivía dentro de una función o de unas llaves que ya terminaron. Su dirección no sirve fuera.');
      }
      if (d >= 0 && d + tam <= o.tam) return;
      if (d < 0) fallar(l, 'Las casillas empiezan en la 0, y aquí se usa la ' + Math.floor(d / tam) + (o.n ? ' de `' + o.n + '`' : '') + '.');
      // Lo que se cuenta son las casillas del objeto, aunque se toque solo una parte de una de ellas.
      var casilla = o.para || (o.tipo && o.tipo.k === 'arr' && o.tipo.a.k === 'struct' ? o.tipo.a : o.tipo && o.tipo.k === 'struct' ? o.tipo : null);
      if (casilla && casilla.tam > tam) tam = casilla.tam;
      var caben = Math.floor(o.tam / tam), pide = Math.floor(d / tam), letra = esLetra(tipo);
      if (letra && o.tipo && o.clase !== 'malloc' && escribe) fallar(l, 'El texto no cabe en `' + o.n + '`: tiene ' + caben + ' sitios, contando el del final.');
      if (letra && !escribe && d === o.tam) fallar(l, 'Al texto' + (o.n ? ' `' + o.n + '`' : '') + ' le falta su final, `\'\\0\'`: el programa sigue leyendo y se sale.');
      if (caben <= 1 && o.clase !== 'malloc') fallar(l, 'Esa dirección se salió de `' + o.n + '`, que es una sola ' + (o.tipo && o.tipo.k === 'struct' ? 'ficha' : 'variable') + '.');
      fallar(l, (o.clase === 'malloc' ? 'En la memoria pedida en la línea ' + o.l + ' ' + (caben > 1 ? 'caben ' + caben + ' casillas' : caben ? 'cabe 1 casilla' : 'no cabe ni una casilla') : (o.n ? '`' + o.n + '`' : 'Ese texto') + ' tiene ' + caben + ' casillas') +
        (caben > 1 ? ', de la 0 a la ' + (caben - 1) : caben ? ', la 0' : '') + ', y aquí se usa la ' + pide + '.' + (casilla && casilla.tam > 1 && (o.corta || (o.para && o.tam % casilla.tam)) ? ' `malloc` cuenta en bytes: multiplica por `sizeof(' + enC(casilla) + ')`.' : ''));
    }
    function sinValor(o, d, tipo, l) {
      if (o.clase === 'malloc') fallar(l, 'Esa memoria todavía no tiene ningún valor: `malloc` la entrega sin limpiar. Guarda algo antes de leerla.');
      if (o.tipo && o.tipo.k === 'arr') fallar(l, 'La casilla ' + Math.floor(d / o.tipo.a.tam) + ' de `' + o.n + '` todavía no tiene ningún valor.');
      if (o.tipo && o.tipo.k === 'struct') {
        var c = o.tipo.campos.filter(function (x) { return d >= x.d && d < x.d + x.tipo.tam; })[0];
        fallar(l, 'El dato `' + o.n + '.' + c.n + '` todavía no tiene ningún valor.');
      }
      if (o.tipo && o.tipo.k === 'ptr') fallar(l, 'El puntero `' + o.n + '` todavía no apunta a ningún sitio. Antes de usarlo, dale una dirección: `' + o.n + ' = &…;`.');
      fallar(l, 'La variable `' + o.n + '` todavía no tiene ningún valor. En C hay que dárselo antes de usarla: `' + o.n + ' = …;`.');
    }
    function cero(t) { return t.k === 'ptr' ? null : t.gordo ? BigInt(0) : 0; }
    function clave(t) { return t.k === 'ptr' ? 'ptr' : t.n; }
    function leer(o, d, tipo, l) {
      sitio(o, d, tipo.tam, tipo, l, false);
      if (tipo.k === 'struct') return copia(o, d, tipo.tam);
      var x = o.v[d], de = o.t[d];
      if (x === undefined) { if (o.ceros) return cero(tipo); sinValor(o, d, tipo, l); }
      if (x === CERO) return cero(tipo);
      if (de === clave(tipo)) return x;
      if (tipo.k === 'num' && de !== 'ptr' && tipo.entero && T[de].entero && tipo.tam === T[de].tam) return cambiar(x, T[de], tipo, l);
      fallar(l, 'Ahí se guardó un dato de tipo `' + (de === 'ptr' ? 'dirección' : de) + '` y se está leyendo como `' + enC(tipo) + '`.');
    }
    function copia(o, d, tam) {
      var c = { v: new Array(tam), t: new Array(tam) };
      for (var i = 0; i < tam; i++) { c.v[i] = o.v[d + i] === undefined && o.ceros ? CERO : o.v[d + i]; c.t[i] = o.t[d + i]; }
      return c;
    }
    function escribir(o, d, tipo, x, l) {
      if (o.clase === 'texto') fallar(l, 'Un texto escrito entre comillas no se puede cambiar. Guárdalo en una lista de letras: `char nombre[] = "Ana";`.');
      sitio(o, d, tipo.tam, tipo, l, true);
      if (tipo.k === 'struct') { for (var i = 0; i < tipo.tam; i++) { o.v[d + i] = x.v[i]; o.t[d + i] = x.t[i]; } return; }
      o.v[d] = x;
      o.t[d] = clave(tipo);
    }
    function deLetras(bytes) {
      var o = { n: '', tam: bytes.length + 1, tipo: null, clase: 'texto', v: bytes.concat(0).map(function (b) { return b << 24 >> 24; }), t: [], vivo: true, ceros: false, l: 0, dir: siguiente };
      for (var i = 0; i < o.tam; i++) o.t.push('char');
      siguiente += Math.ceil((o.tam + 16) / 16) * 16;
      return o;
    }
    // Las letras de un texto, hasta su final o hasta un máximo.
    function letras(q, l, maximo) {
      if (!q) fallar(l, 'Se esperaba un texto, y la dirección está vacía (`NULL`).');
      var out = [], i = 0, x;
      while ((maximo === undefined || i < maximo) && (x = leer(q.o, q.d + i, T.char, l)) !== 0) { out.push(x & 255); i++; if (!(i & 1023)) paso(l, 100); }
      return out;
    }
    function ponerLetras(q, bytes, l, sinFinal) {
      if (!q) fallar(l, 'No hay dónde escribir el texto: la dirección está vacía (`NULL`).');
      for (var i = 0; i < bytes.length; i++) escribir(q.o, q.d + i, T.char, bytes[i] << 24 >> 24, l);
      if (!sinFinal) escribir(q.o, q.d + bytes.length, T.char, 0, l);
    }
    function crear(v, l) {
      var tipo = v.tipo;
      if (tipo.alEjecutar) {
        var n = Number(valor(tipo.alEjecutar));
        if (n < 1) fallar(l, 'Una lista necesita al menos una casilla, y aquí pide ' + n + '.');
        if (n > MAX_MEMORIA) fallar(l, 'El programa pide demasiada memoria para este editor.');
        tipo = lista(tipo.a, n);
      }
      return objeto(v.n, tipo.tam, tipo, 'variable', l);
    }
    function suyo(v) {
      if (v.global || v.estatica) return v.o;
      return marco[v.i] || (marco[v.i] = guardarEnPila(crear(v, v.l)));
    }
    function guardarEnPila(o) { pila.push(o); return o; }
    function dar(o, ini, l) {
      if (ini.relleno) o.ceros = true;
      ini.forEach(function (x) {
        if (x.letras) { o.ceros = true; ponerLetras({ o: o, d: x.d }, x.letras, l); } else escribir(o, x.d, x.tipo, valor(x.e), l);
      });
    }

    // ---------- Expresiones ----------

    function cierto(e) { var x = valor(e); return x !== 0 && x !== null && x !== BigInt(0); }
    function vacia(l, que) { fallar(l, 'La dirección está vacía (`NULL`): no apunta a ningún sitio, y no se puede ' + que + '. Pregunta antes si es distinta de `NULL`.'); }
    // El sitio de memoria de una variable, una casilla o un dato de un struct.
    function lugar(e, soloMirar) {
      var q, i, o;
      switch (e.k) {
        case 'var': return { o: suyo(e.v), d: 0 };
        case 'texto': return { o: e.o || (e.o = deLetras(e.v)), d: 0 };
        case 'mirar': q = valor(e.e); if (!q) vacia(e.l, 'usar lo que hay allí'); return q;
        case 'campo':
          if (e.flecha) { q = valor(e.a); if (!q) vacia(e.l, 'pedir `' + e.c.n + '`'); } else q = lugar(e.a);
          return { o: q.o, d: q.d + e.c.d };
        case 'en':
          if (e.a.tipo.k === 'arr') {
            q = lugar(e.a);
            i = Number(valor(e.i));
            var n = e.a.k === 'var' || e.a.k === 'texto' ? Math.floor(q.o.tam / e.tipo.tam) : e.a.tipo.n;
            if (i < 0 || i > n || (i === n && !soloMirar)) {
              var nombre = e.a.k === 'var' ? '`' + q.o.n + '`' : e.a.k === 'campo' ? '`' + e.a.c.n + '`' : e.a.k === 'en' ? 'Cada fila' : 'Ese texto';
              fallar(e.l, nombre + ' tiene ' + n + (n === 1 ? ' casilla, la 0' : ' casillas, de la 0 a la ' + (n - 1)) + ', y aquí se usa la ' + i + '.');
            }
          } else {
            q = valor(e.a);
            i = Number(valor(e.i));
            if (!q) vacia(e.l, 'llegar a sus casillas');
            var filas = Math.floor(q.o.tam / e.tipo.tam), fila = q.d / e.tipo.tam + i;
            if (e.tipo.k === 'arr' && q.o.vivo && (fila < 0 || fila >= filas)) fallar(e.l, '`' + q.o.n + '` tiene ' + filas + (filas === 1 ? ' fila, la 0' : ' filas, de la 0 a la ' + (filas - 1)) + ', y aquí se usa la ' + fila + '.');
          }
          return { o: q.o, d: q.d + i * e.tipo.tam };
      }
      // Un struct que devuelve una función: vive en un sitio de paso.
      o = objeto('ese dato', e.tipo.tam, e.tipo, 'variable', e.l);
      escribir(o, 0, e.tipo, valor(e), e.l);
      ocupado -= o.tam;
      return { o: o, d: 0 };
    }
    function valor(e) {
      var a, b, q, x;
      switch (e.k) {
        case 'valor': case 'previo': return e.v;
        case 'nulo': return null;
        case 'var':
          q = suyo(e.v);
          return leer(q, 0, e.tipo, e.l);
        case 'en': case 'campo': case 'mirar': q = lugar(e); return leer(q.o, q.d, e.tipo, e.l);
        case 'primera': return lugar(e.e);
        case 'donde': return lugar(e.e, true);
        case 'cambio':
          x = e.a.k === 'void' && e.e.k === 'llamar' ? llamar(e.e, true) : valor(e.e);
          return e.a.k === 'num' && e.e.tipo.k === 'num' ? cambiar(x, e.e.tipo, e.a, e.l) : x;
        case 'guardar':
          // Primero el valor y después el sitio, como hace gcc.
          x = valor(e.e);
          q = lugar(e.a);
          escribir(q.o, q.d, e.tipo, x, e.l);
          return x;
        case 'operar':
          q = lugar(e.a);
          e.antes.v = leer(q.o, q.d, e.tipo, e.l);
          x = valor(e.e);
          escribir(q.o, q.d, e.tipo, x, e.l);
          return x;
        case 'uno':
          q = lugar(e.a);
          a = leer(q.o, q.d, e.tipo, e.l);
          if (e.tipo.k === 'ptr') { if (!a) vacia(e.l, 'mover'); x = { o: a.o, d: a.d + e.mas * e.tipo.a.tam }; } else if (!e.tipo.entero) x = cambiar(a + e.mas, T.double, e.tipo, e.l);
          else if (e.tipo.tam < 4) x = cambiar(a + e.mas, T.int, e.tipo, e.l);
          else x = entraEn(e.tipo.gordo ? a + BigInt(e.mas) : a + e.mas, e.tipo, e.l);
          escribir(q.o, q.d, e.tipo, x, e.l);
          return e.antes ? x : a;
        case 'signo': a = valor(e.e); return e.menos ? negar(a, e.tipo, e.l) : a;
        case 'no': return cierto(e.e) ? 0 : 1;
        case 'alreves': return cambiar(~valor(e.e), e.tipo.gordo ? T.long : T.int, e.tipo, e.l);
        case 'logica': return (e.op === '&&' ? cierto(e.a) && cierto(e.b) : cierto(e.a) || cierto(e.b)) ? 1 : 0;
        case 'elegir': return valor(cierto(e.c) ? e.a : e.b);
        case 'coma': if (e.a.k === 'llamar') llamar(e.a, true); else valor(e.a); return valor(e.b);
        case 'tam': return e.e ? BigInt(lugar(e.e).o.tam) : e.v;
        case 'mover':
          a = valor(e.a);
          x = Number(valor(e.i));
          if (!a) vacia(e.l, 'mover');
          return { o: a.o, d: a.d + (e.menos ? -x : x) * e.tipo.a.tam };
        case 'mismo': case 'distancia':
          a = valor(e.a);
          b = valor(e.b);
          if (e.op === '==' || e.op === '!=') return (a === b || (!!a && !!b && a.o === b.o && a.d === b.d)) === (e.op === '==') ? 1 : 0;
          if (!a || !b || a.o !== b.o) fallar(e.l, 'Solo tiene sentido ' + (e.op ? 'comparar' : 'restar') + ' así dos direcciones de la misma lista.');
          return e.op ? cuenta(e.op, a.d, b.d, T.int, e.l) : BigInt((a.d - b.d) / e.tam);
        case 'llamar': return llamar(e, false);
      }
      a = valor(e.a);
      b = valor(e.b);
      return cuenta(e.op, a, b, e.en, e.l);
    }
    function llamar(e, sinUsar) {
      var args = [];
      // C no fija el orden en que se calculan los datos: gcc empieza por el último.
      for (var i = e.args.length - 1; i >= 0; i--) args[i] = valor(e.args[i]);
      if (e.f.de) {
        var sale = DE_BIBLIOTECA[e.f.n](args, e.l);
        if (e.para && sale) { sale.o.para = e.para; sale.o.corta = e.sinTam && e.f.n !== 'calloc'; }
        return sale;
      }
      return entrar(e.f, args, e.l, sinUsar);
    }
    function entrar(f, args, l, sinUsar) {
      if (++hondo > MAX_LLAMADAS) fallar(l, 'La función `' + f.n + '` se llama a sí misma sin parar. Necesita un caso en el que ya no se llame, y acercarse a él en cada llamada.');
      paso(l, 1);
      var antes = marco, alto = pila.length;
      marco = new Array(f.vars);
      f.params.forEach(function (x, i) {
        var o = guardarEnPila(objeto(x.n, x.tipo.tam, x.tipo, 'variable', x.l));
        escribir(o, 0, x.tipo, args[i], l);
        marco[x.v.i] = o;
      });
      devuelto = undefined;
      var como = hacer(f.c), da = devuelto;
      devuelto = undefined;
      soltar(alto);
      marco = antes;
      hondo--;
      if (f.da.k !== 'void' && f.n !== 'main' && (como !== VOLVER) && !sinUsar) fallar(f.fin, 'La función `' + f.n + '` terminó sin `return`, y aquí hace falta el valor que devuelve.');
      return da;
    }
    function soltar(alto) { while (pila.length > alto) morir(pila.pop()); }
    function paso(l, n) {
      pasos += n;
      if (pasos > MAX_PASOS) fallar(enCiclo || l, enCiclo ? 'Este ciclo da demasiadas vueltas y el programa no termina. Revisa que su condición llegue a ser falsa.' : 'El programa hace demasiadas cosas y no termina.');
    }

    // ---------- Lo que traen las bibliotecas ----------

    function minuscula(x) { return x >= 65 && x <= 90 ? x + 32 : x; }
    function clase(f) { return function (a) { return f(a[0]) ? 1 : 0; }; }
    function comparar(a, b, n, l) {
      if (!a || !b) vacia(l, 'comparar');
      for (var i = 0; i < n; i++) {
        var x = leer(a.o, a.d + i, T.char, l) & 255, y = leer(b.o, b.d + i, T.char, l) & 255;
        if (x !== y) return x < y ? -1 : 1;
        if (!x) return 0;
        if (!(i & 1023)) paso(l, 100);
      }
      return 0;
    }
    function buscarLetra(q, c, l, ultima) {
      c = c << 24 >> 24;
      var donde = null;
      if (!q) vacia(l, 'leer');
      for (var i = 0; ; i++) {
        var x = leer(q.o, q.d + i, T.char, l);
        if (x === c) { donde = { o: q.o, d: q.d + i }; if (!ultima) return donde; }
        if (x === 0) return donde;
      }
    }
    function pedir(n, l) {
      if (n > BigInt(MAX_MEMORIA)) fallar(l, 'Aquí se piden ' + n + ' bytes, demasiado para este editor.' + (n > LONG_MAX ? ' Ese número sale de pedir un tamaño negativo.' : ''));
      var o = objeto('', Number(n), null, 'malloc', l);
      pedidos.push(o);
      return { o: o, d: 0 };
    }
    function liberar(q, l) {
      if (!q) return;
      if (q.o.clase !== 'malloc') fallar(l, '`free` solo devuelve memoria pedida con `malloc`, y esa dirección es de `' + (q.o.n || 'un texto') + '`.');
      if (!q.o.vivo) fallar(l, 'Esa memoria ya se había devuelto. Cada `malloc` lleva un solo `free`.');
      if (q.d) fallar(l, '`free` necesita la misma dirección que dio `malloc`, y esta se movió.');
      morir(q.o);
    }
    function copiar(a, b, n, l) {
      n = Number(n);
      if (!a || !b) vacia(l, 'copiar');
      if (!n) return a;
      sitio(b.o, b.d, n, T['unsigned char'], l, false);
      sitio(a.o, a.d, n, T['unsigned char'], l, false);
      if (a.o.clase === 'texto') escribir(a.o, a.d, T.char, 0, l);
      var c = copia(b.o, b.d, n);
      for (var i = 0; i < n; i++) { a.o.v[a.d + i] = c.v[i]; a.o.t[a.d + i] = c.t[i]; }
      return a;
    }
    // Los números al azar de glibc: con la misma semilla salen los mismos que en un Linux de verdad.
    function sembrar(s) {
      var x = [s || 1], i;
      for (i = 1; i < 31; i++) { x[i] = Number(BigInt(16807) * BigInt(x[i - 1] | 0) % BigInt(INT_MAX)); if (x[i] < 0) x[i] += INT_MAX; }
      for (i = 31; i < 34; i++) x[i] = x[i - 31];
      azar = x.map(function (y) { return y >>> 0; });
      for (i = 34; i < 344; i++) otro();
    }
    function otro() { var n = azar.length, y = (azar[n - 31] + azar[n - 3]) >>> 0; azar.push(y); if (azar.length > 2000) azar.splice(0, azar.length - 40); return y >>> 1; }
    function real(f) { return function (a) { return f(a[0], a[1]); }; }
    var DE_BIBLIOTECA = {
      sqrt: real(Math.sqrt), pow: real(Math.pow), fabs: real(Math.abs), floor: real(Math.floor), ceil: real(Math.ceil), trunc: real(Math.trunc),
      round: real(function (x) { var y = Math.trunc(x); return Math.abs(x - y) >= 0.5 ? y + Math.sign(x) : y; }),
      fmod: real(function (x, y) { return x % y; }), fmax: real(function (x, y) { return isNaN(x) ? y : isNaN(y) ? x : Math.max(x, y); }), fmin: real(function (x, y) { return isNaN(x) ? y : isNaN(y) ? x : Math.min(x, y); }),
      sin: real(Math.sin), cos: real(Math.cos), tan: real(Math.tan), exp: real(Math.exp), log: real(Math.log), log10: real(Math.log10),
      malloc: function (a, l) { return pedir(a[0], l); },
      calloc: function (a, l) { var q = pedir(a[0] * a[1], l); q.o.ceros = true; return q; },
      realloc: function (a, l) {
        var q = pedir(a[1], l), de = a[0];
        if (de) {
          if (de.o.clase !== 'malloc' || !de.o.vivo || de.d) liberar(de, l);
          copiar(q, de, Math.min(q.o.tam, de.o.tam), l);
          morir(de.o);
        }
        return q;
      },
      free: function (a, l) { liberar(a[0], l); },
      abs: function (a, l) { return a[0] < 0 ? negar(a[0], T.int, l) : a[0]; },
      labs: function (a, l) { return a[0] < 0 ? negar(a[0], T.long, l) : a[0]; },
      rand: function () { if (!azar) sembrar(1); return otro(); },
      srand: function (a) { sembrar(a[0]); },
      atoi: function (a, l) { var m = /^\s*([-+]?\d+)/.exec(aTexto(letras(a[0], l))); return m ? cambiar(BigInt(m[1].replace('+', '')), T.long, T.int, l) : 0; },
      atof: function (a, l) { var m = /^\s*([-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?)/.exec(aTexto(letras(a[0], l))); return m ? Number(m[1]) : 0; },
      exit: function () { throw new Fin(); },
      strlen: function (a, l) { return BigInt(letras(a[0], l).length); },
      strcmp: function (a, l) { return comparar(a[0], a[1], Infinity, l); },
      strncmp: function (a, l) { return comparar(a[0], a[1], Number(a[2]), l); },
      strcpy: function (a, l) { ponerLetras(a[0], letras(a[1], l), l); return a[0]; },
      strncpy: function (a, l) {
        var n = Number(a[2]), b = letras(a[1], l, n);
        ponerLetras(a[0], b, l, true);
        for (var i = b.length; i < n; i++) escribir(a[0].o, a[0].d + i, T.char, 0, l);
        return a[0];
      },
      strcat: function (a, l) { ponerLetras({ o: (a[0] || vacia(l, 'escribir')).o, d: a[0].d + letras(a[0], l).length }, letras(a[1], l), l); return a[0]; },
      strncat: function (a, l) { ponerLetras({ o: (a[0] || vacia(l, 'escribir')).o, d: a[0].d + letras(a[0], l).length }, letras(a[1], l, Number(a[2])), l); return a[0]; },
      strchr: function (a, l) { return buscarLetra(a[0], a[1], l, false); },
      strrchr: function (a, l) { return buscarLetra(a[0], a[1], l, true); },
      strstr: function (a, l) {
        var x = String.fromCharCode.apply(null, letras(a[0], l)), y = String.fromCharCode.apply(null, letras(a[1], l)), i = x.indexOf(y);
        return i < 0 ? null : { o: a[0].o, d: a[0].d + i };
      },
      memset: function (a, l) {
        var q = a[0], n = Number(a[2]), b = a[1] << 24 >> 24;
        if (!q) vacia(l, 'escribir');
        if (!n) return q;
        sitio(q.o, q.d, n, T['unsigned char'], l, false);
        if (q.o.clase === 'texto') escribir(q.o, q.d, T.char, 0, l);
        for (var i = 0; i < n; i++) { q.o.v[q.d + i] = b ? b : CERO; q.o.t[q.d + i] = 'char'; }
        return q;
      },
      memcpy: function (a, l) { return copiar(a[0], a[1], a[2], l); },
      memmove: function (a, l) { return copiar(a[0], a[1], a[2], l); },
      toupper: function (a) { return a[0] >= 97 && a[0] <= 122 ? a[0] - 32 : a[0]; },
      tolower: function (a) { return minuscula(a[0]); },
      isalpha: clase(function (x) { x = minuscula(x); return x >= 97 && x <= 122; }),
      isdigit: clase(function (x) { return x >= 48 && x <= 57; }),
      isalnum: clase(function (x) { x = minuscula(x); return (x >= 97 && x <= 122) || (x >= 48 && x <= 57); }),
      isspace: clase(function (x) { return x === 32 || (x >= 9 && x <= 13); }),
      isupper: clase(function (x) { return x >= 65 && x <= 90; }),
      islower: clase(function (x) { return x >= 97 && x <= 122; }),
      ispunct: clase(function (x) { return x > 32 && x < 127 && !/\w/.test(String.fromCharCode(x)) || x === 95; })
    };

    // ---------- Mostrar ----------

    function mostrar(bytes, l) {
      if (salida.length + bytes.length > MAX_SALIDA) fallar(enCiclo || l, 'El programa muestra demasiado texto.' + (enCiclo ? ' Revisa que el ciclo termine.' : ''));
      for (var i = 0; i < bytes.length; i++) salida.push(bytes[i]);
    }
    function ascii(s) { return Array.from(s, function (c) { return c.charCodeAt(0); }); }
    function conDatos(q) { // los datos de una marca, del último al primero
      if (q.s !== undefined) return null;
      var v = valor(q.e), prec = q.conPrec ? valor(q.conPrec) : q.prec;
      return { v: v, prec: prec, ancho: q.conAncho ? valor(q.conAncho) : q.ancho };
    }
    function conFormato(q, dado, l) {
      var ops = q.ops, ancho = dado.ancho, prec = dado.prec, v = dado.v, signo = '', c;
      if (ancho < 0) { ops += '-'; ancho = -ancho; }
      if (prec < 0) prec = null;
      if (ancho > MAX_ANCHO || prec > 60) fallar(l, 'El tamaño dado con `*` es demasiado grande.');
      if (q.f === 's') c = letras(v, l, prec === null ? undefined : prec);
      else if (q.f === 'c') c = [v & 255];
      else if (q.f === 'p') c = ascii(v ? '0x' + (0x7ffc00000000 + v.o.dir + v.d).toString(16) : '(nil)');
      else {
        var menos = v < 0 || Object.is(v, -0);
        if (/[dux]/i.test(q.f) || q.f === 'o') {
          if (q.f !== 'd') { if (v < 0) v = typeof v === 'bigint' ? BigInt.asUintN(64, v) : v >>> 0; menos = false; }
          c = prec === 0 && Number(v) === 0 ? '' : (v < 0 ? -v : v).toString(q.f === 'x' || q.f === 'X' ? 16 : q.f === 'o' ? 8 : 10).padStart(prec || 0, '0');
          if (q.f === 'd') menos = v < 0;
        } else {
          c = /f/i.test(q.f) ? conDecimales(v, prec === null ? 6 : prec) : /e/i.test(q.f) ? conPotencia(v, prec === null ? 6 : prec) : masCorto(v, prec);
          if (c === 'nan') menos = true; // 0.0/0.0 en un procesador x86
        }
        if (/[XEGF]/.test(q.f)) c = c.toUpperCase();
        signo = menos ? '-' : /[uxXo]/.test(q.f) ? '' : ops.indexOf('+') >= 0 ? '+' : ops.indexOf(' ') >= 0 ? ' ' : '';
        if (ops.indexOf('0') >= 0 && ops.indexOf('-') < 0 && !(/[duxXo]/.test(q.f) && prec !== null) && !/^(nan|inf)$/i.test(c)) c = c.padStart(ancho - signo.length, '0');
        c = ascii(signo + c);
      }
      var falta = ascii(' '.repeat(Math.max(0, ancho - c.length)));
      return ops.indexOf('-') >= 0 ? c.concat(falta) : falta.concat(c);
    }

    // ---------- Instrucciones ----------

    // Devuelve ROMPER, SEGUIR o VOLVER si algo cortó la lista, o 0 si llegó al final.
    function hacer(lista, desde) {
      var alto = pila.length, como = 0;
      for (var i = desde || 0; i < lista.length && !como; i++) como = una(lista[i]);
      soltar(alto);
      return como;
    }
    function repetir(s, primero) {
      var antes = enCiclo, como = 0;
      enCiclo = s.l;
      while (primero || !s.c || cierto(s.c)) {
        primero = false;
        paso(s.l, 1);
        como = hacer(s.a);
        if (como === ROMPER || como === VOLVER) break;
        como = 0;
        if (s.s) una(s.s);
      }
      enCiclo = antes;
      return como === VOLVER ? VOLVER : 0;
    }
    function una(s) {
      paso(s.l, 1);
      switch (s.k) {
        case 'crear': nace(s); return 0;
        case 'hacer': if (s.e.k === 'llamar') llamar(s.e, true); else valor(s.e); return 0;
        case 'printf':
          var dados = [], i;
          for (i = s.partes.length - 1; i >= 0; i--) dados[i] = conDatos(s.partes[i]);
          for (i = 0; i < s.partes.length; i++) mostrar(dados[i] ? conFormato(s.partes[i], dados[i], s.l) : ascii(s.partes[i].s), s.l);
          return 0;
        case 'puts': mostrar(letras(valor(s.e), s.l).concat(10), s.l); return 0;
        case 'putchar': mostrar([valor(s.e) & 255], s.l); return 0;
        case 'bloque': return hacer(s.c);
        case 'si': return hacer(cierto(s.c) ? s.a : s.b);
        case 'mientras': return repetir(s, false);
        case 'hacer_mientras': return repetir(s, true);
        case 'para':
          var alto = pila.length, como = 0;
          s.ini.forEach(una);
          como = repetir(s, false);
          soltar(alto);
          return como;
        case 'segun':
          var v = valor(s.e), m = s.casos.filter(function (x) { return x.v === v; })[0];
          m = m ? m.m : s.sino;
          if (!m) return 0;
          var c = hacer(s.c, s.c.indexOf(m));
          return c === ROMPER ? 0 : c;
        case 'marca': return 0;
        case 'romper': return ROMPER;
        case 'seguir': return SEGUIR;
        case 'volver': if (s.e) devuelto = valor(s.e); return VOLVER;
      }
    }
    function nace(s) {
      var v = s.v, o;
      if (v.estatica && v.o) return;
      o = crear(v, s.l);
      if (v.global || v.estatica) { v.o = o; o.ceros = true; } else { marco[v.i] = o; guardarEnPila(o); }
      if (s.ini) dar(o, s.ini, s.l);
      if (v.principal && hondo <= 1 && !llama) {
        principales.push({ v: v, o: o, conValor: !!s.ini });
        if (entradas && tiene(entradas, v.n) && s.ini) poner(o, 0, o.tipo, entradas[v.n], s.l);
      }
    }

    // ---------- De C a JavaScript y al revés, para comprobar los retos ----------

    function poner(o, d, tipo, x, l) {
      if (tipo.k === 'arr' && esLetra(tipo.a) && typeof x === 'string') {
        var b = aBytes(x);
        if (d === 0 && o.tipo === tipo && b.length + 1 > o.tam) o.tam = b.length + 1;
        ponerLetras({ o: o, d: d }, b, l);
      } else if (tipo.k === 'arr') {
        if (d === 0 && o.tipo === tipo) o.tam = Math.max(o.tam, x.length * tipo.a.tam);
        x.forEach(function (y, i) { poner(o, d + i * tipo.a.tam, tipo.a, y, l); });
      } else if (tipo.k === 'struct') tipo.campos.forEach(function (c) { if (tiene(x, c.n)) poner(o, d + c.d, c.tipo, x[c.n], l); });
      else escribir(o, d, tipo, deJS(x, tipo, l), l);
    }
    function deJS(x, tipo, l, nombre) {
      if (tipo.k === 'ptr') {
        if (x === null) return null;
        if (typeof x === 'string') x = { texto: x };
        if (!Array.isArray(x) && !tiene(x, 'texto')) x = [x];
        var t = tiene(x, 'texto') ? lista(T.char, x.sitio || aBytes(x.texto).length + 1) : lista(tipo.a, x.length);
        var o = objeto(nombre || 'dato', t.tam, t, 'variable', l);
        poner(o, 0, t, tiene(x, 'texto') ? x.texto : x, l);
        return { o: o, d: 0 };
      }
      if (tipo.k === 'struct') { var s = objeto('dato', tipo.tam, tipo, 'variable', l); s.ceros = true; poner(s, 0, tipo, x, l); return copia(s, 0, tipo.tam); }
      if (typeof x === 'string') x = x.charCodeAt(0);
      return tipo.gordo ? BigInt(x) : tipo.n === 'float' ? Math.fround(x) : x;
    }
    function aTexto(bytes) { return new TextDecoder().decode(new Uint8Array(bytes)); }
    function aJS(o, d, tipo) {
      if (tipo.k === 'arr') {
        var i, out = [], n = tipo.n === null || (d === 0 && o.tipo === tipo) ? Math.floor(o.tam / tipo.a.tam) : tipo.n;
        if (esLetra(tipo.a)) {
          for (i = 0; i < n; i++) { var b = o.v[d + i]; if (b === undefined || b === CERO || b === 0) break; out.push(b & 255); }
          return aTexto(out);
        }
        for (i = 0; i < n; i++) out.push(aJS(o, d + i * tipo.a.tam, tipo.a));
        return out;
      }
      if (tipo.k === 'struct') { var s = {}; tipo.campos.forEach(function (c) { s[c.n] = aJS(o, d + c.d, c.tipo); }); return s; }
      var x = o.v[d];
      if (x === undefined) { if (!o.ceros) return null; x = CERO; }
      return suelto(x === CERO ? cero(tipo) : x, tipo);
    }
    function suelto(x, tipo) {
      if (tipo.k === 'ptr') {
        if (!x) return null;
        if (esLetra(tipo.a) && x.o.vivo) return aJS(x.o, x.d, lista(T.char, x.o.tam - x.d));
        return 'dirección';
      }
      if (tipo.k === 'struct') return aJS({ v: x.v, t: x.t, tam: tipo.tam, tipo: null }, 0, tipo);
      if (tipo.n === 'char') return String.fromCharCode(x & 255);
      return typeof x === 'bigint' ? Number(x) : x;
    }
    function encaja(x, tipo) {
      if (x === null || Array.isArray(x)) return (tipo.k === 'ptr' || tipo.k === 'arr') && (x === null || !x.length || encaja(x[0], tipo.a));
      if (typeof x === 'object') return tiene(x, 'texto') ? esTexto(tipo) : (tipo.k === 'ptr' ? tipo.a : tipo).k === 'struct';
      return typeof x === 'string' ? esTexto(tipo) || (x.length === 1 && esLetra(tipo)) || (tipo.k === 'arr' && esLetra(tipo.a)) : esNum(tipo);
    }
    function queEs(x) {
      return Array.isArray(x) ? (x.length === 1 ? 'la dirección de una variable' : 'una lista') : x === null ? 'una dirección' : typeof x === 'number' ? 'un número' : typeof x === 'string' || tiene(x, 'texto') ? 'un texto' : 'una ficha';
    }
    // Los valores de un enum, por su nombre.
    function conNombres(x, tipo) {
      if (x === null || x === undefined) return x;
      if (Array.isArray(x)) return x.map(function (y) { return conNombres(y, tipo.a || tipo); });
      if (tipo.nombres && tipo.nombres[x]) return { como: tipo.nombres[x] };
      if (tipo.k === 'ptr') tipo = tipo.a;
      if (tipo.k !== 'struct' || typeof x !== 'object') return x;
      var s = {};
      tipo.campos.forEach(function (c) { if (tiene(x, c.n)) s[c.n] = conNombres(x[c.n], c.tipo); });
      return s;
    }
    // Un dato de prueba, escrito como se vería en C.
    function enTexto(x, tipo) {
      if (x === null) return 'NULL';
      if (tipo.k === 'ptr' && esLetra(tipo.a) && !Array.isArray(x)) return '"' + (typeof x === 'string' ? x : x.texto) + '"';
      if (Array.isArray(x)) return '{' + x.slice(0, 12).map(function (y) { return enTexto(y, tipo.a || tipo); }).join(', ') + (x.length > 12 ? ', …' : '') + '}';
      if (tipo.k === 'ptr') return '&' + enTexto(x, tipo.a);
      if (tipo.k === 'struct') return '{' + tipo.campos.map(function (c) { return enTexto(tiene(x, c.n) ? x[c.n] : 0, c.tipo.k === 'arr' && esLetra(c.tipo.a) ? puntero(c.tipo.a) : c.tipo); }).join(', ') + '}';
      return typeof x === 'string' ? "'" + x + "'" : tipo.nombres && tipo.nombres[x] ? tipo.nombres[x] : String(x);
    }
    function tipoCorto(t) { return t.k === 'arr' && esLetra(t.a) ? 'texto' : esTexto(t) ? 'texto' : enC(t); }

    var probada = null, dados = null;
    try {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
      var programa = analizar(codigo);
      r.funciones = Object.keys(programa.funciones);
      r.preparado = true;
      programa.globales.forEach(nace);
      if (llama) {
        var f = probada = programa.funciones[llama.fn] || null;
        if (!f || f.params.length !== (llama.args || []).length) {
          r.falta = !f ? 'Falta la función `' + llama.fn + '`. Escríbela con ese nombre exacto.' : 'La función `' + f.n + '` recibe ' + f.params.length + (f.params.length === 1 ? ' dato' : ' datos') + ' y debería recibir ' + (llama.args || []).length + '.';
        } else if (!llama.args || llama.args.every(function (x, i) { return encaja(x, f.params[i].tipo) || !(r.falta = 'El dato ' + (llama.args.length > 1 ? i + 1 + ' ' : '') + 'que recibe `' + f.n + '` no es del tipo que toca: aquí llega ' + queEs(x) + ', y la función pide ' + nombreTipo(f.params[i].tipo) + '.'); })) {
          r.llamada = f.n + '(' + (llama.args || []).map(function (x, i) { return x && x.sitio ? f.params[i].n : Array.isArray(x) && x.length === 1 && !f.params[i].lista ? '&' + enTexto(x[0], f.params[i].tipo.a) : enTexto(x, f.params[i].tipo); }).join(', ') + ')';
          r.nombrar = function (x, i) { return conNombres(x, i < 0 ? f.da : f.params[i].tipo); };
          r.nombres = f.params.map(function (x) { return x.n; });
          r.tipos = f.params.map(function (x) { return enC(x.tipo); });
          dados = (llama.args || []).map(function (x, i) { return deJS(x, f.params[i].tipo, f.l, f.params[i].n); });
          var da = entrar(f, dados, f.l, false);
          r.devuelve = f.da.k === 'void' ? undefined : suelto(da, f.da);
          r.tipoDevuelve = tipoCorto(f.da);
        }
      } else entrar(programa.funciones.main, [], 1, true);
    } catch (e) {
      if (e instanceof RangeError) e = new Aviso(enCiclo || 1, 'El programa se llama a sí mismo demasiadas veces.');
      if (!(e instanceof Aviso) && !(e instanceof Fin)) throw e;
      if (e instanceof Aviso) r.error = { linea: e.linea, mensaje: e.mensaje };
    }
    r.texto = aTexto(salida);
    r.sinLiberar = pedidos.filter(function (o) { return o.vivo; }).map(function (o) { return o.l; });
    r.quedan = dados && dados.map(function (q, i) {
      var t = probada.params[i].tipo;
      return t.k === 'ptr' && q && q.o.tipo ? aJS(q.o, 0, q.o.tipo) : suelto(q, t);
    });
    principales.forEach(function (x) { r.datos[x.v.n] = { tipo: tipoCorto(x.v.tipo), conValor: x.conValor, valor: aJS(x.o, 0, x.o.tipo) }; });
    return r;
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusC = api;
})(typeof self !== 'undefined' ? self : this);
