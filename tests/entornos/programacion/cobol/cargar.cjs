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
const { evaluar, disco } = pieza('comprobar.js');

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
  'COB-4.2.1 error 4',
  // Un punto detrás de EVALUATE, y un signo suelto en un WHEN que ya tiene su dato.
  'COB-5.1.1 error 2', 'COB-5.2.1 error 5',
  // Un dato sin PIC, y dos datos con el mismo nombre en el mismo grupo.
  'COB-6.1.1 error 4', 'COB-6.1.3 error 5',
  // Un número que en realidad guarda letras o espacios: cobc sigue y muestra cualquier cosa.
  'COB-6.2.2 inicial', 'COB-6.2.2 error 2', 'COB-6.4.2 inicial', 'COB-7.4.2 inicial', 'COB-7.4.2 error 1',
  'COB-8.1.3 error 2', 'COB-8.1.3 error 3',
  // Sacar un número de un dato para mostrar.
  'COB-6.3.1 error 3',
  // Una tabla que no cabe en el texto que redefine, y una casilla que no existe: cobc lee la memoria de al lado.
  'COB-7.1.3 error 4', 'COB-7.2.2 inicial', 'COB-7.2.2 error 2', 'COB-7.2.2 error 3', 'COB-7.3.3 error 3',
  'COB-7.4.2 error 3', 'COB-7.4.3 error 4', 'COB-7.4.3 error 5',
  // Un ciclo sin nada dentro: el estándar pide CONTINUE.
  'COB-7.3.3 error 5']);

module.exports = {
  masEstricto, disco,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que muestra el simulador, y detrás los archivos que escribe; o null si el programa no compila o se cae.
  simular(codigo, caso) {
    const r = correr(codigo, {}, disco(caso));
    if (r.error) return null;
    const escritos = Object.keys(r.archivos).sort().map((n) => `== ${n}\n${r.archivos[n].map((l) => `${l}\n`).join('')}`);
    return r.salida.map((l) => `${l}\n`).join('') + escritos.join('');
  },
};
