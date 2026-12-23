(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var tallerEl = document.getElementById('taller');
  var badgeEl = document.getElementById('lab-badge');
  var tituloEl = document.getElementById('lab-titulo');
  var btnPista = document.getElementById('btn-pista');
  var btnGuia = document.getElementById('btn-guia');
  var btnReset = document.getElementById('btn-reset');
  var guiaFranja = document.getElementById('guia-franja');
  var guiaConcepto = document.getElementById('guia-concepto');
  var guiaPorque = document.getElementById('guia-porque');
  var guiaComandos = document.getElementById('guia-comandos');
  var tabConsola = document.getElementById('tab-consola');
  var tabKillchain = document.getElementById('tab-killchain');
  var objetivoEl = document.getElementById('lab-objetivo');
  var ipEl = document.getElementById('lab-ip');
  var accesoEl = document.getElementById('lab-acceso');
  var kcContador = document.getElementById('kc-contador');
  var kcLista = document.getElementById('kc-lista');
  var defensaEl = document.getElementById('lab-defensa');
  var pasoTitulo = document.getElementById('paso-titulo');
  var pasoMision = document.getElementById('paso-mision');
  var pistaCaja = document.getElementById('pista-caja');
  var resEstado = document.getElementById('res-estado');
  var resMeta = document.getElementById('res-meta');
  var resSalida = document.getElementById('res-salida');
  var editorEl = document.getElementById('editor-seguridad');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var estadoProgreso = document.getElementById('estado-progreso');

  var sim = null;
  var escenario = {};
  var comprobacion = null;
  var generacionActual = 0;
  var esperaBorrador = null;
  var hintLevel = 0;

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

  function setMovilPane(pane) {
    var target = pane === 'killchain' ? 'killchain' : 'consola';
    tallerEl.setAttribute('data-movil-pane', target);
    tabConsola.setAttribute('aria-selected', target === 'consola' ? 'true' : 'false');
    tabKillchain.setAttribute('aria-selected', target === 'killchain' ? 'true' : 'false');
  }

  function setGuiaOpen(open) {
    guiaFranja.hidden = !open;
    btnGuia.setAttribute('aria-expanded', open ? 'true' : 'false');
    btnGuia.textContent = open ? 'Ocultar Guía' : 'Ver Guía';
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
    estadoProgreso.textContent = 'Progreso Kill Chain: ' + done + '/4 pasos';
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
    hintLevel = 0;
    btnPista.textContent = 'Pista (0/2)';
    pistaCaja.hidden = true;
    pistaCaja.textContent = '';
  }

  function ejecutarComandos() {
    if (!sim) return null;
    sim.reiniciar();
    var r = sim.ejecutar(editorEl.value);
    renderKillChain(r.estado);
    resEstado.textContent = r.ok ? 'OK' : 'Aviso';
    resEstado.setAttribute('data-nivel', r.ok ? 'ok' : 'error');
    resMeta.textContent = r.ok
      ? (r.estado.comandos.length + ' comando(s) ejecutados en entorno aislado.')
      : (r.errorMsg || 'Revisa tus comandos.');
    resSalida.textContent = r.salida;
    return r;
  }

  btnEjecutar.addEventListener('click', ejecutarComandos);

  btnPista.addEventListener('click', function () {
    var pistas = Array.isArray(escenario.pistas) ? escenario.pistas : [];
    var max = Math.min(2, pistas.length || 1);
    hintLevel = Math.min(max, hintLevel + 1);
    btnPista.textContent = 'Pista (' + hintLevel + '/2)';
    var texto = cleanText(pistas[hintLevel - 1] || 'Revisa scope.txt con "cat scope.txt" para confirmar el objetivo.');
    pistaCaja.textContent = 'Pista ' + hintLevel + ' de 2: ' + texto;
    pistaCaja.hidden = false;
  });

  btnGuia.addEventListener('click', function () {
    setGuiaOpen(guiaFranja.hidden);
  });

  btnReset.addEventListener('click', function () {
    if (!sim) return;
    sim.reiniciar();
    renderKillChain(sim.estado());
    hintLevel = 0;
    btnPista.textContent = 'Pista (0/2)';
    pistaCaja.hidden = true;
    pistaCaja.textContent = '';
    resEstado.textContent = 'Listo';
    resEstado.setAttribute('data-nivel', 'neutro');
    resMeta.textContent = 'Laboratorio restaurado al estado inicial.';
    resSalida.textContent = 'Consola de Laboratorio reiniciada. Escribe "ls", "cat scope.txt", "hint" o "help".';
  });

  tabConsola.addEventListener('click', function () { setMovilPane('consola'); });
  tabKillchain.addEventListener('click', function () { setMovilPane('killchain'); });

  editorEl.addEventListener('input', programarBorrador);
  editorEl.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      ejecutarComandos();
    }
  });

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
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
    editorEl.value = inicial;

    setGuiaOpen(root.innerWidth >= 1024);
    setMovilPane('consola');
    renderKillChain(sim.estado());
    resEstado.textContent = 'Listo';
    resEstado.setAttribute('data-nivel', 'neutro');
    resMeta.textContent = 'Escribe un comando y pulsa «Ejecutar».';
    resSalida.textContent = 'Consola de Laboratorio (aislada en RAM) — ' +
      (escenario.tituloMision || 'Ciberseguridad') +
      '\nObjetivo autorizado: ' + (escenario.objetivo || 'fortaleza.local') +
      ' (' + (escenario.ip || '192.0.2.15') + '). Escribe "ls", "cat scope.txt", "hint" o "help".';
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
        var r = ejecutarComandos();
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
        var rC = ejecutarComandos();
        var res = root.SeguridadComprobar.validar(id, editorEl.value, sim, rC, escenario);
        avisar('resultado', { aprobado: !!(res && res.ok), mensaje: (res && res.msg) || '', salida: [], linea: null, original: '' });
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
