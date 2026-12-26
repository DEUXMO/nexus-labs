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

// Varias bases (Etapa 23): crear, cambiarse, listar y borrar, con la sintaxis de MySQL y la de psql.
const correr = (sql) => { const sim = SqlSim.create(); const res = sim.ejecutar(sql); return { res, st: sim.estado() }; };
const falla = (sql, parte) => {
  const { res } = correr(sql);
  assert.equal(res.ok, false, `Debe fallar: ${sql}`);
  assert(res.error.includes(parte), `«${sql}» debería decir «${parte}», y dice: ${res.error}`);
};
const crear = 'CREATE DATABASE mi_tienda;\n';
const tabla = 'CREATE TABLE categorias (id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(80) NOT NULL);';
for (const cambio of ['USE mi_tienda;\n', '\\c mi_tienda\n', '\\c mi_tienda;\n', '\\connect mi_tienda -- a la mía\n', 'use `mi_tienda`;\n']) {
  const { res, st } = correr(crear + cambio + tabla);
  assert.equal(res.ok, true, `${cambio.trim()}: ${res.error}`);
  assert.equal(st.baseActiva, 'mi_tienda');
  assert.deepEqual(st.esquema.map((x) => x.nombre), ['categorias'], 'Cada base tiene sus propias tablas');
  assert(st.tablas.alumnos && !st.tablas.categorias, 'La corrección sigue viendo la base de los retos');
}
for (const listar of ['SHOW DATABASES;', '\\l', '\\l\n']) {
  const { res } = correr(crear + listar);
  assert.deepEqual(res.filas.map((f) => [f.base_de_datos, f.tablas, f.tipo, f.estado]), [['academia_db', 5, 'Protegida', 'Activa'], ['mi_tienda', 0, 'Propia', 'Lista']]);
}
assert.equal(correr('SHOW TABLES;').res.filas.length, 5);
assert.equal(correr('\\dt').res.filas.length, 5);
assert.equal(correr(`${crear}DROP DATABASE mi_tienda; SHOW DATABASES;`).res.filas.length, 1);
assert.equal(correr(`${crear}CREATE DATABASE IF NOT EXISTS mi_tienda; DROP DATABASE IF EXISTS otra;`).res.ok, true);
assert.equal(correr(`${crear}USE mi_tienda; ${tabla} USE academia_db; SELECT * FROM public.alumnos;`).res.filas.length, 6, 'Al volver, los datos siguen ahí');
assert.equal(correr("SELECT '\\c mi_tienda' AS t;").res.filas[0].t, '\\c mi_tienda', 'Dentro de un texto no es una orden');
falla(crear + crear, 'ya existe');
falla('DROP DATABASE academia_db;', 'protegida');
falla(`${crear}USE mi_tienda; DROP DATABASE mi_tienda;`, 'en la que estás');
falla('USE nada;', 'no existe');
falla(`${crear}USE mi_tienda; SELECT * FROM alumnos;`, 'no existe en esta base');
falla(`${crear}SELECT * FROM mi_tienda.categorias;`, 'USE mi_tienda');
falla(`BEGIN; ${crear}`, 'transacción abierta');
falla(`${crear}BEGIN; USE mi_tienda;`, 'transacción abierta');
falla('CREATE DATABASE __proto__;', 'no permitido');
falla('CREATE DATABASE constructor;', 'no permitido');
falla('CREATE DATABASE "mi tienda";', 'guion bajo');
falla('\\c', 'a qué base');
falla('\\x', 'no está en este simulador');
falla(Array.from({ length: 9 }, (_, i) => `CREATE DATABASE b${i};`).join(''), '8 bases');
const reinicio = SqlSim.create();
reinicio.ejecutar(`${crear}USE mi_tienda;`);
reinicio.reiniciar();
assert.deepEqual([reinicio.estado().baseActiva, reinicio.estado().bases.length], ['academia_db', 1], 'Reiniciar deja solo la base de los retos');

// EXPLAIN: usa un índice solo cuando de verdad sirve para esa condición.
const plan = (sql) => { const { res } = correr(sql); assert.equal(res.ok, true, `${sql}: ${res.error}`); return res; };
const indice = 'CREATE INDEX idx_insc_alumno ON inscripciones (alumno_id);';
const doble = 'CREATE INDEX idx_cat_precio ON productos (categoria, precio);';
for (const [sql, tipos, leidas] of [
  ['EXPLAIN SELECT * FROM inscripciones WHERE alumno_id = 1;', ['Seq Scan'], [6]],
  [`${indice}EXPLAIN SELECT * FROM inscripciones WHERE alumno_id = 1;`, ['Index Scan'], [2]],
  [`${indice}EXPLAIN ANALYZE SELECT * FROM inscripciones WHERE 1 = alumno_id AND progreso > 90;`, ['Index Scan'], [2]],
  [`${indice}EXPLAIN SELECT * FROM inscripciones WHERE alumno_id = 1 OR progreso > 50;`, ['Seq Scan'], [6]],
  [`${indice}EXPLAIN SELECT * FROM inscripciones WHERE alumno_id + 0 = 1;`, ['Seq Scan'], [6]],
  [`${indice}EXPLAIN SELECT * FROM inscripciones WHERE alumno_id <> 1;`, ['Seq Scan'], [6]],
  [`${indice}EXPLAIN SELECT * FROM inscripciones;`, ['Seq Scan'], [6]],
  ['EXPLAIN SELECT * FROM alumnos WHERE id BETWEEN 2 AND 4;', ['Index Scan'], [3]],
  ['EXPLAIN SELECT * FROM alumnos WHERE id IN (1, 5);', ['Index Scan'], [2]],
  [`${doble}EXPLAIN SELECT * FROM productos WHERE categoria = 'periferico' AND precio < 50;`, ['Index Scan'], [1]],
  [`${doble}EXPLAIN SELECT * FROM productos WHERE categoria = 'periferico';`, ['Index Scan'], [2]],
  [`${doble}EXPLAIN SELECT * FROM productos WHERE precio < 50;`, ['Seq Scan'], [5]], // sin la primera columna no sirve
  ['EXPLAIN SELECT a.nombre FROM inscripciones i JOIN alumnos a ON a.id = i.alumno_id;', ['Seq Scan', 'Index Scan'], [6, null]],
  ['EXPLAIN SELECT a.nombre FROM alumnos a LEFT JOIN inscripciones i ON i.alumno_id = a.id WHERE i.id IS NULL;', ['Seq Scan', 'Seq Scan'], [6, 6]],
  ['EXPLAIN SELECT 1;', [], []],
]) {
  const res = plan(sql);
  assert.deepEqual([res.plan.map((p) => p.tipo), res.plan.map((p) => p.leidas)], [tipos, leidas], sql);
}
const textoPlan = plan('EXPLAIN SELECT pais, COUNT(*) FROM alumnos WHERE edad > 20 GROUP BY pais ORDER BY pais LIMIT 2;').filas.map((f) => f.plan).join('\n');
assert.equal(textoPlan, `Limit
  ->  Sort
        Sort Key: pais
        ->  HashAggregate
              Group Key: pais
              ->  Seq Scan on alumnos
                    Filter: (edad > 20)
                    Filas leídas: 6 de 6`);
falla('EXPLAIN DELETE FROM alumnos;', 'plan de un SELECT');
falla('EXPLAIN SELECT nada FROM alumnos;', 'no existe');

// El plan compara el último SELECT con los índices creados y sin ellos, y no cambia nada al mirar.
const mirar = SqlSim.create();
const p1 = mirar.planes(`${indice} SELECT * FROM inscripciones WHERE alumno_id = 1; SELECT * FROM inscripciones WHERE curso_id = 1;`);
assert.deepEqual([p1.sin.plan[0].tipo, p1.con.plan[0].tipo, p1.con.plan[0].sugerida], ['Seq Scan', 'Seq Scan', 'curso_id']);
const p2 = SqlSim.create().planes(`${indice} EXPLAIN SELECT * FROM inscripciones WHERE alumno_id = 1;`);
assert.deepEqual([p2.sin.plan[0].tipo, p2.con.plan[0].tipo, p2.con.plan[0].sugerida], ['Seq Scan', 'Index Scan', null]);
assert.equal(mirar.estado().indices.length, 1, 'Los índices siguen ahí después de mirar el plan');
assert.equal(SqlSim.create().planes('CREATE TABLE t (id INT);').ok, false);
assert.equal(SqlSim.create().planes('SELECT * FROM nada;').ok, false);

// Lo que escriben los botones queda siempre como SQL válido, sea cual sea el final de la consulta.
for (const antes of ['', '-- Define la tabla\n', 'SELECT 1', 'SELECT 1;', 'SELECT 1; -- listo', 'SELECT 1 -- sin cerrar', '\\l', "SELECT '-- texto'", '/* nota */', 'SELECT 1;\n\n  ']) {
  const { res, st } = correr(SqlSim.agregar(antes, 'CREATE DATABASE nueva;\n\\c nueva'));
  assert.equal(res.ok, true, `«${antes}»: ${res.error}`);
  assert.equal(st.baseActiva, 'nueva', antes);
}
const cuatro = correr('SELECT 1; CREATE DATABASE a; USE a; USE nada;').res;
assert.deepEqual(cuatro.mensajes.map((m) => m.ok), [true, true, true, false], 'Un mensaje por sentencia');

// Trabajar en otra base no cambia la nota, ni para bien ni para mal.
const sol7 = soluciones['SQL-7.1.1'].solucion;
assert.equal(SqlComprobar.validar('SQL-7.1.1', `${crear}${sol7}`).ok, true, 'Una base de más no estorba');
assert.equal(SqlComprobar.validar('SQL-7.1.1', `${crear}USE mi_tienda; ${sol7}`).ok, false, 'La tabla del reto va en academia_db');
assert.equal(SqlComprobar.validar('SQL-1.1.1', 'EXPLAIN SELECT * FROM alumnos;').ok, false, 'Un plan no es el resultado');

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
