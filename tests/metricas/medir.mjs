// Mide la experiencia real de un alumno (skill real-user-ui-and-perf-verifier) y la compara con
// los límites de presupuesto.json. Escribe el resultado en JSON para compararlo con main.
//
//   BASE_URL=http://localhost:3000 node tests/metricas/medir.mjs [salida.json]
//
// SIN_LIMITES=1 mide sin fallar (se usa para medir main y comparar).
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const SALIDA = process.argv[2] || 'metricas.json';
const presupuesto = JSON.parse(readFileSync(new URL('./presupuesto.json', import.meta.url)));
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

// Páginas que se miden. Al añadir pantallas nuevas (aula...), se añaden aquí.
// sesion: true crea una cuenta de prueba antes de medir (la página exige haber entrado).
const PAGINAS = [
  { nombre: 'portada', ruta: '/' },
  { nombre: 'crear-cuenta', ruta: '/crear-cuenta' },
  { nombre: 'entrar', ruta: '/entrar' },
  { nombre: 'inicio', ruta: '/inicio', sesion: true },
  { nombre: 'ruta', ruta: '/rutas/programacion', sesion: true },
  { nombre: 'ruta-web', ruta: '/rutas/web', sesion: true },
  { nombre: 'ruta-datos', ruta: '/rutas/datos', sesion: true },
  { nombre: 'ruta-docker', ruta: '/rutas/docker', sesion: true },
  { nombre: 'ruta-git', ruta: '/rutas/git', sesion: true },
  { nombre: 'ruta-linux', ruta: '/rutas/linux', sesion: true },
  { nombre: 'ruta-seguridad', ruta: '/rutas/seguridad', sesion: true },
  { nombre: 'guia', ruta: '/guia', sesion: true },
  { nombre: 'aula', ruta: '/aula/programacion/LOG-1.1.1', sesion: true },
];

// Móvil de gama media con red lenta: es el peor caso realista de un alumno.
const PERFILES = {
  movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, cpu: 4, red: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 } },
  escritorio: { viewport: { width: 1440, height: 900 }, cpu: 1, red: null },
};

async function medirPagina(browser, perfil, pagina) {
  const p = PERFILES[perfil];
  const ctx = await browser.newContext({ viewport: p.viewport, isMobile: p.isMobile, hasTouch: p.hasTouch, deviceScaleFactor: p.deviceScaleFactor });
  if (pagina.sesion) {
    const correo = `medidor-${Date.now()}-${Math.random().toString(36).slice(2)}@prueba.com`;
    const r = await ctx.request.post(BASE + '/crear-cuenta', { form: { nombre: 'Medidor', correo, clave: 'una frase larga para medir' }, maxRedirects: 0 });
    // 404: esta versión (por ejemplo main antes de unir la fase 1) aún no tiene cuentas.
    if (r.status() === 404) { await ctx.close(); return null; }
    if (r.status() !== 303) throw new Error(`no se pudo crear la cuenta de prueba: ${r.status()}`);
  }
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (p.red) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...p.red });
  if (p.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu });

  let bytes = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));

  await page.addInitScript(() => {
    window.__lcp = 0;
    window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; })
      .observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
      .observe({ type: 'layout-shift', buffered: true });
  });

  const respuesta = await page.goto(BASE + pagina.ruta, { waitUntil: 'networkidle' });
  // Página que esta versión todavía no tiene (al medir main para comparar): no se mide.
  if (respuesta && respuesta.status() === 404 && pagina.ruta !== '/') { await ctx.close(); return null; }
  await page.waitForTimeout(500);
  const { lcp, cls } = await page.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls }));

  const erroresAntesDeAxe = errores.length;

  // Accesibilidad con axe-core: solo fallos graves o críticos (contraste, nombres, teclado...).
  // Se evalúa por el protocolo del navegador (no como <script>), porque la CSP del sitio
  // bloquea, con razón, cualquier script inyectado en la página.
  if (p.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.evaluate(axeSource);
  const axe = await page.evaluate(async () => {
    if (!window.axe) return { error: 'axe no cargó' };
    const r = await window.axe.run(document, { resultTypes: ['violations'] });
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} (${v.nodes.length})`);
  });
  await ctx.close();
  return {
    lcp_ms: Math.round(lcp),
    cls: Number(cls.toFixed(3)),
    peso_kb: Math.round(bytes / 1024),
    errores_consola: erroresAntesDeAxe,
    detalle_errores: errores.slice(0, erroresAntesDeAxe).slice(0, 3),
    accesibilidad: Array.isArray(axe) ? axe : [String(axe.error)],
  };
}

// Tiempo de respuesta del servidor: muchas peticiones en paralelo, se queda con el percentil 95.
async function medirServidor(ruta, total = 400, paralelas = 10) {
  const tiempos = [];
  let fallos = 0;
  let siguiente = 0;
  async function trabajador() {
    while (siguiente < total) {
      siguiente++;
      const t0 = performance.now();
      try {
        const r = await fetch(BASE + ruta);
        await r.arrayBuffer();
        if (!r.ok) fallos++;
      } catch { fallos++; }
      tiempos.push(performance.now() - t0);
    }
  }
  await Promise.all(Array.from({ length: paralelas }, trabajador));
  tiempos.sort((a, b) => a - b);
  const pct = (q) => Number(tiempos[Math.min(tiempos.length - 1, Math.floor(q * tiempos.length))].toFixed(1));
  return { p50_ms: pct(0.5), p95_ms: pct(0.95), fallos };
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const resultado = { url: BASE, fecha: new Date().toISOString(), paginas: {}, servidor: {} };
for (const pagina of PAGINAS) {
  const medidas = {};
  for (const perfil of Object.keys(PERFILES)) {
    const m = await medirPagina(browser, perfil, pagina);
    if (m) medidas[perfil] = m;
  }
  if (!Object.keys(medidas).length) { console.error(`(${pagina.ruta} no existe en ${BASE}: no se mide)`); continue; }
  resultado.paginas[pagina.nombre] = medidas;
  // Las páginas con sesión no se miden con peticiones sueltas (sin cookie redirigen a Entrar).
  if (!pagina.sesion) resultado.servidor[pagina.nombre] = await medirServidor(pagina.ruta);
}
await browser.close();

// Comparar con el presupuesto.
const fallos = [];
for (const [nombre, perfiles] of Object.entries(resultado.paginas)) {
  for (const [perfil, m] of Object.entries(perfiles)) {
    const lim = presupuesto[perfil];
    if (m.lcp_ms > lim.lcp_ms) fallos.push(`${nombre}/${perfil}: LCP ${m.lcp_ms} ms > ${lim.lcp_ms} ms`);
    if (m.cls > lim.cls) fallos.push(`${nombre}/${perfil}: CLS ${m.cls} > ${lim.cls}`);
    if (m.peso_kb > lim.peso_kb) fallos.push(`${nombre}/${perfil}: peso ${m.peso_kb} KB > ${lim.peso_kb} KB`);
    if (m.errores_consola > 0) fallos.push(`${nombre}/${perfil}: ${m.errores_consola} errores en consola`);
    if (m.accesibilidad.length) fallos.push(`${nombre}/${perfil}: accesibilidad ${m.accesibilidad.join(', ')}`);
  }
}
// En producción (PRODUCCION=1) el tiempo del servidor incluye el viaje por internet: tiene su propio límite.
const limServidor = (process.env.PRODUCCION ? presupuesto.servidor_produccion : presupuesto.servidor).p95_ms;
for (const [nombre, s] of Object.entries(resultado.servidor)) {
  if (s.p95_ms > limServidor) fallos.push(`${nombre}: servidor p95 ${s.p95_ms} ms > ${limServidor} ms`);
  if (s.fallos > 0) fallos.push(`${nombre}: ${s.fallos} peticiones fallidas`);
}
resultado.fuera_de_presupuesto = fallos;
writeFileSync(SALIDA, JSON.stringify(resultado, null, 2));
console.log(JSON.stringify(resultado, null, 2));

if (fallos.length && !process.env.SIN_LIMITES) {
  console.error('\nFuera de presupuesto:\n- ' + fallos.join('\n- '));
  process.exit(1);
}
