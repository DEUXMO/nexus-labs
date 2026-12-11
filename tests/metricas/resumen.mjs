// Arma la tabla de métricas para el PR comparando la rama con main.
//
//   node tests/metricas/resumen.mjs rama.json [main.json] > resumen.md
//
// La cobertura llega por variables: COBERTURA_RAMA y COBERTURA_MAIN (porcentaje, p. ej. 71.4).
// Sale con código 1 si la cobertura baja más de la tolerancia del presupuesto.
import { readFileSync, existsSync } from 'node:fs';

const [rutaRama, rutaMain] = process.argv.slice(2);
const rama = JSON.parse(readFileSync(rutaRama, 'utf8'));
const main = rutaMain && existsSync(rutaMain) ? JSON.parse(readFileSync(rutaMain, 'utf8')) : null;
const presupuesto = JSON.parse(readFileSync(new URL('./presupuesto.json', import.meta.url)));

const ETIQUETA = { movil: 'móvil', escritorio: 'escritorio' };
const num = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const covRama = num(process.env.COBERTURA_RAMA);
const covMain = num(process.env.COBERTURA_MAIN);

function fila(nombre, valor, antes, limite, unidad, menosEsMejor = true) {
  const v = valor === null ? 'sin dato' : `${valor}${unidad}`;
  const a = antes === null || antes === undefined ? 'sin dato' : `${antes}${unidad}`;
  let ok = true;
  if (valor !== null && limite !== null) ok = menosEsMejor ? valor <= limite : valor >= limite;
  const lim = limite === null ? '' : `${menosEsMejor ? '≤' : '≥'} ${limite}${unidad}`;
  return `| ${nombre} | ${v} | ${a} | ${lim} | ${ok ? '✅' : '❌'} |`;
}

const lineas = ['## Métricas de esta rama', '', '| Métrica | Esta rama | main | Límite | |', '|---|---|---|---|---|'];
for (const [pagina, perfiles] of Object.entries(rama.paginas)) {
  for (const [perfil, m] of Object.entries(perfiles)) {
    const b = main?.paginas?.[pagina]?.[perfil];
    const lim = presupuesto[perfil];
    const et = ETIQUETA[perfil] || perfil;
    lineas.push(fila(`${pagina}, ${et}: tiempo hasta ver lo principal (LCP)`, m.lcp_ms, b?.lcp_ms, lim.lcp_ms, ' ms'));
    lineas.push(fila(`${pagina}, ${et}: saltos al cargar (CLS)`, m.cls, b?.cls, lim.cls, ''));
    lineas.push(fila(`${pagina}, ${et}: peso descargado`, m.peso_kb, b?.peso_kb, lim.peso_kb, ' KB'));
    lineas.push(fila(`${pagina}, ${et}: errores en consola`, m.errores_consola, b?.errores_consola, 0, ''));
    lineas.push(fila(`${pagina}, ${et}: fallos de accesibilidad graves`, m.accesibilidad.length, b?.accesibilidad?.length, 0, ''));
  }
}
for (const [pagina, s] of Object.entries(rama.servidor)) {
  const b = main?.servidor?.[pagina];
  lineas.push(fila(`${pagina}: respuesta del servidor (p95)`, s.p95_ms, b?.p95_ms, (process.env.PRODUCCION ? presupuesto.servidor_produccion : presupuesto.servidor).p95_ms, ' ms'));
}

let coberturaBaja = false;
if (covRama !== null) {
  const minimo = covMain === null ? null : Number((covMain - presupuesto.cobertura.tolerancia_puntos).toFixed(1));
  coberturaBaja = minimo !== null && covRama < minimo;
  lineas.push(fila('Cobertura de pruebas de Go', covRama, covMain, minimo, ' %', false));
}

lineas.push('');
if (!main) lineas.push('_main todavía no tiene servidor que medir: la comparación empieza cuando se una la fase 0._', '');
const fuera = [...(rama.fuera_de_presupuesto || [])];
if (coberturaBaja) fuera.push(`la cobertura bajó de ${covMain} % a ${covRama} %`);
lineas.push(fuera.length ? `**Fuera de presupuesto:** ${fuera.join('; ')}.` : 'Todo dentro del presupuesto.');
lineas.push('', '<sub>Móvil: 390 px, CPU 4 veces más lenta y red de 1,6 Mbps. Límites en `tests/metricas/presupuesto.json`.</sub>');

console.log(lineas.join('\n'));
process.exit(coberturaBaja ? 1 : 0);
