'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'git');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'git');

for (const rel of ['git-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, rel), 'utf8'), { filename: rel });
}
assert(global.GitSim && global.GitComprobar, 'GitSim o GitComprobar no quedaron expuestos');
assert.strictEqual(global.GitComprobar.total, 36, 'Se esperaban 36 validadores GIT-1..9');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;

for (let n = 1; n <= 9; n++) {
  const nivel = JSON.parse(fs.readFileSync(path.join(dirContenido, `GIT-${n}.json`), 'utf8'));
  assert.strictEqual(nivel.id, `GIT-${n}`);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'git');
    const sol = soluciones[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);
    const esc = reto.escenario || sol.escenario || {};

    const resInit = global.GitComprobar.validar(reto.id, sol.inicial, esc);
    assert.strictEqual(resInit.ok, false, `${reto.id}: estado inicial aprobó (${resInit.msg})`);

    const resSol = global.GitComprobar.validar(reto.id, sol.solucion, esc);
    assert.strictEqual(resSol.ok, true, `${reto.id}: solución oficial falló (${resSol.msg})`);

    const resTrap = global.GitComprobar.validar(reto.id, sol.trampa, esc);
    assert.strictEqual(resTrap.ok, false, `${reto.id}: trampa aprobó (${resTrap.msg})`);
  }
}

// Seguridad contra polución de prototipos y entrada enorme
const simProto = global.GitSim.create({ initialized: true });
simProto.ejecutar('git branch __proto__\ngit checkout constructor\ngit add prototype');
assert.strictEqual(({}).polluted, undefined, 'GitSim no debe contaminar Object.prototype');
const resBig = global.GitComprobar.validar('GIT-1.1.1', 'a'.repeat(70000), {});
assert.strictEqual(resBig.ok, false, 'Debe rechazar entradas > 64 KB');

const resMany = global.GitSim.create({ initialized: true }).ejecutar('git status\n'.repeat(45));
assert.strictEqual(resMany.ok, false, 'Debe rechazar lotes > MAX_CMDS (40)');

const resErr = global.GitSim.create({ initialized: true }).ejecutar('git subcomando_invalido');
assert.strictEqual(resErr.ok, false, 'git-sim debe devolver ok: false cuando un comando falla');

const t0 = Date.now();
const resEchoLargo = global.GitSim.create({ initialized: true }).ejecutar('echo' + ' '.repeat(20000) + 'texto > invalido!@#');
assert(Date.now() - t0 < 500, 'El parser de echo debe ser lineal (sin retroceso excesivo)');
assert.strictEqual(resEchoLargo.ok, false, 'echo con destino inválido debe fallar sin bloquear');

const simRebase = global.GitSim.create({ initialized: true, seedCommits: 2, divergentBranch: { name: 'feat/perfil', file: 'perfil.html' }, head: 'feat/perfil' });
simRebase.ejecutar('git rebase main');
const stRebase = simRebase.estado();
const cPerfil = stRebase.commits.find((c) => c.id === stRebase.branches['feat/perfil']);
assert(cPerfil && cPerfil.parent !== cPerfil.id, 'rebase no debe crear auto-referencia en parent');

const simCfgProto = global.GitSim.create({ initialized: true, head: '__proto__' });
assert.strictEqual(simCfgProto.estado().head, 'main', 'cfg.head debe rechazar nombres de prototipo');

console.log(`GIT OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalRetos} trampas rechazadas, prototipos, 64KB, MAX_CMDS, echo lineal y rebase seguros).`);
