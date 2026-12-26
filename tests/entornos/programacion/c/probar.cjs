'use strict';

const assert = require('assert');
const { correr, evaluar, leer, masEstricto, niveles, programas, simular, soluciones, texto } = require('./cargar.cjs');

let retos = 0;
let errores = 0;
for (const nivel of niveles) {
  assert.strictEqual(nivel.retos.length, 12, `${nivel.id}: un nivel tiene 12 retos`);
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    assert(s && s.mal.length > 0, `${reto.id}: faltan su solución o sus errores típicos`);
    const bien = evaluar(reto.comprobar, s.solucion, correr);
    assert(bien.aprobado, `${reto.id}: la solución no aprueba (${bien.mensaje})`);
    const inicial = evaluar(reto.comprobar, texto(reto.inicial), correr);
    assert(!inicial.aprobado && inicial.mensaje, `${reto.id}: lo inicial aprueba solo o no explica nada`);
    for (const m of s.mal) {
      const r = evaluar(reto.comprobar, m, correr);
      assert(!r.aprobado, `${reto.id}: un error típico aprueba:\n${m}`);
      assert(r.mensaje, `${reto.id}: un error típico no explica qué pasa:\n${m}`);
      errores++;
    }
    retos++;
  }
}

// El motor muestra lo mismo que gcc (referencia.json lo escribe comparar.cjs con el compilador de verdad).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'c', 'referencia.json')).programas;
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo] of programas) {
  assert.strictEqual(simular(codigo), masEstricto.has(nombre) ? null : referencia[nombre], `${nombre}: no coincide con gcc`);
}

const programa = (cuerpo) => `#include <stdio.h>\nint main(void) {\n${cuerpo}\n    return 0;\n}\n`;

// La guía rápida solo enseña líneas que funcionan.
const guia = leer('internal', 'web', 'guias.go').split('\t"c": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", (?:`([^`]*)`|("(?:[^"\\]|\\.)*"))\}/g)].map((m) => m[1] || JSON.parse(m[2]));
assert.strictEqual(lineas.length, guia.split('\n').filter((l) => l.trim().startsWith('{"')).length, 'guía rápida de C: hay una fila que esta prueba no lee');
assert(lineas.length >= 6, 'guía rápida de C demasiado corta');
// Unas van encima de main; las que crean una variable acompañan a las demás.
const encima = (x) => /^(typedef|\w+ \w+\(.*\{\n)/.test(x);
const crean = (x) => !encima(x) && /^(int|double|char|Producto) [^\n]*$/.test(x);
for (const l of lineas) {
  const cuerpo = [...lineas.filter(crean), encima(l) || crean(l) ? '' : l].join('\n');
  const r = correr(programa(cuerpo).replace('int main', () => `#include <string.h>\n#include <stdlib.h>\n${lineas.filter(encima).join('\n')}\nint main`));
  assert(!r.error, `guía rápida: «${l}» no funciona: ${r.error && r.error.mensaje}`);
}

// Lo que el motor aún no sabe se dice, y un programa enorme o enredado se rechaza enseguida.
for (const [nombre, codigo] of [
  ['ciclo', programa('    while (1) { }')],
  ['texto enorme', programa(`    printf("${'a'.repeat(300000)}");`)],
  ['relleno enorme', programa('    printf("%999999999d", 1);')],
  ['paréntesis', programa(`    int a = ${'('.repeat(20000)}1${')'.repeat(20000)};`)],
  ['signos', programa(`    int a = ${'!'.repeat(20000)}1;`)],
  ['bloques', programa('{'.repeat(20000) + '}'.repeat(20000))],
  ['condiciones', programa(`    int a = 1;\n    ${'if (a) '.repeat(6000)}a = 2;`)],
  ['ciclo que muestra', programa('    while (1) { printf("a\\n"); }')],
  ['sin fin', programa('    for (;;) { }').replace('int main', 'int f(int n) {\n    return f(n + 1);\n}\n\nint main').replace('for (;;) { }', 'f(1);')],
  ['mucha memoria', programa('    for (int i = 0; i < 100000; i++) { malloc(1000000); }').replace('<stdio.h>', '<stdio.h>\n#include <stdlib.h>')],
  ['lista enorme', programa('    int a[1000000000];\n    a[0] = 1;')],
  ['tipos enredados', programa(`    int ${'*'.repeat(20000)}p;`)],
  ['corchetes', programa(`    int a${'[2]'.repeat(5000)};`)],
  ['número que no cabe', programa('    int a = 2147483647;\n    a = a + 1;')],
]) {
  const t0 = Date.now();
  const r = correr(codigo);
  assert(r.error && r.error.mensaje, `${nombre}: debería explicar el problema`);
  assert(Date.now() - t0 < 2000, `${nombre}: tarda demasiado en responder`);
}
for (const nombre of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
  const r = correr(programa(`    int ${nombre} = 1;\n    printf("%d\\n", ${nombre});`));
  assert.strictEqual(r.texto, '1\n', `una variable puede llamarse ${nombre}: ${r.error && r.error.mensaje}`);
}
assert.strictEqual(({}).polluted, undefined);
assert.strictEqual(Object.keys(Object.prototype).length, 0, 'el motor no toca Object.prototype');

console.log(`C OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas muestran lo mismo que gcc.`);
