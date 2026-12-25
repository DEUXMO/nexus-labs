'use strict';

// Compara el motor de C con gcc de verdad en todos los programas del curso y guarda lo que muestra el
// compilador en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/c/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, programas, simular } = require('./cargar.cjs');

// Avisos de gcc que aquí cuentan como error, porque el programa no haría nada fiable.
const AVISOS = ['-Wall', '-Werror=format', '-Werror=format-extra-args', '-Werror=uninitialized', '-Werror=format-security',
  '-Werror=implicit-function-declaration', '-Werror=int-conversion'];

const version = cp.spawnSync('gcc', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta gcc.');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c-'));
const fuente = path.join(dir, 'p.c');
const binario = path.join(dir, 'p');
function real(codigo) {
  fs.writeFileSync(fuente, codigo);
  if (cp.spawnSync('gcc', ['-std=c17', ...AVISOS, '-O1', '-ffp-contract=off', '-o', binario, fuente]).status !== 0) return null;
  return cp.spawnSync(binario, { encoding: 'utf8', timeout: 5000 }).stdout;
}

const referencia = { compilador: version.stdout.split('\n')[0], programas: {} };
let distintos = 0;
for (const [nombre, codigo] of programas) {
  const esperado = real(codigo);
  const nuestro = simular(codigo);
  referencia.programas[nombre] = esperado;
  if (masEstricto.has(nombre) ? nuestro !== null : esperado !== nuestro) {
    distintos++;
    console.error(`✗ ${nombre}\n  gcc:   ${JSON.stringify(esperado)}\n  motor: ${JSON.stringify(nuestro)}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
console.log(`${programas.length} programas comparados con ${referencia.compilador}: ${distintos} distintos.`);
process.exitCode = distintos ? 1 : 0;
