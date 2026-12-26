'use strict';

// El motor ya es Lua de verdad: aquí se comprueba que la caja que lo rodea no cambia lo que muestra un programa.
// Se compara con el lua5.4 de la terminal y se guarda en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/lua/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parejo, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('lua5.4', ['-v'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta Lua (en Ubuntu: apt install lua5.4).');
  process.exit(1);
}
(async () => {
  const referencia = { interprete: version.stdout.split('  ')[0], programas: {} };
  let distintos = 0;
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'lua-'));
  const esperados = new Map();
  const faltan = programas.map(([nombre, codigo], i) => () => new Promise((listo) => {
    // Cada programa en su carpeta y siempre como main.lua, que es el nombre que sale en los avisos.
    const suya = path.join(carpeta, String(i));
    fs.mkdirSync(suya);
    fs.writeFileSync(path.join(suya, 'main.lua'), codigo);
    cp.execFile('lua5.4', ['main.lua'], { cwd: suya, encoding: 'utf8', timeout: 2000, killSignal: 'SIGKILL', maxBuffer: 1 << 20 }, (error, stdout) => {
      esperados.set(nombre, { bien: !error, texto: parejo(stdout) });
      listo();
    });
  }));
  await Promise.all(Array.from({ length: os.cpus().length }, async () => {
    for (let f = faltan.shift(); f; f = faltan.shift()) await f();
  }));
  fs.rmSync(carpeta, { recursive: true, force: true });
  for (const [nombre, codigo] of programas) {
    const esperado = esperados.get(nombre);
    const nuestro = await simular(codigo);
    referencia.programas[nombre] = esperado;
    if (JSON.stringify(esperado) !== JSON.stringify(nuestro)) {
      distintos++;
      console.error(`✗ ${nombre}\n  lua:   ${JSON.stringify(esperado)}\n  motor: ${JSON.stringify(nuestro)}`);
    }
  }
  // Un renglón por programa, para que los cambios se lean bien.
  const renglones = Object.keys(referencia.programas).map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(referencia.programas[n])}`);
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n "interprete": ${JSON.stringify(referencia.interprete)},\n "programas": {\n${renglones.join(',\n')}\n }\n}\n`);
  console.log(`${programas.length} programas comparados con ${referencia.interprete}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
})();
