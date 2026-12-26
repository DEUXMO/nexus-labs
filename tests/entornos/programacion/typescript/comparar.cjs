'use strict';

// Compara el motor con el TypeScript de npm, entero y con todas sus declaraciones, en los programas del curso, y
// guarda lo que contesta en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles, con la carpeta de un «npm install typescript@6.0.3»:
//   node tests/entornos/programacion/typescript/comparar.cjs /tmp/ts/node_modules/typescript
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { programas, simular } = require('./cargar.cjs');

const carpeta = path.resolve(process.argv[2] || (workerData && workerData.carpeta) || '.');

// ---------- Cada trabajador compila con el compilador de npm y ejecuta el resultado en su propio Node ----------

if (!isMainThread) {
  const ts = require(path.join(carpeta, 'lib', 'typescript.js'));
  const { dir } = workerData;
  const consola = path.join(dir, 'consola.d.ts');
  const { options } = ts.convertCompilerOptionsFromJson({
    strict: true, target: 'es2020', module: 'esnext', moduleDetection: 'force', lib: ['es2022'], types: [],
  }, dir);
  const casa = ts.createCompilerHost(options);
  const leer = casa.getSourceFile.bind(casa);
  const guardadas = new Map(); // las declaraciones son las mismas en todos
  casa.getSourceFile = (n, ...mas) => {
    if (!n.endsWith('.d.ts')) return leer(n, ...mas);
    if (!guardadas.has(n)) guardadas.set(n, leer(n, ...mas));
    return guardadas.get(n);
  };
  parentPort.on('message', ({ i, codigo }) => {
    const fuente = path.join(dir, `p${i}.ts`);
    fs.writeFileSync(fuente, codigo);
    const programa = ts.createProgram([consola, fuente], options, casa);
    const archivo = programa.getSourceFile(fuente);
    let avisos = programa.getSyntacticDiagnostics(archivo);
    if (!avisos.length) avisos = programa.getSemanticDiagnostics(archivo); // igual que tsc: primero, que esté bien escrito
    if (avisos.length) {
      const linea = avisos[0].file.getLineAndCharacterOfPosition(avisos[0].start).line + 1;
      // Lo que falta al final se señala en la última línea escrita, no en la vacía que viene después.
      parentPort.postMessage({ i, sale: `TS${avisos[0].code}, línea ${Math.min(linea, codigo.trimEnd().split('\n').length)}` });
      return;
    }
    programa.emit();
    const hecho = path.join(dir, `p${i}.mjs`);
    fs.renameSync(path.join(dir, `p${i}.js`), hecho);
    const r = cp.spawnSync('node', [hecho], { cwd: dir, encoding: 'utf8', timeout: 5000 });
    // Un ciclo sin final muestra texto hasta que se le corta: en el editor también se detiene.
    parentPort.postMessage({ i, sale: r.status === 0 ? r.stdout.replace(/\n {4}at .*/g, '') : 'se detiene' });
  });
} else {
  if (!process.argv[2] || !fs.existsSync(path.join(carpeta, 'lib', 'typescript.js'))) {
    console.error('Di dónde está el paquete typescript de npm.');
    process.exit(1);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-'));
  // «console» llega con las declaraciones del navegador o de Node: aquí se declara igual que en la página.
  fs.writeFileSync(path.join(dir, 'consola.d.ts'), 'interface Console { log(...datos: any[]): void }\ndeclare var console: Console;\n');
  const esperados = [];
  let sigue = 0;
  let quedan = programas.length;
  const terminar = () => {
    const version = JSON.parse(fs.readFileSync(path.join(carpeta, 'package.json'), 'utf8')).version;
    const renglones = [];
    let distintos = 0;
    programas.forEach(([nombre, codigo], i) => {
      const nuestro = simular(codigo);
      renglones.push(`  ${JSON.stringify(nombre)}: ${JSON.stringify(esperados[i])}`);
      if (esperados[i] !== nuestro) {
        distintos++;
        console.error(`✗ ${nombre}\n  tsc:   ${JSON.stringify(esperados[i]).slice(0, 300)}\n  motor: ${JSON.stringify(nuestro).slice(0, 300)}`);
      }
    });
    fs.rmSync(dir, { recursive: true, force: true });
    // Un renglón por programa, para que los cambios se lean bien.
    fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n "compilador": "TypeScript ${version}",\n "programas": {\n${renglones.join(',\n')}\n }\n}\n`);
    console.log(`${programas.length} programas comparados con TypeScript ${version}: ${distintos} distintos.`);
    process.exit(distintos ? 1 : 0);
  };
  for (let n = 0; n < Math.min(os.cpus().length, 8); n++) {
    const trabajador = new Worker(__filename, { workerData: { carpeta, dir }, argv: [carpeta] });
    const dar = () => { if (sigue < programas.length) { trabajador.postMessage({ i: sigue, codigo: programas[sigue][1] }); sigue++; } };
    trabajador.on('message', ({ i, sale }) => { esperados[i] = sale; if (--quedan) dar(); else terminar(); });
    trabajador.on('error', (e) => { throw e; });
    dar();
  }
}
