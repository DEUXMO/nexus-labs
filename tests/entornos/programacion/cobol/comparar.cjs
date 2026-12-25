'use strict';

// Compara el simulador con GnuCOBOL de verdad (cobc) en todos los programas del curso y guarda lo que
// muestra el compilador en referencia.json, que es lo que usa probar.cjs (la CI no tiene cobc).
// También ejecuta en cobc cada solución con los datos de cada caso, para saber que lo que pide el reto es cierto.
// Se pasa a mano al cambiar el simulador o los niveles: node tests/entornos/programacion/cobol/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { disco, masEstricto, niveles, programas, simular, soluciones } = require('./cargar.cjs');

const version = cp.spawnSync('cobc', ['--version'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta GnuCOBOL (en Ubuntu: apt install gnucobol3).');
  process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cobol-'));
const correr = (que, args, opciones) => new Promise((listo) => {
  cp.execFile(que, args, { encoding: 'utf8', ...opciones }, (error, salida) => listo({ error, salida }));
});
const lineas = (l) => l.map((t) => `${t}\n`).join('');

// Lo que muestra el programa en cobc y, detrás, los archivos que escribe; null si no compila, se cae o no termina.
let n = 0;
async function real(codigo, caso) {
  const casa = path.join(dir, `p${n++}`);   // los archivos de ejemplo, recién puestos en cada programa
  fs.mkdirSync(casa);
  fs.writeFileSync(`${casa}.cob`, codigo);
  if ((await correr('cobc', ['-x', '-free', '-O0', '-o', `${casa}.bin`, `${casa}.cob`])).error) return null;
  const antes = disco(caso);
  Object.keys(antes).forEach((a) => fs.writeFileSync(path.join(casa, a), lineas(antes[a])));
  const r = await correr(`${casa}.bin`, [], { cwd: casa, timeout: 3000 });
  if (r.error) return null;
  const escritos = fs.readdirSync(casa).sort().map((a) => [a, fs.readFileSync(path.join(casa, a), 'utf8')])
    .filter(([a, t]) => !antes[a] || t !== lineas(antes[a]));
  // GnuCOBOL deja ceros binarios en la línea de un archivo que nadie llenó; el simulador, espacios.
  const todo = r.salida + escritos.map(([a, t]) => `== ${a}\n${t}`).join('');
  return todo.includes('\0') ? todo.replace(/\0/g, ' ').replace(/ +$/gm, '') : todo;
}

// El programa con otros valores iniciales, como si los hubiera escrito el alumno.
function conEntradas(codigo, entradas) {
  return Object.keys(entradas || {}).reduce((c, dato) => {
    const v = entradas[dato];
    const linea = new RegExp(`^(\\s*\\d\\d\\s+${dato}\\s.*?VALUE\\s+)("[^"]*"|[-+.\\d]*\\d|ZEROS?|SPACES?)`, 'mi');
    if (!linea.test(c)) throw new Error(`No encuentro el VALUE de ${dato}`);
    return c.replace(linea, (_, a) => a + (typeof v === 'number' ? v : `"${v}"`));
  }, codigo);
}

async function principal() {
  const referencia = { compilador: version.stdout.split('\n')[0], programas: {} };
  let distintos = 0;
  const tareas = programas.map(([nombre, codigo]) => async () => {
    const esperado = await real(codigo);
    const nuestro = simular(codigo);
    referencia.programas[nombre] = esperado;
    if (masEstricto.has(nombre) ? nuestro !== null : esperado !== nuestro) {
      distintos++;
      console.error(`✗ ${nombre}\n  cobc:      ${JSON.stringify(esperado)}\n  simulador: ${JSON.stringify(nuestro)}`);
    }
  });
  let casos = 0;
  niveles.forEach((nivel) => nivel.retos.forEach((reto) => reto.comprobar.casos.forEach((caso, i) => {
    if (!caso.salida && !caso.escribe) return;
    casos++;
    tareas.push(async () => {
      const sale = await real(conEntradas(soluciones[reto.id].solucion, caso.entradas), caso);
      const limpio = (t) => t.replace(/ +$/gm, '');
      const [pantalla, ...escritos] = limpio(sale === null ? '✗' : sale).split(/^== /m);
      const pide = Object.keys(caso.escribe || {}).sort().map((a) => `${a}\n${lineas(caso.escribe[a])}`);
      if ((caso.salida && pantalla !== limpio(lineas(caso.salida))) || (caso.escribe && escritos.join('') !== pide.join(''))) {
        distintos++;
        console.error(`✗ ${reto.id} caso ${i + 1}: cobc da ${JSON.stringify(sale)}`);
      }
    });
  })));
  const total = tareas.length;
  await Promise.all(Array.from({ length: os.cpus().length }, async () => { while (tareas.length) await tareas.shift()(); }));

  // En el orden del curso, para que un cambio se lea bien en el diff.
  const orden = {};
  programas.forEach(([nombre]) => { orden[nombre] = referencia.programas[nombre]; });
  referencia.programas = orden;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
  console.log(`${total - casos} programas y ${casos} casos comparados con ${referencia.compilador}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
}
principal();
