'use strict';

// Compara el simulador con GnuCOBOL de verdad (cobc) en todos los programas del curso y guarda lo que
// muestra el compilador en referencia.json, que es lo que usa probar.cjs (la CI no tiene cobc).
// Se pasa a mano al cambiar el simulador o los niveles: node tests/entornos/programacion/cobol/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('cobc', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta GnuCOBOL (en Ubuntu: apt install gnucobol3).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cobol-'));
const fuente = path.join(dir, 'p.cob');
const binario = path.join(dir, 'p');
function real(codigo) {
  fs.writeFileSync(fuente, codigo);
  if (cp.spawnSync('cobc', ['-x', '-free', '-O0', '-o', binario, fuente]).status !== 0) return null;
  // Un ciclo sin final no tiene resultado: se corta y cuenta como programa que no termina.
  const r = cp.spawnSync(binario, { encoding: 'utf8', timeout: 1500 });
  return r.error || r.signal ? null : r.stdout;
}

const referencia = { compilador: version.stdout.split('\n')[0], programas: {} };
let distintos = 0;
for (const [nombre, codigo] of programas) {
  const esperado = real(codigo);
  const nuestro = simular(codigo);
  referencia.programas[nombre] = esperado;
  if (masEstricto.has(nombre) ? nuestro !== null : esperado !== nuestro) {
    distintos++;
    console.error(`✗ ${nombre}\n  cobc:      ${JSON.stringify(esperado)}\n  simulador: ${JSON.stringify(nuestro)}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
console.log(`${programas.length} programas comparados con ${referencia.compilador}: ${distintos} distintos.`);
process.exitCode = distintos ? 1 : 0;
