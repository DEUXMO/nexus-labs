'use strict';

// Carga el simulador y el comprobador de COBOL tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'cobol', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const { correr } = pieza('motor.js');
const { evaluar } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'cob').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'cobol', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.cob || t[''])) || '');

// Todos los programas del curso: [de dónde sale, código].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, texto(reto.ejemplo)], [`${reto.id} inicial`, texto(reto.inicial)], [`${reto.id} solución`, s.solucion]);
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
  }
}
// Aquí el simulador es más estricto a propósito: cobc solo avisa de que se guarda un texto en un número y
// sigue, y a quien empieza le sirve más que se lo digan.
// En COB-2 también: a un dato para mostrar no se le da VALUE, no se copia de vuelta a un número ni se compara,
// y el punto se escribe con V solo en los datos de las cuentas. cobc lo acepta y el resultado confunde.
// La última pone «-$» delante, y GnuCOBOL 3.1.2 lo escribe mal.
const masEstricto = new Set(['COB-1.2.1 error 2', 'COB-2.1.1 error 3', 'COB-2.3.1 error 2', 'COB-2.3.1 error 5',
  'COB-2.3.1 error 7', 'COB-2.4.3 error 3', 'COB-2.4.3 error 5',
  // Un párrafo que se llama a sí mismo: el estándar no lo permite y en GnuCOBOL el programa se cae.
  'COB-4.2.1 error 4']);

module.exports = {
  masEstricto,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que muestra el simulador, o null si el programa no compila.
  simular(codigo) {
    const r = correr(codigo);
    return r.error ? null : r.salida.map((l) => `${l}\n`).join('');
  },
};
