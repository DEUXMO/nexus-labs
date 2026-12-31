'use strict';

// Módulo SEO y GEO: cada reto tiene su comprobación en seo.js, su solución y sus trampas.
// Las comprobaciones leen el HTML con DOMParser, que no existe en Node: la corrección de verdad
// corre en el navegador (tests/ui/smoke.mjs con WEB=1). Si jsdom está instalado, también corre aquí.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'seo');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'web');

for (const f of ['seo.js', 'seo-control.js', 'seo-geo.js', 'seo-final.js']) vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, f), 'utf8'), { filename: f });
assert(global.SeoComprobar, 'SeoComprobar no quedó expuesto');

// Inspector: robots.txt se lee como dice el RFC 9309.
vm.runInThisContext(fs.readFileSync(path.join(dirEntorno, 'inspector-seo.js'), 'utf8'), { filename: 'inspector-seo.js' });
const puede = global.SeoInspector.puede;
for (const [robots, agente, ruta, espera] of [
  ['', 'Googlebot', '/', true],
  ['User-agent: *\nDisallow: /', 'Googlebot', '/', false],
  ['User-agent: *\nDisallow:', 'Googlebot', '/', true],
  ['User-agent: *\nDisallow: /admin', 'Googlebot', '/', true],
  ['User-agent: *\nDisallow: /admin # privado', 'Googlebot', '/admin/x', false],
  ['User-agent: *\nDisallow: /\nAllow: /cursos', 'Googlebot', '/cursos/1', true],
  ['User-agent: *\nDisallow: /a\nAllow: /a', 'Googlebot', '/a', true],
  ['User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /', 'OAI-SearchBot', '/', true],
  ['User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /', 'ClaudeBot', '/', false],
  ['User-agent: ClaudeBot\nUser-agent: PerplexityBot\nDisallow: /', 'claudebot', '/', false],
  ['User-agent: ClaudeBot\nDisallow: /', 'Googlebot', '/', true],
  ['User-agent: *\nDisallow: /*.pdf$', 'Googlebot', '/a.pdf', false],
  ['User-agent: *\nDisallow: /*.pdf$', 'Googlebot', '/a.pdf?x', true],
]) assert.strictEqual(puede(robots, agente, ruta), espera, `robots.txt: ${agente} ${ruta} en ${JSON.stringify(robots)}`);

const indice = JSON.parse(fs.readFileSync(path.join(dirContenido, 'indice.json'), 'utf8'));
const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
const retos = indice.niveles.flatMap((n) => JSON.parse(fs.readFileSync(path.join(dirContenido, `${n.id}.json`), 'utf8')).retos).filter((r) => r.entorno === 'web'); // los de Python (SEO-10) los prueba programacion/probar.cjs

assert.deepStrictEqual(global.SeoComprobar.ids().sort(), retos.map((r) => r.id).sort(), 'los archivos seo*.js deben tener una comprobación por reto, ni más ni menos');
assert.deepStrictEqual(Object.keys(soluciones).sort(), retos.map((r) => r.id).sort(), 'soluciones.json debe tener un caso por reto');

assert.strictEqual(retos.length, 12 * indice.niveles.length - 6, 'solo la mitad de SEO-10 se hace en Python');

// Al corregir, el navegador bloquea los onclick y similares y llena la consola de avisos: ninguna página los lleva.
for (const r of retos) {
  for (const archivos of [r.inicial, soluciones[r.id].files, ...soluciones[r.id].bad, ...(soluciones[r.id].otras || [])]) {
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(archivos['index.html'] || ''), `${r.id} lleva un evento escrito en el HTML (onclick…)`);
  }
}

const casos = [];
for (const reto of retos) {
  assert.strictEqual(reto.entorno, 'web', `${reto.id}: se practica en el taller Web`);
  assert.strictEqual(reto.comprobar.validador, reto.id, `${reto.id}: el validador lleva el id del reto`);
  assert(!reto.comprobar.archivo || reto.comprobar.archivo in reto.inicial, `${reto.id}: abre en un archivo que no trae`);
  assert(!reto.comprobar.vista || ['pagina', 'buscador', 'ia', 'datos', 'rastreo'].includes(reto.comprobar.vista), `${reto.id}: vista desconocida`);
  const sol = soluciones[reto.id];
  assert(Array.isArray(sol.bad) && sol.bad.length > 0, `${reto.id}: falta al menos una trampa`);
  // Cada caso es distinto del código inicial y de los demás casos del reto.
  const vistos = new Set();
  for (const [archivos, espera] of [[{}, false], [sol.files, true], ...(sol.otras || []).map((a) => [a, true]), ...sol.bad.map((a) => [a, false])]) {
    for (const nombre of Object.keys(archivos)) {
      assert(nombre in reto.inicial, `${reto.id}: archivo desconocido ${nombre}`);
    }
    const completo = { ...reto.inicial, ...archivos };
    const clave = JSON.stringify(Object.keys(completo).sort().map((k) => [k, completo[k]]));
    assert(!vistos.has(clave), `${reto.id}: hay un caso repetido o igual al código inicial`);
    vistos.add(clave);
    casos.push({ id: reto.id, archivos: completo, espera });
  }
}

let jsdom = null;
try { jsdom = require('jsdom'); } catch (e) { /* no es dependencia del proyecto */ }
if (!jsdom) {
  console.log(`SEO OK: ${retos.length} retos con ${casos.length} casos listos para la prueba en navegador.`);
} else {
  global.DOMParser = new jsdom.JSDOM('').window.DOMParser;
  Promise.all(casos.map((c) => global.SeoComprobar.validar(c.id, c.archivos))).then((res) => {
    const mal = res.map((r, i) => (r.ok === casos[i].espera ? '' : `${casos[i].id} espera ${casos[i].espera}: ${r.msg}`)).filter(Boolean);
    assert.deepStrictEqual(mal, [], mal.join('\n'));
    console.log(`SEO OK: ${retos.length} retos y ${casos.length} casos corregidos bien (jsdom).`);
  });
}
