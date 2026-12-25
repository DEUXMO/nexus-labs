'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'seguridad');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'seguridad');

for (const rel of ['seguridad-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, rel), 'utf8'), { filename: rel });
}
assert(global.SeguridadSim && global.SeguridadComprobar, 'SeguridadSim o SeguridadComprobar no quedaron expuestos');
assert.strictEqual(global.SeguridadComprobar.ids.length, 64, 'Se esperaban 64 validadores SEG-1..16');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;

for (let n = 1; n <= 16; n++) {
  const nivel = JSON.parse(fs.readFileSync(path.join(dirContenido, `SEG-${n}.json`), 'utf8'));
  assert.strictEqual(nivel.id, `SEG-${n}`);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'seguridad');
    const sol = soluciones[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);

    const resInit = global.SeguridadComprobar.validar(reto.id, sol.inicial, null, null, reto.escenario);
    assert.strictEqual(resInit.ok, false, `${reto.id}: estado inicial aprobó (${resInit.msg})`);

    const resSol = global.SeguridadComprobar.validar(reto.id, sol.solucion, null, null, reto.escenario);
    assert.strictEqual(resSol.ok, true, `${reto.id}: solución oficial falló (${resSol.msg})`);

    const resTrap = global.SeguridadComprobar.validar(reto.id, sol.trampa, null, null, reto.escenario);
    assert.strictEqual(resTrap.ok, false, `${reto.id}: trampa aprobó (${resTrap.msg})`);
  }
}

// Pruebas negativas de seguridad: prototipos, cuotas, tráfico fuera de RFC 5737 y flag prematura
const simProto = global.SeguridadSim.create({ mision: 'T17' });
const rProto = simProto.ejecutar('cat __proto__\ncat constructor\ncat prototype');
assert.strictEqual(rProto.ok, false, 'Debe bloquear identificadores de prototipo');
assert.strictEqual(({}).polluted, undefined, 'No debe contaminar Object.prototype');

const resBig = global.SeguridadComprobar.validar('SEG-1.1.1', 'ls\n'.repeat(25000));
assert.strictEqual(resBig.ok, false, 'Debe rechazar entradas > 64 KB');

const resMany = global.SeguridadSim.create({ mision: 'T17' }).ejecutar('ls\n'.repeat(45));
assert.strictEqual(resMany.ok, false, 'Debe rechazar lotes > MAX_CMDS (40)');

const simOos1 = global.SeguridadSim.create({ mision: 'T18' });
const rOos1 = simOos1.ejecutar('nmap 8.8.8.8');
assert.strictEqual(rOos1.ok, false, 'Debe bloquear IPs externas fuera de RFC 5737');
assert.strictEqual(rOos1.estado.blockedOutOfScope, true, 'Debe marcar blockedOutOfScope');

const simOos2 = global.SeguridadSim.create({ mision: 'T17' });
const rOos2 = simOos2.ejecutar('curl https://google.com');
assert.strictEqual(rOos2.ok, false, 'Debe bloquear dominios externos');
assert.strictEqual(rOos2.estado.blockedOutOfScope, true, 'Debe marcar blockedOutOfScope');

const simFlag = global.SeguridadSim.create({ mision: 'T17', flag: 'FLAG{TEST}' });
const rFlag = simFlag.ejecutar('cat flag.txt');
assert.strictEqual(rFlag.ok, false, 'No debe entregar flag.txt antes de verificar alcance');
assert.strictEqual(rFlag.estado.flagCaptured, false, 'flagCaptured debe seguir en false');

const simXss = global.SeguridadSim.create({ mision: 'T17' });
const rXss = simXss.ejecutar('cat <img src=x onerror=alert(1)>');
assert.strictEqual(rXss.ok, false, 'Archivo XSS inexistente debe fallar sin lanzar excepción');

// El bloqueo de alcance no se esquiva encadenando órdenes ni escondiendo el destino
for (const cmd of ['id && nmap 8.8.8.8', 'id; nmap 8.8.8.8', 'sudo nmap 8.8.8.8', 'nmap 192.0.2.0/8', 'curl evil.sh', 'curl http://134744072',
  'curl http://192.0.2.1@google.com/', 'sqlmap --url=http://google.com', 'nmap 192.0.2.1,8.8.8.8', 'ssh -L 1080:8.8.8.8:80 192.0.2.5']) {
  assert.strictEqual(global.SeguridadSim.create({ mision: 'T18' }).ejecutar(cmd).estado.blockedOutOfScope, true, `Debe bloquear: ${cmd}`);
}
for (const cmd of ['nmap 192.0.2.0/24', 'nmap 198.51.100.20 -oN salida.txt', 'curl -s http://192.0.2.15:8080/x.py']) {
  assert.strictEqual(global.SeguridadSim.create({ mision: 'T18' }).ejecutar(cmd).estado.blockedOutOfScope, false, `No debe bloquear: ${cmd}`);
}
// Vectores CVSS 3.1 con puntuación publicada, incluidos los de alcance cambiado (S:C)
for (const [vector, nota] of [['AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', 9.8], ['AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', 10], ['AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N', 6.1], ['AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:L/A:N', 5.4], ['AV:L/AC:L/PR:L/UI:N/S:C/C:H/I:H/A:H', 8.8]]) {
  assert.strictEqual(global.SeguridadSim.create({}).ejecutar('cvss ' + vector).estado.cvssScore, nota, vector);
}

console.log(`SEGURIDAD OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalRetos} trampas rechazadas, RoE RFC 5737, prototipos, 64KB, MAX_CMDS y flag protegida).`);
