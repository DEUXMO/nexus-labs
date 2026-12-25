'use strict';

// Carga el ensamblador, el procesador y el comprobador de RISC-V tal como los usa la página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const pieza = (nombre) => {
  const m = { exports: {} };
  vm.runInThisContext(`(function (module) {${leer('internal', 'web', 'static', 'entornos', 'programacion', 'lenguajes', 'ensamblador', nombre)}\n})`, { filename: nombre })(m);
  return m.exports;
};
const riscv = pieza('motor.js');
const { evaluar, informe } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'asm').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'ensamblador', 'soluciones.json'));

// Todos los programas del curso: [de dónde sale, código, registros que ya traen un valor].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, reto.ejemplo, {}]);
    reto.comprobar.casos.forEach((c, i) => {
      [['inicial', reto.inicial], ['solución', s.solucion], ...s.mal.map((m, k) => [`error ${k + 1}`, m])]
        .forEach(([q, codigo]) => { if (codigo.trim()) programas.push([`${reto.id} ${q}, caso ${i + 1}`, codigo, c.entradas || {}]); });
    });
  }
}
// Aquí el editor es más estricto a propósito: GNU as lee «a0 = 7» como una constante que no hace nada, y
// cambia «add» por «addi» sin decirlo. A quien empieza se le explica.
const masEstricto = (nombre) => /^ASM-1\.(1\.1 error 4|2\.1 error 3),/.test(nombre);

module.exports = { masEstricto, leer, riscv, evaluar, informe, niveles, soluciones, programas };
