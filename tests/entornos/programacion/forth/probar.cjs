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
    for (const o of s.otras || []) {
      const r = evaluar(reto.comprobar, o, correr);
      assert(r.aprobado, `${reto.id}: otra solución buena no aprueba (${r.mensaje}):\n${o}`);
    }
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

// El motor contesta lo mismo que gforth (referencia.json lo escribe comparar.cjs con el Forth de verdad).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'forth', 'referencia.json')).programas;
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo] of programas) {
  assert.strictEqual(simular(codigo), masEstricto.has(nombre) ? masEstricto.get(nombre) : referencia[nombre], `${nombre}: no coincide con gforth`);
}

// La guía rápida solo enseña líneas que funcionan.
const guia = leer('internal', 'web', 'guias.go').split('\t"for": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", (?:`([^`]*)`|("(?:[^"\\]|\\.)*"))\}/g)].map((m) => m[1] || JSON.parse(m[2]));
assert.strictEqual(lineas.length, guia.split('\n').filter((l) => l.trim().startsWith('{"')).length, 'guía rápida de Forth: hay una fila que esta prueba no lee');
assert(lineas.length >= 6, 'guía rápida de Forth demasiado corta');
for (const l of lineas) {
  const r = correr(l);
  assert(!r.error, `guía rápida: «${l}» no funciona: ${r.error && r.error.mensaje}`);
}

// Un programa enorme o que muestra demasiado se detiene y se explica.
const dobles = Array.from({ length: 40 }, (_, i) => `: p${i + 1} p${i} p${i} ;`).join('\n');
for (const [nombre, codigo] of [
  ['demasiados pasos', `: p0 ;\n${dobles}\np40`],
  ['demasiado texto', `: p0 ." hola" ;\n${dobles}\np40`],
  ['pila llena', `: p0 1 ;\n${dobles}\np40`],
  ['programa enorme', '1 '.repeat(50000)],
  ['nombre a medias', ':'],
  ['ciclo sin fin', ': a begin again ;\na'],
  ['ciclo al revés', ': a 0 5 do loop ;\na'],
  ['muchos ciclos', ': a 3000 0 do 3000 0 do 3000 0 do loop loop loop ;\na'],
  ['se llama sin parar', ': a recurse ;\na'],
  ['se llama y guarda', ': a >r recurse r> ;\n1 a'],
  ['demasiada memoria', 'create a 2000000000 allot'],
  ['borrar demasiado', 'create a 8 allot\na 2000000000 erase'],
  ['texto demasiado largo', 's" hola" drop 2000000000 type'],
  ['muchos espacios', '2000000000 spaces'],
  ['ancho enorme', '1 2000000000 .r'],
  ['número enorme', ': a 1 200 0 do 2 * loop ;\na .'],
  ['ejecutar cualquier cosa', '12345 execute'],
  ['guardar en cualquier sitio', '1 2 !'],
  ['cadena de palabras', `: q0 1 ;\n${Array.from({ length: 3500 }, (_, i) => `: q${i + 1} q${i} ;`).join('\n')}\nq3500 .`],
]) {
  const t0 = Date.now();
  const r = correr(codigo);
  assert(['cadena de palabras', 'número enorme'].includes(nombre) || (r.error && r.error.mensaje), `${nombre}: debería explicar el problema`);
  assert(Date.now() - t0 < 3000, `${nombre}: tarda demasiado en responder`);
}
for (const nombre of ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf']) {
  assert.strictEqual(correr(`: ${nombre} 7 ;\n${nombre} .`).texto, '7 ', `una palabra puede llamarse ${nombre}`);
  assert(correr(nombre).error, `${nombre} no existe hasta crearla`);
}
// Si lo que falla es la pantalla, el aula recibe lo mostrado y lo esperado.
assert.deepStrictEqual(evaluar({ casos: [{ salida: '1 2\n3' }] }, '1 . 2 . cr 4 .', correr).comparar, { tuyo: '1 2\n4', esperado: '1 2\n3' });
// Lo que enseña la columna de la derecha: la pila después de cada línea.
assert.deepStrictEqual(correr('5 3\n+ \\ suma\n\n: doble 2 * ;\ndoble .').porLinea, [['5', '3'], ['8'], null, null, []]);

console.log(`Forth OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas contestan lo mismo que gforth.`);
