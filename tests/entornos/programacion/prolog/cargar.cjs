'use strict';

// Carga el simulador y el comprobador de Prolog tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'prolog', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const { correr } = pieza('motor.js');
const { evaluar } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'pro').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'prolog', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.pro || t[''])) || '');

// Todos los programas del curso: [de dónde sale, código].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, texto(reto.ejemplo)], [`${reto.id} inicial`, texto(reto.inicial)], [`${reto.id} solución`, s.solucion]);
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
  }
}
// Aquí el motor es más estricto a propósito: SWI-Prolog guarda `dulce(X) := fruta(X)` como un hecho raro y no avisa.
const masEstricto = new Set(['PRO-1.3.1 error 6']);

module.exports = {
  masEstricto,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Las respuestas del motor, con el mismo aspecto que real.pl: «?» separa las preguntas.
  simular(codigo) {
    const r = correr(codigo);
    if (!r.preparado) return 'NO SE LEE';
    return r.lineas.map((l) => (l.startsWith('?- ') ? '?' : l)).concat(r.error ? 'ERROR' : []).join('\n');
  },
};
