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

// Varias bases (Etapa 23): use, show dbs, createCollection, drop y dropDatabase.
const correr = (q) => { const sim = NoSqlSim.create(); const res = sim.ejecutar(q); return { res, st: sim.estado() }; };
const falla = (q, parte) => {
  const { res } = correr(q);
  assert.equal(res.ok, false, `Debe fallar: ${q}`);
  assert(res.error.includes(parte), `«${q}» debería decir «${parte}», y dice: ${res.error}`);
};
const nueva = 'use mi_catalogo\ndb.createCollection("libros")\n';
for (const q of [nueva, 'use mi_catalogo; db.createCollection("libros");', '// la mía\nuse mi_catalogo // aquí\ndb.libros.insertOne({ titulo: "SQL" })']) {
  const { res, st } = correr(q);
  assert.equal(res.ok, true, `${q}: ${res.error}`);
  assert.equal(st.baseActiva, 'mi_catalogo');
  assert.deepEqual(st.resumen.map((c) => c.nombre), ['libros'], 'Cada base tiene sus colecciones');
  assert(st.colecciones.productos && !st.colecciones.libros, 'La corrección sigue viendo la base de los retos');
}
const dbs = (q) => correr(q).res.documentos.map((d) => d.base);
assert.deepEqual(dbs('show dbs'), ['tienda_db']);
assert.deepEqual(dbs(`${nueva}show databases;`), ['tienda_db', 'mi_catalogo']);
assert.deepEqual(dbs('use vacia\nshow dbs'), ['tienda_db'], 'Una base sin colecciones todavía no existe');
assert.deepEqual(dbs(`${nueva}db.dropDatabase()\nshow dbs`), ['tienda_db']);
assert.deepEqual(correr(`${nueva}show collections`).res.documentos, [{ coleccion: 'libros', documentos: 0 }]);
assert.equal(correr(`${nueva}use tienda_db\ndb.productos.find()`).res.total, 5, 'Al volver, los datos siguen ahí');
assert.equal(correr(`${nueva}db.libros.drop()\nshow collections`).res.total, 0);
assert.deepEqual(correr('db.usuarios.createIndex({ pais: 1 })\ndb.usuarios.getIndexes()').res.documentos.map((i) => Object.keys(i.campos)[0]), ['_id', 'pais']);
assert.equal(correr('db.usuarios.insertOne({ nombre: "use otra" })\ndb.usuarios.find({ nombre: "use otra" })').res.total, 1, 'Dentro de un texto no es una orden');
falla('db.dropDatabase()', 'protegida');
falla(`${nueva}db.createCollection("libros")`, 'ya existe');
falla(`${nueva}db.productos.find()`, 'en la base «mi_catalogo»');
falla('use', 'a qué base');
falla('show', 'dbs o collections');
falla('show nada', 'dbs o collections');
falla('use Mi-Base', 'guion bajo');
falla('use __proto__', 'no permitido');
falla('use constructor', 'no permitido');
falla('db.createCollection("__proto__")', 'nombre entre comillas');
falla('db.createCollection(libros)', 'libros');
falla('db.nada()', 'createCollection');
falla(Array.from({ length: 8 }, (_, i) => `use b${i}\ndb.createCollection("c")`).join('\n'), '8 bases');
assert.deepEqual(correr('db.productos.find()\nuse otra\ndb.nada.find()').res.mensajes.map((m) => m.ok), [true, true, false], 'Un mensaje por orden');
const reinicio = NoSqlSim.create();
reinicio.ejecutar(nueva);
reinicio.reiniciar();
assert.deepEqual([reinicio.estado().baseActiva, reinicio.estado().bases.length], ['tienda_db', 1], 'Reiniciar deja solo la base de los retos');
const [id0] = ids;
assert.equal(NoSqlComprobar.validar(id0, `${nueva}use tienda_db\n${soluciones[id0].solucion}`).ok, true, 'Una base de más no estorba');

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
