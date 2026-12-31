'use strict';

// Lo que comparten los entornos en el marco del aula:
// 1) La «Guía rápida» (guia.json de cada ruta) solo enseña órdenes que los simuladores aceptan.
// 2) En las terminales los comandos se acumulan: los iniciales y una errata no impiden aprobar el reto.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const cargar = (entorno, ...archivos) => archivos.forEach((a) =>
  vm.runInThisContext(leer('internal', 'web', 'static', 'entornos', entorno, a), { filename: a }));

cargar('sql', 'sql-sim.js');
cargar('nosql', 'nosql-sim.js');
cargar('redis', 'redis-sim.js');
cargar('neo4j', 'neo4j-sim.js');
cargar('docker', 'vendor/js-yaml.min.js', 'docker-sim.js');
cargar('git', 'git-sim.js', 'comprobar.js');
cargar('linux', 'linux-sim.js', 'comprobar.js');
cargar('seguridad', 'seguridad-sim.js', 'comprobar.js');
DockerSim.setYaml(jsyaml);

const contenido = path.join(raiz, 'internal', 'contenido');
const guias = fs.readdirSync(contenido).map((ruta) => path.join(contenido, ruta, 'guia.json')).filter((a) => fs.existsSync(a))
  .flatMap((a) => JSON.parse(fs.readFileSync(a, 'utf8')));
const filas = (id) => guias.find((g) => g.id === id).filas.map((f) => f.escribe);
const git = GitSim.create({ working: { 'index.html': '<h1>Hola</h1>' } });
const linux = LinuxSim.create();
const docker = DockerSim.create({ files: {} });
const seguridad = SeguridadSim.create({});
const probar = {
  sql: (c) => { const s = SqlSim.create(); return s.ejecutar(c); },
  nosql: (c) => { const r = NoSqlSim.create().ejecutar(c); return { ok: r.ok && !(r.documentos && r.documentos.length === 0), salida: r.error || 'sin documentos' }; },
  redis: (c) => { const r = RedisSim.create().ejecutar(c); return { ok: r.ok && !r.pasos[0].respuesta.includes('(nil)'), salida: r.error || 'sin datos' }; },
  neo4j: (c) => { const r = Neo4jSim.create().ejecutar(c); return { ok: r.ok && r.consultas[0].filas.length > 0, salida: r.error || 'sin filas' }; },
  git: (c) => git.ejecutar(c),
  linux: (c) => { linux.reiniciar(); return linux.ejecutar(c); },
  docker: (c) => { const r = docker.exec(c); return { ok: r.exitCode === 0, salida: r.stderr }; },
  seguridad: (c) => { seguridad.reiniciar(); return seguridad.ejecutar(c); },
};
let ordenes = 0;
for (const [entorno, correr] of Object.entries(probar)) {
  const lista = filas(entorno);
  assert(lista.length >= 4, `guía de ${entorno}: solo ${lista.length} filas`);
  for (const orden of lista) {
    const r = correr(orden);
    assert(r.ok, `guía de ${entorno}: «${orden}» no funciona: ${r.salida || r.error}`);
    ordenes++;
  }
}

const terminales = {
  git: ['GIT', 10, (reto, t) => { const e = reto.escenario || {}; return GitComprobar.validarConResultado(reto.id, t, GitSim.create(e).ejecutar(t)); }],
  linux: ['LIN', 11, (reto, t) => { if (!reto.escenario) return LinuxComprobar.validar(reto.id, t); const s = LinuxSim.create(reto.escenario); return LinuxComprobar.validar(reto.id, t, s, s.ejecutar(t)); }],
  seguridad: ['SEG', 16, (reto, t) => { const e = reto.escenario || {}; const s = SeguridadSim.create(e); return SeguridadComprobar.validar(reto.id, t, s, s.ejecutar(t), e); }],
};
let retos = 0;
for (const [entorno, [prefijo, niveles, validar]] of Object.entries(terminales)) {
  const soluciones = JSON.parse(leer('tests', 'entornos', entorno, 'soluciones.json'));
  for (let n = 1; n <= niveles; n++) {
    for (const reto of JSON.parse(leer('internal', 'contenido', entorno, `${prefijo}-${n}.json`)).retos) {
      const inicial = reto.inicial['comandos.sh'];
      assert.strictEqual(validar(reto, inicial).ok, false, `${reto.id}: lo inicial aprueba solo`);
      const r = validar(reto, `${inicial}\nerrata\n${soluciones[reto.id].solucion}`);
      assert(r.ok, `${reto.id}: no aprueba tras los comandos iniciales y una errata (${r.msg})`);
      retos++;
    }
  }
}

console.log(`MARCO OK: ${ordenes} órdenes de la guía rápida funcionan y ${retos} retos de terminal aprueban acumulando comandos.`);
