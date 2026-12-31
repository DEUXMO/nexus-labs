// Consola SQL con PostgreSQL real (PGlite) dentro de la caja aislada del aula. Habla con el aula con el mismo
// protocolo que entornos/sql (cargar, ejecutar, comprobar, accion, enfocar, ping), así que el aula no cambia.
import { PGlite } from './pglite-0.6.4/index.js';
import { crearMotor, PIEZAS } from './motor-pg.js';
import { validar } from './comprobar-pg.js';

const CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };
const $ = (id) => document.getElementById(id);
const editorEl = $('editor-sql');
const tallerEl = $('taller');
const planEl = $('vista-plan');
const mensajesEl = $('res-mensajes');
const resEstadoEl = $('res-estado');
const resMensajeEl = $('res-mensaje');
const resTablaEl = $('res-tabla');
const resVacioEl = $('res-vacio');

let comprobacion = null;
let generacionActual = 0;
let esperaBorrador = null;
let motor = null;
let fila = Promise.resolve(); // PostgreSQL atiende una cosa cada vez: todo pasa por esta fila

function enFila(tarea) {
  const r = fila.then(tarea);
  fila = r.catch(() => {});
  return r;
}

function avisar(tipo, datos) {
  const m = datos || {};
  m.tipo = tipo;
  parent.postMessage(m, '*');
}

function nodo(etiqueta, clase, texto) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (texto) n.textContent = texto;
  return n;
}

// ---------- Arranque: se descarga y se pone en marcha PostgreSQL una sola vez ----------

// Se descarga aquí, y no dentro de PGlite, para enseñar cuánto falta.
async function descargar() {
  const total = Object.values(PIEZAS).reduce((a, b) => a + b, 0);
  let llevo = 0;
  let ultimo = -1;
  const partes = await Promise.all(Object.keys(PIEZAS).map(async (nombre) => {
    const r = await fetch(new URL('./pglite-0.6.4/' + nombre, import.meta.url));
    if (!r.ok) throw new Error('no se pudo descargar ' + nombre + ' (' + r.status + ')');
    if (!r.body) return r.arrayBuffer();
    const trozos = [];
    for (const lector = r.body.getReader(); ;) {
      const { done, value } = await lector.read();
      if (done) break;
      trozos.push(value);
      llevo += value.length;
      const pc = Math.min(99, Math.floor(llevo * 100 / total));
      if (pc !== ultimo) { ultimo = pc; avisar('estado', { fase: 'cargando', progreso: pc }); }
    }
    return new Blob(trozos).arrayBuffer();
  }));
  avisar('estado', { fase: 'cargando' });
  const [pgliteWasmModule, initdbWasmModule] = await Promise.all([WebAssembly.compile(partes[0]), WebAssembly.compile(partes[2])]);
  return { pgliteWasmModule, initdbWasmModule, fsBundle: new Blob([partes[1]]) };
}

const t0 = performance.now();
avisar('estado', { fase: 'cargando', progreso: 0 });
const listo = (async () => {
  motor = await crearMotor(PGlite, await descargar());
  await motor.reiniciar();
  const s = ((performance.now() - t0) / 1000).toFixed(1);
  $('conexion').textContent = 'PostgreSQL 17 · academia_db · listo en ' + s + ' s';
  $('btn-ejecutar').disabled = false;
  $('btn-plan').disabled = false;
  resEstadoEl.textContent = 'Listo';
  resEstadoEl.setAttribute('data-nivel', 'neutro');
  resMensajeEl.textContent = 'Pulsa «Ejecutar SQL» para probar tu consulta.';
  await pintarTablas();
})();
listo.catch((e) => {
  avisar('estado', { fase: 'error', mensaje: String((e && e.message) || e) });
  $('conexion').textContent = 'PostgreSQL no pudo arrancar';
  resEstadoEl.textContent = 'Error';
  resEstadoEl.setAttribute('data-nivel', 'error');
  resMensajeEl.textContent = 'Este navegador no pudo poner en marcha PostgreSQL: ' + (e && e.message ? e.message : e);
});

// ---------- Editor ----------

function programarBorrador() {
  const gen = generacionActual;
  clearTimeout(esperaBorrador);
  esperaBorrador = setTimeout(() => {
    esperaBorrador = null;
    avisar('cambio', { codigo: editorEl.value, generacion: gen });
  }, 250);
}
editorEl.addEventListener('input', programarBorrador);
NexusTeclas.poner(editorEl, { correr: ejecutarYVer, barra: document.getElementById('atajos') });
editorEl.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    ejecutarYVer();
  }
});
const atajosEl = $('atajos');
atajosEl.addEventListener('mousedown', (e) => e.preventDefault()); // el teclado del teléfono no se cierra
atajosEl.addEventListener('click', (e) => {
  if (!e.target.classList.contains('atajo')) return;
  const antes = editorEl.value.slice(0, editorEl.selectionStart);
  const texto = (antes && !/\s$/.test(antes) ? ' ' : '') + e.target.textContent + ' ';
  editorEl.setRangeText(texto, editorEl.selectionStart, editorEl.selectionEnd, 'end');
  editorEl.focus();
  programarBorrador();
});

// ---------- Vistas ----------

const pestanas = Array.from(document.querySelectorAll('#pestanas button'));
function elegirVista(vista) {
  tallerEl.setAttribute('data-vista', vista);
  pestanas.forEach((b) => {
    const activa = b.getAttribute('data-vista') === vista;
    b.setAttribute('aria-selected', activa ? 'true' : 'false');
    b.tabIndex = activa ? 0 : -1;
  });
  if (vista === 'plan') enFila(pintarPlan);
}
pestanas.forEach((b) => b.addEventListener('click', () => elegirVista(b.getAttribute('data-vista'))));
$('btn-plan').addEventListener('click', () => elegirVista('plan'));

function verSalida(mensajes) {
  $('ver-resultados').setAttribute('aria-pressed', mensajes ? 'false' : 'true');
  $('ver-mensajes').setAttribute('aria-pressed', mensajes ? 'true' : 'false');
  $('res-envoltura').hidden = mensajes;
  mensajesEl.hidden = !mensajes;
}
$('ver-resultados').addEventListener('click', () => verSalida(false));
$('ver-mensajes').addEventListener('click', () => verSalida(true));

// Lo que hay ahora en la base (después de la última ejecución): tablas, columnas y cuántas filas.
async function pintarTablas() {
  const { tablas, indices } = await motor.esquema();
  const arbol = $('arbol');
  arbol.textContent = '';
  $('tab-bases').textContent = 'Tablas (' + tablas.length + ')';
  avisar('barra', { texto: 'academia_db · ' + tablas.length + (tablas.length === 1 ? ' tabla' : ' tablas') + ' · PostgreSQL real' });
  if (!tablas.length) arbol.appendChild(nodo('p', 'sin-tablas', 'Sin tablas todavía.'));
  for (const t of tablas) {
    const d = nodo('details', 'tabla');
    const s = nodo('summary');
    s.appendChild(nodo('span', 'tabla-nombre', t.nombre));
    s.appendChild(nodo('span', 'tabla-conteo', t.filas + (t.filas === 1 ? ' fila' : ' filas')));
    d.appendChild(s);
    const ul = nodo('ul', 'columnas');
    for (const c of t.columnas) {
      const li = nodo('li');
      li.appendChild(nodo('span', null, c.nombre));
      li.appendChild(nodo('span', 'columna-tipo', c.def));
      ul.appendChild(li);
    }
    for (const i of indices.filter((x) => x.tabla === t.nombre)) ul.appendChild(nodo('li', 'columna-tipo', 'Índice ' + i.nombre + ' (' + i.columnas.join(', ') + ')'));
    d.appendChild(ul);
    const b = nodo('button', 'btn-usar', 'Ver sus filas');
    b.type = 'button';
    b.addEventListener('click', () => {
      const antes = editorEl.value.replace(/\s+$/, '');
      editorEl.value = (antes ? antes + (/;$/.test(antes) ? '' : ';') + '\n' : '') + 'SELECT * FROM ' + t.nombre + ';';
      programarBorrador();
      elegirVista('consulta');
      ejecutarYVer();
    });
    d.appendChild(b);
    arbol.appendChild(d);
  }
}

// El plan lo da PostgreSQL de verdad (EXPLAIN): no se inventa nada.
async function pintarPlan() {
  planEl.textContent = '';
  if (!motor) return;
  const r = await motor.plan(editorEl.value);
  if (!r.ok) { planEl.appendChild(nodo('p', 'plan-nota', r.error)); return; }
  const usaIndice = r.lineas.some((l) => /Index (Only )?Scan|Bitmap Index Scan/.test(l));
  const art = nodo('article', 'plan ' + (usaIndice ? 'plan-rapido' : 'plan-lento'));
  const cab = nodo('div', 'plan-cab');
  cab.appendChild(nodo('h3', null, 'Plan de PostgreSQL'));
  cab.appendChild(nodo('span', 'insignia', usaIndice ? 'Usa un índice' : 'Recorre la tabla'));
  art.appendChild(cab);
  art.appendChild(nodo('pre', 'plan-texto', r.lineas.join('\n')));
  planEl.appendChild(art);
  planEl.appendChild(nodo('p', 'plan-nota', 'Con tablas tan pequeñas PostgreSQL suele preferir leerlas enteras (Seq Scan) aunque haya un índice: así trabaja un servidor real.'));
  await motor.reiniciar();
}

function renderMensajes(lista) {
  $('ver-mensajes').textContent = 'Mensajes (' + lista.length + ')';
  mensajesEl.textContent = '';
  lista.forEach((m) => mensajesEl.appendChild(nodo('li', m.ok ? 'mensaje-ok' : 'mensaje-error', m.texto)));
}

function renderResultado(res) {
  resTablaEl.classList.toggle('es-plan', res.tipo === 'explain');
  $('res-thead').textContent = '';
  $('res-tbody').textContent = '';
  if (!res.ok) {
    resEstadoEl.textContent = 'Error';
    resEstadoEl.setAttribute('data-nivel', 'error');
    resMensajeEl.textContent = 'PostgreSQL no pudo ejecutarla.';
    resTablaEl.hidden = true;
    resVacioEl.hidden = false;
    resVacioEl.textContent = res.explicacion || res.error;
    if (res.original) {
      const d = nodo('details', 'error-tecnico');
      d.appendChild(nodo('summary', null, 'Ver el mensaje original de PostgreSQL'));
      d.appendChild(nodo('code', null, res.original));
      resVacioEl.appendChild(d);
    }
    return;
  }
  resEstadoEl.textContent = 'OK';
  resEstadoEl.setAttribute('data-nivel', 'ok');
  resMensajeEl.textContent = res.mensaje;
  if (res.columnas.length && res.filas.length) {
    const tr = nodo('tr');
    const numeros = res.columnas.map((_, i) => res.filas.every((f) => f[i] === null || typeof f[i] === 'number'));
    res.columnas.forEach((c, i) => { const th = nodo('th', numeros[i] ? 'numero' : null, c); th.scope = 'col'; tr.appendChild(th); });
    $('res-titulo').textContent = 'Resultado de la consulta: ' + res.mensaje;
    $('res-thead').appendChild(tr);
    for (const f of res.filas) {
      const fila = nodo('tr');
      f.forEach((v, i) => fila.appendChild(nodo('td', numeros[i] ? 'numero' : null, v === null || v === undefined ? 'NULL' : String(v))));
      $('res-tbody').appendChild(fila);
    }
    resTablaEl.hidden = false;
    resVacioEl.hidden = true;
  } else {
    resTablaEl.hidden = true;
    resVacioEl.hidden = false;
    resVacioEl.textContent = res.mensaje;
  }
}

// Cada ejecución empieza desde la base de los retos, como en la consola simulada.
function ejecutarConsulta() {
  return enFila(async () => {
    await listo;
    await motor.reiniciar();
    const res = await motor.ejecutar(editorEl.value);
    renderMensajes(res.mensajes || []);
    renderResultado(res);
    if (!res.ok) await motor.cerrarTransaccion(); // una transacción que falló no deja ni leer las tablas
    await pintarTablas();
    await motor.cerrarTransaccion();
    return res;
  });
}

function ejecutarYVer() {
  if (!document.querySelector('.panel-resultados').offsetHeight) elegirVista('consulta');
  verSalida(false);
  return ejecutarConsulta();
}
$('btn-ejecutar').addEventListener('click', () => ejecutarYVer());

function cargarReto(m) {
  clearTimeout(esperaBorrador);
  esperaBorrador = null;
  generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
  comprobacion = (m && m.comprobar) || null;
  let inicial = '';
  if (m && typeof m.codigo === 'string' && m.codigo.length > 0) inicial = m.codigo;
  else if (m && m.archivos && typeof m.archivos['consulta.sql'] === 'string') inicial = m.archivos['consulta.sql'];
  editorEl.value = inicial;
  renderMensajes([]);
  verSalida(false);
  elegirVista('consulta');
  resTablaEl.hidden = true;
  resVacioEl.hidden = false;
  resVacioEl.textContent = 'Aquí aparecerán las filas o la confirmación de tus sentencias SQL.';
  avisar('accion', { texto: '▶ Ejecutar SQL' });
  // «listo» quita la tarjeta de carga y enciende «Comprobar»: solo cuando PostgreSQL ya responde.
  listo.then(() => {
    avisar('estado', { fase: 'listo', capacidades: CAPACIDADES });
    avisar('listo', { capacidades: CAPACIDADES, preparado: true });
    return enFila(async () => { await motor.reiniciar(); await pintarTablas(); });
  }).catch(() => {});
}

window.addEventListener('message', (e) => {
  if (e.source !== parent) return;
  const m = e.data || {};
  if (m.tema === 'claro' || m.tema === 'oscuro') document.documentElement.setAttribute('data-theme', m.tema);
  switch (m.tipo) {
    case 'cargar':
      cargarReto(m);
      break;
    case 'ejecutar':
      ejecutarConsulta().then((r) => avisar('salida', { texto: r.ok ? r.mensaje : r.error, error: !r.ok }));
      break;
    case 'comprobar': {
      const id = comprobacion && comprobacion.validador;
      if (!id || !globalThis.SqlComprobar) {
        avisar('resultado', { aprobado: false, mensaje: 'La consola SQL todavía no está lista.', salida: [], linea: null, original: '' });
        break;
      }
      const sql = editorEl.value;
      ejecutarConsulta()
        .then(() => enFila(() => validar(motor, globalThis.SqlComprobar, id, sql)))
        .then((res) => avisar('resultado', { aprobado: !!res.ok, mensaje: res.msg || '', salida: [], linea: null, original: '' }))
        .catch((err) => avisar('resultado', { aprobado: false, mensaje: 'No se pudo comprobar: ' + (err && err.message), salida: [], linea: null, original: '' }));
      break;
    }
    case 'accion':
      ejecutarYVer();
      break;
    case 'enfocar':
      editorEl.focus();
      break;
    case 'ping':
      avisar('listo', { capacidades: CAPACIDADES });
      break;
  }
});

avisar('listo', { capacidades: CAPACIDADES });
