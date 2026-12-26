'use strict';

// Carga el simulador y el comprobador de Fortran tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'fortran', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const { correr } = pieza('motor.js');
const { evaluar } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'ftn').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'fortran', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.ftn || t[''])) || '');

// Todos los programas del curso: [de dónde sale, código, caso]. Con un caso del comprobador, el programa se ejecuta
// con esos valores o con esas líneas en lugar de las suyas.
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, texto(reto.ejemplo)], [`${reto.id} inicial`, texto(reto.inicial)], [`${reto.id} solución`, s.solucion]);
    (s.otras || []).forEach((m, i) => programas.push([`${reto.id} otra ${i + 1}`, m]));
    s.mal.forEach((m, i) => programas.push([`${reto.id} error ${i + 1}`, m]));
    reto.comprobar.casos.forEach((c, i) => {
      if (c.prueba || c.entradas) programas.push([`${reto.id} caso ${i + 1}`, s.solucion, c]);
    });
  }
}

// El mismo caso, escrito como un programa entero para el compilador de verdad.
function entero(codigo, caso) {
  if (!caso) return codigo;
  let lineas = codigo.split('\n');
  for (const [nombre, valor] of Object.entries(caso.entradas || {})) {
    const decimales = [].concat(valor).some((v) => !Number.isInteger(v));
    const dato = (v) => (typeof v === 'string' ? `'${v}'` : decimales ? v.toFixed(4) : String(v));
    const nuevo = Array.isArray(valor) ? `[${valor.map(dato).join(', ')}]` : dato(valor);
    const antes = new RegExp(`(::.*\\b${nombre}(?:\\(\\d+\\))?\\s*=\\s*)(\\[[^\\]]*\\]|'[^']*'|[^,\\s]+)`, 'i');
    let hecho = false;
    lineas = lineas.map((l) => (hecho || !antes.test(l) ? l : ((hecho = true), l.replace(antes, (_, a) => a + nuevo))));
    if (!hecho) throw new Error(`no encuentro dónde se da valor a ${nombre}`);
  }
  if (caso.prueba) {
    const { de, a } = correr(codigo).tramo;
    lineas.splice(de - 1, a - de, 'block', ...caso.prueba.split('\n'), 'end block');
  }
  return lineas.join('\n');
}

// Aquí el motor es más estricto a propósito: se detiene y lo explica.
const masEstricto = new Set([
  // Una variable sin valor o un sitio que no existe: gfortran sigue con lo que hubiera en la memoria.
  'FTN-1.1.1 error 3', 'FTN-1.2.3 error 5', 'FTN-1.4.3 error 7', 'FTN-2.3.3 error 7', 'FTN-3.2.3 error 7',
  'FTN-3.4.1 error 4', 'FTN-5.2.3 error 3', 'FTN-5.4.2 error 1', 'FTN-5.4.3 error 3', 'FTN-6.1.3 error 3',
  'FTN-6.2.1 error 5', 'FTN-6.2.3 error 2', 'FTN-6.2.3 error 4', 'FTN-7.1.1 error 6', 'FTN-7.3.1 error 6',
  'FTN-7.3.2 error 4', 'FTN-7.4.1 error 4', 'FTN-8.1.1 error 4', 'FTN-8.2.3 error 1', 'FTN-8.3.1 error 6',
  'FTN-8.4.3 error 7', 'FTN-3.4.3 error 4',
  // Guardar verdadero o falso en un entero, `float`, el mayor de unos textos y mostrar una ficha entera con formato.
  'FTN-5.1.3 error 3', 'FTN-4.2.2 error 4', 'FTN-4.3.3 error 7', 'FTN-7.2.1 error 7',
]);

module.exports = {
  entero,
  masEstricto,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([, codigo]) => codigo.trim() !== ''),
  // Lo que muestra el motor, o null si el programa no compila o se detiene.
  simular(codigo, caso) {
    const r = caso ? correr(codigo, caso.entradas, caso) : correr(codigo);
    return r.error ? null : r.texto.replace(/ +$/gm, '');
  },
};
