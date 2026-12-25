'use strict';

const assert = require('assert');
const { correr, evaluar, leer, niveles, programas, simular, soluciones, texto } = require('./cargar.cjs');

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

// El motor muestra lo mismo que gfortran (referencia.json lo escribe comparar.cjs con el compilador de verdad).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'fortran', 'referencia.json')).programas;
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo] of programas) {
  assert.strictEqual(simular(codigo), referencia[nombre], `${nombre}: no coincide con gfortran`);
}

const programa = (cuerpo) => `program prueba\nimplicit none\ninteger :: i, n = 3\nreal :: x = 2.5, v(3) = [1.0, 2.0, 3.0]\n${cuerpo}\nend program prueba\n`;

// La guía rápida solo enseña líneas que funcionan.
const guia = leer('internal', 'web', 'guias.go').split('\t"ftn": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", `([^`]*)`\}/g)].map((m) => m[1]);
assert(lineas.length >= 6, 'guía rápida de Fortran demasiado corta');
const crean = /::/;
for (const l of lineas) {
  const cuerpo = /^program/.test(l) ? null : [...lineas.filter((x) => crean.test(x) && x !== l), l].join('\n');
  const r = correr(cuerpo === null ? l : `program guia\nimplicit none\ninteger :: i\n${cuerpo.split(/; /).join('\n')}\nend program guia\n`);
  assert(!r.error, `guía rápida: «${l}» no funciona: ${r.error && r.error.mensaje}`);
}

// Si lo que falla es la pantalla, el aula recibe lo mostrado y lo esperado, sin ceros de más.
assert.deepStrictEqual(evaluar({ casos: [{ salida: ['Total: 3'] }] }, programa("print *, 'Total:', x"), correr).comparar, { tuyo: 'Total: 2.5', esperado: 'Total: 3' });

// Un ciclo sin final, demasiado texto o un programa enorme se detienen y se explican enseguida.
for (const [nombre, codigo] of [
  ['ciclo sin final', programa('do\n  i = 1\nend do')],
  ['ciclo larguísimo', programa('do i = 1, 2000000000\n  n = 1\nend do')],
  ['demasiado texto', programa('do i = 1, 100000\n  print *, i\nend do')],
  ['programa enorme', programa(`print *, '${'a'.repeat(300000)}'`)],
  ['paréntesis', programa(`n = ${'('.repeat(20000)}1${')'.repeat(20000)}`)],
  ['negaciones', programa(`if (${'.not. '.repeat(9000)}.true.) n = 1`)],
  ['exponentes', programa(`x = ${'2.0**'.repeat(9000)}1.0`)],
  ['bloques', programa('do\n'.repeat(9000) + 'end do\n'.repeat(9000))],
  ['formato enorme', programa(`print '(${'('.repeat(3000)}i5${')'.repeat(3000)})', 1`)],
  ['ancho enorme', programa("print '(i999999999)', 1")],
  ['listas y listas', programa('do i = 1, 900000\n  v = v * 1.0 + v * 1.0 + v * 1.0\nend do')],
  ['número que no cabe', programa('n = 2147483647\nn = n + 1')],
  ['lista enorme', 'program p\nreal :: v(99999999)\nend program p\n'],
]) {
  const t0 = Date.now();
  const r = correr(codigo);
  assert(r.error && r.error.mensaje, `${nombre}: debería explicar el problema`);
  assert(Date.now() - t0 < 3000, `${nombre}: tarda demasiado en responder`);
}
for (const nombre of ['constructor', 'tostring', 'hasownproperty', 'valueof']) {
  const r = correr(`program p\nimplicit none\ninteger :: ${nombre} = 1\nprint *, ${nombre}\nend program p\n`);
  assert.strictEqual(r.texto.trim(), '1', `una variable puede llamarse ${nombre}: ${r.error && r.error.mensaje}`);
}

console.log(`Fortran OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas muestran lo mismo que gfortran.`);
