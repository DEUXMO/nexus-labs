'use strict';

// Carga el simulador y el comprobador de C tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'c', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const { correr } = pieza('motor.js');
const { evaluar } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'c').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'c', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.c || t[''])) || '');

// Todos los programas del curso: [de dónde sale, código].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, texto(reto.ejemplo)], [`${reto.id} inicial`, texto(reto.inicial)], [`${reto.id} solución`, s.solucion]);
    (s.otras || []).forEach((o, i) => programas.push([`${reto.id} solución ${i + 2}`, o]));
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
  }
}
// Aquí el motor es más estricto a propósito: C deja pasar estos programas, y a quien empieza le sirve más que se lo digan.
const masEstricto = new Set([
  // Una línea que calcula, compara o mueve una dirección y no guarda nada.
  'C-1.2.2 error 3', 'C-6.2.1 error 2', 'C-6.3.2 inicial', 'C-7.4.3 error 6',
  // Textos comparados con «==» o con una letra, y listas comparadas enteras.
  'C-5.3.1 error 2', 'C-5.3.2 inicial', 'C-5.3.2 error 4', 'C-6.4.1 error 4', 'C-6.4.3 error 5', 'C-6.4.2 error 2',
  // «tabla[1, 2]», y una fila que no existe.
  'C-4.4.1 error 3', 'C-4.4.1 error 5',
  // Textos sin su final o sin valor: aquí se dice siempre, y en C depende de lo que haya al lado en la memoria.
  'C-5.1.2 inicial', 'C-5.1.2 error 1', 'C-5.1.2 error 2', 'C-5.1.2 error 4', 'C-5.1.2 error 5', 'C-5.2.3 error 1', 'C-5.3.3 error 2',
  'C-7.1.2 error 4', 'C-8.1.3 error 6', 'C-8.4.1 error 3',
  // Mostrar un texto que es NULL.
  'C-7.4.2 error 4',
]);

module.exports = {
  masEstricto,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que muestra el simulador, o null si el programa no compila.
  simular(codigo) {
    const r = correr(codigo);
    return r.error ? null : r.texto;
  },
};
