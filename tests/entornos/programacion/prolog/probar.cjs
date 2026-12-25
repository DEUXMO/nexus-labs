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

// El motor contesta lo mismo que SWI-Prolog (referencia.json lo escribe comparar.cjs con el Prolog de verdad).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'prolog', 'referencia.json')).programas;
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo] of programas) {
  assert.strictEqual(simular(codigo), masEstricto.has(nombre) ? 'NO SE LEE' : referencia[nombre], `${nombre}: no coincide con SWI-Prolog`);
}

// La guía rápida solo enseña líneas que funcionan.
const guia = leer('internal', 'web', 'guias.go').split('\t"pro": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", `([^`]*)`\}/g)].map((m) => m[1]);
assert(lineas.length >= 6, 'guía rápida de Prolog demasiado corta');
const hechos = lineas.filter((l) => !/^[?%]/.test(l));
for (const l of lineas) {
  const r = correr([...hechos.filter((x) => x !== l), l].join('\n'));
  assert(!r.error, `guía rápida: «${l}» no funciona: ${r.error && r.error.mensaje}`);
  if (l.startsWith('?-')) assert(!r.lineas.includes('false'), `guía rápida: «${l}» contesta false`);
}

// Una búsqueda sin fin, demasiadas respuestas o un programa enorme se detienen y se explican.
for (const [nombre, codigo] of [
  ['regla sin fin', 'a(X) :- a(X).\n?- a(1).'],
  ['regla que crece', 'a(X) :- a(f(X)).\n?- a(1).'],
  ['a la izquierda', 'b(X, Z) :- b(X, Y), b(Y, Z).\n?- b(1, 2).'],
  ['término circular', '?- X = f(X), Y = f(Y), X = Y.'],
  ['cuenta sin fin', '?- between(1, 100000000, X), X < 0.'],
  ['texto enorme', `a('${'a'.repeat(300000)}').`],
  ['paréntesis', `a(${'('.repeat(20000)}1${')'.repeat(20000)}).`],
  ['signos', `?- X = ${'- '.repeat(20000)}1.`],
]) {
  const t0 = Date.now();
  const r = correr(codigo);
  assert(r.error && r.error.mensaje, `${nombre}: debería explicar el problema`);
  assert(Date.now() - t0 < 4000, `${nombre}: tarda demasiado en responder`);
}
assert.strictEqual(correr('?- between(1, 1000, X).').lineas.length, 32, 'una pregunta enseña como mucho 30 respuestas');
for (const nombre of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
  const n = nombre.startsWith('_') ? `'${nombre}'` : nombre;
  assert.strictEqual(correr(`${n}(a).\n?- ${n}(X).`).lineas[1], 'X = a', `un hecho puede llamarse ${nombre}`);
}
assert.strictEqual(Object.keys(Object.prototype).length, 0, 'el motor no toca Object.prototype');

console.log(`Prolog OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas contestan lo mismo que SWI-Prolog.`);
