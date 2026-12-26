'use strict';

// Compara el ensamblador y el procesador de la página con los de verdad (GNU as y qemu-riscv32) en todos los
// programas del curso y en otros creados al azar. Guarda lo de los programas del curso en referencia.json,
// que es lo que usa probar.cjs (la CI no tiene esas herramientas).
// Se pasa a mano: node tests/entornos/programacion/ensamblador/comparar.cjs [semilla] [cuántos al azar]
const fs = require('fs');
const os = require('os');
const path = require('path');
const real = require('./real.cjs');
const { masEstricto, programas, resumen, riscv } = require('./cargar.cjs');

// null si GNU lo rechaza o el programa se cae; ahí el simulador tiene que dar un aviso.
const comparar = async (codigo, entradas, opciones = {}) => {
  const b = riscv.correr(codigo, entradas, opciones);
  let a = null;
  try { a = await real(codigo, entradas, opciones, b.nombres); } catch (e) { if (!b.error) throw e; }
  if (!a || (!a.registros && !a.salio)) return { referencia: null, mal: !b.error };
  const referencia = resumen({ ...b, programa: a.codigos.map((c) => ({ codigo: c })), registros: a.registros || {}, bytes: Buffer.from(a.datos, 'hex'), texto: a.texto, salio: a.salio });
  return { referencia, mal: !!b.error || JSON.stringify(resumen(b)) !== JSON.stringify(referencia) };
};
const enParalelo = (tareas) => Promise.all(Array.from({ length: os.cpus().length }, async () => { while (tareas.length) await tareas.shift()(); }));

let semilla = Number(process.argv[2]) || 1;
const azar = () => {
  semilla = (semilla + 0x6D2B79F5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const uno = (lista) => lista[Math.floor(azar() * lista.length)];
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
const escrito = (n) => uno([String(n), String(n), `${n < 0 ? '-' : ''}0x${Math.abs(n).toString(16)}`, `${n < 0 ? '-' : ''}0b${Math.abs(n).toString(2)}`]);
const reg = () => uno([...real.LIBRES, 'zero', `x${entre(5, 31)}`]);
const linea = () => uno([
  () => `${uno(['add', 'sub', 'sll', 'slt', 'sltu', 'xor', 'srl', 'sra', 'or', 'and'])} ${reg()}, ${reg()}, ${reg()}`,
  () => `${uno(['addi', 'slti', 'sltiu', 'xori', 'ori', 'andi'])} ${reg()},${reg()},${escrito(entre(-2048, 2047))}`,
  () => `${uno(['slli', 'srli', 'srai'])} ${reg()}, ${reg()}, ${entre(0, 31)}`,
  () => `li ${reg()}, ${escrito(uno([entre(-2048, 2047), entre(-2147483648, 2147483647), entre(0, 4294967295), entre(-524288, 524287) * 4096, 2048, -2049]))} # nota`,
  () => `${uno(['mv', 'neg', 'not'])} ${reg()}, ${reg()}`,
  () => uno(['nop', '', '# nota']),
])();
const cuantos = Number(process.argv[3]) || 100;

// Un programa con ciclos, datos y funciones que siempre termina: cada ciclo tiene su contador, que nadie más toca.
const conSaltos = () => {
  const lista = Array.from({ length: entre(2, 8) }, () => entre(-2147483648, 2147483647));
  const libre = () => uno(['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 't3', 't4']);
  const f = [() => uno(['add', 'sub', 'xor', 'or', 'and', 'mul', 'mulh', 'mulhu', 'mulhsu', 'div', 'divu', 'rem', 'remu', 'slt', 'sltu']) + ` ${libre()}, ${libre()}, ${libre()}`,
    () => `addi ${libre()}, ${libre()}, ${entre(-2048, 2047)}`,
    () => `${uno(['seqz', 'snez', 'sltz', 'sgtz', 'neg'])} ${libre()}, ${libre()}`,
    () => `${uno(['lw', 'sw'])} ${libre()}, ${4 * entre(0, lista.length - 1)}(s0)`,
    () => `${uno(['lb', 'lbu', 'sb'])} ${libre()}, ${entre(0, 4 * lista.length - 1)}(s0)`,
    () => `${uno(['lh', 'lhu', 'sh'])} ${libre()}, ${2 * entre(0, 2 * lista.length - 1)}(s0)`,
    () => `call f${entre(1, 2)}`, () => `jal f${entre(1, 2)}`];
  let k = 0;
  const bloque = (hondo) => Array.from({ length: entre(2, 5) }, () => {
    const n = ++k;
    const q = azar();
    if (q < 0.2 && hondo < 3) return `li s${hondo + 1}, ${entre(1, 5)}\nc${n}:\n${bloque(hondo + 1)}\naddi s${hondo + 1}, s${hondo + 1}, -1\n${uno([`bnez s${hondo + 1}, c${n}`, `bgtz s${hondo + 1}, c${n}`, `bne s${hondo + 1}, zero, c${n}`, `blt zero, s${hondo + 1}, c${n}`])}`;
    if (q < 0.45) return `${uno([`${uno(['beq', 'bne', 'blt', 'bge', 'bltu', 'bgeu', 'bgt', 'ble', 'bgtu', 'bleu'])} ${libre()}, ${libre()}`, `${uno(['beqz', 'bnez', 'blez', 'bgez', 'bltz', 'bgtz'])} ${libre()}`])}, d${n}\n${uno(f)()}\n${uno(['', `j e${n}`])}\nd${n}: ${uno(f)()}\ne${n}:`;
    return uno(f)();
  }).join('\n');
  return `.data\n.byte ${entre(-128, 255)}\n.align 2\nlista: .word ${lista.join(', ')}\ntexto: .asciz "Hola #${entre(1, 99)}\\n"\n.text\nla s0, lista\n${bloque(0)}
li a7, 64\nli a0, 1\nla a1, texto\nli a2, ${entre(1, 8)}\necall\nj fin
f1:\naddi sp, sp, -16\nsw ra, 12(sp)\nsw a0, 0(sp)\ncall f2\nlw a1, 0(sp)\nlw ra, 12(sp)\naddi sp, sp, 16\nret\nf2: ${uno(f.slice(0, 5))()}\nret\nfin:\n`;
};

async function principal() {
  let mal = 0;
  let instrucciones = 0;
  let avisos = 0;
  let estrictos = 0;
  const hechas = {};
  const tareas = programas.map(([nombre, codigo, entradas, opciones]) => async () => {
    if (masEstricto(nombre) && riscv.correr(codigo, entradas, opciones).error) { hechas[nombre] = null; estrictos++; return; }
    const r = await comparar(codigo, entradas, opciones);
    hechas[nombre] = r.referencia;
    if (r.mal) { mal++; console.error(`✗ ${nombre}: ${JSON.stringify(riscv.correr(codigo, entradas, opciones).error)}\n${codigo}`); }
  });
  for (let i = 0; i < cuantos; i++) {
    const entradas = Object.fromEntries([1, 2, 3, 4].map(() => [uno(real.LIBRES), entre(-2147483648, 2147483647)]));
    const codigo = i % 2 ? conSaltos() : Array.from({ length: 60 }, linea).join('\n');
    const enNumeros = i % 2 ? null : riscv.ensamblar(codigo).map((p) => `.word 0x${riscv.hex(p.codigo)}`).join('\n');
    tareas.push(async () => {
      const r = riscv.correr(codigo, entradas);
      instrucciones += r.hechas;
      if (r.error) avisos++;
      if ((await comparar(codigo, entradas)).mal || (enNumeros && (await comparar(enNumeros, entradas)).mal)) { mal++; console.error(`✗ al azar ${i} ${JSON.stringify(r.error)}\n${codigo}`); }
    });
  }
  await enParalelo(tareas);
  const referencia = Object.fromEntries(programas.map(([nombre]) => [nombre, hechas[nombre]]));
  const lineas = Object.entries(referencia).map(([n, r]) => `${JSON.stringify(n)}: ${JSON.stringify(r)}`); // una por programa
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n${lineas.join(',\n')}\n}\n`);
  console.log(`${programas.length} programas del curso (${estrictos} dan un aviso) y ${cuantos} al azar (${instrucciones} instrucciones, ${avisos} con aviso), comparados con GNU as y qemu: ${mal} distintos.`);
  process.exitCode = mal ? 1 : 0;
}
principal();
