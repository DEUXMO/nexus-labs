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

// Recorrido de cuentas como un alumno: crear cuenta, inicio, salir, fallar al entrar y bloqueo.
// Las respuestas 401/422/429 de los formularios son esperadas; el navegador las anota en consola
// como «Failed to load resource», así que esas no cuentan como error.
// autofocus lo aplica el navegador un instante después de cargar: se espera hasta 2 s.
const foco = (page, id) => page.waitForFunction((i) => document.activeElement?.id === i, id, { timeout: 2000 }).then(() => true, () => false);
const esperado = (t) => /Failed to load resource: the server responded with a status of (401|422|429)/.test(t);
for (const vista of vistas) {
  const ctx = await browser.newContext({ viewport: vista.viewport, isMobile: vista.isMobile, hasTouch: vista.hasTouch, colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  const id = `cuentas-${vista.nombre}`;
  const correo = `ana-${vista.nombre}-${Date.now()}@correo.com`;

  await page.goto(BASE + '/crear-cuenta');
  ok(`${id}: Crear cuenta sin errores al abrir`, (await page.locator('[aria-invalid="true"], [role="alert"]').count()) === 0);
  ok(`${id}: un solo botón principal en Crear cuenta`, (await page.locator('.boton-principal:visible').count()) === 1);
  await page.fill('#nombre', 'Ana');
  await page.fill('#correo', 'ana@correo');
  await page.fill('#clave', 'corta');
  await page.click('button[type=submit]');
  ok(`${id}: avisa del correo mal escrito`, (await page.locator('#correo[aria-invalid="true"]').count()) === 1);
  ok(`${id}: el foco va al primer campo con error`, await foco(page, 'correo'));
  ok(`${id}: conserva el nombre escrito`, (await page.inputValue('#nombre')) === 'Ana');
  await page.screenshot({ path: `${OUT}${id}-errores.png`, fullPage: true });

  await page.fill('#correo', correo);
  await page.fill('#clave', 'una frase larga');
  await page.click('.mostrar-clave');
  ok(`${id}: «Mostrar» enseña la contraseña`, (await page.getAttribute('#clave', 'type')) === 'text');
  await page.click('button[type=submit]');
  await page.waitForURL('**/inicio**');
  ok(`${id}: tras crear la cuenta llega a su inicio`, (await page.textContent('.inicio-saludo')).includes('Hola, Ana. Tu cuenta está lista.'));
  ok(`${id}: inicio con 5 niveles y 7 rutas`, (await page.locator('.nivel').count()) === 5 && (await page.locator('.lista-rutas > li').count()) === 7);
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: inicio sin scroll horizontal`, desborde <= 0, `${desborde}px`);
  await page.screenshot({ path: `${OUT}${id}-inicio.png`, fullPage: true });

  await page.click('.boton-salir');
  await page.waitForURL(BASE + '/');
  await page.goto(BASE + '/inicio');
  ok(`${id}: después de salir, el inicio pide entrar`, page.url().endsWith('/entrar'), page.url());

  await page.fill('#correo', correo);
  await page.fill('#clave', 'mala mala mala');
  await page.click('button[type=submit]');
  ok(`${id}: contraseña mala da aviso claro`, (await page.textContent('[role="alert"]')).includes('no coinciden'));
  ok(`${id}: el foco vuelve a la contraseña`, await foco(page, 'clave'));
  await page.screenshot({ path: `${OUT}${id}-entrar-error.png` });
  for (let i = 0; i < 4; i++) { await page.fill('#clave', 'mala mala mala'); await page.click('button[type=submit]'); }
  ok(`${id}: al 5.º fallo se bloquea el botón`, await page.isDisabled('button[type=submit]'));
  ok(`${id}: explica cuánto esperar`, (await page.textContent('[role="alert"]')).includes('15 minutos'));
  await page.screenshot({ path: `${OUT}${id}-bloqueado.png` });
  ok(`${id}: consola sin errores`, errores.length === 0, errores.join(' | '));
  await ctx.close();
}

// Aula (interruptores aula y entorno-programacion). La CI arranca el servidor con AULA=1 y los enciende.
for (const vista of vistas) {
  const ctx = await browser.newContext({ viewport: vista.viewport, isMobile: vista.isMobile, hasTouch: vista.hasTouch, colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  const id = `aula-${vista.nombre}`;
  await page.goto(BASE + '/crear-cuenta');
  await page.fill('#nombre', 'Ana');
  await page.fill('#correo', `aula-${vista.nombre}-${Date.now()}@correo.com`);
  await page.fill('#clave', 'una frase larga');
  await page.click('button[type=submit]');
  await page.waitForURL('**/inicio**');
  const res = await page.goto(BASE + '/aula/programacion');
  if (res.status() === 404 && process.env.AULA !== '1') {
    console.log(`- ${id}: el aula está apagada en este servidor; se salta (AULA=1 para exigirla)`);
    await ctx.close();
    continue;
  }
  ok(`${id}: empieza en el primer reto`, page.url().endsWith('/aula/programacion/LOG-1.1.1'), page.url());
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
  await page.screenshot({ path: `${OUT}${id}-reto.png` });
  if (vista.isMobile) {
    ok(`${id}: en móvil se ve primero el reto`, await page.isVisible('#titulo-reto') && !(await page.isVisible('#entorno')));
    await page.click('#escribir');
    ok(`${id}: «Escribir el código» abre el editor`, await page.isVisible('#entorno'));
  }
  const editor = page.frameLocator('#entorno').locator('textarea');
  await editor.waitFor();
  await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
  await editor.fill('# Escribe aquí tu saludo:\nprint(Hola)\n');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-error', { timeout: 90000 });
  const error = await page.textContent('#resultado');
  ok(`${id}: el error dice la línea y lo explica`, error.includes('línea 2') && error.includes('entre comillas'), error);
  await page.screenshot({ path: `${OUT}${id}-error.png` });
  await editor.fill('# Escribe aquí tu saludo:\nprint("Hola, soy Ana")\n');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-exito', { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById('xp').textContent === '10', null, { timeout: 5000 }).catch(() => {});
  ok(`${id}: reto superado suma 10 XP`, (await page.textContent('#xp')) === '10' && (await page.textContent('#resultado')).includes('+10 XP'));
  ok(`${id}: aparece «Siguiente reto»`, await page.isVisible('#siguiente'));
  await page.screenshot({ path: `${OUT}${id}-acierto.png` });
  await page.click('.selector-lenguaje [data-lenguaje=js]');
  // Se espera a que el editor confirme el cambio de lenguaje antes de escribir.
  await page.frameLocator('#entorno').locator('textarea[aria-label="Tu código en JavaScript"]').waitFor();
  await page.waitForFunction(() => !document.getElementById('ejecutar').disabled, null, { timeout: 10000 });
  await editor.fill('while (true) {}\n');
  await page.click('#ejecutar');
  await page.waitForSelector('.aula-resultado-error', { timeout: 15000 });
  ok(`${id}: un bucle infinito se corta sin colgar la página`, (await page.textContent('#resultado')).includes('tardó demasiado'));
  await editor.fill('console.log("Hola");\n');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-exito', { timeout: 15000 });
  ok(`${id}: JavaScript también aprueba`, true);
  await page.click('#siguiente');
  await page.waitForURL('**/LOG-1.1.2');
  ok(`${id}: «Siguiente reto» lleva a LOG-1.1.2`, true);
  ok(`${id}: consola sin errores`, errores.length === 0, errores.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
process.exit(fallos ? 1 : 0);
