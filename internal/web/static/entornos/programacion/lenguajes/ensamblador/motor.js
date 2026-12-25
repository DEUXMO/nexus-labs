// Ensamblador y procesador RISC-V (RV32I) en memoria, con las instrucciones que se enseñan en los niveles
// ASM. Traduce cada línea a lenguaje máquina y ejecuta esos números. No usa red, eval ni bucles: un programa
// hace una instrucción por línea y termina. Se compara con el ensamblador de GNU y con qemu
// en tests/entornos/programacion/ensamblador/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_LINEAS = 1000;
  // Los 32 registros por su orden; los que tienen un trabajo fijo se explican si alguien los usa.
  var NOMBRES = ('zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6').split(' ');
  var RESERVADOS = { ra: true, sp: true, gp: true, tp: true };
  // Instrucción: [forma, funct3, funct7]
  var OPS = {
    add: ['R', 0, 0], sub: ['R', 0, 32], sll: ['R', 1, 0], slt: ['R', 2, 0], sltu: ['R', 3, 0], xor: ['R', 4, 0],
    srl: ['R', 5, 0], sra: ['R', 5, 32], or: ['R', 6, 0], and: ['R', 7, 0],
    addi: ['I', 0], slti: ['I', 2], sltiu: ['I', 3], xori: ['I', 4], ori: ['I', 6], andi: ['I', 7],
    slli: ['D', 1, 0], srli: ['D', 5, 0], srai: ['D', 5, 32],
    li: ['li'], mv: ['mv'], nop: ['nop'], neg: ['neg'], not: ['not']
  };
  // Existen en RISC-V y llegan en niveles siguientes.
  var DESPUES = ('lb lh lw lbu lhu sb sh sw beq bne blt bge bltu bgeu beqz bnez blez bgez bltz bgtz bgt ble bgtu bleu j jal jr ' +
    'jalr call ret la lui auipc seqz snez sltz sgtz mul mulh mulhu mulhsu div divu rem remu ecall ebreak fence').split(' ');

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
      fallar(linea, 'No conozco el registro `' + texto + '`. Puedes usar de `a0` a `a7` y de `t0` a `t6`.');
    }
    if (tiene(RESERVADOS, NOMBRES[i])) fallar(linea, 'El registro `' + texto + '` tiene un trabajo especial en el procesador. Usa de `a0` a `a7` o de `t0` a `t6`.');
    return i;
  }

  function numero(texto, linea) {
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
  function tipoR(rd, f3, f7, a, b) { return (f7 << 25 | b << 20 | a << 15 | f3 << 12 | rd << 7 | 0x33) >>> 0; }

  // Los números de lenguaje máquina de una instrucción (li con un número grande necesita dos).
  function traducir(op, args, l) {
    var f = OPS[op];
    var cuantos = { R: 3, I: 3, D: 3, li: 2, mv: 2, neg: 2, not: 2, nop: 0 }[f[0]];
    var modelo = { R: 'a0, a1, a2', I: 'a0, a1, 5', D: 'a0, a1, 2', li: 'a0, 5', mv: 'a0, a1', neg: 'a0, a1', not: 'a0, a1', nop: '' }[f[0]];
    if (args.length !== cuantos) {
      fallar(l, cuantos ? '`' + op + '` necesita ' + cuantos + ' datos separados por comas, y hay ' + args.length + '. Se escribe así: `' + op + ' ' + modelo + '`.'
        : '`nop` va sola en su línea, sin nada detrás.');
    }
    if (f[0] === 'nop') return [tipoI(0, 0, 0, 0)];
    var rd = registro(args[0], l);
    if (f[0] === 'li') {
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
    if (f[0] === 'R') {
      if (/^[+-]?\d/.test(args[2]) && (op === 'add' || op === 'sub')) {
        fallar(l, '`' + op + '` solo trabaja con registros. Para ' + (op === 'sub' ? 'restar' : 'sumar') + ' un número escribe `addi ' + args[0] + ', ' + args[1] + ', ' + (op === 'sub' ? '-' : '') + args[2] + '`.');
      }
      return [tipoR(rd, f[1], f[2], a, registro(args[2], l))];
    }
    if (NOMBRES.indexOf(args[2]) >= 0) fallar(l, '`' + op + '` termina en un número. ' + (op === 'addi' ? 'Para sumar dos registros usa `add`.' : 'Con dos registros usa `' + op.replace('i', '') + '`.'));
    if (f[0] === 'I') return [tipoI(rd, f[1], a, inmediato(args[2], l))];
    var pos = numero(args[2], l);
    if (pos < 0 || pos > 31) fallar(l, '`' + op + '` mueve los bits entre 0 y 31 lugares.');
    return [tipoI(rd, f[1], a, f[2] << 5 | pos)];
  }

  // Devuelve [{linea, texto, codigo, directo}] en el orden en que se ejecutan. «directo»: el alumno escribió
  // el número (.word) en vez de la instrucción.
  function ensamblar(codigo) {
    if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
    var lineas = codigo.split('\n');
    if (lineas.length > MAX_LINEAS) fallar(MAX_LINEAS, 'El programa es demasiado largo para este editor.');
    var out = [];
    lineas.forEach(function (cruda, i) {
      var l = i + 1;
      var s = cruda.replace(/#.*/, '').trim();
      if (!s) return;
      if (/^\/\/|^\*>|^--/.test(s)) fallar(l, 'En ensamblador las notas empiezan por `#`.');
      if (/^[\w.]+:/.test(s)) fallar(l, 'Las etiquetas, como `' + s.split(':')[0] + ':`, existen en ensamblador, pero este editor todavía no las usa. En este nivel no te hacen falta.');
      if (/;/.test(s)) fallar(l, 'Quita el punto y coma: cada instrucción va en su propia línea.');
      var m = /^(\S+)\s*(.*)$/.exec(s);
      var op = m[1];
      var args = m[2] ? m[2].split(',').map(function (x) { return x.trim(); }) : [];
      if (op === '.word') {
        if (args.length !== 1 || /\s/.test(args[0]) || !args[0]) fallar(l, 'Detrás de `.word` va un solo número, como `0x00500513`.');
        var w = numero(args[0], l);
        if (w < 0 || w > 4294967295) fallar(l, 'Una instrucción ocupa 32 bits: son 8 cifras hexadecimales después de `0x`.');
        out.push({ linea: l, texto: s, codigo: w, directo: true });
        return;
      }
      if (/^0x[0-9a-f]+$/i.test(op)) fallar(l, 'Para escribir lenguaje máquina pon `.word` delante del número: `.word ' + op + '`.');
      if (!tiene(OPS, op)) {
        var baja = op.toLowerCase();
        if (tiene(OPS, baja)) fallar(l, 'Las instrucciones se escriben en minúscula: `' + baja + '`.');
        if (DESPUES.indexOf(baja) >= 0) fallar(l, '`' + baja + '` existe en RISC-V, pero este editor todavía no la sabe ejecutar. En este nivel no te hace falta.');
        if (/^\./.test(op)) fallar(l, 'De las palabras que empiezan por punto, aquí solo se usa `.word`.');
        if (baja === 'subi') fallar(l, '`subi` no existe. Para restar un número usa `addi` con el número en negativo.');
        if (/^[at]\d$/.test(baja)) fallar(l, 'Cada línea empieza por la orden, no por el registro. Por ejemplo: `li ' + baja + ', 5`.');
        fallar(l, 'No conozco la instrucción `' + op + '`. En este nivel se usan `li`, `mv`, `add`, `sub` y `addi`.');
      }
      args.forEach(function (x) {
        if (!x) fallar(l, 'Sobra una coma o falta un dato en esta línea.');
        if (/\s/.test(x)) fallar(l, 'Falta una coma: los datos de `' + op + '` van separados por comas.');
      });
      traducir(op, args, l).forEach(function (w) { out.push({ linea: l, texto: s, codigo: w, directo: false }); });
    });
    return out;
  }

  // Ejecuta un número de lenguaje máquina. Solo acepta los que sabe hacer: lo demás se dice, no se inventa.
  function paso(x, w, l) {
    var op = w & 127, rd = w >>> 7 & 31, f3 = w >>> 12 & 7, a = x[w >>> 15 & 31], rs2 = w >>> 20 & 31, f7 = w >>> 25;
    var b, v, resta = f7 === 32;
    if (op === 0x37) v = w & 0xfffff000;
    else if (op === 0x13 || op === 0x33) {
      var fijo = op === 0x13;
      var movimiento = f3 === 1 || f3 === 5;
      b = !fijo ? x[rs2] : movimiento ? rs2 : w >> 20;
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
    } else desconocida(w, l);
    if (tiene(RESERVADOS, NOMBRES[rd])) fallar(l, 'El número `0x' + hex(w) + '` guarda en el registro `' + NOMBRES[rd] + '`, que tiene un trabajo especial. Revisa sus cifras.');
    if (rd) x[rd] = v;
    return rd;
  }
  function desconocida(w, l) {
    fallar(l, 'El procesador no reconoce `0x' + hex(w) + '` como una instrucción de este nivel. Revisa sus 8 cifras.');
  }

  // correr(codigo, {a1: 500}) → registros al terminar y lo que cambió en cada paso.
  function correr(codigo, entradas) {
    var r = { error: null, registros: {}, usados: [], programa: [], pasos: [] };
    try {
      r.programa = ensamblar(String(codigo));
      var x = new Int32Array(32);
      var vistos = {};
      Object.keys(entradas || {}).forEach(function (n) { x[NOMBRES.indexOf(n)] = entradas[n]; vistos[n] = true; });
      r.programa.forEach(function (p) {
        var n = NOMBRES[paso(x, p.codigo, p.linea)];
        if (n !== 'zero') vistos[n] = true;
        var vars = {};
        r.usados = NOMBRES.filter(function (q) { return tiene(vistos, q); });
        r.usados.forEach(function (q) { vars[q] = String(x[NOMBRES.indexOf(q)]); });
        r.pasos.push({ linea: p.linea, vars: vars });
      });
      r.usados = NOMBRES.filter(function (q) { return tiene(vistos, q); });
      NOMBRES.forEach(function (n, i) { r.registros[n] = x[i]; });
    } catch (e) {
      if (!(e instanceof Aviso)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje };
    }
    return r;
  }

  // Lenguaje máquina de cada línea del editor, para verlo mientras se escribe. Las líneas con error quedan vacías.
  function codigos(codigo) {
    return String(codigo).split('\n').slice(0, MAX_LINEAS).map(function (linea) {
      try { return ensamblar(linea).map(function (p) { return hex(p.codigo); }).join(' '); } catch (e) {
        if (!(e instanceof Aviso)) throw e;
        return '';
      }
    });
  }

  var api = { correr: correr, codigos: codigos, ensamblar: ensamblar, hex: hex };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusRiscv = api;
})(typeof self !== 'undefined' ? self : this);
