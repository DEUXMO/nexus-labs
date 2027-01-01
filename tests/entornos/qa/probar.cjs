'use strict';
// Retos de QA con el pytest y el coverage que usa el navegador: cada reto aprueba con su solución y no con el código
// inicial ni con las respuestas con un error típico («mal»). También lo que el aula enseña: línea, esperado y obtenido,
// cobertura, mutación y propiedades.
// Uso: node tests/entornos/qa/probar.cjs [QA-n | motor]   (sin nada, todo)

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..', '..', '..');
const entorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'qa');
const contenido = path.join(raiz, 'internal', 'contenido', 'qa');
const ENVIO = '# Programa bajo prueba (solo lectura)\ndef costo_envio(total, socio):\n    if total < 0:\n        raise ValueError("Total negativo")\n    if total >= 100000 or socio:\n        return 0\n    return 12000\n';

function cargar(archivo) {
  const modulo = { exports: {} };
  new Function('module', fs.readFileSync(archivo, 'utf8'))(modulo); // son scripts de navegador, y el repositorio es «type: module»
  return modulo.exports;
}

(async () => {
  const paquetes = cargar(path.join(entorno, 'paquetes.js'));
  const pyodide_ = path.join(entorno, paquetes.python);
  const peso = (lista) => lista.reduce((n, f) => n + fs.statSync(f).size, 0);
  assert.strictEqual(peso(paquetes.ruedas.map((f) => path.join(entorno, paquetes.carpeta, f))), paquetes.pesoRuedas, 'pesoRuedas');
  assert.strictEqual(peso(['pyodide.asm.wasm', 'python_stdlib.zip'].map((f) => path.join(pyodide_, f))), paquetes.pesoPython, 'pesoPython');

  require(path.join(pyodide_, 'pyodide.js'));
  const py = await globalThis.loadPyodide({ indexURL: pyodide_ });
  for (const r of paquetes.ruedas) py.unpackArchive(new Uint8Array(fs.readFileSync(path.join(entorno, paquetes.carpeta, r))), 'zip', { extractDir: '/paquetes' });
  py.runPython('import sys; sys.path.append("/paquetes")');
  py.runPython(fs.readFileSync(path.join(entorno, 'motor.py'), 'utf8'), { filename: 'motor.py' });
  const atender = py.globals.get('atender');
  const { explicarError } = cargar(path.join(entorno, '..', 'programacion', 'comprobar.js'));
  const qa = cargar(path.join(entorno, 'comprobar.js')).crear((p) => JSON.parse(atender(JSON.stringify(p))), (e) => explicarError(e, 'py'));

  const fallos = [];
  let hechas = 0;
  const debe = (bien, nombre, visto) => { hechas++; if (!bien) { fallos.push(nombre); console.error(`✗ ${nombre}${visto === undefined ? '' : ': ' + JSON.stringify(visto)}`); } };

  // ---------- Los retos ----------
  const filtro = process.argv[2];
  const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
  let retos = 0;
  for (const { id } of JSON.parse(fs.readFileSync(path.join(contenido, 'indice.json'), 'utf8')).niveles) {
    if (filtro && id !== filtro) continue;
    for (const reto of JSON.parse(fs.readFileSync(path.join(contenido, id + '.json'), 'utf8')).retos) {
      retos++;
      const sol = soluciones[reto.id];
      if (!sol) { debe(false, `${reto.id} no tiene solución`); continue; }
      const fijos = (reto.escenario || {}).fijos || [];
      for (const n of fijos) debe(typeof reto.inicial[n] === 'string', `${reto.id}: ${n} es fijo y no existe`);
      debe(Object.keys(reto.inicial).some((n) => !fijos.includes(n)), `${reto.id}: no hay nada que escribir`);
      const probar = (archivos) => {
        for (const n of Object.keys(archivos)) debe(typeof reto.inicial[n] === 'string' && !fijos.includes(n), `${reto.id}: ${n} no se puede cambiar`);
        return qa.evaluar(reto.comprobar, { ...reto.inicial, ...archivos });
      };
      const bien = probar(sol.bien);
      debe(bien.aprobado, `${reto.id}: la solución no aprueba`, bien.mensaje);
      const inicial = probar({});
      debe(!inicial.aprobado, `${reto.id}: el código inicial ya aprueba`);
      if (filtro) console.log(`${reto.id} inicial → ${inicial.mensaje}`);
      for (const [i, m] of (sol.mal || []).entries()) {
        const r = probar(m.archivos);
        debe(!r.aprobado && new RegExp(m.dice).test(r.mensaje), `${reto.id}: error típico ${i + 1}`, r.mensaje);
      }
      // La pista no puede ser la solución entera, y la guía de cada reto cabe en la pantalla.
      for (const d of reto.comprobar.defectos || []) debe(d.nombre && d.falta, `${reto.id}: defecto sin nombre o sin «falta»`);
    }
  }

  if (!filtro || filtro === 'motor') {
    // ---------- Lo que se enseña de cada prueba ----------
    const uno = (codigo, reglas = {}) => qa.ejecutar(reglas, { 'envio.py': ENVIO, 'test_envio.py': codigo });
    let r = uno('from envio import costo_envio\n\ndef test_tarifa():\n    print("hola")\n    assert costo_envio(50000, False) == 5\n\ndef test_socio():\n    assert costo_envio(1, True) == 0\n');
    debe(r.pruebas.length === 2 && r.pruebas[0].estado === 'falla' && r.pruebas[0].linea === 5 && r.pruebas[0].esperado === '5' && r.pruebas[0].obtenido === '12000' &&
      r.pruebas[0].mensaje === 'assert 12000 == 5' && r.pruebas[0].salida === 'hola\n' && r.pruebas[1].estado === 'pasa', 'un fallo dice línea, esperado, obtenido y lo que mostró', r.pruebas);
    r = uno('from envio import costo_envio\n\ndef test_negativo():\n    costo_envio(-1, False)\n');
    debe(r.pruebas[0].tipo === 'ValueError' && r.pruebas[0].linea === 4 && r.pruebas[0].en.linea === 4 && /Total negativo/.test(r.pruebas[0].explicado), 'un error dentro del programa dice las dos líneas', r.pruebas);
    r = uno('from envio import costo_envio\n\ndef test_a():\n    assert costo_envio(50000, False == 12000\n');
    debe(r.error && r.error.linea === 4 && r.error.archivo === 'test_envio.py' && /paréntesis/.test(r.error.explicado), 'error de escritura', r.error);
    r = uno('from envio import costo\n\ndef test_a():\n    assert True\n');
    debe(r.error && r.error.linea === 1 && /nada llamado costo/.test(r.error.explicado), 'un import que no existe', r.error);
    r = uno('def revisar():\n    assert True\n');
    debe(!r.error && r.pruebas.length === 0, 'sin pruebas', r);
    debe(!qa.evaluar({}, { 'envio.py': ENVIO, 'test_envio.py': 'import pytest\n@pytest.mark.skip\ndef test_a():\n    assert True\n' }).aprobado, 'una prueba saltada no aprueba');

    // ---------- Cobertura: lo que mide coverage, no lo que se supone ----------
    const dos = 'from envio import costo_envio\n\ndef test_alto():\n    assert costo_envio(120000, False) == 0\n\ndef test_estandar():\n    assert costo_envio(50000, False) == 12000\n';
    const medir = { cobertura: { archivos: ['envio.py'], ramas: true } };
    for (const vez of [1, 2]) {
      const c = uno(dos, medir).cobertura[0];
      debe(c.lineas_ok === 5 && c.lineas === 6 && c.ramas_ok === 3 && c.ramas === 4 && c.faltan.join() === '4' && c.ramas_faltan.join() === '3,4', `cobertura, vez ${vez}`, c);
    }
    // ---------- Mutación y propiedades ----------
    const m = uno('from envio import costo_envio\n\ndef test_a():\n    assert costo_envio(100000, False) == 0\n    assert costo_envio(1, True) == 0\n    costo_envio(0, False)\n', { mutacion: { archivo: 'envio.py' } }).mutacion;
    debe(m.map((x) => `${x.linea}:${x.antes}→${x.despues}:${x.detectado}`).join('|') === '3:total < 0→total <= 0:true|5:total >= 100000→total > 100000:true|5:total >= 100000 or socio→total >= 100000 and socio:true|7:return 12000→return 0:false', 'los cuatro cambios de envio.py', m);

    // ---------- La guía rápida solo enseña lo que funciona ----------
    for (const g of JSON.parse(fs.readFileSync(path.join(contenido, 'guia.json'), 'utf8'))) {
      const previo = 'import pytest\nfrom envio import costo_envio\ndef preparar():\n    return 50000\n';
      for (const f of g.filas) {
        // Una fila es una prueba entera, un decorador con su función, o líneas sueltas de dentro de una prueba.
        const codigo = /^(@|def )/.test(f.escribe) ? previo + f.escribe + '\n' + (/^@pytest\.fixture/.test(f.escribe) ? 'def test_x(total):\n    assert total == 50000\n' : '')
          : /^(import|from) /.test(f.escribe) ? f.escribe + '\ndef test_x():\n    assert True\n' : previo + 'def test_x():\n    ' + f.escribe.split('\n').join('\n    ') + '\n';
        const x = uno(codigo);
        debe(!x.error && x.pruebas.length > 0 && x.pruebas.every((p) => p.estado === 'pasa'), `guía: «${f.escribe}»`, x.error || x.pruebas.map((p) => p.mensaje));
      }
    }
  }

  if (fallos.length) { console.error(`\n${fallos.length} de ${hechas} comprobaciones fallan.`); process.exit(1); }
  console.log(`QA: ${retos} retos y ${hechas} comprobaciones bien.`);
  process.exit(0);
})().catch((e) => { console.error(String(e && e.stack || e).slice(0, 3000)); process.exit(1); });
