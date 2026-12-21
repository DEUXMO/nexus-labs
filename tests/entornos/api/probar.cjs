'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'web');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'api');

for (const rel of ['api-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, rel), 'utf8'), { filename: rel });
}
assert(global.ApiSim && global.ApiComprobar, 'ApiSim o ApiComprobar no quedaron expuestos');
assert.strictEqual(global.ApiComprobar.contar(), 20, 'Se esperaban 20 validadores WEB-4..8');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;
let totalTrampas = 0;

for (let n = 4; n <= 8; n++) {
  const nivel = JSON.parse(fs.readFileSync(path.join(dirContenido, `WEB-${n}.json`), 'utf8'));
  assert.strictEqual(nivel.id, `WEB-${n}`);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'api');
    const sol = soluciones[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);
    const esc = reto.escenario || {};

    const simInit = global.ApiSim.create({ rateLimit: esc.rateLimit, reqCount: esc.reqCount });
    const resInit = global.ApiComprobar.validar(reto.id, simInit.state());
    assert.strictEqual(resInit.ok, false, `${reto.id}: estado inicial aprobó (${resInit.msg})`);

    const simSol = global.ApiSim.create({ rateLimit: esc.rateLimit, reqCount: esc.reqCount });
    if (sol.reset) simSol.resetWindow();
    for (const req of sol.requests || []) simSol.send(req);
    const resSol = global.ApiComprobar.validar(reto.id, simSol.state());
    assert.strictEqual(resSol.ok, true, `${reto.id}: solución oficial falló (${resSol.msg})`);

    for (const trampa of sol.bad || []) {
      totalTrampas++;
      const simBad = global.ApiSim.create({ rateLimit: esc.rateLimit, reqCount: esc.reqCount });
      if (trampa.reset) simBad.resetWindow();
      for (const req of trampa.requests || []) simBad.send(req);
      const resBad = global.ApiComprobar.validar(reto.id, simBad.state());
      assert.strictEqual(resBad.ok, false, `${reto.id}: trampa aprobó (${JSON.stringify(trampa)})`);
    }
  }
}

// Seguridad contra polución de prototipos en JSON recibido por ApiSim
const simProto = global.ApiSim.create({});
simProto.send({
  method: 'POST',
  url: '/api/v1/productos',
  auth: 'Bearer token-admin-2026',
  body: '{"nombre":"Seguro","precio":10,"__proto__":{"polluted":true}}'
});
assert.strictEqual(({}).polluted, undefined, 'parsearJSONSeguro no debe contaminar Object.prototype');

console.log(`API OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalTrampas} trampas rechazadas, prototipos seguros).`);
