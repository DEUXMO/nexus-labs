'use strict';

// Compara el motor con el TypeScript de npm, entero y con todas sus declaraciones, en los programas del curso, y
// guarda lo que contesta en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles, con la carpeta de un «npm install typescript@6.0.3»:
//   node tests/entornos/programacion/typescript/comparar.cjs /tmp/ts/node_modules/typescript
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { programas, simular } = require('./cargar.cjs');

const carpeta = process.argv[2];
if (!carpeta || !fs.existsSync(path.join(carpeta, 'lib', 'tsc.js'))) {
  console.error('Di dónde está el paquete typescript de npm.');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-'));
// «console» llega con las declaraciones del navegador o de Node: aquí se declara igual que en la página.
fs.writeFileSync(path.join(dir, 'consola.d.ts'), 'interface Console { log(...datos: any[]): void }\ndeclare var console: Console;\n');
function real(codigo) {
  fs.writeFileSync(path.join(dir, 'main.ts'), codigo);
  const c = cp.spawnSync('node', [path.resolve(carpeta, 'lib', 'tsc.js'), '--strict', '--target', 'es2020', '--module', 'esnext', '--moduleDetection', 'force', '--lib', 'es2022', '--ignoreConfig', 'consola.d.ts', 'main.ts'], { cwd: dir, encoding: 'utf8' });
  const avisos = [...c.stdout.matchAll(/^main\.ts\((\d+),\d+\): error (TS\d+)/gm)];
  if (avisos.length) {
    // Lo que falta al final se señala en la última línea escrita, no en la vacía que viene después.
    const escritas = codigo.trimEnd().split('\n').length;
    return `${avisos[0][2]}, línea ${Math.min(Number(avisos[0][1]), escritas)}`;
  }
  if (c.status !== 0) return `no se pudo compilar: ${c.stdout}`;
  fs.renameSync(path.join(dir, 'main.js'), path.join(dir, 'main.mjs'));
  const r = cp.spawnSync('node', ['main.mjs'], { cwd: dir, encoding: 'utf8', timeout: 5000 });
  return r.status === 0 ? r.stdout : 'se detiene';
}

const version = JSON.parse(fs.readFileSync(path.join(carpeta, 'package.json'), 'utf8')).version;
const referencia = { compilador: `TypeScript ${version}`, programas: {} };
let distintos = 0;
for (const [nombre, codigo] of programas) {
  const esperado = real(codigo);
  const nuestro = simular(codigo);
  referencia.programas[nombre] = esperado;
  if (esperado !== nuestro) {
    distintos++;
    console.error(`✗ ${nombre}\n  tsc:   ${JSON.stringify(esperado)}\n  motor: ${JSON.stringify(nuestro)}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
console.log(`${programas.length} programas comparados con ${referencia.compilador}: ${distintos} distintos.`);
process.exitCode = distintos ? 1 : 0;
