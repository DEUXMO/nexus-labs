// Motor SQL con PostgreSQL de verdad (PGlite, compilado a WebAssembly) que corre en el navegador del alumno.
// Es el prototipo que sustituiría a sql-sim.js: misma base academia_db, mismas tablas y filas, pero el
// que lee y ejecuta el SQL es PostgreSQL 17, no un simulador escrito a mano. Nada sale del teléfono.
//
// Cada «Ejecutar» empieza desde cero, como el simulador: se borra el esquema public, se vuelven a crear
// las tablas de ejemplo y se ejecuta la consulta entera. Así reabrir el reto deja todo igual.

export const SEMILLA = [
  "CREATE TABLE alumnos (id INT PRIMARY KEY, nombre TEXT NOT NULL, correo TEXT NOT NULL, pais TEXT, edad INT, activo INT);",
  "INSERT INTO alumnos VALUES (1, 'Ana', 'ana@nexus.dev', 'Colombia', 24, 1), (2, 'Bruno', 'bruno@nexus.dev', 'México', 29, 1), (3, 'Carla', 'carla@nexus.dev', 'Colombia', 21, 1), (4, 'Diego', 'diego@nexus.dev', 'España', 26, 0), (5, 'Elena', 'elena@nexus.dev', 'Argentina', 23, 1), (6, 'Felipe', 'felipe@nexus.dev', 'México', 20, 1);",
  "CREATE TABLE cursos (id INT PRIMARY KEY, titulo TEXT NOT NULL, categoria TEXT, precio INT, nivel TEXT);",
  "INSERT INTO cursos VALUES (1, 'Programación', 'base', 0, 'inicial'), (2, 'Web', 'desarrollo', 45, 'base'), (3, 'Bases de datos', 'datos', 55, 'intermedio'), (4, 'Docker', 'infra', 60, 'intermedio'), (5, 'Ciberseguridad', 'seguridad', 80, 'avanzado');",
  "CREATE TABLE inscripciones (id INT PRIMARY KEY, alumno_id INT, curso_id INT, progreso INT);",
  "INSERT INTO inscripciones VALUES (1, 1, 1, 100), (2, 1, 2, 60), (3, 2, 1, 40), (4, 3, 3, 80), (5, 4, 2, 25), (6, 5, 4, 90);",
  "CREATE TABLE productos (id INT PRIMARY KEY, nombre TEXT NOT NULL, categoria TEXT, precio INT, stock INT);",
  "INSERT INTO productos VALUES (1, 'Teclado', 'periferico', 95, 24), (2, 'Mouse', 'periferico', 35, 30), (3, 'Monitor', 'pantalla', 280, 8), (4, 'Audífonos', 'audio', 70, 15), (5, 'Webcam', 'video', 110, 12);",
  "CREATE TABLE pedidos (id INT PRIMARY KEY, cliente TEXT NOT NULL, total INT, estado TEXT, fecha TEXT);",
  "INSERT INTO pedidos VALUES (1, 'Ana', 130, 'pagado', '2026-12-01'), (2, 'Bruno', 280, 'pendiente', '2026-12-03'), (3, 'Carla', 95, 'pagado', '2026-12-04'), (4, 'Diego', 180, 'enviado', '2026-12-06'), (5, 'Elena', 70, 'pagado', '2026-12-09');"
].join('\n');

// Lo que descarga entorno.js y cuánto pesa sin comprimir. Si se cambia de versión, probar.mjs avisa.
export const PIEZAS = { 'pglite.wasm': 9468638, 'pglite.data': 6339387, 'initdb.wasm': 300672 };

const MAX_INPUT = 65536;
const MAX_FILAS = 2000; // lo que se pinta; PostgreSQL puede devolver más

// PGlite trae los mensajes de PostgreSQL en inglés. Los más comunes se explican en español; el resto se
// muestra tal cual, con el original entre paréntesis para poder buscarlo.
const TRADUCCIONES = [
  [/^syntax error at or near "(.*)"$/, (m) => `Error de sintaxis cerca de «${m[1]}».`],
  [/^syntax error at end of input$/, () => 'La consulta termina antes de tiempo: revisa que no falte nada al final.'],
  [/^relation "(.*)" does not exist$/, (m) => `La tabla «${m[1]}» no existe.`],
  [/^column "(.*)" does not exist$/, (m) => `La columna «${m[1]}» no existe.`],
  [/^column (.*) does not exist$/, (m) => `La columna ${m[1]} no existe.`],
  [/^relation "(.*)" already exists$/, (m) => `Ya existe una tabla o índice llamado «${m[1]}».`],
  [/^duplicate key value violates unique constraint "(.*)"$/, (m) => `Ese valor ya está en la tabla y la clave «${m[1]}» no deja repetirlo.`],
  [/^null value in column "(.*)" of relation "(.*)" violates not-null constraint$/, (m) => `La columna «${m[1]}» de «${m[2]}» es obligatoria (NOT NULL).`],
  [/^column "(.*)" must appear in the GROUP BY clause or be used in an aggregate function$/, (m) => `La columna «${m[1]}» debe ir en GROUP BY o dentro de una función como COUNT o SUM.`],
  [/^invalid input syntax for type (\w+): "(.*)"$/, (m) => `«${m[2]}» no es un valor válido de tipo ${m[1]}.`],
  [/^column reference "(.*)" is ambiguous$/, (m) => `«${m[1]}» está en varias tablas: escribe tabla.${m[1]}.`],
  [/^missing FROM-clause entry for table "(.*)"$/, (m) => `Usas «${m[1]}» pero no está en el FROM ni en un JOIN.`],
  [/^current transaction is aborted/, () => 'La transacción falló antes y quedó anulada: termínala con ROLLBACK.'],
  [/^cannot drop schema public/, () => 'No se puede borrar el esquema public.']
];

// Lo mismo por separado: la explicación en español, si la hay, y lo que dijo PostgreSQL.
export function explicar(error) {
  const original = String((error && error.message) || error || 'Error desconocido');
  for (const [re, f] of TRADUCCIONES) {
    const m = original.match(re);
    if (m) return { explicacion: f(m), original };
  }
  return { explicacion: 'PostgreSQL encontró un error en la consulta. Su mensaje está en inglés.', original };
}

export function traducir(error) {
  const original = String((error && error.message) || error || 'Error desconocido');
  for (const [re, f] of TRADUCCIONES) {
    const m = original.match(re);
    if (m) return f(m) + ' (' + original + ')';
  }
  return 'PostgreSQL dice: ' + original;
}

// COUNT(*) devuelve bigint: se pasa a número para pintarlo y compararlo igual que el simulador.
function valor(v) {
  if (typeof v === 'bigint') return Number(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (v && typeof v === 'object' && !(v instanceof Uint8Array)) return JSON.stringify(v);
  return v;
}

function aFilas(r) {
  const columnas = r.fields.map((f) => f.name);
  const filas = r.rows.slice(0, MAX_FILAS).map((fila) => fila.map(valor));
  return { columnas, filas, total: r.rows.length };
}

const ORDENES = /^\s*(SELECT|WITH|VALUES|TABLE|EXPLAIN|SHOW)\b/i;

// Quita comentarios y textos para contar sentencias y buscar palabras sin que «;» dentro de una comilla cuente.
export function limpiar(sql) {
  return String(sql || '').replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, ' ');
}

export async function crearMotor(PGlite, opciones = {}) {
  const avisos = [];
  const t0 = Date.now();
  const pg = await PGlite.create(Object.assign({}, opciones, {
    // Los avisos (por ejemplo «no hay transacción en curso») sirven para saber si quedó una abierta.
    // PGlite los pasa a la opción onNotice de cada consulta; aquí también se recogen los globales.
  }));
  const arranque = Date.now() - t0;

  async function exec(sql) {
    return pg.exec(sql, { rowMode: 'array', onNotice: (n) => avisos.push(n) });
  }

  // Cierra cualquier transacción que el alumno dejó abierta y devuelve si había una.
  async function cerrarTransaccion() {
    avisos.length = 0;
    await exec('ROLLBACK;');
    return !avisos.some((n) => n.code === '25P01'); // 25P01: no había transacción en curso
  }

  async function reiniciar(extra) {
    await cerrarTransaccion();
    await exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; SET search_path TO public;\n' + SEMILLA + (extra ? '\n' + extra : ''));
  }

  async function ejecutar(sql) {
    const texto = String(sql || '');
    if (texto.length > MAX_INPUT) return { ok: false, error: 'La consulta es demasiado larga (máximo 64 KB).', mensajes: [] };
    const sentencias = limpiar(texto).split(';').filter((s) => s.trim()).length;
    if (!sentencias) return { ok: true, tipo: 'vacio', mensaje: 'No hay nada que ejecutar todavía.', mensajes: [], columnas: [], filas: [] };
    const t = performance.now();
    let resultados;
    try {
      resultados = await exec(texto);
    } catch (e) {
      const error = traducir(e);
      return Object.assign({ ok: false, error, mensajes: [{ ok: false, texto: error }] }, explicar(e));
    }
    const ms = Math.round(performance.now() - t);
    // Se enseña el último resultado que tiene columnas (el último SELECT); si no hay, el último mensaje.
    const conFilas = resultados.filter((r) => r.fields && r.fields.length);
    const ultimo = conFilas[conFilas.length - 1];
    const mensajes = resultados.map((r, i) => ({
      ok: true,
      texto: 'Sentencia ' + (i + 1) + ': ' + (r.fields && r.fields.length ? r.rows.length + (r.rows.length === 1 ? ' fila' : ' filas')
        : (typeof r.affectedRows === 'number' && r.affectedRows ? r.affectedRows + (r.affectedRows === 1 ? ' fila cambiada' : ' filas cambiadas') : 'hecho'))
    }));
    if (ultimo) {
      const f = aFilas(ultimo);
      const esPlan = f.columnas.length === 1 && f.columnas[0] === 'QUERY PLAN';
      return {
        ok: true, tipo: esPlan ? 'explain' : (ORDENES.test(limpiar(texto).split(';').filter((s) => s.trim()).pop()) ? 'select' : 'mixto'),
        columnas: f.columnas, filas: f.filas, total: f.total, ms, mensajes,
        mensaje: f.total + (f.total === 1 ? ' fila' : ' filas') + (f.total > f.filas.length ? ' (se muestran ' + f.filas.length + ')' : '') + ' · ' + ms + ' ms en tu equipo'
      };
    }
    const cambiadas = resultados.reduce((s, r) => s + (r.affectedRows || 0), 0);
    return {
      ok: true, tipo: 'cambio', columnas: [], filas: [], ms, mensajes,
      mensaje: (sentencias === 1 ? 'Sentencia ejecutada' : sentencias + ' sentencias ejecutadas') +
        (cambiadas ? ': ' + cambiadas + (cambiadas === 1 ? ' fila cambiada' : ' filas cambiadas') : '') + ' · ' + ms + ' ms en tu equipo'
    };
  }

  // Tablas y columnas de la base para el explorador (y para comparar cómo quedó la base en la corrección).
  async function esquema() {
    const [cols] = await exec(
      "SELECT c.table_name, c.column_name, c.data_type, c.is_nullable, " +
      "EXISTS (SELECT 1 FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage k " +
      "ON tc.constraint_name = k.constraint_name AND tc.table_schema = k.table_schema " +
      "WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = 'public' AND k.table_name = c.table_name AND k.column_name = c.column_name) AS pk " +
      "FROM information_schema.columns c WHERE c.table_schema = 'public' ORDER BY c.table_name, c.ordinal_position;");
    const tablas = {};
    for (const [tabla, columna, tipo, nulo, pk] of cols.rows) {
      (tablas[tabla] = tablas[tabla] || { nombre: tabla, columnas: [] }).columnas.push({
        nombre: columna, tipo, pk, obligatoria: nulo === 'NO',
        def: tipo.replace('integer', 'INT').replace('text', 'TEXT').replace('character varying', 'VARCHAR').toUpperCase() + (pk ? ' PRIMARY KEY' : nulo === 'NO' ? ' NOT NULL' : '')
      });
    }
    const [idx] = await exec("SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname NOT LIKE '%_pkey' ORDER BY indexname;");
    const indices = idx.rows.map(([tabla, nombre, def]) => ({
      tabla, nombre, def, columnas: (def.match(/\(([^)]*)\)\s*$/) || ['', ''])[1].split(',').map((s) => s.trim())
    }));
    const lista = Object.values(tablas);
    for (const t of lista) {
      const [n] = await exec('SELECT count(*) FROM "' + t.nombre.replace(/"/g, '""') + '";');
      t.filas = Number(n.rows[0][0]);
    }
    return { tablas: lista, indices };
  }

  // Huella de cómo quedó la base: tablas, columnas con sus reglas, todas las filas e índices.
  async function firma() {
    const e = await esquema();
    const partes = [];
    for (const t of e.tablas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre))) {
      const cols = t.columnas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
      const lista = cols.map((c) => '"' + c.nombre.replace(/"/g, '""') + '"').join(', ');
      const [r] = await exec('SELECT ' + lista + ' FROM "' + t.nombre.replace(/"/g, '""') + '";');
      const filas = r.rows.map((f) => JSON.stringify(f.map(valor))).sort();
      partes.push([t.nombre, cols.map((c) => [c.nombre, c.pk, c.obligatoria || c.pk, /int/.test(c.tipo)]), filas]);
    }
    return JSON.stringify([partes, e.indices.map((i) => [i.nombre, i.tabla, i.columnas])]);
  }

  async function plan(sql) {
    const ultima = limpiar(sql).split(';').filter((s) => s.trim()).pop() || '';
    if (!/^\s*(SELECT|WITH)\b/i.test(ultima)) return { ok: false, error: 'El plan se calcula para un SELECT: escribe uno al final.' };
    // Se vuelve a ejecutar todo menos el último SELECT (por si crea índices) y se pide el plan de ese SELECT.
    const partes = String(sql).replace(/;\s*$/, '').split(';');
    const ultimoTexto = partes.pop();
    await reiniciar();
    try {
      if (partes.join(';').trim()) await exec(partes.join(';') + ';');
      const [r] = await exec('EXPLAIN ' + ultimoTexto + ';');
      return { ok: true, lineas: r.rows.map((f) => f[0]) };
    } catch (e) {
      return { ok: false, error: traducir(e) };
    }
  }

  return { pg, arranque, exec, reiniciar, ejecutar, esquema, firma, plan, cerrarTransaccion };
}
