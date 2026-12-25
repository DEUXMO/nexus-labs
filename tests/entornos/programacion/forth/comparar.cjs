'use strict';

// Compara el motor de Forth con gforth en todos los programas del curso y guarda lo que contesta en
// referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/forth/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('gforth', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta gforth (en Ubuntu: apt install gforth).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forth-'));
const fuente = path.join(dir, 'p.fs');
const FIN = '\u0001';
// Al terminar, gforth enseña la pila con la marca delante. Si algo falla antes, la marca no sale.
function real(codigo) {
  fs.writeFileSync(fuente, codigo);
  const pila = `: fin-del-curso 1 emit depth 0 ?do depth i - 1- pick 0 .r space loop ; fin-del-curso bye`;
  const r = cp.spawnSync('gforth', [fuente, '-e', pila], { encoding: 'utf8', input: '', timeout: 10000 });
  const i = r.stdout.indexOf(FIN);
  return i < 0 ? 'ERROR' : `${r.stdout.slice(0, i)}|${r.stdout.slice(i + 1).trim()}`;
}
module.exports = { real };
if (require.main !== module) return;

const referencia = { interprete: (version.stdout + version.stderr).trim(), programas: {} };
let distintos = 0;
for (const [nombre, codigo] of programas) {
  const esperado = real(codigo);
  const nuestro = simular(codigo);
  referencia.programas[nombre] = esperado;
  if (masEstricto.has(nombre) ? nuestro !== 'ERROR' : esperado !== nuestro) {
    distintos++;
    console.error(`✗ ${nombre}\n${codigo}  gforth: ${JSON.stringify(esperado)}\n  motor:  ${JSON.stringify(nuestro)}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
console.log(`${programas.length} programas comparados con ${referencia.interprete}: ${distintos} distintos.`);
process.exitCode = distintos ? 1 : 0;
