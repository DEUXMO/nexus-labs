'use strict';

const assert = require('assert');
const { evaluar, informe, leer, niveles, programas, resumen, riscv, soluciones } = require('./cargar.cjs');

let retos = 0;
let errores = 0;
for (const nivel of niveles) {
  assert.strictEqual(nivel.retos.length, 12, `${nivel.id}: un nivel tiene 12 retos`);
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    assert(s && s.mal.length > 0, `${reto.id}: faltan su solución o sus errores típicos`);
    const bien = evaluar(reto.comprobar, s.solucion, riscv.correr);
    assert(bien.aprobado && bien.pasos.length, `${reto.id}: la solución no aprueba (${bien.mensaje})`);
    for (const codigo of [reto.inicial, ...s.mal]) {
      const r = evaluar(reto.comprobar, codigo, riscv.correr);
      assert(!r.aprobado, `${reto.id}: aprueba sin estar bien:\n${codigo}`);
      assert(r.mensaje, `${reto.id}: no explica qué pasa:\n${codigo}`);
      if (process.argv.includes('-v')) console.log(`${reto.id} ${JSON.stringify(codigo)}\n    ${r.linea || ''} ${r.mensaje}`);
      errores++;
    }
    retos++;
  }
}

// Mismos números y mismos resultados que las herramientas de verdad (referencia.json lo escribe comparar.cjs).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'ensamblador', 'referencia.json'));
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo, entradas, opciones] of programas) {
  const r = riscv.correr(codigo, entradas, opciones);
  const real = referencia[nombre];
  if (!real) { assert(r.error, `${nombre}: debería dar un aviso`); continue; }
  assert(!r.error, `${nombre}: ${r.error && r.error.mensaje}`);
  assert.deepStrictEqual(resumen(r), real, nombre);
}

// La guía rápida solo enseña órdenes que funcionan, y los números de la derecha van línea a línea.
const guia = leer('internal', 'web', 'guias.go').split('\t"asm": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", (?:`([^`]*)`|("(?:[^"\\]|\\.)*"))\}/g)].map((m) => m[1] || JSON.parse(m[2]));
assert(lineas.length >= 18, 'guía rápida de ensamblador demasiado corta');
for (const l of lineas) assert(!riscv.correr(l).error, `guía rápida: «${l}» no funciona`);
assert.deepStrictEqual(riscv.codigos('li a0, 5\n\n# nota\nli a0\nli a1, 70000'), ['00500513', '', '', '', '000115b7 17058593']);
const r = riscv.correr('add a2, a0, a1', { a0: 1, a1: 2 });
assert(informe(r, { a0: 1, a1: 2 }, riscv.hex).join('\n').includes('  a2 = 3'));

for (const codigo of ['bucle: j bucle', 'f: addi sp, sp, -16\nsw ra, 0(sp)\ncall f', '.data\na: .space 999999', 'ret', 'lw a0, 0(zero)', 'li a7, 64\nli a0, 1\nli a2, 999999\necall',
  '.data\na: .asciz "x"\n.text\nb: li a7, 64\nli a0, 1\nla a1, a\nli a2, 1\necall\nj b', 'toString: j toString', 'li a0, 1\n'.repeat(20000), '__proto__ a0, a1', 'constructor', 'li __proto__, 1', '.word 0xffffffff', '.word 0x0000006f']) {
  assert(riscv.correr(codigo).error, `debería dar un aviso: ${codigo.slice(0, 30)}`);
}
assert.strictEqual(Object.keys(Object.prototype).length, 0, 'el simulador no toca Object.prototype');

console.log(`ENSAMBLADOR OK: ${retos} retos aprueban con su solución, ${errores} respuestas sin terminar o con errores típicos se explican y ${programas.length} programas dan lo mismo que GNU as y qemu.`);
