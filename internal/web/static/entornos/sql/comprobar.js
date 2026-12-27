(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var SqlSimRef = root.SqlSim;
  if (!SqlSimRef && typeof require === 'function') {
    SqlSimRef = require('./sql-sim.js');
  }

  // Lo que queda al quitar comentarios y textos: así «LIMIT» dentro de una comilla no cuenta.
  function norm(s) {
    return String(s || '').replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').toUpperCase();
  }

  // Filas extra para la segunda pasada: así no aprueba una consulta que solo acierta por casualidad
  // (por ejemplo «precio > 100» cuando se pidió «desde 100»).
  var OTROS_DATOS =
    "INSERT INTO alumnos VALUES (8, 'Gael', 'gael@nexus.dev', 'Colombia', 22, 1), (9, 'Hugo', 'hugo@nexus.dev', 'Perú', 35, 0);" +
    "INSERT INTO productos VALUES (8, 'Base', 'audio', 100, 10), (9, 'Cable', 'video', 12, 60);" +
    "INSERT INTO pedidos VALUES (8, 'Gael', 415, 'pagado', '2026-12-20'), (9, 'Hugo', 60, 'cancelado', '2026-12-21');" +
    "INSERT INTO inscripciones VALUES (8, 8, 1, 80), (9, 2, 3, 15);";

  function ejecutarLimpio(sql, masDatos) {
    var sim = SqlSimRef.create();
    if (masDatos) sim.ejecutar(OTROS_DATOS);
    var res = sim.ejecutar(sql);
    return { res: res, st: sim.estado() };
  }

  function ok(msg) { return { ok: true, msg: msg }; }
  function no(msg) { return { ok: false, msg: msg }; }

  // Cada reto se compara con el resultado de una consulta de referencia: se aprueba cualquier forma
  // correcta de escribirlo y ninguna que devuelva otra cosa.
  //   usa: palabras que el reto pide practicar · orden: el orden de las filas cuenta
  //   columnasLibres: el enunciado no fija las columnas, vale pedir solo algunas
  var RETOS = {
    'SQL-1.1.1': {
      ref: 'SELECT * FROM alumnos;',
      bien: '¡Perfecto! Devolviste las 6 filas completas de alumnos.',
      mal: 'Asegúrate de consultar toda la tabla alumnos con SELECT * FROM alumnos;'
    },
    'SQL-1.2.1': {
      ref: 'SELECT nombre, pais FROM alumnos;',
      bien: '¡Muy bien! Solo devolviste nombre y pais.',
      mal: 'Pide exactamente las columnas nombre y pais desde alumnos.'
    },
    'SQL-1.3.1': {
      ref: 'SELECT DISTINCT pais FROM alumnos;', usa: ['DISTINCT'],
      bien: '¡Correcto! DISTINCT dejó los 4 países sin repetir.',
      mal: 'Usa SELECT DISTINCT pais FROM alumnos; para quitar duplicados.'
    },
    'SQL-1.4.1': {
      ref: 'SELECT nombre AS estudiante, correo AS email FROM alumnos;',
      bien: '¡Bien hecho! Aplicaste los alias estudiante y email.',
      mal: 'Usa AS para renombrar nombre como estudiante y correo como email.'
    },
    'SQL-2.1.1': {
      ref: 'SELECT * FROM alumnos WHERE pais = \'Colombia\';', columnasLibres: true,
      bien: '¡Muy bien! Filtraste los 2 alumnos de Colombia.',
      mal: 'Filtra con WHERE pais = \'Colombia\' en la tabla alumnos.'
    },
    'SQL-2.2.1': {
      ref: 'SELECT nombre, precio FROM productos WHERE precio >= 100;',
      bien: '¡Excelente! Filtraste los productos con precio >= 100.',
      mal: 'Usa WHERE precio >= 100 (con mayor o igual) en productos.'
    },
    'SQL-2.3.1': {
      ref: 'SELECT * FROM alumnos WHERE activo = 1 AND edad >= 22;', columnasLibres: true,
      bien: '¡Correcto! Combinaste activo = 1 AND edad >= 22.',
      mal: 'Usa AND para exigir ambas condiciones: activo = 1 AND edad >= 22.'
    },
    'SQL-2.4.1': {
      ref: 'SELECT * FROM pedidos WHERE estado IN (\'pagado\', \'enviado\');', usa: ['IN'], columnasLibres: true,
      bien: '¡Genial! Filtraste los 4 pedidos con IN.',
      mal: 'Usa WHERE estado IN (\'pagado\', \'enviado\') en pedidos.'
    },
    'SQL-3.1.1': {
      ref: 'SELECT nombre, precio FROM productos ORDER BY precio DESC;', usa: ['ORDER BY', 'DESC'], orden: true,
      bien: '¡Muy bien! Ordenaste los productos de mayor a menor precio.',
      mal: 'Añade ORDER BY precio DESC en productos.'
    },
    'SQL-3.2.1': {
      ref: 'SELECT nombre, precio FROM productos ORDER BY precio DESC LIMIT 3;', usa: ['ORDER BY', 'LIMIT'], orden: true,
      bien: '¡Top 3 listo! Combinaste ORDER BY precio DESC con LIMIT 3.',
      mal: 'Combina ORDER BY precio DESC y LIMIT 3 sobre productos.'
    },
    'SQL-3.3.1': {
      ref: 'SELECT * FROM productos ORDER BY id ASC LIMIT 2 OFFSET 2;', usa: ['LIMIT', 'OFFSET'], orden: true, columnasLibres: true,
      bien: '¡Correcto! Saltaste los 2 primeros y trajiste los ids 3 y 4.',
      mal: 'Usa ORDER BY id ASC LIMIT 2 OFFSET 2 en productos.'
    },
    'SQL-3.4.1': {
      ref: 'SELECT * FROM pedidos WHERE estado = \'pagado\' ORDER BY total DESC LIMIT 2;', usa: ['WHERE', 'ORDER BY', 'LIMIT'], orden: true, columnasLibres: true,
      bien: '¡Excelente! Filtraste pagados, ordenaste DESC y tomaste los 2 mayores.',
      mal: 'Combina WHERE estado = \'pagado\', ORDER BY total DESC y LIMIT 2 en pedidos.'
    },
    'SQL-4.1.1': {
      ref: 'INSERT INTO productos (id, nombre, categoria, precio, stock) VALUES (6, \'Laptop\', \'equipos\', 950, 8);',
      bien: '¡Perfecto! Insertaste el producto Laptop con precio 950.',
      mal: 'Inserta la fila de Laptop (precio 950, stock 8) en productos.'
    },
    'SQL-4.2.1': {
      ref: 'UPDATE pedidos SET estado = \'pagado\' WHERE id = 2;', usa: ['WHERE'],
      bien: '¡Muy bien! Solo actualizaste el pedido id 2.',
      mal: 'Usa UPDATE pedidos SET estado = \'pagado\' WHERE id = 2; para no modificar otros pedidos.'
    },
    'SQL-4.3.1': {
      ref: 'DELETE FROM pedidos WHERE id = 3;', usa: ['WHERE'],
      bien: '¡Correcto! Eliminaste únicamente el pedido id 3.',
      mal: 'Usa DELETE FROM pedidos WHERE id = 3; sin borrar toda la tabla.'
    },
    'SQL-4.4.1': {
      ref: 'UPDATE productos SET stock = 50 WHERE nombre = \'Mouse\';',
      bien: '¡Bien hecho! El stock de Mouse ahora es 50.',
      mal: 'Actualiza con UPDATE productos SET stock = 50 WHERE nombre = \'Mouse\';'
    },
    'SQL-5.1.1': {
      ref: 'SELECT COUNT(*) AS total_alumnos FROM alumnos;', usa: ['COUNT'],
      bien: '¡Correcto! Hay 6 alumnos registrados.',
      mal: 'Usa SELECT COUNT(*) AS total_alumnos FROM alumnos;'
    },
    'SQL-5.2.1': {
      ref: 'SELECT SUM(total) AS ingresos FROM pedidos WHERE estado = \'pagado\';', usa: ['SUM', 'WHERE'],
      bien: '¡Muy bien! Los ingresos de pedidos pagados suman 295.',
      mal: 'Usa SUM(total) AS ingresos FROM pedidos WHERE estado = \'pagado\';'
    },
    'SQL-5.3.1': {
      ref: 'SELECT pais, COUNT(*) AS cantidad FROM alumnos GROUP BY pais;', usa: ['GROUP BY', 'COUNT'],
      bien: '¡Perfecto! Agrupaste correctamente los alumnos por país.',
      mal: 'Usa GROUP BY pais junto con COUNT(*) AS cantidad en alumnos.'
    },
    'SQL-5.4.1': {
      ref: 'SELECT pais, COUNT(*) AS cantidad FROM alumnos GROUP BY pais HAVING COUNT(*) >= 2;', usa: ['GROUP BY', 'HAVING'],
      bien: '¡Excelente! HAVING conservó solo Colombia y México (>= 2 alumnos).',
      mal: 'Usa GROUP BY pais HAVING COUNT(*) >= 2 sobre alumnos.'
    },
    'SQL-6.1.1': {
      ref: 'SELECT alumnos.nombre, inscripciones.progreso FROM alumnos INNER JOIN inscripciones ON alumnos.id = inscripciones.alumno_id;', usa: ['JOIN'],
      bien: '¡Correcto! Uniste alumnos e inscripciones usando alumno_id.',
      mal: 'Haz INNER JOIN inscripciones ON alumnos.id = inscripciones.alumno_id.'
    },
    'SQL-6.2.1': {
      ref: 'SELECT c.titulo, i.progreso FROM inscripciones i INNER JOIN cursos c ON i.curso_id = c.id;', usa: ['JOIN'],
      bien: '¡Muy bien! Usaste alias cortos para unir inscripciones y cursos.',
      mal: 'Une inscripciones i con cursos c usando ON i.curso_id = c.id.'
    },
    'SQL-6.3.1': {
      ref: 'SELECT a.nombre, i.progreso FROM alumnos a LEFT JOIN inscripciones i ON a.id = i.alumno_id;', usa: ['LEFT JOIN'],
      bien: '¡Excelente! LEFT JOIN conservó también a Felipe sin inscripciones.',
      mal: 'Cambia INNER JOIN por LEFT JOIN para conservar todos los alumnos.'
    },
    'SQL-6.4.1': {
      ref: 'SELECT a.nombre, i.progreso FROM alumnos a INNER JOIN inscripciones i ON a.id = i.alumno_id WHERE i.progreso >= 80;', usa: ['JOIN', 'WHERE'],
      bien: '¡Bien hecho! Encontraste las 3 inscripciones con progreso >= 80.',
      mal: 'Añade WHERE i.progreso >= 80 al INNER JOIN entre alumnos e inscripciones.'
    },
    'SQL-7.1.1': {
      ref: 'CREATE TABLE tareas (id INT, titulo TEXT, completada INT);',
      bien: '¡Muy bien! Creaste la tabla tareas con sus 3 columnas.',
      mal: 'Crea la tabla tareas con id INT, titulo TEXT y completada INT.'
    },
    'SQL-7.2.1': {
      ref: 'CREATE TABLE proyectos (id INT PRIMARY KEY, nombre TEXT);',
      bien: '¡Excelente! La tabla proyectos tiene clave primaria en id.',
      mal: 'Define id INT PRIMARY KEY al crear la tabla proyectos.'
    },
    'SQL-7.3.1': {
      ref: 'CREATE TABLE comentarios (id INT PRIMARY KEY, texto TEXT NOT NULL);',
      bien: '¡Correcto! texto exige valor obligatorio (NOT NULL).',
      mal: 'Crea comentarios con texto TEXT NOT NULL.'
    },
    'SQL-7.4.1': {
      ref: 'ALTER TABLE alumnos ADD COLUMN ciudad TEXT;',
      bien: '¡Perfecto! Agregaste la columna ciudad a la tabla alumnos.',
      mal: 'Usa ALTER TABLE alumnos ADD COLUMN ciudad TEXT;'
    },
    'SQL-8.1.1': {
      ref: 'CREATE INDEX idx_alumnos_correo ON alumnos (correo);',
      bien: '¡Muy bien! Creaste el índice idx_alumnos_correo.',
      mal: 'Usa CREATE INDEX idx_alumnos_correo ON alumnos (correo);'
    },
    'SQL-8.2.1': {
      ref: 'BEGIN; UPDATE productos SET stock = 30 WHERE id = 1; COMMIT;', usa: ['BEGIN', 'COMMIT'],
      bien: '¡Excelente! Aplicaste el cambio en una transacción confirmada.',
      mal: 'Envuelve el UPDATE en BEGIN; ... COMMIT; para confirmar el stock en 30.'
    },
    'SQL-8.3.1': {
      ref: 'BEGIN; DELETE FROM pedidos WHERE id = 1; ROLLBACK;', usa: ['BEGIN', 'DELETE', 'ROLLBACK'],
      bien: '¡Correcto! ROLLBACK protegió el pedido id 1.',
      mal: 'Ejecuta BEGIN; DELETE FROM pedidos WHERE id = 1; ROLLBACK;'
    },
    'SQL-8.4.1': {
      ref: 'CREATE INDEX idx_productos_cat_precio ON productos (categoria, precio);',
      bien: '¡Nivel SQL-8 completado! Creaste el índice compuesto correctamente.',
      mal: 'Usa CREATE INDEX idx_productos_cat_precio ON productos (categoria, precio);'
    }
  };

  // «i.progreso» e «inscripciones.progreso» son la misma columna.
  function corto(c) { return String(c).toLowerCase().split('.').pop(); }

  function firmaFilas(filas, columnas, orden) {
    var f = filas.map(function (x) { return JSON.stringify(columnas.map(function (c) { return x[c] === undefined ? null : x[c]; })); });
    return JSON.stringify(orden ? f : f.sort());
  }

  function compararSelect(reto, res, ref) {
    if (res.tipo !== 'select') return no('Este reto se resuelve con un SELECT. ' + reto.mal);
    var mias = res.columnas.map(corto);
    var suyas = ref.columnas.map(corto);
    var usadas = ref.columnas;
    if (mias.join() !== suyas.join()) {
      var sirve = reto.columnasLibres && mias.every(function (c) { return suyas.indexOf(c) >= 0; });
      if (!sirve) {
        return no('El resultado debe tener ' + (suyas.length === 1 ? 'la columna ' : 'las columnas, en este orden: ') + suyas.join(', ') +
          '. El tuyo tiene: ' + mias.join(', ') + '.');
      }
      usadas = mias.map(function (c) { return ref.columnas[suyas.indexOf(c)]; });
    }
    if (res.filas.length !== ref.filas.length) {
      return no(reto.mal + ' Tu consulta devolvió ' + res.filas.length + (res.filas.length === 1 ? ' fila' : ' filas') + ' y se esperaban ' + ref.filas.length + '.');
    }
    return firmaFilas(res.filas, res.columnas, reto.orden) === firmaFilas(ref.filas, usadas, reto.orden) ? ok(reto.bien) : no(reto.mal);
  }

  // Cómo quedó la base: tablas, columnas con sus reglas, filas e índices.
  function firmaBase(st) {
    return JSON.stringify([
      Object.keys(st.tablas).sort().map(function (n) {
        var t = st.tablas[n];
        var cols = t.columnas.slice().sort();
        return [n, cols, cols.map(function (c) {
          var d = t.definiciones[c] || '';
          return [/PRIMARY KEY/.test(d), /NOT NULL|PRIMARY KEY/.test(d), /^(INT|BIGINT|SMALLINT|SERIAL)/.test(d)];
        }), firmaFilas(t.filas, cols, false)];
      }),
      st.indices.map(function (i) { return [i.nombre, i.tabla, i.columnas]; })
    ]);
  }

  function validar(id, sql) {
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(sql || '');
    if (entrada.length > MAX_INPUT) {
      return no('La consulta es demasiado larga (máximo 64 KB).');
    }
    var reto = RETOS[id];
    var mio = ejecutarLimpio(entrada);
    if (!mio.res.ok) return no(mio.res.error);
    var texto = norm(entrada);
    var falta = (reto.usa || []).filter(function (p) { return !new RegExp('\\b' + p.replace(' ', '\\s+(OUTER\\s+)?') + '\\b').test(texto); });
    var ref = ejecutarLimpio(reto.ref);
    if (ref.res.tipo === 'select') {
      var r = compararSelect(reto, mio.res, ref.res);
      if (r.ok && !compararSelect(reto, ejecutarLimpio(entrada, true).res, ejecutarLimpio(reto.ref, true).res).ok) {
        r = no('Con estos datos sale bien, pero con otras filas daría un resultado equivocado. ' + reto.mal);
      }
      return r.ok && falta.length ? no('El resultado es correcto, pero este reto practica ' + falta.join(' y ') + '. ' + reto.mal) : r;
    }
    if (mio.st.enTransaccion) return no('La transacción quedó abierta: ciérrala con COMMIT o ROLLBACK.');
    if (firmaBase(mio.st) !== firmaBase(ref.st) || falta.length) return no(reto.mal);
    return ok(reto.bien);
  }

  // retos, otrosDatos y norm también los usa el prototipo con PostgreSQL real (entornos/sql-pg).
  var api = { validar: validar, total: Object.keys(RETOS).length, retos: RETOS, otrosDatos: OTROS_DATOS, norm: norm };
  root.SqlComprobar = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
