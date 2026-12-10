// Prueba de pantalla como un alumno real (skill real-user-ui-and-perf-verifier).
// Uso: BASE_URL=http://localhost:3000 node tests/ui/smoke.mjs
// Guarda capturas en tests/ui/capturas/ para revisarlas a ojo.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = new URL('./capturas/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

let fallos = 0;
function ok(nombre, pasa, detalle = '') {
  console.log(`${pasa ? 'OK  ' : 'FALLA'} ${nombre}${detalle ? ` (${detalle})` : ''}`);
  if (!pasa) fallos++;
}

const vistas = [
  { nombre: 'escritorio', viewport: { width: 1440, height: 900 } },
  { nombre: 'movil', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const vista of vistas) {
  for (const tema of ['oscuro', 'claro']) {
    const ctx = await browser.newContext({ viewport: vista.viewport, isMobile: vista.isMobile, hasTouch: vista.hasTouch, colorScheme: tema === 'claro' ? 'light' : 'dark' });
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const t0 = Date.now();
    const res = await page.goto(BASE + '/', { waitUntil: 'load' });
    const ms = Date.now() - t0;
    const id = `${vista.nombre}-${tema}`;

    ok(`${id}: responde 200`, res.status() === 200, String(res.status()));
    ok(`${id}: carga en menos de 2 s`, ms < 2000, `${ms} ms`);
    ok(`${id}: tema aplicado`, (await page.getAttribute('html', 'data-theme')) === tema);
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
    const fuente = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('800 16px "Plus Jakarta Sans"'); });
    ok(`${id}: fuente propia cargada`, fuente);
    const principales = await page.locator('.boton-principal:visible').count();
    ok(`${id}: un solo botón principal`, principales === 1, String(principales));
    const rutas = await page.locator('.lista-rutas > li').count();
    ok(`${id}: 7 rutas`, rutas === 7, String(rutas));
    // Los botones y enlaces principales deben medir al menos 44 px de alto en móvil (dedo).
    if (vista.isMobile) {
      const alto = await page.locator('.boton-principal').evaluate((el) => el.getBoundingClientRect().height);
      ok(`${id}: botón principal táctil (>=44px)`, alto >= 44, `${alto}px`);
    }
    await page.screenshot({ path: `${OUT}${id}.png`, fullPage: true });
    ok(`${id}: consola sin errores`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }
}

// El botón de tema cambia y se recuerda al recargar.
{
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/');
  await page.click('#boton-tema');
  ok('tema: el botón cambia a claro', (await page.getAttribute('html', 'data-theme')) === 'claro');
  await page.reload();
  ok('tema: se recuerda al recargar', (await page.getAttribute('html', 'data-theme')) === 'claro');
  await page.keyboard.press('Tab');
  const saltar = await page.evaluate(() => document.activeElement?.className);
  ok('teclado: el primer Tab va a «Saltar al contenido»', saltar === 'saltar', String(saltar));
  const r404 = await page.goto(BASE + '/no-existe');
  ok('404: responde 404 con página propia', r404.status() === 404 && (await page.textContent('h1')).includes('no existe'));
  await ctx.close();
}

await browser.close();
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
process.exit(fallos ? 1 : 0);
