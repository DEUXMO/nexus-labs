'use strict';

// Carga el simulador y el comprobador de Lua tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'lua', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const { hacerCorrer, fabrica } = pieza('motor.js');
// Wasmoon se carga a mano porque el package.json del proyecto trata los .js como módulos.
const carpeta = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'lua', 'wasmoon-1.16.0');
const wasmoon = {};
vm.runInThisContext(`(function (exports, module, require, __filename, __dirname) {${fs.readFileSync(path.join(carpeta, 'wasmoon.js'), 'utf8')}\n})`, { filename: 'wasmoon.js', importModuleDynamically: vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER })(
  wasmoon, { exports: wasmoon }, require, path.join(carpeta, 'wasmoon.js'), carpeta);
const correr = hacerCorrer(fabrica(wasmoon, path.join(carpeta, 'glue.wasm')));
const { evaluar } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'lua').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'lua', 'soluciones.json'));

const texto = (t) => (typeof t === 'string' ? t : (t && (t.lua || t[''])) || '');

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
// Programas que recorren una tabla con «pairs» sin ordenarla: lo que muestran cambia de una vez a otra.
const sinOrden = new Set(['LUA-6.2.3 error 1']);
// Una tabla mostrada con print sale con su dirección en la memoria, que también cambia. Y un ciclo sin final se
// corta en un sitio distinto cada vez: de esos basta con el principio.
const parejo = (t) => (t.length > 2000 ? `${t.slice(0, 200)}…` : t).replace(/\btable: 0x[0-9a-f]+/g, 'table: …');
module.exports = {
  parejo,
  raiz, leer, correr, evaluar, niveles, soluciones, texto,
  programas: programas.filter(([nombre, codigo]) => codigo.trim() !== '' && !sinOrden.has(nombre)),
  // Lo que muestra el motor y si termina bien.
  async simular(codigo) {
    const r = await correr(codigo);
    return { bien: !r.error, texto: parejo(r.texto) };
  },
};
