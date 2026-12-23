(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-linux');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var btnReset = document.getElementById('btn-reset');
  var rutaActualEl = document.getElementById('ruta-actual');
  var listaArchivosEl = document.getElementById('lista-archivos');
  var resEstadoEl = document.getElementById('res-estado');
  var resMetaEl = document.getElementById('res-meta');
  var resSalidaEl = document.getElementById('res-salida');
  var estadoRutaEl = document.getElementById('estado-ruta');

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
      ejecutarComandos();
    }
  });

  function rutaCorta(cwd) {
    if (cwd === '/home/alumno') return '~';
    if (cwd.indexOf('/home/alumno/') === 0) return '~/' + cwd.slice('/home/alumno/'.length);
    return cwd;
  }

  function renderEstado(st) {
    rutaActualEl.textContent = st.cwd || '/home/alumno';
    estadoRutaEl.textContent = 'alumno@' + (st.hostname || 'nexus-srv') + ':' + rutaCorta(st.cwd || '/home/alumno');
    listaArchivosEl.textContent = '';
    var items = st.home || [];
    items.forEach(function (it) {
      var li = document.createElement('li');
      li.className = 'item-archivo';
      li.setAttribute('data-tipo', it.tipo);
      var nom = document.createElement('span');
      nom.className = 'item-nombre';
      nom.textContent = it.tipo === 'dir' ? (it.nombre + '/') : it.nombre;
      var modo = document.createElement('span');
      modo.className = 'item-modo';
      modo.textContent = it.mode;
      li.appendChild(nom);
      li.appendChild(modo);
      listaArchivosEl.appendChild(li);
    });
  }

  function ejecutarComandos() {
    if (!sim) return null;
    sim.reiniciar();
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
      sim.reiniciar();
      renderEstado(sim.estado());
      resEstadoEl.textContent = 'Listo';
      resEstadoEl.setAttribute('data-nivel', 'neutro');
      resMetaEl.textContent = 'Sistema restaurado al estado inicial.';
      resSalidaEl.textContent = 'Pulsa «Ejecutar» para correr tus comandos Linux.';
    });
  }

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = (m && Number.isFinite(m.generacion)) ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    sim = root.LinuxSim.create();

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) inicial = m.codigo;
    else if (m && m.archivos && typeof m.archivos === 'object' && Object.prototype.hasOwnProperty.call(m.archivos, 'comandos.sh') && typeof m.archivos['comandos.sh'] === 'string') {
      inicial = m.archivos['comandos.sh'];
    }
    editorEl.value = inicial;

    renderEstado(sim.estado());
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMetaEl.textContent = 'Pulsa «Ejecutar» para correr tus comandos Linux.';
    resSalidaEl.textContent = 'Aquí aparecerá la salida de la terminal Linux.';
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
        if (!id || !root.LinuxComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'La terminal Linux todavía no está lista.', salida: [], linea: null, original: '' });
          break;
        }
        var rC = ejecutarComandos();
        var res = root.LinuxComprobar.validar(id, editorEl.value, sim, rC);
        avisar('resultado', { aprobado: !!(res && res.ok), mensaje: (res && res.msg) || '', salida: [], linea: null, original: '' });
        break;
      case 'enfocar': editorEl.focus(); break;
      case 'ping': avisar('listo', { capacidades: CAPACIDADES }); break;
    }
  });

  avisar('listo', { capacidades: CAPACIDADES });
})(typeof globalThis !== 'undefined' ? globalThis : window);
