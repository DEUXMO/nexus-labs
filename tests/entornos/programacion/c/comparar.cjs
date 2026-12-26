'use strict';

// Compara el motor de C con los compiladores de verdad en todos los programas del curso y guarda lo que
// muestran en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/c/comparar.cjs
//
// Cada programa se compila dos veces, con vigilancia, porque C no avisa de estos fallos por su cuenta:
//   gcc:   salirse de una lista, usar memoria devuelta, dividir entre cero, un número que no cabe
//   clang: usar un dato que todavía no tiene valor
// Si alguna de las dos se queja, el programa cuenta como «no funciona», y el motor tiene que decir lo mismo.
// Además, cada caso de las soluciones (la función sola, u otros valores en main) se repite en gcc.
const cp = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { correr, masEstricto, niveles, programas, simular, soluciones } = require('./cargar.cjs');

// Avisos de gcc que aquí cuentan como error, porque el programa no haría nada fiable.
const AVISOS = ['-Wall', '-Werror=format', '-Werror=format-extra-args', '-Werror=uninitialized', '-Werror=format-security',
  '-Werror=implicit-function-declaration', '-Werror=int-conversion', '-Werror=incompatible-pointer-types', '-Werror=discarded-qualifiers'];
const GCC = ['gcc', '-std=c17', ...AVISOS, '-O1', '-ffp-contract=off', '-fsanitize=address,undefined', '-fno-sanitize-recover=all'];
const CLANG = ['clang', '-std=c17', '-w', '-O0', '-ffp-contract=off', '-fsanitize=memory'];

const version = cp.spawnSync('gcc', ['--version'], { encoding: 'utf8' });
for (const c of ['gcc', 'clang']) {
  if (cp.spawnSync(c, ['--version']).error) { console.error(`Falta ${c}.`); process.exit(1); }
}

// Lo ya compilado se recuerda, para que repetir la comparación sea rápido.
const cache = path.join(os.tmpdir(), 'nexus-c-comparar');
fs.mkdirSync(cache, { recursive: true });
const lanzar = (orden, args, opciones) => new Promise((listo) => {
  cp.execFile(orden, args, { encoding: 'utf8', timeout: 10000, killSignal: 'SIGKILL', maxBuffer: 1 << 22, ...opciones }, (error, stdout) => listo({ error, stdout }));
});
async function pasar(compilador, codigo, fugas) {
  const clave = path.join(cache, crypto.createHash('sha256').update([...compilador, String(!!fugas), codigo].join('\0')).digest('hex'));
  if (fs.existsSync(`${clave}.json`)) return JSON.parse(fs.readFileSync(`${clave}.json`, 'utf8'));
  fs.writeFileSync(`${clave}.c`, codigo);
  let sale = null;
  if (!(await lanzar(compilador[0], [...compilador.slice(1), '-o', clave, `${clave}.c`, '-lm'], { timeout: 60000 })).error) {
    const r = await lanzar(clave, [], { env: { ...process.env, ASAN_OPTIONS: `detect_leaks=${fugas ? 1 : 0}:detect_stack_use_after_return=1` } });
    if (!r.error) sale = r.stdout;
    fs.rmSync(clave, { force: true });
  }
  fs.rmSync(`${clave}.c`, { force: true });
  fs.writeFileSync(`${clave}.json`, JSON.stringify(sale));
  return sale;
}
// Una función que termina sin «return» solo es un fallo si alguien usa lo que devuelve. clang se queja siempre.
const SIN_USAR = new Set(['C-3.3.2 error 2']);
async function real(codigo, fugas, sinUsar) {
  const g = await pasar(GCC, codigo, fugas);
  return g === null || (await pasar(sinUsar ? [...CLANG, '-fno-sanitize-memory-param-retval'] : CLANG, codigo)) === null ? null : g;
}

// ---------- Los casos de cada reto, en C de verdad ----------

const letras = (s) => `"${s.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n')}"`;
// Un valor escrito dentro de unas llaves, o suelto.
function valor(x, ficha) {
  if (x === null) return 'NULL';
  if (Array.isArray(x)) return `{${x.map((y) => valor(y, ficha)).join(', ')}}`;
  if (typeof x === 'object') return `{${Object.values(x).map((y) => (y && typeof y === 'object' && !Array.isArray(y) ? `&(${ficha})${valor(y, ficha)}` : valor(y, ficha))).join(', ')}}`;
  return typeof x === 'string' ? letras(x) : String(x);
}
// Un dato para una función que lo pide de ese tipo.
function dato(x, tipo) {
  const limpio = tipo.replace(/\bconst /g, '').trim();
  if (x === null || typeof x === 'number') return valor(x);
  if (typeof x === 'string') return limpio === 'char' ? `'${x === "'" || x === '\\' ? '\\' : ''}${x}'` : `(char[${Buffer.byteLength(x) + 1}])${`{${letras(x)}}`}`;
  if (x.texto !== undefined) return `(char[${x.sitio}]){${letras(x.texto)}}`;
  const fila = /^(\w+) \(\*\)\[\d+\]$/.exec(limpio);
  if (fila) return `(${fila[1]}[][${x[0].length}])${fila[1] === 'char' ? `{${x.map((f) => `{${f.map((y) => dato(y, 'char')).join(', ')}}`).join(', ')}}` : valor(x)}`;
  const ficha = limpio.replace(/\s*\*$/, '');
  return Array.isArray(x) ? `(${ficha}[])${valor(x, ficha)}` : `${/\*$/.test(limpio) ? '&' : ''}(${ficha})${valor(x, ficha)}`;
}
// Los números y textos de un resultado, uno a uno, y cómo se llega a cada uno en C.
function hojas(x, c, out = []) {
  if (x === null) return out;
  if (Array.isArray(x)) x.forEach((y, i) => hojas(y, `${c}[${i}]`, out));
  else if (typeof x === 'object') Object.keys(x).forEach((k) => hojas(x[k], `${c}.${k}`, out));
  else out.push([c, x]);
  return out;
}
const VER = `
#undef main
#include <stdio.h>
#include <stdlib.h>
#define VER(x) printf(_Generic((x), double: "\\1%.17g", char *: "\\1%s", const char *: "\\1%s", char: "\\1%c", long: "\\1%ld", default: "\\1%d"), (x))
`;
function arnes(codigo, caso, r) {
  const args = caso.args || [];
  const pide = [];
  const lineas = args.map((x, i) => {
    const lista = /\*|\[/.test(r.tipos[i]);
    if (caso.queda && caso.queda[i] !== null && caso.queda[i] !== undefined) pide.push(...hojas(caso.queda[i], lista && !Array.isArray(caso.queda[i]) && typeof caso.queda[i] === 'object' ? `(*d${i})` : `d${i}`));
    return `    __auto_type d${i} = ${dato(x, r.tipos[i])};`;
  });
  const llamada = `${caso.llama}(${args.map((_, i) => `d${i}`).join(', ')})`;
  const da = caso.devuelve !== undefined && caso.devuelve !== null;
  if (da) pide.unshift(...hojas(caso.devuelve, 'da'));
  const c = `#define main alumno_main\n${codigo}\n${VER}int main(void) {\n    (void)alumno_main;\n${lineas.join('\n')}\n    ${da ? '__auto_type da = ' : '(void)'}${llamada};\n${pide.map(([x]) => `    VER(${x});`).join('\n')}\n    return 0;\n}\n`;
  return { c, pide: pide.map(([, x]) => x) };
}
// main con otros valores al crear sus variables.
function conEntradas(codigo, entradas) {
  for (const [n, x] of Object.entries(entradas)) {
    const m = new RegExp(`\\b${n}((?:\\[[^\\]]*\\])*)\\s*=\\s*`).exec(codigo);
    if (!m) throw new Error(`no encuentro ${n}`);
    let i = m.index + m[0].length, h = 0, comillas = '';
    const desde = i;
    for (; i < codigo.length; i++) {
      const y = codigo[i];
      if (comillas) { if (y === '\\') i++; else if (y === comillas) comillas = ''; continue; }
      if (y === '"' || y === "'") comillas = y;
      else if ('{(['.includes(y)) h++;
      else if ('})]'.includes(y)) h--;
      else if (!h && (y === ',' || y === ';')) break;
    }
    const letra = codigo[desde] === "'";
    codigo = codigo.slice(0, desde) + (letra ? `'${x}'` : valor(x)) + codigo.slice(i);
  }
  return codigo;
}
const enLineas = (t) => { const l = t.split('\n').map((x) => x.trimEnd()); if (l[l.length - 1] === '') l.pop(); return l; };
const cerca = (a, b) => (typeof b === 'number' ? Math.abs(Number(a) - b) <= 1e-9 * Math.max(1, Math.abs(b)) : a === b);

async function revisarCaso(reto, codigo, caso, fugas) {
  if (!caso.llama) {
    const t = await real(caso.entradas ? conEntradas(codigo, caso.entradas) : codigo, fugas);
    if (t === null) return 'no compila o falla';
    if (caso.salida && enLineas(t).join('\n') !== caso.salida.join('\n')) return `muestra ${JSON.stringify(t)} y el caso pide ${JSON.stringify(caso.salida)}`;
    return '';
  }
  const r = correr(codigo, undefined, { fn: caso.llama, args: caso.args });
  const { c, pide } = arnes(codigo, caso, r);
  const t = await real(c, false);
  if (t === null) return `no compila o falla:\n${c}`;
  const [muestra, ...partes] = t.split('\x01');
  if (muestra !== r.texto) return `muestra ${JSON.stringify(muestra)} y el motor ${JSON.stringify(r.texto)}`;
  if (partes.length !== pide.length || !pide.every((x, i) => cerca(partes[i], x))) return `da ${JSON.stringify(partes)} y el caso pide ${JSON.stringify(pide)}`;
  return '';
}

(async () => {
  const referencia = {};
  const tareas = [];
  let distintos = 0;
  let casos = 0;
  const mal = (texto) => { distintos++; console.error(`✗ ${texto}`); };
  for (const [nombre, codigo] of programas) {
    referencia[nombre] = null;
    tareas.push(async () => {
      const esperado = await real(codigo, false, SIN_USAR.has(nombre));
      const nuestro = simular(codigo);
      referencia[nombre] = esperado;
      if (masEstricto.has(nombre) ? nuestro !== null || esperado === null : esperado !== nuestro) {
        mal(`${nombre}\n  real:  ${JSON.stringify(esperado)}\n  motor: ${JSON.stringify(nuestro)} ${(correr(codigo).error || {}).mensaje || ''}`);
      }
    });
  }
  for (const nivel of niveles) {
    for (const reto of nivel.retos) {
      for (const codigo of [soluciones[reto.id].solucion, ...(soluciones[reto.id].otras || [])]) {
        for (const caso of reto.comprobar.casos) {
          casos++;
          tareas.push(async () => {
            const motivo = await revisarCaso(reto, codigo, caso, reto.comprobar.sin_fugas);
            if (motivo) mal(`${reto.id} caso ${JSON.stringify(caso)}: ${motivo}`);
          });
        }
      }
    }
  }
  await Promise.all(Array.from({ length: os.cpus().length }, async () => {
    for (let t = tareas.shift(); t; t = tareas.shift()) await t();
  }));
  // Un renglón por programa, para que los cambios se lean bien.
  const renglones = Object.keys(referencia).map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(referencia[n])}`);
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `{\n "compilador": ${JSON.stringify(version.stdout.split('\n')[0])},\n "programas": {\n${renglones.join(',\n')}\n }\n}\n`);
  console.log(`${programas.length} programas y ${casos} casos comparados con ${version.stdout.split('\n')[0]}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
})();
