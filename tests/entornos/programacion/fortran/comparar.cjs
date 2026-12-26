'use strict';

// Compara el motor de Fortran con gfortran en todos los programas del curso y guarda lo que muestra el
// compilador en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/fortran/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { entero, masEstricto, programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('gfortran', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta gfortran (en Ubuntu: apt install gfortran).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fortran-'));
const lanzar = (que, args, carpeta) => new Promise((listo) => {
  cp.execFile(que, args, { cwd: carpeta, encoding: 'utf8', timeout: 8000, killSignal: 'SIGKILL', maxBuffer: 1 << 24 }, (error, salida) => listo(error ? null : salida)).stdin.end();
});
async function real(codigo, i) {
  const carpeta = path.join(dir, String(i));
  fs.mkdirSync(carpeta);
  fs.writeFileSync(path.join(carpeta, 'p.f90'), codigo);
  // Con los avisos de listas y de divisiones por cero encendidos: sin ellos, gfortran sigue con un número cualquiera.
  if (await lanzar('gfortran', ['-w', '-fcheck=all', '-ffpe-trap=zero,invalid,overflow', '-o', 'p', 'p.f90'], carpeta) === null) return null;
  const salida = await lanzar(path.join(carpeta, 'p'), [], carpeta);
  return salida === null ? null : salida.replace(/ +$/gm, '');
}

(async () => {
  const esperados = [];
  const faltan = programas.map(([, codigo, caso], i) => async () => { esperados[i] = await real(entero(codigo, caso), i); });
  await Promise.all(Array.from({ length: os.cpus().length }, async () => {
    for (let f = faltan.shift(); f; f = faltan.shift()) await f();
  }));
  const renglones = [];
  let distintos = 0;
  programas.forEach(([nombre, codigo, caso], i) => {
    const esperado = masEstricto.has(nombre) ? null : esperados[i]; // ahí gfortran muestra lo que hubiera en la memoria
    const nuestro = simular(codigo, caso);
    renglones.push(`  ${JSON.stringify(nombre)}: ${JSON.stringify(esperado)}`);
    if (nuestro !== esperado) {
      distintos++;
      console.error(`✗ ${nombre}\n  gfortran: ${JSON.stringify(esperados[i])}\n  motor:    ${JSON.stringify(nuestro)}`);
    }
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const compilador = version.stdout.split('\n')[0];
  // Un renglón por programa, para que los cambios se lean bien.
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n "compilador": ${JSON.stringify(compilador)},\n "programas": {\n${renglones.join(',\n')}\n }\n}\n`);
  console.log(`${programas.length} programas comparados con ${compilador}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
})();
