(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-sql');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var tallerEl = document.getElementById('taller');
  var arbolEl = document.getElementById('arbol');
  var planEl = document.getElementById('vista-plan');
  var mensajesEl = document.getElementById('res-mensajes');
  var resEstadoEl = document.getElementById('res-estado');
  var resMensajeEl = document.getElementById('res-mensaje');
  var resTablaEl = document.getElementById('res-tabla');
  var resTheadEl = document.getElementById('res-thead');
  var resTbodyEl = document.getElementById('res-tbody');
  var resVacioEl = document.getElementById('res-vacio');

  var sim = null;
  var comprobacion = null;
  var generacionActual = 0;
  var esperaBorrador = null;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  function programarBorrador() {
    var gen = generacionActual;
    clearTimeout(esperaBorrador);
    esperaBorrador = setTimeout(function () {
      esperaBorrador = null;
      avisar('cambio', { codigo: editorEl.value, generacion: gen });
    }, 250);
  }

  editorEl.addEventListener('input', programarBorrador);
  NexusTeclas.poner(editorEl, { correr: ejecutarConsulta, barra: document.getElementById('atajos') });
  editorEl.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      ejecutarConsulta();
    }
  });

  // ---------- Atajos: se escriben donde está el cursor ----------

  var atajosEl = document.getElementById('atajos');
  atajosEl.addEventListener('mousedown', function (e) { e.preventDefault(); }); // el teclado no se cierra
  atajosEl.addEventListener('click', function (e) {
    if (!e.target.classList.contains('atajo')) return;
    var antes = editorEl.value.slice(0, editorEl.selectionStart);
    var desde = editorEl.selectionStart;
    var texto = (antes && !/\s$/.test(antes) ? ' ' : '') + e.target.textContent + ' ';
    editorEl.setRangeText(texto, desde, editorEl.selectionEnd, 'end');
    editorEl.focus();
    programarBorrador();
  });

  // ---------- Vistas: consulta, bases (teléfono), estructura y plan ----------

  var MOTORES = {
    pg: { conexion: 'postgres@5432', usar: function (b) { return '\\c ' + b; } },
    my: { conexion: 'root@3306', usar: function (b) { return 'USE ' + b + ';'; } }
  };
  var motor = 'pg';
  var bases = [];
  var abiertos = Object.create(null); // qué bases y tablas abrió o cerró el alumno

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }
  function boton(clase, texto, alPulsar) {
    var b = nodo('button', clase, texto);
    b.type = 'button';
    b.addEventListener('click', alPulsar);
    return b;
  }

  var pestanas = Array.prototype.slice.call(document.querySelectorAll('#pestanas button'));
  function elegirVista(vista) {
    tallerEl.setAttribute('data-vista', vista);
    pestanas.forEach(function (b) {
      var activa = b.getAttribute('data-vista') === vista;
      b.setAttribute('aria-selected', activa ? 'true' : 'false');
      b.tabIndex = activa ? 0 : -1;
    });
    if (vista === 'plan') pintarPlan();
  }
  pestanas.forEach(function (b) {
    b.addEventListener('click', function () { elegirVista(b.getAttribute('data-vista')); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var visibles = pestanas.filter(function (x) { return x.offsetParent; });
      var otra = visibles[(visibles.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1) + visibles.length) % visibles.length];
      elegirVista(otra.getAttribute('data-vista'));
      otra.focus();
    });
  });

  // Las acciones del explorador escriben SQL de verdad al final de la consulta y la ejecutan: así el alumno ve
  // qué comando hay detrás del botón, y al volver a abrir el reto queda todo igual.
  function escribirYEjecutar(sql) {
    editorEl.value = root.SqlSim.agregar(editorEl.value, sql);
    editorEl.scrollTop = editorEl.scrollHeight;
    programarBorrador();
    elegirVista('consulta');
    ejecutarConsulta();
  }

  function desplegable(clave, clase, abierto) {
    var d = nodo('details', clase);
    d.open = Object.prototype.hasOwnProperty.call(abiertos, clave) ? abiertos[clave] : abierto;
    d.addEventListener('toggle', function () { abiertos[clave] = d.open; });
    return d;
  }

  function renderBases(lista) {
    bases = lista || [];
    var activa = bases.filter(function (b) { return b.activa; })[0] || { nombre: '', tablas: [] };
    document.getElementById('titulo-bases').textContent = 'Bases (' + bases.length + ')';
    document.getElementById('tab-bases').textContent = 'Bases (' + bases.length + ')';
    document.getElementById('conexion').textContent = MOTORES[motor].conexion + ' · ' + activa.nombre;
    avisar('barra', { texto: activa.nombre + ' · ' + activa.tablas.length + (activa.tablas.length === 1 ? ' tabla' : ' tablas') + ' · ' + bases.length + (bases.length === 1 ? ' base' : ' bases') });
    arbolEl.textContent = '';
    bases.forEach(function (b) {
      var d = desplegable(b.nombre, 'base' + (b.activa ? ' base-activa' : ''), b.activa);
      var sum = nodo('summary');
      sum.appendChild(nodo('span', 'base-nombre', b.nombre));
      if (b.protegida && !b.activa) sum.appendChild(nodo('span', 'insignia', 'Protegida'));
      if (b.activa) sum.appendChild(nodo('span', 'insignia insignia-activa', 'Activa'));
      d.appendChild(sum);
      if (!b.tablas.length) d.appendChild(nodo('p', 'sin-tablas', 'Sin tablas todavía.'));
      b.tablas.forEach(function (t) {
        var td = desplegable(b.nombre + '.' + t.nombre, 'tabla', false);
        var ts = nodo('summary');
        ts.appendChild(nodo('span', 'tabla-nombre', t.nombre));
        ts.appendChild(nodo('span', 'tabla-conteo', t.filas + (t.filas === 1 ? ' fila' : ' filas')));
        td.appendChild(ts);
        var ul = nodo('ul', 'columnas');
        t.columnas.forEach(function (c) {
          var li = nodo('li');
          li.appendChild(nodo('span', null, c.nombre));
          li.appendChild(nodo('span', 'columna-tipo', c.def));
          ul.appendChild(li);
        });
        td.appendChild(ul);
        if (b.activa) td.appendChild(boton('btn-usar', 'Ver sus filas', function () { escribirYEjecutar('SELECT * FROM ' + t.nombre + ';'); }));
        d.appendChild(td);
      });
      if (!b.activa) d.appendChild(boton('btn-usar', 'Usar ' + b.nombre, function () { escribirYEjecutar(MOTORES[motor].usar(b.nombre)); }));
      arbolEl.appendChild(d);
    });
    pintarEstructura(activa);
  }

  // Cómo escribiría cada motor las tablas de la base activa.
  function pintarEstructura(b) {
    var my = motor === 'my';
    function q(n) { return my ? '`' + n + '`' : n; }
    var partes = b.tablas.map(function (t) {
      var claves = [];
      var lineas = t.columnas.map(function (c) {
        var def = c.def;
        if (/PRIMARY KEY/.test(def)) { claves.push(c.nombre); def = def.replace(/ ?PRIMARY KEY/, '').trim(); }
        def = def.replace(/^(INTEGER|INT)\b/, my ? 'int' : 'integer').replace(/^VARCHAR\b/, my ? 'varchar' : 'character varying').replace(/^TEXT\b/, 'text');
        if (claves[claves.length - 1] === c.nombre && !/NOT NULL/.test(def)) def += ' NOT NULL';
        if (!my) def = def.replace(/ ?AUTO_INCREMENT/, '') + (/AUTO_INCREMENT/.test(def) ? ' GENERATED BY DEFAULT AS IDENTITY' : '');
        return '  ' + q(c.nombre) + ' ' + def;
      });
      if (claves.length) lineas.push('  PRIMARY KEY (' + claves.map(q).join(', ') + ')');
      var propios = b.indices.filter(function (x) { return x.tabla === t.nombre; });
      if (my) propios.forEach(function (x) { lineas.push('  KEY ' + q(x.nombre) + ' (' + x.columnas.map(q).join(', ') + ')'); });
      return 'CREATE TABLE ' + (my ? '' : 'public.') + q(t.nombre) + ' (\n' + lineas.join(',\n') + '\n)' + (my ? ' ENGINE=InnoDB' : '') + ';' +
        (my ? '' : propios.map(function (x) { return '\nCREATE INDEX ' + x.nombre + ' ON public.' + t.nombre + ' USING btree (' + x.columnas.join(', ') + ');'; }).join(''));
    });
    document.getElementById('ddl').textContent = '-- Base ' + b.nombre + ', como la escribe ' + (my ? 'MySQL' : 'PostgreSQL') + '\n\n' + (partes.join('\n\n') || '-- Todavía no tiene tablas.');
  }

  function tarjetaPlan(titulo, plan, clase) {
    var art = nodo('article', 'plan ' + clase);
    var cab = nodo('div', 'plan-cab');
    cab.appendChild(nodo('h3', null, titulo));
    cab.appendChild(nodo('span', 'insignia', plan.plan.map(function (a) { return a.tipo; }).filter(function (t, i, l) { return l.indexOf(t) === i; }).join(' + ') || 'Sin tablas'));
    art.appendChild(cab);
    plan.plan.forEach(function (a) {
      art.appendChild(nodo('p', null, a.indice
        ? 'En ' + a.tabla + ' va directo con ' + a.indice + (a.leidas === null ? '.' : ': lee ' + a.leidas + ' de ' + a.filas + ' filas.')
        : 'En ' + a.tabla + ' recorre las ' + a.filas + ' filas.'));
    });
    art.appendChild(nodo('pre', 'plan-texto', plan.filas.map(function (f) { return f.plan; }).join('\n')));
    return art;
  }

  function pintarPlan() {
    planEl.textContent = '';
    if (!sim) return;
    sim.reiniciar();
    var r = sim.planes(editorEl.value);
    if (!r.ok) { planEl.appendChild(nodo('p', 'plan-nota', r.error)); return; }
    var usaPropio = JSON.stringify(r.con.filas) !== JSON.stringify(r.sin.filas);
    var rejilla = nodo('div', 'plan-rejilla');
    if (usaPropio) {
      rejilla.appendChild(tarjetaPlan('Antes · Sin tu índice', r.sin, 'plan-lento'));
      rejilla.appendChild(tarjetaPlan('Ahora · Con tu índice', r.con, 'plan-rapido'));
    } else rejilla.appendChild(tarjetaPlan('Tu consulta', r.con, r.con.plan.some(function (a) { return a.indice; }) ? 'plan-rapido' : 'plan-lento'));
    planEl.appendChild(rejilla);
    var mejorable = r.con.plan.filter(function (a) { return a.sugerida; })[0];
    if (mejorable) {
      planEl.appendChild(nodo('p', 'plan-nota', 'Para no recorrer toda la tabla, prueba este índice antes del SELECT y vuelve a mirar el plan:'));
      planEl.appendChild(nodo('pre', 'plan-texto', 'CREATE INDEX idx_' + mejorable.tabla + '_' + mejorable.sugerida + ' ON ' + mejorable.tabla + ' (' + mejorable.sugerida + ');'));
    }
    planEl.appendChild(nodo('p', 'plan-nota', 'Se cuentan filas leídas, no tiempo: estas tablas son pequeñas y un servidor real quizá las leería enteras.'));
  }

  function usarMotor(cual) {
    motor = cual;
    tallerEl.setAttribute('data-motor', motor);
    Array.prototype.forEach.call(document.querySelectorAll('.motor'), function (o) { o.setAttribute('aria-pressed', o.getAttribute('data-motor') === motor ? 'true' : 'false'); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.motor'), function (b) {
    b.addEventListener('click', function () { usarMotor(b.getAttribute('data-motor')); renderBases(bases); });
  });
  // Con el catálogo de Bases de datos, el motor ya está escogido: se ve cuál es y no se cambia aquí.
  function fijarMotor(cual) {
    if (cual !== 'pg' && cual !== 'my') return;
    usarMotor(cual);
    document.querySelector('.motores').hidden = true;
    var fijo = document.getElementById('motor-fijo');
    fijo.textContent = cual === 'my' ? 'MySQL' : 'PostgreSQL';
    fijo.hidden = false;
  }
  document.getElementById('btn-plan').addEventListener('click', function () { elegirVista('plan'); });

  function verSalida(mensajes) {
    document.getElementById('ver-resultados').setAttribute('aria-pressed', mensajes ? 'false' : 'true');
    document.getElementById('ver-mensajes').setAttribute('aria-pressed', mensajes ? 'true' : 'false');
    document.getElementById('res-envoltura').hidden = mensajes;
    mensajesEl.hidden = !mensajes;
  }
  document.getElementById('ver-resultados').addEventListener('click', function () { verSalida(false); });
  document.getElementById('ver-mensajes').addEventListener('click', function () { verSalida(true); });
  function renderMensajes(lista) {
    document.getElementById('ver-mensajes').textContent = 'Mensajes (' + lista.length + ')';
    mensajesEl.textContent = '';
    lista.forEach(function (m) { mensajesEl.appendChild(nodo('li', m.ok ? 'mensaje-ok' : 'mensaje-error', m.texto)); });
  }

  // ---------- Diálogo «Nueva base de datos» ----------

  var dialogo = document.getElementById('dialogo-bd');
  var nombreBd = document.getElementById('nombre-bd');
  var plantillaBd = document.getElementById('plantilla-bd');
  var errorBd = document.getElementById('error-bd');
  var EJEMPLO = '\nCREATE TABLE clientes (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL);' +
    '\nCREATE TABLE productos (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL, precio INT);' +
    "\nINSERT INTO clientes VALUES (1, 'Lucía'), (2, 'Mateo');" +
    "\nINSERT INTO productos VALUES (1, 'Cuaderno', 12), (2, 'Lápiz', 3);";
  function sqlNueva(nombre) {
    return 'CREATE DATABASE ' + nombre + ';\n' + MOTORES[motor].usar(nombre) + (plantillaBd.value === 'ejemplo' ? EJEMPLO : '');
  }
  function previa() {
    errorBd.textContent = '';
    nombreBd.removeAttribute('aria-invalid');
    document.getElementById('previa-bd').textContent = sqlNueva(nombreBd.value.trim() || 'mi_tienda');
  }
  nombreBd.addEventListener('input', previa);
  plantillaBd.addEventListener('change', previa);
  document.getElementById('btn-nueva-bd').addEventListener('click', function () {
    nombreBd.value = '';
    plantillaBd.value = 'vacia';
    previa();
    dialogo.showModal();
    nombreBd.focus();
  });
  document.getElementById('cancelar-bd').addEventListener('click', function () { dialogo.close(); });
  document.getElementById('crear-bd').addEventListener('click', crearBase);
  nombreBd.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    crearBase();
  });
  function crearBase() {
    var nombre = nombreBd.value.trim();
    var error = !nombre ? 'Escribe un nombre.'
      : !/^[a-z_][a-z0-9_]*$/.test(nombre) ? 'Usa solo minúsculas sin tilde, números y guion bajo, y no empieces por un número.'
      : bases.some(function (b) { return b.nombre === nombre; }) ? 'Ya hay una base con ese nombre.' : '';
    if (!error) { // el simulador tiene la última palabra: palabras reservadas, límite de bases…
      var prueba = root.SqlSim.create().ejecutar(root.SqlSim.agregar(editorEl.value, sqlNueva(nombre)));
      if (!prueba.ok) error = prueba.error;
    }
    if (error) {
      errorBd.textContent = error;
      nombreBd.setAttribute('aria-invalid', 'true');
      nombreBd.focus();
      return;
    }
    dialogo.close();
    escribirYEjecutar(sqlNueva(nombre));
  }

  function renderResultado(res) {
    resTablaEl.classList.toggle('es-plan', res.tipo === 'explain');
    resTheadEl.textContent = '';
    resTbodyEl.textContent = '';

    if (!res.ok) {
      resEstadoEl.textContent = 'Error';
      resEstadoEl.setAttribute('data-nivel', 'error');
      resMensajeEl.textContent = res.error || 'No se pudo ejecutar la consulta.';
      resTablaEl.hidden = true;
      resVacioEl.hidden = false;
      resVacioEl.textContent = res.error || 'Revisa la sintaxis de tu consulta SQL.';
      return;
    }

    resEstadoEl.textContent = 'OK';
    resEstadoEl.setAttribute('data-nivel', 'ok');
    resMensajeEl.textContent = res.mensaje || 'Consulta ejecutada.';

    if (res.columnas && res.columnas.length > 0 && res.filas && res.filas.length > 0) {
      var trHead = document.createElement('tr');
      res.columnas.forEach(function (col) {
        var th = document.createElement('th');
        th.textContent = col;
        trHead.appendChild(th);
      });
      resTheadEl.appendChild(trHead);

      res.filas.forEach(function (fila) {
        var tr = document.createElement('tr');
        res.columnas.forEach(function (col) {
          var td = document.createElement('td');
          var v = fila[col];
          td.textContent = v === null || v === undefined ? 'NULL' : String(v);
          tr.appendChild(td);
        });
        resTbodyEl.appendChild(tr);
      });
      resTablaEl.hidden = false;
      resVacioEl.hidden = true;
    } else {
      resTablaEl.hidden = true;
      resVacioEl.hidden = false;
      resVacioEl.textContent = res.mensaje || 'Consulta completada sin filas para mostrar.';
    }
  }

  function ejecutarConsulta() {
    if (!sim) return null;
    sim.reiniciar();
    var res = sim.ejecutar(editorEl.value);
    renderBases(res.bases);
    renderMensajes(res.mensajes);
    renderResultado(res);
    if (tallerEl.getAttribute('data-vista') === 'plan') pintarPlan();
    return res;
  }

  btnEjecutar.addEventListener('click', function () { ejecutarYVer(); });
  // En el teléfono el resultado solo se ve en «Consulta»: al ejecutar desde otra vista se vuelve a ella.
  function ejecutarYVer() {
    if (!document.querySelector('.panel-resultados').offsetHeight) elegirVista('consulta');
    verSalida(false);
    ejecutarConsulta();
  }

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    sim = root.SqlSim.create();

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) {
      inicial = m.codigo;
    } else if (m && m.archivos && typeof m.archivos['consulta.sql'] === 'string') {
      inicial = m.archivos['consulta.sql'];
    }
    editorEl.value = inicial;

    var st = sim.estado();
    abiertos = Object.create(null);
    renderBases(st.bases);
    renderMensajes([]);
    verSalida(false);
    elegirVista('consulta');
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMensajeEl.textContent = 'Pulsa «Ejecutar SQL» para probar tu consulta.';
    resTablaEl.hidden = true;
    resVacioEl.hidden = false;
    resVacioEl.textContent = 'Aquí aparecerán las filas o la confirmación de tus sentencias SQL.';
    avisar('accion', { texto: '▶ Ejecutar SQL' });
    avisar('listo', { capacidades: CAPACIDADES });
  }

  root.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data || {};
    if (m.tema === 'claro' || m.tema === 'oscuro') {
      document.documentElement.setAttribute('data-theme', m.tema);
    }
    switch (m.tipo) {
      case 'cargar':
        fijarMotor(m.motor);
        cargarReto(m);
        break;
      case 'ejecutar':
        var r = ejecutarConsulta();
        avisar('salida', { texto: r ? (r.ok ? r.mensaje : r.error) : '', error: !!(r && !r.ok) });
        break;
      case 'comprobar':
        var id = comprobacion && comprobacion.validador;
        if (!id || !root.SqlComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'La consola SQL todavía no está lista.', salida: [], linea: null, original: '' });
          break;
        }
        ejecutarConsulta();
        var res = root.SqlComprobar.validar(id, editorEl.value);
        avisar('resultado', {
          aprobado: !!(res && res.ok),
          mensaje: (res && res.msg) || '',
          salida: [],
          linea: null,
          original: ''
        });
        break;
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
})(typeof globalThis !== 'undefined' ? globalThis : window);
