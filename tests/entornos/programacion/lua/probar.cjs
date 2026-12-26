'use strict';

const assert = require('assert');
const { correr, evaluar, leer, niveles, programas, simular, soluciones, texto } = require('./cargar.cjs');

(async () => {
  let retos = 0;
  let errores = 0;
  for (const nivel of niveles) {
    assert.strictEqual(nivel.retos.length, 12, `${nivel.id}: un nivel tiene 12 retos`);
    for (const reto of nivel.retos) {
      const s = soluciones[reto.id];
      assert(s && s.mal.length > 0, `${reto.id}: faltan su solución o sus errores típicos`);
      const bien = await evaluar(reto.comprobar, s.solucion, correr);
      assert(bien.aprobado, `${reto.id}: la solución no aprueba (${bien.mensaje})`);
      const inicial = await evaluar(reto.comprobar, texto(reto.inicial), correr);
      assert(!inicial.aprobado && inicial.mensaje, `${reto.id}: lo inicial aprueba solo o no explica nada`);
      for (const m of s.mal) {
        const r = await evaluar(reto.comprobar, m, correr);
        assert(!r.aprobado, `${reto.id}: un error típico aprueba:\n${m}`);
        assert(r.mensaje && !/encontró un problema en esta línea/.test(r.mensaje), `${reto.id}: un error típico no explica qué pasa:\n${m}`);
        errores++;
      }
      retos++;
    }
  }

  // La caja no cambia lo que muestra Lua (referencia.json lo escribe comparar.cjs con el lua5.4 de la terminal).
  const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'lua', 'referencia.json')).programas;
  assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
  for (const [nombre, codigo] of programas) assert.deepStrictEqual(await simular(codigo), referencia[nombre], `${nombre}: no coincide con Lua`);

  // La guía rápida solo enseña líneas que funcionan.
  const guia = leer('internal', 'web', 'guias.go').split('\t"lua": {')[1].split('\n\t}},')[0];
  const lineas = [...guia.matchAll(/\{"[^"]*", (?:`([^`]*)`|("(?:[^"\\]|\\.)*"))\}/g)].map((m) => m[1] || JSON.parse(m[2]));
  assert.strictEqual(lineas.length, guia.split('\n').filter((l) => l.trim().startsWith('{"')).length, 'guía rápida de Lua: hay una fila que esta prueba no lee');
  const crea = (x) => /^(local|function) /.test(x);
  assert(lineas.length >= 6, 'guía rápida de Lua demasiado corta');
  for (const l of lineas) {
    const r = await correr([...lineas.filter(crea), crea(l) ? '' : l].join('\n'));
    assert(!r.error, `guía rápida: «${l}» no funciona: ${r.error && r.error.mensaje}`);
  }

  // Un programa que no termina, llena la pantalla o la memoria se detiene y se explica. Y el siguiente empieza limpio.
  for (const [nombre, codigo] of [
    ['ciclo', 'while true do end'],
    ['ciclo escondido', 'while true do pcall(function() while true do end end) end'],
    ['pantalla', 'while true do print("a") end'],
    ['memoria', 'local t = "a"\nwhile true do t = t .. t end'],
    ['función sin fin', 'local function f() return 1 + f() end\nf()'],
    ['texto enorme', `print("${'a'.repeat(300000)}")`],
    ['paréntesis', `print(${'('.repeat(20000)}1${')'.repeat(20000)})`],
  ]) {
    const t0 = Date.now();
    const r = await correr(codigo);
    assert(r.error && r.error.mensaje, `${nombre}: debería explicar el problema`);
    assert(Date.now() - t0 < 5000, `${nombre}: tarda demasiado en responder`);
  }
  // Lo que se pide al terminar llega entero, y una tabla que se contiene a sí misma no lo atasca.
  const pedir = async (codigo, pide, prepara) => (await correr(codigo, undefined, [], { pide, prepara })).da;
  assert.deepStrictEqual(await pedir('local t = {1, "dos\\n\\"", {x = 2.5, [7] = true}}', 't, nil, #t'), [[1, 'dos\n"', { x: 2.5, 7: true }], null, 3]);
  assert.deepStrictEqual(await pedir('local t = {}', 't', 't[1] = 5'), [[5]]);
  assert(await pedir('local t = {} t.t = t', 't'), 'una tabla dentro de sí misma');
  assert.strictEqual((await correr('print("a")', undefined, [], { pide: '1', prepara: 'print("b")' })).texto, 'b\n', 'solo cuenta lo que muestra la prueba');
  for (const [codigo, aviso] of [['error("ay")', '«ay»'], ['error("ay", 0)', '«ay»'], ['assert(false, "ay")', '«ay»'], ['assert(false)', 'assert']]) {
    assert((await correr(codigo)).error.mensaje.includes(aviso), codigo);
  }
  await correr('print = nil\nstring.upper = nil\nmonedas = 5');
  assert.strictEqual((await correr('print(("a"):upper(), monedas)')).texto, 'A\tnil\n', 'un programa no deja nada para el siguiente');

  // La caja: ni archivos, ni sistema, ni salida hacia la página.
  const fuera = await correr('print(os, debug, package, require, load, loadstring, dofile, loadfile, collectgarbage, io.open, string.dump, nexus_datos, window, self, js)');
  assert.strictEqual(fuera.texto.trim(), Array(15).fill('nil').join('\t'), 'la caja deja ver algo de fuera');
  const globales = await correr('local t = {} for k in pairs(_G) do t[#t + 1] = tostring(k) end table.sort(t) print(table.concat(t, " "))');
  assert.strictEqual(globales.texto.trim(), '_G _VERSION assert error getmetatable io ipairs math next pairs pcall print rawequal rawget rawlen rawset select setmetatable string table tonumber tostring type utf8 xpcall');

  console.log(`Lua OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas muestran lo mismo que Lua 5.4.`);
})().catch((e) => { console.error(e.message || e); process.exitCode = 1; });
