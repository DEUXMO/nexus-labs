'use strict';

// Carga el motor y el comprobador de TypeScript tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (...nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'typescript', ...nombre)}\n})`, { filename: nombre.join('/') })(m);
  return m.exports;
};
const { fabrica, formatear } = pieza('motor.js');
const { evaluar, conFormato } = pieza('comprobar.js');
conFormato(formatear);
const motor = fabrica(pieza('typescript-6.0.3', 'typescript.js'), pieza('typescript-6.0.3', 'lib.js'));

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'ts').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'typescript', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.ts || t[''])) || '');

// Todos los programas del curso: [de dónde sale, código].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, texto(reto.ejemplo)], [`${reto.id} inicial`, texto(reto.inicial)], [`${reto.id} solución`, s.solucion]);
    (s.otras || []).forEach((m, i) => programas.push([`${reto.id} otra ${i + 1}`, m]));
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
    // Las líneas que el comprobador añade detrás del programa: unas las tiene que rechazar y otras no.
    reto.comprobar.casos.forEach((c, i) => {
      if (c.rechaza || c.acepta) programas.push([`${reto.id} caso ${i + 1}`, `${s.solucion}\n${c.rechaza || c.acepta}\n`]);
    });
  }
}

module.exports = {
  raiz, leer, motor, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que muestra el motor, o el primer aviso del compilador («TS2322, línea 1»), o «se detiene».
  simular(codigo) {
    const r = motor.correr(codigo);
    const aviso = r.error && /^TS\d+/.exec(r.error.original);
    return aviso ? `${aviso[0]}, línea ${r.error.linea}` : r.error ? 'se detiene' : r.texto;
  },
};
