(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-git');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var btnReset = document.getElementById('btn-reset');
  var infoRamasEl = document.getElementById('info-ramas');
  var listaCommitsEl = document.getElementById('lista-commits');
  var resEstadoEl = document.getElementById('res-estado');
  var resMetaEl = document.getElementById('res-meta');
  var resSalidaEl = document.getElementById('res-salida');
  var estadoRamaEl = document.getElementById('estado-rama');

  var sim = null;
  var escenarioActual = {};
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
      ejecutarComandos();
    }
  });

  function renderEstado(st) {
    infoRamasEl.textContent = '';
    listaCommitsEl.textContent = '';
    if (!st.initialized) {
      var aviso = document.createElement('span');
      aviso.className = 'chip-rama';
      aviso.textContent = 'sin .git';
      infoRamasEl.appendChild(aviso);
      estadoRamaEl.textContent = 'Sin inicializar';
      return;
    }
    var ramas = Object.keys(st.branches || {});
    ramas.forEach(function (r) {
      var s = document.createElement('span');
      s.className = 'chip-rama';
      s.setAttribute('data-activa', r === st.head ? 'si' : 'no');
      s.textContent = (r === st.head ? '* ' : '') + r;
      infoRamasEl.appendChild(s);
    });
    var commits = (st.commits || []).slice().reverse();
    commits.forEach(function (c) {
      var li = document.createElement('li');
      li.className = 'item-commit';
      var cid = document.createElement('span');
      cid.className = 'commit-id';
      cid.textContent = c.id;
      var msg = document.createElement('span');
      msg.className = 'commit-msg';
      msg.textContent = c.msg;
      li.appendChild(cid);
      li.appendChild(msg);
      listaCommitsEl.appendChild(li);
    });
    estadoRamaEl.textContent = 'rama: ' + st.head + ' · ' + commits.length + (commits.length === 1 ? ' commit' : ' commits');
  }

  function ejecutarComandos() {
    if (!sim) return null;
    sim.reiniciar(escenarioActual);
    var r = sim.ejecutar(editorEl.value);
    renderEstado(r.estado);
    resEstadoEl.textContent = r.ok ? 'OK' : 'Aviso';
    resEstadoEl.setAttribute('data-nivel', r.ok ? 'ok' : 'error');
    resMetaEl.textContent = r.ok ? (r.estado.comandos.length + ' comando(s) ejecutados.') : 'Revisa tus comandos.';
    resSalidaEl.textContent = r.salida;
    return r;
  }

  btnEjecutar.addEventListener('click', ejecutarComandos);
  if (btnReset) {
    btnReset.addEventListener('click', function () {
      if (!sim) return;
      sim.reiniciar(escenarioActual);
      renderEstado(sim.estado());
      resEstadoEl.textContent = 'Listo';
      resEstadoEl.setAttribute('data-nivel', 'neutro');
      resMetaEl.textContent = 'Repositorio restaurado al estado del reto.';
      resSalidaEl.textContent = 'Pulsa «Ejecutar» para correr tus comandos Git.';
    });
  }

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = (m && Number.isFinite(m.generacion)) ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    escenarioActual = (m && m.escenario) || {};
    sim = root.GitSim.create(escenarioActual);

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) inicial = m.codigo;
    else if (m && m.archivos && typeof m.archivos === 'object' && Object.prototype.hasOwnProperty.call(m.archivos, 'comandos.sh') && typeof m.archivos['comandos.sh'] === 'string') {
      inicial = m.archivos['comandos.sh'];
    }
    editorEl.value = inicial;

    renderEstado(sim.estado());
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMetaEl.textContent = 'Pulsa «Ejecutar» para correr tus comandos Git.';
    resSalidaEl.textContent = 'Aquí aparecerá la salida de tus comandos Git.';
    avisar('listo', { capacidades: CAPACIDADES });
  }

  root.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.tema === 'claro' || m.tema === 'oscuro') {
      document.documentElement.setAttribute('data-theme', m.tema);
    }
    switch (m.tipo) {
      case 'cargar': cargarReto(m); break;
      case 'ejecutar':
        var r = ejecutarComandos();
        avisar('salida', {
          texto: r ? r.salida : '',
          error: (r && !r.ok) ? { linea: null, mensaje: r.salida || 'Revisa tus comandos.', original: '' } : null
        });
        break;
      case 'comprobar':
        var id = comprobacion && comprobacion.validador;
        if (!id || !root.GitComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'La práctica de Git todavía no está lista.', salida: [], linea: null, original: '' });
          break;
        }
        var rC = ejecutarComandos();
        var res = root.GitComprobar.validarConResultado
          ? root.GitComprobar.validarConResultado(id, editorEl.value, rC)
          : root.GitComprobar.validar(id, editorEl.value, escenarioActual);
        avisar('resultado', { aprobado: !!(res && res.ok), mensaje: (res && res.msg) || '', salida: [], linea: null, original: '' });
        break;
      case 'enfocar': editorEl.focus(); break;
      case 'ping': avisar('listo', { capacidades: CAPACIDADES }); break;
    }
  });

  avisar('listo', { capacidades: CAPACIDADES });
})(typeof globalThis !== 'undefined' ? globalThis : window);
