'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'sql');

for (const rel of ['sql-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, rel), 'utf8'), { filename: rel });
}
const SqlSim = global.SqlSim;
const SqlComprobar = global.SqlComprobar;
assert(SqlSim && SqlComprobar, 'SqlSim o SqlComprobar no quedaron expuestos');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
const ids = Object.keys(soluciones);
assert.equal(ids.length, 32, 'Se esperan exactamente 32 retos SQL');
assert.equal(SqlComprobar.total, 32, 'Se esperan 32 validadores en sql/comprobar.js');

// Verificar aislamiento contra claves peligrosas y límite básico.
const simProto = SqlSim.create();
const rProto = simProto.ejecutar("CREATE TABLE __proto__ (id INT);");
assert.equal(rProto.ok, false, 'Debe rechazar nombres de tabla reservados');
assert.equal(({}).id, undefined, 'No debe contaminar Object.prototype');

for (const id of ids) {
  const { inicial, solucion, trampa } = soluciones[id];
  const rIni = SqlComprobar.validar(id, inicial);
  assert.equal(rIni.ok, false, `${id}: el código inicial NO debe aprobar (msg=${rIni.msg})`);

  const rSol = SqlComprobar.validar(id, solucion);
  assert.equal(rSol.ok, true, `${id}: la solución DEBE aprobar (msg=${rSol.msg})`);

  const rTrap = SqlComprobar.validar(id, trampa);
  assert.equal(rTrap.ok, false, `${id}: la trampa NO debe aprobar (msg=${rTrap.msg})`);
}

console.log(`SQL OK: ${ids.length} retos verificados (${ids.length} iniciales rechazados, ${ids.length} soluciones aprobadas, ${ids.length} trampas rechazadas, prototipos seguros).`);
