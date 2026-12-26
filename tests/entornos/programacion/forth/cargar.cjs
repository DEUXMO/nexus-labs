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
    (s.otras || []).forEach((m, i) => programas.push([`${reto.id} otra ${i + 1}`, m]));
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
    // Cada caso del comprobador, escrito detrás de la solución.
    reto.comprobar.casos.forEach((c, i) => {
      const linea = c.prueba || (c.llama && [...(c.pila || []), c.llama].join(' '));
      if (linea) programas.push([`${reto.id} caso ${i + 1}`, `${s.solucion}\n${linea}`]);
    });
  }
}
// Aquí el motor es más estricto a propósito: se detiene y lo explica, y gforth sigue con lo que haya.
const masEstricto = new Map([
  // Leer o escribir fuera de una lista: gforth da lo que encuentre en ese sitio de la memoria.
  'FOR-4.1.1 error 1', 'FOR-4.1.1 error 3', 'FOR-4.2.1 error 6', 'FOR-4.2.2 inicial', 'FOR-4.2.2 error 2',
  'FOR-4.4.2 inicial', 'FOR-4.4.2 error 1', 'FOR-4.4.2 error 2', 'FOR-4.4.2 error 4', 'FOR-4.4.2 error 5',
  'FOR-7.1.1 error 2', 'FOR-7.1.2 error 2', 'FOR-7.1.3 error 3', 'FOR-7.2.1 error 2', 'FOR-7.2.1 error 5',
  'FOR-7.2.3 error 3', 'FOR-7.2.3 error 5',
  // Leer una letra con `@`, o fuera del texto. gforth muestra solo el último byte.
  'FOR-5.3.1 error 1', 'FOR-5.3.1 error 5', 'FOR-5.3.1 error 7', 'FOR-5.3.2 inicial', 'FOR-5.3.2 error 4',
  'FOR-5.3.3 error 6',
  // Sacar de la otra pila lo que no se guardó.
  'FOR-6.2.3 error 3', 'FOR-6.2.3 error 5', 'FOR-6.3.2 error 1',
  // Un texto sin su comilla, `for`, un `of` sin `endof`, `char` dentro de una palabra y un número con decimales.
  'FOR-1.1.3 error 4', 'FOR-2.1.1 error 8', 'FOR-6.1.1 error 1', 'FOR-6.1.3 error 3', 'FOR-7.4.1 error 6',
].map((nombre) => [nombre, 'ERROR']));
// La dirección multiplicada por 3 no se reconoce como dirección.
masEstricto.set('FOR-7.1.1 error 1', '700392 |');

// Las direcciones de memoria cambian de un Forth a otro: aquí todas se escriben igual.
function parejo(s) {
  return s.replace(/-?\b\d{13,}\b/g, 'DIR');
}

module.exports = {
  parejo,
  masEstricto,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que enseña el motor, con el mismo aspecto que comparar.cjs saca de gforth: el texto, la pila y si hubo error.
  simular(codigo) {
    const r = correr(codigo);
    return r.error ? 'ERROR' : parejo(`${r.texto}|${r.pila.map((n, i) => (r.vista[i] === String(n) ? n : 'DIR')).join(' ')}`.replace(/\b100\d{3}\b/g, 'DIR'));
  },
};
