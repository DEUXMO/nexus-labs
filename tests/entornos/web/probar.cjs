'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'web');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'web');

vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, 'comprobar.js'), 'utf8'), { filename: 'comprobar.js' });
assert(global.WebComprobar, 'WebComprobar no quedó expuesto');
assert.strictEqual(global.WebComprobar.contar(), 28, 'Se esperaban 28 validadores: WEB-1..3, WEB-9 y el proyecto final WEB-10');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;
let totalCasos = 0;

for (const n of [1, 2, 3, 9, 10]) {
  const nivel = JSON.parse(fs.readFileSync(path.join(dirContenido, `WEB-${n}.json`), 'utf8'));
  assert.strictEqual(nivel.id, `WEB-${n}`);
  for (const reto of nivel.retos) {
    totalRetos++;
    assert.strictEqual(reto.entorno, 'web');
    const sol = soluciones[reto.id];
    assert(sol, `Falta solución para ${reto.id}`);

    // La corrección abre la página en un navegador, así que se prueba en tests/ui/smoke.mjs (WEB=1).
    // Aquí se revisa que cada reto tenga su solución y sus trampas, con archivos que existen.
    assert(Array.isArray(sol.bad) && sol.bad.length > 0, `${reto.id}: falta al menos una trampa`);
    for (const archivos of [sol.files, ...(sol.otras || []), ...sol.bad]) {
      totalCasos++;
      for (const [nombre, texto] of Object.entries(archivos)) {
        assert(['index.html', 'styles.css', 'servidor.js', 'app.js'].includes(nombre), `${reto.id}: archivo desconocido ${nombre}`);
        assert.notStrictEqual(texto, reto.inicial[nombre], `${reto.id}: el caso es igual al código inicial`);
      }
    }
  }
}

// Los bucles se vigilan sin tocar cadenas, comentarios, expresiones regulares ni propiedades
vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, 'bucles.js'), 'utf8'), { filename: 'bucles.js' });
const { proteger } = global.WebBucles;
for (const [js, espera] of [
  ['while (a) b();', 'while (__nexusSigue() && (a)) b();'],
  ['do x(); while (a, b)', 'do x(); while (__nexusSigue() && (a, b))'],
  ['for (let i = 0; i < 3; i++) x();', 'for (let i = 0; __nexusSigue() && ( i < 3); i++) x();'],
  ['for (;;) {}', 'for (; __nexusSigue() ;) {}'],
  ['for (const x of f(a)) {}', 'for (const x of __nexusLista( f(a))) {}'],
  ['`${(() => { while (1) {} })()} while (1)`', '`${(() => { while (__nexusSigue() && (1)) {} })()} while (1)`'],
]) assert.strictEqual(proteger(js), espera, js);
for (const js of ['"while (1)"; // while (1)', '/* for (;;) */ a.while(1)', 'x = /while (1)/; for (const k in o) {}', 'for (k in r = t.of) {}', 'if (a) /for (;;)/.test(b)', 'while (a']) {
  assert.strictEqual(proteger(js), js, js);
}

console.log(`Web OK: ${totalRetos} retos con ${totalCasos} casos listos para la prueba en navegador.`);
