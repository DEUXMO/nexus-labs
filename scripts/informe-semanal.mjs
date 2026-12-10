// Informe semanal de salud del proyecto (skills pr-sampling-and-system-audit y trust-ladder-orchestrator).
// Mide si los cambios llegan a producción rápido y sin tener que deshacerse.
//
//   GITHUB_TOKEN=... GITHUB_REPOSITORY=DEUXMO/nexus-labs node scripts/informe-semanal.mjs [--publicar]
//
// Sin --publicar solo imprime el informe. Con --publicar abre un issue con él.
const REPO = process.env.GITHUB_REPOSITORY || 'DEUXMO/nexus-labs';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const PROD_URL = (process.env.PROD_URL || '').replace(/\/$/, '');
const DIAS = Number(process.env.DIAS || 7);
const desde = new Date(Date.now() - DIAS * 864e5);

async function gh(ruta, opciones = {}) {
  const r = await fetch(`https://api.github.com/${ruta}`, {
    ...opciones,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opciones.headers || {}) },
  });
  if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status}`);
  return r.json();
}

async function paginas(ruta, extraer = (x) => x, max = 5) {
  const todo = [];
  for (let page = 1; page <= max; page++) {
    const sep = ruta.includes('?') ? '&' : '?';
    const lote = extraer(await gh(`${ruta}${sep}per_page=100&page=${page}`));
    todo.push(...lote);
    if (lote.length < 100) break;
  }
  return todo;
}

const horas = (a, b) => (new Date(b) - new Date(a)) / 36e5;
const mediana = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmtHoras = (h) => (h === null ? 'sin datos' : h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} días`);
const esReversion = (pr) => /^revert/i.test(pr.title) || pr.head.ref.startsWith('revert/');

const prs = (await paginas(`repos/${REPO}/pulls?state=closed&sort=updated&direction=desc`))
  .filter((p) => p.merged_at && new Date(p.merged_at) >= desde);
const reversiones = prs.filter(esReversion);
const normales = prs.filter((p) => !esReversion(p));
const abiertos = await paginas(`repos/${REPO}/pulls?state=open`);

const issues = await paginas(`repos/${REPO}/issues?state=all&since=${desde.toISOString()}`);
const nuevos = issues.filter((i) => !i.pull_request && new Date(i.created_at) >= desde);
const etiqueta = (i, nombre) => i.labels.some((l) => (typeof l === 'string' ? l : l.name) === nombre) || false;
const vueltasAtras = nuevos.filter((i) => etiqueta(i, 'vuelta-atras') || /^Vuelta atrás automática/.test(i.title));
const directos = nuevos.filter((i) => etiqueta(i, 'vigilancia') || /^Cambio directo en main/.test(i.title));

let ci = { total: 0, fallos: 0, porFlujo: {} };
try {
  const runs = await paginas(`repos/${REPO}/actions/runs?created=>=${desde.toISOString().slice(0, 10)}`, (x) => x.workflow_runs, 3);
  for (const r of runs.filter((r) => r.status === 'completed' && r.conclusion !== 'skipped' && r.conclusion !== 'cancelled')) {
    ci.total++;
    if (r.conclusion !== 'success') {
      ci.fallos++;
      ci.porFlujo[r.name] = (ci.porFlujo[r.name] || 0) + 1;
    }
  }
} catch (e) {
  ci = null;
}

let prod = 'sin configurar (variable PROD_URL)';
if (PROD_URL) {
  const tiempos = [];
  let fallos = 0;
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    try {
      const r = await fetch(`${PROD_URL}/readyz`);
      if (!r.ok) fallos++;
    } catch { fallos++; }
    tiempos.push(performance.now() - t0);
  }
  prod = fallos ? `❌ ${fallos} de 5 comprobaciones fallaron` : `✅ responde (mediana ${Math.round(mediana(tiempos))} ms desde GitHub)`;
}

// Tasa de reversión: cambios deshechos (PR de reversión o vuelta atrás automática) sobre cambios publicados.
const deshechos = reversiones.length + vueltasAtras.length;
const tasa = normales.length ? (100 * deshechos) / normales.length : 0;
const tiempoAProduccion = mediana(normales.map((p) => horas(p.created_at, p.merged_at)));
const semaforo = (ok) => (ok ? '✅' : '⚠️');

const fecha = new Date().toISOString().slice(0, 10);
const lineas = [
  `Periodo: últimos ${DIAS} días (desde ${desde.toISOString().slice(0, 10)}).`,
  '',
  '| Métrica | Valor | Objetivo | |',
  '|---|---|---|---|',
  `| Cambios publicados (PR unidos) | ${normales.length} | | |`,
  `| Tasa de reversión | ${tasa.toFixed(0)} % (${deshechos} deshechos) | menos de 10 % | ${semaforo(tasa < 10)} |`,
  `| Tiempo de abrir PR a publicarlo (mediana) | ${fmtHoras(tiempoAProduccion)} | menos de 2 días | ${semaforo(tiempoAProduccion === null || tiempoAProduccion < 48)} |`,
  `| PR abiertos esperando | ${abiertos.length} | | |`,
  ci
    ? `| Ejecuciones de CI fallidas | ${ci.fallos} de ${ci.total} | menos de 20 % | ${semaforo(!ci.total || ci.fallos / ci.total < 0.2)} |`
    : '| Ejecuciones de CI fallidas | sin acceso a Actions | | |',
  `| Cambios directos en main (sin PR) | ${directos.length} | 0 | ${semaforo(directos.length === 0)} |`,
  `| Producción ahora | ${prod} | | |`,
  '',
];
if (ci && Object.keys(ci.porFlujo).length) {
  lineas.push('**Fallos de CI por flujo:** ' + Object.entries(ci.porFlujo).map(([k, v]) => `${k} (${v})`).join(', ') + '.', '');
}
if (normales.length) {
  lineas.push('**Publicado esta semana:**', ...normales.map((p) => `- #${p.number} ${p.title}`), '');
}
if (deshechos) {
  lineas.push('**Deshecho:**', ...reversiones.map((p) => `- #${p.number} ${p.title}`), ...vueltasAtras.map((i) => `- #${i.number} ${i.title}`), '');
}
lineas.push('<sub>Generado por `scripts/informe-semanal.mjs`. Tasa de reversión = cambios deshechos ÷ cambios publicados.</sub>');
const cuerpo = lineas.join('\n');
console.log(cuerpo);

if (process.argv.includes('--publicar')) {
  await gh(`repos/${REPO}/issues`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: `Informe semanal ${fecha}`, body: cuerpo, labels: ['informe'] }),
  });
  console.log('\nInforme publicado como issue.');
}
