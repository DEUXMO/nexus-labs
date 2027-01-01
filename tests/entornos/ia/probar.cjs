'use strict';
// Retos de IA con el mismo Python que usa el navegador: cada reto aprueba con su solución y no con el código inicial ni
// con las respuestas con un error típico («mal»). También la biblioteca nexus_ia.py y lo que el aula enseña de ella.
// Uso: node tests/entornos/ia/probar.cjs [IA-n | motor]   (sin nada, todo; VER=1 enseña lo que sale de cada reto)

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..', '..', '..');
const entorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'ia');
const contenido = path.join(raiz, 'internal', 'contenido', 'ia');
const leer = (...r) => JSON.parse(fs.readFileSync(path.join(...r), 'utf8'));

function cargar(archivo) {
  const modulo = { exports: {} };
  new Function('module', fs.readFileSync(archivo, 'utf8'))(modulo); // son scripts de navegador, y el repositorio es «type: module»
  return modulo.exports;
}

(async () => {
  const trabajador = fs.readFileSync(path.join(entorno, 'trabajador.js'), 'utf8');
  const pyodide_ = path.join(entorno, /PYTHON = '([^']+)'/.exec(trabajador)[1]);
  const peso = ['pyodide.asm.wasm', 'python_stdlib.zip'].reduce((n, f) => n + fs.statSync(path.join(pyodide_, f)).size, 0);
  assert.strictEqual(Number(/PESO = (\d+)/.exec(trabajador)[1]), peso, 'PESO de trabajador.js');

  require(path.join(pyodide_, 'pyodide.js'));
  const py = await globalThis.loadPyodide({ indexURL: pyodide_ });
  py.FS.mkdirTree('/paquetes');
  py.FS.writeFile('/paquetes/nexus_ia.py', fs.readFileSync(path.join(entorno, 'nexus_ia.py'), 'utf8'));
  py.runPython('import sys; sys.path.append("/paquetes")');
  py.runPython(fs.readFileSync(path.join(entorno, 'motor.py'), 'utf8'), { filename: 'motor.py' });
  const atender = py.globals.get('atender');
  const pedir = (p) => JSON.parse(atender(JSON.stringify(p)));
  const { explicarError } = cargar(path.join(entorno, '..', 'programacion', 'comprobar.js'));
  const ia = cargar(path.join(entorno, 'comprobar.js')).crear(pedir, (e) => explicarError(e, 'py'));

  const fallos = [];
  let hechas = 0;
  const debe = (bien, nombre, visto) => { hechas++; if (!bien) { fallos.push(nombre); console.error(`✗ ${nombre}${visto === undefined ? '' : ': ' + JSON.stringify(visto)}`); } };

  // ---------- Los retos ----------
  const filtro = process.argv[2];
  const soluciones = leer(__dirname, 'soluciones.json');
  let retos = 0;
  for (const { id } of leer(contenido, 'indice.json').niveles) {
    if ((filtro && id !== filtro) || !fs.existsSync(path.join(contenido, id + '.json'))) continue;
    for (const reto of leer(contenido, id + '.json').retos) {
      retos++;
      const sol = soluciones[reto.id];
      const { fijos, principal } = reto.escenario;
      const suyos = Object.keys(reto.inicial).filter((n) => !fijos.includes(n));
      debe(fijos.every((n) => typeof reto.inicial[n] === 'string') && suyos.length > 0 && fijos.includes(principal), `${reto.id}: archivos mal puestos`);
      const probar = (archivos) => {
        for (const n of Object.keys(archivos)) debe(suyos.includes(n), `${reto.id}: ${n} no se puede cambiar`);
        return ia.evaluar(reto.escenario, reto.comprobar, { ...reto.inicial, ...archivos });
      };
      const bien = probar(sol.bien);
      debe(bien.aprobado && !bien.interno, `${reto.id}: la solución no aprueba`, [bien.mensaje, bien.interno]);
      const inicial = probar({});
      debe(!inicial.aprobado, `${reto.id}: el código inicial ya aprueba`);
      // «Ejecutar» tiene que enseñar algo antes de escribir nada: es lo primero que se pide en muchos retos.
      const antes = ia.ejecutar(reto.escenario, reto.inicial);
      debe(antes.error || antes.salida || antes.traza.length, `${reto.id}: «Ejecutar» no enseña nada`);
      if (process.env.VER) {
        console.log(`\n===== ${reto.id} ${reto.titulo}\n--- inicial → ${inicial.mensaje}\n${antes.error ? antes.error.explicado : antes.salida}--- solución\n${bien.salida}[${bien.traza.map((t) => t.tipo).join(' ')}]`);
      }
      for (const [i, m] of (sol.mal || []).entries()) {
        const r = probar(m.archivos);
        debe(!r.aprobado && new RegExp(m.dice).test(r.mensaje), `${reto.id}: error típico ${i + 1}`, [r.mensaje, r.interno]);
      }
      for (const p of reto.comprobar.pruebas) debe(p.nombre && p.falta, `${reto.id}: comprobación sin nombre o sin «falta»`);
    }
  }

  if (!filtro || filtro === 'motor') {
    // ---------- Lo que se enseña de cada ejecución ----------
    const correr = (codigo, mas = {}) => ia.ejecutar({ principal: 'probar.py', fijos: ['probar.py'] }, { 'probar.py': codigo, ...mas });
    let r = correr('from suyo import f\nprint("antes")\nf()\n', { 'suyo.py': 'def f():\n    return 1 / 0\n' });
    debe(r.error && r.error.archivo === 'suyo.py' && r.error.linea === 2 && r.salida === 'antes\n' && /línea 2/.test(r.error.explicado), 'un error dice el archivo y la línea del alumno, y conserva lo impreso', r);
    r = correr('from suyo import f\n', { 'suyo.py': 'def f(:\n    pass\n' });
    debe(r.error && r.error.archivo === 'suyo.py' && r.error.linea === 1, 'error de escritura', r.error);
    r = correr('import sys\nsys.exit(3)\n');
    debe(r.error && r.error.tipo === 'SystemExit', 'sys.exit no apaga el motor', r.error);
    r = correr('def f(): return f()\nf()\n');
    debe(r.error && r.error.tipo === 'RecursionError', 'una función que se llama a sí misma sin fin', r.error);
    r = correr('print("x" * 20000)\n');
    debe(r.salida.length < 8100 && /se cortó/.test(r.salida), 'una salida enorme se corta');
    correr('import nexus_ia\nnexus_ia.contar_tokens = None\n');
    r = correr('from nexus_ia import contar_tokens\nprint(contar_tokens("Hola, pantalón"))\n');
    debe(r.salida === '4\n', 'lo que un reto cambia en la biblioteca no pasa al siguiente', r);

    // ---------- La biblioteca: lo que los retos dan por cierto ----------
    const vale = (expresion, quiere) => {
      const x = correr(`import json\nfrom nexus_ia import *\nfrom documentos import DOCUMENTOS\nprint(json.dumps(${expresion}, ensure_ascii=False))\n`, { 'documentos.py': leer(contenido, 'IA-3.json').retos[1].inicial['documentos.py'] });
      debe(!x.error && x.salida.trim() === JSON.stringify(quiere).replace(/([,:])(?=\S)/g, '$1 '), `nexus_ia: ${expresion}`, x.error || x.salida);
    };
    const busca = (q, pesos) => `[f["id"] for f in recuperar(${JSON.stringify(q)}, DOCUMENTOS, 1, lambda b, c: ${pesos})]`;
    vale(busca('¿Cuántos días tengo para pedir un reembolso?', 'b'), ['DOC-01']);
    vale(busca('¿Cuántos días tengo para pedir un reembolso?', '.5 * b + .5 * c'), ['DOC-04']);
    vale(busca('¿Qué pasa con el X200?', '.5 * b + .5 * c'), ['DOC-07']);
    vale('citas("a [DOC-04] b [doc.md#f2] [nota] [DOC-04]")', ['DOC-04', 'doc.md#f2']);
    // Los mismos casos que trae el estándar de JSON Schema para estas reglas.
    for (const [dato, esquema, cumple] of [['True', '{"type": "integer"}', false], ['1.0', '{"type": "integer"}', true], ['1.5', '{"type": "integer"}', false], ['None', '{"type": ["string", "null"]}', true],
      ['True', '{"enum": [1]}', false], ['1.0', '{"const": 1}', true], ['"ab"', '{"maxLength": 1}', false], ['"xay"', '{"pattern": "a"}', true], ['[1, "a"]', '{"items": {"type": "integer"}}', false],
      ['{"a": 1}', '{"additionalProperties": False}', false], ['"texto"', '{"minimum": 5}', true], ['{"a": {"b": 1}}', '{"properties": {"a": {"properties": {"b": {"type": "string"}}}}}', false]]) vale(`validar(${dato}, ${esquema}) == []`, cumple);
    r = correr('from nexus_ia import validar\nvalidar(1, {"oneOf": []})\n');
    debe(r.error && /oneOf/.test(r.error.mensaje), 'una regla que el validador no conoce se avisa, no se ignora', r.error);
    r = correr('from nexus_ia import Transporte\nt = Transporte(lambda m: {"visto": m, "x": (1, 2)})\na = {"method": "m"}\nb = t.enviar(a)\nprint(b["x"], b["visto"] is a)\n');
    debe(r.salida === '[1, 2] False\n' && r.traza[0].tipo === 'mensaje' && r.traza[0].metodo === 'm', 'los mensajes viajan como texto JSON, no como objetos de Python', r);

    // ---------- La guía rápida solo enseña lo que funciona ----------
    for (const g of leer(contenido, 'guia.json')) {
      for (const f of g.filas) {
        const x = correr(`import json, random, sqlite3\nfrom nexus_ia import *\nfrom documentos import DOCUMENTOS\nRESPUESTAS = [{"si": [], "dice": "sí"}]\nHERRAMIENTAS = {"sumar": lambda a, b: a + b}\nconexion = sqlite3.connect(":memory:")\nconexion.execute("CREATE TABLE pedidos (id INTEGER, estado TEXT)")\nconexion.execute("INSERT INTO pedidos VALUES (42, 'entregado')")\nprint(${f.escribe})\n`, { 'documentos.py': leer(contenido, 'IA-3.json').retos[1].inicial['documentos.py'] });
        debe(!x.error && x.salida.trim() && x.salida.trim() !== 'None', `guía: «${f.escribe}»`, x.error || x.salida);
      }
    }
  }

  if (fallos.length) { console.error(`\n${fallos.length} de ${hechas} comprobaciones fallan.`); process.exit(1); }
  console.log(`IA: ${retos} retos y ${hechas} comprobaciones bien.`);
  process.exit(0);
})().catch((e) => { console.error(String(e && e.stack || e).slice(0, 3000)); process.exit(1); });
