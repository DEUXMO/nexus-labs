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
assert.strictEqual(global.LinuxComprobar.ids.length, 84, 'Se esperaban 84 validadores: LIN-1..16 y SEG-19');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;
let totalTrampas = 0;

// Niveles de Seguridad que se hacen en esta terminal (sus retos tienen entorno «linux»).
const dirSeguridad = path.join(raiz, 'internal', 'contenido', 'seguridad');
const niveles = [];
for (let n = 1; n <= 16; n++) niveles.push([path.join(dirContenido, `LIN-${n}.json`), `LIN-${n}`, soluciones]);
niveles.push([path.join(dirSeguridad, 'SEG-19.json'), 'SEG-19', JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones-SEG-19.json'), 'utf8'))]);

for (const [archivo, id, solucionesNivel] of niveles) {
  const nivel = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  assert.strictEqual(nivel.id, id);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'linux');
    const sol = solucionesNivel[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);

    // Con escenario (proyecto final), cada prueba arranca su propia terminal con esos archivos.
    const validar = (texto) => {
      if (!reto.escenario) return global.LinuxComprobar.validar(reto.id, texto);
      const sim = global.LinuxSim.create(reto.escenario);
      return global.LinuxComprobar.validar(reto.id, texto, sim, sim.ejecutar(texto));
    };
    const resInit = validar(sol.inicial);
    assert.strictEqual(resInit.ok, false, `${reto.id}: estado inicial aprobó (${resInit.msg})`);

    const resSol = validar(sol.solucion);
    assert.strictEqual(resSol.ok, true, `${reto.id}: solución oficial falló (${resSol.msg})`);

    for (const trampa of sol.trampas || [sol.trampa]) {
      const resTrap = validar(trampa);
      assert.strictEqual(resTrap.ok, false, `${reto.id}: trampa aprobó (${resTrap.msg})`);
      totalTrampas++;
    }
  }
}

// grep -o muestra solo lo que coincide; con -c sigue contando líneas, como el grep de verdad.
const rTrozo = global.LinuxSim.create().ejecutar('grep -oE "[0-9]+ ERROR" logs/app.log\ngrep -oc ERROR logs/app.log');
assert.deepStrictEqual(rTrozo.estado.ordenes.map((o) => o.out), ['45 ERROR\n22 ERROR\n', '2\n'], 'grep -o y grep -oc');
const rIps = global.LinuxSim.create().ejecutar('grep -oE "[0-9]+:[0-9]+" logs/app.log | head -n 2');
assert.strictEqual(rIps.estado.ordenes[0].out, '09:00\n09:01\n', 'grep -oE muestra un trozo por línea');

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

// Escenarios del proyecto final: solo dentro de /home/alumno, sin prototipos y con su servidor caído.
const simEsc = global.LinuxSim.create({
  archivos: { '../../etc/passwd': 'x', '__proto__/a': 'x', 'b/../../../c': 'x', 'ok/dentro.txt': { contenido: 'hola\n', modo: '640' }, 'malo.txt': { contenido: 'x', modo: '9999' } },
  borrar: ['../../', 'notas.txt'],
  servidorCaido: true
});
assert.strictEqual(simEsc.existe('/etc/passwd'), null, 'El escenario no debe escribir fuera de /home/alumno');
assert.strictEqual(simEsc.existe('/home/c'), null, 'El escenario no debe escapar con ..');
assert.strictEqual(({}).a, undefined, 'El escenario no debe contaminar Object.prototype');
assert.strictEqual(simEsc.leerModo('/home/alumno/ok/dentro.txt'), '640', 'El escenario respeta el modo pedido');
assert.strictEqual(simEsc.leerModo('/home/alumno/malo.txt'), '644', 'Un modo inválido queda en 644');
assert.strictEqual(simEsc.existe('/home/alumno/notas.txt'), null, 'borrar quita archivos del escenario');
assert.strictEqual(simEsc.existe('/home/alumno'), 'dir', 'borrar no puede quitar la carpeta de casa');
assert.strictEqual(simEsc.escucha(3000), false, 'servidorCaido apaga el puerto 3000');
assert.strictEqual(simEsc.ejecutar('curl http://localhost:3000/salud').ok, false, 'Con el servidor caído curl no conecta');
simEsc.ejecutar('nexus-server --port 3000');
assert.strictEqual(simEsc.escucha(3000), true, 'nexus-server arranca si puede leer config/app.conf');
simEsc.reiniciar();
assert.strictEqual(simEsc.escucha(3000), false, 'reiniciar vuelve al escenario, con el servidor caído');
assert.strictEqual(global.LinuxSim.create().ejecutar('nexus-server --port 3000').ok, false, 'Sin escenario el servidor ya está en ejecución');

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

// sed y awk (LIN-12): las formas habituales dan lo mismo que en Linux y lo raro avisa sin colgar la página.
for (const [orden, salida] of [
  ["echo 'a-b-a' | sed 's/a/x/g'", 'x-b-x\n'], ["echo 'a-b-a' | sed 's/a/x/'", 'x-b-a\n'],
  ["sed -n '2p' logs/app.log | wc -l", '1\n'], ["sed '/INFO/d' logs/app.log | wc -l", '2\n'],
  ["echo 'uno dos' | sed 's/\\(uno\\) \\(dos\\)/\\2 \\1/'", 'dos uno\n'], ["echo 'ruta/a' | sed 's|/|-|'", 'ruta-a\n'],
  ["echo 'uno dos tres' | awk '{print $2}'", 'dos\n'], ["echo 'uno dos tres' | awk '{print $NF, NF}'", 'tres 3\n'],
  ["echo '5 7' | awk '{print $1 + $2, $1 * $2}'", '12 35\n'], ["echo 'x' | awk 'BEGIN {print \"hola\"}'", 'hola\n'],
  ["grep -c ERROR logs/app.log | awk '{print \"errores:\", $1}'", 'errores: 2\n'],
  ["echo 'total' | awk '$1 > 100'", 'total\n'], ["echo '99' | awk '$1 > 100'", ''],
]) {
  if (salida === null) continue;
  const r = global.LinuxSim.create().ejecutar(orden);
  assert.strictEqual(r.estado.ordenes.map((o) => o.out).join(''), salida, orden);
}
for (const orden of ["sed 's/a/b' notas.txt", "sed 'y/a/b/' notas.txt", 'sed -i notas.txt', "awk '{print $1' notas.txt",
  "awk '{ while (1) print }' notas.txt", "awk '{print $1/0}' notas.txt", "sed -E 's/(a+)+$/x/' notas.txt", "awk -F:: '{print}' notas.txt"]) {
  assert.strictEqual(global.LinuxSim.create().ejecutar(orden).ok, false, `Debe avisar: ${orden}`);
}
{
  const simSed = global.LinuxSim.create();
  simSed.ejecutar('chmod 400 notas.txt');
  assert.strictEqual(simSed.ejecutar("sed -i 's/Linux/bash/' notas.txt").ok, false, 'sed -i respeta el permiso de escritura');
  assert.strictEqual(simSed.leerArchivo('/home/alumno/notas.txt').contenido, 'Apuntes iniciales de Linux\n', 'sed -i sin permiso no cambia el archivo');
  const simA = global.LinuxSim.create();
  simA.ejecutar("awk '{__proto__ = 1}' notas.txt");
  assert.strictEqual(({}).polluted, undefined, 'awk no contamina Object.prototype');
}

// Scripts (LIN-13): $1, $#, if, for, test y exit se comportan como en bash, y lo que no está avisa.
{
  const sim = global.LinuxSim.create();
  sim.ejecutar(["echo 'if [ -z \"$1\" ]; then echo \"Falta\"; exit 3; fi' > s.sh", "echo 'echo \"$1 y $2 ($# datos)\"' >> s.sh"].join('\n'));
  const r = sim.ejecutar('bash s.sh; echo $?\nbash s.sh uno dos');
  assert.strictEqual(r.estado.ordenes.slice(-3).map((o) => o.out).join(''), 'Falta\n3\nuno y dos (2 datos)\n', 'argumentos y exit en un script');
}
for (const [orden, salida] of [
  ['for n in 1 2 3; do echo $n; done', '1\n2\n3\n'], ['if [ -d logs ]; then echo si; else echo no; fi', 'si\n'],
  ['if [ -f nada ]; then echo si; else echo no; fi', 'no\n'], ['[ 3 -gt 2 ] && echo mayor', 'mayor\n'],
]) {
  // Una línea con if o for guarda sus órdenes de dentro y, al final, todo lo que mostró junto.
  const os = global.LinuxSim.create().ejecutar(orden).estado.ordenes;
  const got = /^(if|for) /.test(orden) ? os[os.length - 1].out : os.map((o) => o.out).join('');
  assert.strictEqual(got, salida, orden);
}
for (const orden of ['exit', 'fi', 'then echo x', 'while true; do echo x; done', 'for f in a; do echo $f', '[ -f notas.txt',
  'if [ -f notas.txt ]; then echo x', 'for __proto__ in a; do echo x; done', '[ a -eq 1 ]']) {
  assert.strictEqual(global.LinuxSim.create().ejecutar(orden).ok, false, `Debe avisar: ${orden}`);
}
{
  // Un script que se llama a sí mismo o que da muchas vueltas se corta sin colgar la página.
  const sim = global.LinuxSim.create();
  sim.ejecutar("echo 'bash bucle.sh' > bucle.sh");
  assert.strictEqual(sim.ejecutar('bash bucle.sh').ok, false, 'un script que se llama a sí mismo se corta');
  const muchas = Array.from({ length: 30 }, (_, i) => 'a' + i).join(' ');
  sim.ejecutar(`echo 'for x in ${muchas}; do for y in ${muchas}; do echo $x$y; done; done' > vueltas.sh`);
  assert.strictEqual(sim.ejecutar('bash vueltas.sh').ok, false, 'demasiados pasos se cortan');
  assert.strictEqual(sim.estado().env.x, undefined, 'las variables del script no se quedan en la terminal');
}

// tar y gzip (LIN-14): crean, listan y recuperan, respetan permisos y ocupan menos en disco.
{
  const sim = global.LinuxSim.create();
  const r = sim.ejecutar('tar -czf r.tar.gz config/ logs/\ntar -tzf r.tar.gz\nrm -r logs\ntar -xzf r.tar.gz\ncat logs/app.log | wc -l');
  assert.strictEqual(r.estado.ordenes[1].out, 'config/\nconfig/app.conf\nlogs/\nlogs/app.log\n', 'tar -t lista lo empaquetado');
  assert.strictEqual(r.estado.ordenes[4].out, '5\n', 'tar -x recupera lo borrado');
  assert.strictEqual(sim.leerModo('/home/alumno/config/app.conf'), '600', 'tar conserva los permisos');
  sim.ejecutar('for i in 1 2 3 4 5 6 7 8 9 10; do cat logs/app.log >> g.log; done\ncp g.log g2.log\ngzip g.log');
  assert(sim.leerArchivo('/home/alumno/g.log.gz').contenido.length < sim.leerArchivo('/home/alumno/g2.log').contenido.length / 2, 'gzip ocupa menos');
  assert.strictEqual(sim.existe('/home/alumno/g.log'), null, 'gzip quita el original');
  assert.strictEqual(sim.ejecutar('gunzip g.log.gz').ok && sim.leerArchivo('/home/alumno/g.log').contenido, sim.leerArchivo('/home/alumno/g2.log').contenido, 'gunzip lo devuelve igual');
  sim.ejecutar('echo hola > r.tar.gz');
  assert.strictEqual(sim.ejecutar('tar -tzf r.tar.gz').ok, false, 'escribir encima de un paquete lo deja como texto');
}
for (const orden of ['tar -czf a.tgz', 'tar -cxf a.tgz notas.txt', 'tar -tzf notas.txt', 'gzip logs', 'gunzip notas.txt', 'tar -czf a.tgz ../', 'tar -xzf nada.tgz',
  'tar -czf a.tgz notas.txt\ntar -xzf a.tgz -C nada']) {
  assert.strictEqual(global.LinuxSim.create().ejecutar(orden).ok, false, `Debe avisar: ${orden}`);
}

// sudo, apt y systemctl (LIN-15): sin sudo no se cambia el sistema, y el servicio nexus va de la mano del puerto 3000.
{
  const sim = global.LinuxSim.create();
  for (const orden of ['apt install tree', 'systemctl restart nexus', 'tree logs', 'sudo apt install nada', 'sudo sudo ls', 'sudo bash', 'systemctl status nada', 'journalctl -u nada']) {
    assert.strictEqual(sim.ejecutar(orden).ok, false, `Debe avisar: ${orden}`);
  }
  assert.strictEqual(sim.ejecutar('whoami').estado.ordenes.pop().out, 'alumno\n', 'sudo no se queda puesto');
  sim.ejecutar('sudo systemctl stop nexus');
  assert.strictEqual(sim.escucha(3000), false, 'parar nexus cierra el puerto 3000');
  assert.strictEqual(sim.ejecutar('systemctl is-active nexus').estado.ordenes.pop().out, 'inactive\n');
  sim.ejecutar('sudo systemctl start nexus');
  assert.strictEqual(sim.escucha(3000), true, 'arrancar nexus abre el puerto 3000');
  sim.ejecutar('sudo apt install tree cowsay\nsudo apt remove cowsay');
  assert.strictEqual(sim.instalado('tree') && !sim.instalado('cowsay'), true, 'apt instala y quita');
}
{
  // Proyecto final: la app caída también se ve caída en systemctl, con su causa en el diario.
  const caida = global.LinuxSim.create({ archivos: { 'config/app.conf': { contenido: 'PORT=3000\n', modo: '000' } }, servidorCaido: true });
  assert.match(caida.ejecutar('journalctl -u nexus -n 2').estado.ordenes.pop().out, /Permiso denegado/);
  assert.strictEqual(caida.ejecutar('sudo systemctl start nexus').ok, false, 'sin permiso de lectura no arranca');
  caida.ejecutar('chmod 600 config/app.conf\nsudo systemctl start nexus');
  assert.strictEqual(caida.escucha(3000), true, 'con el permiso arreglado arranca');
}

// cron y ssh (LIN-16): crontab revisa cada campo, y respaldo es otro equipo con su propio disco.
for (const linea of ['61 * * * * x', '* 24 * * * x', '* * 0 * * x', '* * * 13 * x', '* * * * 8 x', '@daily x', '* * * * *', '5-1 * * * * x']) {
  assert.strictEqual(global.LinuxSim.create().ejecutar(`echo '${linea}' > t\ncrontab t`).ok, false, `crontab debe rechazar: ${linea}`);
}
{
  const r = global.LinuxSim.create().ejecutar("echo '0 3 * * 1 x' > t\ncrontab t");
  assert.match(r.estado.ordenes.pop().out, /lun 28 dic 2026 03:00/, 'la próxima vez de los lunes a las 3 es el lunes siguiente');
  const sim = global.LinuxSim.create();
  assert.strictEqual(sim.ejecutar('ssh alumno@respaldo').ok, false, 'sin llave autorizada no se entra');
  sim.ejecutar('ssh-keygen -t ed25519\nssh-copy-id alumno@respaldo\nssh alumno@respaldo\nrm -r respaldos\nexit');
  assert.strictEqual(sim.existe('/home/alumno/proyectos'), 'dir', 'lo que se borra en respaldo no toca nexus-srv');
  assert.strictEqual(sim.remoto('/home/alumno/respaldos'), null, 'en respaldo sí se borró');
  assert.strictEqual(sim.estado().hostname, 'nexus-srv', 'exit vuelve a nexus-srv');
  assert.strictEqual(sim.leerModo('/home/alumno/.ssh/id_ed25519'), '600', 'la llave privada queda en 600');
  for (const orden of ['ssh otro', 'ssh root@respaldo', 'ssh -p 2222 respaldo', 'scp notas.txt notas2.txt', 'scp nada alumno@respaldo:', 'ssh-keygen -t dsa', 'ssh-keygen', 'crontab -e']) {
    assert.strictEqual(sim.ejecutar(orden).ok, false, `Debe avisar: ${orden}`);
  }
}

console.log(`LINUX OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalTrampas} trampas rechazadas, escenarios, cuotas, prototipos, 64KB, MAX_CMDS, MAX_DEPTH y bordes seguros).`);
