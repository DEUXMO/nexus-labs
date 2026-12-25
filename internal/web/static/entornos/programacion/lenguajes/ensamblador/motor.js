// Ensamblador y procesador RISC-V (RV32IM) en memoria, con lo que se enseña en los niveles ASM: registros,
// saltos, datos en memoria, funciones con pila y las llamadas al sistema para mostrar texto y terminar.
// Traduce cada línea a lenguaje máquina y ejecuta esos números, sin red ni eval. Un ciclo sin final se corta.
// Se compara con el ensamblador de GNU y con qemu en tests/entornos/programacion/ensamblador/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_LINEAS = 1000;
  var MAX_PASOS = 200000;   // instrucciones que puede hacer un programa
  var MAX_VISTOS = 500;     // pasos que se guardan para verlos uno a uno
  var MAX_TEXTO = 4000;     // letras que puede mostrar
  // Dónde está cada cosa en la memoria. comparar.cjs pide las mismas direcciones al enlazador de GNU.
  var CODIGO = 0x10000, DATOS = 0x20000, MAX_DATOS = 8192, PILA = 0x30000, MIN_PILA = 0x2e000;
  // Los 32 registros por su orden; los que tienen un trabajo fijo se explican si alguien los usa.
  var NOMBRES = ('zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6').split(' ');
  var RESERVADOS = { gp: true, tp: true };
  // Instrucción: [forma, funct3, funct7]
  var OPS = {
    add: ['R', 0, 0], sub: ['R', 0, 32], sll: ['R', 1, 0], slt: ['R', 2, 0], sltu: ['R', 3, 0], xor: ['R', 4, 0],
    srl: ['R', 5, 0], sra: ['R', 5, 32], or: ['R', 6, 0], and: ['R', 7, 0],
    addi: ['I', 0], slti: ['I', 2], sltiu: ['I', 3], xori: ['I', 4], ori: ['I', 6], andi: ['I', 7],
    slli: ['D', 1, 0], srli: ['D', 5, 0], srai: ['D', 5, 32],
    mul: ['R', 0, 1], mulh: ['R', 1, 1], mulhsu: ['R', 2, 1], mulhu: ['R', 3, 1], div: ['R', 4, 1], divu: ['R', 5, 1],
    rem: ['R', 6, 1], remu: ['R', 7, 1],
    lb: ['L', 0], lh: ['L', 1], lw: ['L', 2], lbu: ['L', 4], lhu: ['L', 5], sb: ['S', 0], sh: ['S', 1], sw: ['S', 2],
    beq: ['B', 0], bne: ['B', 1], blt: ['B', 4], bge: ['B', 5], bltu: ['B', 6], bgeu: ['B', 7],
    bgt: ['B', 4, true], ble: ['B', 5, true], bgtu: ['B', 6, true], bleu: ['B', 7, true],
    beqz: ['Z', 0], bnez: ['Z', 1], bltz: ['Z', 4], bgez: ['Z', 5], bgtz: ['Z', 4, true], blez: ['Z', 5, true],
    li: ['li'], mv: ['mv'], nop: ['nop'], neg: ['neg'], not: ['not'], seqz: ['seqz'], snez: ['snez'], sltz: ['sltz'], sgtz: ['sgtz'],
    la: ['la'], lui: ['lui'], auipc: ['lui'], j: ['j'], jal: ['jal'], jr: ['jr'], jalr: ['jalr'], call: ['call'], ret: ['ret'], ecall: ['ecall']
  };
  // Cuántos datos lleva cada forma y un ejemplo para explicarla.
  var FORMAS = {
    R: [3, 'a0, a1, a2'], I: [3, 'a0, a1, 5'], D: [3, 'a0, a1, 2'], L: [2, 'a0, 0(a1)'], S: [2, 'a0, 0(a1)'], B: [3, 'a0, a1, etiqueta'], Z: [2, 'a0, etiqueta'],
    li: [2, 'a0, 5'], mv: [2, 'a0, a1'], neg: [2, 'a0, a1'], not: [2, 'a0, a1'], seqz: [2, 'a0, a1'], snez: [2, 'a0, a1'], sltz: [2, 'a0, a1'], sgtz: [2, 'a0, a1'],
    nop: [0], ret: [0], ecall: [0], la: [2, 'a0, etiqueta'], lui: [2, 'a0, 5'], j: [1, 'etiqueta'], jal: [1, 'etiqueta'], jr: [1, 'ra'], jalr: [1, 'a0'], call: [1, 'etiqueta']
  };
  // Existen en RISC-V y no se enseñan.
  var FUERA = ['ebreak', 'fence', 'tail', 'lwu', 'ld', 'sd', 'addw', 'addiw', 'subw'];

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function Aviso(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  function fallar(linea, mensaje) { throw new Aviso(linea, mensaje); }
  function hex(w) { return ('0000000' + (w >>> 0).toString(16)).slice(-8); }

  function registro(texto, linea) {
    var i = NOMBRES.indexOf(texto);
    var m = /^x(\d|[12]\d|3[01])$/.exec(texto);
    if (i < 0 && m) i = Number(m[1]);
    if (i < 0) {
      if (/^[+-]?\d/.test(texto)) fallar(linea, 'Aquí va un registro, como `a0`, y escribiste el número `' + texto + '`. Para usar un número existen `li` y `addi`.');
      if (NOMBRES.indexOf(texto.toLowerCase()) >= 0) fallar(linea, 'Los registros se escriben en minúscula: `' + texto.toLowerCase() + '`.');
      if (/^a\d+$/.test(texto)) fallar(linea, 'No existe el registro `' + texto + '`. Los de esa familia van de `a0` a `a7`.');
      if (/^t\d+$/.test(texto)) fallar(linea, 'No existe el registro `' + texto + '`. Los de esa familia van de `t0` a `t6`.');
      fallar(linea, 'No conozco el registro `' + texto + '`. Los que más se usan van de `a0` a `a7` y de `t0` a `t6`.');
    }
    if (tiene(RESERVADOS, NOMBRES[i])) fallar(linea, 'El registro `' + texto + '` tiene un trabajo especial en el procesador. Usa de `a0` a `a7` o de `t0` a `t6`.');
    return i;
  }

  var ESCAPES = { n: 10, t: 9, 0: 0, '\\': 92, '"': 34, "'": 39 };
  function deLetra(c, linea) {
    if (c.length === 2 && !tiene(ESCAPES, c[1])) fallar(linea, 'No conozco la letra especial `' + c + '`. Aquí se usa `\\n` para cambiar de línea.');
    var n = c.length === 2 ? ESCAPES[c[1]] : c.charCodeAt(0);
    if (n > 126) fallar(linea, 'La letra `' + c + '` ocupa más de un byte. Aquí usa letras sin tilde ni eñe.');
    return n;
  }

  function numero(texto, linea) {
    var letra = /^'(\\?.)'$/.exec(texto);
    if (letra) return deLetra(letra[1], linea);
    var m = /^([+-]?)(0x[0-9a-f]+|0b[01]+|\d+)$/i.exec(texto);
    if (!m) {
      if (/^[+-]?0b/i.test(texto)) fallar(linea, '`' + texto + '` no es un número binario: detrás de `0b` solo van ceros y unos.');
      if (/^[+-]?0x/i.test(texto)) fallar(linea, '`' + texto + '` no es un número hexadecimal: detrás de `0x` solo van las cifras 0 a 9 y las letras a hasta f.');
      if (/^[+-]?\d+[.,]\d+$/.test(texto)) fallar(linea, 'Un registro solo guarda números enteros, sin decimales.');
      if (/^[+-]?[0-9a-f]+$/i.test(texto) && (/\d/.test(texto) || texto.length < 3)) fallar(linea, 'Si `' + texto + '` es un número hexadecimal, escribe `0x` delante.');
      fallar(linea, 'Aquí va un número, y escribiste `' + texto + '`.');
    }
    if (/^0\d/.test(m[2])) fallar(linea, 'Quita el cero de delante en `' + texto + '`. En ensamblador, un número que empieza por 0 se lee en otra base (octal).');
    return (m[1] === '-' ? -1 : 1) * Number(m[2]);
  }

  function inmediato(texto, linea) {
    var n = numero(texto, linea);
    if (n < -2048 || n > 2047) fallar(linea, 'El número `' + texto + '` no cabe en esta instrucción: solo tiene 12 bits, de -2048 a 2047. Guárdalo antes en un registro con `li`.');
    return n;
  }

  function tipoI(rd, f3, rs, n) { return ((n & 0xfff) << 20 | rs << 15 | f3 << 12 | rd << 7 | 0x13) >>> 0; }
  function tipoB(f3, a, b, d) {
    return ((d >> 12 & 1) << 31 | (d >> 5 & 63) << 25 | b << 20 | a << 15 | f3 << 12 | (d >> 1 & 15) << 8 | (d >> 11 & 1) << 7 | 0x63) >>> 0;
  }
  function tipoJ(rd, d) {
    return ((d >> 20 & 1) << 31 | (d >> 1 & 1023) << 21 | (d >> 11 & 1) << 20 | (d >> 12 & 255) << 12 | rd << 7 | 0x6f) >>> 0;
  }
  function tipoR(rd, f3, f7, a, b) { return (f7 << 25 | b << 20 | a << 15 | f3 << 12 | rd << 7 | 0x33) >>> 0; }

  function etiqueta(texto, ctx, l) {
    if (tiene(ctx.lugares, texto)) return ctx.lugares[texto];
    if (/^[+-]?\d/.test(texto)) fallar(l, 'Aquí va el nombre de una etiqueta, no un número.');
    if (NOMBRES.indexOf(texto) >= 0) fallar(l, 'Aquí va el nombre de una etiqueta, y `' + texto + '` es un registro.');
    var igual = Object.keys(ctx.lugares).filter(function (n) { return n.toLowerCase() === texto.toLowerCase(); })[0];
    if (igual) fallar(l, 'La etiqueta se llama `' + igual + '`, con esas mismas mayúsculas y minúsculas.');
    if (/:$/.test(texto)) fallar(l, 'Los dos puntos van solo donde se crea la etiqueta. Aquí escribe `' + texto.slice(0, -1) + '`.');
    throw new SinEtiqueta(l, 'No existe la etiqueta `' + texto + '`. Escríbela con dos puntos, `' + texto + ':`, en el sitio al que quieres llegar.');
  }
  function SinEtiqueta(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  SinEtiqueta.prototype = Object.create(Aviso.prototype);

  function deCodigo(texto, ctx, l) {
    var d = etiqueta(texto, ctx, l);
    if (d >= DATOS) fallar(l, '`' + texto + '` es un dato, no un sitio del programa. No se puede saltar ahí.');
    return d - ctx.pc;
  }

  // El sitio de la memoria de lw y sw: 8(a1).
  function sitio(texto, op, ctx, l) {
    var m = /^([^()]*)\(\s*([^()\s]+)\s*\)$/.exec(texto);
    if (!m) {
      if (tiene(ctx.lugares, texto)) fallar(l, '`' + op + '` necesita la dirección en un registro. Antes escribe `la t0, ' + texto + '`, y aquí `0(t0)`.');
      if (NOMBRES.indexOf(texto) >= 0) fallar(l, 'El registro que guarda la dirección va entre paréntesis: `0(' + texto + ')`.');
      fallar(l, 'Aquí va un sitio de la memoria: un número y un registro entre paréntesis, como `0(a1)`.');
    }
    return { n: m[1].trim() ? inmediato(m[1].trim(), l) : 0, rs: registro(m[2], l) };
  }

  // Los números de lenguaje máquina de una instrucción (li con un número grande, la y call necesitan dos).
  // ctx: { pc: dónde va, lugares: { etiqueta: dirección } }
  function traducir(op, args, l, ctx) {
    var f = OPS[op];
    var cuantos = FORMAS[f[0]][0];
    var modelo = FORMAS[f[0]][1];
    if (op === 'jal' && args.length === 2) return [tipoJ(registro(args[0], l), deCodigo(args[1], ctx, l))];
    if (args.length !== cuantos) {
      fallar(l, cuantos ? '`' + op + '` necesita ' + (cuantos === 1 ? 'un dato' : cuantos + ' datos separados por comas') + ', y hay ' + args.length + '. Se escribe así: `' + op + ' ' + modelo + '`.'
        : '`' + op + '` va sola en su línea, sin nada detrás.');
    }
    if (f[0] === 'ret') return [0x00008067];
    if (f[0] === 'ecall') return [0x73];
    if (f[0] === 'j') return [tipoJ(0, deCodigo(args[0], ctx, l))];
    if (f[0] === 'jal') return [tipoJ(1, deCodigo(args[0], ctx, l))];
    if (f[0] === 'jr') return [(registro(args[0], l) << 15 | 0x67) >>> 0];
    if (f[0] === 'jalr') return [(registro(args[0], l) << 15 | 1 << 7 | 0x67) >>> 0];
    if (f[0] === 'call') return lejos(1, deCodigo(args[0], ctx, l), function (bajo) { return ((bajo & 0xfff) << 20 | 1 << 15 | 1 << 7 | 0x67) >>> 0; });
    if (f[0] === 'B') {
      var x = registro(args[0], l), y = registro(args[1], l), d = deCodigo(args[2], ctx, l);
      return [f[2] ? tipoB(f[1], y, x, d) : tipoB(f[1], x, y, d)];
    }
    if (f[0] === 'Z') {
      var z = registro(args[0], l), dz = deCodigo(args[1], ctx, l);
      return [f[2] ? tipoB(f[1], 0, z, dz) : tipoB(f[1], z, 0, dz)];
    }
    if (f[0] === 'L') {
      var c = registro(args[0], l), de = sitio(args[1], op, ctx, l);
      return [((de.n & 0xfff) << 20 | de.rs << 15 | f[1] << 12 | c << 7 | 0x03) >>> 0];
    }
    if (f[0] === 'S') {
      var g = registro(args[0], l), en = sitio(args[1], op, ctx, l);
      return [((en.n >> 5 & 127) << 25 | g << 20 | en.rs << 15 | f[1] << 12 | (en.n & 31) << 7 | 0x23) >>> 0];
    }
    if (f[0] === 'nop') return [tipoI(0, 0, 0, 0)];
    var rd = registro(args[0], l);
    if (f[0] === 'la') {
      return lejos(rd, etiqueta(args[1], ctx, l) - ctx.pc, function (bajo) { return tipoI(rd, 0, rd, bajo); });
    }
    if (f[0] === 'lui') {
      var parte = numero(args[1], l);
      if (parte < 0 || parte > 0xfffff) fallar(l, 'El número de `' + op + '` va de 0 a 0xfffff: son los 20 bits de arriba.');
      return [(parte << 12 | rd << 7 | (op === 'lui' ? 0x37 : 0x17)) >>> 0];
    }
    if (f[0] === 'li') {
      if (tiene(ctx.lugares, args[1])) fallar(l, '`li` guarda un número. Para guardar la dirección de `' + args[1] + '` se usa `la`.');
      var n = numero(args[1], l);
      if (n < -2147483648 || n > 4294967295) fallar(l, 'El número `' + args[1] + '` no cabe en un registro, que tiene 32 bits.');
      n |= 0;
      if (n >= -2048 && n <= 2047) return [tipoI(rd, 0, 0, n)];
      var bajo = n << 20 >> 20;
      var alto = ((n - bajo) & 0xfffff000 | rd << 7 | 0x37) >>> 0; // lui
      return bajo || !rd ? [alto, tipoI(rd, 0, rd, bajo)] : [alto]; // con `zero`, GNU pone siempre las dos
    }
    var a = registro(args[1], l);
    if (f[0] === 'mv') return [tipoI(rd, 0, a, 0)];
    if (f[0] === 'neg') return [tipoR(rd, 0, 32, 0, a)];
    if (f[0] === 'not') return [tipoI(rd, 4, a, -1)];
    if (f[0] === 'seqz') return [tipoI(rd, 3, a, 1)];
    if (f[0] === 'snez') return [tipoR(rd, 3, 0, 0, a)];
    if (f[0] === 'sltz') return [tipoR(rd, 2, 0, a, 0)];
    if (f[0] === 'sgtz') return [tipoR(rd, 2, 0, 0, a)];
    if (f[0] === 'R') {
      if (/^[+-]?\d/.test(args[2]) && tiene(OPS, op === 'sub' ? 'addi' : op + 'i')) {
        fallar(l, '`' + op + '` solo trabaja con registros. Para ' + (op === 'sub' ? 'restar' : op === 'add' ? 'sumar' : 'usar') + ' un número escribe `' + (op === 'sub' ? 'add' : op) + 'i ' + args[0] + ', ' + args[1] + ', ' + (op === 'sub' ? '-' : '') + args[2] + '`.');
      }
      return [tipoR(rd, f[1], f[2], a, registro(args[2], l))];
    }
    if (NOMBRES.indexOf(args[2]) >= 0) fallar(l, '`' + op + '` termina en un número. ' + (op === 'addi' ? 'Para sumar dos registros usa `add`.' : 'Con dos registros usa `' + op.replace('i', '') + '`.'));
    if (f[0] === 'I') return [tipoI(rd, f[1], a, inmediato(args[2], l))];
    var pos = numero(args[2], l);
    if (pos < 0 || pos > 31) fallar(l, '`' + op + '` mueve los bits entre 0 y 31 lugares.');
    return [tipoI(rd, f[1], a, f[2] << 5 | pos)];
  }

  // auipc y otra instrucción: así se llega a cualquier dirección desde donde está el programa.
  function lejos(rd, distancia, segunda) {
    var bajo = distancia << 20 >> 20;
    return [((distancia - bajo) & 0xfffff000 | rd << 7 | 0x17) >>> 0, segunda(bajo)];
  }

  // Parte una línea en etiqueta, orden y datos, sin tocar lo que va entre comillas.
  function leer(cruda, l) {
    var s = cruda.replace(/("(?:[^"\\]|\\.)*"?|'\\?.')|#.*/g, function (_, texto) { return texto || ''; }).trim();
    var q = { l: l, texto: s, etiqueta: '', op: '', args: [] };
    if (!s) return null;
    if (/^\/\/|^\*>|^--|^\/\*/.test(s)) fallar(l, 'En ensamblador las notas empiezan por `#`.');
    var e = /^([^\s:"',]+)\s*:\s*/.exec(s);
    if (e) {
      q.etiqueta = e[1];
      if (/^\d+$/.test(e[1])) fallar(l, 'Ponle un nombre a la etiqueta, con letras: `bucle:`.');
      if (!/^[A-Za-z_]\w*$/.test(e[1])) fallar(l, 'El nombre de una etiqueta lleva letras sin tilde, números y `_`, y no empieza por un número.');
      if (tiene(OPS, e[1]) || NOMBRES.indexOf(e[1]) >= 0) fallar(l, '`' + e[1] + '` ya significa algo en ensamblador. Ponle otro nombre a la etiqueta.');
      s = s.slice(e[0].length);
      if (!s) return q;
    }
    if (/;/.test(s.replace(/"[^"]*"|'.'/g, ''))) fallar(l, 'Quita el punto y coma: cada instrucción va en su propia línea.');
    var m = /^(\S+)\s*(.*)$/.exec(s);
    q.op = m[1];
    var parte = '';
    (m[2].match(/"(?:[^"\\]|\\.)*"?|'\\?.'|,|[^"',]+|'/g) || []).forEach(function (t) {
      if (t === ',') { q.args.push(parte.trim()); parte = ''; } else parte += t;
    });
    if (m[2]) q.args.push(parte.trim());
    return q;
  }

  var ZONAS = { '.data': 'datos', '.text': 'codigo' };
  // Lo que deja una línea de datos en la memoria: { bytes, tipo }.
  function guardarDatos(q, donde) {
    var l = q.l, bytes = [];
    function cadaUno(ancho, tipo, nombre) {
      if (!q.args.length) fallar(l, 'Detrás de `' + q.op + '` va el número que quieres guardar. Si son varios, sepáralos por comas.');
      if (donde % ancho) fallar(l, '`' + q.op + '` tiene que empezar en una dirección que se divida entre ' + ancho + ', y esta es la ' + donde + '. Pon una línea `.align ' + (ancho === 4 ? 2 : 1) + '` antes.');
      q.args.forEach(function (a) {
        if (!a) fallar(l, 'Sobra una coma o falta un número en esta línea.');
        if (/\s/.test(a)) fallar(l, 'Los números van separados por comas.');
        var n = numero(a, l), tope = Math.pow(2, ancho * 8);
        if (n >= tope || n < -tope / 2) fallar(l, 'El número `' + a + '` no cabe en `' + q.op + '`, que guarda ' + ancho * 8 + ' bits.');
        for (var i = 0; i < ancho; i++) bytes.push(n >> (8 * i) & 255);
      });
      return { bytes: bytes, tipo: tipo, nombre: nombre };
    }
    if (q.op === '.word') return cadaUno(4, 'palabra');
    if (q.op === '.half') return cadaUno(2, 'media');
    if (q.op === '.byte') return cadaUno(1, 'byte');
    if (q.op === '.asciz' || q.op === '.string' || q.op === '.ascii') {
      var m = q.args.length === 1 && /^"((?:[^"\\]|\\.)*)"$/.exec(q.args[0]);
      if (!m) fallar(l, 'Detrás de `' + q.op + '` va un texto entre comillas dobles: `' + q.op + ' "Hola"`.');
      (m[1].match(/\\.|[^\\]/g) || []).forEach(function (c) { bytes.push(deLetra(c, l)); });
      if (q.op !== '.ascii') bytes.push(0);
      return { bytes: bytes, tipo: 'texto' };
    }
    if (q.op === '.space' || q.op === '.zero' || q.op === '.align') {
      if (q.args.length !== 1) fallar(l, 'Detrás de `' + q.op + '` va un solo número.');
      var n = numero(q.args[0], l);
      if (q.op === '.align') {
        if (n < 0 || n > 4) fallar(l, '`.align 2` deja la dirección lista para guardar números de 32 bits.');
        n = (1 << n) - 1 & -donde;
      } else if (n < 0 || n > MAX_DATOS) fallar(l, 'Aquí se pueden reservar hasta ' + MAX_DATOS + ' bytes.');
      while (n-- > 0) bytes.push(0);
      return { bytes: bytes, tipo: q.op === '.align' ? '' : 'espacio' };
    }
    if (tiene(OPS, q.op)) fallar(l, '`' + q.op + '` es una instrucción, y estás en la zona de datos. Escribe `.text` antes de las instrucciones.');
    fallar(l, 'En la zona `.data` se usan `.word`, `.byte`, `.asciz` y `.space`, y no `' + q.op + '`.');
  }

  function revisarOrden(q) {
    var l = q.l, op = q.op;
    if (/^0x[0-9a-f]+$/i.test(op)) fallar(l, 'Para escribir lenguaje máquina pon `.word` delante del número: `.word ' + op + '`.');
    if (tiene(OPS, op)) return;
    var baja = op.toLowerCase();
    if (tiene(OPS, baja)) fallar(l, 'Las instrucciones se escriben en minúscula: `' + baja + '`.');
    if (FUERA.indexOf(baja) >= 0) fallar(l, '`' + baja + '` existe en RISC-V, pero este editor no la sabe ejecutar. En este curso no te hace falta.');
    if (/^\.(byte|half|asciz|ascii|string|space|zero|align)$/.test(op)) fallar(l, '`' + op + '` guarda datos, y va en la zona de datos. Escribe `.data` antes, y `.text` cuando vuelvas a las instrucciones.');
    if (/^\./.test(op)) fallar(l, 'No conozco `' + op + '`. De las palabras que empiezan por punto, aquí se usan `.data`, `.text`, `.word`, `.byte`, `.asciz` y `.space`.');
    if (baja === 'subi') fallar(l, '`subi` no existe. Para restar un número usa `addi` con el número en negativo.');
    if (/^(b|jmp|goto)$/.test(baja)) fallar(l, 'Para saltar siempre se usa `j`, con el nombre de la etiqueta.');
    if (/^[at]\d$/.test(baja)) fallar(l, 'Cada línea empieza por la orden, no por el registro. Por ejemplo: `li ' + baja + ', 5`.');
    if (!q.args.length && /^\w+$/.test(op)) fallar(l, 'No conozco la instrucción `' + op + '`. Si es una etiqueta, le faltan los dos puntos: `' + op + ':`.');
    fallar(l, 'No conozco la instrucción `' + op + '`. Revisa cómo está escrita en la guía rápida.');
  }
  function revisarDatos(q) {
    q.args.forEach(function (x) {
      if (!x) fallar(q.l, 'Sobra una coma o falta un dato en esta línea.');
      if (/\s/.test(x) && !/^[^()]*\([^()]*\)$/.test(x) && !/^'\\?.'$/.test(x)) fallar(q.l, 'Falta una coma: los datos de `' + q.op + '` van separados por comas.');
    });
  }

  // Dos vueltas: en la primera se sabe dónde queda cada etiqueta y en la segunda se traduce.
  // Devuelve { programa: [{linea, texto, codigo, directo}], datos: [bytes], lugares: {etiqueta: dirección},
  //   nombres: [{nombre, desde, tipo, bytes}] }. «directo»: el alumno escribió el número (.word).
  // Con «tolerante» las líneas con error se saltan: es lo que usa la columna de lenguaje máquina.
  function montar(codigo, tolerante) {
    if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
    var lineas = codigo.split('\n');
    if (lineas.length > MAX_LINEAS) fallar(MAX_LINEAS, 'El programa es demasiado largo para este editor.');
    var r = { programa: [], datos: [], lugares: {}, nombres: [] };
    var ordenes = [], zona = 'codigo', pc = CODIGO, primero = null, pendientes = [];
    function primera(cruda, i) {
      var q = leer(cruda, i + 1);
      if (!q) return;
      if (q.etiqueta) {
        if (tiene(r.lugares, q.etiqueta)) fallar(q.l, 'La etiqueta `' + q.etiqueta + '` ya existe. Cada una necesita un nombre distinto.');
        r.lugares[q.etiqueta] = zona === 'datos' ? DATOS + r.datos.length : pc;
        if (zona === 'datos') { pendientes.push({ nombre: q.etiqueta, desde: r.datos.length, tipo: 'espacio', bytes: 0 }); r.nombres.push(pendientes[pendientes.length - 1]); }
      }
      if (!q.op) return;
      if (tiene(ZONAS, q.op)) {
        if (q.args.length) fallar(q.l, '`' + q.op + '` va sola en su línea.');
        zona = ZONAS[q.op]; return;
      }
      if (q.op === '.globl' || q.op === '.global') return;
      if (zona === 'datos') {
        var g = guardarDatos(q, DATOS + r.datos.length);
        if (g.tipo) {
          pendientes.forEach(function (p) { p.tipo = g.tipo; });
          pendientes = [];
          if (r.nombres.length) r.nombres[r.nombres.length - 1].bytes += g.bytes.length;
        } else pendientes.forEach(function (p) { p.desde += g.bytes.length; });
        r.datos = r.datos.concat(g.bytes);
        if (r.datos.length > MAX_DATOS) fallar(q.l, 'Aquí se pueden guardar hasta ' + MAX_DATOS + ' bytes de datos.');
        return;
      }
      if (q.op === '.word') {
        if (q.args.length !== 1 || /\s/.test(q.args[0]) || !q.args[0]) fallar(q.l, 'Detrás de `.word` va un solo número, como `0x00500513`. Si querías guardar datos, escribe `.data` antes.');
        var w = numero(q.args[0], q.l);
        if (w < 0 || w > 4294967295) fallar(q.l, 'Una instrucción ocupa 32 bits: son 8 cifras hexadecimales después de `0x`.');
        q.directo = w;
      } else { revisarOrden(q); revisarDatos(q); }
      q.pc = pc;
      ordenes.push(q);
      var largo = q.op === 'la' || q.op === 'call' ? 2 : 1;
      if (q.op === 'li') {
        try { largo = traducir('li', q.args, q.l, { pc: 0, lugares: {} }).length; } catch (e) { if (!(e instanceof Aviso)) throw e; }
      }
      pc += 4 * largo;
    }
    lineas.forEach(function (cruda, i) {
      if (primero && !tolerante) return;
      try { primera(cruda, i); } catch (e) { if (!(e instanceof Aviso)) throw e; primero = primero || e; }
    });
    ordenes.forEach(function (q) {
      try {
        (q.directo === undefined ? traducir(q.op, q.args, q.l, { pc: q.pc, lugares: r.lugares }) : [q.directo]).forEach(function (w) {
          r.programa.push({ linea: q.l, texto: q.texto.replace(/^[^\s:"',]+\s*:\s*/, ''), codigo: w, directo: q.directo !== undefined });
        });
      } catch (e) {
        if (!(e instanceof Aviso)) throw e;
        if (tolerante) return;
        throw primero && e instanceof SinEtiqueta ? primero : e; // la etiqueta puede estar más abajo del primer error
      }
    });
    if (primero && !tolerante) throw primero;
    return r;
  }
  function ensamblar(codigo) { return montar(codigo).programa; }

  // ---------- El procesador ----------

  function alto(a, b, sa, sb) {
    var x = BigInt(sa ? a : a >>> 0) * BigInt(sb ? b : b >>> 0);
    return Number(BigInt.asIntN(32, x >> BigInt(32)));
  }
  function muldiv(f3, a, b) {
    var ua = a >>> 0, ub = b >>> 0;
    switch (f3) {
      case 0: return Math.imul(a, b);
      case 1: return alto(a, b, true, true);
      case 2: return alto(a, b, true, false);
      case 3: return alto(a, b, false, false);
      case 4: return b === 0 ? -1 : (a / b) | 0;
      case 5: return ub === 0 ? -1 : Math.floor(ua / ub) | 0;
      case 6: return b === 0 ? a : (a % b) | 0;
      default: return ub === 0 ? a : (ua % ub) | 0;
    }
  }

  // Un sitio de la memoria que el programa puede usar: sus datos o la pila. Lo demás se explica.
  function lugar(m, dir, ancho, escribe, l) {
    var d = dir >>> 0;
    if (d >= DATOS && d + ancho <= DATOS + m.datos) { if (d % ancho === 0) return d; }
    else if (d >= MIN_PILA && d + ancho <= PILA) { if (d % ancho === 0) return d; }
    else {
      var que = escribe ? 'guardar' : 'leer';
      if (d < MIN_PILA && d >= MIN_PILA - 4096) fallar(l, 'La pila se llenó. Suele pasar cuando una función se llama a sí misma sin parar.');
      if (d >= PILA && d < PILA + 256) fallar(l, 'Esta línea quiere ' + que + ' por encima de la pila. Antes hay que hacer sitio, con `addi sp, sp, -16`.');
      if (d >= DATOS && d < DATOS + m.datos + 256) fallar(l, 'Esta línea quiere ' + que + ' en la dirección ' + d + ', y los datos terminan en la ' + (DATOS + m.datos - 1) + '. El programa se pasó del último.');
      if (d >= CODIGO && d < m.fin) fallar(l, 'Esta línea quiere ' + que + ' en la dirección ' + d + ', donde están las instrucciones del programa.');
      fallar(l, 'Esta línea quiere ' + que + ' en la dirección ' + (dir | 0) + ', y ahí no hay datos tuyos. Revisa qué dirección guarda el registro que va entre paréntesis: se pone con `la`.');
    }
    fallar(l, 'La dirección ' + d + ' no sirve para ' + ancho * 8 + ' bits: tiene que dividirse entre ' + ancho + '. Los números de 32 bits van de 4 en 4.');
  }
  function cargar(m, f3, dir, l) {
    var ancho = 1 << (f3 & 3);
    var i = lugar(m, dir, ancho, false, l) - DATOS;
    var b = m.bytes;
    if (ancho === 4) return b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24;
    var v = ancho === 1 ? b[i] : b[i] | b[i + 1] << 8;
    return f3 & 4 ? v : v << (32 - 8 * ancho) >> (32 - 8 * ancho);
  }
  function descargar(m, f3, dir, v, l) {
    var ancho = 1 << f3;
    var i = lugar(m, dir, ancho, true, l) - DATOS;
    for (var k = 0; k < ancho; k++) m.bytes[i + k] = v >> (8 * k) & 255;
  }

  // Ejecuta un número de lenguaje máquina y devuelve la dirección del siguiente. Solo acepta los que sabe
  // hacer: lo demás se dice, no se inventa.
  function paso(m, w, l) {
    var x = m.x, pc = m.pc;
    var op = w & 127, rd = w >>> 7 & 31, f3 = w >>> 12 & 7, a = x[w >>> 15 & 31], rs2 = w >>> 20 & 31, f7 = w >>> 25;
    var b, v, resta = f7 === 32, sigue = pc + 4;
    m.rd = 0;
    if (op === 0x73) {
      if (w !== 0x73) desconocida(w, l);
      return sistema(m, l) ? sigue : m.fin;
    }
    if (op === 0x63) {
      b = x[rs2];
      if (f3 === 2 || f3 === 3) desconocida(w, l);
      v = f3 < 2 ? a === b : f3 < 6 ? a < b : (a >>> 0) < (b >>> 0);
      return v !== !!(f3 & 1) ? pc + ((w >> 31) << 12 | (w >>> 7 & 1) << 11 | (w >>> 25 & 63) << 5 | (w >>> 8 & 15) << 1) : sigue;
    }
    if (op === 0x23) {
      if (f3 > 2) desconocida(w, l);
      descargar(m, f3, a + ((w >> 25) << 5 | rd), x[rs2], l);
      return sigue;
    }
    if (op === 0x37) v = w & 0xfffff000;
    else if (op === 0x17) v = pc + (w & 0xfffff000);
    else if (op === 0x6f) { v = sigue; sigue = pc + ((w >> 31) << 20 | (w >>> 12 & 255) << 12 | (w >>> 20 & 1) << 11 | (w >>> 21 & 1023) << 1); }
    else if (op === 0x67) { if (f3) desconocida(w, l);
      v = sigue; sigue = (a + (w >> 20)) & -2;
      if (sigue === pc) fallar(l, 'Este `ret` vuelve a sí mismo, sin parar. La función llamó a otra con `call`, y eso cambió `ra`: guárdalo en la pila al entrar y recupéralo antes de `ret`.');
    } else if (op === 0x03) {
      if (f3 === 3 || f3 > 5) desconocida(w, l);
      v = cargar(m, f3, a + (w >> 20), l);
    } else if (op === 0x13 || op === 0x33) {
      var fijo = op === 0x13;
      var movimiento = f3 === 1 || f3 === 5;
      b = !fijo ? x[rs2] : movimiento ? rs2 : w >> 20;
      if (!fijo && f7 === 1) v = muldiv(f3, a, b);
      else {
        if ((!fijo || movimiento) && f7 !== 0 && !(resta && (f3 === 5 || (f3 === 0 && !fijo)))) desconocida(w, l);
        switch (f3) {
          case 0: v = !fijo && resta ? a - b : a + b; break;
          case 1: v = a << (b & 31); break;
          case 2: v = a < b ? 1 : 0; break;
          case 3: v = (a >>> 0) < (b >>> 0) ? 1 : 0; break;
          case 4: v = a ^ b; break;
          case 5: v = resta ? a >> (b & 31) : a >>> (b & 31); break;
          case 6: v = a | b; break;
          default: v = a & b;
        }
      }
    } else desconocida(w, l);
    if (tiene(RESERVADOS, NOMBRES[rd])) fallar(l, 'El número `0x' + hex(w) + '` guarda en el registro `' + NOMBRES[rd] + '`, que tiene un trabajo especial. Revisa sus cifras.');
    if (rd) x[rd] = v;
    m.rd = rd;
    return sigue;
  }

  // Las dos llamadas al sistema del curso, con los números de Linux: 64 muestra texto y 93 termina.
  function sistema(m, l) {
    var x = m.x, que = x[17];
    if (que === 93) { m.salio = true; return false; }
    if (que !== 64) fallar(l, 'El sistema no sabe qué hacer con `a7` = ' + que + '. En este curso se usan 64, para mostrar un texto, y 93, para terminar.');
    if (x[10] !== 1) fallar(l, 'Para mostrar en la pantalla, `a0` tiene que valer 1, y vale ' + x[10] + '.');
    var largo = x[12];
    if (largo < 0 || largo > MAX_TEXTO) fallar(l, '`a2` dice cuántas letras se muestran, y vale ' + largo + '.');
    for (var i = 0; i < largo; i++) m.texto.push(m.bytes[lugar(m, x[11] + i, 1, false, l) - DATOS]);
    if (m.texto.length > MAX_TEXTO) fallar(l, 'El programa muestra demasiado texto. Revisa si hay un ciclo que no termina.');
    x[10] = largo;
    return true;
  }
  function desconocida(w, l) {
    fallar(l, 'El procesador no reconoce `0x' + hex(w) + '` como una instrucción de este nivel. Revisa sus 8 cifras.');
  }

  // Los valores de una etiqueta de datos: números, o el texto hasta el cero que lo termina.
  function valores(bytes, d) {
    var i, v = [];
    if (d.tipo === 'texto') {
      for (i = d.desde; i < d.desde + d.bytes && bytes[i]; i++) v.push(String.fromCharCode(bytes[i]));
      return v.join('');
    }
    var ancho = d.tipo === 'byte' || (d.tipo === 'espacio' && (d.bytes % 4 || d.desde % 4)) ? 1 : d.tipo === 'media' ? 2 : 4;
    for (i = d.desde; i + ancho <= d.desde + d.bytes; i += ancho) {
      v.push(ancho === 4 ? bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16 | bytes[i + 3] << 24 : ancho === 2 ? (bytes[i] | bytes[i + 1] << 8) << 16 >> 16 : bytes[i] << 24 >> 24);
    }
    return v;
  }
  // Cambia los valores con que empieza una etiqueta, para probar el programa con otros datos.
  function cambiar(bytes, d, nuevos) {
    if (typeof nuevos === 'string') {
      for (var i = 0; i < d.bytes; i++) bytes[d.desde + i] = i < nuevos.length ? nuevos.charCodeAt(i) : 0;
      return;
    }
    var ancho = d.tipo === 'byte' ? 1 : d.tipo === 'media' ? 2 : 4;
    nuevos.forEach(function (n, k) { for (var q = 0; q < ancho; q++) bytes[d.desde + k * ancho + q] = n >> (8 * q) & 255; });
  }
  function cuantos(d) { return d.tipo === 'texto' ? d.bytes : d.bytes / (d.tipo === 'byte' ? 1 : d.tipo === 'media' ? 2 : 4); }

  // correr(codigo, {a1: 500}, {datos: {lista: [1, 2]}, llama: 'doble'}) → registros al terminar, memoria,
  // lo que mostró y lo que cambió en cada paso. Con «llama» se ejecuta solo esa función, como si otro programa
  // la llamara: ra trae la vuelta y los registros s, unos valores que tiene que devolver iguales.
  function correr(codigo, entradas, opciones) {
    var o = opciones || {};
    var r = { error: null, registros: {}, usados: [], programa: [], pasos: [], datos: {}, nombres: [], texto: '', hechas: 0, salio: false, pila: PILA };
    var m = null;
    try {
      var q = montar(String(codigo));
      r.programa = q.programa;
      r.nombres = q.nombres;
      var x = new Int32Array(32);
      m = { x: x, pc: CODIGO, fin: CODIGO + 4 * q.programa.length, datos: q.datos.length, bytes: new Uint8Array(PILA - DATOS), texto: [], rd: 0, salio: false };
      m.bytes.set(q.datos);
      x[2] = PILA;
      var vuelta = m.fin;
      var vistos = {};
      Object.keys(entradas || {}).forEach(function (n) { x[NOMBRES.indexOf(n)] = entradas[n]; vistos[n] = true; });
      Object.keys(o.datos || {}).forEach(function (n) {
        var d = q.nombres.filter(function (e) { return e.nombre === n; })[0];
        if (!d) fallar(null, 'Falta la etiqueta `' + n + ':` en la zona de datos.');
        if ((typeof o.datos[n] === 'string') !== (d.tipo === 'texto')) fallar(null, typeof o.datos[n] === 'string' ? '`' + n + '` tiene que ser un texto: usa `.asciz`.' : '`' + n + '` tiene que guardar números: usa `.word`.');
        if (cuantos(d) < o.datos[n].length) fallar(null, '`' + n + '` tiene sitio para ' + cuantos(d) + ' y necesita ' + o.datos[n].length + '.');
        cambiar(m.bytes, d, o.datos[n]);
      });
      if (o.llama) {
        if (!tiene(q.lugares, o.llama) || q.lugares[o.llama] >= DATOS) fallar(null, 'Falta la función `' + o.llama + '`. Escribe su etiqueta, `' + o.llama + ':`, delante de sus instrucciones.');
        m.pc = q.lugares[o.llama];
        vuelta = x[1] = m.fin + 4;   // un sitio al que solo se llega con ret
        NOMBRES.forEach(function (n, i) { if (/^s\d/.test(n)) x[i] = 7000 + i; });
      }
      var antes = 0;
      while (m.pc !== vuelta && !m.salio) {
        var i = (m.pc - CODIGO) / 4;
        var p = q.programa[i];
        if (o.llama && m.pc === m.fin) fallar(antes || null, 'La función `' + o.llama + '` se termina sin `ret`, así que no vuelve a quien la llamó.');
        if (!p || i % 1) {
          fallar(antes, 'Después de esta línea el procesador va a la dirección ' + m.pc + ', y ahí no hay instrucciones. ' +
            'Suele pasar con `ret` cuando `ra` no guarda la vuelta: o nadie usó `call`, o la función llamó a otra sin guardar `ra` en la pila.');
        }
        if (++r.hechas > MAX_PASOS) fallar(p.linea, 'El programa no termina: lleva ' + MAX_PASOS + ' instrucciones y sigue dando vueltas por aquí. Revisa qué condición lo saca del ciclo y si el registro que compara cambia en cada vuelta.' +
          (q.programa.some(function (z) { return /^(call|jal)\s/.test(z.texto); }) ? ' Si el ciclo llama a una función, cuenta con un registro `s`: los `a` y los `t` los puede cambiar ella.' : ''));
        antes = p.linea;
        m.pc = paso(m, p.codigo, p.linea);
        if (m.rd) vistos[NOMBRES[m.rd]] = true;
        if (r.pasos.length < MAX_VISTOS) {
          var vars = {};
          NOMBRES.forEach(function (n, k) { if (tiene(vistos, n)) vars[n] = String(x[k]); });
          r.pasos.push({ linea: p.linea, vars: vars });
        }
      }
      r.salio = m.salio;
      r.usados = NOMBRES.filter(function (n) { return tiene(vistos, n); });
      NOMBRES.forEach(function (n, k) { r.registros[n] = x[k]; });
      q.nombres.forEach(function (d) { r.datos[d.nombre] = valores(m.bytes, d); });
      r.bytes = m.bytes.slice(0, q.datos.length);
    } catch (e) {
      if (!(e instanceof Aviso)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje };
    }
    if (m) r.texto = String.fromCharCode.apply(null, m.texto);
    return r;
  }

  // Lenguaje máquina de cada línea del editor, para verlo mientras se escribe. Las líneas con error quedan vacías.
  function codigos(codigo) {
    var lineas = String(codigo).split('\n').slice(0, MAX_LINEAS);
    var out = lineas.map(function () { return []; });
    try { montar(lineas.join('\n'), true).programa.forEach(function (p) { out[p.linea - 1].push(hex(p.codigo)); }); } catch (e) { if (!(e instanceof Aviso)) throw e; }
    return out.map(function (c) { return c.join(' '); });
  }

  var api = { correr: correr, codigos: codigos, ensamblar: ensamblar, hex: hex, CODIGO: CODIGO, DATOS: DATOS, PILA: PILA };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusRiscv = api;
})(typeof self !== 'undefined' ? self : this);
