(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-git');
  var infoRamasEl = document.getElementById('info-ramas');
  var listaCommitsEl = document.getElementById('lista-commits');
  var grafoEl = document.getElementById('grafo');
  var resEstadoEl = document.getElementById('res-estado');

  var sim = null;
  var escenarioActual = {};
  var comprobacion = null;
  var generacionActual = 0;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  function pintarCambios(lista, archivos, letraDe, conBoton) {
    lista.textContent = '';
    archivos.forEach(function (f) {
      var li = nodo('li');
      li.appendChild(nodo('span', 'cambio-letra', letraDe(f)));
      li.appendChild(nodo('span', 'cambio-nombre', f));
      if (conBoton) {
        var b = nodo('button', null, '+ Preparar');
        b.type = 'button';
        b.setAttribute('aria-label', 'Preparar ' + f);
        b.addEventListener('click', function () { terminal.agregar('git add ' + f); editorEl.focus(); });
        li.appendChild(b);
      }
      lista.appendChild(li);
    });
  }

  function renderEstado(st) {
    infoRamasEl.textContent = '';
    document.getElementById('sin-repo').hidden = st.initialized;
    document.getElementById('con-repo').hidden = !st.initialized;
    document.getElementById('ver-historial').textContent = 'Historial (' + (st.commits || []).length + ')';
    document.getElementById('ver-cambios').textContent = 'Cambios';
    root.GitGrafo.pintar(grafoEl, listaCommitsEl, st);
    document.getElementById('sin-commits').hidden = (st.commits || []).length > 0;
    if (!st.initialized) {
      infoRamasEl.appendChild(nodo('span', 'chip-rama', 'sin repositorio'));
      avisar('barra', { texto: 'Sin repositorio' });
      return;
    }
    Object.keys(st.branches || {}).forEach(function (r) {
      var s = nodo('span', 'chip-rama', (r === st.head ? '⎇ ' : '') + r);
      s.setAttribute('data-activa', r === st.head ? 'si' : 'no');
      infoRamasEl.appendChild(s);
    });
    var nuevos = st.sinSeguimiento;
    var sin = st.conflicts.concat(st.dirty, nuevos).filter(function (f, i, t) { return t.indexOf(f) === i; });
    function letra(f) { return st.conflicts.indexOf(f) >= 0 ? '!' : st.nuevos.indexOf(f) >= 0 ? 'N' : 'M'; }
    pintarCambios(document.getElementById('lista-sin'), sin, letra, true);
    pintarCambios(document.getElementById('lista-prep'), st.staged, letra, false);
    document.getElementById('n-sin').textContent = sin.length;
    document.getElementById('n-prep').textContent = st.staged.length;
    document.getElementById('ver-cambios').textContent = 'Cambios (' + (sin.length + st.staged.length) + ')';
    var n = st.commits.length;
    avisar('barra', { texto: '⎇ ' + st.head + ' · ' + n + (n === 1 ? ' commit' : ' commits') + ' · ' + sin.length + ' sin preparar' });
  }

  var elegirVista = root.NexusTerminal.vistas(document.getElementById('taller'), document.getElementById('vistas'));

  var terminal = root.NexusTerminal.crear({
    entrada: editorEl,
    salida: document.getElementById('res-salida'),
    boton: document.getElementById('btn-ejecutar'),
    max: 40,
    vacio: 'Escribe tu primer comando abajo y pulsa Enter. La flecha ↑ recupera el anterior.',
    correr: function (texto) {
      sim.reiniciar(escenarioActual);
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
    escenarioActual = (m && m.escenario) || {};
    sim = root.GitSim.create(escenarioActual);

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
        if (!id || !root.GitComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'La práctica de Git todavía no está lista.', salida: [], linea: null, original: '' });
          break;
        }
        var rC = terminal.enviar();
        var res = root.GitComprobar.validarConResultado
          ? root.GitComprobar.validarConResultado(id, terminal.texto(), rC)
          : root.GitComprobar.validar(id, terminal.texto(), escenarioActual);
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
