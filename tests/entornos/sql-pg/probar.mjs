// Prototipo de la consola SQL con PostgreSQL real (PGlite): cada uno de los 32 retos SQL-1..8 aprueba con su
// solución y rechaza el código inicial y la trampa, igual que con el simulador (tests/entornos/sql).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const dir = path.join(raiz, 'internal', 'web', 'static', 'entornos');
const { PGlite } = await import(path.join(dir, 'sql-pg', 'pglite-0.6.4', 'index.js'));
const { crearMotor, explicar, PIEZAS } = await import(path.join(dir, 'sql-pg', 'motor-pg.js'));
for (const [nombre, bytes] of Object.entries(PIEZAS)) {
  const real = fs.statSync(path.join(dir, 'sql-pg', 'pglite-0.6.4', nombre)).size;
  if (real !== bytes) throw new Error(`PIEZAS dice que ${nombre} pesa ${bytes} y pesa ${real}: la barra de carga mentiría`);
}
const e = explicar(new Error('relation "nada" does not exist'));
if (e.explicacion !== 'La tabla «nada» no existe.' || e.original !== 'relation "nada" does not exist') throw new Error('explicar() no separa la explicación del original');
const { validar } = await import(path.join(dir, 'sql-pg', 'comprobar-pg.js'));
vm.runInThisContext(fs.readFileSync(path.join(dir, 'sql', 'comprobar.js'), 'utf8'), { filename: 'comprobar.js' });
const datos = globalThis.SqlComprobar;
const soluciones = JSON.parse(fs.readFileSync(path.join(raiz, 'tests', 'entornos', 'sql', 'soluciones.json'), 'utf8'));

const t0 = Date.now();
const motor = await crearMotor(PGlite);
const arranque = Date.now() - t0;
await motor.reiniciar();

const ids = Object.keys(soluciones);
assert.equal(ids.length, 32, 'Se esperan exactamente 32 retos SQL');
for (const id of ids) {
  const { inicial, solucion, trampa } = soluciones[id];
  const a = await validar(motor, datos, id, inicial);
  assert.equal(a.ok, false, `${id}: el código inicial NO debe aprobar (${a.msg})`);
  const b = await validar(motor, datos, id, solucion);
  assert.equal(b.ok, true, `${id}: la solución debe aprobar (${b.msg})`);
  const c = await validar(motor, datos, id, trampa);
  assert.equal(c.ok, false, `${id}: la trampa NO debe aprobar (${c.msg})`);
}

// PostgreSQL real: errores en español, transacciones abiertas y datos que no se mezclan entre ejecuciones.
await motor.reiniciar();
assert.match((await motor.ejecutar('SELEC * FROM alumnos;')).error, /^Error de sintaxis cerca de «SELEC»/);
assert.match((await motor.ejecutar('SELECT * FROM nada;')).error, /^La tabla «nada» no existe/);
assert.match((await validar(motor, datos, 'SQL-8.2.1', 'BEGIN; UPDATE productos SET stock = 30 WHERE id = 1;')).msg, /quedó abierta/);
await motor.reiniciar();
await motor.ejecutar('DELETE FROM alumnos;');
await motor.reiniciar();
assert.equal((await motor.ejecutar('SELECT * FROM alumnos;')).total, 6, 'Reiniciar vuelve a dejar las 6 filas');
const plan = await motor.plan("CREATE INDEX i ON alumnos (correo); SELECT * FROM alumnos WHERE correo = 'x';");
assert.equal(plan.ok, true);
assert(plan.lineas.join('\n').includes('alumnos'), 'EXPLAIN devuelve el plan de PostgreSQL');

console.log(`SQL con PostgreSQL real OK: ${ids.length} retos verificados (arranque ${arranque} ms en esta máquina).`);
