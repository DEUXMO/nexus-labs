(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var tallerEl = document.getElementById('taller');
  var badgeEl = document.getElementById('lab-badge');
  var tituloEl = document.getElementById('lab-titulo');
  var guiaConcepto = document.getElementById('guia-concepto');
  var guiaPorque = document.getElementById('guia-porque');
  var guiaComandos = document.getElementById('guia-comandos');
  var vistasEl = document.getElementById('vistas');
  var pestanas = Array.prototype.slice.call(vistasEl.querySelectorAll('button'));
  var tabCvss = document.getElementById('tab-cvss');
  var tabKillchain = document.getElementById('tab-killchain');
  var objetivoEl = document.getElementById('lab-objetivo');
  var ipEl = document.getElementById('lab-ip');
  var accesoEl = document.getElementById('lab-acceso');
  var kcContador = document.getElementById('kc-contador');
  var kcLista = document.getElementById('kc-lista');
  var defensaEl = document.getElementById('lab-defensa');
  var pasoTitulo = document.getElementById('paso-titulo');
  var pasoMision = document.getElementById('paso-mision');
  var resEstado = document.getElementById('res-estado');
  var resMeta = document.getElementById('res-meta');
  var editorEl = document.getElementById('editor-seguridad');

  var sim = null;
  var escenario = {};
  var comprobacion = null;
  var generacionActual = 0;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  // En el teléfono cada panel es una pestaña; en PC, Kill Chain y el mapa están siempre a la vista.
  function setMovilPane(pane) {
    tallerEl.setAttribute('data-movil-pane', pane);
    pestanas.forEach(function (b) {
      var activa = b.getAttribute('data-pane') === pane;
      b.setAttribute('aria-selected', activa ? 'true' : 'false');
      b.tabIndex = activa ? 0 : -1;
    });
  }

  function renderKillChain(st) {
    var pasos = [
      { label: '1. Alcance verificado', ok: !!st.scopeChecked },
      { label: '2. Enumeración / Análisis', ok: !!st.enumDone },
      { label: '3. Validación / Remediación', ok: !!st.verifyDone },
      { label: '4. Evidencia (flag.txt)', ok: !!st.flagCaptured }
    ];
    var done = 0;
    for (var i = 0; i < pasos.length; i++) if (pasos[i].ok) done++;

    kcLista.textContent = '';
    var actualAsignado = false;
    for (var j = 0; j < pasos.length; j++) {
      var li = document.createElement('li');
      li.className = 'kc-item';
      var estado = pasos[j].ok ? 'hecho' : (!actualAsignado ? 'actual' : 'pendiente');
      if (estado === 'actual') actualAsignado = true;
      li.setAttribute('data-estado', estado);

      var dot = document.createElement('span');
      dot.className = 'kc-dot';
      dot.setAttribute('aria-hidden', 'true');

      var txt = document.createElement('span');
      txt.textContent = pasos[j].label;

      li.appendChild(dot);
      li.appendChild(txt);
      kcLista.appendChild(li);
    }

    kcContador.textContent = done + ' / 4 pasos';
    tabKillchain.textContent = 'Kill Chain (' + done + '/4)';
    avisar('barra', { texto: 'Kill Chain: ' + done + '/4 pasos' });
    accesoEl.textContent = st.access || escenario.accesoInicial || 'Sin acceso · Reconocimiento';
    accesoEl.setAttribute('data-elevado', (st.verifyDone || st.flagCaptured) ? 'si' : 'no');
  }

  function cleanText(s) {
    return String(s || '').replace(/`/g, '');
  }

  function renderEscenario(esc) {
    escenario = (esc && typeof esc === 'object') ? esc : {};
    badgeEl.textContent = escenario.badge || 'Laboratorio de Seguridad';
    tituloEl.textContent = escenario.tituloMision || 'Red aislada RFC 5737';
    objetivoEl.textContent = escenario.objetivo || 'fortaleza.local';
    ipEl.textContent = escenario.ip || '192.0.2.15';
    defensaEl.textContent = cleanText(escenario.defensa || 'Aplica mínimo privilegio y cierra puertos innecesarios.');
    guiaConcepto.textContent = cleanText(escenario.concepto || 'Confirma siempre el alcance autorizado antes de ejecutar comandos.');
    guiaPorque.textContent = cleanText(escenario.porQue || 'Nunca pruebes sistemas fuera de las reglas de compromiso.');
    var cmds = Array.isArray(escenario.comandosSugeridos) ? escenario.comandosSugeridos : ['ls · pwd · cat scope.txt'];
    guiaComandos.textContent = cmds.join('\n');
    pasoTitulo.textContent = 'PASO ' + (escenario.pasoNum || 1) + ' DE 4 · ' + cleanText(escenario.pasoTitulo || 'Laboratorio');
    pasoMision.textContent = cleanText(escenario.misionPaso || 'Confirma el alcance autorizado con cat scope.txt.');
  }

  var terminal = root.NexusTerminal.crear({
    entrada: editorEl,
    salida: document.getElementById('res-salida'),
    boton: document.getElementById('btn-ejecutar'),
    max: 40,
    vacio: 'Consola de laboratorio, aislada en tu navegador. Empieza con «ls», «cat scope.txt», «hint» o «help».',
    correr: function (texto) {
      sim.reiniciar();
      var r = texto ? sim.ejecutar(texto) : { ok: true, salida: '', estado: sim.estado() };
      renderKillChain(r.estado);
      root.SeguridadPaneles.pintar(escenario, r);
      resEstado.textContent = !texto ? 'Lista' : r.ultimoOk ? 'OK' : 'Aviso';
      resEstado.setAttribute('data-nivel', !texto ? 'neutro' : r.ultimoOk ? 'ok' : 'error');
      resMeta.textContent = !texto || r.ultimoOk ? 'Escribe un comando y pulsa Enter.' : (r.errorMsg || 'Revisa tus comandos.');
      return r;
    },
    alEnviar: function () { setMovilPane('consola'); },
    alCambiar: function (texto) { avisar('cambio', { codigo: texto, generacion: generacionActual }); }
  });

  root.NexusTerminal.atajos(document.getElementById('atajos'), editorEl, terminal);
  vistasEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) setMovilPane(b.getAttribute('data-pane'));
  });
  vistasEl.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var vis = pestanas.filter(function (b) { return b.offsetParent; });
    var b = vis[(vis.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : -1) + vis.length) % vis.length];
    setMovilPane(b.getAttribute('data-pane'));
    b.focus();
  });
  document.getElementById('cvss-llevar').addEventListener('click', function () {
    setMovilPane('consola');
    editorEl.value = 'cvss ' + root.SeguridadPaneles.vector();
    editorEl.focus();
  });

  function cargarReto(m) {
    generacionActual = (m && Number.isFinite(m.generacion)) ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    renderEscenario(m && m.escenario);
    sim = root.SeguridadSim.create(escenario);

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) {
      inicial = m.codigo;
    } else if (m && m.archivos && typeof m.archivos === 'object' && typeof m.archivos['comandos.sh'] === 'string') {
      inicial = m.archivos['comandos.sh'];
    }
    setMovilPane('consola');
    tabCvss.hidden = escenario.mision !== 'SEG-16';
    root.SeguridadPaneles.reiniciar();
    terminal.cargar(inicial);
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
      case 'cargar':
        cargarReto(m);
        break;
      case 'ejecutar':
        var r = sim && terminal.enviar();
        avisar('salida', {
          texto: r ? r.salida : '',
          error: (r && !r.ok) ? { linea: null, mensaje: r.errorMsg || r.salida || 'Revisa tus comandos.', original: '' } : null
        });
        break;
      case 'comprobar':
        var id = comprobacion && comprobacion.validador;
        if (!id || !root.SeguridadComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'El laboratorio todavía no está listo.', salida: [], linea: null, original: '' });
          break;
        }
        var rC = terminal.enviar();
        var res = root.SeguridadComprobar.validar(id, terminal.texto(), sim, rC, escenario);
        avisar('resultado', { aprobado: !!(res && res.ok), mensaje: (res && res.msg) || '', salida: [], linea: null, original: '' });
        break;
      case 'accion': // solo limpia la vista: los comandos siguen contando
        setMovilPane('consola');
        terminal.agregar('clear');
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
