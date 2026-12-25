'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'linux');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'linux');

for (const rel of ['linux-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, rel), 'utf8'), { filename: rel });
}
assert(global.LinuxSim && global.LinuxComprobar, 'LinuxSim o LinuxComprobar no quedaron expuestos');
assert.strictEqual(global.LinuxComprobar.ids.length, 40, 'Se esperaban 40 validadores LIN-1..10');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;

for (let n = 1; n <= 10; n++) {
  const nivel = JSON.parse(fs.readFileSync(path.join(dirContenido, `LIN-${n}.json`), 'utf8'));
  assert.strictEqual(nivel.id, `LIN-${n}`);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'linux');
    const sol = soluciones[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);

    const resInit = global.LinuxComprobar.validar(reto.id, sol.inicial);
    assert.strictEqual(resInit.ok, false, `${reto.id}: estado inicial aprobó (${resInit.msg})`);

    const resSol = global.LinuxComprobar.validar(reto.id, sol.solucion);
    assert.strictEqual(resSol.ok, true, `${reto.id}: solución oficial falló (${resSol.msg})`);

    const resTrap = global.LinuxComprobar.validar(reto.id, sol.trampa);
    assert.strictEqual(resTrap.ok, false, `${reto.id}: trampa aprobó (${resTrap.msg})`);
  }
}

// Seguridad contra polución de prototipos, profundidad y entrada enorme
const simProto = global.LinuxSim.create();
const rProto = simProto.ejecutar('mkdir __proto__\ntouch constructor\nexport prototype=1');
assert.strictEqual(rProto.ok, false, 'Debe bloquear nombres de prototipo');
assert.strictEqual(({}).polluted, undefined, 'LinuxSim no debe contaminar Object.prototype');
const resBig = global.LinuxComprobar.validar('LIN-1.1.1', 'pwd\n'.repeat(20000));
assert.strictEqual(resBig.ok, false, 'Debe rechazar entradas > 64 KB');

const resMany = global.LinuxSim.create().ejecutar('pwd\n'.repeat(45));
assert.strictEqual(resMany.ok, false, 'Debe rechazar lotes > MAX_CMDS (40)');

const rutaProfunda = Array.from({ length: 35 }, (_, i) => 'd' + i).join('/');
const resProf = global.LinuxSim.create().ejecutar('mkdir -p ' + rutaProfunda);
assert.strictEqual(resProf.ok, false, 'Debe rechazar rutas más profundas que MAX_DEPTH (32)');

const simCp = global.LinuxSim.create();
assert.strictEqual(simCp.ejecutar('cp / /home/alumno').ok, false, 'Debe rechazar cp /');
assert.strictEqual(simCp.ejecutar('cp proyectos proyectos/sub').ok, false, 'Debe rechazar copia autorreferente');

const simBomb = global.LinuxSim.create();
const rBomb = simBomb.ejecutar(
  'echo "01234567890123456789012345678901234567890123456789" > a\n' +
  'cat a a a a a > b\ncat b b b b b > c\ncat c c c c c > d\ncat d d d d d > e\ncat e e e e e > f\ncat f f f f f > g'
);
assert.strictEqual(rBomb.ok, false, 'Debe frenar amplificación exponencial con cat + >');

const simMv = global.LinuxSim.create();
assert.strictEqual(simMv.ejecutar('mv notas.txt .').ok, false, 'mv archivo . avisa de que es el mismo archivo');
assert.strictEqual(simMv.existe('/home/alumno/notas.txt'), 'file', 'mv archivo . no debe borrar el archivo');
assert.strictEqual(simMv.ejecutar('mv proyectos proyectos/sub').ok, false, 'Debe rechazar mv autorreferente');

const simHead = global.LinuxSim.create();
const rHead0 = simHead.ejecutar('head -n 0 logs/app.log');
assert.strictEqual(rHead0.ok, true);
assert.strictEqual(rHead0.salida, '$ head -n 0 logs/app.log', 'head -n 0 debe devolver 0 líneas');

const rCurl = global.LinuxSim.create().ejecutar('curl "http://ejemplo.local/test?a=1"');
const jsonLine = rCurl.salida.split('\n')[1];
assert.doesNotThrow(() => JSON.parse(jsonLine), 'curl simulado debe devolver JSON válido');

// Se comporta como bash: lo que no conoce avisa, y tuberías, comodines y códigos de salida funcionan
for (const [orden, salida] of [
  ['grep ERROR logs/app.log | wc -l', '2\n'], ['A=hola; echo "$A mundo"', 'hola mundo\n'], ["echo '$HOME'", '$HOME\n'],
  ['echo *.txt', 'notas.txt\n'], ['ls nada 2>/dev/null || echo no', 'no\n'], ['false; echo $?', '1\n'],
]) {
  const r = global.LinuxSim.create().ejecutar(orden);
  assert.strictEqual(r.estado.ordenes.map((o) => o.out).join(''), salida, orden);
}
for (const orden of ['LS', 'ls --color', 'cp proyectos copia', 'rm -rf /', './scripts/backup.sh', 'cat logs/app.log > *']) {
  assert.strictEqual(global.LinuxSim.create().ejecutar(orden).ok, false, `Debe avisar: ${orden}`);
}

console.log(`LINUX OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalRetos} trampas rechazadas, cuotas, prototipos, 64KB, MAX_CMDS, MAX_DEPTH y bordes seguros).`);
