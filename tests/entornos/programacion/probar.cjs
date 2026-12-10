// Prueba de los retos de Programación con el MISMO comprobador que usa el navegador.
// Para cada reto y cada lenguaje: la solución de referencia aprueba, y ni el código inicial ni las
// respuestas con errores típicos (campo «mal» de las soluciones) aprueban.
// Uso: node tests/entornos/programacion/probar.cjs [LOG-n]   (sin nivel: todos)
'use strict';
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const entorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'programacion');
const contenido = path.join(raiz, 'internal', 'contenido', 'programacion');
const vm = require('vm');
// Los archivos del entorno son scripts de navegador; aquí se cargan como en el trabajador.
function cargar(nombre) {
  const codigo = fs.readFileSync(path.join(entorno, nombre), 'utf8');
  const modulo = { exports: {} };
  vm.runInThisContext('(function (module) {' + codigo + '\n})', { filename: nombre })(modulo);
  return modulo.exports;
}
const { evaluar } = cargar('comprobar.js');
const { correrJS, prepararPython, correrPY } = cargar('correr.js');

const filtro = process.argv[2] || '';

(async () => {
  require(path.join(entorno, 'pyodide-314.0.8', 'pyodide.js'));
  const pyodide = await globalThis.loadPyodide({ indexURL: path.join(entorno, 'pyodide-314.0.8') + path.sep });
  const correrPython = prepararPython(pyodide);
  const ejecutar = (codigo, lang, leer) =>
    lang === 'py' ? correrPY(correrPython, codigo, leer) : correrJS(codigo, leer);

  const niveles = fs.readdirSync(contenido).filter((f) => /^LOG-\d+\.json$/.test(f) && (!filtro || f === filtro + '.json'));
  let fallos = 0;
  let total = 0;
  for (const archivo of niveles) {
    const nivel = JSON.parse(fs.readFileSync(path.join(contenido, archivo), 'utf8'));
    const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones-' + archivo), 'utf8'));
    for (const reto of nivel.retos) {
      for (const lang of ['py', 'js']) {
        total++;
        const sol = soluciones[reto.id] && soluciones[reto.id][lang];
        if (!sol) { fallos++; console.error(`✗ ${reto.id} [${lang}] no tiene solución de referencia`); continue; }
        const bien = await evaluar(reto.comprobar, sol, lang, ejecutar);
        const mal = await evaluar(reto.comprobar, reto.inicial[lang], lang, ejecutar);
        if (!bien.aprobado) { fallos++; console.error(`✗ ${reto.id} [${lang}] la solución no aprueba: ${bien.mensaje}`); }
        if (mal.aprobado) { fallos++; console.error(`✗ ${reto.id} [${lang}] el código inicial ya aprueba`); }
        if (bien.aprobado && !mal.aprobado) console.log(`✓ ${reto.id} [${lang}] — inicial: ${mal.mensaje}`);
        // Respuestas con un error típico: tampoco deben aprobar.
        for (const codigo of ((soluciones[reto.id].mal || {})[lang] || [])) {
          total++;
          const r = await evaluar(reto.comprobar, codigo, lang, ejecutar);
          if (r.aprobado) { fallos++; console.error(`✗ ${reto.id} [${lang}] aprueba una respuesta con error típico:\n${codigo}`); }
          else console.log(`✓ ${reto.id} [${lang}] — error típico: ${r.mensaje}`);
        }
      }
    }
  }
  // Los errores típicos se explican en lenguaje sencillo y señalan la línea.
  const errores = [
    ['py', 'print(Hola)', /buscó algo llamado Hola \(línea 1\)/],
    ['js', 'console.log(Hola);', /buscó algo llamado Hola \(línea 1\)/],
    ['js', 'const a = 1;\na = 2;', /creada con const \(línea 2\).*let/],
    ['js', 'const b = a + 1;\nconst a = 1;', /Usaste a \(línea 1\) antes de crearla/],
    ['py', 'print("hola)', /texto sin cerrar/],
    ['js', 'console.log("hola);', /texto sin cerrar/],
    ['py', 'if 1 > 0\n    print(1)', /dos puntos/],
    ['py', 'if 1 > 0:\nprint(1)', /sangría/],
    ['py', 'print("a" + 1)', /sumar un texto y un número/],
    ['py', 'x = 1 / 0', /dividir entre cero/],
    ['py', 'x = int("hola")', /no es un número entero/],
  ];
  const { explicarError } = cargar('comprobar.js');
  for (const [lang, codigo, espera] of errores) {
    total++;
    const r = await ejecutar(codigo, lang, []);
    const texto = r.error ? explicarError(r.error, lang) : '(sin error)';
    if (!espera.test(texto)) { fallos++; console.error(`✗ error [${lang}] ${JSON.stringify(codigo)} → ${texto} ${JSON.stringify(r.error)}`); }
    else console.log(`✓ error [${lang}] ${JSON.stringify(codigo)} → ${texto}`);
  }

  console.log(`\n${total - fallos}/${total} comprobaciones de retos bien.`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
