'use strict';

// Compara el ensamblador y el procesador de la página con los de verdad (GNU as y qemu-riscv32) en todos los
// programas del curso y en otros creados al azar. Guarda lo de los programas del curso en referencia.json,
// que es lo que usa probar.cjs (la CI no tiene esas herramientas).
// Se pasa a mano: node tests/entornos/programacion/ensamblador/comparar.cjs [semilla] [cuántos al azar]
const fs = require('fs');
const path = require('path');
const real = require('./real.cjs');
const { masEstricto, programas, riscv } = require('./cargar.cjs');

const distinto = (codigo, entradas) => {
  const a = real(codigo, entradas);
  const b = riscv.correr(codigo, entradas);
  // Un número que no es una instrucción se ensambla igual, pero al procesador de verdad lo detiene.
  if (!a || !a.registros) return { referencia: null, mal: !b.error };
  const codigos = b.programa.map((p) => p.codigo);
  return {
    referencia: { codigos: a.codigos.map(riscv.hex), registros: Object.fromEntries(Object.entries(a.registros).filter(([, v]) => v !== 0)) },
    mal: !!b.error || String(codigos) !== String(a.codigos) || real.LIBRES.some((n) => a.registros[n] !== b.registros[n]),
  };
};

let mal = 0;
const referencia = {};
for (const [nombre, codigo, entradas] of programas) {
  if (masEstricto(nombre)) { referencia[nombre] = null; continue; }
  const r = distinto(codigo, entradas);
  referencia[nombre] = r.referencia;
  if (r.mal) { mal++; console.error(`✗ ${nombre}:\n${codigo}`); }
}
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);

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
let instrucciones = 0;
for (let i = 0; i < cuantos; i++) {
  const entradas = Object.fromEntries([1, 2, 3, 4].map(() => [uno(real.LIBRES), entre(-2147483648, 2147483647)]));
  const codigo = Array.from({ length: 60 }, linea).join('\n');
  const enNumeros = riscv.ensamblar(codigo).map((p) => `.word 0x${riscv.hex(p.codigo)}`);
  instrucciones += enNumeros.length;
  if (distinto(codigo, entradas).mal || distinto(enNumeros.join('\n'), entradas).mal) { mal++; console.error(`✗ al azar ${i}`); }
}
console.log(`${programas.length} programas del curso y ${cuantos} al azar (${instrucciones} instrucciones), comparados con GNU as y qemu: ${mal} distintos.`);
process.exitCode = mal ? 1 : 0;
