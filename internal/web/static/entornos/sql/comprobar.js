(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var SqlSimRef = root.SqlSim;
  if (!SqlSimRef && typeof require === 'function') {
    SqlSimRef = require('./sql-sim.js');
  }

  function norm(s) {
    return String(s || '').replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').trim();
  }

  function ejecutarLimpio(sql) {
    var sim = SqlSimRef.create();
    var res = sim.ejecutar(sql);
    return { res: res, st: sim.estado() };
  }

  function cols(res) {
    return (res && res.columnas ? res.columnas : []).map(function (c) { return String(c).toLowerCase(); });
  }

  function ok(msg) { return { ok: true, msg: msg }; }
  function no(msg) { return { ok: false, msg: msg }; }

  var VALIDADORES = {
    'SQL-1.1.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (/SELECT\s+\*\s+FROM\s+ALUMNOS\b/.test(n) && r.filas.length === 6)
        ? ok('¡Perfecto! Devolviste las 6 filas completas de alumnos.')
        : no('Asegúrate de consultar toda la tabla alumnos con SELECT * FROM alumnos;.');
    },
    'SQL-1.2.1': function (sql) {
      var r = ejecutarLimpio(sql).res;
      var c = cols(r);
      if (!r.ok) return no(r.error);
      return (c.length === 2 && c[0] === 'nombre' && c[1] === 'pais' && r.filas.length === 6)
        ? ok('¡Muy bien! Solo devolviste nombre y pais.')
        : no('Pide exactamente las columnas nombre y pais desde alumnos.');
    },
    'SQL-1.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('DISTINCT') >= 0 && cols(r).indexOf('pais') >= 0 && r.filas.length === 4)
        ? ok('¡Correcto! DISTINCT dejó los 4 países sin repetir.')
        : no('Usa SELECT DISTINCT pais FROM alumnos; para quitar duplicados.');
    },
    'SQL-1.4.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      var c = cols(r);
      if (!r.ok) return no(r.error);
      return (n.indexOf(' AS ') >= 0 && c.length === 2 && c[0] === 'estudiante' && c[1] === 'email')
        ? ok('¡Bien hecho! Aplicaste los alias estudiante y email.')
        : no('Usa AS para renombrar nombre como estudiante y correo como email.');
    },
    'SQL-2.1.1': function (sql) {
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (r.filas.length === 2 && r.filas.every(function (f) { return f.pais === 'Colombia'; }))
        ? ok('¡Muy bien! Filtraste los 2 alumnos de Colombia.')
        : no('Filtra con WHERE pais = \'Colombia\' en la tabla alumnos.');
    },
    'SQL-2.2.1': function (sql) {
      var n = norm(sql);
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (/>=/.test(n) && r.filas.length === 2 && r.filas.every(function (f) { return f.precio >= 100; }))
        ? ok('¡Excelente! Filtraste los productos con precio >= 100.')
        : no('Usa WHERE precio >= 100 (con mayor o igual) en productos.');
    },
    'SQL-2.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf(' AND ') >= 0 && r.filas.length === 3 && r.filas.every(function (f) { return f.activo === 1 && f.edad >= 22; }))
        ? ok('¡Correcto! Combinaste activo = 1 AND edad >= 22.')
        : no('Usa AND para exigir ambas condiciones: activo = 1 AND edad >= 22.');
    },
    'SQL-2.4.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (/\bIN\s*\(/.test(n) && r.filas.length === 4)
        ? ok('¡Genial! Filtraste los 4 pedidos con IN.')
        : no('Usa WHERE estado IN (\'pagado\', \'enviado\') en pedidos.');
    },
    'SQL-3.1.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('ORDER BY') >= 0 && n.indexOf('DESC') >= 0 && r.filas.length === 5 && r.filas[0].precio === 280)
        ? ok('¡Muy bien! Ordenaste los productos de mayor a menor precio.')
        : no('Añade ORDER BY precio DESC en productos.');
    },
    'SQL-3.2.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('ORDER BY') >= 0 && n.indexOf('DESC') >= 0 && n.indexOf('LIMIT 3') >= 0 && r.filas.length === 3 && r.filas[0].precio === 280)
        ? ok('¡Top 3 listo! Combinaste ORDER BY precio DESC con LIMIT 3.')
        : no('Combina ORDER BY precio DESC y LIMIT 3 sobre productos.');
    },
    'SQL-3.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('LIMIT 2') >= 0 && n.indexOf('OFFSET 2') >= 0 && r.filas.length === 2 && r.filas[0].id === 3)
        ? ok('¡Correcto! Saltaste los 2 primeros y trajiste los ids 3 y 4.')
        : no('Usa ORDER BY id ASC LIMIT 2 OFFSET 2 en productos.');
    },
    'SQL-3.4.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('WHERE') >= 0 && n.indexOf('ORDER BY') >= 0 && n.indexOf('LIMIT 2') >= 0 && r.filas.length === 2 && r.filas[0].total === 130)
        ? ok('¡Excelente! Filtraste pagados, ordenaste DESC y tomaste los 2 mayores.')
        : no('Combina WHERE estado = \'pagado\', ORDER BY total DESC y LIMIT 2 en pedidos.');
    },
    'SQL-4.1.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var existe = out.st.tablas.productos.filas.some(function (f) { return f.nombre === 'Laptop' && f.precio === 950; });
      return existe ? ok('¡Perfecto! Insertaste el producto Laptop con precio 950.') : no('Inserta la fila de Laptop (precio 950, stock 8) en productos.');
    },
    'SQL-4.2.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var p2 = out.st.tablas.pedidos.filas.filter(function (f) { return f.id === 2; })[0];
      var p4 = out.st.tablas.pedidos.filas.filter(function (f) { return f.id === 4; })[0];
      return (n.indexOf('WHERE') >= 0 && p2 && p2.estado === 'pagado' && p4 && p4.estado === 'enviado')
        ? ok('¡Muy bien! Solo actualizaste el pedido id 2.')
        : no('Usa UPDATE pedidos SET estado = \'pagado\' WHERE id = 2; para no modificar otros pedidos.');
    },
    'SQL-4.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var filas = out.st.tablas.pedidos.filas;
      return (n.indexOf('WHERE') >= 0 && filas.length === 4 && !filas.some(function (f) { return f.id === 3; }))
        ? ok('¡Correcto! Eliminaste únicamente el pedido id 3.')
        : no('Usa DELETE FROM pedidos WHERE id = 3; sin borrar toda la tabla.');
    },
    'SQL-4.4.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var mouse = out.st.tablas.productos.filas.filter(function (f) { return f.nombre === 'Mouse'; })[0];
      return (mouse && mouse.stock === 50)
        ? ok('¡Bien hecho! El stock de Mouse ahora es 50.')
        : no('Actualiza con UPDATE productos SET stock = 50 WHERE nombre = \'Mouse\';.');
    },
    'SQL-5.1.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('COUNT') >= 0 && r.filas.length === 1 && r.filas[0].total_alumnos === 6)
        ? ok('¡Correcto! Hay 6 alumnos registrados.')
        : no('Usa SELECT COUNT(*) AS total_alumnos FROM alumnos;.');
    },
    'SQL-5.2.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('SUM(') >= 0 && n.indexOf('WHERE') >= 0 && r.filas.length === 1 && r.filas[0].ingresos === 295)
        ? ok('¡Muy bien! Los ingresos de pedidos pagados suman 295.')
        : no('Usa SUM(total) AS ingresos FROM pedidos WHERE estado = \'pagado\';.');
    },
    'SQL-5.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('GROUP BY') >= 0 && r.filas.length === 4)
        ? ok('¡Perfecto! Agrupaste correctamente los alumnos por país.')
        : no('Usa GROUP BY pais junto con COUNT(*) AS cantidad en alumnos.');
    },
    'SQL-5.4.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('GROUP BY') >= 0 && n.indexOf('HAVING') >= 0 && r.filas.length === 2)
        ? ok('¡Excelente! HAVING conservó solo Colombia y México (>= 2 alumnos).')
        : no('Usa GROUP BY pais HAVING COUNT(*) >= 2 sobre alumnos.');
    },
    'SQL-6.1.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('INNER JOIN') >= 0 && n.indexOf('ALUMNO_ID') >= 0 && r.filas.length === 6)
        ? ok('¡Correcto! Uniste alumnos e inscripciones usando alumno_id.')
        : no('Haz INNER JOIN inscripciones ON alumnos.id = inscripciones.alumno_id.');
    },
    'SQL-6.2.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('INNER JOIN') >= 0 && n.indexOf('CURSO_ID') >= 0 && cols(r).indexOf('titulo') >= 0 && r.filas.length === 6)
        ? ok('¡Muy bien! Usaste alias cortos para unir inscripciones y cursos.')
        : no('Une inscripciones i con cursos c usando ON i.curso_id = c.id.');
    },
    'SQL-6.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('LEFT JOIN') >= 0 && r.filas.length === 7)
        ? ok('¡Excelente! LEFT JOIN conservó también a Felipe sin inscripciones.')
        : no('Cambia INNER JOIN por LEFT JOIN para conservar todos los alumnos.');
    },
    'SQL-6.4.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var r = ejecutarLimpio(sql).res;
      if (!r.ok) return no(r.error);
      return (n.indexOf('INNER JOIN') >= 0 && n.indexOf('WHERE') >= 0 && r.filas.length === 3)
        ? ok('¡Bien hecho! Encontraste las 3 inscripciones con progreso >= 80.')
        : no('Añade WHERE i.progreso >= 80 al INNER JOIN entre alumnos e inscripciones.');
    },
    'SQL-7.1.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var t = out.st.tablas.tareas;
      return (t && t.columnas.indexOf('id') >= 0 && t.columnas.indexOf('titulo') >= 0 && t.columnas.indexOf('completada') >= 0)
        ? ok('¡Muy bien! Creaste la tabla tareas con sus 3 columnas.')
        : no('Crea la tabla tareas con id INT, titulo TEXT y completada INT.');
    },
    'SQL-7.2.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var t = out.st.tablas.proyectos;
      return (t && t.definiciones.id && t.definiciones.id.indexOf('PRIMARY KEY') >= 0)
        ? ok('¡Excelente! La tabla proyectos tiene clave primaria en id.')
        : no('Define id INT PRIMARY KEY al crear la tabla proyectos.');
    },
    'SQL-7.3.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var t = out.st.tablas.comentarios;
      return (t && t.definiciones.texto && t.definiciones.texto.indexOf('NOT NULL') >= 0)
        ? ok('¡Correcto! texto exige valor obligatorio (NOT NULL).')
        : no('Crea comentarios con texto TEXT NOT NULL.');
    },
    'SQL-7.4.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      return (out.st.tablas.alumnos.columnas.indexOf('ciudad') >= 0)
        ? ok('¡Perfecto! Agregaste la columna ciudad a la tabla alumnos.')
        : no('Usa ALTER TABLE alumnos ADD COLUMN ciudad TEXT;.');
    },
    'SQL-8.1.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var okIdx = out.st.indices.some(function (i) { return i.nombre === 'idx_alumnos_correo' && i.tabla === 'alumnos'; });
      return okIdx ? ok('¡Muy bien! Creaste el índice idx_alumnos_correo.') : no('Usa CREATE INDEX idx_alumnos_correo ON alumnos (correo);.');
    },
    'SQL-8.2.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var p1 = out.st.tablas.productos.filas.filter(function (f) { return f.id === 1; })[0];
      return (n.indexOf('BEGIN') >= 0 && n.indexOf('COMMIT') >= 0 && p1 && p1.stock === 30)
        ? ok('¡Excelente! Aplicaste el cambio en una transacción confirmada.')
        : no('Envuelve el UPDATE en BEGIN; ... COMMIT; para confirmar el stock en 30.');
    },
    'SQL-8.3.1': function (sql) {
      var n = norm(sql).toUpperCase();
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var p1 = out.st.tablas.pedidos.filas.some(function (f) { return f.id === 1; });
      return (n.indexOf('BEGIN') >= 0 && n.indexOf('ROLLBACK') >= 0 && p1)
        ? ok('¡Correcto! ROLLBACK protegió el pedido id 1.')
        : no('Ejecuta BEGIN; DELETE FROM pedidos WHERE id = 1; ROLLBACK;.');
    },
    'SQL-8.4.1': function (sql) {
      var out = ejecutarLimpio(sql);
      if (!out.res.ok) return no(out.res.error);
      var okIdx = out.st.indices.some(function (i) {
        return i.nombre === 'idx_productos_cat_precio' && i.tabla === 'productos' && i.columnas.length === 2;
      });
      return okIdx
        ? ok('¡Nivel SQL-8 completado! Creaste el índice compuesto correctamente.')
        : no('Usa CREATE INDEX idx_productos_cat_precio ON productos (categoria, precio);.');
    }
  };

  function validar(id, sql) {
    if (!Object.prototype.hasOwnProperty.call(VALIDADORES, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(sql || '');
    if (entrada.length > MAX_INPUT) {
      return no('La consulta es demasiado larga (máximo 64 KB).');
    }
    return VALIDADORES[id](entrada);
  }

  var api = { validar: validar, total: Object.keys(VALIDADORES).length };
  root.SqlComprobar = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
