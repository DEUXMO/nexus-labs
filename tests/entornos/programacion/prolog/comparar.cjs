'use strict';

// Compara el motor de Prolog con SWI-Prolog en todos los programas del curso y guarda lo que contesta en
// referencia.json, que es lo que usa probar.cjs. real.pl hace con SWI-Prolog lo mismo que el editor.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/prolog/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('swipl', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta SWI-Prolog (en Ubuntu: apt install swi-prolog-nox).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prolog-'));
const fuente = path.join(dir, 'p.pl');
function real(codigo) {
  fs.writeFileSync(fuente, codigo);
  const r = cp.spawnSync('swipl', ['-q', path.join(__dirname, 'real.pl'), '--', fuente], { encoding: 'utf8', input: '', timeout: 10000, env: { ...process.env, LC_ALL: 'C.UTF-8' } });
  return r.stdout.trimEnd().replace('NO SE CARGA', 'NO SE LEE');
}

const referencia = { interprete: version.stdout.trim(), programas: {} };
let distintos = 0;
for (const [nombre, codigo] of programas) {
  const esperado = real(codigo);
  const nuestro = simular(codigo);
  referencia.programas[nombre] = esperado;
  if (masEstricto.has(nombre) ? nuestro !== 'NO SE LEE' : esperado !== nuestro) {
    distintos++;
    console.error(`✗ ${nombre}\n  swipl: ${JSON.stringify(esperado)}\n  motor: ${JSON.stringify(nuestro)}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
console.log(`${programas.length} programas comparados con ${referencia.interprete}: ${distintos} distintos.`);
process.exitCode = distintos ? 1 : 0;
