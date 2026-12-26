'use strict';

// Compara el motor de Forth con gforth en todos los programas del curso y guarda lo que contesta en
// referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/forth/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, parejo, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('gforth', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta gforth (en Ubuntu: apt install gforth).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forth-'));
const FIN = '\u0001';
// Al terminar, gforth enseña la pila con la marca delante. Si algo falla antes, la marca no sale.
const PILA = ': fin-del-curso 1 emit depth 0 ?do depth i - 1- pick 0 .r space loop ; fin-del-curso bye';
const real = (codigo, i) => new Promise((listo) => {
  const fuente = path.join(dir, `${i}.fs`);
  fs.writeFileSync(fuente, codigo);
  cp.execFile('gforth', [fuente, '-e', PILA], { encoding: 'utf8', timeout: 6000, killSignal: 'SIGKILL', maxBuffer: 1 << 24 }, (error, salida) => {
    const f = salida.indexOf(FIN);
    // Lo que no acaba a tiempo o muestra sin parar cuenta como error, igual que en el editor.
    listo(f < 0 ? 'ERROR' : parejo(`${salida.slice(0, f)}|${salida.slice(f + 1).trim()}`));
  }).stdin.end();
});

(async () => {
  const esperados = [];
  const faltan = programas.map(([, codigo], i) => async () => { esperados[i] = await real(codigo, i); });
  await Promise.all(Array.from({ length: os.cpus().length }, async () => {
    for (let f = faltan.shift(); f; f = faltan.shift()) await f();
  }));
  const renglones = [];
  let distintos = 0;
  programas.forEach(([nombre, codigo], i) => {
    const nuestro = simular(codigo);
    renglones.push(`  ${JSON.stringify(nombre)}: ${JSON.stringify(esperados[i])}`);
    if (nuestro !== (masEstricto.has(nombre) ? masEstricto.get(nombre) : esperados[i])) {
      distintos++;
      console.error(`✗ ${nombre}\n  gforth: ${JSON.stringify(esperados[i])}\n  motor: ${JSON.stringify(nuestro)}`);
    }
  });
  fs.rmSync(dir, { recursive: true, force: true });
  // Un renglón por programa, para que los cambios se lean bien.
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n "interprete": ${JSON.stringify((version.stdout + version.stderr).trim())},\n "programas": {\n${renglones.join(',\n')}\n }\n}\n`);
  console.log(`${programas.length} programas comparados con ${(version.stdout + version.stderr).trim()}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
})();
