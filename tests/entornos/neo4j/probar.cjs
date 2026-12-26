'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const raiz = path.resolve(__dirname, '..', '..', '..');
for (const rel of ['neo4j-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(raiz, 'internal', 'web', 'static', 'entornos', 'neo4j', rel), 'utf8'), { filename: rel });
}
const { Neo4jSim, Neo4jComprobar } = globalThis;

const una = (q) => {
  const r = Neo4jSim.create().ejecutar(q);
  assert(r.ok, `${q}: ${r.error}`);
  return r.consultas.at(-1).filas.map((f) => f.map(Neo4jSim.mostrar).join(', ')).join(' | ');
};
const E = 'MATCH (e:Estudiante) ';
const casos = {
  // Patrones
  [`${E}RETURN e.nombre`]: '"Ana" | "Diego" | "Luz"',
  'match (e:Estudiante {nombre: "Ana"}) return e': '(:Estudiante {nombre: "Ana", edad: 22})',
  "MATCH (e {nombre: 'Luz'})-[x]-() RETURN count(x)": '3',
  'MATCH (:Estudiante {nombre: "Ana"})-[x:CURSA|COLABORA_CON]->(b) RETURN count(b)': '3',
  'MATCH (a)-[:COLABORA_CON]-(b) RETURN count(*)': '4',
  'MATCH (a:Estudiante)-->(b)<--(c:Proyecto) RETURN a.nombre, c.titulo ORDER BY a.nombre, c.titulo': '"Ana", "Biblio" | "Ana", "Tienda" | "Diego", "Biblio" | "Diego", "Tienda" | "Luz", "Tienda"',
  'MATCH (a:Estudiante), (b:Ruta) RETURN count(*)': '9',
  'MATCH (a)-[:CURSA]->(r) MATCH (b)-[:CURSA]->(r) RETURN count(*)': '8',
  'MATCH (a)-[:CURSA]->(r), (b)-[:CURSA]->(r) RETURN count(*)': '4',
  'MATCH p = (:Estudiante {nombre: "Ana"})-[:COLABORA_CON*]->(b) RETURN b.nombre, length(p)': '"Diego", 1 | "Luz", 2',
  'MATCH (a {nombre: "Ana"})-[:COLABORA_CON*0..1]->(b) RETURN b.nombre': '"Ana" | "Diego"',
  'MATCH (a {nombre: "Ana"})-[x:COLABORA_CON*2]->(b) RETURN size(x)': '2',
  'MATCH p = (a {nombre: "Luz"})<-[:COLABORA_CON]-(b) RETURN p': '(:Estudiante {nombre: "Luz", edad: 19})<-[:COLABORA_CON]-(:Estudiante {nombre: "Diego", edad: 25})',
  // Condiciones, y lo que no tiene valor
  [`${E}WHERE e.edad >= 22 AND NOT e.nombre = "Ana" RETURN e.nombre`]: '"Diego"',
  [`${E}WHERE e.nombre IN ["Luz", "Eva"] OR e.nombre STARTS WITH "D" RETURN e.nombre`]: '"Diego" | "Luz"',
  'MATCH (n) WHERE n.nombre CONTAINS "a" RETURN n.nombre': '"Ana"',
  'MATCH (n) WHERE n.nombre IS NULL RETURN count(n)': '5',
  'MATCH (n) WHERE n.edad <> 22 RETURN count(n)': '2',
  'MATCH (n) WHERE NOT n.edad > 20 RETURN count(n)': '1',
  'MATCH (r:Ruta) WHERE NOT (r)<-[:CURSA]-() RETURN r.titulo': '"Redes"',
  [`${E}WHERE (e.edad - 1) / 2 = 10 RETURN e.nombre`]: '"Ana"',
  [`${E}RETURN e.apellido LIMIT 1`]: 'null',
  // Resumir y ordenar
  [`${E}RETURN avg(e.edad), sum(e.edad), min(e.nombre), max(e.edad)`]: '22, 66, "Ana", 25',
  'MATCH (x:Nada) RETURN count(x), collect(x), sum(x.a)': '0, [], 0',
  'MATCH (x:Nada) RETURN labels(x), count(x)': '',
  'MATCH (n) RETURN count(n.edad), count(DISTINCT n.horas), count(*)': '3, 3, 8',
  'MATCH (e)-[:CURSA]->(r) RETURN r.titulo AS ruta, count(e) AS n ORDER BY n DESC, ruta DESC': '"SQL", 2 | "NoSQL", 2',
  [`${E}RETURN e.nombre ORDER BY e.edad SKIP 1 LIMIT 1`]: '"Ana"',
  'MATCH (n) RETURN DISTINCT labels(n)': '["Estudiante"] | ["Ruta"] | ["Proyecto"]',
  'MATCH (n) WITH n.edad AS edad ORDER BY edad DESC LIMIT 6 RETURN edad': 'null | null | null | null | null | 25', // lo vacío cuenta como lo mayor
  // Escribir
  'CREATE (a:X {v: 1})-[r:Y {w: 2}]->(b:X) RETURN a, r, b': '(:X {v: 1}), [:Y {w: 2}], (:X)',
  'MERGE (e:Estudiante {nombre: "Ana"}); MATCH (e:Estudiante) RETURN count(e)': '3',
  'MATCH (e:Estudiante), (r:Ruta {titulo: "SQL"}) MERGE (e)-[:CURSA]->(r); MATCH ()-[c:CURSA]->() RETURN count(c)': '5',
  'MATCH (e {nombre: "Ana"}) SET e.edad = null, e:Tutora, e += {nota: 9} RETURN e': '(:Estudiante:Tutora {nombre: "Ana", nota: 9})',
  'MATCH (e {nombre: "Ana"}) REMOVE e.edad RETURN e.edad': 'null',
  'MATCH (e {nombre: "Ana"})-[x]-() DELETE x, e; MATCH (n) RETURN count(n)': '7',
  'MATCH (n) DETACH DELETE n; MATCH (n) RETURN count(n)': '0',
  '// nota\nMATCH (e:Estudiante) /* otra */ RETURN count(e);': '3',
};
for (const [q, esperado] of Object.entries(casos)) assert.equal(una(q), esperado, q);

const errores = {
  '': 'Escribe una consulta', 'SELECT * FROM a': 'empieza por MATCH', 'MATCH (e:Estudiante)': 'RETURN', 'MATCH (e:Estudiante RETURN e': 'Falta «)»', 'MATCH e RETURN e': 'entre paréntesis',
  'MATCH (e {nombre = "Ana"}) RETURN e': '«:», no «=»', 'MATCH (e) SET e.a: 1': '«=», no «:»', 'MATCH (e) RETURN x': 'No existe la variable «x»', 'MATCH (e {nombre: Ana}) RETURN e': 'comillas',
  'MATCH (e) RETURN e MATCH (f) RETURN f': '«;»', 'MATCH (e) WHERE e.edad == 2 RETURN e': 'un solo =', 'MATCH (e) WHERE e.edad != 2 RETURN e': '<>', 'MATCH (e) RETURN “a”': 'comillas rectas', 'MATCH (e) RETURN "a': 'cerrar las comillas',
  'MATCH (e:Estudiante) DELETE e': 'DETACH DELETE', 'CREATE (a:X)-[:Y]-(b:X)': 'hacia dónde', 'CREATE (a:X)-->(b:X)': 'su tipo', 'MATCH (e:Ruta) CREATE (e:Ruta)': 'ya existe', 'MATCH (e) WHERE count(e) > 1 RETURN e': 'WITH',
  'MATCH (e) RETURN volar(e)': 'No conozco la función', 'MATCH (e) RETURN type(e)': 'relación', 'MATCH (e) RETURN 1/0': 'cero', 'MATCH (e) RETURN e LIMIT -1': 'número entero', 'OPTIONAL MATCH (e) RETURN e': 'simulador',
  'MATCH (e) WITH count(e) RETURN 1': 'AS', 'MATCH (match) RETURN 1': 'palabra de Cypher', 'MATCH (a)-[*3..1]->(b) RETURN a': 'de menor a mayor', 'MATCH (e) WHERE e.nombre RETURN e': 'condición',
  'MATCH (a), (b), (c), (d), (e), (f), (g) RETURN count(*)': 'demasiados caminos',
};
for (const [q, parte] of Object.entries(errores)) {
  const r = Neo4jSim.create().ejecutar(q);
  assert(!r.ok && r.error.includes(parte), `«${q}» debería decir «${parte}», y dice: ${r.ok ? 'OK' : r.error}`);
}
assert(!Neo4jSim.create().ejecutar('x'.repeat(70000)).ok);
assert(!Neo4jSim.create().ejecutar(`MATCH (e) RETURN ${'('.repeat(20000)}`).ok, 'Miles de paréntesis no tumban la página');

// Una consulta que falla a medias no deja cambios, y las anteriores se conservan.
const sim = Neo4jSim.create();
assert.equal(sim.ejecutar('CREATE (:X); MATCH (e:Estudiante {nombre: "Ana"}) SET e.edad = 1 DELETE e').ok, false);
assert.equal(sim.estado().nodos.length, 9);
assert.equal(sim.estado().nodos[0].props.get('edad'), 22);
sim.reiniciar();
assert.deepEqual([sim.estado().nodos.length, sim.estado().rels.length], [8, 10]);

// Los nombres peligrosos son propiedades como las demás.
assert.equal(una('CREATE (a:constructor {__proto__: "x", constructor: "y"}) RETURN a.__proto__, a.constructor, a.toString'), '"x", "y", null');
assert.equal({}.x, undefined);
assert(Neo4jSim.create().ejecutar('MATCH (e:Alumno) RETURN e').consultas[0].mensaje.includes('existen Estudiante, Ruta, Proyecto'), 'Una etiqueta mal escrita se avisa');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
const ids = Object.keys(soluciones);
assert.equal(ids.length, 24);
assert.equal(Neo4jComprobar.total, 24);
for (const id of ids) {
  const { inicial, solucion, trampa } = soluciones[id];
  const nivel = JSON.parse(fs.readFileSync(path.join(raiz, 'internal', 'contenido', 'datos', `${id.split('.')[0]}.json`), 'utf8'));
  const reto = nivel.retos.find((r) => r.id === id);
  assert.equal(reto.inicial['consulta.cypher'], inicial, `${id}: el inicial de la prueba no es el del reto`);
  const ej = Neo4jSim.create().ejecutar(reto.ejemplo);
  assert(ej.ok, `${id}: el ejemplo da error: ${ej.error}`);
  assert(!ej.consultas[0].devuelve || ej.consultas[0].filas.length, `${id}: el ejemplo no devuelve nada`);
  assert.equal(Neo4jComprobar.validar(id, inicial).ok, false, `${id}: lo inicial NO debe aprobar`);
  assert.equal(Neo4jComprobar.validar(id, reto.ejemplo).ok, false, `${id}: el ejemplo NO debe aprobar`);
  const s = Neo4jComprobar.validar(id, solucion);
  assert(s.ok, `${id}: la solución DEBE aprobar (${s.msg})`);
  assert.equal(s.msg, reto.exito, `${id}: dos mensajes de éxito distintos`);
  assert(Neo4jComprobar.validar(id, `MATCH (n) RETURN n;\n${solucion};`).ok, `${id}: mirar antes el grafo no debe estorbar`);
  const t = Neo4jComprobar.validar(id, trampa);
  assert(!t.ok && t.msg.includes(Neo4jSim.create().ejecutar(trampa).ok ? '' : 'imposible'), `${id}: la trampa NO debe aprobar, y debe ser una consulta válida`);
}
const otras = {
  'NEO-1.3.1': 'MATCH (x:Ruta) WHERE x.titulo = "SQL" RETURN x.horas AS horas',
  'NEO-2.2.1': 'MATCH (p:Proyecto)-[:USA]->({titulo: "SQL"}) RETURN p.titulo',
  'NEO-5.3.1': 'MATCH (r:Ruta)<-[:CURSA]-(e:Estudiante) RETURN e.nombre, collect(r.titulo)',
  'NEO-6.1.1': 'MATCH (r:Ruta) WHERE NOT (r)<-[:CURSA]-(:Estudiante) RETURN r.titulo',
};
for (const [id, q] of Object.entries(otras)) assert(Neo4jComprobar.validar(id, q).ok, `${id}: otra forma correcta debe aprobar`);
assert.equal(Neo4jComprobar.validar('toString', E).ok, false);

console.log(`Neo4j OK: ${ids.length} retos verificados (iniciales, ejemplos y trampas rechazados; soluciones aprobadas), ${Object.keys(casos).length} consultas y ${Object.keys(errores).length} errores.`);
