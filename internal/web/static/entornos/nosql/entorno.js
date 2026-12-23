(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-nosql');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var btnReset = document.getElementById('btn-reset-db');
  var listaColEl = document.getElementById('lista-colecciones');
  var resEstadoEl = document.getElementById('res-estado');
  var resMensajeEl = document.getElementById('res-mensaje');
  var resJsonEl = document.getElementById('res-json');
  var estadoColEl = document.getElementById('estado-colecciones');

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

  function renderColecciones(resumen, indices) {
    listaColEl.textContent = '';
    var lista = resumen || [];
    lista.forEach(function (c) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'col-btn';
      var nom = document.createElement('span');
      nom.textContent = c.nombre;
      var cnt = document.createElement('span');
      cnt.className = 'col-conteo';
      cnt.textContent = String(c.total);
      b.appendChild(nom);
      b.appendChild(cnt);
      b.addEventListener('click', function () {
        editorEl.value = 'db.' + c.nombre + '.find()';
        programarBorrador();
        ejecutarConsulta();
      });
      li.appendChild(b);
      listaColEl.appendChild(li);
    });
    var numIdx = (indices || []).length;
    estadoColEl.textContent = lista.length + (lista.length === 1 ? ' colección' : ' colecciones') + ' · ' + numIdx + (numIdx === 1 ? ' índice' : ' índices');
  }

  function ejecutarConsulta() {
    if (!sim) return null;
    sim.reiniciar();
    var res = sim.ejecutar(editorEl.value);
    renderColecciones(res.colecciones, res.indices);

    if (!res.ok) {
      resEstadoEl.textContent = 'Error';
      resEstadoEl.setAttribute('data-nivel', 'error');
      resMensajeEl.textContent = res.error || 'No se pudo ejecutar la consulta.';
      resJsonEl.textContent = res.error || 'Revisa la sintaxis de tu consulta.';
      return res;
    }

    resEstadoEl.textContent = 'OK';
    resEstadoEl.setAttribute('data-nivel', 'ok');
    resMensajeEl.textContent = res.mensaje || 'Consulta completada.';
    resJsonEl.textContent = JSON.stringify(res.documentos, null, 2);
    return res;
  }

  btnEjecutar.addEventListener('click', ejecutarConsulta);
  btnReset.addEventListener('click', function () {
    if (!sim) return;
    sim.reiniciar();
    var st = sim.estado();
    renderColecciones(st.resumen, st.indices);
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMensajeEl.textContent = 'Base documental restaurada a su estado inicial.';
    resJsonEl.textContent = 'Base restaurada. Pulsa «Ejecutar consulta» para ver los documentos JSON.';
  });

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    sim = root.NoSqlSim.create();

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) {
      inicial = m.codigo;
    } else if (m && m.archivos && typeof m.archivos['consulta.js'] === 'string') {
      inicial = m.archivos['consulta.js'];
    }
    editorEl.value = inicial;

    var st = sim.estado();
    renderColecciones(st.resumen, st.indices);
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMensajeEl.textContent = 'Pulsa «Ejecutar consulta» para ver los documentos JSON.';
    resJsonEl.textContent = 'Aquí aparecerán los documentos JSON devueltos por tu consulta.';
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
        if (!id || !root.NoSqlComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'El explorador NoSQL todavía no está listo.', salida: [], linea: null, original: '' });
          break;
        }
        ejecutarConsulta();
        var res = root.NoSqlComprobar.validar(id, editorEl.value);
        avisar('resultado', {
          aprobado: !!(res && res.ok),
          mensaje: (res && res.msg) || '',
          salida: [],
          linea: null,
          original: ''
        });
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
