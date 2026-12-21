'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'web');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'web');

vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, 'comprobar.js'), 'utf8'), { filename: 'comprobar.js' });
assert(global.WebComprobar, 'WebComprobar no quedó expuesto');
assert.strictEqual(global.WebComprobar.contar(), 12, 'Se esperaban 12 validadores WEB-1..3');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;
let totalTrampas = 0;

for (let n = 1; n <= 3; n++) {
  const nivel = JSON.parse(fs.readFileSync(path.join(dirContenido, `WEB-${n}.json`), 'utf8'));
  assert.strictEqual(nivel.id, `WEB-${n}`);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'web');
    const sol = soluciones[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);

    const resInit = global.WebComprobar.validar(reto.id, reto.inicial || {});
    assert.strictEqual(resInit.ok, false, `${reto.id}: estado inicial aprobó (${resInit.msg})`);

    const merged = Object.assign({}, reto.inicial || {}, sol.files || {});
    const resSol = global.WebComprobar.validar(reto.id, merged);
    assert.strictEqual(resSol.ok, true, `${reto.id}: solución oficial falló (${resSol.msg})`);

    for (const trampa of sol.bad || []) {
      totalTrampas++;
      const badFiles = Object.assign({}, reto.inicial || {}, trampa);
      const resBad = global.WebComprobar.validar(reto.id, badFiles);
      assert.strictEqual(resBad.ok, false, `${reto.id}: trampa aprobó (${JSON.stringify(trampa)})`);
    }
  }
}

console.log(`Web OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalTrampas} trampas rechazadas).`);
