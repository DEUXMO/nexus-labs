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
const { evaluar, informe, opciones } = pieza('comprobar.js');

const niveles = JSON.parse(leer('internal', 'contenido', 'programacion', 'indice.json'))
  .variantes.find((v) => v.lenguaje === 'asm').niveles
  .map(({ id }) => JSON.parse(leer('internal', 'contenido', 'programacion', `${id}.json`)));
const soluciones = JSON.parse(leer('tests', 'entornos', 'programacion', 'ensamblador', 'soluciones.json'));

// Todos los programas del curso: [de dónde sale, código, registros que ya traen un valor, { datos, llama }].
const programas = [];
for (const nivel of niveles) {
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    programas.push([`${reto.id} ejemplo`, reto.ejemplo, {}, {}]);
    reto.comprobar.casos.forEach((c, i) => {
      [['inicial', reto.inicial], ['solución', s.solucion], ...s.mal.map((m, k) => [`error ${k + 1}`, m])]
        .forEach(([q, codigo]) => { if (codigo.trim()) programas.push([`${reto.id} ${q}, caso ${i + 1}`, codigo, c.entradas || {}, opciones(c)]); });
    });
  }
}
// Aquí el editor es más estricto a propósito, y a quien empieza se le explica: se sale de sus datos, lee un número
// en una dirección que no toca, da vueltas miles de millones de veces, pide un encargo que no existe… GNU y qemu
// siguen con cualquier valor. Solo puede pasar en lo que está sin terminar o mal: nunca en un ejemplo o una solución.
const masEstricto = (nombre) => /(inicial|error \d+),/.test(nombre);

// Lo que se compara con el procesador de verdad: los registros, los datos y lo que muestra el programa.
const resumen = (r) => ({
  codigos: r.programa.map((p) => riscv.hex(p.codigo)),
  registros: r.salio ? null : Object.fromEntries(Object.entries(r.registros).filter(([n, v]) => v !== (n === 'sp' ? riscv.PILA : 0))),
  datos: r.salio ? '' : Buffer.from(r.bytes).toString('hex'),
  texto: r.texto,
});

module.exports = { masEstricto, resumen, leer, riscv, evaluar, informe, niveles, soluciones, programas };
