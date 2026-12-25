'use strict';

// Compara el motor de Fortran con gfortran en todos los programas del curso y guarda lo que muestra el
// compilador en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/fortran/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { masEstricto, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('gfortran', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta gfortran (en Ubuntu: apt install gfortran).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fortran-'));
const fuente = path.join(dir, 'p.f90');
const binario = path.join(dir, 'p');
function real(codigo) {
  fs.writeFileSync(fuente, codigo);
  // Con los avisos de listas y de divisiones por cero encendidos: sin ellos, gfortran sigue con un número cualquiera.
  if (cp.spawnSync('gfortran', ['-w', '-fcheck=all', '-ffpe-trap=zero,invalid,overflow', '-o', binario, fuente]).status !== 0) return null;
  const r = cp.spawnSync(binario, { encoding: 'utf8', timeout: 5000 });
  return r.status === 0 ? r.stdout.replace(/ +$/gm, '') : null;
}

const referencia = { compilador: version.stdout.split('\n')[0], programas: {} };
let distintos = 0;
for (const [nombre, codigo] of programas) {
  const esperado = real(codigo);
  const nuestro = simular(codigo);
  referencia.programas[nombre] = masEstricto.has(nombre) ? null : esperado; // ahí gfortran muestra lo que hubiera en la memoria
  if (masEstricto.has(nombre) ? nuestro !== null : esperado !== nuestro) {
    distintos++;
    console.error(`✗ ${nombre}\n  gfortran: ${JSON.stringify(esperado)}\n  motor:    ${JSON.stringify(nuestro)}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
console.log(`${programas.length} programas comparados con ${referencia.compilador}: ${distintos} distintos.`);
process.exitCode = distintos ? 1 : 0;
