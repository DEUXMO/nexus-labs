'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'nosql');

for (const rel of ['nosql-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, rel), 'utf8'), { filename: rel });
}
const NoSqlSim = global.NoSqlSim;
const NoSqlComprobar = global.NoSqlComprobar;
assert(NoSqlSim && NoSqlComprobar, 'NoSqlSim o NoSqlComprobar no quedaron expuestos');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
const ids = Object.keys(soluciones);
assert.equal(ids.length, 32, 'Se esperan exactamente 32 retos NoSQL');
assert.equal(NoSqlComprobar.total, 32, 'Se esperan 32 validadores en nosql/comprobar.js');

// Prueba explícita contra contaminación de prototipos (raíz y anidado).
const simProto = NoSqlSim.create();
const rCol = simProto.ejecutar('db.__proto__.find()');
assert.equal(rCol.ok, false, 'Debe rechazar colección __proto__');
simProto.ejecutar('db.usuarios.insertOne({ nombre: "Test", "__proto__": { "polluted": true }, extra: { "constructor": { "bad": 1 } } })');
assert.equal(({}).polluted, undefined, 'No debe contaminar Object.prototype');
assert.equal(({}).bad, undefined, 'No debe contaminar propiedades anidadas en Object.prototype');

for (const id of ids) {
  const { inicial, solucion, trampa } = soluciones[id];
  const rIni = NoSqlComprobar.validar(id, inicial);
  assert.equal(rIni.ok, false, `${id}: el código inicial NO debe aprobar (msg=${rIni.msg})`);

  const rSol = NoSqlComprobar.validar(id, solucion);
  assert.equal(rSol.ok, true, `${id}: la solución DEBE aprobar (msg=${rSol.msg})`);

  const rTrap = NoSqlComprobar.validar(id, trampa);
  assert.equal(rTrap.ok, false, `${id}: la trampa NO debe aprobar (msg=${rTrap.msg})`);
}

console.log(`NoSQL OK: ${ids.length} retos verificados (${ids.length} iniciales rechazados, ${ids.length} soluciones aprobadas, ${ids.length} trampas rechazadas, prototipos seguros).`);
