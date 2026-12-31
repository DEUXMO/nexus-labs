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
const { evaluar, explicarAviso, revisionDe } = cargar('comprobar.js');
const { correrJS, prepararPython, prepararAyudas, correrPY } = cargar('correr.js');

const filtro = process.argv[2] || '';

(async () => {
  require(path.join(entorno, 'pyodide-314.0.8', 'pyodide.js'));
  const pyodide = await globalThis.loadPyodide({ indexURL: path.join(entorno, 'pyodide-314.0.8') + path.sep });
  const correrPython = prepararPython(pyodide);
  const ejecutar = (codigo, lang, leer, archivos) =>
    lang === 'py' ? correrPY(correrPython, codigo, leer, archivos) : correrJS(codigo, leer, archivos);
  // En los retos de varios archivos una respuesta es { main, 'otro.py': … }, o solo el texto del principal.
  const probar = (reto, lang, respuesta) => {
    const suyos = (reto.archivos || {})[lang];
    if (!suyos) return evaluar(reto.comprobar, respuesta, lang, ejecutar);
    const { main, ...otros } = typeof respuesta === 'string' ? { main: respuesta } : respuesta;
    const archivos = Object.fromEntries(suyos.map((a) => [a.nombre, a.codigo]));
    for (const n of Object.keys(otros)) if (!suyos.some((a) => a.nombre === n && !a.fijo)) throw new Error(`${reto.id}: ${n} no se puede cambiar`);
    return evaluar(reto.comprobar, main, lang, ejecutar, null, { ...archivos, ...otros });
  };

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
        const bien = await probar(reto, lang, sol);
        const mal = await probar(reto, lang, reto.inicial[lang]);
        if (!bien.aprobado) { fallos++; console.error(`✗ ${reto.id} [${lang}] la solución no aprueba: ${bien.mensaje}`); }
        if (mal.aprobado) { fallos++; console.error(`✗ ${reto.id} [${lang}] el código inicial ya aprueba`); }
        if (bien.aprobado && !mal.aprobado) console.log(`✓ ${reto.id} [${lang}] — inicial: ${mal.mensaje}`);
        // Respuestas con un error típico: tampoco deben aprobar.
        for (const codigo of ((soluciones[reto.id].mal || {})[lang] || [])) {
          total++;
          const r = await probar(reto, lang, codigo);
          if (r.aprobado) { fallos++; console.error(`✗ ${reto.id} [${lang}] aprueba una respuesta con error típico:\n${JSON.stringify(codigo)}`); }
          else console.log(`✓ ${reto.id} [${lang}] — error típico: ${r.mensaje}`);
        }
      }
    }
  }
  // Niveles de Seguridad y de SEO que se programan aquí (retos con entorno «programacion», solo en Python).
  const deOtras = ['seguridad', 'seo'].flatMap((ruta) => fs.readdirSync(path.join(raiz, 'internal', 'contenido', ruta)).map((f) => path.join(ruta, f)))
    .filter((f) => /(SEG|SEO)-\d+\.json$/.test(f) && (!filtro || path.basename(f) === filtro + '.json'))
    .filter((f) => JSON.parse(fs.readFileSync(path.join(raiz, 'internal', 'contenido', f), 'utf8')).retos.some((r) => r.entorno === 'programacion'));
  for (const archivo of deOtras) {
    const nivel = JSON.parse(fs.readFileSync(path.join(raiz, 'internal', 'contenido', archivo), 'utf8'));
    const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones-' + path.basename(archivo)), 'utf8'));
    for (const reto of nivel.retos) {
      // SEO-10 empieza en el taller Web y termina en Python: esos primeros los prueba tests/entornos/seo.
      if (reto.id.startsWith('SEO-10.') && reto.entorno === 'web' && reto.paso < 3) continue;
      if (reto.entorno !== 'programacion') { fallos++; console.error(`✗ ${reto.id} no usa el entorno de Programación`); continue; }
      total++;
      const sol = soluciones[reto.id] && soluciones[reto.id].py;
      if (!sol) { fallos++; console.error(`✗ ${reto.id} [py] no tiene solución de referencia`); continue; }
      const bien = await evaluar(reto.comprobar, sol, 'py', ejecutar);
      const mal = await evaluar(reto.comprobar, reto.inicial, 'py', ejecutar);
      if (!bien.aprobado) { fallos++; console.error(`✗ ${reto.id} [py] la solución no aprueba: ${bien.mensaje}`); }
      if (mal.aprobado) { fallos++; console.error(`✗ ${reto.id} [py] el código inicial ya aprueba`); }
      if (bien.aprobado && !mal.aprobado) console.log(`✓ ${reto.id} [py] — inicial: ${mal.mensaje}`);
      for (const codigo of ((soluciones[reto.id].mal || {}).py || [])) {
        total++;
        const r = await evaluar(reto.comprobar, codigo, 'py', ejecutar);
        if (r.aprobado) { fallos++; console.error(`✗ ${reto.id} [py] aprueba una respuesta con error típico:\n${codigo}`); }
        else console.log(`✓ ${reto.id} [py] — error típico: ${r.mensaje}`);
      }
    }
  }
  // Ayudas de los retos que se escriben desde cero.
  const ayudas = prepararAyudas(pyodide);
  const comprobarAyuda = (nombre, bien, visto) => {
    total++;
    if (bien) console.log(`✓ ayuda: ${nombre}`);
    else { fallos++; console.error(`✗ ayuda: ${nombre}: ${JSON.stringify(visto)}`); }
  };
  const avisoDe = (codigo) => explicarAviso(ayudas.revisar(codigo));
  const typo = avisoDe('total = 100\nprint("Año:", totl)');
  comprobarAyuda('señala el nombre mal escrito y propone el correcto', typo && typo.linea === 2 && typo.desde === 14 && typo.hasta === 18 && /«totl» no existe.*«total»/.test(typo.mensaje), typo);
  const suelto = avisoDe('print(Hola)');
  comprobarAyuda('un texto sin comillas', suelto && /ponlo entre comillas/.test(suelto.mensaje), suelto);
  const dosPuntos = avisoDe('x = 1\nif x > 0\n    print(x)');
  comprobarAyuda('falta el signo de dos puntos', dosPuntos && dosPuntos.linea === 2 && /dos puntos/.test(dosPuntos.mensaje), dosPuntos);
  for (const bien of ['', 'print("Hola")', 'import math\nprint(math.pi)', 'def f(a, *b, **c):\n    return a\nf(1)', '[x for x in range(3)]',
    'try:\n    pass\nexcept ValueError as e:\n    print(e)', 'from math import *\nprint(pi)', 'if (n := 3) > 2:\n    print(n)', 'print(__name__)']) {
    comprobarAyuda('código correcto sin aviso: ' + JSON.stringify(bien), avisoDe(bien) === null, avisoDe(bien));
  }
  const traza = ayudas.pasos('precio = 25\ncantidad = 4\ntotal = precio * cantidad\nprint(total)');
  comprobarAyuda('paso a paso', JSON.stringify(traza) === JSON.stringify([
    { linea: 1, vars: { precio: '25' } }, { linea: 2, vars: { precio: '25', cantidad: '4' } },
    { linea: 3, vars: { precio: '25', cantidad: '4', total: '100' } }, { linea: 4, vars: { precio: '25', cantidad: '4', total: '100' } }]), traza);
  const larga = ayudas.pasos('n = 0\nwhile True:\n    n = n + 1');
  comprobarAyuda('un ciclo sin fin se para a los 200 pasos', larga.length === 200, larga.length);
  comprobarAyuda('después del paso a paso, print sigue funcionando', (await ejecutar('print("ok")', 'py', [])).salida[0] === 'ok');
  const idea = revisionDe({ casos: [{ entradas: { a: 3 } }] }, ayudas.mirar('a = 1\nsobra = 2\nprint(a)'), ['1']);
  comprobarAyuda('revisión: nombre corto y variable sin usar', idea.length === 3 && /«a»/.test(idea[1].texto) && /«sobra»/.test(idea[2].texto), idea);
  // En los retos desde cero, la solución de referencia no recibe ningún aviso y sí su paso a paso.
  for (const archivo of niveles) {
    const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones-' + archivo), 'utf8'));
    for (const reto of JSON.parse(fs.readFileSync(path.join(contenido, archivo), 'utf8')).retos) {
      if (reto.inicial.py !== '') continue;
      const sol = soluciones[reto.id].py;
      comprobarAyuda(`${reto.id} desde cero`, avisoDe(sol) === null && ayudas.pasos(sol).length > 0 && revisionDe(reto.comprobar, ayudas.mirar(sol), ['x']).length > 0);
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
    ['py', 'def f():\n    return 1\nf(2)', /La función f recibe 0 datos, pero la llamaste con 1 \(línea 3\)/],
    ['py', 'def f(a, b):\n    return a\nf(1)', /A la llamada de f le falta el dato b \(línea 3\)/],
    ['py', 'x = 0\ndef f():\n    x = x + 1\nf()', /x es una variable nueva \(local\).*\(línea 3\)/],
    ['py', 'def f(a=1, b):\n    return a', /valor por defecto/],
    ['py', 'd = {"a": 1}\nx = d["b"]', /clave 'b' y no existe en el diccionario \(línea 2\)/],
    ['py', 'l = [1, 2]\nx = l[2]', /posición que la lista no tiene \(línea 2\)/],
    ['py', 'def f(n):\n    return f(n - 1)\nf(3)', /demasiadas veces.*caso base/],
    ['js', 'function f(n) {\n  return f(n - 1);\n}\nf(3);', /demasiadas veces.*caso base/],
    ['js', 'const g = {};\nfor (const v of g.a) {}', /recorrer con un ciclo algo que no es una lista/],
    ['py', 'for v in None:\n    pass', /recorrer con un ciclo algo que no es una lista/],
    ['py', 'n = None\nx = n["valor"]', /leer dentro de None.*árbol/],
    ['js', 'const n = null;\nconst x = n.valor;', /vale null.*árbol/],
    ['py', 'class P:\n    def __init__(self, n):\n        nombre = n\np = P("a")\nprint(p.nombre)', /tipo P no tienen ningún dato ni método llamado nombre \(línea 5\).*self\.nombre/],
    ['py', 'class P:\n    def area():\n        return 1\nP().area()', /método area de P no tiene self/],
    ['py', 'class P:\n    def __init__(self, a):\n        self.a = a\nP(1, 2)', /crear un objeto P \(línea 4\) le pasaste 2 datos, pero su __init__ recibe 1/],
    ['py', 'class P:\n    def __init__(self, a, b):\n        self.a = a\nP(1)', /crear un objeto P \(línea 4\) falta el dato b/],
    ['py', 'class P:\n    def _init_(self, a):\n        self.a = a\nP(1)', /no tiene un __init__/],
    ['js', 'class A {}\nclass B extends A {\n  constructor() {\n    this.x = 1;\n  }\n}\nnew B();', /llamar a super/],
    ['js', 'class A {}\nA();', /escribe new A/],
    ['js', 'class C {}\nconst c = new C();\nc.agregar(1);', /no tiene un método llamado agregar \(línea 3\)/],
    ['py', 'raise ValueError("Saldo insuficiente")', /ValueError \(«Saldo insuficiente»\)/],
    ['js', 'throw new Error("Saldo insuficiente");', /Error \(«Saldo insuficiente»\)/],
    ['py', 't = "hola"\nx = t[9]', /posición que el texto no tiene/],
    ['js', 'const m = [[1]];\nconst x = m[3][0];', /leer dentro de algo que no existe.*length - 1/],
    ['py', 'n = 3\nn(2)', /no es una función.*sin paréntesis/],
    ['js', 'const n = 3;\nn(2);', /no es una función.*sin paréntesis/],
  ];
  const { explicarError } = cargar('comprobar.js');
  for (const [lang, codigo, espera] of errores) {
    total++;
    const r = await ejecutar(codigo, lang, []);
    const texto = r.error ? explicarError(r.error, lang) : '(sin error)';
    if (!espera.test(texto)) { fallos++; console.error(`✗ error [${lang}] ${JSON.stringify(codigo)} → ${texto} ${JSON.stringify(r.error)}`); }
    else console.log(`✓ error [${lang}] ${JSON.stringify(codigo)} → ${texto}`);
  }

  // Llamadas a funciones: lo que el corrector dice en cada situación típica.
  const spec = { nombres: { area_rect: 'areaRect' }, casos: [{ llamadas: [
    { funcion: 'area_rect', args: [3, 4], devuelve: 12 }, { funcion: 'area_rect', args: [0, 5], devuelve: 0 }] }] };
  const llamadas = [
    ['py', 'def area_rect(a, b):\n    return a * b\n', /^$/],
    ['js', 'function areaRect(a, b) {\n  return a * b;\n}\n', /^$/],
    ['js', 'const areaRect = (a, b) => a * b;\n', /^$/],
    ['py', 'def area_rect(a, b):\n    print(a * b)\n', /area_rect\(3, 4\) no devolvió nada.*return/],
    ['js', 'function areaRect(a, b) {\n  console.log(a * b);\n}\n', /areaRect\(3, 4\) no devolvió nada.*return/],
    ['py', 'def area(a, b):\n    return a * b\n', /Falta la función area_rect/],
    ['js', 'function area(a, b) { return a * b; }\n', /Falta la función areaRect/],
    ['py', 'def area_rect(a, b):\n    return a + b\n', /area_rect\(3, 4\) devolvió 7 y debería devolver 12/],
    ['py', 'def area_rect(a, b):\n    return a * c\n', /Al llamar area_rect\(3, 4\): .*buscó algo llamado c \(línea 2\)/],
    ['js', 'function areaRect(a, b) {\n  return a * c;\n}\n', /Al llamar areaRect\(3, 4\): .*buscó algo llamado c \(línea 2\)/],
    ['py', 'print(area_rect(3, 4))\n', /^Llamaste a la función area_rect \(línea 1\), pero todavía no existe.*def/],
    ['js', 'console.log(areaRect(3, 4));\n', /^Llamaste a la función areaRect \(línea 1\), pero todavía no existe.*function/],
    ['py', 'def area_rect(a, b):\n    print(a * b)\n\nx = area_rect(3, 4) * 2\n', /operación con None.*return/],
    ['py', 'def area_rect(a, b):\n    if a == 0:\n        return 1 / a\n    return a * b\n', /Al llamar area_rect\(0, 5\): .*dividir entre cero \(línea 3\)/],
  ];
  for (const [lang, codigo, espera] of llamadas) {
    total++;
    const r = await evaluar(spec, codigo, lang, ejecutar);
    const texto = r.aprobado ? '' : r.mensaje;
    if (!espera.test(texto)) { fallos++; console.error(`✗ llamada [${lang}] ${JSON.stringify(codigo)} → ${texto || '(aprobado)'}`); }
    else console.log(`✓ llamada [${lang}] ${JSON.stringify(codigo).slice(0, 50)} → ${texto || 'aprobado'}`);
  }

  // «Tu programa mostró / Se esperaba»: solo si lo que falla es la salida y el reto ya dice lo esperado.
  const comparaciones = [
    [{ salida: ['1', '2'] }, 'print(1)\nprint(3)\n', { tuyo: '1\n3', esperado: '1\n2' }],
    [{ muestra: ['Hola'] }, 'print("Adiós")\n', { tuyo: 'Adiós', esperado: 'Hola' }],
    [{ muestra: ['Hola'] }, 'x = 1\n', { tuyo: '', esperado: 'Hola' }],
    [{ muestra: ['Hola'], mensaje: 'Debería decir: Hola.' }, 'print("Adiós")\n', { tuyo: 'Adiós', esperado: 'Hola' }],
    [{ muestra: ['42'], mensaje: 'Revisa la cuenta.' }, 'print(41)\n', null], // el mensaje no lo dice: no se regala
    [{ salida: ['42'], ocultar_esperado: true }, 'print(41)\n', null],
    [{ variables: { x: 2 }, muestra: ['Hola'] }, 'x = 1\nprint("Hola")\n', null], // falla la variable, no la salida
    [{ salida: ['1'] }, 'print(y)\n', null], // se detuvo con un error
  ];
  for (const [caso, codigo, espera] of comparaciones) {
    total++;
    const r = await evaluar({ casos: [caso] }, codigo, 'py', ejecutar);
    if (r.aprobado || JSON.stringify(r.comparar) !== JSON.stringify(espera)) { fallos++; console.error(`✗ comparación ${JSON.stringify(caso)} → ${JSON.stringify(r.comparar)}`); }
    else console.log(`✓ comparación ${JSON.stringify(caso)}`);
  }

  // La tabla de pruebas: una fila por caso, y sin regalar lo que el reto prefiere no decir.
  const doble = { llamadas: [{ funcion: 'doble', args: [2], devuelve: 4 }, { funcion: 'doble', args: [5], devuelve: 10 }] };
  const mitad = (r) => r.map((f) => [f.ok, f.esperado, f.obtenido]);
  const conEntradas = { casos: [{ muestra: ['1'] }, { entradas: { x: 2 }, muestra: ['2'] }, { entradas: { x: 3 }, muestra: ['3'] }] };
  const tablas = [
    [{ casos: [doble] }, 'def doble(n):\n    return 4\n', 'py', [[true, '4', '4'], [false, '10', '4']]],
    [{ casos: [doble] }, 'function doble(n) { return n * 2; }', 'js', [[true, '4', '4'], [true, '10', '10']]],
    [conEntradas, 'x = 1\nprint(1)\n', 'py', [[true, '1', '1'], [false, '2', '1'], [false, '3', '1']]],
    [conEntradas, 'x = 1\nprint(y)\n', 'py', [[false, '1', 'Se detuvo con un error'], [null, '', ''], [null, '', '']]],
    [{ casos: [{ salida: ['42'], ocultar_esperado: true }] }, 'print(41)\n', 'py', [[false, '', '41']]],
    [{ casos: [{ muestra: ['42'], mensaje: 'Revisa la cuenta.' }] }, 'print(41)\n', 'py', [[false, '', '41']]],
  ];
  for (const [spec, codigo, lang, espera] of tablas) {
    total++;
    let avisos = 0;
    const r = await evaluar(spec, codigo, lang, ejecutar, (p) => { avisos++; if (p.detalle.length !== spec.casos.length) fallos++; });
    const igual = JSON.stringify(mitad(r.detalle)) === JSON.stringify(espera) && avisos <= 1;
    if (!igual) { fallos++; console.error(`✗ tabla ${JSON.stringify(codigo)} → ${JSON.stringify(r.detalle)}`); }
    else console.log(`✓ tabla ${JSON.stringify(codigo)}`);
  }

  console.log(`\n${total - fallos}/${total} comprobaciones de retos bien.`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
