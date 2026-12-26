(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-sql');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var listaTablasEl = document.getElementById('lista-tablas');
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
  editorEl.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      ejecutarConsulta();
    }
  });

  // ---------- Teléfono: esquema plegado y atajos que se escriben donde está el cursor ----------

  var botonEsquema = document.getElementById('ver-esquema');
  function abrirEsquema(si) { botonEsquema.setAttribute('aria-expanded', si ? 'true' : 'false'); }
  botonEsquema.addEventListener('click', function () { abrirEsquema(botonEsquema.getAttribute('aria-expanded') !== 'true'); });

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

  function renderEsquema(esquema, indices) {
    listaTablasEl.textContent = '';
    var lista = esquema || [];
    lista.forEach(function (t) {
      var li = document.createElement('li');
      li.className = 'tabla-item';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tabla-btn';
      var nombreSpan = document.createElement('span');
      nombreSpan.textContent = t.nombre;
      var conteoSpan = document.createElement('span');
      conteoSpan.className = 'tabla-conteo';
      conteoSpan.textContent = t.filas + ' f';
      b.appendChild(nombreSpan);
      b.appendChild(conteoSpan);
      b.addEventListener('click', function () {
        editorEl.value = 'SELECT * FROM ' + t.nombre + ';';
        programarBorrador();
        abrirEsquema(false);
        ejecutarConsulta();
      });
      var colsP = document.createElement('p');
      colsP.className = 'tabla-cols';
      colsP.textContent = t.columnas.join(', ');
      li.appendChild(b);
      li.appendChild(colsP);
      listaTablasEl.appendChild(li);
    });
    document.getElementById('esquema-nombres').textContent = 'Tablas: ' + lista.map(function (x) { return x.nombre; }).join(', ');
    var numIdx = (indices || []).length;
    avisar('barra', { texto: lista.length + (lista.length === 1 ? ' tabla' : ' tablas') + ' · ' + numIdx + (numIdx === 1 ? ' índice' : ' índices') });
  }

  function renderResultado(res) {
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
    renderEsquema(res.tablas, res.indices);
    renderResultado(res);
    return res;
  }

  btnEjecutar.addEventListener('click', ejecutarConsulta);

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
    renderEsquema(st.esquema, st.indices);
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMensajeEl.textContent = 'Pulsa «Ejecutar SQL» para probar tu consulta.';
    resTablaEl.hidden = true;
    resVacioEl.hidden = false;
    resVacioEl.textContent = 'Aquí aparecerán las filas o la confirmación de tus sentencias SQL.';
    abrirEsquema(false);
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
        ejecutarConsulta();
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
