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
assert.strictEqual(global.WebComprobar.contar(), 12, 'Se esperaban 12 validadores WEB-1..3');

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
let totalRetos = 0;
let totalCasos = 0;

for (let n = 1; n <= 3; n++) {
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
        assert(['index.html', 'styles.css', 'app.js'].includes(nombre), `${reto.id}: archivo desconocido ${nombre}`);
        assert.notStrictEqual(texto, reto.inicial[nombre], `${reto.id}: el caso es igual al código inicial`);
      }
    }
  }
}

console.log(`Web OK: ${totalRetos} retos con ${totalCasos} casos listos para la prueba en navegador.`);
