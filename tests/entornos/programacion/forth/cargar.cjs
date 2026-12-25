'use strict';

// Carga el simulador y el comprobador de Forth tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'forth', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const { correr } = pieza('motor.js');
const { evaluar } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'for').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'forth', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.for || t[''])) || '');

// Todos los programas del curso: [de dónde sale, código].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, texto(reto.ejemplo)], [`${reto.id} inicial`, texto(reto.inicial)], [`${reto.id} solución`, s.solucion]);
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
  }
}
// Aquí el motor es más estricto a propósito: gforth cierra solo, al final de la línea, un texto sin su comilla.
const masEstricto = new Set(['FOR-1.1.3 error 4']);

module.exports = {
  masEstricto,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que enseña el motor, con el mismo aspecto que comparar.cjs saca de gforth: el texto, la pila y si hubo error.
  simular(codigo) {
    const r = correr(codigo);
    return r.error ? 'ERROR' : `${r.texto}|${r.pila.join(' ')}`;
  },
};
