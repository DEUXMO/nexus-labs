// Prueba de pantalla como un alumno real (skill real-user-ui-and-perf-verifier).
// Uso: BASE_URL=http://localhost:3000 node tests/ui/smoke.mjs
// NAVEGADOR=firefox o NAVEGADOR=webkit (el motor de Safari) para probar en otro navegador; por defecto, chromium.
// Guarda capturas en tests/ui/capturas/ (o capturas/<navegador>/) para revisarlas a ojo.
import { chromium, firefox, webkit } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer, request as pedirHTTP } from 'node:http';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const NAVEGADOR = process.env.NAVEGADOR || 'chromium';
// PARTE=1/2 y PARTE=2/2 reparten los lenguajes entre dos trabajos de la CI. Lo que no son lenguajes va en la primera:
// por eso le toca solo uno de cada cuatro lenguajes. A partes iguales, en Firefox se pasaba de los 12 minutos.
const [parte, partes] = (process.env.PARTE || '1/1').split('/').map(Number);
if (!(parte >= 1 && parte <= partes && partes <= 2)) throw new Error(`PARTE no válida: ${process.env.PARTE}`);
const motores = { chromium, firefox, webkit };
if (!motores[NAVEGADOR]) throw new Error(`NAVEGADOR desconocido: ${NAVEGADOR} (usa chromium, firefox o webkit)`);
const OUT = new URL(NAVEGADOR === 'chromium' ? './capturas/' : `./capturas/${NAVEGADOR}/`, import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

let fallos = 0;
// Las teclas de un editor de verdad: Tab, Mayús + Tab, Enter y F5. Sin barra de símbolos.
async function teclasEditor(id, donde, page, editor, sangria, codigo, corrio) {
  await escribir(editor, '');
  await editor.press('Tab');
  await editor.pressSequentially('a');
  await editor.press('Enter');
  await editor.pressSequentially('b');
  const dos = await editor.inputValue();
  await editor.press('Shift+Tab');
  const una = await editor.inputValue();
  await editor.press('ControlOrMeta+a');
  await editor.press('Tab');
  const todas = await editor.inputValue();
  ok(`${id}: ${donde}: Tab sangra, Enter salta de línea y Mayús + Tab quita sangría`,
    dos === `${sangria}a\n${sangria}b` && una === `${sangria}a\nb` && todas === `${sangria}${sangria}a\n${sangria}b`, JSON.stringify([dos, una, todas]));
  // Quien copia un ejemplo escribe él mismo los espacios: los suyos reemplazan a los que puso Enter, sin doblarlos.
  await escribir(editor, '');
  await editor.press('Tab');
  await editor.pressSequentially('a');
  await editor.press('Enter');
  await editor.pressSequentially(`${sangria}b`);
  await editor.press('Enter');
  await editor.pressSequentially('c');
  const copiada = await editor.inputValue();
  ok(`${id}: ${donde}: copiar un ejemplo con sus espacios no dobla la sangría`, copiada === `${sangria}a\n${sangria}b\nc`, JSON.stringify(copiada));
  // La barra es del teléfono, cuyo teclado no trae Tab ni F5. Si el navegador no imita una pantalla táctil, no sale.
  const barra = await editor.evaluate((e) => {
    const b = e.ownerDocument.querySelector('.simbolos, .atajos:not([aria-label="Comandos frecuentes"])');
    return { hay: !!b, ver: !!b && b.getClientRects().length > 0, tactil: matchMedia('(pointer: coarse)').matches, primeras: b ? [...b.children].slice(0, 2).map((x) => x.textContent).join(' ') : '' };
  });
  const usarBarra = barra.hay && barra.tactil;
  ok(`${id}: ${donde}: la barra de teclas solo sale en el teléfono`, barra.ver === usarBarra && (!barra.hay || barra.primeras === 'Tab F5'), JSON.stringify(barra));
  const tecla = (n) => page.frameLocator('#entorno').locator('.simbolos button, .atajos button').filter({ hasText: new RegExp(`^${n}$`) });
  if (usarBarra) {
    await escribir(editor, '');
    await tecla('Tab').click();
    ok(`${id}: ${donde}: el botón Tab sangra`, (await editor.inputValue()) === sangria);
  }
  await escribir(editor, codigo);
  await page.evaluate(() => { window.__sinRecargar = true; });
  if (usarBarra) await tecla('F5').click(); else await editor.press('F5');
  await corrio();
  ok(`${id}: ${donde}: F5 ejecuta sin recargar la página`, (await page.evaluate(() => window.__sinRecargar)) === true && (await editor.inputValue()) === codigo);
  await editor.press('Escape');
  await editor.press('Tab');
  ok(`${id}: ${donde}: Escape y Tab sacan el foco del editor`, !(await editor.evaluate((e) => e === e.ownerDocument.activeElement)));
}

function ok(nombre, pasa, detalle = '') {
  console.log(`${pasa ? 'OK  ' : 'FALLA'} ${nombre}${detalle ? ` (${detalle})` : ''}`);
  if (!pasa) fallos++;
}

const vistas = [
  { nombre: 'escritorio', viewport: { width: 1440, height: 900 } },
  { nombre: 'movil', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

// Firefox no admite isMobile: allí el móvil se prueba con su tamaño de pantalla y toque.
const opciones = (vista) => ({ viewport: vista.viewport, hasTouch: vista.hasTouch, ...(NAVEGADOR === 'firefox' ? {} : { isMobile: vista.isMobile }) });

// Escribe en el editor y comprueba que el texto quedó. En Firefox, el robot de pruebas a veces no
// le da el foco al recuadro del editor en el primer intento tras pulsar un botón de fuera (pasa
// también en una página mínima, así que no es un fallo de la app); por eso se reintenta.
async function escribir(editor, codigo) {
  for (let i = 0; i < 3; i++) {
    await editor.fill(codigo);
    if ((await editor.inputValue()) === codigo) return;
  }
  throw new Error('El editor no aceptó el texto: ' + JSON.stringify(codigo));
}

// El taller vive en otro proceso del navegador. Justo al cargar, un clic del robot puede caer en la página
// de fuera y perderse, porque el taller aún no está dibujado: se espera a que lo esté antes de pulsar.
async function tallerDibujado(page) {
  const marco = page.frameLocator('#entorno');
  await marco.locator(':root').evaluate(() => new Promise((listo) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(listo, 100)));
  }));
  return marco;
}

// La foto de la página entera. En Chrome con tamaño de teléfono y el taller abierto, solo lo que cabe en la pantalla: para
// fotografiar lo demás Chrome rehace la página por dentro, y a veces el taller, que vive en otro proceso, deja de recibir los
// toques del robot. El 1 de enero de 2027 falló así en la CI cuatro veces, siempre en el toque de después de una foto, y el
// rastro lo dijo: «no llegó ningún toque». A un estudiante no le pasa: nadie fotografía la página entera mientras practica.
async function fotografiar(page, vista, archivo) {
  const taller = (await page.locator('#entorno').count()) > 0;
  await page.screenshot({ path: archivo, fullPage: !(NAVEGADOR === 'chromium' && vista.isMobile && taller) });
}

// Toca una pestaña del taller y espera a ver su panel. Si no cambia, la prueba falla y el rastro dice qué llegó a la página.
async function pestanaSeVe(id, nombre, marco, pestana, panel) {
  await marco.locator(':root').evaluate((r) => {
    const t = r.querySelector('#taller'), w = r.ownerDocument.defaultView;
    const anota = (x) => { w.rastro.push(`${Math.round(w.performance.now() - w.rastroDesde)} ms ${x} [${t.dataset.vista}, ${w.innerWidth}x${w.innerHeight}]`); };
    const nuevo = !w.rastro;
    w.rastro = [];
    w.rastroDesde = w.performance.now();
    if (!nuevo) return;
    for (const e of ['pointerdown', 'pointerup', 'click', 'resize']) w.addEventListener(e, (x) => anota(`${e} ${x.target.id || x.target.nodeName || 'ventana'}`), true);
    new w.MutationObserver(() => anota('vista')).observe(t, { attributes: true, attributeFilter: ['data-vista'] });
  });
  await pestana.click();
  const bien = await panel.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
  if (bien) return true;
  ok(`${id}: la pestaña ${nombre} enseña lo suyo`, false, await marco.locator(':root').evaluate((r) => r.ownerDocument.defaultView.rastro.join(' · ') || 'no llegó ningún toque'));
  return false;
}

// En WebKit, la herramienta de capturas de pantalla inyecta un estilo propio (web-inspector://) que
// nuestra política de seguridad rechaza. No viene de la app: se ignora solo en WebKit.
const estiloDeCaptura = (t) => NAVEGADOR === 'webkit' && t.startsWith('Refused to apply a stylesheet because its hash, its nonce, or \'unsafe-inline\'');

// Navegar y esperar a que la página termine de cargar. Se le pregunta a la página
// (document.readyState) en vez de esperar el aviso «load» del robot: en Firefox, a veces el robot
// se pierde ese aviso aunque la página ya cargó del todo (visto en CI y en local, ~1 de cada 40).
const cargada = (page) => page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 });
// En Firefox, a veces el robot ni siquiera ve empezar la navegación (visto en CI ~1 de cada 3
// pasadas completas, en páginas distintas). Allí se reintenta una vez y queda anotado en el registro;
// la página igual tiene que responder bien y pasar todas las comprobaciones.
// En WebKit pasa mucho menos (4 de unas 9.000 cargas, con la máquina muy cargada): se queda en blanco aunque el
// servidor contestó en milisegundos.
// inicioIntento: cuándo empezó el intento que funcionó (para medir el tiempo de carga real).
let inicioIntento = 0;
async function ir(page, url) {
  let res;
  inicioIntento = Date.now();
  try {
    res = await page.goto(url, { waitUntil: 'commit', timeout: NAVEGADOR === 'chromium' ? 30000 : 15000 });
  } catch (e) {
    if (NAVEGADOR === 'chromium' || e.name !== 'TimeoutError') throw e;
    console.log(`  (${NAVEGADOR}: el robot no vio la navegación a ${url}; se reintenta una vez)`);
    inicioIntento = Date.now();
    res = await page.goto(url, { waitUntil: 'commit' });
  }
  await cargada(page);
  return res;
}
async function esperarURL(page, patron) {
  await page.waitForURL(patron, { waitUntil: 'commit' });
  await cargada(page);
}
async function recargar(page) {
  await page.reload({ waitUntil: 'commit' });
  await cargada(page);
}

console.log(`Navegador: ${NAVEGADOR}`);
const browser = await motores[NAVEGADOR].launch(NAVEGADOR === 'chromium' && process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const vista of vistas) {
  for (const tema of ['oscuro', 'claro']) {
    const ctx = await browser.newContext({ ...opciones(vista), colorScheme: tema === 'claro' ? 'light' : 'dark' });
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const res = await ir(page, BASE + '/');
    const ms = Date.now() - inicioIntento;
    const id = `${vista.nombre}-${tema}`;

    ok(`${id}: responde 200`, res.status() === 200, String(res.status()));
    ok(`${id}: carga en menos de 2 s`, ms < 2000, `${ms} ms`);
    // Firefox sin pantalla ignora la preferencia de color simulada: allí solo se comprueba si el
    // navegador la refleja (el cambio manual de tema se prueba más abajo en todos los navegadores).
    const simula = await page.evaluate((t) => matchMedia(`(prefers-color-scheme: ${t === 'claro' ? 'light' : 'dark'})`).matches, tema);
    if (simula) ok(`${id}: tema aplicado`, (await page.getAttribute('html', 'data-theme')) === tema);
    else console.log(`  (${id}: el navegador ignora la preferencia de color simulada; no se comprueba el tema inicial)`);
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
    const fuente = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('800 16px "Plus Jakarta Sans"'); });
    ok(`${id}: fuente propia cargada`, fuente);
    const principales = await page.locator('.portada .boton-principal:visible').count();
    ok(`${id}: un solo botón principal al abrir`, principales === 1, String(principales));
    const rutas = await page.locator('#rutas li.ruta').count();
    ok(`${id}: 12 rutas`, rutas === 12, String(rutas));
    const enlazadas = await page.locator('#rutas .ruta-enlace').count();
    ok(`${id}: cada ruta enlaza a su página`, enlazadas === 12, String(enlazadas));
    // Los botones y enlaces principales deben medir al menos 44 px de alto en móvil (dedo).
    if (vista.isMobile) {
      const alto = await page.locator('.portada .boton-principal').evaluate((el) => el.getBoundingClientRect().height);
      ok(`${id}: botón principal táctil (>=44px)`, alto >= 44, `${alto}px`);
    }
    await page.click('.muestra-lenguajes [data-ver=js]');
    const antes = await page.textContent('#muestra-salida');
    await page.click('#muestra-probar');
    ok(`${id}: la mini-aula cambia de lenguaje y se prueba`, antes.includes('Pulsa') && (await page.textContent('#muestra-salida')) === 'Hola, mundo' &&
      await page.isVisible('[data-codigo=js]') && !(await page.isVisible('[data-codigo=py]')) && await page.isVisible('#muestra-logro'));
    if (!vista.isMobile) {
      // Etapa 19: la lista de lenguajes y la ficha del marcado caben sin bajar.
      const nueva = await browser.newContext(opciones(vista));
      const m = await nueva.newPage();
      await m.setViewportSize({ width: 1440, height: 900 });
      await ir(m, BASE + '/empezar');
      if (await m.locator('.lenguaje-opcion').count()) {
        await m.locator('.lenguaje-opcion input').last().check({ force: true });
        const nombre = await m.locator('.lenguaje-opcion .lenguaje-nombre').last().textContent();
        const fichas = await m.locator('.lenguaje-ficha strong').evaluateAll((l) => l.filter((x) => x.offsetParent).map((x) => x.textContent).join());
        const abajo = await m.locator('.lenguaje-confirmar button').evaluate((b) => b.getBoundingClientRect().bottom);
        ok(`${id}: elegir lenguaje enseña la ficha del marcado y el botón sin bajar`, fichas === nombre && abajo <= 900, `${fichas} ${abajo}px`);
      }
      await nueva.close();
    }
    if (vista.isMobile) {
      // Etapa 18: elegir lenguaje es un acordeón y el aula tiene los paneles de abajo.
      const nueva = await browser.newContext(opciones(vista));
      const m = await nueva.newPage();
      await ir(m, BASE + '/empezar');
      if (await m.locator('.lenguaje-opcion').count()) {
        const abiertos = () => m.locator('.lenguaje-muestra').evaluateAll((l) => l.filter((x) => x.offsetParent).length);
        const antesDe = await abiertos();
        await m.locator('.lenguaje-opcion input').last().check({ force: true });
        ok(`${id}: elegir lenguaje despliega solo el marcado`, antesDe === 1 && (await abiertos()) === 1 && await m.locator('.lenguaje-opcion').last().locator('.lenguaje-muestra').isVisible());
        await m.check('.lenguaje-opcion input[value=py]', { force: true });
        await m.click('.lenguaje-confirmar button');
        await m.waitForSelector('#aula');
        ok(`${id}: el aula dice en qué parte vas`, (await m.textContent('.parte-movil')).startsWith('Parte 1 de '));
        await m.click('#abrir-guia');
        ok(`${id}: la guía rápida se abre en el teléfono`, await m.locator('dialog[open]').isVisible());
        await m.keyboard.press('Escape');
        await m.click('#pestana-codigo');
        await m.click('[data-panel=variables]');
        ok(`${id}: Variables, vacía antes de ejecutar`, await m.locator('.salida-vacia[data-de=variables]').isVisible() && !(await m.locator('.consola').isVisible()));
        await nueva.request.post(BASE + '/aula/programacion/LOG-1.1.1/completado', { headers: { Origin: new URL(BASE).origin } });
        await ir(m, BASE + '/crear-cuenta');
        const sale = await m.evaluate(() => { const t = document.querySelector('.cuenta-tarjeta').getBoundingClientRect(); return [...document.querySelectorAll('.cuenta-tarjeta input, .cuenta-tarjeta button')].some((x) => x.offsetParent && x.getBoundingClientRect().right > t.right - 8); });
        const arriba = await m.evaluate(() => document.querySelector('.avance-prueba')?.getBoundingClientRect().top < document.querySelector('.cuenta-tarjeta').getBoundingClientRect().top);
        ok(`${id}: Crear cuenta: el avance va primero y nada se sale de la tarjeta`, arriba && !sale);
      }
      await nueva.close();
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
  await ir(page, BASE + '/');
  // Se compara con el tema inicial (no con «oscuro» fijo) porque no todos los navegadores de
  // prueba respetan la preferencia de color simulada.
  const inicial = await page.getAttribute('html', 'data-theme');
  const otro = inicial === 'claro' ? 'oscuro' : 'claro';
  await page.click('#boton-tema');
  ok(`tema: el botón cambia a ${otro}`, (await page.getAttribute('html', 'data-theme')) === otro);
  await recargar(page);
  ok('tema: se recuerda al recargar', (await page.getAttribute('html', 'data-theme')) === otro);
  await page.keyboard.press('Tab');
  const saltar = await page.evaluate(() => document.activeElement?.className);
  ok('teclado: el primer Tab va a «Saltar al contenido»', saltar === 'saltar', String(saltar));
  const r404 = await ir(page, BASE + '/no-existe');
  ok('404: responde 404 con página propia', r404.status() === 404 && (await page.textContent('h1')).includes('no existe'));
  await ctx.close();
}

// Recorrido de cuentas como un alumno: crear cuenta, inicio, salir, fallar al entrar y bloqueo.
// Las respuestas 401/422/429 de los formularios son esperadas; el navegador las anota en consola
// como «Failed to load resource», así que esas no cuentan como error.
// autofocus lo aplica el navegador un instante después de cargar: se espera hasta 2 s.
const foco = (page, id) => page.waitForFunction((i) => document.activeElement?.id === i, id, { timeout: 2000 }).then(() => true, () => false);
// Avisos que son parte del funcionamiento normal:
// - el mismo aviso con el texto de WebKit;
// - el estilo de las capturas de WebKit (ver arriba).
// - respuestas 401/422/429 de los formularios de cuenta (se prueban a propósito);
// - Firefox anota en la consola que la política de seguridad bloqueó un script «data:» vacío: es
//   Pyodide comprobando qué tipo de trabajador es (lo intenta y captura el bloqueo). Es correcto
//   que se bloquee; no afecta al alumno.
// - Firefox anota NS_BINDING_ABORTED cuando la prueba deja la página con el trabajador a medio descargar:
//   la descarga la corta el propio cambio de página.
const esperado = (t) => /Failed to load resource: the server responded with a status of (401|422|429)/.test(t)
  || /Content-Security-Policy: .*blocked a script \(script-src-elem\) at data:text\/javascript,/.test(t)
  || /^Refused to load data:text\/javascript, because it does not appear in the script-src directive/.test(t)
  || (NAVEGADOR === 'firefox' && /NS_BINDING_ABORTED: ".*\/trabajador\.js"/.test(t))
  || estiloDeCaptura(t);
for (const vista of vistas) {
  const ctx = await browser.newContext({ ...opciones(vista), colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  const id = `cuentas-${vista.nombre}`;
  const correo = `ana-${vista.nombre}-${Date.now()}@correo.com`;

  await ir(page, BASE + '/crear-cuenta');
  ok(`${id}: Crear cuenta sin errores al abrir`, (await page.locator('[aria-invalid="true"], [role="alert"]').count()) === 0);
  ok(`${id}: un solo botón principal en Crear cuenta`, (await page.locator('.boton-principal:visible').count()) === 1);
  await page.fill('#nombre', 'Ana');
  await page.fill('#correo', 'ana@correo');
  await page.fill('#clave', 'corta');
  const cumple = () => page.locator('#reglas-clave .cumplida').count();
  const corta = await cumple();
  await page.fill('#clave', 'una frase larga');
  ok(`${id}: la regla de la contraseña se marca al cumplirse`, corta === 0 && (await cumple()) === 1);
  await page.fill('#clave', 'corta');
  await page.click('button[type=submit]');
  // El formulario se envía al servidor y vuelve con los avisos: se espera a la página nueva.
  const avisaCorreo = await page.waitForSelector('#correo[aria-invalid="true"]', { timeout: 5000 }).then(() => true, () => false);
  ok(`${id}: avisa del correo mal escrito`, avisaCorreo);
  ok(`${id}: el foco va al primer campo con error`, await foco(page, 'correo'));
  ok(`${id}: conserva el nombre escrito`, (await page.inputValue('#nombre')) === 'Ana');
  await page.screenshot({ path: `${OUT}${id}-errores.png`, fullPage: true });

  await page.fill('#correo', correo);
  await page.fill('#clave', 'una frase larga');
  await page.click('.mostrar-clave');
  ok(`${id}: «Mostrar» enseña la contraseña`, (await page.getAttribute('#clave', 'type')) === 'text');
  await page.click('button[type=submit]');
  await esperarURL(page, '**/inicio**');
  const enlaceInicio = (await page.locator('.cabecera-nombre > span:not(.cabecera-avatar):visible').innerText()).trim();
  ok(`${id}: la cabecera enlaza a «Mi cuenta»`, enlaceInicio === (vista.isMobile ? 'Mi cuenta' : 'Ana'), enlaceInicio);
  if (await page.locator('.radar').count()) {
    // Etapa 20: con teclado o tocando la gráfica se elige una ruta, y se ve solo su ficha.
    const ficha = async () => (await page.locator('.radar-ficha:visible h3').allTextContents()).join();
    ok(`${id}: el radar abre en la ruta donde sigues`, (await ficha()) === 'Programación', await ficha());
    // La posición la da la página: en WebKit, boundingBox() de Playwright sitúa mal los textos de un SVG.
    const punto = await page.locator('.radar-punto-5 .radar-nombre').evaluate((e) => {
      e.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(punto.x, punto.y);
    ok(`${id}: tocar el radar elige esa ruta`, (await ficha()) === 'Git', await ficha());
    await page.locator('#eje-5').press('ArrowUp');
    ok(`${id}: la lista del radar se maneja con el teclado`, (await ficha()) === 'Bases de datos', await ficha());
    const fuera = await page.locator('.radar').evaluate((r) => [...r.querySelectorAll('.radar-lado *')].filter((e) => e.offsetParent && !e.closest('.solo-lectores') && e.getBoundingClientRect().right > r.getBoundingClientRect().right).length);
    ok(`${id}: nada se sale de la tarjeta del radar`, fuera === 0, String(fuera));
    await page.locator('.radar').screenshot({ path: `${OUT}${id}-radar.png` });
  }
  if (vista.isMobile) {
    // Etapa 21: la cabecera de la ruta no se parte en columnas, la parte elegida queda a la vista y nada se sale de su tarjeta.
    const otra = await page.context().newPage();
    for (const ancho of [390, 360]) {
      await otra.setViewportSize({ width: ancho, height: 844 });
      await ir(otra, BASE + '/rutas/programacion');
      if (await otra.locator('.ruta-opciones, .lenguaje-form').count()) { await otra.check('.lenguaje-opcion input[value=py]', { force: true }); await otra.click('.lenguaje-confirmar button'); await ir(otra, BASE + '/rutas/programacion'); }
      if (!(await otra.locator('.parte-tarjeta').count())) break;
      const alto = await otra.locator('.ruta-cabeza .ruta-orden').evaluate((e) => e.getBoundingClientRect().height);
      ok(`${id}: a ${ancho}px, los datos de la ruta caben en dos líneas`, alto <= 45, `${alto}px`);
      await otra.locator('.parte-tarjeta input').last().check({ force: true });
      const vista6 = await otra.locator('.parte-tarjeta').last().evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; });
      ok(`${id}: a ${ancho}px, la parte elegida queda a la vista`, vista6 && (await otra.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
      await ir(otra, BASE + '/cuenta');
      const sale = await otra.locator('.cuenta-lenguaje').evaluateAll((l) => l.filter((e) => [...e.querySelectorAll('strong, small')].some((t) => t.getBoundingClientRect().right > e.getBoundingClientRect().right || t.scrollWidth > t.clientWidth + 1 && t.clientWidth)).map((e) => e.textContent.trim()));
      ok(`${id}: a ${ancho}px, los lenguajes de Mi cuenta caben en su tarjeta`, sale.length === 0, sale.join());
    }
    await otra.close();
  }
  ok(`${id}: tras crear la cuenta llega a su inicio`, (await page.textContent('.inicio-saludo')).includes('Hola, Ana. Tu cuenta está lista.'));
  ok(`${id}: inicio con 5 niveles y 12 rutas`, (await page.locator('.nivel').count()) === 5 && (await page.locator('#rutas [data-ruta]').count()) === 12);
  ok(`${id}: la cabecera no repite «Cerrar sesión» (está en Mi cuenta)`, (await page.locator('.cabecera form').count()) === 0);
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: inicio sin scroll horizontal`, desborde <= 0, `${desborde}px`);
  await page.screenshot({ path: `${OUT}${id}-inicio.png`, fullPage: true });
  // Rutas en tarjetas: se filtran, se buscan sin tildes y avisan si no hay ninguna.
  await page.fill('#buscar-ruta', 'programacion');
  ok(`${id}: busca una ruta sin escribir la tilde`, (await page.locator('.ruta-tarjeta:visible').count()) === 1 && (await page.textContent('#rutas-cuenta')) === '1 ruta');
  await page.fill('#buscar-ruta', 'cocina');
  ok(`${id}: avisa si ninguna ruta coincide`, await page.isVisible('#rutas-vacio'));
  await page.fill('#buscar-ruta', '');
  await page.click('[data-filtro="En curso"]');
  ok(`${id}: sin retos hechos no hay rutas en curso`, (await page.locator('.ruta-tarjeta:visible').count()) === 0);
  await page.click('[data-filtro=""]');
  await page.click('.ritmos button[value="8"]');
  await esperarURL(page, '**/inicio#meta');
  ok(`${id}: cambia su meta semanal`, (await page.textContent('.ritmos [aria-pressed="true"]')).startsWith('Intenso') && (await page.textContent('#meta')).includes('0 de 8 retos'));

  // En Mi cuenta se cambia el nombre, y la cabecera lo muestra.
  await ir(page, BASE + '/cuenta');
  await page.click('.cuenta-nombre summary');
  await page.fill('#nombre', 'Ana Prueba');
  await page.click('form[action="/cuenta/nombre"] button');
  await esperarURL(page, '**/cuenta?nombre=guardado');
  ok(`${id}: cambia su nombre`, (await page.textContent('.nombre-completo')) === 'Ana Prueba');
  await ir(page, BASE + '/inicio');

  // «Mi cuenta»: se llega pulsando el nombre; cambia la contraseña y desde ahí se sale.
  await page.click('.cabecera-nombre');
  await esperarURL(page, '**/cuenta');
  ok(`${id}: Mi cuenta muestra sus datos`, (await page.textContent('.cuenta-datos')).includes(correo));
  const desbordeCuenta = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: Mi cuenta sin scroll horizontal`, desbordeCuenta <= 0, `${desbordeCuenta}px`);
  await page.screenshot({ path: `${OUT}${id}-mi-cuenta.png`, fullPage: true });
  await page.fill('#clave-actual', 'no es esta');
  await page.fill('#clave', 'otra frase muy larga');
  await page.click('form[action="/cuenta/clave"] button[type=submit]');
  ok(`${id}: contraseña actual equivocada da aviso claro`, (await page.textContent('#clave-actual-ayuda')).includes('No coincide'));
  await page.fill('#clave-actual', 'una frase larga');
  await page.fill('#clave', 'otra frase muy larga');
  await page.click('form[action="/cuenta/clave"] button[type=submit]');
  await esperarURL(page, '**/cuenta?clave=guardada');
  ok(`${id}: guarda la contraseña nueva`, (await page.textContent('.aviso-listo')).includes('Guardamos tu contraseña nueva'));
  await page.click('.cuenta-salir form[action="/salir"] button');
  await esperarURL(page, BASE + '/');
  await ir(page, BASE + '/inicio');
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

// Recuperar la contraseña (interruptor recuperar-clave). Fuera de producción los correos van a un
// buzón de prueba que se lee en /pruebas/ultimo-correo: no se envía nada a nadie.
for (const vista of vistas) {
  const ctx = await browser.newContext({ ...opciones(vista), colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  const id = `recuperar-${vista.nombre}`;
  const correo = `rec-${vista.nombre}-${Date.now()}@correo.com`;
  await ir(page, BASE + '/crear-cuenta');
  await page.fill('#nombre', 'Ana');
  await page.fill('#correo', correo);
  await page.fill('#clave', 'una frase larga');
  await page.click('button[type=submit]');
  await esperarURL(page, '**/inicio**');
  await ir(page, BASE + '/cuenta');
  await page.click('.cuenta-salir form[action="/salir"] button');
  await esperarURL(page, BASE + '/');
  await ir(page, BASE + '/entrar');
  if ((await page.locator('a[href="/recuperar"]').count()) === 0 && process.env.RECUPERAR !== '1') {
    console.log(`- ${id}: recuperar la contraseña está apagado en este servidor; se salta (RECUPERAR=1 para exigirlo)`);
    await ctx.close();
    continue;
  }
  await page.click('a[href="/recuperar"]');
  await esperarURL(page, '**/recuperar');
  await page.screenshot({ path: `${OUT}${id}-pedir.png` });
  ok(`${id}: «¿Olvidaste tu contraseña?» lleva a Recuperar`, true);
  await page.fill('#correo', correo);
  await page.click('button[type=submit]');
  await page.waitForSelector('.aviso-listo');
  ok(`${id}: dice que revise su correo y el correo no deseado`, (await page.textContent('.cuenta-tarjeta')).includes('correo no deseado'));
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
  await page.screenshot({ path: `${OUT}${id}-enviado.png` });

  let texto = '';
  for (let i = 0; i < 50 && !texto.includes('/nueva-clave?codigo='); i++) {
    const r = await page.request.get(`${BASE}/pruebas/ultimo-correo?para=${encodeURIComponent(correo)}`);
    texto = r.ok() ? await r.text() : '';
    if (!texto) await page.waitForTimeout(100);
  }
  const enlace = (texto.match(/\/nueva-clave\?codigo=[A-Za-z0-9_-]+/) || [''])[0];
  ok(`${id}: llega el correo con el enlace`, enlace !== '' && texto.includes('Hola, Ana:'));
  await ir(page, BASE + enlace);
  ok(`${id}: el enlace abre «Crea tu contraseña nueva»`, (await page.textContent('h1')) === 'Crea tu contraseña nueva');
  ok(`${id}: el foco va a la contraseña`, await foco(page, 'clave'));
  const cumplidas = () => page.locator('#reglas-clave .cumplida').count();
  ok(`${id}: las reglas empiezan sin marcar`, (await cumplidas()) === 0);
  await page.screenshot({ path: `${OUT}${id}-nueva.png` });
  await page.fill('#clave', 'mi frase nueva y larga');
  await page.fill('#clave-repetida', 'mi frase nueva');
  ok(`${id}: marca el largo pero no que coinciden`, (await cumplidas()) === 1 && (await page.locator('[data-regla=largo].cumplida').count()) === 1);
  await page.click('button[type=submit]');
  await page.waitForSelector('#clave-repetida-ayuda');
  // El aviso viene en la página que responde el servidor; lo que lo quita, clave.js, llega después. Un robot
  // alcanza a escribir en medio y a mirar antes de tiempo (Firefox, PR 266).
  await page.waitForFunction(() => document.readyState === 'complete');
  ok(`${id}: si no coinciden, avisa y pone el foco en la repetida`, await foco(page, 'clave-repetida'));
  await page.fill('#clave', 'mi frase nueva y larga');
  await page.fill('#clave-repetida', 'mi frase nueva y larga');
  ok(`${id}: el aviso se quita al coincidir`, (await page.locator('#clave-repetida-ayuda').count()) === 0);
  ok(`${id}: marca las dos reglas al repetirla igual`, (await cumplidas()) === 2);
  await page.locator('.mostrar-clave[aria-controls="clave-repetida"]').click();
  ok(`${id}: «Mostrar» enseña solo la contraseña repetida`, (await page.getAttribute('#clave-repetida', 'type')) === 'text' && (await page.getAttribute('#clave', 'type')) === 'password');
  const desbordeNueva = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: contraseña nueva sin scroll horizontal`, desbordeNueva <= 0, `${desbordeNueva}px`);
  await page.screenshot({ path: `${OUT}${id}-nueva-lista.png` });
  await page.click('button[type=submit]');
  await esperarURL(page, '**/inicio**');
  ok(`${id}: guarda y entra a su inicio`, (await page.textContent('.inicio-saludo')).includes('Guardamos tu contraseña nueva.'));
  // A partir de aquí el servidor responde 410 a propósito (enlace usado) y el navegador lo anota en consola.
  ok(`${id}: consola sin errores`, errores.length === 0, errores.join(' | '));
  await ir(page, BASE + enlace);
  ok(`${id}: el enlace usado ya no sirve`, (await page.textContent('h1')) === 'Este enlace ya no sirve');
  await page.screenshot({ path: `${OUT}${id}-usado.png` });
  await ctx.close();
}

// Prueba sin cuenta (interruptor prueba-sin-cuenta): portada → lenguaje → reto → crear cuenta, sin perder el reto.
for (const vista of vistas) {
  const ctx = await browser.newContext({ ...opciones(vista), colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  const id = `prueba-${vista.nombre}`;
  const sinDesborde = async (donde) => {
    const px = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
  };
  await ir(page, BASE + '/');
  const probar = page.locator('.portada-acciones a[href="/aula/programacion"]');
  if ((await probar.count()) === 0 && process.env.PRUEBA !== '1') {
    console.log(`- ${id}: la prueba sin cuenta está apagada en este servidor; se salta (PRUEBA=1 para exigirla)`);
    await ctx.close();
    continue;
  }
  await probar.click();
  await esperarURL(page, '**/rutas/programacion?probar=1');
  ok(`${id}: primero pide el lenguaje`, (await page.textContent('h1')) === '¿Con qué lenguaje quieres aprender?');
  await page.check('.lenguaje-opcion input[value=js]');
  ok(`${id}: el botón dice el lenguaje elegido`, (await page.innerText('.lenguaje-confirmar .boton')).replace(/\s+/g, ' ').includes('Empezar con JavaScript'));
  await page.click('.lenguaje-confirmar .boton');
  await esperarURL(page, '**/LOG-1.1.1');
  ok(`${id}: avisa de que está probando sin cuenta`, (await page.textContent('.aviso-prueba')).includes('Estás probando sin cuenta'));
  await sinDesborde('el aula');
  const abrirEditor = async () => {
    if (vista.viewport.width < 900) await page.click('#escribir');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 60000 });
  };
  // Si falla la salida, se ve junto a lo esperado.
  await ir(page, BASE + '/aula/programacion/LOG-1.1.3');
  await abrirEditor();
  await page.frameLocator('#entorno').locator('textarea').fill('const nombre = "Ana";\nconst ruta = "Programación";\nconst dias = 3;\nconst mensaje = "Hola";\nconsole.log(mensaje);');
  await page.click('#comprobar');
  await page.waitForSelector('.comparar', { timeout: 60000 });
  ok(`${id}: si falla, compara lo que mostró con lo esperado`, (await page.locator('.comparar pre').allTextContents()).join('|') === 'Hola|Hola Ana, llevas 3 días en Programación');
  await sinDesborde('la comparación');
  await ir(page, BASE + '/aula/programacion/LOG-1.1.1');
  await abrirEditor();
  await page.frameLocator('#entorno').locator('textarea').fill('console.log("Hola, soy Ana");');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-exito', { timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('.aula-xp')?.textContent.includes('+10 XP'));
  ok(`${id}: supera el reto y queda guardado en el navegador`, (await ctx.cookies()).some((c) => c.name.endsWith('prueba') && c.value === 'js.1' && c.httpOnly));
  await page.screenshot({ path: `${OUT}${id}-reto.png` });
  ok(`${id}: al superar el reto, el marcador avanza`, (await page.locator('.reto-actual.reto-hecho.reto-avanza').count()) === 1);
  if (vista.viewport.width > 1100) {
    // El marco de PC: paneles, buscar en el código, guía rápida, ancho y plegado con el teclado.
    ok(`${id}: tras comprobar se abre «Resultado»`, (await page.textContent('.salida-pestanas [aria-pressed="true"]')) === 'Resultado' && !(await page.isVisible('#consola')));
    await page.click('[data-panel="terminal"]');
    ok(`${id}: «Terminal» muestra la salida`, (await page.textContent('#consola')).includes('Hola, soy Ana') && !(await page.isVisible('#resultado')));
    ok(`${id}: «Ejecutar» se ve sin bajar la pantalla`, await page.locator('#ejecutar').evaluate((b) => b.getBoundingClientRect().bottom < window.innerHeight));
    await page.click('[data-lateral="buscar"]');
    await page.fill('#buscar-codigo', 'hola');
    ok(`${id}: busca en el código`, (await page.textContent('#buscar-lista')).startsWith('1: console.log'));
    await page.click('#buscar-lista button');
    await page.waitForFunction(() => document.getElementById('cursor').textContent === 'Ln 1, Col 1');
    await page.click('#abrir-guia');
    ok(`${id}: la guía rápida es de su lenguaje`, (await page.textContent('#guia-rapida')).includes('Guía rápida de JavaScript') && await page.isVisible('#guia-rapida'));
    await page.click('#guia-rapida button');
    await page.focus('#divisor');
    await page.keyboard.press('ArrowRight');
    ok(`${id}: el ancho de la explicación cambia con las flechas`, (await page.getAttribute('#divisor', 'aria-valuenow')) === '360');
    await page.click('#ver-explicacion');
    ok(`${id}: la explicación se pliega y la tarea sigue a la vista`, !(await page.isVisible('.guia')) && await page.isVisible('.ide-tarea'));
    await page.click('#ver-explicacion');
    await sinDesborde('el aula en PC');
  }
  await page.click('.aviso-prueba a');
  await esperarURL(page, '**/crear-cuenta');
  ok(`${id}: crear cuenta muestra lo que hizo`, (await page.textContent('.avance-prueba')).includes('1 de 12'));
  await sinDesborde('crear cuenta');
  await page.screenshot({ path: `${OUT}${id}-guardar.png`, fullPage: true });
  await page.fill('#nombre', 'Ana');
  await page.fill('#correo', `prueba-${vista.nombre}-${Date.now()}@correo.com`);
  await page.fill('#clave', 'una frase larga');
  await page.click('button[type=submit]');
  await esperarURL(page, '**/inicio**');
  ok(`${id}: el reto pasa a su cuenta`, (await page.textContent('h1')) === 'Sigue donde lo dejaste' && (await page.textContent('.paso-cuenta')).includes('Reto 2 de 12') && (await page.textContent('.marcador-xp dd')) === '10');
  ok(`${id}: la cookie de la prueba se borra`, !(await ctx.cookies()).some((c) => c.name.endsWith('prueba')));
  // Igual que en el aula con cuenta: Firefox anota como error la descarga que cancela al cambiar de página.
  ok(`${id}: consola sin errores`, errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
  await ctx.close();
}

// Aula (interruptores aula y entorno-programacion). La CI arranca el servidor con AULA=1 y los enciende.
// En Chrome, las dos vistas van a la vez, cada una con su cuenta: las dos mitades de la CI pasan por aquí y el tiempo
// es justo. En Firefox y WebKit, una detrás de otra: en Firefox, una ventana le quita el foco al editor de la otra.
const pasarPorElAula = async (vista) => {
  const ctx = await browser.newContext({ ...opciones(vista), colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  const id = `aula-${vista.nombre}`;
  await ir(page, BASE + '/crear-cuenta');
  await page.fill('#nombre', 'Ana');
  await page.fill('#correo', `aula-${vista.nombre}-${Date.now()}@correo.com`);
  await page.fill('#clave', 'una frase larga');
  await page.click('button[type=submit]');
  await esperarURL(page, '**/inicio**');
  const res = await ir(page, BASE + '/aula/programacion');
  if (res.status() === 404 && process.env.AULA !== '1') {
    console.log(`- ${id}: el aula está apagada en este servidor; se salta (AULA=1 para exigirla)`);
    await ctx.close();
    return;
  }
  // Sin lenguaje escogido, el aula manda a escogerlo en la página del curso (como en la app anterior).
  ok(`${id}: primero pide escoger el lenguaje`, page.url().includes('/rutas/programacion') &&
    (await page.textContent('#titulo-lenguaje')).includes('¿Con qué lenguaje'), page.url());
  ok(`${id}: sin lenguaje, los niveles aún no se abren`, (await page.locator('.tarjeta-nivel-enlace').count()) === 0);
  const desbordeElegir = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: la elección sin scroll horizontal`, desbordeElegir <= 0, `${desbordeElegir}px`);
  await page.screenshot({ path: `${OUT}${id}-elegir.png`, fullPage: true });
  await page.check('.lenguaje-opcion input[value=py]');
  await page.click('.lenguaje-confirmar .boton');
  await esperarURL(page, '**/aula/programacion/LOG-1.1.1');
  ok(`${id}: al escoger Python empieza en el primer reto`, true);
  ok(`${id}: el aula muestra solo Python`, (await page.textContent('.ide-pestana')) === 'main.py' &&
    (await page.locator('.selector-lenguaje').count()) === 0 && !(await page.textContent('#aula-leccion')).includes('console.log'));
  if (!vista.isMobile) {
    // La explicación se puede ocultar y se recuerda en el siguiente reto.
    ok(`${id}: la explicación empieza abierta`, await page.isVisible('.guia') && (await page.getAttribute('#ver-explicacion', 'aria-expanded')) === 'true');
    await page.click('#ver-explicacion');
    ok(`${id}: «Ocultar la explicación» la oculta y la tarea sigue a la vista`, !(await page.isVisible('.guia')) && await page.isVisible('.ide-tarea'));
    await page.reload();
    ok(`${id}: se recuerda oculta`, !(await page.isVisible('.guia')));
    await page.click('#ver-explicacion');
    ok(`${id}: «Ver la explicación» la vuelve a mostrar`, await page.isVisible('.guia'));
  }
  ok(`${id}: 12 puntos, uno por reto, y uno marca dónde está`, (await page.locator('.reto-nodo').count()) === 12 && (await page.locator('.reto-actual').count()) === 1);
  if (!vista.isMobile) {
    ok(`${id}: con cuenta, el mismo marco que en la prueba`, await page.isVisible('.ide-actividad') && await page.isVisible('#lateral-explorador') &&
      await page.isVisible('.salida-pestanas') && await page.isVisible('#cursor') && await page.isVisible('#abrir-guia'));
    const pie = await page.locator('#comprobar').boundingBox();
    ok(`${id}: «Comprobar» se ve sin bajar la pantalla`, pie && pie.y + pie.height <= vista.viewport.height, pie && `${Math.round(pie.y + pie.height)}px`);
  }
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
  await page.screenshot({ path: `${OUT}${id}-reto.png` });
  if (vista.isMobile) {
    ok(`${id}: en móvil se ve primero el reto`, await page.isVisible('#titulo-reto') && !(await page.isVisible('#entorno')));
    await page.click('#escribir');
    ok(`${id}: «Escribir el código» abre el editor`, await page.isVisible('#entorno'));
    // En «Código» la tarea se pliega en una barra: el título se queda en «Reto» y el editor tiene sitio.
    ok(`${id}: en «Código» la tarea va plegada`, await page.isVisible('.tarea-plegable summary') &&
      !(await page.isVisible('#titulo-reto')) && !(await page.isVisible('.tarea-cuerpo')));
    const terminal = await page.locator('#consola').boundingBox();
    ok(`${id}: la terminal se ve sin bajar la pantalla`, terminal && terminal.y < vista.viewport.height - 80, terminal && `${Math.round(terminal.y)}px`);
    await page.click('.tarea-plegable summary');
    ok(`${id}: al tocar «Tu tarea» se abre completa`, await page.isVisible('.tarea-cuerpo .ide-tarea-texto') && await page.isVisible('.tarea-reiniciar'));
    await page.screenshot({ path: `${OUT}${id}-tarea-abierta.png` });
    await page.click('.tarea-plegable summary');
  }
  const editor = page.frameLocator('#entorno').locator('textarea');
  await page.frameLocator('#entorno').locator('textarea[aria-label="Tu código en Python"]').waitFor();
  await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
  // El reto se escribe desde cero: editor vacío, sin ofrecer plantilla, y el ejemplo aún a la vista.
  ok(`${id}: el editor empieza vacío y sin aviso`, (await editor.inputValue()) === '' && (await page.locator('#aviso-vacio').count()) === 0 &&
    (await editor.getAttribute('placeholder')).includes('Escribe aquí tu programa'));
  // «Ejecutar» con código que funciona: aparece el recordatorio de que los XP se ganan con «Comprobar».
  await escribir(editor, 'print("Hola")\n');
  await page.click('#ejecutar');
  const aviso = await page.waitForSelector('#aviso-comprobar:not([hidden])', { timeout: 90000 }).then(() => true, () => false);
  ok(`${id}: tras «Ejecutar» recuerda pulsar «Comprobar»`, aviso && (await page.textContent('#xp')) === '0');
  await teclasEditor(id, 'Python', page, editor, '    ', 'print("con F5")', () => page.locator('#consola', { hasText: 'con F5' }).waitFor({ timeout: 90000 }));
  await escribir(editor, 'if True:');
  await editor.press('End');
  await editor.press('Enter');
  ok(`${id}: tras «:» la línea nueva lleva sangría`, (await editor.inputValue()) === 'if True:\n    ', JSON.stringify(await editor.inputValue()));
  await escribir(editor, '# Escribe aquí tu saludo:\nprint(Hola)\n');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-error', { timeout: 90000 });
  const error = await page.textContent('#resultado');
  ok(`${id}: el error dice la línea y lo explica`, error.includes('línea 2') && error.includes('entre comillas'), error);
  await page.screenshot({ path: `${OUT}${id}-error.png` });
  ok(`${id}: la línea del error queda marcada`, (await page.frameLocator('#entorno').locator('.marca-error').textContent()) === '✕ Línea 2');
  await page.click('.error-acciones button >> nth=0');
  await page.waitForTimeout(200);
  ok(`${id}: «Ir a la línea» lleva a ella`, (await editor.evaluate((t) => t.value.slice(t.selectionStart, t.selectionEnd))) === 'print(Hola)');
  if (!vista.isMobile) {
    await escribir(editor, 'if True:\n  print("a")');
    await page.click('#ordenar-codigo');
    await page.locator('#aviso-accion', { hasText: '1 línea' }).waitFor();
    ok(`${id}: «Ordenar sangría» deja 4 espacios`, (await editor.inputValue()) === 'if True:\n    print("a")');
  }
  // Un reto desde cero completo: ejemplo tapado, aviso al escribir, vaciar y recuperar, paso a paso y revisión.
  await ir(page, BASE + '/aula/programacion/LOG-1.2.1');
  await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
  if (vista.isMobile) await page.click('#escribir');
  const marcoPy = await tallerDibujado(page);
  await escribir(editor, 'precio = 25\ncantidad = 4\ntotal = precio * cantidad\nprint("Total:", totl)');
  await editor.press('End');
  await marcoPy.locator('#aviso-codigo', { hasText: '«totl» no existe. ¿Querías escribir «total»?' }).waitFor({ timeout: 90000 });
  ok(`${id}: señala el nombre mal escrito`, (await marcoPy.locator('#marcas span').textContent()) === 'totl');
  await page.screenshot({ path: `${OUT}${id}-aviso-codigo.png` });
  if (vista.isMobile) await page.click('#pestana-reto');
  ok(`${id}: al escribir, el ejemplo se tapa`, (await page.locator('#ejemplo.ejemplo-tapado').count()) === 1);
  await page.screenshot({ path: `${OUT}${id}-ejemplo-tapado.png` });
  await page.click('#ver-ejemplo');
  ok(`${id}: un clic vuelve a mostrar el ejemplo`, (await page.locator('#ejemplo.ejemplo-tapado').count()) === 0);
  if (vista.isMobile) await page.click('#pestana-codigo');
  await escribir(editor, 'precio = 25\ncantidad = 4\ntotal = precio * cantidad\nprint("Total:", total)');
  await page.waitForFunction(() => (localStorage.getItem('nexus-codigo:LOG-1.2.1:py') || '').endsWith(', total)'));
  ok(`${id}: el ejemplo sigue visible si el alumno lo pidió`, (await page.locator('#ejemplo.ejemplo-tapado').count()) === 0);
  if (vista.isMobile) await page.click('.tarea-plegable summary');
  await page.click(vista.isMobile ? '.tarea-reiniciar' : '#reiniciar');
  await page.waitForSelector('#aviso-vaciado:not([hidden])');
  await marcoPy.locator('#colores', { hasText: 'cantidad' }).waitFor({ state: 'detached' }); // el marco se vacía un instante después
  const trasVaciar = await editor.inputValue();
  await page.click('#recuperar-codigo');
  await page.waitForSelector('#aviso-vaciado', { state: 'hidden' });
  await marcoPy.locator('#colores', { hasText: 'cantidad' }).waitFor();
  ok(`${id}: vaciar el editor se puede deshacer`, trasVaciar === '' && (await editor.inputValue()).endsWith(', total)'));
  if (vista.isMobile) await page.click('.tarea-plegable summary');
  ok(`${id}: consola sin errores en el aula (Python)`, errores.length === 0, errores.join(' | '));
  errores.length = 0;

  // Sin retos completados todavía puede cambiar de lenguaje, desde Mi cuenta.
  await ir(page, BASE + '/cuenta');
  await page.click('#lenguaje button[value=js]');
  await esperarURL(page, '**/aula/programacion/LOG-1.1.1');
  ok(`${id}: cambia a JavaScript mientras no ha completado retos`, (await page.textContent('.ide-pestana')) === 'main.js');
  if (vista.isMobile) await page.click('#escribir');
  await page.frameLocator('#entorno').locator('textarea[aria-label="Tu código en JavaScript"]').waitFor();
  await page.waitForFunction(() => !document.getElementById('ejecutar').disabled, null, { timeout: 15000 });
  await escribir(editor, 'while (true) {}\n');
  await page.click('#ejecutar');
  await page.waitForSelector('.aula-resultado-error', { timeout: 15000 });
  ok(`${id}: un bucle infinito se corta sin colgar la página`, (await page.textContent('#resultado')).includes('tardó demasiado'));
  await escribir(editor, 'console.log("Hola, soy Ana");\n');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-exito', { timeout: 15000 });
  await page.waitForFunction(() => document.getElementById('xp').textContent === '10', null, { timeout: 5000 }).catch(() => {});
  ok(`${id}: reto superado suma 10 XP`, (await page.textContent('#xp')) === '10' && (await page.textContent('#resultado')).includes('+10 XP'));
  ok(`${id}: aparece «Siguiente reto»`, await page.isVisible('#siguiente'));
  await page.screenshot({ path: `${OUT}${id}-acierto.png` });
  await page.click('#siguiente');
  await esperarURL(page, '**/LOG-1.1.2');
  ok(`${id}: «Siguiente reto» lleva a LOG-1.1.2`, true);
  // Este reto trae plantilla: restaurarla borra lo escrito, así que antes pregunta.
  await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
  if (vista.isMobile) await page.click('#escribir');
  const plantilla = await editor.inputValue();
  await escribir(editor, '// mi trabajo');
  await page.waitForFunction(() => localStorage.getItem('nexus-codigo:LOG-1.1.2:js') === '// mi trabajo');
  if (vista.isMobile) await page.click('.tarea-plegable summary');
  const restaurar = vista.isMobile ? '.tarea-reiniciar' : '#reiniciar';
  await page.click(restaurar);
  await page.waitForSelector('#confirmar-reinicio[open]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#confirmar-reinicio', { state: 'hidden' });
  ok(`${id}: cancelar no toca lo escrito`, (await editor.inputValue()) === '// mi trabajo');
  await page.click(restaurar);
  await page.click('.confirmar-si');
  await page.waitForFunction(() => localStorage.getItem('nexus-codigo:LOG-1.1.2:js') === null);
  await page.waitForTimeout(300);
  ok(`${id}: «Sí, restaurar» devuelve la plantilla`, plantilla !== '' && (await editor.inputValue()) === plantilla);
  // Al salir del aula de Python, Firefox anota que canceló la descarga del editor (NS_BINDING_ABORTED).
  ok(`${id}: consola sin errores en el aula`, errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
  // Al salir del aula, Firefox anota que canceló la descarga del editor que estaba a medias
  // (NS_BINDING_ABORTED). Es lo normal al cambiar de página; desde aquí solo se ignora eso.
  errores.length = 0;
  const cancelada = (t) => t.includes('NS_BINDING_ABORTED');

  // Página de la ruta: se llega pulsando cualquier parte de la fila de Programación en el inicio.
  await ir(page, BASE + '/inicio');
  // Se pulsa cerca del borde derecho (lejos del nombre): toda la fila es el enlace.
  const fila = page.locator('#rutas .ruta[data-ruta="programacion"]');
  const caja = await fila.boundingBox();
  await fila.click({ position: { x: caja.width - 12, y: caja.height / 2 } });
  await esperarURL(page, '**/rutas/programacion');
  ok(`${id}: la fila de la ruta lleva a su página`, true);
  ok(`${id}: la ruta muestra sus 19 niveles`, (await page.locator('.tarjeta-nivel').count()) === 19);
  ok(`${id}: el nivel 1 muestra su avance`, (await page.textContent('.tarjeta-nivel >> nth=0')).includes('1 de 12'));
  ok(`${id}: con un reto hecho, el lenguaje queda fijo`, (await page.textContent('.ruta-lenguaje-actual')).includes('JavaScript') &&
    !(await page.textContent('main')).includes('Python'));
  ok(`${id}: seis partes en tarjetas y solo se ven los niveles de la actual`, (await page.locator('.parte-tarjeta').count()) === 6 &&
    (await page.locator('.parte-niveles:visible').count()) === 1 && await page.isVisible('#parte-1'));
  const desbordeRuta = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${id}: ruta sin scroll horizontal`, desbordeRuta <= 0, `${desbordeRuta}px`);
  await page.screenshot({ path: `${OUT}${id}-ruta.png`, fullPage: true });
  await page.click('.marca');
  await esperarURL(page, '**/inicio');
  ok(`${id}: con sesión, el logo lleva al inicio`, true);
  await ir(page, BASE + '/rutas/programacion');
  await page.check('#ver-parte-6');
  const fila18 = page.locator('.tarjeta-nivel >> nth=17');
  const caja18 = await fila18.boundingBox();
  await fila18.click({ position: { x: caja18.width - 12, y: caja18.height / 2 } });
  await esperarURL(page, '**/aula/programacion/**');
  ok(`${id}: el nivel 18 se abre libre`, (await page.textContent('.migas-movil, .migas')).includes('Nivel 18'), page.url());
  if (parte > 1) {
    // Las rutas cerradas ya se miran en la primera parte.
  } else if (process.env.DATOS !== '1') {
    await ir(page, BASE + '/rutas/datos');
    ok(`${id}: una ruta sin curso dice «Próximamente»`, (await page.textContent('#titulo-pronto')) === 'Próximamente');
    await page.screenshot({ path: `${OUT}${id}-ruta-pronto.png`, fullPage: true });
  } else if (process.env.SEGURIDAD !== '1') {
    await ir(page, BASE + '/rutas/seguridad');
    ok(`${id}: una ruta sin curso dice «Próximamente»`, (await page.textContent('#titulo-pronto')) === 'Próximamente');
    await page.screenshot({ path: `${OUT}${id}-ruta-pronto.png`, fullPage: true });
  } else {
    await ir(page, BASE + '/rutas/datos');
    const datosAbierta = (await page.locator('#titulo-pronto').count()) === 0;
    await ir(page, BASE + '/rutas/seguridad');
    const segAbierta = (await page.locator('#titulo-pronto').count()) === 0;
    ok(`${id}: las rutas están disponibles sin «Próximamente»`, datosAbierta && segAbierta);
  }
  ok(`${id}: consola sin errores en las rutas`, errores.filter((t) => !cancelada(t)).length === 0, errores.join(' | '));
  await ctx.close();
};
if (NAVEGADOR === 'chromium') await Promise.all(vistas.map(pasarPorElAula));
else for (const vista of vistas) await pasarPorElAula(vista);

// Escribir un reto desde cero hasta aprobarlo, y abrir el aula con una conexión lenta.
if (process.env.AULA === '1') {
  for (const vista of vistas) {
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const id = `desde-cero-${vista.nombre}`;
    await ir(page, BASE + '/crear-cuenta');
    await page.fill('#nombre', 'Ana');
    await page.fill('#correo', `cero-${vista.nombre}-${Date.now()}@correo.com`);
    await page.fill('#clave', 'una frase larga');
    await page.click('button[type=submit]');
    await esperarURL(page, '**/inicio**');
    await ir(page, BASE + '/rutas/programacion');
    await page.check('.lenguaje-opcion input[value=py]');
    await page.click('.lenguaje-confirmar .boton');
    await esperarURL(page, '**/aula/programacion/LOG-1.1.1');

    // Si los datos del reto tardan, los botones siguen apagados: así no se borra lo que se escriba antes.
    // Se retiene dentro de la página, sin interceptar la red: así no se toca la descarga de Python.
    await page.addInitScript(() => {
      const pedir = window.fetch;
      const espera = new Promise((r) => { window.soltarDatos = r; });
      window.fetch = (url, ...resto) => String(url).endsWith('/datos') ? espera.then(() => pedir(url, ...resto)) : pedir(url, ...resto);
    });
    await ir(page, BASE + '/aula/programacion/LOG-1.2.1');
    await page.frameLocator('#entorno').locator('#codigo').waitFor({ state: 'attached' });
    await page.evaluate(() => document.getElementById('entorno').contentWindow.postMessage({ tipo: 'ping' }, '*'));
    await page.waitForTimeout(500);
    ok(`${id}: sin los datos del reto, «Comprobar» sigue apagado`, await page.isDisabled('#comprobar'));
    await page.evaluate(() => window.soltarDatos());
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });

    if (vista.isMobile) await page.click('#escribir');
    await escribir(page.frameLocator('#entorno').locator('#codigo'), 'precio = 25\ncantidad = 4\ntotal = precio * cantidad\nprint("Total:", total)');
    await page.click('#comprobar');
    await page.waitForSelector('.aula-resultado-exito', { timeout: 90000 }).catch(async (e) => {
      const visto = await page.evaluate(() => ['resultado', 'consola', 'estado-entorno'].map((i) => `${i}: ${document.getElementById(i).textContent.trim()}`).join(' | '));
      throw new Error(`${id}: el reto no se aprobó. ${visto} | errores: ${errores.join(' | ')}`, { cause: e });
    });
    ok(`${id}: muestra las variables línea por línea`, (await page.locator('#pasos-tabla tbody tr').count()) === 4 &&
      (await page.textContent('#pasos-tabla tbody tr >> nth=2')) === '3254100');
    await page.click('.salida-pestanas [data-panel="variables"]');
    await page.click('#paso-siguiente');
    await page.click('#paso-siguiente');
    ok(`${id}: se avanza paso a paso`, (await page.textContent('#paso-posicion')) === 'Paso 3 de 4' &&
      (await page.textContent('#pasos-tabla .paso-actual')).startsWith('3'));
    ok(`${id}: la revisión da un acierto y qué probar`, (await page.locator('.revision-bien').count()) === 1 &&
      (await page.textContent('#revision-lista')).includes('Cambia precio a 3'));
    const cabe = await page.evaluate(() => document.getElementById('siguiente').getBoundingClientRect().right <= window.innerWidth &&
      document.documentElement.scrollWidth <= window.innerWidth);
    ok(`${id}: «Siguiente reto» cabe y no hay scroll horizontal`, cabe);
    await page.screenshot({ path: `${OUT}${id}-aprobado.png`, fullPage: true });
    // Al pasar de un reto a otro, Firefox anota que canceló la descarga de Python que iba a medias: es normal.
    const reales = errores.filter((t) => !t.includes('NS_BINDING_ABORTED'));
    ok(`${id}: consola sin errores`, reales.length === 0, reales.join(' | '));
    await ctx.close();
  }
}

// Curso y Taller Docker (interruptor entorno-docker).
if (process.env.DOCKER) {
  for (const vista of vistas) {
    const tema = vista.isMobile ? 'claro' : 'oscuro';
    const ctx = await browser.newContext({ ...opciones(vista), colorScheme: tema === 'claro' ? 'light' : 'dark' });
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const id = `docker-${vista.nombre}`;

    await ir(page, BASE + '/crear-cuenta');
    await page.fill('#nombre', 'Ana');
    await page.fill('#correo', `docker-${vista.nombre}-${Date.now()}@correo.com`);
    await page.fill('#clave', 'una frase larga');
    await page.click('button[type=submit]');
    await esperarURL(page, '**/inicio**');

    await ir(page, BASE + '/rutas/docker');
    ok(`${id}: /rutas/docker muestra 3 partes y 8 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 3 &&
      (await page.locator('.tarjeta-nivel').count()) === 8 &&
      (await page.locator('#lenguaje').count()) === 0);
    const desbordeRuta = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: /rutas/docker sin scroll horizontal`, desbordeRuta <= 0, `${desbordeRuta}px`);

    await ir(page, BASE + '/aula/docker/DOCK-1.1.1');
    ok(`${id}: el aula de Docker activa panel_propio="si"`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si');
    await page.waitForFunction(() => {
      const btn = document.getElementById('comprobar');
      const est = document.getElementById('estado-entorno');
      return btn && !btn.disabled && (!est || est.hidden);
    }, null, { timeout: 15000 });
    ok(`${id}: botón Ejecutar exterior oculto en Docker`, !(await page.isVisible('#ejecutar')));
    if (vista.isMobile) await page.click('#escribir');

    const marco = await tallerDibujado(page);
    const cmdInput = marco.locator('#cmd-input');
    await cmdInput.waitFor({ state: 'visible' });
    ok(`${id}: sin overlay de editor vacío en Taller Docker inicial`,
      (await page.locator('#aviso-vacio:visible').count()) === 0);

    // Modal nativo "Docker real": bloqueado antes de resolver y cierra con Escape.
    await marco.locator('#btn-docker-real').click();
    await marco.locator('#modal-real[open]').waitFor({ state: 'visible' });
    const txtRealesAntes = (await marco.locator('#modal-comandos').textContent()) || '';
    ok(`${id}: modal Docker real abre bloqueado antes de completar el reto`,
      (await marco.locator('#modal-real').evaluate((d) => d.open === true)) &&
      txtRealesAntes.includes('Completa este reto primero') &&
      !txtRealesAntes.includes('docker run hello-world') &&
      (await marco.locator('#btn-copiar-reales').isDisabled()));
    await page.keyboard.press('Escape');
    await marco.locator('#modal-real').waitFor({ state: 'hidden', timeout: 5000 });
    ok(`${id}: modal Docker real cierra con Escape`,
      await marco.locator('#modal-real').evaluate((d) => d.open === false));

    // XSS en terminal: no crea HTML ni ejecuta script.
    await cmdInput.fill('echo <img src=x onerror=window.__xss=1>');
    await cmdInput.press('Enter');
    await marco.locator('#term-salida', { hasText: 'onerror=window.__xss=1' }).waitFor({ timeout: 5000 });
    ok(`${id}: la terminal escapa HTML sin XSS`,
      (await marco.locator('#term-salida img').count()) === 0 &&
      (await marco.locator(':root').evaluate(() => window.__xss)) === undefined);

    // Comprobar antes de resolver falla con mensaje claro.
    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-error', { timeout: 10000 });
    ok(`${id}: comprobar antes de resolver avisa y no suma XP`,
      (await page.textContent('#xp')) === '0');

    // Resolver DOCK-1.1.1 en el simulador.
    await cmdInput.fill('docker run hello-world');
    await cmdInput.press('Enter');
    await marco.locator('#term-salida', { hasText: 'Hello from Docker!' }).waitFor({ timeout: 5000 });
    const salida = await marco.locator('#term-salida').textContent();
    const tabla = await marco.locator('#tabla-body').textContent();
    ok(`${id}: docker run hello-world produce salida e inspector`,
      salida.includes('Hello from Docker!') && tabla.includes('hello-world'));

    if (vista.isMobile) {
      // Etapa 22: en el teléfono el inspector es una pestaña, y ejecutar un comando devuelve a la terminal.
      await marco.locator('#tab-inspector').click();
      ok(`${id}: el inspector se ve en su pestaña`, await marco.locator('#tabla-body').isVisible() && !(await marco.locator('#term-salida').isVisible()));
      await cmdInput.fill('docker images');
      await marco.locator('#btn-ir-term').click();
      ok(`${id}: al ejecutar vuelve a la terminal`, await marco.locator('#term-salida').isVisible());
      await marco.locator('[data-anterior]').click();
      ok(`${id}: «↑» trae el comando anterior`, (await cmdInput.inputValue()) === 'docker images');
      await cmdInput.fill('');
      await page.click('#accion-propia');
      await marco.locator('#term-salida:empty').waitFor({ state: 'attached', timeout: 5000 });
      ok(`${id}: «Limpiar» vacía la terminal sin borrar lo hecho`, (await marco.locator('#tabla-body').textContent()).includes('hello-world'));
    }

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '10', null, { timeout: 5000 }).catch(() => {});
    const hrefSig = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: DOCK-1.1.1 aprobado suma 10 XP y enlaza a DOCK-1.1.2`,
      (await page.textContent('#xp')) === '10' &&
      (await page.isVisible('#siguiente')) &&
      hrefSig === '/aula/docker/DOCK-1.1.2');

    await marco.locator('#btn-docker-real').click();
    await marco.locator('#modal-real[open]').waitFor({ state: 'visible' });
    await marco.locator('#modal-comandos', { hasText: 'docker run hello-world' }).waitFor({ timeout: 5000 });
    ok(`${id}: comandos reales desbloqueados al completar DOCK-1.1.1`,
      !(await marco.locator('#btn-copiar-reales').isDisabled()));
    await page.keyboard.press('Escape');
    await marco.locator('#modal-real').waitFor({ state: 'hidden', timeout: 5000 });

    ok(`${id}: sin overlay de editor vacío tras completar en Taller Docker`,
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    const desbordePadre = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const desbordeMarco = await marco.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: aula y taller Docker sin scroll horizontal`,
      desbordePadre <= 0 && desbordeMarco <= 0, `padre=${desbordePadre}px taller=${desbordeMarco}px`);
    await page.screenshot({ path: `${OUT}${id}.png` });

    // Dockerfile linter en DOCK-4.1.1.
    await ir(page, BASE + '/aula/docker/DOCK-4.1.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) {
      await page.click('#escribir');
      await marco.locator('#tab-archivos').click();
    }
    const editorArchivo = marco.locator('#editor-archivo');
    await editorArchivo.waitFor({ state: 'visible' });
    ok(`${id}: DOCK-4.1.1 abre Dockerfile por defecto`,
      (await marco.locator('.pestana-archivo[aria-selected="true"]').textContent()).includes('Dockerfile'));
    await teclasEditor(id, 'Dockerfile', page, editorArchivo, '  ', 'FROM alpine\n', async () => {});
    await escribir(editorArchivo, 'FROM python:latest\nRUN pip install flask\nCMD python app.py\n');
    await marco.locator('#caja-lint:not([hidden])').waitFor({ state: 'visible', timeout: 5000 });
    ok(`${id}: lintDockerfile avisa en vivo sobre :latest`,
      (await marco.locator('#caja-lint').textContent()).includes('LatestTag'));

    ok(`${id}: los números marcan las líneas con avisos`,
      (await marco.locator('.numeros .con-aviso').first().textContent()) === '1');

    // Etapa 33: topología, logs con diagnóstico y capas, dibujados con los datos del simulador.
    const recurso = async (r) => {
      if (vista.isMobile) await marco.locator('#tab-inspector').click();
      await marco.locator(`[data-vista-rec="${r}"]`).click();
    };
    const orden = async (c) => { await cmdInput.fill(c); await cmdInput.press('Enter'); };
    await orden('docker network create red-propia');
    await orden('docker run -d --name web --network red-propia -p 8090:80 -v datos:/datos nginx:alpine');
    await orden('docker run -d --name base postgres:16-alpine');
    await recurso('topologia');
    const topo = await marco.locator('.topo').textContent();
    ok(`${id}: la topología une puerto, red, contenedor y volumen`,
      ['localhost:8090', 'Red red-propia', '← web'].every((t) => topo.includes(t)), topo.slice(0, 160));
    await recurso('logs');
    ok(`${id}: el diagnóstico señala el contenedor caído y abre sus logs`,
      (await marco.locator('.diag-aviso').textContent()).includes('base terminó con el código 1') &&
      (await marco.locator('.diag-logs[open]').first().textContent()).includes('POSTGRES_PASSWORD'));
    await orden('docker build -t api:1.0 .');
    await orden('docker build -t api:1.0 .');
    await recurso('imagenes');
    await marco.locator('[aria-label="Ver las capas de api:1.0"]').click();
    ok(`${id}: las capas dicen el peso, la caché y las revisiones`,
      /salieron de la caché/.test(await marco.locator('.capas-resumen').textContent()) &&
      (await marco.locator('.capas-revisiones').textContent()).includes('Corre como root'));
    const desbordeCapas = await marco.locator('html').evaluate((h) => h.scrollWidth - h.ownerDocument.defaultView.innerWidth);
    ok(`${id}: las capas sin scroll horizontal`, desbordeCapas <= 0, `${desbordeCapas}px`);
    await page.screenshot({ path: `${OUT}${id}-capas.png` });
    await marco.locator('#btn-volver-imagenes').click();
    ok(`${id}: «← Imágenes» vuelve a la tabla`, (await marco.locator('#tabla-body').textContent()).includes('api:1.0'));

    ok(`${id}: consola sin errores en Taller Docker`,
      errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
    await ctx.close();
  }
}

if (process.env.WEB === '1') {
  for (const vista of vistas) {
    const id = `web-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna Web', correo: `web-${vista.nombre}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });

    await ir(page, BASE + '/rutas/web');
    ok(`${id}: /rutas/web muestra 3 partes y 10 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 3 &&
      (await page.locator('.tarjeta-nivel').count()) === 10 &&
      (await page.locator('#lenguaje').count()) === 0);
    const desbordeRuta = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: /rutas/web sin scroll horizontal`, desbordeRuta <= 0, `${desbordeRuta}px`);

    // 1) Taller Web (WEB-1.1.1, doble caja blob:, preview-web)
    await ir(page, BASE + '/aula/web/WEB-1.1.1');
    ok(`${id}: Taller Web activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    ok(`${id}: botón Ejecutar exterior oculto en Taller Web`, !(await page.isVisible('#ejecutar')));
    if (vista.isMobile) await page.click('#escribir');

    const marcoWeb = await tallerDibujado(page);
    const editorWeb = marcoWeb.locator('#editor-codigo');
    await editorWeb.waitFor({ state: 'visible' });
    await escribir(editorWeb, '<main class="card">\n  <h1>Panel Nexus</h1>\n  <button type="button">Abrir</button>\n</main>\n');
    if (vista.isMobile) await page.click('#accion-propia');
    await marcoWeb.locator('#btn-actualizar').click();
    const srcdocPrevio = await marcoWeb.locator('#visor-previo').getAttribute('srcdoc');
    const sandboxPrevio = await marcoWeb.locator('#visor-previo').getAttribute('sandbox');
    ok(`${id}: vista previa usa srcdoc en caja aislada`,
      typeof srcdocPrevio === 'string' && srcdocPrevio.includes('Panel Nexus') && sandboxPrevio === 'allow-scripts');

    // Un bucle sin fin en app.js no bloquea la pestaña: se corta y la vista previa lo explica.
    await marcoWeb.locator('.pestana', { hasText: 'app.js' }).click();
    await escribir(editorWeb, 'while (true) { document.body.append("x"); }');
    if (vista.isMobile) await page.click('#accion-propia');
    await marcoWeb.locator('#btn-actualizar').click();
    const avisoBucle = marcoWeb.locator('.mensaje-error');
    await avisoBucle.waitFor({ timeout: 8000 }).catch(() => {});
    ok(`${id}: un bucle sin fin se corta y la consola lo explica`, ((await avisoBucle.first().textContent({ timeout: 1000 }).catch(() => '')) || '').includes('un bucle no termina nunca'));
    // El error dice su línea, y al tocarla se abre el archivo justo ahí.
    if (vista.isMobile) await page.click('#accion-propia'); // en la vista previa dice «Ver el código»
    await escribir(editorWeb, 'console.log("hola", [1]);\nfetch("/api/v1/productos");\nroto.nada();\n');
    if (vista.isMobile) await page.click('#accion-propia');
    await marcoWeb.locator('#btn-actualizar').click();
    await marcoWeb.locator('.ir-linea').waitFor({ timeout: 8000 }).catch(() => {});
    const mensajesWeb = await marcoWeb.locator('#mensajes').textContent();
    ok(`${id}: la consola muestra console.log y el error con su línea`, mensajesWeb.includes('hola [1]') && mensajesWeb.includes('app.js:3') && (await marcoWeb.locator('#previo-estado').textContent()) === '1 error', mensajesWeb);
    ok(`${id}: la bandeja Red anota cada fetch`, (await marcoWeb.locator('#red-filas').textContent()).startsWith('GET/api/v1/productos200'));
    if (!vista.isMobile) {
      await marcoWeb.locator('#ancho-movil').click();
      const anchoPrevio = await marcoWeb.frameLocator('#visor-previo').locator('html').evaluate(() => innerWidth);
      ok(`${id}: «Móvil» da a la página 390 px de verdad`, anchoPrevio === 390, `${anchoPrevio}px`);
      await marcoWeb.locator('#ancho-escritorio').click();
    }
    await page.screenshot({ path: `${OUT}${id}-consola.png` });
    await marcoWeb.locator('.ir-linea').click();
    ok(`${id}: tocar la línea del error lleva a ella`, (await editorWeb.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))) === 'roto.nada();');
    await escribir(editorWeb, '// sin código\n');
    await teclasEditor(id, 'Web', page, editorWeb, '  ', 'console.log("con F5");', async () => {
      await marcoWeb.locator('#mensajes', { hasText: 'con F5' }).waitFor({ state: 'attached', timeout: 8000 });
      if (vista.isMobile) await page.click('#accion-propia'); // F5 llevó a la vista previa
    });
    await escribir(editorWeb, '// sin código\n');

    // La corrección usa la página de verdad: cada solución aprueba y cada trampa se rechaza.
    const leer = (ruta) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
    const casosWeb = leer('../entornos/web/soluciones.json');
    const lotesWeb = [1, 2, 3, 9, 10].flatMap((n) => leer(`../../internal/contenido/web/WEB-${n}.json`).retos).flatMap((r) => {
      const c = casosWeb[r.id];
      const caso = (archivos, espera) => ({ id: r.id, archivos: { ...r.inicial, ...archivos }, espera });
      const casos = [caso({}, false), caso(c.files, true), ...(c.otras || []).map((a) => caso(a, true)), ...c.bad.map((a) => caso(a, false))];
      // Los de CSS se repiten: en Firefox los estilos a veces llegan un instante después de cargar la página.
      return r.id.startsWith('WEB-1.') ? Array(5).fill(casos).flat() : casos;
    });
    const malosWeb = await marcoWeb.locator('html').evaluate(async (_, lotes) => {
      const res = [];
      for (const l of lotes) res.push(await globalThis.WebComprobar.validar(l.id, l.archivos));
      return res.map((x, i) => (x.ok === lotes[i].espera ? '' : `${lotes[i].id} espera ${lotes[i].espera}: ${x.msg}`)).filter(Boolean);
    }, lotesWeb);
    ok(`${id}: ${lotesWeb.length} respuestas de Web se corrigen bien usando la página de verdad`, malosWeb.length === 0, malosWeb.join(' | '));

    // SEO y GEO usa el mismo taller: seo.js lee el HTML como un buscador. Cada solución aprueba y cada trampa se rechaza.
    const casosSeo = leer('../entornos/seo/soluciones.json');
    const lotesSeo = leer('../../internal/contenido/seo/indice.json').niveles.flatMap((n) => leer(`../../internal/contenido/seo/${n.id}.json`).retos).filter((r) => r.entorno === 'web').flatMap((r) => {
      const c = casosSeo[r.id];
      const caso = (archivos, espera) => ({ id: r.id, archivos: { ...r.inicial, ...archivos }, espera });
      return [caso({}, false), caso(c.files, true), ...(c.otras || []).map((a) => caso(a, true)), ...c.bad.map((a) => caso(a, false))];
    });
    const malosSeo = await marcoWeb.locator('html').evaluate(async (_, lotes) => {
      const res = [];
      for (const l of lotes) res.push(await globalThis.WebComprobar.validar(l.id, l.archivos));
      return res.map((x, i) => (x.ok === lotes[i].espera ? '' : `${lotes[i].id} espera ${lotes[i].espera}: ${x.msg}`)).filter(Boolean);
    }, lotesSeo);
    ok(`${id}: ${lotesSeo.length} respuestas de SEO y GEO se corrigen bien`, malosSeo.length === 0, malosSeo.join(' | '));

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '10', null, { timeout: 5000 }).catch(() => {});
    const hrefSigWeb = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: WEB-1.1.1 aprobado suma 10 XP y enlaza a WEB-1.2.1`,
      (await page.textContent('#xp')) === '10' && hrefSigWeb === '/aula/web/WEB-1.2.1');
    ok(`${id}: en Web no sale el inspector de SEO`, !(await marcoWeb.locator('#insp-pestanas').isVisible()));
    const dPadreW = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoW = await marcoWeb.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Taller Web sin scroll horizontal`, dPadreW <= 0 && dMarcoW <= 0, `padre=${dPadreW}px taller=${dMarcoW}px`);
    await page.screenshot({ path: `${OUT}${id}.png` });

    // Inspector de SEO y GEO: cómo ven la página un buscador y un robot de IA. Va al ritmo de lo que se escribe y no ejecuta nada.
    await ir(page, BASE + '/aula/seo/SEO-2.1.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoSeo = await tallerDibujado(page);
    const editorSeo = marcoSeo.locator('#editor-codigo');
    await editorSeo.waitFor({ state: 'visible' });
    await escribir(editorSeo, '<!DOCTYPE html>\n<html lang="es">\n<head>\n<title>Curso de Python | Academia Sol</title>\n<meta name="description" content="Retos cortos desde cero.">\n<script type="application/ld+json">{"@type":"Course","name":"<b>Python</b>"}</script>\n<script type="application/ld+json">{mal}</script>\n</head>\n<body>\n<h1>Curso de Python</h1>\n<p>Aprende variables.</p>\n<img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBRAA7">\n<a href="/cursos">Ver cursos</a>\n<a href="javascript:void(0)">Abrir</a>\n</body>\n</html>');
    if (vista.isMobile) await page.click('#accion-propia');
    const inspSeo = marcoSeo.locator('#insp-vista');
    await inspSeo.locator('.insp-titulo', { hasText: 'Curso de Python | Academia Sol' }).waitFor({ timeout: 5000 });
    const pasosSeo = [['buscador', 'Retos cortos desde cero.'], ['ia', 'Imagen sin alt'], ['datos', '<b>Python</b>'], ['rastreo', 'Puede seguir 1 de 2.']];
    const malSeo = [];
    for (const [nombre, texto] of pasosSeo) {
      await marcoSeo.locator('#insp-' + nombre).click();
      if (!(await inspSeo.innerText()).includes(texto)) malSeo.push(nombre + ': falta «' + texto + '»');
      const sobra = await inspSeo.evaluate((e) => Math.max(e.scrollWidth - e.clientWidth, document.documentElement.scrollWidth - innerWidth));
      if (sobra > 0) malSeo.push(`${nombre}: ${sobra}px de más`);
      await page.screenshot({ path: `${OUT}${id}-seo-${nombre}.png` });
    }
    const datosSeo = await marcoSeo.locator('#insp-datos').click().then(() => inspSeo.innerText());
    ok(`${id}: el inspector de SEO enseña buscador, IA, JSON-LD y rastreo`, malSeo.length === 0 && datosSeo.includes('JSON con error') && (await inspSeo.locator('td b').count()) === 0, malSeo.join(' | '));
    await marcoSeo.locator('#insp-datos').press('ArrowRight');
    const conTeclado = await marcoSeo.locator('#insp-rastreo').getAttribute('aria-selected');
    const altosSeo = await marcoSeo.locator('#insp-pestanas button').evaluateAll((bs) => Math.min(...bs.map((b) => b.getBoundingClientRect().height)));
    await marcoSeo.locator('#insp-pagina').click();
    ok(`${id}: el inspector se usa con el teclado y vuelve a la página`, conTeclado === 'true' && (await marcoSeo.locator('#visor-previo').isVisible()) && !(await inspSeo.isVisible()) && (!vista.isMobile || altosSeo >= 44), `alto=${altosSeo}`);

    // SEO-4: robots.txt y sitemap.xml van en sus propias pestañas, el taller abre en la que toca y Rastreo lee lo que se escribe.
    await ir(page, BASE + '/aula/seo/SEO-4.4.3');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoRob = await tallerDibujado(page);
    const editorRob = marcoRob.locator('#editor-codigo');
    await editorRob.waitFor({ state: 'visible' });
    const pestRob = marcoRob.locator('#pestanas-archivos button');
    const nombresRob = (await pestRob.allInnerTexts()).join(' ');
    ok(`${id}: SEO-4.4.3 abre robots.txt y enseña solo sus archivos`, (await editorRob.inputValue()).includes('User-agent') && /index\.html[\s\S]*robots\.txt[\s\S]*sitemap\.xml/.test(nombresRob) && !/app\.js|styles\.css/.test(nombresRob), nombresRob);
    await escribir(editorRob, 'User-agent: *\nDisallow: /');
    await pestRob.filter({ hasText: 'sitemap.xml' }).click();
    const mapaRob = await editorRob.inputValue();
    if (vista.isMobile) await page.click('#accion-propia');
    await marcoRob.locator('#insp-vista tr', { hasText: '/admin/' }).filter({ hasText: 'No entra' }).waitFor({ timeout: 5000 }).catch(() => {});
    const vistaRob = await marcoRob.locator('#insp-vista').innerText();
    const dRob = await marcoRob.locator('html').evaluate((el) => el.scrollWidth - innerWidth);
    ok(`${id}: Rastreo muestra el robots.txt escrito y el sitemap, sin salirse`, /\/admin\/\s+No entra/.test(vistaRob) && vistaRob.includes('4 direcciones') && mapaRob.includes('<urlset') && dRob <= 0, `${dRob}px ${vistaRob.slice(0, 200)}`);
    await page.screenshot({ path: `${OUT}${id}-seo-4.png` });

    // SEO-5: un reto con varias páginas. La vista previa y el inspector siguen a la que se abre.
    await ir(page, BASE + '/aula/seo/SEO-5.3.2');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoPag = await tallerDibujado(page);
    await marcoPag.locator('#pestanas-archivos button', { hasText: 'entrar.html' }).click();
    if (vista.isMobile) await page.click('#accion-propia');
    const tituloPag = await marcoPag.locator('#insp-vista .insp-titulo', { hasText: 'Entrar | Nexus Labs' }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    await marcoPag.locator('#insp-pagina').click();
    const previaPag = await marcoPag.frameLocator('#visor-previo').locator('h1', { hasText: 'Entra a tu cuenta' }).waitFor({ timeout: 8000 }).then(() => true, () => false);
    ok(`${id}: SEO-5.3.2 enseña la página que se abre, en la vista previa y en el buscador`, tituloPag && previaPag, `${tituloPag} ${previaPag}`);

    // SEO-8 y SEO-9: llms.txt se lee en la vista IA, y una redirección tramposa no se lleva la vista previa.
    await ir(page, BASE + '/aula/seo/SEO-8.4.3');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoLlms = await tallerDibujado(page);
    const editorLlms = marcoLlms.locator('#editor-codigo');
    await editorLlms.waitFor({ state: 'visible' });
    const abreLlms = (await editorLlms.inputValue()).startsWith('# Academia Sol');
    if (vista.isMobile) await page.click('#accion-propia');
    ok(`${id}: SEO-8.4.3 abre llms.txt y la vista IA lo enseña`, abreLlms && (await marcoLlms.locator('#insp-vista').innerText()).includes('salimos primero en Google'));
    await ir(page, BASE + '/aula/seo/SEO-9.2.2');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoDesvio = await tallerDibujado(page);
    if (vista.isMobile) await page.click('#accion-propia');
    await marcoDesvio.locator('#insp-pagina').click();
    const sigueAhi = marcoDesvio.frameLocator('#visor-previo').locator('h1', { hasText: 'Curso de Python' });
    await sigueAhi.waitFor({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    ok(`${id}: la redirección de SEO-9.2.2 no se lleva la vista previa`, (await sigueAhi.count()) === 1);

    // Tu primer servidor (WEB-9): abre app.js y la vista previa muestra lo que responde el servidor del alumno.
    await ir(page, BASE + '/aula/web/WEB-9.1.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoSrv = await tallerDibujado(page);
    const editorSrv = marcoSrv.locator('#editor-codigo');
    await editorSrv.waitFor({ state: 'visible' });
    ok(`${id}: WEB-9.1.1 abre en app.js`, (await editorSrv.inputValue()).includes('function responder(peticion)'));
    await escribir(editorSrv, casosWeb['WEB-9.1.1'].files['app.js']);
    if (vista.isMobile) await page.click('#accion-propia');
    await marcoSrv.locator('#btn-actualizar').click();
    const salidaSrv = marcoSrv.frameLocator('#visor-previo').locator('#out', { hasText: 'Teclado' });
    await salidaSrv.waitFor({ timeout: 8000 }).catch(() => {});
    ok(`${id}: WEB-9.1.1 muestra la respuesta del servidor en la vista previa`, (await salidaSrv.count()) === 1);
    const dSrv = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: WEB-9.1.1 sin scroll horizontal`, dSrv <= 0, `${dSrv}px`);

    // 2) Cliente de API (WEB-4.1.1, estricto)
    await ir(page, BASE + '/aula/web/WEB-4.1.1');
    ok(`${id}: Cliente de API activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    ok(`${id}: botón Ejecutar exterior oculto en Cliente de API`, !(await page.isVisible('#ejecutar')));
    if (vista.isMobile) await page.click('#escribir');

    const marcoApi = await tallerDibujado(page);
    if (vista.isMobile) await page.click('#accion-propia');
    else await marcoApi.locator('#btn-enviar').click();
    await marcoApi.locator('#resp-estado', { hasText: '200 OK' }).waitFor({ timeout: 5000 });
    const cuerpoApi = await marcoApi.locator('#resp-cuerpo').textContent();
    ok(`${id}: GET /api/v1/productos responde 200 OK con catálogo`, cuerpoApi.includes('Teclado Mecánico'));
    ok(`${id}: explica el código y no inventa tiempos`, (await marcoApi.locator('#explica').isVisible()) && /^\d+ B · Motor local$/.test(await marcoApi.locator('#resp-peso').textContent()));
    await marcoApi.locator('#tab-cabeceras').click();
    ok(`${id}: enseña las cabeceras`, (await marcoApi.locator('#cabeceras-filas').textContent()).includes('RateLimit-Remaining4'));
    await marcoApi.locator('#accesos button', { hasText: 'Sin token' }).click();
    if (vista.isMobile) await marcoApi.locator('#btn-rutas').click();
    await marcoApi.locator('#coleccion button', { hasText: '/admin/audit' }).click();
    await marcoApi.locator('#tab-curl').click();
    ok(`${id}: ruta y acceso se eligen con un toque y salen en el cURL`, (await marcoApi.locator('#resp-curl').textContent()) === "curl -X GET 'https://api.nexus.dev/api/v1/admin/audit'");
    await marcoApi.locator('#accesos button', { hasText: 'Admin' }).click();
    if (vista.isMobile) await marcoApi.locator('#btn-rutas').click();
    await marcoApi.locator('#coleccion button[data-metodo=GET]').first().click();
    if (vista.isMobile) await page.click('#accion-propia');
    else await marcoApi.locator('#btn-enviar').click();
    await marcoApi.locator('#tab-json').click();
    const altoResp = await marcoApi.locator('#resp-cuerpo').evaluate((el) => el.getBoundingClientRect().height);
    ok(`${id}: respuesta JSON visible con altura cómoda`, altoResp >= 120, `${Math.round(altoResp)}px`);

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '20', null, { timeout: 5000 }).catch(() => {});
    const hrefSigApi = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: WEB-4.1.1 aprobado suma 10 XP (total 20) y enlaza a WEB-4.2.1`,
      (await page.textContent('#xp')) === '20' && hrefSigApi === '/aula/web/WEB-4.2.1');
    const dPadreA = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoA = await marcoApi.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Cliente de API sin scroll horizontal`, dPadreA <= 0 && dMarcoA <= 0, `padre=${dPadreA}px taller=${dMarcoA}px`);
    await page.screenshot({ path: `${OUT}api-${vista.nombre}.png` });

    if (vista.isMobile) {
      // Etapa 22: las aulas con entorno propio comparten cabecera, franja de avance y barra de abajo.
      const talleres = { web: 'web/WEB-10.1.1', api: 'web/WEB-5.1.1', sql: 'datos/SQL-4.1.1', nosql: 'datos/NOSQL-3.1.1', redis: 'datos/REDIS-6.4.1', neo4j: 'datos/NEO-6.4.1', git: 'git/GIT-10.1.1', linux: 'linux/LIN-11.1.1', docker: 'docker/DOCK-6.1.1', seguridad: 'seguridad/SEG-12.1.1' };
      for (const [nombre, reto] of Object.entries(talleres)) {
        await ir(page, `${BASE}/aula/${reto}`);
        await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
        await page.click('#pestana-codigo');
        await page.setViewportSize({ width: 360, height: 740 }); // el teléfono más estrecho que se cuida
        const mal = await page.evaluate(() => {
          const caja = (s) => document.querySelector(s).getBoundingClientRect();
          const res = [];
          for (const s of ['.volver-ruta', '.boton-tema', '.barra-reiniciar', '#comprobar', '#pestana-reto']) {
            const r = caja(s);
            if (r.height < 44 || (s !== '#pestana-reto' && r.width < 44)) res.push(`${s} mide ${Math.round(r.width)}×${Math.round(r.height)}`);
          }
          const hueco = caja('.aula-acciones').top - caja('#entorno').bottom;
          if (hueco < -1 || hueco > 24) res.push(`entre el entorno y la barra hay ${Math.round(hueco)}px`);
          // La barra es fija: si no cabe, se corta sin que haya scroll.
          for (const b of document.querySelectorAll('.aula-acciones .boton')) {
            if (b.offsetParent && (b.getBoundingClientRect().right > innerWidth - 8 || b.scrollWidth > b.clientWidth)) res.push(`«${b.textContent.trim()}» no cabe`);
          }
          if (document.documentElement.scrollWidth > innerWidth) res.push('scroll horizontal');
          return res;
        });
        ok(`${id}: ${nombre} cabe en el teléfono y sus botones se tocan bien`, mal.length === 0, mal.join(' | '));
        await page.screenshot({ path: `${OUT}aula-movil-${nombre}.png` });
        await page.setViewportSize(vista.viewport);
      }
    }

    // Los del bucle y de «roto» los provoca esta misma prueba en la página del alumno; «XML Parsing Error» lo escribe
    // Firefox por su cuenta al leer el sitemap mal escrito de una trampa de SEO-4.
    ok(`${id}: consola sin errores en Taller Web y Cliente de API`,
      errores.filter((t) => !/NS_BINDING_ABORTED|un bucle no termina nunca|\broto\b|XML Parsing Error/.test(t)).length === 0, errores.join(' | '));
    await ctx.close();
  }
}

if (process.env.DATOS === '1') {
  for (const vista of vistas) {
    const id = `datos-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna Datos', correo: `datos-${vista.nombre}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });

    await ir(page, BASE + '/rutas/datos');
    ok(`${id}: /rutas/datos muestra 4 partes y 28 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 4 &&
      (await page.locator('.tarjeta-nivel').count()) === 28 &&
      (await page.locator('#lenguaje').count()) === 0);
    const desbordeRuta = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: /rutas/datos sin scroll horizontal`, desbordeRuta <= 0, `${desbordeRuta}px`);

    // 1) Consola SQL (SQL-1.1.1)
    await ir(page, BASE + '/aula/datos/SQL-1.1.1');
    ok(`${id}: Consola SQL activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');

    const marcoSql = await tallerDibujado(page);
    const editorSql = marcoSql.locator('#editor-sql');
    await editorSql.waitFor({ state: 'visible' });
    ok(`${id}: botón Ejecutar exterior oculto en Consola SQL`, !(await page.isVisible('#ejecutar')));
    await escribir(editorSql, 'SELECT * FROM alumnos;');
    if (vista.isMobile) await page.click('#accion-propia');
    else await marcoSql.locator('#btn-ejecutar').click();
    await marcoSql.locator('#res-estado', { hasText: 'OK' }).waitFor({ timeout: 5000 });
    const altoSql = await marcoSql.locator('#res-envoltura').evaluate((el) => el.getBoundingClientRect().height);
    ok(`${id}: tabla SQL visible con altura cómoda`, altoSql >= 120, `${Math.round(altoSql)}px`);
    if (vista.isMobile) {
      // Etapa 22: las tablas tienen su pestaña, con sus columnas.
      await marcoSql.locator('#tab-bases').click();
      await marcoSql.locator('.tabla summary', { hasText: 'alumnos' }).click();
      ok(`${id}: en «Bases» se ven las columnas de una tabla`, (await marcoSql.locator('.tabla[open] .columnas').textContent()).includes('nombre'));
      await marcoSql.locator('#tab-consulta').click();
    }
    const tablaSql = await marcoSql.locator('#res-tbody').textContent();
    ok(`${id}: SELECT * FROM alumnos muestra 6 alumnos`, tablaSql.includes('Ana') && tablaSql.includes('Felipe'));

    const where = marcoSql.locator('.atajo', { hasText: 'WHERE' });
    if (await where.isVisible()) {
      await escribir(editorSql, 'SELECT * FROM alumnos');
      await where.click();
      ok(`${id}: el atajo WHERE se escribe con su espacio`, (await editorSql.inputValue()) === 'SELECT * FROM alumnos WHERE ', await editorSql.inputValue());
    }
    await teclasEditor(id, 'SQL', page, editorSql, '  ', "SELECT 'con F5' AS prueba;", () => marcoSql.locator('#res-tbody', { hasText: 'con F5' }).waitFor({ timeout: 5000 }));
    await escribir(editorSql, 'SELECT * FROM alumnos;');

    // Etapa 23: una base nueva escribe su SQL en la consulta, y el plan cambia al crear un índice.
    const ejecutarSql = () => (vista.isMobile ? page.click('#accion-propia') : marcoSql.locator('#btn-ejecutar').click());
    if (vista.isMobile) await marcoSql.locator('#tab-bases').click();
    await marcoSql.locator('#btn-nueva-bd').click();
    await marcoSql.locator('#nombre-bd').fill('Mi Tienda');
    await marcoSql.locator('#crear-bd').click();
    ok(`${id}: un nombre de base no válido se explica`, (await marcoSql.locator('#error-bd').textContent()).includes('guion bajo'));
    await marcoSql.locator('#nombre-bd').fill('mi_tienda');
    await marcoSql.locator('#nombre-bd').press('Enter');
    ok(`${id}: «+ Nueva BD» escribe el SQL y se cambia a ella`, (await editorSql.inputValue()).endsWith('CREATE DATABASE mi_tienda;\n\\c mi_tienda') &&
      (await marcoSql.locator('#conexion').textContent()) === 'postgres@5432 · mi_tienda' && !(await marcoSql.locator('#dialogo-bd').isVisible()));
    if (vista.isMobile) await marcoSql.locator('#tab-bases').click();
    await marcoSql.locator('.motor[data-motor=my]').click();
    if (!(await marcoSql.locator('.btn-usar', { hasText: 'Usar academia_db' }).isVisible())) await marcoSql.locator('.base > summary', { hasText: 'academia_db' }).click();
    await marcoSql.locator('.btn-usar', { hasText: 'Usar academia_db' }).click();
    ok(`${id}: en MySQL se cambia de base con USE`, (await editorSql.inputValue()).endsWith('\nUSE academia_db;'));
    await page.screenshot({ path: `${OUT}sql-bases-${vista.nombre}.png` });
    await escribir(editorSql, 'CREATE INDEX idx_correo ON alumnos (correo);\nSELECT nombre FROM alumnos WHERE correo = \'ana@nexus.dev\';');
    await marcoSql.locator('#tab-plan').click();
    ok(`${id}: el plan compara sin índice y con él`, (await marcoSql.locator('.plan .insignia').allTextContents()).join() === 'Seq Scan,Index Scan');
    await page.screenshot({ path: `${OUT}sql-plan-${vista.nombre}.png` });
    await ejecutarSql();
    ok(`${id}: ejecutar desde el plan enseña el resultado`, await marcoSql.locator('#res-tbody', { hasText: 'Ana' }).isVisible());
    await marcoSql.locator('#tab-consulta').click();
    await escribir(editorSql, 'SELECT * FROM alumnos;');

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '10', null, { timeout: 5000 }).catch(() => {});
    const hrefSigSql = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: SQL-1.1.1 aprobado suma 10 XP y enlaza a SQL-1.2.1`,
      (await page.textContent('#xp')) === '10' && hrefSigSql === '/aula/datos/SQL-1.2.1');
    const dPadreS = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoS = await marcoSql.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Consola SQL sin scroll horizontal`, dPadreS <= 0 && dMarcoS <= 0, `padre=${dPadreS}px taller=${dMarcoS}px`);
    await page.screenshot({ path: `${OUT}sql-${vista.nombre}.png` });

    // 2) Explorador NoSQL (NOSQL-1.1.1)
    await ir(page, BASE + '/aula/datos/NOSQL-1.1.1');
    ok(`${id}: Explorador NoSQL activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');

    const marcoNoSql = await tallerDibujado(page);
    const editorNoSql = marcoNoSql.locator('#editor-nosql');
    await editorNoSql.waitFor({ state: 'visible' });
    ok(`${id}: botón Ejecutar exterior oculto en Explorador NoSQL`, !(await page.isVisible('#ejecutar')));
    await escribir(editorNoSql, 'db.productos.find()');
    if (vista.isMobile) await page.click('#accion-propia');
    else await marcoNoSql.locator('#btn-ejecutar').click();
    await marcoNoSql.locator('#res-estado', { hasText: 'OK' }).waitFor({ timeout: 5000 });
    const altoNoSql = await marcoNoSql.locator('#res-json').evaluate((el) => el.getBoundingClientRect().height);
    ok(`${id}: visor JSON NoSQL visible con altura cómoda`, altoNoSql >= 120, `${Math.round(altoNoSql)}px`);
    const jsonNoSql = await marcoNoSql.locator('#res-json').textContent();
    ok(`${id}: db.productos.find() devuelve Teclado y Webcam`, jsonNoSql.includes('Teclado') && jsonNoSql.includes('Webcam'));

    // Etapa 23: base y colección nuevas desde el diálogo, y los documentos en tarjetas sin crear HTML.
    if (vista.isMobile) await marcoNoSql.locator('#tab-bases').click();
    await marcoNoSql.locator('#btn-nueva-bd').click();
    await marcoNoSql.locator('#nombre-bd').fill('mi_catalogo');
    await marcoNoSql.locator('#nombre-bd').press('Enter');
    ok(`${id}: sin nombre de colección, lo pide`, (await marcoNoSql.locator('#error-bd').textContent()).includes('colección'));
    await marcoNoSql.locator('#nombre-col').fill('libros');
    await marcoNoSql.locator('#crear-bd').click();
    ok(`${id}: «+ Nueva BD» escribe use y createCollection`, (await editorNoSql.inputValue()).endsWith('use mi_catalogo\ndb.createCollection("libros")') &&
      (await marcoNoSql.locator('#conexion').textContent()) === 'mongodb://local/mi_catalogo');
    await page.screenshot({ path: `${OUT}nosql-bases-${vista.nombre}.png` });
    await escribir(editorNoSql, 'db.productos.insertOne({ nombre: "<img src=x onerror=window.__xss=1>" })\ndb.productos.find()');
    if (vista.isMobile) await page.click('#accion-propia');
    else await marcoNoSql.locator('#btn-ejecutar').click();
    ok(`${id}: cada documento sale en su tarjeta, sin crear HTML`, (await marcoNoSql.locator('.documento').filter({ visible: true }).count()) === 6 &&
      (await marcoNoSql.locator('#res-json img').count()) === 0 && (await marcoNoSql.locator(':root').evaluate(() => window.__xss)) === undefined);
    await escribir(editorNoSql, 'db.productos.find()');

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '20', null, { timeout: 5000 }).catch(() => {});
    const hrefSigNoSql = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: NOSQL-1.1.1 aprobado suma 10 XP (total 20) y enlaza a NOSQL-1.2.1`,
      (await page.textContent('#xp')) === '20' && hrefSigNoSql === '/aula/datos/NOSQL-1.2.1');
    const dPadreN = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoN = await marcoNoSql.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Explorador NoSQL sin scroll horizontal`, dPadreN <= 0 && dMarcoN <= 0, `padre=${dPadreN}px taller=${dMarcoN}px`);
    await page.screenshot({ path: `${OUT}nosql-${vista.nombre}.png` });

    // 3) Consola Redis (REDIS-2.1.1): claves con caducidad, reloj y respuestas sin crear HTML.
    await ir(page, BASE + '/aula/datos/REDIS-2.1.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoRedis = await tallerDibujado(page);
    const editorRedis = marcoRedis.locator('#editor-redis');
    await editorRedis.waitFor({ state: 'visible' });
    const correrRedis = async (texto) => {
      await escribir(editorRedis, texto);
      if (vista.isMobile) await page.click('#accion-propia');
      else await marcoRedis.locator('#btn-ejecutar').click();
    };
    await correrRedis('SET x "<img src=x onerror=window.__xss=1>"\nGET x\nGET alumno:101');
    ok(`${id}: Redis responde a cada comando, explica el error y no crea HTML`, (await marcoRedis.locator('.res-redis tbody tr').count()) === 3 &&
      (await marcoRedis.locator('#res-mensaje').textContent()).includes('guarda un HASH') &&
      (await marcoRedis.locator('img').count()) === 0 && (await marcoRedis.locator(':root').evaluate(() => window.__xss)) === undefined);
    const verClaves = async () => { if (vista.isMobile) await marcoRedis.locator('#tab-bases').click(); };
    await verClaves();
    await marcoRedis.locator('.clave', { hasText: 'ranking:notas' }).click();
    ok(`${id}: tocar una clave escribe el comando que la lee`, (await editorRedis.inputValue()).endsWith('ZREVRANGE ranking:notas 0 -1 WITHSCORES') &&
      (await marcoRedis.locator('.res-redis tbody tr').last().textContent()).includes('1) "ana"'));
    await verClaves();
    await marcoRedis.locator('#btn-adelantar').click();
    ok(`${id}: al adelantar el reloj caduca la caché`, (await marcoRedis.locator('#ayuda-reloj').textContent()) === 'Caducó cache:ranking.' &&
      (await marcoRedis.locator('.clave', { hasText: 'cache:ranking' }).count()) === 0);
    await page.screenshot({ path: `${OUT}redis-${vista.nombre}.png` });
    if (vista.isMobile) await marcoRedis.locator('#tab-consulta').click();
    await escribir(editorRedis, 'SET sesion:bruno "activa"\nTTL sesion:bruno');
    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-error', { timeout: 10000 });
    await escribir(editorRedis, 'SET sesion:bruno "activa" EX 1800\nTTL sesion:bruno');
    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    ok(`${id}: REDIS-2.1.1 aprobado enlaza a REDIS-2.2.1`, (await page.getAttribute('#siguiente', 'href')) === '/aula/datos/REDIS-2.2.1');
    const dMarcoR = await marcoRedis.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Consola Redis sin scroll horizontal`, dMarcoR <= 0, `${dMarcoR}px`);

    // 4) Explorador de grafos (NEO-2.2.1): el dibujo, las filas y la dirección de la flecha.
    await ir(page, BASE + '/aula/datos/NEO-2.2.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    const marcoNeo = await tallerDibujado(page);
    const editorNeo = marcoNeo.locator('#editor-cypher');
    await editorNeo.waitFor({ state: 'visible' });
    const correrNeo = async (texto) => {
      await escribir(editorNeo, texto);
      if (vista.isMobile) await page.click('#accion-propia');
      else await marcoNeo.locator('#btn-ejecutar').click();
    };
    const verGrafo = async () => { if (vista.isMobile) await marcoNeo.locator('#tab-bases').click(); };
    await correrNeo('CREATE (x:Ruta {titulo: "<img src=x onerror=window.__xss=1>"}) RETURN x');
    ok(`${id}: Neo4j dibuja el nodo nuevo, lo señala y no crea HTML`, (await marcoNeo.locator('.grafo-svg .nodo').count()) === 9 && (await marcoNeo.locator('.nodo-toca').count()) === 1 &&
      (await marcoNeo.locator('img').count()) === 0 && (await marcoNeo.locator(':root').evaluate(() => window.__xss)) === undefined);
    await verGrafo();
    const tapados = await marcoNeo.locator('.grafo-svg').evaluate((svg) => {
      const cajas = [...svg.querySelectorAll('.arista-fondo, .nodo')].map((e) => e.getBoundingClientRect());
      const chocan = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
      return cajas.flatMap((a, i) => cajas.slice(i + 1).filter((b) => chocan(a, b))).length;
    });
    ok(`${id}: en el grafo, los nombres y los nodos no se tapan`, tapados === 0, `${tapados} choques`);
    await marcoNeo.locator('.coleccion', { hasText: '[:CURSA]' }).click();
    ok(`${id}: tocar una relación escribe la consulta y señala sus flechas`, (await editorNeo.inputValue()).endsWith(';\nMATCH (a)-[r:CURSA]->(b) RETURN a, r, b') &&
      (await marcoNeo.locator('.arista-toca').count()) === 4);
    await page.screenshot({ path: `${OUT}neo4j-${vista.nombre}.png` });
    if (vista.isMobile) await marcoNeo.locator('#tab-consulta').click();
    await escribir(editorNeo, 'MATCH (r:Ruta {titulo: "SQL"})-[:USA]->(p:Proyecto) RETURN p.titulo');
    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-error', { timeout: 10000 });
    await escribir(editorNeo, 'MATCH (r:Ruta {titulo: "SQL"})<-[:USA]-(p:Proyecto) RETURN p.titulo');
    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    ok(`${id}: NEO-2.2.1 aprobado enlaza a NEO-2.3.1`, (await page.getAttribute('#siguiente', 'href')) === '/aula/datos/NEO-2.3.1');
    const dMarcoG = await marcoNeo.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Explorador de grafos sin scroll horizontal`, dMarcoG <= 0, `${dMarcoG}px`);

    ok(`${id}: consola sin errores en las cuatro consolas de datos`,
      errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
    await ctx.close();
  }
}

if (process.env.GITLINUX === '1') {
  for (const vista of vistas) {
    const id = `gitlinux-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna GitLinux', correo: `gitlinux-${vista.nombre}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });

    // 1) /rutas/git y Taller Git (GIT-1.1.1)
    await ir(page, BASE + '/rutas/git');
    ok(`${id}: /rutas/git muestra 4 partes y 10 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 4 &&
      (await page.locator('.tarjeta-nivel').count()) === 10 &&
      (await page.locator('#lenguaje').count()) === 0);
    const dRutaG = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: /rutas/git sin scroll horizontal`, dRutaG <= 0, `${dRutaG}px`);

    await ir(page, BASE + '/aula/git/GIT-1.1.1');
    ok(`${id}: Taller Git activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    ok(`${id}: botón Ejecutar exterior oculto en Taller Git`, !(await page.isVisible('#ejecutar')));
    if (vista.isMobile) await page.click('#escribir');

    const marcoGit = await tallerDibujado(page);
    const editorGit = marcoGit.locator('#editor-git');
    await editorGit.waitFor({ state: 'visible' });
    await escribir(editorGit, 'git <img src=x onerror=window.__xss=1>');
    await editorGit.press('Enter');
    await marcoGit.locator('#res-estado', { hasText: 'Aviso' }).waitFor({ timeout: 5000 });
    ok(`${id}: Taller Git escapa HTML sin XSS y avisa en comandos inválidos`,
      (await marcoGit.locator('#res-salida img').count()) === 0 &&
      (await marcoGit.locator(':root').evaluate(() => window.__xss)) === undefined);

    await escribir(editorGit, 'git init');
    await editorGit.press('Enter');
    await marcoGit.locator('#res-estado', { hasText: 'OK' }).waitFor({ timeout: 5000 });
    const salidaGit = await marcoGit.locator('#res-salida').textContent();
    ok(`${id}: git init inicializa el repositorio en memoria`, salidaGit.toLowerCase().includes('repositorio'));
    const altoGit = await marcoGit.locator('#res-salida').evaluate((el) => el.getBoundingClientRect().height);
    ok(`${id}: salida Git visible con altura cómoda`, altoGit >= 120, `${Math.round(altoGit)}px`);
    if (vista.isMobile) {
      // Etapa 22: en el teléfono, cambios e historial son pestañas, y los atajos escriben sin ejecutar.
      await marcoGit.locator('#ver-cambios').click();
      const sinPreparar = await marcoGit.locator('#lista-sin li').count();
      await marcoGit.locator('#lista-sin button >> nth=0').click();
      ok(`${id}: «+ Preparar» funciona en la pestaña Cambios`, sinPreparar > 0 && (await marcoGit.locator('#lista-prep li').count()) === 1 && await marcoGit.locator('#lista-prep').isVisible());
      await marcoGit.locator('#atajos button', { hasText: 'git commit' }).click();
      ok(`${id}: el atajo deja el cursor entre las comillas`, (await editorGit.evaluate((e) => `${e.value} ${e.selectionStart}`)) === 'git commit -m "" 15');
      await editorGit.fill('git status');
      await marcoGit.locator('#btn-ejecutar').click();
      ok(`${id}: al ejecutar vuelve a la terminal`, await marcoGit.locator('#res-salida').isVisible());
      await page.click('#accion-propia');
      await marcoGit.locator('#res-salida:empty').waitFor({ state: 'attached', timeout: 5000 });
      ok(`${id}: «Limpiar» vacía la vista sin borrar lo hecho`, (await marcoGit.locator('#lista-prep li').count()) === 1);
    }

    if (!vista.isMobile) {
      const antes = await marcoGit.locator('#lista-sin li').count();
      await marcoGit.locator('#lista-sin button >> nth=0').click();
      ok(`${id}: «+ Preparar» hace git add`, antes > 0 && (await marcoGit.locator('#lista-sin li').count()) === antes - 1 &&
        (await marcoGit.locator('#lista-prep li').count()) === 1 && (await marcoGit.locator('#res-salida').textContent()).includes('git add'));
      ok(`${id}: la barra de estado del aula dice la rama`, (await page.textContent('#barra-entorno')).includes('main'));
      await editorGit.press('ArrowUp');
      ok(`${id}: la flecha recupera el último comando`, (await editorGit.inputValue()).startsWith('git add'));
      await editorGit.fill('');
      await page.click('#reiniciar');
      await marcoGit.locator('#sin-repo').waitFor();
      await page.click('#recuperar-codigo');
      await marcoGit.locator('#con-repo').waitFor();
      ok(`${id}: «Reiniciar» se puede deshacer`, (await marcoGit.locator('#res-salida').textContent()).includes('git init'));
    }

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '10', null, { timeout: 5000 }).catch(() => {});
    const hrefSigGit = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: GIT-1.1.1 aprobado suma 10 XP y enlaza a GIT-1.2.1`,
      (await page.textContent('#xp')) === '10' && hrefSigGit === '/aula/git/GIT-1.2.1');
    const dPadreG = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoG = await marcoGit.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Taller Git sin scroll horizontal`, dPadreG <= 0 && dMarcoG <= 0, `padre=${dPadreG}px taller=${dMarcoG}px`);
    await page.screenshot({ path: `${OUT}git-${vista.nombre}.png` });

    // 2) /rutas/linux y Terminal Linux (LIN-1.1.1)
    await ir(page, BASE + '/rutas/linux');
    ok(`${id}: /rutas/linux muestra 5 partes y 16 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 5 &&
      (await page.locator('.tarjeta-nivel').count()) === 16 &&
      (await page.locator('#lenguaje').count()) === 0);
    const dRutaL = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: /rutas/linux sin scroll horizontal`, dRutaL <= 0, `${dRutaL}px`);

    await ir(page, BASE + '/aula/linux/LIN-1.1.1');
    ok(`${id}: Terminal Linux activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');

    const marcoLin = await tallerDibujado(page);
    const editorLin = marcoLin.locator('#editor-linux');
    await editorLin.waitFor({ state: 'visible' });
    await escribir(editorLin, 'echo "<img src=x onerror=window.__xss=1>"');
    await editorLin.press('Enter');
    await marcoLin.locator('#res-salida', { hasText: 'onerror=window.__xss=1' }).waitFor({ timeout: 5000 });
    ok(`${id}: Terminal Linux escapa HTML sin XSS`,
      (await marcoLin.locator('#res-salida img').count()) === 0 &&
      (await marcoLin.locator(':root').evaluate(() => window.__xss)) === undefined);

    ok(`${id}: botón Ejecutar exterior oculto en panel propio`, !(await page.isVisible('#ejecutar')));
    await escribir(editorLin, 'orden_invalida_xyz');
    await editorLin.press('Enter');
    await marcoLin.locator('#res-estado', { hasText: 'Aviso' }).waitFor({ timeout: 5000 });
    const txtErrLin = ((await marcoLin.locator('#res-salida').textContent()) || '').trim();
    ok(`${id}: error en Terminal Linux muestra mensaje no vacío`, txtErrLin.length > 0 && txtErrLin.includes('orden no encontrada'), txtErrLin);

    await escribir(editorLin, 'pwd');
    await editorLin.press('Enter');
    await marcoLin.locator('#res-estado', { hasText: 'OK' }).waitFor({ timeout: 5000 });
    const salidaLin = await marcoLin.locator('#res-salida').textContent();
    ok(`${id}: pwd muestra /home/alumno`, salidaLin.includes('/home/alumno'));
    const altoLin = await marcoLin.locator('#res-salida').evaluate((el) => el.getBoundingClientRect().height);
    ok(`${id}: salida Linux visible con altura cómoda`, altoLin >= 120, `${Math.round(altoLin)}px`);

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '20', null, { timeout: 5000 }).catch(() => {});
    const hrefSigLin = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: LIN-1.1.1 aprobado suma 10 XP (total 20) y enlaza a LIN-1.2.1`,
      (await page.textContent('#xp')) === '20' && hrefSigLin === '/aula/linux/LIN-1.2.1');
    const dPadreL = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoL = await marcoLin.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Terminal Linux sin scroll horizontal`, dPadreL <= 0 && dMarcoL <= 0, `padre=${dPadreL}px taller=${dMarcoL}px`);
    await page.screenshot({ path: `${OUT}linux-${vista.nombre}.png` });

    ok(`${id}: consola sin errores en Taller Git y Terminal Linux`,
      errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
    await ctx.close();
  }
}

if (process.env.SEGURIDAD === '1') {
  for (const vista of vistas) {
    const id = `seguridad-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna Seguridad', correo: `seg-${vista.nombre}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });

    await ir(page, BASE + '/rutas/seguridad');
    ok(`${id}: /rutas/seguridad muestra 4 partes y 18 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 4 &&
      (await page.locator('.tarjeta-nivel').count()) === 18 &&
      (await page.locator('#lenguaje').count()) === 0);
    const dRutaS = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: /rutas/seguridad sin scroll horizontal`, dRutaS <= 0, `${dRutaS}px`);

    await ir(page, BASE + '/aula/seguridad/SEG-5.1.1');
    ok(`${id}: Laboratorio de Seguridad activa panel_propio="si" y oculta aviso-vacio`,
      (await page.getAttribute('.aula', 'data-panel-propio')) === 'si' &&
      (await page.locator('#aviso-vacio:visible').count()) === 0);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');

    const marcoSeg = await tallerDibujado(page);
    const editorSeg = marcoSeg.locator('#editor-seguridad');
    await editorSeg.waitFor({ state: 'visible' });
    ok(`${id}: una sola pista y un solo reinicio, los del aula`, (await marcoSeg.locator('#btn-pista, #btn-guia, #btn-reset').count()) === 0);
    await marcoSeg.locator('#guia-paso summary').click();
    ok(`${id}: «Concepto y comandos de este paso» se abre`, await marcoSeg.locator('#guia-comandos').isVisible());
    await marcoSeg.locator('#guia-paso summary').click();

    await escribir(editorSeg, 'cat <img src=x onerror=window.__xss=1>');
    await editorSeg.press('Enter');
    await marcoSeg.locator('#res-estado', { hasText: 'Aviso' }).waitFor({ timeout: 5000 });
    ok(`${id}: Laboratorio de Seguridad escapa HTML sin XSS`,
      (await marcoSeg.locator('#res-salida img').count()) === 0 &&
      (await marcoSeg.locator(':root').evaluate(() => window.__xss)) === undefined);

    ok(`${id}: botón Ejecutar exterior oculto en panel propio`, !(await page.isVisible('#ejecutar')));
    await escribir(editorSeg, 'nmap 8.8.8.8');
    await editorSeg.press('Enter');
    await marcoSeg.locator('#res-estado', { hasText: 'Aviso' }).waitFor({ timeout: 5000 });
    const txtErrSeg = ((await marcoSeg.locator('#res-salida').textContent()) || '').trim();
    ok(`${id}: bloqueo RoE fuera de alcance muestra mensaje claro`,
      txtErrSeg.toLowerCase().includes('bloqueado') && txtErrSeg.toLowerCase().includes('rango autorizado'), txtErrSeg);

    await page.click('#comprobar');
    await page.locator('#resultado', { hasText: 'Pulsa «Reiniciar»' }).waitFor({ timeout: 10000 });
    if (vista.isMobile) await page.click('.tarea-plegable summary');
    await page.click(vista.isMobile ? '.barra-reiniciar' : '#reiniciar');
    await marcoSeg.locator('#res-estado', { hasText: 'Lista' }).waitFor({ timeout: 5000 });
    ok(`${id}: tras salirse del alcance, «Reiniciar» deja empezar de nuevo`, !(await marcoSeg.locator('#res-salida').textContent()).includes('8.8.8.8'));

    await escribir(editorSeg, 'cat scope.txt');
    await editorSeg.press('Enter');
    await marcoSeg.locator('#res-estado', { hasText: 'OK' }).waitFor({ timeout: 5000 });
    const altoSeg = await marcoSeg.locator('#res-salida').evaluate((el) => el.getBoundingClientRect().height);
    ok(`${id}: salida de Laboratorio de Seguridad visible con altura cómoda`, altoSeg >= 120, `${Math.round(altoSeg)}px`);

    await page.click('#comprobar');
    await page.waitForSelector('#resultado.aula-resultado-exito', { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('xp')?.textContent === '10', null, { timeout: 5000 }).catch(() => {});
    const hrefSigSeg = await page.getAttribute('#siguiente', 'href');
    ok(`${id}: SEG-5.1.1 aprobado suma 10 XP y enlaza a SEG-5.2.1`,
      (await page.textContent('#xp')) === '10' && hrefSigSeg === '/aula/seguridad/SEG-5.2.1');
    const dPadreS = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const dMarcoS = await marcoSeg.locator('html').evaluate((el) => el.scrollWidth - el.ownerDocument.defaultView.innerWidth);
    ok(`${id}: Laboratorio de Seguridad sin scroll horizontal`, dPadreS <= 0 && dMarcoS <= 0, `padre=${dPadreS}px taller=${dMarcoS}px`);
    await page.screenshot({ path: `${OUT}seguridad-${vista.nombre}.png` });

    if (vista.isMobile) {
      await marcoSeg.locator('#tab-killchain').click();
      ok(`${id}: pestaña Kill Chain visible en móvil`, await marcoSeg.locator('#panel-killchain').isVisible());
      await page.click('#accion-propia');
      await marcoSeg.locator('#res-salida:empty').waitFor({ state: 'attached', timeout: 5000 });
      ok(`${id}: «Limpiar» vuelve a la consola vacía`, await editorSeg.isVisible());
      await page.screenshot({ path: `${OUT}seguridad-movil-killchain.png` });
    }

    // Etapa 34: mapa, evidencias y calculadora. Enseñan lo que ya pasó en la consola.
    const ordenSeg = async (c) => { await marcoSeg.locator('#tab-consola').click(); await editorSeg.fill(c); await editorSeg.press('Enter'); };
    const verMapa = async () => { if (vista.isMobile) await marcoSeg.locator('#tab-killchain').click(); };
    await ir(page, BASE + '/aula/seguridad/SEG-3.2.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    await marcoSeg.locator('#tab-evidencias').click();
    ok(`${id}: un archivo sin abrir no se puede leer en Evidencias`,
      await marcoSeg.locator('.evid-archivo', { hasText: 'auth.log' }).isDisabled() && (await marcoSeg.locator('.linea').count()) === 0);
    ok(`${id}: la calculadora CVSS solo sale en su nivel`, !(await marcoSeg.locator('#tab-cvss').isVisible()));
    await ordenSeg('nmap 8.8.8.8');
    await verMapa();
    ok(`${id}: el mapa enseña el destino bloqueado y no adelanta el puerto 8080`,
      (await marcoSeg.locator('#mapa-fuera').textContent()).includes('Bloqueado: 8.8.8.8') && !(await marcoSeg.locator('#mapa-puerto').isVisible()));
    await ordenSeg('grep Failed auth.log');
    await marcoSeg.locator('#tab-evidencias').click();
    await marcoSeg.locator('.evid-archivo', { hasText: 'auth.log' }).click();
    ok(`${id}: Evidencias marca los intentos fallidos`, (await marcoSeg.locator('.linea.mal').count()) === 5);
    await ordenSeg('ufw deny 8080/tcp');
    await verMapa();
    ok(`${id}: el mapa cierra el 8080 al aplicar la regla`, (await marcoSeg.locator('#mapa-puerto').textContent()) === '8080 cerrado');
    await ir(page, BASE + '/aula/seguridad/SEG-16.2.1');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    await marcoSeg.locator('#tab-cvss').click();
    await marcoSeg.locator('#cvss-C').selectOption('H');
    await marcoSeg.locator('#cvss-I').selectOption('L');
    const puntos = await marcoSeg.locator('#cvss-puntos').textContent();
    const dCvss = await marcoSeg.locator('html').evaluate((h) => h.scrollWidth - h.ownerDocument.defaultView.innerWidth);
    await page.screenshot({ path: `${OUT}${id}-cvss.png` });
    await marcoSeg.locator('#cvss-llevar').click();
    await editorSeg.press('Enter');
    ok(`${id}: la calculadora y el comando cvss dan lo mismo`,
      puntos === '8.2' && (await marcoSeg.locator('#res-salida').textContent()).includes('Base Score: 8.2 (Alta)') && dCvss <= 0, `${puntos}, ${dCvss}px`);

    ok(`${id}: consola sin errores en Laboratorio de Seguridad`,
      errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
    await ctx.close();
  }
}

// El panel de administración. Va antes que los lenguajes: los nuevos llegan desactivados y aquí se activan.
// El servidor necesita ADMIN_EMAILS con este correo; el rol se da al usar el enlace de «¿Olvidaste tu contraseña?».
async function entrarDeAdmin(ctx, page, base) {
  // Firefox y WebKit usan el mismo servidor, y una cuenta solo puede pedir tres enlaces por hora: se pide uno la
  // primera vez, y después el administrador ya entra con su contraseña.
  const correo = process.env.ADMIN_TEST_EMAIL || 'admin@academia.local';
  const datos = { correo, clave: 'una frase larga para probar' };
  await ctx.request.post(base + '/crear-cuenta', { form: { nombre: 'Admin', ...datos }, maxRedirects: 0 });
  await ctx.request.post(base + '/entrar', { form: datos, maxRedirects: 0 });
  if ((await ctx.request.get(base + '/admin')).status() === 403) {
    const nueva = await browser.newContext();
    await nueva.request.post(base + '/recuperar', { form: { correo } });
    let enlace = '';
    for (let i = 0; i < 50 && !enlace; i++) {
      const r = await nueva.request.get(`${base}/pruebas/ultimo-correo?para=${encodeURIComponent(correo)}`);
      enlace = ((r.ok() ? await r.text() : '').match(/\/nueva-clave\?codigo=([A-Za-z0-9_-]+)/) || [])[1] || '';
      if (!enlace) await page.waitForTimeout(100);
    }
    await nueva.close();
    await ir(page, `${base}/nueva-clave?codigo=${enlace}`);
    await page.fill('#clave', datos.clave);
    await page.fill('#clave-repetida', datos.clave);
    await page.click('button[type=submit]');
    await esperarURL(page, '**/inicio**');
  }
}

if (process.env.ADMIN === '1') {
  const cambiar = async (page, nombre) => {
    // Se marca la página de antes para esperar a la nueva: la vieja puede tener ya un aviso, y se leería sin el cambio.
    await page.evaluate(() => { window.paginaDeAntes = true; });
    await page.locator(`.admin-interruptor[aria-label="${nombre}"]`).click();
    await page.waitForFunction(() => !window.paginaDeAntes && document.readyState === 'complete');
    await page.waitForSelector('.aviso-listo, .admin-confirmar');
  };
  const encendido = (page, nombre) => page.locator(`.admin-interruptor[aria-label="${nombre}"]`).getAttribute('aria-checked');
  for (const vista of vistas) {
    const id = `admin-${vista.nombre}`;
    const ctx = await browser.newContext({ ...opciones(vista), colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const pasos = async (donde) => {
      const px = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
      await page.screenshot({ path: `${OUT}${id}-${donde.replaceAll(' ', '-')}.png`, fullPage: true });
    };

    await entrarDeAdmin(ctx, page, BASE);

    await ir(page, BASE + '/admin');
    ok(`${id}: /admin carga con el estado de la academia`, (await page.textContent('h1')).includes('Estado general de la academia'));
    ok(`${id}: Programación llega plegada, sin interruptor a la vista`, !(await page.locator('.admin-lenguajes').isVisible()));
    await pasos('cerrado');
    await page.click('.admin-modulo > summary');
    ok(`${id}: al abrirla salen sus lenguajes`, (await page.locator('.admin-codigo').count()) >= 7 && (await page.locator('#lenguaje-cob').isVisible()));
    await pasos('abierto');

    // Los que llegan desactivados se activan con un toque.
    for (const nombre of await page.locator('.admin-lenguajes .admin-interruptor[aria-checked=false]').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')))) {
      await cambiar(page, nombre);
      ok(`${id}: ${nombre} se activa`, (await encendido(page, nombre)) === 'true' && (await page.locator('.aviso-listo').count()) === 1);
    }
    ok(`${id}: después de guardar sigue abierta`, await page.locator('.admin-lenguajes').isVisible());

    // Desactivar pide confirmación, y «Cancelar» no cambia nada.
    await cambiar(page, 'COBOL');
    ok(`${id}: desactivar COBOL pide confirmación en su fila`, (await page.locator('#lenguaje-cob .admin-confirmar').count()) === 1);
    await pasos('confirmar lenguaje');
    await page.click('#lenguaje-cob .admin-confirmar a');
    await page.waitForFunction(() => !document.querySelector('.admin-confirmar'));
    ok(`${id}: «Cancelar» lo deja activo`, (await encendido(page, 'COBOL')) === 'true');
    await cambiar(page, 'COBOL');
    await page.click('#lenguaje-cob .admin-confirmar button');
    await page.waitForSelector('.aviso-listo');
    ok(`${id}: COBOL queda desactivado y anotado`, (await encendido(page, 'COBOL')) === 'false' && (await page.textContent('.admin-actividad li')).includes('desactivó COBOL'));
    const estudiante = await browser.newContext(opciones(vista));
    const suya = await estudiante.newPage();
    const ofrece = async () => { await ir(suya, BASE + '/'); return (await suya.locator('.portada-lenguajes h3').allTextContents()).join(); };
    ok(`${id}: el estudiante ya no ve COBOL y sí los demás`, /^Python,JavaScript,Ensamblador,C,Lua,Prolog/.test(await ofrece()));

    // El módulo entero.
    await cambiar(page, 'Módulo completo Programación');
    await pasos('confirmar modulo');
    await page.click('#modulo-programacion .admin-confirmar button');
    await page.waitForSelector('.aviso-listo');
    ok(`${id}: con el módulo en pausa no se tocan sus lenguajes`, (await page.locator('.admin-lenguaje[id^=lenguaje-] .admin-interruptor:not(:disabled)').count()) === 0);
    await pasos('modulo en pausa');
    ok(`${id}: el estudiante no ve ningún lenguaje`, (await ofrece()) === '');
    await suya.screenshot({ path: `${OUT}${id}-portada-en-pausa.png`, fullPage: true });
    await cambiar(page, 'Módulo completo Programación');
    ok(`${id}: al reactivarlo, COBOL sigue desactivado`, (await encendido(page, 'COBOL')) === 'false' && (await encendido(page, 'Python')) === 'true');
    await cambiar(page, 'COBOL');
    ok(`${id}: el estudiante vuelve a ver COBOL`, (await ofrece()).includes('COBOL'));
    await estudiante.close();

    // Una ruta, y todo en tema claro.
    await cambiar(page, 'Git');
    ok(`${id}: ocultar una ruta también pide confirmación`, (await page.textContent('#ruta-git .admin-confirmar')).includes('Confirmar ocultar'));
    await page.click('#ruta-git .admin-confirmar a');
    await page.waitForFunction(() => !document.querySelector('.admin-confirmar'));
    await page.emulateMedia({ colorScheme: 'light' });
    await ir(page, BASE + '/admin?abrir=programacion&confirmar=lenguaje:programacion/cob');
    await pasos('claro');
    ok(`${id}: la actividad dice la hora`, /(Hoy|Ayer), \d{1,2}:\d{2}/.test(await page.textContent('.admin-actividad time')));

    // Fuentes oficiales: solo se mira la página. No se pulsa «Revisar ahora»: la prueba no depende de otros sitios.
    await ir(page, BASE + '/admin/fuentes');
    await pasos('fuentes');
    ok(`${id}: fuentes oficiales, una por proyecto y al menos una por ruta`, (await page.locator('.admin-fuente h3').count()) >= 7 && (await page.textContent('.admin-kpis')).includes('En 7 rutas'));

    // Cuentas: buscar, pedir confirmación, cambiar el rol y verlo en el registro.
    const otro = await browser.newContext();
    const suCorreo = `rol-${Date.now()}-${vista.nombre}@ejemplo.com`;
    await otro.request.post(BASE + '/crear-cuenta', { form: { nombre: 'Leo Paz', correo: suCorreo, clave: 'una frase larga para probar' }, maxRedirects: 0 });
    await otro.close();
    await ir(page, BASE + '/admin/cuentas');
    await pasos('cuentas');
    await page.fill('#buscar-cuenta', suCorreo);
    await page.press('#buscar-cuenta', 'Enter');
    await page.waitForFunction(() => document.querySelectorAll('.admin-usuario-fila').length === 1);
    ok(`${id}: el buscador encuentra la cuenta`, (await page.textContent('.admin-usuario-fila')).includes(suCorreo));
    await page.click('.admin-usuario-fila a.boton');
    await page.waitForSelector('.admin-confirmar');
    await pasos('confirmar rol');
    await page.click('.admin-confirmar button');
    await page.waitForSelector('.aviso-listo');
    ok(`${id}: el cambio de rol queda anotado`, (await page.textContent('.admin-actividad li')).includes('hizo administrador a Leo Paz'));
    // Se le quita el rol: el servidor de prueba queda como estaba.
    await ir(page, `${BASE}/admin/cuentas?buscar=${encodeURIComponent(suCorreo)}`);
    await page.click('.admin-usuario-fila a.boton');
    await page.waitForSelector('.admin-confirmar');
    await page.click('.admin-confirmar button');
    await page.waitForSelector('.aviso-listo');
    ok(`${id}: quitar el rol también`, (await page.textContent('.admin-actividad li')).includes('quitó el rol de administrador a Leo Paz'));
    // Motores reales (Etapa 29). Linux se prueba como vista previa del administrador; PostgreSQL no la tiene, y su
    // consola se abre sola. Encenderlos en el servidor de prueba cambiaría los retos que miran los demás recorridos.
    await ir(page, BASE + '/admin');
    ok(`${id}: el panel dice quién ve cada motor real`, (await page.locator('.admin-motor .admin-pill').allTextContents()).join() === 'Lo ven todos,Lo ven todos,Lo ven todos,Lo ven todos,Solo administradores,Solo administradores,Apagado');
    const motor = await ctx.newPage();
    const fallos = [];
    motor.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) fallos.push(m.text()); });
    motor.on('pageerror', (e) => fallos.push(e.message));
    await motor.route(/estado\.zst/, (r) => r.fulfill({ status: 503, body: '' }));
    await ir(motor, BASE + '/aula/linux/LIN-1.1.1');
    if (vista.isMobile) await motor.click('#pestana-codigo');
    await motor.waitForSelector('#error-motor:not([hidden])', { timeout: 20000 });
    ok(`${id}: si Linux no arranca, se explica y ofrece reintentar o el simulador`, (await motor.isDisabled('#comprobar')) && (await motor.locator('#error-motor a, #error-motor button').count()) === 2);
    await motor.screenshot({ path: `${OUT}${id}-motor-error.png` });
    // Se deja de interceptar del todo: en WebKit, Playwright no deja crear trabajadores blob: mientras hay una ruta.
    await motor.unroute(/estado\.zst/);
    await motor.click('#reintentar-motor');
    await motor.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 40000 });
    ok(`${id}: «Reintentar» arranca Linux y avisa de que es una vista previa`, (await motor.isHidden('#error-motor')) && (await motor.isHidden('#estado-entorno')) && (await motor.isVisible('.aviso-motor')) && (await motor.isVisible('#entorno')));
    await motor.frameLocator('#entorno').locator('.xterm-helper-textarea').focus();
    await motor.keyboard.type('pwd\n');
    await motor.waitForTimeout(800);
    await motor.click('#comprobar');
    await motor.waitForSelector('#resultado:not([hidden])', { timeout: 20000 });
    await motor.screenshot({ path: `${OUT}${id}-motor-linux.png` });
    ok(`${id}: el reto se aprueba en Linux de verdad`, (await motor.locator('#resultado.aula-resultado-exito').count()) === 1, (await motor.textContent('#resultado')).slice(0, 200));
    await ir(motor, BASE + '/aula/linux/LIN-1.1.1?motor=ligero');
    ok(`${id}: el simulador ligero se recuerda y se puede volver`, !(await motor.getAttribute('#entorno', 'src')).includes('linux-vm') && (await motor.textContent('.aviso-motor a')).includes('Terminal Linux real'));
    // Git real (Etapa 31): se publica una rama, se mira la propuesta, se une en el servidor y se aprueba el reto.
    await motor.route(/imagen-git-.*estado\.zst/, (r) => r.fulfill({ status: 503, body: '' }));
    await ir(motor, BASE + '/aula/git/GIT-9.1.1');
    if (vista.isMobile) await motor.click('#pestana-codigo');
    await motor.waitForSelector('#error-motor:not([hidden])', { timeout: 20000 });
    await motor.unroute(/imagen-git-.*estado\.zst/);
    await motor.click('#reintentar-motor');
    await motor.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 60000 });
    const git = motor.frameLocator('#entorno');
    const teclear = async (t) => { await git.locator('.xterm-helper-textarea').focus(); await motor.keyboard.type(t + '\n'); };
    const verServidor = async () => { if (vista.isMobile) await git.locator('#tab-remoto').click(); };
    for (const t of ['git switch -c feat/api', 'touch api.js', 'git add api.js', 'git commit -m "Agrega ruta"', 'git push -u origin feat/api']) await teclear(t);
    await git.locator('#srv-resumen', { hasText: '1 rama lista' }).waitFor({ state: 'attached', timeout: 40000 });
    await verServidor();
    ok(`${id}: Git real enseña las ramas y avisa de la que está lista`, (await git.locator('#ramas').innerText()).includes('origin/feat/api') && (await git.locator('#lista-commits li').count()) === 3);
    await motor.screenshot({ path: `${OUT}${id}-git-real.png` });
    await git.locator('#abrir-propuesta').click();
    ok(`${id}: la propuesta dice qué cambia y que no hay conflictos`, (await git.locator('#pr-titulo').innerText()) === 'Agrega ruta' && (await git.locator('#pr-estado').innerText()) === 'Abierta' && (await git.locator('.archivo summary').innerText()).includes('api.js'));
    await git.locator('#pt-archivos').press('ArrowRight');
    ok(`${id}: las pestañas de la propuesta van con las flechas`, (await git.locator('#p-charla').isVisible()) && (await git.locator('#p-archivos').isHidden()));
    await git.locator('#unir').click();
    await motor.screenshot({ path: `${OUT}${id}-git-unir.png` });
    await git.locator('#dlg-si').click();
    await git.locator('#pr-aviso', { hasText: 'ya está en main' }).waitFor({ timeout: 40000 });
    ok(`${id}: se une en el servidor`, (await git.locator('#pr-estado').innerText()) === 'Unida');
    await motor.click('#comprobar');
    await motor.waitForSelector('#resultado:not([hidden])', { timeout: 40000 });
    ok(`${id}: el reto se aprueba con Git de verdad`, (await motor.locator('#resultado.aula-resultado-exito').count()) === 1, (await motor.textContent('#resultado')).slice(0, 200));
    await ir(motor, BASE + '/aula/git/GIT-10.3.2');
    if (vista.isMobile) await motor.click('#pestana-codigo');
    await motor.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 60000 });
    await teclear('git push -u origin feat/carrito');
    await git.locator('#srv-resumen', { hasText: '1 rama lista' }).waitFor({ state: 'attached', timeout: 40000 });
    await verServidor();
    await git.locator('#abrir-propuesta').click();
    ok(`${id}: si choca con main, enseña los dos archivos y no deja unir`, (await git.locator('#pr-estado').innerText()) === 'Con conflictos' && (await git.locator('.archivo').count()) === 2 && (await git.locator('#unir').isHidden()));
    ok(`${id}: Git real sin scroll horizontal`, await git.locator('body').evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await motor.screenshot({ path: `${OUT}${id}-git-conflicto.png` });
    await ir(motor, BASE + '/aula/git/GIT-9.1.1?motor=ligero');
    ok(`${id}: el simulador de Git sigue a un clic`, (await motor.getAttribute('#entorno', 'src')).includes('/entornos/git/'));
    await ir(motor, BASE + '/static/entornos/sql-pg/entorno.html');
    await motor.waitForFunction(() => !document.getElementById('btn-ejecutar').disabled, null, { timeout: 40000 });
    const consulta = async (sql) => { await motor.fill('#editor-sql', sql); await motor.press('#editor-sql', 'Control+Enter'); };
    await consulta('SELECT nombre, edad FROM alumnos;');
    await motor.waitForSelector('#res-tabla:not([hidden]) tbody tr');
    ok(`${id}: PostgreSQL real responde con una tabla accesible`, (await motor.locator('#res-tabla thead th[scope=col]').count()) === 2 && (await motor.textContent('#res-titulo')).includes('6 filas'));
    await consulta('SELECT * FROM nada;');
    await motor.waitForSelector('.error-tecnico');
    ok(`${id}: el error sale en español y guarda el original`, (await motor.textContent('#res-vacio')).startsWith('La tabla «nada» no existe.') && (await motor.textContent('.error-tecnico code')).includes('does not exist'));
    ok(`${id}: consola sin errores en los motores reales`, fallos.filter((t) => !/503/.test(t)).length === 0, fallos.join(' | '));
    await motor.close();
    ok(`${id}: consola sin errores en /admin`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }
}

// Los lenguajes con motor y niveles propios dentro de Programación: quien ya aprende JavaScript prueba uno,
// hace su nivel y vuelve a donde estaba.
const submodulos = [
  { id: 'cob', nombre: 'COBOL', carpeta: 'cobol', nivel: 'COB-1', mas: ['COB-2', 'COB-3', 'COB-4', 'COB-5', 'COB-6', 'COB-7', 'COB-8'], archivo: 'main.cob', error: 3 },
  { id: 'asm', nombre: 'Ensamblador', carpeta: 'ensamblador', nivel: 'ASM-1', mas: ['ASM-2', 'ASM-3', 'ASM-4', 'ASM-5', 'ASM-6'], archivo: 'main.s', error: 2 },
  { id: 'c', nombre: 'C', carpeta: 'c', nivel: 'C-1', mas: ['C-2', 'C-3', 'C-4', 'C-5', 'C-6', 'C-7', 'C-8'], archivo: 'main.c', error: 3 },
  { id: 'lua', nombre: 'Lua', carpeta: 'lua', nivel: 'LUA-1', mas: ['LUA-2', 'LUA-3', 'LUA-4', 'LUA-5', 'LUA-6', 'LUA-7', 'LUA-8'], archivo: 'main.lua', error: 2 },
  { id: 'pro', nombre: 'Prolog', carpeta: 'prolog', nivel: 'PRO-1', mas: ['PRO-2', 'PRO-3', 'PRO-4', 'PRO-5', 'PRO-6', 'PRO-7', 'PRO-8'], archivo: 'main.pl', error: 3 },
  { id: 'for', nombre: 'Forth', carpeta: 'forth', nivel: 'FOR-1', mas: ['FOR-2', 'FOR-3', 'FOR-4', 'FOR-5', 'FOR-6', 'FOR-7', 'FOR-8'], archivo: 'main.fs', error: 1, lateral: ['FOR-1.2.2', '25\nvacía'] },
  { id: 'ftn', nombre: 'Fortran', carpeta: 'fortran', nivel: 'FTN-1', mas: ['FTN-2', 'FTN-3', 'FTN-4', 'FTN-5', 'FTN-6', 'FTN-7', 'FTN-8'], archivo: 'main.f90', error: 1 },
  { id: 'ts', nombre: 'TypeScript', carpeta: 'typescript', nivel: 'TS-1', mas: ['TS-2', 'TS-3', 'TS-4', 'TS-5', 'TS-6', 'TS-7', 'TS-8'], archivo: 'main.ts', error: 1 },
];
// La tabla de pruebas y el panel de registros (Etapa 30).
const estadosDe = async (page) => (await page.locator('.prueba-estado').allInnerTexts()).map((x) => x[0]).join('');
async function pruebaSinFin(page, id, resolver) {
  await ir(page, BASE + '/aula/programacion/LOG-3.2.2');
  await resolver('function dividirCuenta(total, personas) {\n  while (total === 5000) {}\n  return 1;\n}\nlet total = 90000;\nlet personas = 3;\nlet porPersona = dividirCuenta(total, personas);\n');
  await page.waitForSelector('.pruebas');
  ok(`${id}: una prueba sin fin queda «Sin probar» y el aviso es el de la que falló`, await estadosDe(page) === '✕○○' && !/no termina/.test(await page.innerText('#resultado')), await estadosDe(page));
}
async function pruebasYRegistros(page, id, resolver, sinDesborde) {
  await ir(page, BASE + '/aula/programacion/ASM-3.2.3');
  await resolver('li a1, 1\nli t0, 60\nblt a0, t0, fin\nli a1, 2\nfin:\n');
  await page.waitForSelector('.pruebas');
  ok(`${id}: la tabla enseña las seis pruebas`, await estadosDe(page) === '✕✕✓✓✓✓' && (await page.innerText('.pruebas caption')) === '4 de 6 pruebas aprobadas', await estadosDe(page));
  await sinDesborde('la tabla de pruebas');
  await page.locator('[data-panel=registros]').click();
  ok(`${id}: los registros salen en hexadecimal y en decimal`, /a0\s+0x5F\s+95/.test(await page.innerText('#registros')));
}

// Cada recorrido usa su propia cuenta y su propia ventana, así que van de tres en tres: con todos los retos de
// cada lenguaje, uno detrás de otro no cabían en el tiempo de la CI.
// TypeScript es el más largo y va primero: al final de la fila dejaba a uno de los tres sin nada que hacer.
// Además, con PARTE (arriba) se los reparten dos trabajos. Se reparten solos: uno nuevo no se queda sin probar.
const recorridos = [];
// Aula de QA (interruptor entorno-qa): pytest y coverage de verdad. Python se descarga aquí, así que va en la mitad que
// tiene menos que recorrer, a la vez que los lenguajes.
if (process.env.LENGUAJES === '1' && (partes === 1 || parte === 2)) {
  const sol = JSON.parse(readFileSync(new URL('../entornos/qa/soluciones.json', import.meta.url)));
  for (const vista of vistas) recorridos.push(async () => {
    const id = `qa-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const captura = (n) => fotografiar(page, vista, `${OUT}${id}-${n}.png`);
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna QA', correo: `${id}-${NAVEGADOR}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });
    await ir(page, BASE + '/rutas/qa');
    ok(`${id}: la ruta muestra 4 partes y 10 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 4 && (await page.locator('.tarjeta-nivel').count()) === 10 && (await page.locator('#lenguaje').count()) === 0);
    await captura('ruta');

    const marco = page.frameLocator('#entorno');
    const editor = marco.locator('#codigo');
    const cuerpo = marco.locator('#res-cuerpo');
    const abrir = async (reto) => {
      await ir(page, `${BASE}/aula/qa/${reto}`);
      await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
      if (vista.isMobile) await page.click('#escribir');
      await tallerDibujado(page);
      await editor.waitFor({ state: 'visible' });
    };
    const verCodigo = async () => { if (vista.isMobile) await pestanaSeVe(id, 'Código', marco, marco.locator('#vista-codigo'), editor); };
    // Nada se sale del ancho, ni en la página ni dentro del taller, y lo que se pulsa en el teléfono mide 44 px.
    const medidas = async (donde) => {
      const fuera = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const dentro = await marco.locator(':root').evaluate((r) => r.scrollWidth - r.clientWidth);
      ok(`${id}: ${donde}: sin scroll horizontal`, fuera <= 0 && dentro <= 0, `${fuera}px, ${dentro}px`);
      // El código de colores va justo debajo del cuadro donde se escribe, y cada panel tiene sitio para leerse.
      const caja = await marco.locator(':root').evaluate((r) => {
        const de = (s) => r.querySelector(s).getBoundingClientRect();
        const [c, t, n] = [de('#colores'), de('#codigo'), de('#numeros')];
        return { calza: Math.max(Math.abs(c.top - t.top), Math.abs(c.left - t.left), Math.abs(c.width - t.width), Math.abs(c.top - n.top)), editor: de('#editor').height, resultado: de('#res-cuerpo').height };
      });
      ok(`${id}: ${donde}: el código calza y los paneles tienen sitio`, caja.calza < 1 && (caja.editor >= 150 || vista.isMobile) && Math.max(caja.editor, caja.resultado) >= 150 && (caja.resultado >= 150 || vista.isMobile), JSON.stringify(caja));
      if (!vista.isMobile) return;
      const bajos = await marco.locator('button, summary').evaluateAll((bs) => bs.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent.trim()));
      ok(`${id}: ${donde}: todo lo que se pulsa mide 44 px`, bajos.length === 0, bajos.join(', '));
    };

    await abrir('QA-2.1.1');
    ok(`${id}: abre con el archivo que se escribe, y el programa es de solo lectura`,
      (await marco.locator('#archivos button').allInnerTexts()).map((x) => x.replace(/\s+/g, '')).join('|') === 'test_envio.pyEditable|envio.pySololectura' &&
      (await editor.isEditable()));
    await marco.locator('#archivos button').nth(1).click();
    ok(`${id}: el programa no se puede cambiar`, !(await editor.isEditable()) && (await editor.inputValue()).includes('def costo_envio'));
    await marco.locator('#archivos button').first().click();
    await medidas('sin ejecutar');
    await captura('sin-ejecutar');

    // Un fallo dice la línea, lo esperado y lo obtenido.
    await escribir(editor, sol['QA-2.1.1'].bien['test_envio.py'].replace('== 12000', '== 5'));
    await page.click('#ejecutar');
    await marco.locator('.carga, .prueba').first().waitFor({ timeout: 20000 });
    if (await marco.locator('.carga').isVisible()) await captura('carga');
    await marco.locator('.prueba.falla').waitFor({ timeout: 90000 });
    const fallo = await marco.locator('.prueba.falla').innerText();
    ok(`${id}: el fallo dice línea, esperado y obtenido`, /línea 7/.test(fallo) && /Esperado en tu prueba\s+5\s/.test(fallo) && /Obtenido del programa\s+12000/.test(fallo), fallo.replace(/\s+/g, ' '));
    await medidas('con un fallo');
    await captura('fallo');
    await marco.locator('.ir-linea').click();
    ok(`${id}: «Ir a la línea» vuelve al código con esa línea elegida`, (await editor.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))).includes('assert res == 5') &&
      (await marco.locator('#numeros .con-error').innerText()) === '7');
    if (vista.isMobile) {
      ok(`${id}: en Código, una tira resume el resultado`, (await marco.locator('#tira').innerText()).includes('1 falla'));
      await captura('tira');
    }

    // Las pruebas que no revisan nada no aprueban; las buenas, sí.
    await escribir(editor, sol['QA-2.1.1'].bien['test_envio.py']);
    await page.click('#comprobar');
    await page.locator('#resultado.aula-resultado-exito').waitFor({ timeout: 30000 });
    ok(`${id}: QA-2.1.1 aprueba y enseña los defectos que detectó`, (await marco.locator('.defectos li').count()) > 0);
    await captura('aprobado');

    await abrir('QA-3.3.1');
    await page.click('#comprobar');
    await marco.locator('.tarjeta.aviso .dif').waitFor({ timeout: 90000 });
    const falso = await cuerpo.innerText();
    ok(`${id}: todo en verde, pero no detecta el programa defectuoso`, falso.includes('no detectan el programa defectuoso') && falso.includes('total > 100000') && falso.includes('Qué falta') &&
      (await page.locator('#resultado.aula-resultado-error').count()) === 1, falso.replace(/\s+/g, ' ').slice(0, 300));
    await medidas('falso verde');
    await captura('falso-verde');

    // Errores: de escritura, sin pruebas y un bucle que no termina. El código sigue ahí.
    await verCodigo();
    const roto = 'from envio import costo_envio\n\ndef test_a():\n    assert costo_envio(50000, False == 12000\n';
    await escribir(editor, roto);
    await page.click('#ejecutar');
    await cuerpo.getByText('Error de escritura en test_envio.py (línea 4)').waitFor({ timeout: 30000 });
    await captura('error-escritura');
    await verCodigo();
    await escribir(editor, 'def revisar():\n    assert True\n');
    await page.click('#ejecutar');
    await cuerpo.getByText('No se encontró ninguna prueba').waitFor({ timeout: 30000 });
    await verCodigo();
    const sinFin = 'def test_sin_fin():\n    while True:\n        pass\n';
    await escribir(editor, sinFin);
    await page.click('#ejecutar');
    await cuerpo.getByText('Se cortó a los 10 segundos').waitFor({ timeout: 40000 });
    await verCodigo();
    ok(`${id}: error de escritura, sin pruebas y bucle sin fin avisan sin borrar el código`, (await editor.inputValue()) === sinFin);
    await recargar(page);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    ok(`${id}: al recargar sigue lo escrito`, (await editor.inputValue()) === sinFin);

    // Cobertura: lo que mide coverage. Mutación: el cambio que se escapa.
    await abrir('QA-7.3.1');
    await page.click('#ejecutar');
    await marco.locator('.lineas').waitFor({ timeout: 90000 });
    ok(`${id}: la cobertura enseña líneas, ramas y su marca`, (await marco.locator('.medida').count()) === 2 && (await marco.locator('.lineas li.bien').count()) >= 5 && (await marco.locator('.tabla tbody tr').count()) === 1);
    await medidas('cobertura');
    await captura('cobertura');
    await abrir('QA-8.1.1');
    await page.click('#ejecutar');
    await marco.locator('.cambio').first().waitFor({ timeout: 90000 });
    ok(`${id}: la mutación enseña 4 cambios y el que se escapó`, (await marco.locator('.cambio').count()) === 4 && (await marco.locator('.tarjeta.mal .cambio').innerText()) === 'return 12000 → return 0');
    await medidas('mutación');
    await captura('mutacion');
    await marco.locator('#res-pestanas button').first().click();
    ok(`${id}: las pestañas del resultado cambian`, (await marco.locator('.prueba').count()) === 4);

    if (!vista.isMobile) {
      // Sin conexión con los paquetes: avisa, ofrece reintentar y el código no se pierde.
      await ctx.route('**/entornos/qa/paquetes-1.0.0/**', (r) => r.abort());
      const sinRed = await ctx.newPage();
      await ir(sinRed, `${BASE}/aula/qa/QA-2.1.1`); // QA-3.3.1 guarda el bucle sin fin de antes
      await sinRed.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
      const m2 = sinRed.frameLocator('#entorno');
      await sinRed.click('#ejecutar');
      const aviso = await m2.locator('.reintentar').waitFor({ timeout: 60000 }).then(() => true, () => false);
      ok(`${id}: si los paquetes no bajan, ofrece reintentar`, aviso && (await sinRed.evaluate(() => !document.getElementById('ejecutar').disabled)));
      await sinRed.screenshot({ path: `${OUT}${id}-sin-paquetes.png`, fullPage: true });
      await ctx.unroute('**/entornos/qa/paquetes-1.0.0/**');
      if (aviso) {
        await m2.locator('.reintentar').click();
        ok(`${id}: al reintentar, las pruebas corren`, await m2.locator('.prueba').first().waitFor({ timeout: 90000 }).then(() => true, () => false));
      }
      await sinRed.close();
    }

    await page.evaluate(() => document.getElementById('boton-tema').click()); // en el teléfono va escondido mientras se practica
    await medidas('mutación, otro tema');
    await captura('mutacion-otro-tema');
    const graves = errores.filter((t) => !t.includes('NS_BINDING_ABORTED') && !/data:/.test(t));
    ok(`${id}: consola sin errores`, graves.length === 0, graves.join(' | '));
    await ctx.close();
  });
}
// Laboratorio de Redes (interruptor entorno-redes-vm): los cuatro equipos en la máquina Linux de verdad. Los 40 retos los
// teclea tests/entornos/redes-vm; aquí se mira lo que la página enseña de ellos.
if (process.env.LENGUAJES === '1' && (partes === 1 || parte === 2)) {
  const sol = JSON.parse(readFileSync(new URL('../entornos/redes-vm/soluciones.json', import.meta.url)));
  for (const vista of vistas) recorridos.push(async () => {
    const id = `redes-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const captura = (n) => fotografiar(page, vista, `${OUT}${id}-${n}.png`);
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna Redes', correo: `${id}-${NAVEGADOR}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });
    await ir(page, BASE + '/rutas/redes');
    ok(`${id}: la ruta muestra 4 partes y 10 niveles sin elegir lenguaje`,
      (await page.locator('.parte-tarjeta').count()) === 4 && (await page.locator('.tarjeta-nivel').count()) === 10 && (await page.locator('#lenguaje').count()) === 0);
    await captura('ruta');

    const marco = page.frameLocator('#entorno');
    const aviso = marco.locator('#aviso');
    const listo = () => page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 90000 });
    const abrir = async (reto) => {
      await ir(page, `${BASE}/aula/redes/${reto}`);
      if (vista.isMobile) await page.click('#escribir');
      await listo();
    };
    const ver = async (v) => { await marco.locator(`#tab-${v}`).click(); };
    // Cada orden espera a que la consola termine: la página lo cuenta en el aviso o en el mapa.
    const teclear = async (t) => { await ver('terminal'); await marco.locator('.xterm-helper-textarea').focus(); await page.keyboard.type(t + '\n'); };
    const mapaDice = (t) => marco.locator('#mapa-estado', { hasText: t }).waitFor({ state: 'attached', timeout: 40000 }).then(() => true, () => false);
    const avisoDice = (t) => marco.locator('#aviso-titulo', { hasText: t }).waitFor({ state: 'attached', timeout: 40000 }).then(() => true, () => false);
    const medidas = async (donde) => {
      const fuera = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const dentro = await marco.locator(':root').evaluate((r) => r.scrollWidth - r.clientWidth);
      ok(`${id}: ${donde}: sin scroll horizontal`, fuera <= 0 && dentro <= 0, `${fuera}px, ${dentro}px`);
      if (!vista.isMobile) return;
      const bajos = await marco.locator('button').evaluateAll((bs) => bs.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent.trim()));
      ok(`${id}: ${donde}: todo lo que se pulsa mide 44 px`, bajos.length === 0, bajos.join(', '));
    };

    // Si la imagen no baja: se explica y se reintenta. No hay simulador que ofrecer.
    await page.route(/redes-vm\/imagen-.*estado\.zst/, (r) => r.fulfill({ status: 503, body: '' }));
    await ir(page, `${BASE}/aula/redes/RED-5.2.1`);
    if (vista.isMobile) await page.click('#escribir');
    await page.waitForSelector('#error-motor:not([hidden])', { timeout: 20000 });
    ok(`${id}: si el laboratorio no arranca, se explica y ofrece reintentar`, (await page.isDisabled('#comprobar')) && (await page.locator('#error-motor a, #error-motor button').count()) === 1);
    await captura('motor-error');
    await page.unroute(/redes-vm\/imagen-.*estado\.zst/);
    await page.click('#reintentar-motor');
    await listo();
    ok(`${id}: «Reintentar» arranca los cuatro equipos`, (await page.isHidden('#error-motor')) && (await page.isHidden('#estado-entorno')));

    // RED-5.2.1: sin NAT la respuesta no vuelve; con NAT, sí. El mapa lo dice a partir de las reglas de verdad.
    ok(`${id}: el mapa empieza sin NAT y la terminal dice cómo empezar`, (await mapaDice('Sin NAT')) && (await aviso.innerText()).includes('Todavía no has escrito nada.'));
    await page.waitForTimeout(1500);
    ok(`${id}: y lo sigue diciendo hasta que se escribe algo`, (await aviso.isVisible()) && (await aviso.innerText()).includes('Todavía no has escrito nada.'));
    const altura = await marco.locator('#pantalla').evaluate((e) => e.getBoundingClientRect().height);
    ok(`${id}: la terminal tiene sitio`, altura >= 150, `${altura}px`);
    const dibujo = await marco.locator('#dibujo').getAttribute('aria-label');
    ok(`${id}: el mapa se puede leer sin verlo`, /casa, 10\.10\.0\.2\/24.*router, 10\.10\.0\.1\/24 y 198\.51\.100\.2\/30, Sin NAT.*web, 203\.0\.113\.10\/24/.test(dibujo), dibujo);
    await medidas('al abrir');
    await captura('inicio');
    if (vista.isMobile) { await ver('mapa'); await medidas('mapa'); await captura('mapa'); }
    await teclear('ip netns exec casa ping -c 1 203.0.113.10');
    ok(`${id}: sin sudo lo explica`, await avisoDice('Falta sudo'), await aviso.innerText());
    await teclear(sol['RED-5.2.1'].bien[0]);
    ok(`${id}: el ping que no vuelve se explica`, await avisoDice('0 recibidos (100 % de pérdida)'), await aviso.innerText());
    await medidas('ping perdido');
    await captura('sin-nat');
    await teclear(sol['RED-5.2.1'].bien[1]);
    ok(`${id}: al añadir la regla, el mapa dice que hay NAT`, await mapaDice('NAT activo en router'));
    await teclear(sol['RED-5.2.1'].bien[2]);
    ok(`${id}: ahora el ping vuelve`, await avisoDice('3 paquetes enviados, 3 recibidos'), await aviso.innerText());
    await captura('con-nat');
    await page.click('#comprobar');
    await page.waitForSelector('#resultado:not([hidden])', { timeout: 60000 });
    ok(`${id}: RED-5.2.1 aprueba`, (await page.locator('#resultado.aula-resultado-exito').count()) === 1, (await page.textContent('#resultado')).slice(0, 200));
    await ver('reglas');
    ok(`${id}: Reglas enseña MASQUERADE con su contador`, /^[1-9]\d*\s[\s\S]*MASQUERADE/.test(await marco.locator('#p-reglas tbody tr').first().innerText()), await marco.locator('#p-reglas').innerText());
    await medidas('reglas');
    await captura('reglas');
    await marco.locator('#tab-reglas').press('ArrowLeft');
    ok(`${id}: las pestañas van con las flechas`, (await marco.locator('#p-rutas').isVisible()) && (await marco.locator('#p-rutas tbody tr').count()) >= 8);
    if (vista.isMobile) {
      if (await pestanaSeVe(id, 'Mapa', marco, marco.locator('#tab-mapa'), marco.locator('#mapa'))) ok(`${id}: la pestaña Mapa enseña el mapa`, true);
      // Al girar el teléfono el mapa va encima de la terminal; al volver, sigue en su pestaña. Girado, el taller queda por
      // debajo de la pantalla, y Chrome no le avisa del cambio hasta que se ve: se baja a él, como haría el alumno.
      const recto = page.viewportSize();
      const girarA = async (medida, selector) => {
        await page.setViewportSize(medida);
        await page.locator('#entorno').scrollIntoViewIfNeeded();
        return marco.locator(selector).waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
      };
      const girado = await girarA({ width: recto.height, height: recto.width }, '#taller[data-vista="terminal"] #mapa');
      const devuelta = await girarA(recto, '#taller[data-vista="mapa"] #mapa');
      ok(`${id}: girar el teléfono y volver no quita el mapa`, girado && devuelta, `girado: ${girado}, de vuelta: ${devuelta}`);
    }
    await marco.locator('#inspeccionar button', { hasText: 'web' }).click();
    ok(`${id}: al elegir un equipo solo salen sus rutas`, (await marco.locator('#p-rutas').isVisible()) && (await marco.locator('#p-rutas tbody th').allInnerTexts()).every((t) => t === 'web'));
    await captura('rutas-de-web');
    await recargar(page);
    if (vista.isMobile) await page.click('#escribir');
    await listo();
    ok(`${id}: al recargar sigue la regla que escribió`, await mapaDice('NAT activo en router'));

    // Si la ventana cambia de tamaño mientras responde (el teclado del teléfono), se sigue sabiendo cuándo terminó.
    const ventana = page.viewportSize();
    await teclear('sudo ip netns exec casa ping -c 2 10.10.0.1');
    await page.waitForTimeout(1500);
    await page.setViewportSize({ width: ventana.width, height: ventana.height - 120 });
    ok(`${id}: un cambio de tamaño no estorba`, await avisoDice('2 paquetes enviados, 2 recibidos'), await aviso.innerText());
    await page.setViewportSize(ventana);

    // Una orden que no termina se corta a los 15 s, y la terminal queda lista para la siguiente.
    await teclear('sudo ip netns exec casa ping 10.10.0.1');
    ok(`${id}: una orden sin fin se corta y se explica`, await avisoDice('Orden detenida a los 15 s'), await aviso.innerText());

    // RED-7.1.1: los paquetes de tcpdump salen uno por uno.
    await abrir('RED-7.1.1');
    await teclear(sol['RED-7.1.1'].bien[0]);
    await marco.locator('#tab-paquetes', { hasText: 'Paquetes (' }).waitFor({ timeout: 60000 }).catch(() => {});
    await ver('paquetes');
    ok(`${id}: cada paquete capturado sale en la lista`, (await marco.locator('#p-paquetes tbody tr').count()) === 6, await marco.locator('#p-paquetes').innerText());
    await marco.locator('#p-paquetes .ver').nth(1).click();
    ok(`${id}: el paquete elegido se explica`, (await marco.locator('.ficha h3').innerText()) === 'Paquete 2' && /Banderas/.test(await marco.locator('.ficha').innerText()) && (await marco.locator('.ver[aria-pressed=true]').count()) === 1);
    await medidas('paquetes');
    await captura('paquetes');
    await page.click('#comprobar');
    await page.waitForSelector('#resultado:not([hidden])', { timeout: 60000 });
    ok(`${id}: RED-7.1.1 aprueba con lo que se ve en la terminal`, (await page.locator('#resultado.aula-resultado-exito').count()) === 1, (await page.textContent('#resultado')).slice(0, 200));

    // RED-2.2.1: un cable recién encendido no se queda dibujado como apagado (Linux tarda hasta un segundo en decirlo).
    if (!vista.isMobile) {
      await abrir('RED-2.2.1');
      await teclear(sol['RED-2.2.1'].bien.join(' && '));
      const encendido = await marco.locator('#dibujo[aria-label*="10.30.0.2/24"]:not([aria-label*="Enlace apagado"])').waitFor({ state: 'attached', timeout: 40000 }).then(() => true, () => false);
      ok(`${id}: el cable recién encendido sale encendido en el mapa`, encendido, await marco.locator('#dibujo').getAttribute('aria-label'));
    }

    // RED-2.3.1: otros equipos, otro dibujo.
    await abrir('RED-2.3.1');
    ok(`${id}: el mapa dibuja los equipos de cada reto`, /^pc1, 10\.30\.0\.1\/24.*pc3.*switch/.test(await marco.locator('#dibujo').getAttribute('aria-label')), await marco.locator('#dibujo').getAttribute('aria-label'));
    if (vista.isMobile) await ver('mapa');
    await page.evaluate(() => document.getElementById('boton-tema').click()); // en el teléfono va escondido mientras se practica
    await medidas('tres equipos y un switch, otro tema');
    await captura('switch-otro-tema');
    const graves = errores.filter((t) => !t.includes('NS_BINDING_ABORTED') && !/503|data:/.test(t));
    ok(`${id}: consola sin errores`, graves.length === 0, graves.join(' | '));
    await ctx.close();
  });
}
// Laboratorio de Nube (interruptor entorno-nube-vm): pipeline, infraestructura y proxy en la máquina Linux de verdad. Los 40
// retos los teclea tests/entornos/nube-vm; aquí se mira lo que la página enseña de ellos.
if (process.env.LENGUAJES === '1' && (partes === 1 || parte === 1)) {
  for (const vista of vistas) recorridos.push(async () => {
    const id = `nube-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const captura = (n) => fotografiar(page, vista, `${OUT}${id}-${n}.png`);
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna Nube', correo: `${id}-${NAVEGADOR}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });
    await ir(page, BASE + '/rutas/nube');
    ok(`${id}: la ruta muestra 4 partes y 10 niveles`, (await page.locator('.parte-tarjeta').count()) === 4 && (await page.locator('.tarjeta-nivel').count()) === 10);
    await captura('ruta');

    const marco = page.frameLocator('#entorno');
    const aviso = marco.locator('#aviso');
    const listo = () => page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 90000 });
    const abrir = async (reto) => {
      await ir(page, `${BASE}/aula/nube/${reto}`);
      if (vista.isMobile) await page.click('#escribir');
      await listo();
    };
    const ver = async (v) => { await marco.locator(`#tab-${v}`).click(); };
    const teclear = async (t) => { await ver('terminal'); await marco.locator('.xterm-helper-textarea').focus(); await page.keyboard.type(t + '\n'); };
    const tableroDice = (t) => marco.locator('#tablero-estado', { hasText: t }).waitFor({ state: 'attached', timeout: 60000 }).then(() => true, () => false);
    const avisoDice = (t) => marco.locator('#aviso-titulo', { hasText: t }).waitFor({ state: 'attached', timeout: 60000 }).then(() => true, () => false);
    const comprobar = async (reto) => {
      await page.click('#comprobar');
      await page.waitForSelector('#resultado:not([hidden])', { timeout: 60000 });
      ok(`${id}: ${reto} aprueba`, (await page.locator('#resultado.aula-resultado-exito').count()) === 1, (await page.textContent('#resultado')).slice(0, 200));
    };
    const medidas = async (donde) => {
      const fuera = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const dentro = await marco.locator(':root').evaluate((r) => r.scrollWidth - r.clientWidth);
      ok(`${id}: ${donde}: sin scroll horizontal`, fuera <= 0 && dentro <= 0, `${fuera}px, ${dentro}px`);
      if (!vista.isMobile) return;
      const bajos = await marco.locator('button, select, input').evaluateAll((bs) => bs.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent.trim() || b.id));
      ok(`${id}: ${donde}: todo lo que se pulsa mide 44 px`, bajos.length === 0, bajos.join(', '));
    };

    // Si la imagen no baja: se explica y se reintenta.
    await page.route(/nube-vm\/imagen-.*estado\.zst/, (r) => r.fulfill({ status: 503, body: '' }));
    await ir(page, `${BASE}/aula/nube/NUBE-2.3.1`);
    if (vista.isMobile) await page.click('#escribir');
    await page.waitForSelector('#error-motor:not([hidden])', { timeout: 20000 });
    ok(`${id}: si el laboratorio no arranca, se explica y ofrece reintentar`, (await page.isDisabled('#comprobar')) && (await page.locator('#error-motor a, #error-motor button').count()) === 1);
    await page.unroute(/nube-vm\/imagen-.*estado\.zst/);
    await page.click('#reintentar-motor');
    await listo();

    // NUBE-2.3.1: rojo, arreglar en Archivos, verde.
    ok(`${id}: el tablero empieza sin correr`, (await tableroDice('Todavía sin correr')) && (await marco.locator('.etapa').count()) === 4);
    const altura = await marco.locator('#pantalla').evaluate((e) => e.getBoundingClientRect().height);
    ok(`${id}: la terminal tiene sitio`, altura >= 150, `${altura}px`);
    await medidas('al abrir');
    await teclear('nexus-ci run');
    ok(`${id}: el fallo detiene el pipeline y el tablero lo dice`, (await tableroDice('Detenido en «pruebas» (código 1)')) && (await avisoDice('La etapa 2 «pruebas» falló con código 1')), await aviso.innerText());
    ok(`${id}: las etapas que no corrieron salen omitidas`, (await marco.locator('.etapa[data-nivel=omitida]').count()) === 2);
    await captura('rojo');
    if (vista.isMobile) { await ver('tablero'); await medidas('tablero'); await captura('tablero'); }
    await marco.locator('.etapa', { hasText: 'pruebas' }).click();
    await marco.locator('.xterm-rows', { hasText: '== pruebas' }).waitFor({ timeout: 30000 }).catch(() => {});
    ok(`${id}: pulsar una etapa enseña su registro`, (await marco.locator('.xterm-rows').innerText()).includes('== pruebas'));
    await ver('archivos');
    await marco.locator('#cual').selectOption('envio.go');
    const texto = marco.locator('#texto');
    await marco.locator('#texto[data-de="envio.go"]').waitFor({ timeout: 20000 });
    await texto.fill((await texto.inputValue()).replace('total >= 100000', 'total >= 100000 || socio'));
    ok(`${id}: avisa de lo que falta guardar`, (await marco.locator('#archivo-estado').innerText()) === 'Sin guardar');
    await medidas('archivos');
    await captura('archivos');
    await marco.locator('#guardar-correr').click();
    ok(`${id}: «Guardar y correr» deja el pipeline en verde`, (await avisoDice('Pipeline en verde')) && (await tableroDice('En verde')), await aviso.innerText());
    await ver('artefactos');
    ok(`${id}: el artefacto sale con su suma`, /dist\/tienda\.tar\.gz[\s\S]*[0-9a-f]{64}/.test(await marco.locator('#p-artefactos').innerText()));
    await medidas('artefactos');
    await comprobar('NUBE-2.3.1');
    await recargar(page);
    if (vista.isMobile) await page.click('#escribir');
    await listo();
    ok(`${id}: al recargar sigue lo guardado en Archivos`, await tableroDice('En verde'));

    // NUBE-5.2.1: un archivo nuevo, y la infraestructura de verdad.
    await abrir('NUBE-5.2.1');
    await ver('archivos');
    ok(`${id}: propone crear infra.yml`, (await marco.locator('#nuevo').inputValue()) === 'infra.yml');
    await texto.fill('servicio: tienda-api\nversion: v1.4\nreplicas_min: 2\npuerto_proxy: 8080\nlimite_memoria_mb: 24\n');
    await marco.locator('#guardar').click();
    ok(`${id}: el plan sale en el tablero`, await tableroDice('3 cambios por aplicar'));
    if (vista.isMobile) { await ver('tablero'); await medidas('infraestructura'); }
    await captura('infra');
    await teclear('sudo nexus-iac apply');
    ok(`${id}: al aplicar no queda deriva`, await tableroDice('Sin deriva'));
    await comprobar('NUBE-5.2.1');

    // NUBE-8.3.1: el canary falla y se vuelve atrás.
    await abrir('NUBE-8.3.1');
    ok(`${id}: el tablero enseña el canary`, await tableroDice('Canary 90 / 10'));
    await teclear('nexus-trafico 100');
    // Lo normal son 2 errores. Si verde tarda más de un segundo en decir que está lista, el proxy le quita un momento su
    // parte y sale 1 (máquina lenta, 2027-01-01). Lo que no cambia: falla solo verde, y el aviso dice lo que contó la orden.
    const fallaron = await avisoDice(/^\d+ petici(ón falló|ones fallaron)$/), agotado = await tableroDice('Presupuesto de errores agotado');
    const cuentan = (await marco.locator('.xterm-rows').innerText()).replace(/\u00a0/g, ' ');
    const de = (lado) => Number((new RegExp(lado + ' v\\S+ +\\d+ +con error: (\\d+)').exec(cuentan) || [0, -1])[1]);
    ok(`${id}: los errores de verde agotan el presupuesto`, fallaron && agotado && de('azul') === 0 && de('verde') >= 1 && parseInt(await marco.locator('#aviso-titulo').innerText(), 10) === de('verde'),
      `${await aviso.innerText()} azul ${de('azul')}, verde ${de('verde')}`);
    await page.evaluate(() => document.getElementById('boton-tema').click()); // en el teléfono va escondido mientras se practica
    if (vista.isMobile) await ver('tablero');
    await medidas('tráfico, otro tema');
    await captura('canary-otro-tema');
    await teclear('sudo nexus-proxy volver');
    await marco.locator('.verde .peso', { hasText: /^0 %$/ }).waitFor({ state: 'attached', timeout: 60000 }).catch(() => {});
    await comprobar('NUBE-8.3.1');
    const graves = errores.filter((t) => !t.includes('NS_BINDING_ABORTED') && !/503|data:/.test(t));
    ok(`${id}: consola sin errores`, graves.length === 0, graves.join(' | '));
    await ctx.close();
  });
}
// Laboratorio de IA (interruptor entorno-ia): Python de verdad y un modelo simulado. Los 40 retos los corrige
// tests/entornos/ia; aquí se mira lo que la página enseña. Va en la mitad que termina antes: en Chrome la segunda y en
// los otros navegadores la primera.
if (process.env.LENGUAJES === '1' && (partes === 1 || parte === (NAVEGADOR === 'chromium' ? 2 : 1))) {
  const sol = JSON.parse(readFileSync(new URL('../entornos/ia/soluciones.json', import.meta.url)));
  for (const vista of vistas) recorridos.push(async () => {
    const id = `ia-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const captura = (n) => fotografiar(page, vista, `${OUT}${id}-${n}.png`);
    await ctx.request.post(BASE + '/crear-cuenta', {
      form: { nombre: 'Alumna IA', correo: `${id}-${NAVEGADOR}-${Date.now()}@prueba.com`, clave: 'una frase larga para probar' },
      maxRedirects: 0,
    });
    await ir(page, BASE + '/rutas/ia');
    ok(`${id}: la ruta muestra 4 partes y 10 niveles`, (await page.locator('.parte-tarjeta').count()) === 4 && (await page.locator('.tarjeta-nivel').count()) === 10);
    await captura('ruta');

    const marco = page.frameLocator('#entorno');
    const editor = marco.locator('#codigo');
    const cuerpo = marco.locator('#res-cuerpo');
    const pestana = (n) => marco.locator('#res-pestanas button', { hasText: n }).click();
    const abrir = async (reto) => {
      await ir(page, `${BASE}/aula/ia/${reto}`);
      await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
      if (vista.isMobile) await page.click('#escribir');
      await tallerDibujado(page);
      await editor.waitFor({ state: 'visible' });
    };
    const verCodigo = async () => { if (vista.isMobile) await pestanaSeVe(id, 'Código', marco, marco.locator('#vista-codigo'), editor); };
    const resolver = async (reto) => { await verCodigo(); await escribir(editor, Object.values(sol[reto].bien)[0]); };
    // Espera a que termine: el panel dice cómo acabó.
    const acaba = (texto) => marco.locator('#etiquetas .pastilla', { hasText: texto }).waitFor({ timeout: 90000 });
    const medidas = async (donde) => {
      const fuera = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const dentro = await marco.locator(':root').evaluate((r) => Math.max(r.scrollWidth - r.clientWidth, r.querySelector('#res-cuerpo').scrollWidth - r.querySelector('#res-cuerpo').clientWidth));
      ok(`${id}: ${donde}: sin scroll horizontal`, fuera <= 0 && dentro <= 0, `${fuera}px, ${dentro}px`);
      const alto = await marco.locator(':root').evaluate((r) => [r.querySelector('#editor'), r.querySelector('#res-cuerpo')].map((e) => Math.round(e.getBoundingClientRect().height)));
      ok(`${id}: ${donde}: los paneles tienen sitio`, vista.isMobile ? Math.max(...alto) >= 150 : Math.min(...alto) >= 150, alto.join(' y '));
      if (!vista.isMobile) return;
      const bajos = await marco.locator('button, summary').evaluateAll((bs) => bs.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent.trim()));
      ok(`${id}: ${donde}: todo lo que se pulsa mide 44 px`, bajos.length === 0, bajos.join(', '));
    };

    // IA-3.2.1: gana el documento equivocado, se ajustan los pesos y sale la cita.
    await abrir('IA-3.2.1');
    const archivos = (await marco.locator('#archivos button').allInnerTexts()).map((x) => x.replace(/\s+/g, ''));
    ok(`${id}: abre con el archivo que se escribe y enseña las respuestas del modelo`, archivos[0] === 'rag.pyEditable' && archivos[1] === 'probar.pySololectura' && archivos.includes('respuestas.pySololectura') && (await editor.isEditable()), archivos.join('|'));
    ok(`${id}: dice que no hay un modelo de lenguaje real`, (await marco.locator('#etiquetas').textContent()).includes('Modelo simulado') && (await cuerpo.textContent()).includes('no hay un modelo de lenguaje real'));
    await medidas('sin ejecutar');
    await captura('sin-ejecutar');
    await page.click('#ejecutar');
    await marco.locator('.carga, .flujo').first().waitFor({ timeout: 20000 });
    if (await marco.locator('.carga').isVisible()) await captura('carga');
    await acaba('Terminó');
    const flujo = (await marco.locator('.flujo').innerText()).replace(/\s+/g, ' ');
    ok(`${id}: el recorrido dice que ganó DOC-01 y que falta la cita`, /DOC-01 primero/.test(flujo) && /Sin cita/.test(flujo), flujo);
    ok(`${id}: la respuesta avisa de que estaba escrita de antemano`, (await marco.locator('.respuesta').innerText()).includes('Escrita de antemano'));
    await medidas('sin cita');
    await captura('sin-cita');
    await pestana('Fragmentos');
    ok(`${id}: la tabla enseña los cinco documentos y el elegido`, (await marco.locator('.tabla tbody tr').count()) === 5 && (await marco.locator('.tabla tbody tr', { hasText: 'Elegido' }).innerText()).includes('DOC-01'));
    await medidas('fragmentos');
    await captura('fragmentos');
    await pestana('Tokens');
    ok(`${id}: el presupuesto dice que cabe`, (await cuerpo.innerText()).includes('Cabe') && (await marco.locator('.parte').count()) === 5);
    await captura('tokens');
    if (vista.isMobile) {
      await verCodigo();
      ok(`${id}: en Código, una tira resume el resultado`, (await marco.locator('#tira').innerText()).includes('El programa terminó'));
    }
    await resolver('IA-3.2.1');
    await page.click('#comprobar');
    await page.locator('#resultado.aula-resultado-exito').waitFor({ timeout: 60000 });
    ok(`${id}: IA-3.2.1 aprueba con sus tres comprobaciones`, (await marco.locator('.tarjeta.bien').count()) === 3);
    await pestana('Salida');
    ok(`${id}: la respuesta sale con su cita`, /Cita DOC-04/.test(await marco.locator('.flujo').innerText()));
    await captura('aprobado');

    // Errores: una comprobación que no se cumple, un error de Python y un bucle que no termina.
    await abrir('IA-5.3.1');
    await page.click('#comprobar');
    await acaba('Todavía no');
    ok(`${id}: lo que falta se explica`, (await marco.locator('.tarjeta.mal').innerText()).includes('Cortado:') && (await page.locator('#resultado.aula-resultado-error').count()) === 1);
    await medidas('todavía no');
    await captura('todavia-no');
    await pestana('Pasos');
    ok(`${id}: los pasos repetidos se ven, con un tope`, (await marco.locator('.tarjeta').count()) === 12 && /Y \d+ más/.test(await cuerpo.innerText()));
    await verCodigo();
    await escribir(editor, 'def agente(modelo, herramientas, pregunta):\n    return pregunta + 1\n');
    await page.click('#ejecutar');
    await acaba('Se detuvo');
    await marco.locator('.ir-linea').click();
    ok(`${id}: «Ir a la línea» lleva al error`, (await marco.locator('#numeros .con-error').innerText()) === '2' && (await editor.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))).includes('pregunta + 1'));
    const sinFin = 'def agente(modelo, herramientas, pregunta):\n    while True:\n        pass\n';
    await escribir(editor, sinFin);
    await page.click('#ejecutar');
    await cuerpo.getByText('Se cortó a los 10 segundos').waitFor({ timeout: 40000 });
    await verCodigo();
    ok(`${id}: un bucle sin fin se corta sin borrar el código`, (await editor.inputValue()) === sinFin);
    await recargar(page);
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
    if (vista.isMobile) await page.click('#escribir');
    ok(`${id}: al recargar sigue lo escrito`, (await editor.inputValue()) === sinFin);

    // MCP, permisos y evaluaciones: cada cosa en su pestaña.
    await abrir('IA-7.3.1');
    await resolver('IA-7.3.1');
    await page.click('#ejecutar');
    await acaba('Terminó');
    ok(`${id}: el recorrido de MCP acaba en el código de error`, /error -32602/.test(await marco.locator('.flujo').innerText()));
    await pestana('Mensajes MCP');
    const mensajes = await marco.locator('.mensaje summary').allInnerTexts();
    ok(`${id}: los cuatro mensajes, con las dos clases de error`, mensajes.length === 4 && /result/.test(mensajes[0]) && /isError/.test(mensajes[1]) && /-32602/.test(mensajes[3]) && (await marco.locator('.mensaje[open] pre').first().innerText()).includes('"jsonrpc": "2.0"'), mensajes.join('|'));
    await medidas('mensajes MCP');
    await captura('mcp');
    await abrir('IA-8.3.1');
    await resolver('IA-8.3.1');
    await page.click('#ejecutar');
    await acaba('Terminó');
    await pestana('Permisos');
    ok(`${id}: los permisos dicen qué pasa y qué no`, (await marco.locator('.tarjeta.bien').count()) === 2 && (await marco.locator('.tarjeta.mal').count()) === 1);
    await captura('permisos');
    await abrir('IA-10.4.1');
    await page.click('#ejecutar');
    await acaba('Terminó');
    await pestana('Evaluaciones');
    ok(`${id}: el proyecto final empieza con dos de cinco`, (await marco.locator('.tabla caption').innerText()).includes('2 de 5 pasan') && (await marco.locator('.tabla tbody tr').count()) === 5);
    await medidas('evaluaciones');
    await captura('evaluaciones');
    await resolver('IA-10.4.1');
    await page.click('#comprobar');
    await page.locator('#resultado.aula-resultado-exito').waitFor({ timeout: 60000 });
    await pestana('Evaluaciones');
    ok(`${id}: IA-10.4.1 aprueba con las cinco en verde`, (await marco.locator('.tabla caption').innerText()).includes('5 de 5 pasan'));

    if (!vista.isMobile) {
      // Sin conexión: avisa, ofrece reintentar y el código no se pierde.
      await ctx.route('**/entornos/ia/motor.py', (r) => r.abort());
      const sinRed = await ctx.newPage();
      await ir(sinRed, `${BASE}/aula/ia/IA-1.1.1`);
      await sinRed.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 });
      const m2 = sinRed.frameLocator('#entorno');
      await sinRed.click('#ejecutar');
      const aviso = await m2.locator('.reintentar').waitFor({ timeout: 60000 }).then(() => true, () => false);
      ok(`${id}: si no baja, ofrece reintentar`, aviso && (await sinRed.evaluate(() => !document.getElementById('ejecutar').disabled)));
      await ctx.unroute('**/entornos/ia/motor.py');
      if (aviso) {
        await m2.locator('.reintentar').click();
        ok(`${id}: al reintentar, el programa corre`, await m2.locator('.consola').waitFor({ timeout: 90000 }).then(() => true, () => false));
      }
      await sinRed.close();
    }

    await page.evaluate(() => document.getElementById('boton-tema').click()); // en el teléfono va escondido mientras se practica
    await medidas('evaluaciones, otro tema');
    await captura('evaluaciones-otro-tema');
    const graves = errores.filter((t) => !t.includes('NS_BINDING_ABORTED') && !/data:/.test(t));
    ok(`${id}: consola sin errores`, graves.length === 0, graves.join(' | '));
    await ctx.close();
  });
}
for (const lenguaje of process.env.LENGUAJES === '1' ? submodulos.filter((_, i) => partes === 1 || (i % 4 === 0) === (parte === 1)) : []) {
  const leer = (ruta) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
  const soluciones = leer(`../entornos/programacion/${lenguaje.carpeta}/soluciones.json`);
  const niveles = [lenguaje.nivel, ...(lenguaje.mas || [])];
  const retos = niveles.flatMap((n) => leer(`../../internal/contenido/programacion/${n}.json`).retos);
  for (const vista of vistas) recorridos[lenguaje.id === 'ts' ? 'unshift' : 'push'](async () => {
    const ctx = await browser.newContext({ ...opciones(vista), colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const id = `${lenguaje.carpeta}-${vista.nombre}`;
    const sinDesborde = async (donde) => {
      const px = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
    };
    const resolver = async (codigo) => {
      if (vista.viewport.width < 900) await page.click('#escribir');
      await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 30000 });
      await escribir(page.frameLocator('#entorno').locator('textarea'), codigo);
      await page.click('#comprobar');
    };
    await ir(page, BASE + '/crear-cuenta');
    await page.fill('#nombre', 'Ana');
    await page.fill('#correo', `${lenguaje.carpeta}-${vista.nombre}-${Date.now()}@correo.com`);
    await page.fill('#clave', 'una frase larga');
    await page.click('button[type=submit]');
    await esperarURL(page, '**/inicio**');
    await ir(page, BASE + '/rutas/programacion');
    ok(`${id}: se puede escoger entre todos los lenguajes`, (await page.locator('.lenguaje-nombre').allTextContents()).join() === ['Python', 'JavaScript', ...submodulos.map((l) => l.nombre)].join());
    await page.check(`.lenguaje-opcion input[value=${lenguaje.id}]`);
    ok(`${id}: el botón dice «Empezar con ${lenguaje.nombre}»`, (await page.innerText('.lenguaje-confirmar .boton')).replace(/\s+/g, ' ').includes(`Empezar con ${lenguaje.nombre}`));
    await sinDesborde('la elección');
    await page.screenshot({ path: `${OUT}${id}-elegir.png`, fullPage: true });
    await page.check('.lenguaje-opcion input[value=js]');
    await page.click('.lenguaje-confirmar .boton');
    await esperarURL(page, '**/LOG-1.1.1');
    await resolver('console.log("Hola, soy Ana");\n');
    await page.waitForSelector('.aula-resultado-exito', { timeout: 30000 });
    await page.waitForFunction(() => document.getElementById('xp').textContent === '10');
    if (lenguaje.id === 'asm') await pruebaSinFin(page, id, resolver);

    await ir(page, BASE + '/cuenta');
    await sinDesborde('Mi cuenta');
    await page.locator('#lenguaje').screenshot({ path: `${OUT}${id}-cuenta.png` });
    await page.click(`#lenguaje button[value=${lenguaje.id}]`);
    await esperarURL(page, `**/${retos[0].id}`);
    ok(`${id}: Mi cuenta lleva al primer reto de ${lenguaje.nombre}`, (await page.textContent('.ide-pestana')) === lenguaje.archivo);
    await resolver(soluciones[retos[0].id].mal[lenguaje.error]);
    await page.waitForSelector('.aula-resultado-error');
    ok(`${id}: un error típico se explica`, (await page.innerText('#resultado')).trim().length > 40);
    await sinDesborde('el aula');
    await page.screenshot({ path: `${OUT}${id}-error.png` });
    if (lenguaje.id === 'asm') await pruebasYRegistros(page, id, resolver, sinDesborde);
    if (lenguaje.id === 'ts') {
      const editor = page.frameLocator('#entorno');
      await escribir(editor.locator('textarea'), "const edad: number = 'x';\nconsole.log(edad);\n");
      await editor.locator('textarea').blur();
      const aviso = editor.locator('#aviso-codigo:visible', { hasText: '(number)' });
      ok(`${id}: avisa del tipo equivocado sin pulsar nada`, await aviso.waitFor({ timeout: 15000 }).then(() => true, () => false));
    }
    const fallan = [];
    for (const reto of retos) {
      await ir(page, `${BASE}/aula/programacion/${reto.id}`);
      await resolver(soluciones[reto.id].solucion);
      await page.waitForSelector('.aula-resultado-exito', { timeout: 10000 }).catch(() => fallan.push(reto.id));
      if (lenguaje.lateral && lenguaje.lateral[0] === reto.id) {
        const columna = (await page.frameLocator('#entorno').locator('#lateral').textContent()).trim();
        ok(`${id}: al lado de cada línea sale lo que deja`, columna === lenguaje.lateral[1], JSON.stringify(columna));
      }
    }
    ok(`${id}: los ${retos.length} retos aprueban con su solución`, fallan.length === 0, fallan.join());
    await page.waitForFunction((n) => document.getElementById('xp').textContent === n, String(retos.length * 10 + 10), { timeout: 5000 }).catch(() => {});
    await page.screenshot({ path: `${OUT}${id}-acierto.png` });
    await ir(page, BASE + '/rutas/programacion');
    ok(`${id}: la ruta muestra solo lo suyo de ${lenguaje.nombre}`, (await page.locator('.tarjeta-nivel').count()) === niveles.length &&
      (await page.innerText('main')).includes(`Aprendes con ${lenguaje.nombre}`));
    await sinDesborde('la ruta');
    await page.screenshot({ path: `${OUT}${id}-ruta.png`, fullPage: true });

    await ir(page, BASE + '/cuenta');
    ok(`${id}: con un reto de JavaScript hecho, vuelve a JavaScript y no a Python`, (await page.locator('#lenguaje button[value=js]').count()) === 1 &&
      (await page.locator('#lenguaje button[value=py]').count()) === 0);
    await page.click('#lenguaje button[value=js]');
    await esperarURL(page, '**/LOG-1.1.2');
    await ir(page, BASE + '/rutas/programacion');
    ok(`${id}: su avance en JavaScript sigue igual`, (await page.innerText('main')).includes('1 de 228 retos') && (await page.locator('.tarjeta-nivel').count()) === 19);
    ok(`${id}: consola sin errores`, errores.filter((t) => !t.includes('NS_BINDING_ABORTED')).length === 0, errores.join(' | '));
    await ctx.close();
  });
}
// Como un estudiante: se teclea la respuesta de la guía, tecla a tecla (Enter y espacios incluidos), en el aula
// de verdad, en escritorio y en el teléfono. Son los retos que fallaban al copiar la guía tal cual (PR 219).
if (process.env.LENGUAJES === '1') {
  const leerQA = (ruta) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
  const retoQA = (archivo, id) => leerQA(archivo).retos.find((r) => r.id === id);
  const enComillas = (pista) => [...pista.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  const casosQA = [];
  // Python: un reto por nivel de los que tenían bloques que vuelven atrás (if/else, funciones, ciclos).
  for (const id of ['LOG-1.4.2', 'LOG-2.3.3', 'LOG-3.3.2', 'LOG-4.3.2', 'LOG-5.3.1', 'LOG-6.3.1', 'LOG-7.3.1', 'LOG-8.3.1', 'LOG-9.3.1',
    'LOG-10.3.1', 'LOG-13.3.1', 'LOG-14.3.3', 'LOG-15.2.3', 'LOG-16.3.1', 'LOG-17.3.1', 'LOG-18.3.1', 'LOG-19.3.2']) {
    const nivel = id.split('.')[0];
    casosQA.push({ id, url: `/aula/programacion/${id}`, python: true, codigo: leerQA(`../entornos/programacion/soluciones-${nivel}.json`)[id].py });
  }
  casosQA.push({ id: 'SEG-20.3.2', url: '/aula/seguridad/SEG-20.3.2', python: true, codigo: leerQA('../entornos/programacion/soluciones-SEG-20.json')['SEG-20.3.2'].py });
  casosQA.push({ id: 'SEO-10.4.3', url: '/aula/seo/SEO-10.4.3', python: true, codigo: leerQA('../entornos/programacion/soluciones-SEO-10.json')['SEO-10.4.3'].py });
  // Terminales: las órdenes que da la pista, una por una con Enter.
  for (const n of [2, 7, 16]) {
    const id = `SEG-${n}.4.1`;
    casosQA.push({ id, url: `/aula/seguridad/${id}`, terminal: '#editor-seguridad', ordenes: enComillas(retoQA(`../../internal/contenido/seguridad/SEG-${n}.json`, id).pista) });
  }
  casosQA.push({ id: 'LIN-15.4.1', url: '/aula/linux/LIN-15.4.1', terminal: '#editor-linux',
    ordenes: ['journalctl -u nexus', 'chmod 600 config/app.conf', 'sudo systemctl start nexus', 'sudo systemctl enable nexus'] });
  casosQA.push({ id: 'GIT-10.3.2', url: '/aula/git/GIT-10.3.2', terminal: '#editor-git',
    ordenes: ['git merge main', 'echo "# Proyecto NEXUS" > README.md', 'echo "Envío desde 7" >> README.md', 'echo "const envio = 7;" > precios.js',
      'echo "const iva = 0.19;" >> precios.js', 'git add .', 'git commit -m "Une main en el carrito"'] });
  // SQL y NoSQL: se borra la consulta que trae el editor y se escribe la de la pista.
  for (const [archivo, id, editor] of [['SQL-4', 'SQL-4.2.1', '#editor-sql'], ['SQL-8', 'SQL-8.3.1', '#editor-sql'], ['NOSQL-3', 'NOSQL-3.2.1', '#editor-nosql']]) {
    casosQA.push({ id, url: `/aula/datos/${id}`, editor, codigo: enComillas(retoQA(`../../internal/contenido/datos/${archivo}.json`, id).pista)[0] });
  }
  for (const vista of vistas) recorridos.push(async () => {
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const nombre = `guias-${vista.nombre}`;
    await ir(page, BASE + '/crear-cuenta');
    await page.fill('#nombre', 'Ana');
    await page.fill('#correo', `${nombre}-${parte}-${Date.now()}@correo.com`);
    await page.fill('#clave', 'una frase larga');
    await page.click('button[type=submit]');
    await esperarURL(page, '**/inicio**');
    await ir(page, BASE + '/rutas/programacion');
    await page.check('.lenguaje-opcion input[value=py]');
    await page.click('.lenguaje-confirmar .boton');
    await esperarURL(page, '**/LOG-1.1.1');
    const fallan = [];
    for (const [i, c] of casosQA.entries()) {
      if (i % partes !== parte - 1) continue;
      await ir(page, BASE + c.url);
      if (vista.viewport.width < 900) await page.click('#escribir');
      await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 30000 });
      const marco = page.frameLocator('#entorno');
      if (c.terminal) {
        const entrada = marco.locator(c.terminal);
        for (const orden of c.ordenes) { await entrada.pressSequentially(orden); await entrada.press('Enter'); }
      } else {
        const editor = marco.locator(c.python ? 'textarea[aria-label="Tu código en Python"]' : c.editor);
        await escribir(editor, '');
        // Como en el ejemplo: con sus espacios y un Enter por línea. Tras el primer Enter se pierde el foco y se
        // vuelve, como al cambiar de aplicación: no debe quedar el doble de sangría.
        const corte = c.python ? c.codigo.indexOf('\n') + 1 : 0;
        if (corte) {
          await editor.pressSequentially(c.codigo.slice(0, corte));
          await editor.evaluate((x) => { x.blur(); x.focus(); });
        }
        await editor.pressSequentially(c.codigo.slice(corte));
        const quedo = await editor.inputValue();
        if (c.python && quedo !== c.codigo) { fallan.push(`${c.id} (quedó otro texto: ${JSON.stringify(quedo)})`); continue; }
      }
      await page.click('#comprobar');
      const bien = await page.waitForSelector('.aula-resultado-exito', { timeout: c.python ? 90000 : 15000 }).then(() => true, () => false);
      if (!bien) fallan.push(`${c.id}: ${(await page.innerText('#resultado').catch(() => '')).trim().slice(0, 120)}`);
    }
    ok(`${nombre}: los retos que fallaban aprueban tecleando la guía tal cual`, fallan.length === 0, fallan.join(' | '));
    await ctx.close();
  });
}
await Promise.all([1, 2, 3].map(async () => { while (recorridos.length) await recorridos.shift()(); }));

// Con los archivos de los submódulos caídos, JavaScript sigue funcionando igual.
if (process.env.LENGUAJES === '1' && process.env.PRUEBA === '1') {
  // Un servidor intermedio corta de verdad esos archivos. No se usa ctx.route: con el robot
  // interceptando peticiones, en WebKit la comprobación no terminó en 30 s (CI); con los archivos cortados
  // de verdad, WebKitGTK aprueba el reto.
  let cortados = 0;
  const intermedio = createServer((pide, da) => {
    if (pide.url.includes('/lenguajes/')) { cortados++; da.socket.destroy(); return; }
    const u = new URL(BASE);
    const alServidor = pedirHTTP({ hostname: u.hostname, port: u.port, path: pide.url, method: pide.method, headers: pide.headers }, (r) => {
      da.writeHead(r.statusCode, r.headers);
      r.pipe(da);
    });
    alServidor.on('error', () => da.destroy());
    pide.pipe(alServidor);
  });
  await new Promise((listo) => intermedio.listen(0, '127.0.0.1', listo));
  const ctx = await browser.newContext(opciones(vistas[0]));
  const page = await ctx.newPage();
  await ir(page, `http://127.0.0.1:${intermedio.address().port}/rutas/programacion?probar=1`);
  await page.check('.lenguaje-opcion input[value=js]');
  await page.click('.lenguaje-confirmar .boton');
  await esperarURL(page, '**/LOG-1.1.1');
  await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 30000 });
  await escribir(page.frameLocator('#entorno').locator('textarea'), 'console.log("Hola, soy Ana");\n');
  await page.click('#comprobar');
  await page.waitForSelector('.aula-resultado-exito', { timeout: 30000 }).catch(() => {});
  ok('submódulos: si los demás fallan, JavaScript sigue funcionando', cortados > 0 && (await page.locator('.aula-resultado-exito').count()) === 1, `${cortados} archivos cortados`);
  await ctx.close();
  intermedio.close();
  intermedio.closeAllConnections();
}

// Guía rápida: se busca mientras se escribe, se copia una ficha y nada se desborda.
if (process.env.GUIA === '1') {
  await Promise.all(vistas.map(async (vista) => {
    const id = `guia-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    if (NAVEGADOR === 'chromium') await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await page.request.post(`${BASE}/crear-cuenta`, { form: { nombre: 'Ana', correo: `${id}-${NAVEGADOR}-${Date.now()}@ejemplo.com`, clave: 'una frase larga' }, headers: { Origin: BASE }, maxRedirects: 0 });
    await ir(page, BASE + '/inicio');
    await page.click(vista.isMobile ? '.pie a[href="/guia"]' : '.cabecera-nav a[href="/guia"]');
    await esperarURL(page, '**/guia');
    ok(`${id}: abre con fichas`, (await page.locator('.guia-ficha').count()) > 5);
    if (vista.isMobile) await page.selectOption('#guia-de', 'sql'); else await page.click('#guia-temas a[href="/guia?de=sql"]');
    await esperarURL(page, '**/guia?de=sql');
    ok(`${id}: cambia de tema`, (await page.textContent('#guia-cuenta')).endsWith('de SQL') && (await page.getAttribute('#guia-practicar', 'href')) === '/rutas/datos');
    await page.fill('#guia-q', 'docker PS');
    await page.waitForFunction(() => document.getElementById('guia-cuenta').textContent.includes('docker PS'));
    ok(`${id}: encuentra fichas de otra ruta y sigue el foco en el buscador`, (await page.textContent('.guia-ficha code')).includes('docker ps') && (await foco(page, 'guia-q')));
    if (NAVEGADOR === 'chromium') {
      await page.click('.guia-copiar');
      await page.waitForSelector('.guia-copiar[data-hecho="si"]');
      ok(`${id}: copia la ficha`, (await page.evaluate(() => navigator.clipboard.readText())) === (await page.textContent('.guia-ficha code')));
    }
    await page.fill('#guia-q', 'zzz');
    await page.waitForSelector('.guia-vacio');
    await page.click('.guia-sugerencia');
    await cargada(page);
    ok(`${id}: sin resultados sugiere una búsqueda que sí los tiene`, (await page.locator('.guia-ficha').count()) > 0);
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
    await page.screenshot({ path: `${OUT}${id}.png` });
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }));
}

// Catálogo de Bases de datos: se elige un motor, el aula es solo de ese motor y se cambia desde Mi cuenta.
// Va en un servidor aparte (CATALOGO es su dirección), porque con él /rutas/datos ya no tiene partes.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  await Promise.all(vistas.map(async (vista) => {
    const id = `catalogo-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !estiloDeCaptura(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await page.request.post(`${OTRO}/crear-cuenta`, { form: { nombre: 'Ana', correo: `${id}-${NAVEGADOR}-${Date.now()}@ejemplo.com`, clave: 'una frase larga' }, headers: { Origin: OTRO }, maxRedirects: 0 });
    // Aquí hay rutas cerradas: sus tarjetas en la portada son iguales a las abiertas.
    await ir(page, OTRO + '/');
    const tarjetas = await page.locator('.rutas-ocho > .ruta-mini').evaluateAll((ts) => ts.map((t) => ({ fila: Math.round(t.getBoundingClientRect().top), etiqueta: t.querySelector('.ruta-pildora').getBoundingClientRect().height })));
    const porFila = tarjetas.filter((t) => t.fila === tarjetas[0].fila).length;
    ok(`${id}: la portada reparte las 12 rutas`, tarjetas.length === 12 && porFila === (vista.isMobile ? 1 : 4) && tarjetas.every((t) => t.etiqueta < 32), JSON.stringify({ porFila, etiquetas: tarjetas.map((t) => Math.round(t.etiqueta)) }));
    await ir(page, OTRO + '/rutas/datos');
    ok(`${id}: ofrece los 5 motores`, (await page.locator('.lenguaje-opcion').count()) === 5);
    await page.click('.lenguaje-opcion:has(input[value="my"])');
    ok(`${id}: el botón dice el motor elegido`, (await page.innerText('.lenguaje-form button[type=submit]')).includes('MySQL'));
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
    await page.screenshot({ path: `${OUT}${id}.png`, fullPage: true });
    await page.click('.lenguaje-form button[type=submit]');
    await esperarURL(page, '**/aula/datos/SQL-1.1.1');
    const consola = page.frameLocator('iframe');
    await consola.locator('#motor-fijo:not([hidden])').waitFor({ state: 'attached' });
    ok(`${id}: la consola queda en MySQL y no deja cambiarlo`, (await consola.locator('#motor-fijo').textContent()) === 'MySQL' && (await consola.locator('.motores').getAttribute('hidden')) !== null);
    await ir(page, OTRO + '/cuenta');
    await page.click('#motor button[value="redis"]');
    await esperarURL(page, '**/aula/datos/REDIS-1.1.1');
    await ir(page, OTRO + '/rutas/datos');
    ok(`${id}: Mi cuenta cambia de motor`, (await page.textContent('.ruta-lenguaje-actual')) === 'Practicas con Redis');
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }));
}

// Retos de varios archivos: el servidor del catálogo es también el que los tiene encendidos.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  const soluciones = JSON.parse(readFileSync(new URL('../entornos/programacion/soluciones-LOG-20.json', import.meta.url), 'utf8'))['LOG-20.2.3'];
  await Promise.all(vistas.map(async (vista, i) => {
    const lang = i % 2 ? 'js' : 'py';
    const id = `archivos-${lang}-${vista.nombre}`;
    const telefono = vista.viewport.width < 900;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    await page.request.post(`${OTRO}/crear-cuenta`, { form: { nombre: 'Ana', correo: `${id}-${NAVEGADOR}-${Date.now()}@ejemplo.com`, clave: 'una frase larga' }, headers: { Origin: OTRO }, maxRedirects: 0 });
    await ir(page, OTRO + '/rutas/programacion');
    await page.check(`.lenguaje-opcion input[value=${lang}]`);
    await page.click('.lenguaje-confirmar .boton');
    await esperarURL(page, '**/LOG-1.1.1');
    await ir(page, OTRO + '/rutas/programacion');
    const partes = await page.locator('.parte-tarjeta input').count();
    let vistas7 = 0;
    for (let n = 1; n <= partes; n++) {
      await page.locator(`#ver-parte-${n}`).check({ force: true });
      if (await page.locator(`#parte-${n}`).isVisible()) vistas7 += 1;
    }
    ok(`${id}: las 7 partes de la ruta se pueden ver`, partes === 7 && vistas7 === 7, `${vistas7} de ${partes}`);
    const editor = page.frameLocator('#entorno').locator('textarea');
    const caja = `caja.${lang}`;
    const abrirReto = async () => {
      await ir(page, OTRO + '/aula/programacion/LOG-20.2.3');
      if (telefono) await page.click('#escribir');
      await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 30000 });
    };
    // Al cambiar de pestaña el editor recibe un mensaje: se espera a que enseñe ese archivo.
    const pestana = async (nombre, tiene) => {
      await page.click(`.ide-pestana[data-archivo="${nombre}"]`);
      for (let n = 0; n < 50 && !(await editor.inputValue()).includes(tiene); n++) await page.waitForTimeout(100);
      return (await editor.inputValue()).includes(tiene);
    };
    await abrirReto();
    ok(`${id}: tres pestañas`, (await page.locator('.ide-pestana').count()) === 3);
    await escribir(editor, soluciones[lang].main);
    ok(`${id}: abre el otro archivo`, await pestana(caja, 'Suma precio'));
    await escribir(editor, 'x = preci\n');
    await page.click('#comprobar');
    await page.waitForSelector('.aula-resultado-error', { timeout: 60000 });
    ok(`${id}: el error dice de qué archivo es`, (await page.innerText('.aula-resultado-titulo')).includes(`línea 1 de ${caja}`), await page.innerText('.aula-resultado-titulo'));
    ok(`${id}: los datos son de solo lectura`, await pestana('precios.json', '"pan"') && !(await editor.isEditable()));
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${id}: sin scroll horizontal`, desborde <= 0, `${desborde}px`);
    await page.locator('.error-acciones button').first().click();
    ok(`${id}: «Ir a la línea» abre ese archivo`, (await page.innerText('.ide-pestana[aria-pressed=true]')).includes(caja) && await pestana(caja, 'preci'));
    await escribir(editor, soluciones[lang][caja]);
    await page.click('#comprobar');
    await page.waitForSelector('.aula-resultado-exito', { timeout: 60000 });
    ok(`${id}: aprueba con el programa repartido en archivos`, true);
    await abrirReto();
    ok(`${id}: al volver, cada archivo sigue como estaba`, (await editor.inputValue()) === soluciones[lang].main && await pestana(caja, 'unidades'));
    if (telefono) await page.click('.tarea-plegable summary');
    await page.locator('[data-reiniciar]:visible').first().click();
    await page.click('.confirmar-si');
    await page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.includes('LOG-20')));
    ok(`${id}: restaurar devuelve todos los archivos`, await pestana('', 'compra') && !(await editor.inputValue()).includes('cobrar(') && await pestana(caja, 'Suma precio'));
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }));
}

// Niveles en orden con candado. El administrador lo pone en el servidor del catálogo y lo quita al terminar.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  const jefe = await browser.newContext(opciones(vistas[0]));
  const panel = await jefe.newPage();
  await entrarDeAdmin(jefe, panel, OTRO);
  const candado = async (poner) => {
    await ir(panel, OTRO + '/admin' + (poner ? '' : '?confirmar=candado:todas'));
    await panel.click(poner ? '#orden .admin-interruptor' : '#orden .admin-confirmar .boton-principal');
    await panel.waitForSelector(`#orden .admin-interruptor[aria-checked=${poner}]`);
  };
  if ((await (await jefe.request.get(OTRO + '/admin')).text()).includes('Ahora todas las rutas son de acceso libre')) await candado(true);
  const soluciones = JSON.parse(readFileSync(new URL('../entornos/programacion/soluciones-LOG-1.json', import.meta.url), 'utf8'));
  const nivel1 = Object.keys(soluciones);
  const ultimo = nivel1.at(-1);
  await Promise.all(vistas.map(async (vista) => {
    const id = `candado-${vista.nombre}`;
    const telefono = vista.viewport.width < 900;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text()) && !m.text().includes('403')) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const cabe = async (donde) => {
      const px = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
      await page.screenshot({ path: `${OUT}${id}-${donde.replaceAll(' ', '-')}.png`, fullPage: true });
    };
    await page.request.post(`${OTRO}/crear-cuenta`, { form: { nombre: 'Ana', correo: `${id}-${NAVEGADOR}-${Date.now()}@ejemplo.com`, clave: 'una frase larga' }, headers: { Origin: OTRO }, maxRedirects: 0 });
    await ir(page, OTRO + '/rutas/programacion');
    await page.check('.lenguaje-opcion input[value=py]');
    await page.click('.lenguaje-confirmar .boton');
    await esperarURL(page, '**/LOG-1.1.1');
    for (const reto of nivel1.slice(0, -1)) await page.request.post(`${OTRO}/aula/programacion/${reto}/completado`, { headers: { Origin: OTRO } });
    await ir(page, OTRO + '/rutas/programacion');
    const requisito = page.locator('#parte-1 [data-requisito]').first();
    ok(`${id}: el nivel 2 dice qué falta`, (await page.innerText('#falta-2')).includes('te falta 1 reto'), await page.innerText('#falta-2'));
    await cabe('ruta');
    await requisito.focus();
    await page.keyboard.press('Enter');
    ok(`${id}: «Ver requisito» abre el aviso con el teclado`, (await page.innerText('#requisito-texto')).includes(`${nivel1.length - 1} de ${nivel1.length} retos, falta 1`), await page.innerText('#requisito-texto'));
    await page.keyboard.press('Escape');
    ok(`${id}: Escape lo cierra y el foco vuelve`, !(await page.locator('#requisito').isVisible()) && await requisito.evaluate((x) => x === document.activeElement));
    await page.locator('#ver-parte-2').check({ force: true });
    ok(`${id}: la parte cerrada dice cuándo se abre`, (await page.innerText('#parte-2 .parte-cerrada')).includes('Vas en el Nivel 1'));
    const cerrado = await ir(page, OTRO + await requisito.getAttribute('href'));
    ok(`${id}: el enlace directo explica qué falta`, cerrado.status() === 403 && (await page.innerText('.vacio')).includes('Falta 1 reto'));
    await cabe('nivel cerrado');
    await page.click('.vacio .boton-principal');
    await esperarURL(page, `**/${ultimo}`);
    if (telefono) await page.click('#escribir');
    await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 30000 });
    await escribir(page.frameLocator('#entorno').locator('textarea'), soluciones[ultimo].py);
    await page.click('#comprobar');
    await page.waitForSelector('.aula-candado', { timeout: 60000 });
    ok(`${id}: al completar el nivel anuncia el que se abre`, (await page.innerText('.aula-candado')).includes('Candado abierto. Nivel 1 completado'), await page.innerText('.aula-candado'));
    await cabe('candado abierto');
    await page.click('#siguiente');
    await page.waitForSelector('#aula');
    ok(`${id}: y el nivel 2 se abre`, (await page.title()).includes('Nivel 2'), await page.title());
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }));
  await ir(panel, OTRO + '/rutas/programacion?como=estudiante');
  await candado(false);
  ok('candado: el administrador lo quita desde el panel', (await panel.innerText('#orden')).includes('acceso libre'));
  await jefe.close();
}

// Constancias: se consigue al completar una ruta, es privada y se comprueba desde fuera solo si el alumno quiere.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  const retos = Object.keys(JSON.parse(readFileSync(new URL('../entornos/neo4j/soluciones.json', import.meta.url), 'utf8')));
  await Promise.all(vistas.map(async (vista) => {
    const id = `constancia-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const fuera = await browser.newContext(opciones(vista)); // quien recibe el enlace, sin sesión
    const visita = await fuera.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const cabe = async (p, donde) => {
      const px = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
      await p.screenshot({ path: `${OUT}${id}-${donde.replaceAll(' ', '-')}.png`, fullPage: true });
    };
    const enviar = (ruta, form) => page.request.post(OTRO + ruta, { form, headers: { Origin: OTRO }, maxRedirects: 0 });
    await enviar('/crear-cuenta', { nombre: 'Ana Ruiz', correo: `${id}-${NAVEGADOR}-${Date.now()}@ejemplo.com`, clave: 'una frase larga' });
    await enviar('/rutas/datos/lenguaje', { lenguaje: 'neo' });
    for (const reto of retos.slice(0, -1)) await enviar(`/aula/datos/${reto}/completado`);
    await ir(page, OTRO + '/constancias/datos?de=neo');
    ok(`${id}: a falta de un reto dice cuánto queda`, (await page.innerText('.vacio')).includes('Falta 1 nivel'));
    await cabe(page, 'pendiente');
    await enviar(`/aula/datos/${retos.at(-1)}/completado`);
    await ir(page, OTRO + '/rutas/datos');
    await page.click('text=Ver tu constancia');
    await page.waitForSelector('.diploma');
    const folio = await page.innerText('.diploma-folio');
    ok(`${id}: al terminar la ruta tiene su constancia`, (await page.innerText('.diploma')).includes('Ana Ruiz') && (await page.innerText('.diploma-texto')).includes('Bases de datos (Neo4j)') && /^NL-/.test(folio), folio);
    await ir(visita, `${OTRO}/verificar/${folio}`);
    ok(`${id}: mientras es privada, desde fuera no se ve`, !(await visita.innerText('main')).includes('Ana Ruiz'));
    await page.click('text=Activar el enlace');
    await page.click('#constancias button[name=publicas]');
    await page.waitForSelector('#constancias .aviso-listo');
    await cabe(page, 'mis constancias');
    await page.click('#constancias .constancias-lista a');
    await page.waitForSelector('#constancia-enlace');
    await cabe(page, 'diploma');
    await ir(visita, await page.innerText('#constancia-enlace'));
    ok(`${id}: con el enlace activo, cualquiera la comprueba`, (await visita.innerText('.diploma')).includes('Ana Ruiz') && !(await visita.content()).includes('@ejemplo.com'));
    await cabe(visita, 'comprobar');
    await page.evaluate(() => { window.print = () => { window.impreso = true; }; });
    await page.click('#constancia-imprimir');
    await page.emulateMedia({ media: 'print' });
    ok(`${id}: se imprime solo el diploma, sobre blanco`, await page.evaluate(() => window.impreso && !document.querySelector('.cabecera').offsetHeight && !document.querySelector('.constancia-acciones').offsetHeight && getComputedStyle(document.querySelector('.diploma')).backgroundColor === 'rgb(255, 255, 255)'));
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
    await fuera.close();
  }));
}

// Traer el progreso de la versión anterior, con un archivo descargado de ella: 38 retos.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  const respaldo = fileURLToPath(new URL('respaldo-anterior.json', import.meta.url));
  await Promise.all(vistas.map(async (vista) => {
    const id = `traer-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const cabe = async (donde) => {
      const px = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
      await page.screenshot({ path: `${OUT}${id}-${donde.replaceAll(' ', '-')}.png`, fullPage: true });
    };
    await page.request.post(OTRO + '/crear-cuenta', { form: { nombre: 'Ana Ruiz', correo: `${id}-${NAVEGADOR}-${Date.now()}@ejemplo.com`, clave: 'una frase larga' }, headers: { Origin: OTRO }, maxRedirects: 0 });
    await ir(page, OTRO + '/inicio');
    await cabe('inicio');
    await page.click('.inicio-traer a');
    await page.waitForSelector('#elegir-boton:not([hidden])');
    ok(`${id}: el botón de elegir archivo está en español`, (await page.innerText('#elegir')).includes('Ningún archivo elegido'));
    await cabe('formulario');
    await page.fill('#texto', '{ cortado');
    await page.click('main form button[type=submit]');
    await page.waitForSelector('#traslado-error');
    ok(`${id}: un archivo cortado se explica y deja corregirlo`, (await page.inputValue('#texto')) === '{ cortado' && await page.evaluate(() => document.activeElement.id === 'texto'));
    await cabe('error');
    await page.fill('#texto', '');
    await page.setInputFiles('#archivo', respaldo);
    ok(`${id}: dice qué archivo se eligió`, (await page.innerText('#elegir-nombre')) === 'respaldo-anterior.json');
    await page.click('main form button[type=submit]');
    await page.waitForSelector('.traslado-cifras');
    ok(`${id}: enseña qué se suma antes de guardar`, (await page.innerText('.traslado-cifras')).includes('+38') && (await page.innerText('.traslado-cifras')).includes('+380 XP'));
    await cabe('previa');
    await page.click('main form button[type=submit]');
    await page.waitForSelector('#titulo-listo');
    ok(`${id}: suma los retos de cada ruta`, (await page.innerText('main')).includes('24 de Programación y 14 de Docker'));
    await cabe('listo');
    await ir(page, OTRO + '/inicio');
    ok(`${id}: el inicio cuenta el XP y ya no lo ofrece`, (await page.innerText('.marcador-xp')).includes('380') && (await page.locator('.inicio-traer').count()) === 0);
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }));
}

// Entrar con Google, con el Google de prueba del servidor. «responde» es lo que contesta esa persona en su pantalla.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  await Promise.all(vistas.map(async (vista) => {
    const id = `google-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const errores = [];
    page.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(e.message));
    const correo = (quien) => `${id}-${quien}-${NAVEGADOR}-${Date.now()}@ejemplo.com`;
    const cabe = async (donde) => {
      const px = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
      await page.screenshot({ path: `${OUT}${id}-${donde.replaceAll(' ', '-')}.png`, fullPage: true });
    };
    // Sigue el botón hasta la pantalla de Google (la de prueba contesta «cancelado» si no se le dice quién es).
    const conGoogle = async (quien) => {
      const pide = await page.request.get(OTRO + await page.getAttribute('a[href="/auth/google"]', 'href'), { maxRedirects: 0 });
      await ir(page, OTRO + pide.headers().location + (quien ? `&nombre=Ana+Ruiz&correo=${encodeURIComponent(quien)}` : ''));
    };
    await ir(page, OTRO + '/entrar');
    ok(`${id}: Entrar ofrece Google y el correo`, (await page.innerText('.boton-google')).includes('Continuar con Google') && await page.isVisible('#correo'));
    await cabe('entrar');
    await conGoogle('');
    ok(`${id}: al cancelar se explica y se puede seguir`, (await page.innerText('.aviso-error')).includes('Cancelaste') && (await page.innerText('.boton-google')).includes('Reintentar'));
    await cabe('cancelado');

    // Alguien nuevo: crea la cuenta, pone una contraseña y desvincula.
    const nueva = correo('nueva');
    await ir(page, OTRO + '/crear-cuenta');
    await cabe('crear cuenta');
    await conGoogle(nueva);
    ok(`${id}: crea la cuenta y saluda por su nombre`, page.url().includes('/inicio?bienvenida=1') && (await page.innerText('main')).includes('Ana'));
    await ir(page, OTRO + '/cuenta');
    ok(`${id}: sin contraseña no se puede desvincular`, (await page.locator('#form-desvincular').count()) === 0 && (await page.innerText('#acceso')).includes('Sin configurar'));
    await cabe('cuenta solo Google');
    await page.fill('#clave', 'una frase larga');
    await page.click('form[action="/cuenta/clave"] button[type=submit]');
    await page.waitForURL(/clave=guardada/);
    await page.click('#form-desvincular button');
    ok(`${id}: desvincular pregunta antes`, await page.isVisible('#dialogo-desvincular'));
    await page.screenshot({ path: `${OUT}${id}-desvincular.png` });
    await page.click('#dialogo-desvincular [data-cerrar]');
    ok(`${id}: cancelar no cambia nada`, !(await page.isVisible('#dialogo-desvincular')) && (await page.innerText('#acceso')).includes('Conectada'));
    await page.click('#form-desvincular button');
    await page.click('#dialogo-desvincular button[type=submit]');
    await page.waitForURL(/google=desvinculada/);
    ok(`${id}: queda la contraseña`, (await page.innerText('#acceso')).includes('Sin conectar'));
    await page.request.post(OTRO + '/salir', { headers: { Origin: OTRO } });

    // Ahora ese correo tiene cuenta con contraseña: Google la pide una vez y después entra directo.
    await ir(page, OTRO + '/entrar');
    await conGoogle(nueva);
    ok(`${id}: una cuenta que ya existía pide su contraseña`, page.url().endsWith('/auth/google/vincular'));
    await page.fill('#clave', 'no es la mía');
    await page.click('main form button[type=submit]');
    await page.waitForSelector('.aviso-error');
    await cabe('vincular');
    await page.fill('#clave', 'una frase larga');
    await page.click('main form button.boton-principal');
    await page.waitForURL(/\/inicio/);
    await page.request.post(OTRO + '/salir', { headers: { Origin: OTRO } });
    await ir(page, OTRO + '/entrar');
    await conGoogle(nueva);
    ok(`${id}: después entra directo`, page.url().endsWith('/inicio'));
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
  }));
}

// Portafolio público: se publica, lo ve cualquiera con el enlace, se vuelve privado y el administrador puede ocultarlo.
if (process.env.CATALOGO) {
  const OTRO = process.env.CATALOGO;
  const retos = Object.keys(JSON.parse(readFileSync(new URL('../entornos/neo4j/soluciones.json', import.meta.url), 'utf8')));
  const sello = Date.now().toString(36);
  const jefe = await browser.newContext(opciones(vistas[0]));
  const panel = await jefe.newPage();
  await entrarDeAdmin(jefe, panel, OTRO);
  await Promise.all(vistas.map(async (vista) => {
    const id = `portafolio-${vista.nombre}`;
    const ctx = await browser.newContext(opciones(vista));
    const page = await ctx.newPage();
    const fuera = await browser.newContext(opciones(vista)); // quien recibe el enlace, sin sesión
    const visita = await fuera.newPage();
    const errores = [];
    let enlace = '';
    const cerrado = (m) => enlace && m.location().url === enlace && m.text().includes('404'); // la página «no disponible» responde 404
    for (const p of [page, visita]) {
      p.on('console', (m) => { if (m.type() === 'error' && !esperado(m.text()) && !cerrado(m)) errores.push(m.text()); });
      p.on('pageerror', (e) => errores.push(e.message));
    }
    const cabe = async (p, donde) => {
      const px = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${id}: ${donde} sin scroll horizontal`, px <= 0, `${px}px`);
      await p.screenshot({ path: `${OUT}${id}-${donde.replaceAll(' ', '-')}.png`, fullPage: true });
    };
    const enviar = (quien, ruta, form) => quien.request.post(OTRO + ruta, { form, headers: { Origin: OTRO }, maxRedirects: 0 });
    const alias = `${vista.nombre}-${NAVEGADOR}-${sello}`.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(-30).replace(/^-+/, '');
    const correo = `${id}-${NAVEGADOR}-${sello}@ejemplo.com`;
    enlace = `${OTRO}/u/${alias}`;
    await enviar(page, '/crear-cuenta', { nombre: 'Camila Rojas', correo, clave: 'una frase larga' });
    await ir(page, OTRO + '/cuenta');
    ok(`${id}: empieza privado`, (await page.innerText('.mi-portafolio-estado')) === 'Privado');
    await page.fill('#alias', 'admin');
    await page.click('#portafolio button[value=publicar]');
    await page.waitForSelector('#alias[aria-invalid]');
    ok(`${id}: explica por qué no vale un alias`, (await page.innerText('#alias-ayuda')).includes('reservado'));
    await cabe(page, 'alias con error');
    await page.fill('#alias', alias);
    await page.fill('#titular', 'Backend y Linux');
    ok(`${id}: cuenta las letras de la frase`, (await page.innerText('#titular-cuenta')) === '15 / 80');
    await page.click('#portafolio button[value=publicar]');
    await page.waitForSelector('#portafolio .aviso-listo');
    await cabe(page, 'mi cuenta');
    await ir(visita, enlace);
    ok(`${id}: quien tiene el enlace lo ve, sin el correo`, (await visita.innerText('h1')) === 'Camila Rojas' && !(await visita.content()).includes(correo));
    await cabe(visita, 'empezando');

    await enviar(page, '/rutas/datos/lenguaje', { lenguaje: 'neo' });
    for (const reto of retos) await enviar(page, `/aula/datos/${reto}/completado`);
    await enviar(page, '/cuenta/constancias', { publicas: 'si' });
    await ir(page, OTRO + '/cuenta');
    await ir(visita, enlace);
    const lado = await visita.innerText('.portafolio-lado');
    ok(`${id}: salen su constancia y su proyecto`, lado.includes('Bases de datos (Neo4j)') && lado.includes('Proyecto final'), lado.slice(0, 120));
    await cabe(visita, 'con avance');
    await visita.emulateMedia({ media: 'print' });
    ok(`${id}: en papel no salen los botones`, !(await visita.isVisible('.portafolio-acciones')) && await visita.isVisible('.portafolio-cifras'));
    await visita.screenshot({ path: `${OUT}${id}-papel.png`, fullPage: true });
    await visita.emulateMedia({ media: null });
    await visita.click('.portafolio-lista a');
    await visita.waitForSelector('.diploma');
    ok(`${id}: la constancia se comprueba desde ahí`, (await visita.innerText('.diploma')).includes('Camila Rojas'));

    await enviar(panel, `/admin/portafolios/${alias}`, { oculto: 'si' });
    await ir(visita, enlace);
    ok(`${id}: ocultado no se ve`, (await visita.innerText('main')).includes('no está disponible') && !(await visita.innerText('main')).includes('Camila'));
    await cabe(visita, 'no disponible');
    await ir(page, OTRO + '/cuenta');
    ok(`${id}: su dueño sabe que lo ocultaron`, (await page.innerText('#portafolio')).includes('Un administrador ocultó'));
    await enviar(panel, `/admin/portafolios/${alias}`, { oculto: 'no' });

    await ir(page, OTRO + '/cuenta');
    await page.click('#form-privado button');
    ok(`${id}: volver a privado pregunta antes`, await page.isVisible('#dialogo-privado'));
    await page.screenshot({ path: `${OUT}${id}-pregunta.png` });
    await page.click('#dialogo-privado [data-cerrar]');
    await ir(visita, enlace);
    ok(`${id}: cancelar no cambia nada`, (await visita.innerText('h1')) === 'Camila Rojas');
    await page.click('#form-privado button');
    await page.click('#dialogo-privado button[type=submit]');
    await page.waitForURL(/portafolio=privado/);
    await ir(visita, enlace);
    ok(`${id}: en privado no se ve`, (await visita.innerText('main')).includes('no está disponible'));
    await enviar(page, '/cuenta/portafolio', { alias, titular: 'Backend y Linux', radar: 'si', accion: 'publicar' });
    ok(`${id}: el panel lo lista sin correo`, await (async () => { const x = await (await panel.request.get(OTRO + '/admin/portafolios')).text(); return x.includes('/u/' + alias) && !x.includes(correo); })());
    ok(`${id}: sin errores en la consola`, errores.length === 0, errores.join(' | '));
    await ctx.close();
    await fuera.close();
  }));
  for (const vista of vistas) {
    await panel.setViewportSize(vista.viewport);
    await ir(panel, OTRO + '/admin/portafolios');
    const px = await panel.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`portafolio-panel-${vista.nombre}: sin scroll horizontal`, px <= 0, `${px}px`);
    await panel.screenshot({ path: `${OUT}portafolio-panel-${vista.nombre}.png`, fullPage: true });
  }
  await jefe.close();
}

// Si una petición se queda colgada (ni llega ni falla), el aula la repite sola y el alumno puede seguir.
if (process.env.AULA === '1' && process.env.PRUEBA === '1') {
  await Promise.all([['los datos del reto', /\/datos$/], ['el editor', /entorno\.html/]].map(async ([que, cual]) => {
    let colgadas = 0;
    const intermedio = createServer((pide, da) => {
      if (cual.test(pide.url.split('?')[0]) && colgadas === 0) { colgadas++; return; } // nunca se contesta
      const u = new URL(BASE);
      const alServidor = pedirHTTP({ hostname: u.hostname, port: u.port, path: pide.url, method: pide.method, headers: pide.headers }, (r) => {
        da.writeHead(r.statusCode, r.headers);
        r.pipe(da);
      });
      alServidor.on('error', () => da.destroy());
      pide.pipe(alServidor);
    });
    await new Promise((listo) => intermedio.listen(0, '127.0.0.1', listo));
    const ctx = await browser.newContext(opciones(vistas[0]));
    const page = await ctx.newPage();
    await ir(page, `http://127.0.0.1:${intermedio.address().port}/rutas/programacion?probar=1`);
    await page.check('.lenguaje-opcion input[value=js]');
    await page.click('.lenguaje-confirmar .boton');
    const enciende = await page.waitForFunction(() => document.getElementById('comprobar')?.disabled === false, null, { timeout: 25000 }).then(() => true, () => false);
    ok(`aula: si se cuelga ${que}, se repite solo`, colgadas === 1 && enciende, `${colgadas} colgada`);
    await ctx.close();
    intermedio.close();
    intermedio.closeAllConnections();
  }));
}

// Con una conexión lenta el editor puede cargar antes que aula.js. Los botones tienen que encenderse igual.
if (process.env.AULA === '1' && process.env.PRUEBA === '1') {
  const ctx = await browser.newContext(opciones(vistas[0]));
  const page = await ctx.newPage();
  await page.route('**/js/aula.js*', async (r) => { await new Promise((listo) => setTimeout(listo, 1500)); await r.continue(); });
  await ir(page, BASE + '/rutas/programacion?probar=1');
  await page.check('.lenguaje-opcion input[value=js]');
  await page.click('.lenguaje-confirmar .boton');
  await esperarURL(page, '**/LOG-1.1.1');
  const enciende = await page.waitForFunction(() => !document.getElementById('comprobar').disabled, null, { timeout: 15000 }).then(() => true, () => false);
  ok('editor: si carga antes que la página, los botones se encienden igual', enciende);
  await ctx.close();
}

await browser.close();
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
process.exit(fallos ? 1 : 0);
