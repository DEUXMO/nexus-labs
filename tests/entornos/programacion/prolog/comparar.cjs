'use strict';

// Compara el motor de Prolog con SWI-Prolog en todos los programas del curso y guarda lo que contesta en
// referencia.json, que es lo que usa probar.cjs. real.pl hace con SWI-Prolog lo mismo que el editor.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/prolog/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, parejo, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('swipl', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta SWI-Prolog (en Ubuntu: apt install swi-prolog-nox).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prolog-'));
const real = (codigo, i) => new Promise((listo) => {
  const fuente = path.join(dir, `${i}.pl`);
  fs.writeFileSync(fuente, codigo);
  cp.execFile('swipl', ['-q', path.join(__dirname, 'real.pl'), '--', fuente], { encoding: 'utf8', timeout: 6000, killSignal: 'SIGKILL', maxBuffer: 1 << 22, env: { ...process.env, LC_ALL: 'C.UTF-8' } }, (error, salida) => {
    // Lo que no acaba a tiempo cuenta como error: SWI-Prolog seguiría buscando para siempre.
    listo(parejo(salida.trimEnd().replace('NO SE CARGA', 'NO SE LEE') + (error && error.killed ? '\nERROR' : '')));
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
      console.error(`✗ ${nombre}\n  swipl: ${JSON.stringify(esperados[i])}\n  motor: ${JSON.stringify(nuestro)}`);
    }
  });
  fs.rmSync(dir, { recursive: true, force: true });
  // Un renglón por programa, para que los cambios se lean bien.
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n "interprete": ${JSON.stringify(version.stdout.trim())},\n "programas": {\n${renglones.join(',\n')}\n }\n}\n`);
  console.log(`${programas.length} programas comparados con ${version.stdout.trim()}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
})();
