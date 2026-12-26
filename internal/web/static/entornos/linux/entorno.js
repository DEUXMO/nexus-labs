(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-linux');
  var rutaActualEl = document.getElementById('ruta-actual');
  var listaArchivosEl = document.getElementById('lista-archivos');
  var resEstadoEl = document.getElementById('res-estado');
  var promptEl = document.getElementById('prompt');

  var sim = null;
  var comprobacion = null;
  var generacionActual = 0;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  function rutaCorta(cwd) {
    if (cwd === '/home/alumno') return '~';
    if (cwd.indexOf('/home/alumno/') === 0) return '~/' + cwd.slice('/home/alumno/'.length);
    return cwd;
  }

  function renderEstado(st) {
    rutaActualEl.textContent = st.cwd || '/home/alumno';
    promptEl.textContent = 'alumno@' + (st.hostname || 'nexus-srv') + ':' + rutaCorta(st.cwd || '/home/alumno') + '$';
    avisar('barra', { texto: rutaCorta(st.cwd || '/home/alumno') + ' · ' + st.comandos.length + (st.comandos.length === 1 ? ' comando' : ' comandos') });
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

  var elegirVista = root.NexusTerminal.vistas(document.getElementById('taller'), document.getElementById('vistas'));

  var terminal = root.NexusTerminal.crear({
    entrada: editorEl,
    salida: document.getElementById('res-salida'),
    boton: document.getElementById('btn-ejecutar'),
    max: 40,
    vacio: 'Escribe tu primer comando abajo y pulsa Enter. La flecha ↑ recupera el anterior.',
    correr: function (texto) {
      sim.reiniciar();
      var r = texto ? sim.ejecutar(texto) : { ok: true, salida: '', estado: sim.estado() };
      renderEstado(r.estado);
      resEstadoEl.textContent = !texto ? 'Lista' : r.ultimoOk ? 'OK' : 'Aviso';
      resEstadoEl.setAttribute('data-nivel', !texto ? 'neutro' : r.ultimoOk ? 'ok' : 'error');
      return r;
    },
    alEnviar: function () { elegirVista('terminal'); },
    alCambiar: function (texto) { avisar('cambio', { codigo: texto, generacion: generacionActual }); }
  });
  root.NexusTerminal.atajos(document.getElementById('atajos'), editorEl, terminal);

  function cargarReto(m) {
    generacionActual = (m && Number.isFinite(m.generacion)) ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    sim = root.LinuxSim.create(m && m.escenario);

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) inicial = m.codigo;
    else if (m && m.archivos && typeof m.archivos === 'object' && Object.prototype.hasOwnProperty.call(m.archivos, 'comandos.sh') && typeof m.archivos['comandos.sh'] === 'string') {
      inicial = m.archivos['comandos.sh'];
    }
    terminal.cargar(inicial);
    elegirVista('terminal');
    avisar('accion', { texto: 'Limpiar' });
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
        var r = sim && terminal.enviar();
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
        var rC = terminal.enviar();
        var res = root.LinuxComprobar.validar(id, terminal.texto(), sim, rC);
        avisar('resultado', { aprobado: !!(res && res.ok), mensaje: (res && res.msg) || '', salida: [], linea: null, original: '' });
        break;
      case 'accion': // solo limpia la vista: los comandos siguen contando
        elegirVista('terminal');
        terminal.agregar('clear');
        break;
      case 'enfocar': editorEl.focus(); break;
      case 'ping': avisar('listo', { capacidades: CAPACIDADES }); break;
    }
  });

  avisar('listo', { capacidades: CAPACIDADES });
})(typeof globalThis !== 'undefined' ? globalThis : window);
