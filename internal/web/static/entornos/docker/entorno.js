// Entorno aislado de Docker (Taller Docker v2.5, contrato postMessage v2).
// Corre dentro de <iframe sandbox="allow-scripts"> sin allow-same-origin ni eval ni innerHTML.
(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var taller = document.getElementById('taller');
  var rutaTrabajo = document.getElementById('ruta-trabajo');
  var cntArchivos = document.getElementById('cnt-archivos');
  var cntContenedores = document.getElementById('cnt-contenedores');
  var cntImagenes = document.getElementById('cnt-imagenes');
  var cntVolumenes = document.getElementById('cnt-volumenes');
  var cntRedes = document.getElementById('cnt-redes');
  var estadoActivos = document.getElementById('estado-activos');
  var estadoRed = document.getElementById('estado-red');
  var navRecursos = document.querySelectorAll('.nav-recurso');

  var pestanasArchivos = document.getElementById('pestanas-archivos');
  var btnNuevoArchivo = document.getElementById('btn-nuevo-archivo');
  var formNuevoArchivo = document.getElementById('form-nuevo-archivo');
  var inputNombreArchivo = document.getElementById('input-nombre-archivo');
  var btnCrearArchivo = document.getElementById('btn-crear-archivo');
  var btnCancelarArchivo = document.getElementById('btn-cancelar-archivo');
  var editorArchivo = document.getElementById('editor-archivo');
  var sinArchivos = document.getElementById('sin-archivos');
  var cajaLint = document.getElementById('caja-lint');

  var termSalida = document.getElementById('term-salida');
  var termEstado = document.getElementById('term-estado');
  var btnLimpiarTerm = document.getElementById('btn-limpiar-term');
  var btnIrTerm = document.getElementById('btn-ir-term');
  var promptTexto = document.getElementById('prompt-texto');
  var cmdInput = document.getElementById('cmd-input');

  var tituloInspector = document.getElementById('titulo-inspector');
  var inspectorResumen = document.getElementById('inspector-resumen');
  var tablaHead = document.getElementById('tabla-head');
  var tablaBody = document.getElementById('tabla-body');
  var tablaVacia = document.getElementById('tabla-vacia');

  var tablaRecursos = document.getElementById('tabla-recursos');
  var vistaGrafica = document.getElementById('vista-grafica');
  var btnVolverImagenes = document.getElementById('btn-volver-imagenes');
  var cntProblemas = document.getElementById('cnt-problemas');
  var numerosEl = document.getElementById('numeros');
  var btnCopiarArchivo = document.getElementById('btn-copiar-archivo');
  var archivoCopiado = document.getElementById('archivo-copiado');

  var btnDockerReal = document.getElementById('btn-docker-real');
  var modalReal = document.getElementById('modal-real');
  var modalComandos = document.getElementById('modal-comandos');
  var btnCopiarReales = document.getElementById('btn-copiar-reales');
  var copiadoAviso = document.getElementById('copiado-aviso');
  var btnCerrarX = document.getElementById('btn-cerrar-x');
  var btnCerrarModal = document.getElementById('btn-cerrar-modal');

  if (root.jsyaml && root.DockerSim) {
    root.DockerSim.setYaml(root.jsyaml);
  }

  var sim = null;
  var comprobacion = null;
  var vistaInspector = 'contenedores';
  var imagenAbierta = null; // id de la imagen cuyas capas se miran
  var archivoActivo = null;
  var comandosReales = [];
  var comandosEjecutados = [];
  var historial = [];
  var histPos = -1;
  var registrosTerm = [];
  var esperaBorrador = null;
  var generacionActual = 0;
  var eventosBorrador = [];

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  function el(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto !== undefined && texto !== null) n.textContent = String(texto);
    return n;
  }

  // En el teléfono se ve una cosa a la vez: la terminal, los archivos o el inspector.
  var elegirVista = root.NexusTerminal.vistas(taller, document.getElementById('vistas'));

  function nombreArchivoSeguro(crudo) {
    var s = String(crudo || '').trim().replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '');
    if (!s || s === '.' || s.indexOf('..') >= 0) return '';
    var segs = s.split('/').filter(Boolean);
    if (segs.length === 0) return '';
    for (var i = 0; i < segs.length; i++) {
      if (segs[i] === '.' || segs[i] === '..' || segs[i] === '__proto__' || segs[i] === 'constructor' || segs[i] === 'prototype') {
        return '';
      }
    }
    return segs.join('/');
  }

  function registrarEventoArchivo(nombre, contenido) {
    if (!nombre || nombre === '__proto__' || nombre === 'constructor' || nombre === 'prototype') return;
    var texto = String(contenido == null ? '' : contenido);
    var ult = eventosBorrador.length > 0 ? eventosBorrador[eventosBorrador.length - 1] : null;
    if (ult && ult.t === 'file' && ult.name === nombre) {
      ult.content = texto;
      return;
    }
    eventosBorrador.push({ t: 'file', name: nombre, content: texto });
  }

  function programarBorrador() {
    if (!sim) return;
    var gen = generacionActual;
    clearTimeout(esperaBorrador);
    esperaBorrador = setTimeout(function () {
      esperaBorrador = null;
      var payload = JSON.stringify({ v: 2, events: eventosBorrador });
      avisar('cambio', { codigo: payload, generacion: gen });
    }, 250);
  }

  function escribirTerm(clase, texto) {
    if (!texto) return;
    registrosTerm.push({ clase: clase, texto: texto });
    if (registrosTerm.length > 250) registrosTerm.shift();
    termSalida.appendChild(el('p', 'term-linea ' + clase, texto));
    termSalida.scrollTop = termSalida.scrollHeight;
  }

  function limpiarTerm() {
    registrosTerm = [];
    termSalida.textContent = '';
  }

  function pintarNumeros(malas) {
    var n = editorArchivo.value.split('\n').length;
    while (numerosEl.childElementCount > n) numerosEl.lastElementChild.remove();
    while (numerosEl.childElementCount < n) numerosEl.appendChild(el('span', null, numerosEl.childElementCount + 1));
    Array.prototype.forEach.call(numerosEl.children, function (s, i) { s.className = malas[i + 1] || ''; });
    numerosEl.scrollTop = editorArchivo.scrollTop;
    // El navegador puede recolocar el texto al cambiar el alto (sale la caja de avisos): se iguala después.
    if (root.requestAnimationFrame) root.requestAnimationFrame(function () { numerosEl.scrollTop = editorArchivo.scrollTop; });
  }

  function mostrarEditor(si) {
    editorArchivo.hidden = !si;
    numerosEl.hidden = !si;
    btnCopiarArchivo.hidden = !si;
    sinArchivos.hidden = si;
  }

  function cuantos(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }

  function resumenValido(base, res) {
    if (res.stages) return 'Dockerfile sin avisos · ' + cuantos(res.stages.length, 'etapa', 'etapas');
    var d = res.data || {};
    return 'YAML válido · ' + cuantos(Object.keys(d.services || {}).length, 'servicio', 'servicios') + ' · ' + cuantos(Object.keys(d.volumes || {}).length, 'volumen', 'volúmenes');
  }

  function actualizarLint() {
    cajaLint.textContent = '';
    cajaLint.classList.remove('con-error', 'con-exito');
    pintarNumeros({});
    if (!archivoActivo || !sim || !root.DockerSim) {
      cajaLint.hidden = true;
      return;
    }
    var contenido = sim.files[archivoActivo] || '';
    var base = archivoActivo.split('/').pop().toLowerCase();
    var res = null;
    if (base === 'dockerfile' || base.indexOf('dockerfile.') === 0) {
      res = root.DockerSim.lintDockerfile(contenido);
    } else if (base === 'compose.yml' || base === 'compose.yaml' || base === 'docker-compose.yml' || base === 'docker-compose.yaml') {
      res = root.DockerSim.parseCompose(contenido);
    }
    if (!res) {
      cajaLint.hidden = true;
      return;
    }
    var errs = res.errors || [];
    var warns = res.warnings || [];
    if (errs.length === 0 && warns.length === 0) {
      cajaLint.classList.add('con-exito');
      cajaLint.appendChild(el('p', null, resumenValido(base, res)));
      cajaLint.hidden = false;
      return;
    }
    var malas = {};
    warns.forEach(function (w) { if (w.line) malas[w.line] = 'con-aviso'; });
    errs.forEach(function (e) { if (e.line) malas[e.line] = 'con-error'; });
    pintarNumeros(malas);
    if (errs.length > 0) cajaLint.classList.add('con-error');
    errs.forEach(function (e) {
      cajaLint.appendChild(el('p', null, 'ERROR' + (e.line ? ' L' + e.line : '') + ': ' + e.msg));
    });
    warns.forEach(function (w) {
      cajaLint.appendChild(el('p', null, (w.code || 'AVISO') + (w.line ? ' L' + w.line : '') + ': ' + w.msg));
    });
    cajaLint.hidden = false;
  }

  function renderArchivos() {
    pestanasArchivos.textContent = '';
    var nombres = sim ? Object.keys(sim.files || {}) : [];
    cntArchivos.textContent = String(nombres.length);
    if (nombres.length === 0) {
      archivoActivo = null;
      mostrarEditor(false);
      editorArchivo.value = '';
      cajaLint.hidden = true;
      return;
    }
    if (!archivoActivo || nombres.indexOf(archivoActivo) < 0) {
      if (nombres.indexOf('Dockerfile') >= 0) archivoActivo = 'Dockerfile';
      else if (nombres.indexOf('compose.yml') >= 0) archivoActivo = 'compose.yml';
      else archivoActivo = nombres[0];
    }
    nombres.forEach(function (nombre) {
      var activo = nombre === archivoActivo;
      var b = el('button', 'pestana-archivo', nombre);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', activo ? 'true' : 'false');
      b.addEventListener('click', function () {
        archivoActivo = nombre;
        renderArchivos();
        editorArchivo.focus();
      });
      pestanasArchivos.appendChild(b);
    });
    mostrarEditor(true);
    editorArchivo.value = sim.files[archivoActivo] || '';
    actualizarLint();
  }

  function crearCelda(etiqueta, texto, clase) {
    var td = el('td', clase || null, texto);
    if (etiqueta) td.setAttribute('data-etiqueta', etiqueta);
    return td;
  }

  function renderTabla() {
    if (!sim) return;
    var st = sim.state();
    var ctrs = st.containers || [];
    var imgs = st.images || [];
    var vols = st.volumes || [];
    var nets = st.networks || [];

    var activos = ctrs.filter(function (c) { return c.running; }).length;
    var errores = ctrs.filter(function (c) { return c.oomKilled || (!c.running && c.exitCode > 0); }).length;
    cntContenedores.textContent = String(ctrs.length);
    cntImagenes.textContent = String(imgs.length);
    cntVolumenes.textContent = String(vols.length);
    cntRedes.textContent = String(nets.length);
    var males = root.DockerVistas.problemas(st).length;
    cntProblemas.textContent = String(males);
    cntProblemas.classList.toggle('con-error', males > 0);
    estadoActivos.textContent = activos + ' activos · ' + errores + ' errores';
    var puente = nets.find(function (n) { return !n.builtin; }) || nets[0];
    estadoRed.textContent = 'Red: ' + (puente ? puente.name : 'bridge');

    tablaHead.textContent = '';
    tablaBody.textContent = '';
    tablaVacia.hidden = true;
    vistaGrafica.textContent = '';
    vistaGrafica.hidden = true;
    btnVolverImagenes.hidden = true;
    tablaRecursos.hidden = false;

    // Dibuja una vista de vistas.js en lugar de la tabla; sin datos, el aviso de siempre.
    function graficar(n) {
      tablaRecursos.hidden = true;
      if (!n) { tablaVacia.hidden = false; return; }
      vistaGrafica.appendChild(n);
      vistaGrafica.hidden = false;
    }

    if (vistaInspector === 'topologia') {
      tituloInspector.textContent = 'Topología';
      inspectorResumen.textContent = activos + ' en marcha · ' + ctrs.length + ' total';
      graficar(root.DockerVistas.topologia(st));
      return;
    }
    if (vistaInspector === 'logs') {
      tituloInspector.textContent = 'Logs y errores';
      inspectorResumen.textContent = males ? cuantos(males, 'problema', 'problemas') : 'sin problemas';
      graficar(root.DockerVistas.logs(st));
      return;
    }
    var abierta = vistaInspector === 'imagenes' && imagenAbierta && imgs.find(function (i) { return i.id === imagenAbierta; });
    if (abierta) {
      tituloInspector.textContent = (abierta.repoTags && abierta.repoTags[0]) || abierta.shortId;
      inspectorResumen.textContent = 'Capas';
      btnVolverImagenes.hidden = false;
      graficar(root.DockerVistas.capas(st, abierta));
      return;
    }

    function ponerCabecera(cols) {
      var tr = document.createElement('tr');
      cols.forEach(function (c) {
        var th = el('th', null, c);
        th.setAttribute('scope', 'col');
        tr.appendChild(th);
      });
      tablaHead.appendChild(tr);
    }

    if (vistaInspector === 'contenedores') {
      tituloInspector.textContent = 'Contenedores';
      inspectorResumen.textContent = activos + ' en marcha · ' + ctrs.length + ' total';
      ponerCabecera(['Nombre', 'Imagen', 'Estado', 'Puertos', 'Acción']);
      if (ctrs.length === 0) { tablaVacia.hidden = false; return; }
      ctrs.forEach(function (c) {
        var tr = document.createElement('tr');
        var th = el('th', null, c.name || c.shortId);
        th.setAttribute('scope', 'row');
        tr.appendChild(th);
        tr.appendChild(crearCelda('Imagen', c.image, 'mono'));

        var tdEst = el('td', null, null);
        tdEst.setAttribute('data-etiqueta', 'Estado');
        var clsEst = c.running ? 'estado-viva' : (c.exitCode > 0 || c.oomKilled ? 'estado-error' : 'estado-detenida');
        var txtEst = c.running ? 'En marcha' : (c.state === 'paused' ? 'Pausado' : 'Detenido (' + c.exitCode + ')');
        if (c.health) txtEst += ' · ' + c.health;
        tdEst.appendChild(el('span', 'estado-pildora ' + clsEst, txtEst));
        tr.appendChild(tdEst);

        var puertos = (c.ports || []).map(function (p) { return p.hostPort + '→' + p.containerPort; }).join(', ') || '—';
        tr.appendChild(crearCelda('Puertos', puertos, 'mono'));

        var tdAcc = el('td', 'celda-acciones', null);
        tdAcc.setAttribute('data-etiqueta', 'Acción');
        if (c.running) {
          var bStop = el('button', 'btn-accion', 'Detener');
          bStop.type = 'button';
          bStop.addEventListener('click', function () { ejecutarComando('docker stop ' + c.name); });
          tdAcc.appendChild(bStop);
        } else if (c.state === 'paused') {
          var bUnpause = el('button', 'btn-accion', 'Reanudar');
          bUnpause.type = 'button';
          bUnpause.addEventListener('click', function () { ejecutarComando('docker unpause ' + c.name); });
          tdAcc.appendChild(bUnpause);
        } else {
          var bStart = el('button', 'btn-accion', 'Iniciar');
          bStart.type = 'button';
          bStart.addEventListener('click', function () { ejecutarComando('docker start ' + c.name); });
          tdAcc.appendChild(bStart);
          var bRm = el('button', 'btn-accion', 'Borrar');
          bRm.type = 'button';
          bRm.addEventListener('click', function () { ejecutarComando('docker rm ' + c.name); });
          tdAcc.appendChild(bRm);
        }
        var bLogs = el('button', 'btn-accion', 'Logs');
        bLogs.type = 'button';
        bLogs.addEventListener('click', function () { ejecutarComando('docker logs ' + c.name); });
        tdAcc.appendChild(bLogs);
        tr.appendChild(tdAcc);
        tablaBody.appendChild(tr);
      });
    } else if (vistaInspector === 'imagenes') {
      tituloInspector.textContent = 'Imágenes';
      inspectorResumen.textContent = imgs.length + ' locales';
      ponerCabecera(['Etiqueta', 'ID', 'Tamaño', 'Acción']);
      var publicadas = root.DockerVistas.registro(st);
      if (publicadas) { vistaGrafica.appendChild(publicadas); vistaGrafica.hidden = false; }
      if (imgs.length === 0) { tablaVacia.hidden = false; return; }
      imgs.forEach(function (im) {
        var tag = (im.repoTags && im.repoTags[0]) || im.shortId;
        var tr = document.createElement('tr');
        var th = el('th', null, tag);
        th.setAttribute('scope', 'row');
        tr.appendChild(th);
        tr.appendChild(crearCelda('ID', im.shortId, 'mono'));
        tr.appendChild(crearCelda('Tamaño', im.sizeHuman || '—', 'mono'));
        var tdAcc = el('td', 'celda-acciones', null);
        tdAcc.setAttribute('data-etiqueta', 'Acción');
        var bCapas = el('button', 'btn-accion', 'Capas');
        bCapas.type = 'button';
        bCapas.setAttribute('aria-label', 'Ver las capas de ' + tag);
        bCapas.addEventListener('click', function () { imagenAbierta = im.id; renderTabla(); btnVolverImagenes.focus(); });
        tdAcc.appendChild(bCapas);
        var bRmi = el('button', 'btn-accion', 'Borrar');
        bRmi.type = 'button';
        bRmi.addEventListener('click', function () { ejecutarComando('docker rmi ' + tag); });
        tdAcc.appendChild(bRmi);
        tr.appendChild(tdAcc);
        tablaBody.appendChild(tr);
      });
    } else if (vistaInspector === 'volumenes') {
      tituloInspector.textContent = 'Volúmenes';
      inspectorResumen.textContent = vols.length + ' creados';
      ponerCabecera(['Nombre', 'Controlador', 'Usado por', 'Acción']);
      if (vols.length === 0) { tablaVacia.hidden = false; return; }
      vols.forEach(function (v) {
        var tr = document.createElement('tr');
        var th = el('th', null, v.name);
        th.setAttribute('scope', 'row');
        tr.appendChild(th);
        tr.appendChild(crearCelda('Controlador', v.driver || 'local', 'mono'));
        tr.appendChild(crearCelda('Usado por', (v.usedBy || []).join(', ') || 'libre', null));
        var tdAcc = el('td', 'celda-acciones', null);
        tdAcc.setAttribute('data-etiqueta', 'Acción');
        var bRmV = el('button', 'btn-accion', 'Borrar');
        bRmV.type = 'button';
        bRmV.addEventListener('click', function () { ejecutarComando('docker volume rm ' + v.name); });
        tdAcc.appendChild(bRmV);
        tr.appendChild(tdAcc);
        tablaBody.appendChild(tr);
      });
    } else {
      tituloInspector.textContent = 'Redes';
      inspectorResumen.textContent = nets.length + ' redes';
      ponerCabecera(['Nombre', 'Controlador', 'Subred', 'Contenedores', 'Acción']);
      if (nets.length === 0) { tablaVacia.hidden = false; return; }
      nets.forEach(function (n) {
        var tr = document.createElement('tr');
        var th = el('th', null, n.name);
        th.setAttribute('scope', 'row');
        tr.appendChild(th);
        tr.appendChild(crearCelda('Controlador', n.driver + (n.internal ? ' (interna)' : ''), 'mono'));
        tr.appendChild(crearCelda('Subred', n.subnet || '—', 'mono'));
        tr.appendChild(crearCelda('Contenedores', (n.containers || []).join(', ') || 'ninguno', null));
        var tdAcc = el('td', 'celda-acciones', null);
        tdAcc.setAttribute('data-etiqueta', 'Acción');
        if (!n.builtin) {
          var bRmN = el('button', 'btn-accion', 'Borrar');
          bRmN.type = 'button';
          bRmN.addEventListener('click', function () { ejecutarComando('docker network rm ' + n.name); });
          tdAcc.appendChild(bRmN);
        } else {
          tdAcc.appendChild(el('span', 'inspector-resumen', 'Sistema'));
        }
        tr.appendChild(tdAcc);
        tablaBody.appendChild(tr);
      });
    }
  }

  function ejecutarComando(crudo) {
    var cmd = String(crudo || '').trim();
    if (!cmd || !sim) return null;
    if (cmd === 'clear') {
      limpiarTerm();
      return { exitCode: 0, out: '', err: '', all: '' };
    }
    if (archivoActivo && editorArchivo && !editorArchivo.hidden) {
      var prevArchivo = Object.prototype.hasOwnProperty.call(sim.files, archivoActivo) ? sim.files[archivoActivo] : null;
      if (prevArchivo !== editorArchivo.value) {
        sim.writeFile(archivoActivo, editorArchivo.value);
        registrarEventoArchivo(archivoActivo, editorArchivo.value);
      }
    }
    escribirTerm('term-cmd', '$ ' + cmd);
    var res = sim.exec(cmd);
    if (res && res.clear) limpiarTerm();
    if (res && res.stdout) escribirTerm('term-out', res.stdout.replace(/\n$/, ''));
    // Docker cuenta el progreso por stderr aunque todo vaya bien: en rojo solo si falló.
    if (res && res.stderr) escribirTerm(res.exitCode ? 'term-err' : 'term-out', res.stderr.replace(/\n$/, ''));
    historial.push(cmd);
    histPos = historial.length;
    comandosEjecutados.push(cmd);
    eventosBorrador.push({ t: 'cmd', cmd: cmd });
    if (res && res.prompt) promptTexto.textContent = res.prompt.trim();
    renderArchivos();
    renderTabla();
    programarBorrador();
    return res;
  }

  function enviarComandoTerminal() {
    var cmd = cmdInput.value.trim();
    if (!cmd) return;
    cmdInput.value = '';
    elegirVista('terminal'); // lo que responda se lee en la terminal
    ejecutarComando(cmd);
  }

  function comandoAnterior() {
    histPos = Math.max(0, histPos - 1);
    cmdInput.value = historial[histPos] || '';
  }

  btnIrTerm.addEventListener('click', enviarComandoTerminal);
  root.NexusTerminal.atajos(document.getElementById('atajos'), cmdInput, { anterior: comandoAnterior });

  cmdInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      enviarComandoTerminal();
    } else if (e.key === 'ArrowUp') {
      if (historial.length === 0) return;
      e.preventDefault();
      comandoAnterior();
    } else if (e.key === 'ArrowDown') {
      if (historial.length === 0) return;
      e.preventDefault();
      histPos = Math.min(historial.length, histPos + 1);
      cmdInput.value = histPos === historial.length ? '' : (historial[histPos] || '');
    }
  });

  termSalida.addEventListener('click', function () {
    if (root.getSelection && String(root.getSelection())) return;
    cmdInput.focus();
  });

  btnLimpiarTerm.addEventListener('click', function () {
    limpiarTerm();
    cmdInput.focus();
  });

  // Un archivo no se ejecuta solo: F5 no hace nada aquí, pero tampoco recarga la página.
  NexusTeclas.poner(editorArchivo, { abre: function () { return /:\s*$/; } });
  editorArchivo.addEventListener('input', function () {
    if (!sim || !archivoActivo) return;
    sim.writeFile(archivoActivo, editorArchivo.value);
    registrarEventoArchivo(archivoActivo, editorArchivo.value);
    actualizarLint();
    programarBorrador();
  });

  editorArchivo.addEventListener('scroll', function () { numerosEl.scrollTop = editorArchivo.scrollTop; });

  btnVolverImagenes.addEventListener('click', function () {
    imagenAbierta = null;
    renderTabla();
    var b = tablaBody.querySelector('button');
    if (b) b.focus();
  });

  // La caja aislada no tiene permiso para el portapapeles moderno: copiar lo seleccionado sí vale siempre.
  function copiarSeleccion() {
    try { return document.execCommand('copy'); } catch (e) { return false; }
  }

  btnCopiarArchivo.addEventListener('click', function () {
    var ini = editorArchivo.selectionStart;
    var fin = editorArchivo.selectionEnd;
    editorArchivo.focus();
    editorArchivo.select();
    var ok = copiarSeleccion();
    if (ok) editorArchivo.setSelectionRange(ini, fin);
    btnCopiarArchivo.focus();
    btnCopiarArchivo.textContent = ok ? 'Copiado' : 'Copiar';
    archivoCopiado.textContent = ok ? 'Archivo copiado' : 'Seleccionado: cópialo con Ctrl + C';
    setTimeout(function () { btnCopiarArchivo.textContent = 'Copiar'; archivoCopiado.textContent = ''; }, 2000);
  });

  btnNuevoArchivo.addEventListener('click', function () {
    formNuevoArchivo.hidden = !formNuevoArchivo.hidden;
    if (!formNuevoArchivo.hidden) {
      inputNombreArchivo.value = '';
      inputNombreArchivo.focus();
    }
  });

  btnCancelarArchivo.addEventListener('click', function () {
    formNuevoArchivo.hidden = true;
    inputNombreArchivo.value = '';
  });

  function crearArchivo() {
    if (!sim) return;
    var nombre = nombreArchivoSeguro(inputNombreArchivo.value);
    if (!nombre) return;
    var clave = typeof sim.hostKey === 'function' && typeof sim.rootAbs === 'function'
      ? sim.hostKey(sim.rootAbs(nombre))
      : nombre;
    if (!clave || clave === '__proto__' || clave === 'constructor' || clave === 'prototype') return;
    if (!Object.prototype.hasOwnProperty.call(sim.files, clave)) {
      sim.writeFile(nombre, '');
    }
    archivoActivo = clave;
    registrarEventoArchivo(clave, Object.prototype.hasOwnProperty.call(sim.files, clave) ? sim.files[clave] : '');
    formNuevoArchivo.hidden = true;
    renderArchivos();
    programarBorrador();
    editorArchivo.focus();
  }

  btnCrearArchivo.addEventListener('click', crearArchivo);
  inputNombreArchivo.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      crearArchivo();
    }
  });

  function elegirRecurso(nombre) {
    vistaInspector = nombre;
    imagenAbierta = null;
    taller.setAttribute('data-pestana-inspector', nombre);
    Array.prototype.forEach.call(navRecursos, function (b) {
      var activo = b.getAttribute('data-vista-rec') === nombre;
      b.classList.toggle('activo', activo);
      b.setAttribute('aria-pressed', activo ? 'true' : 'false');
    });
    renderTabla();
  }

  Array.prototype.forEach.call(navRecursos, function (btn) {
    btn.addEventListener('click', function () { elegirRecurso(btn.getAttribute('data-vista-rec')); });
  });

  function actualizarModalReales() {
    var desbloqueado = comandosReales.length > 0;
    btnCopiarReales.disabled = !desbloqueado;
    modalComandos.textContent = desbloqueado
      ? comandosReales.join('\n')
      : '# Completa este reto primero para desbloquear los comandos reales en Docker CLI.';
  }

  // Modal nativo "Docker real" con foco gestionado tras abrir y fallback al pulsar fuera.
  btnDockerReal.addEventListener('click', function () {
    copiadoAviso.textContent = '';
    actualizarModalReales();
    modalReal.showModal();
    btnCerrarModal.focus();
  });

  btnCerrarX.addEventListener('click', function () { modalReal.close(); });
  btnCerrarModal.addEventListener('click', function () { modalReal.close(); });

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    var fuera = function (ev) {
      var r = modalReal.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    var pulsoFuera = false;
    modalReal.addEventListener('pointerdown', function (ev) { pulsoFuera = fuera(ev); });
    modalReal.addEventListener('pointerup', function (ev) { if (pulsoFuera && fuera(ev)) modalReal.close(); });
  }

  btnCopiarReales.addEventListener('click', function () {
    if (comandosReales.length === 0) return;
    getSelection().selectAllChildren(modalComandos);
    var ok = copiarSeleccion();
    if (ok) getSelection().removeAllRanges();
    copiadoAviso.textContent = ok ? '¡Copiados!' : 'Seleccionados: cópialos con Ctrl/Cmd+C.';
  });

  function cargarEscenario(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
    eventosBorrador = [];

    var esc = (m && m.escenario) || {};
    var archivosIniciales = esc.files || {};
    sim = root.DockerSim.create({
      files: archivosIniciales,
      hostBusyPorts: esc.hostBusyPorts || [],
      registryUser: esc.registryUser || null,
      registryUsers: esc.registryUsers || null,
      project: esc.project || 'proyecto'
    });
    (esc.setup || []).forEach(function (cmd) { sim.exec(cmd); });

    comandosReales = Array.isArray(esc.comandos_reales) ? esc.comandos_reales : [];
    comandosEjecutados = [];
    historial = [];
    histPos = -1;
    archivoActivo = null;
    comprobacion = m.comprobar || null;
    rutaTrabajo.textContent = '~/proyecto' + (esc.project && esc.project !== 'proyecto' ? ' (' + esc.project + ')' : '');
    actualizarModalReales();

    if (typeof m.codigo === 'string' && m.codigo.trim()) {
      try {
        var borrador = JSON.parse(m.codigo);
        if (borrador && borrador.v === 2 && Array.isArray(borrador.events)) {
          borrador.events.forEach(function (ev) {
            if (!ev || typeof ev !== 'object') return;
            if (ev.t === 'file' && typeof ev.name === 'string' && typeof ev.content === 'string') {
              var limpio = nombreArchivoSeguro(ev.name);
              if (!limpio) return;
              sim.writeFile(limpio, ev.content);
              registrarEventoArchivo(limpio, ev.content);
            } else if (ev.t === 'cmd' && typeof ev.cmd === 'string' && ev.cmd.trim()) {
              sim.exec(ev.cmd);
              comandosEjecutados.push(ev.cmd);
              historial.push(ev.cmd);
              eventosBorrador.push({ t: 'cmd', cmd: ev.cmd });
            }
          });
          histPos = historial.length;
        } else {
          if (borrador && borrador.files && typeof borrador.files === 'object') {
            Object.keys(borrador.files).forEach(function (k) {
              var limpio = nombreArchivoSeguro(k);
              if (limpio && typeof borrador.files[k] === 'string') {
                sim.writeFile(limpio, borrador.files[k]);
                registrarEventoArchivo(limpio, borrador.files[k]);
              }
            });
          }
          if (borrador && Array.isArray(borrador.commands)) {
            borrador.commands.forEach(function (c) {
              if (typeof c === 'string' && c.trim()) {
                sim.exec(c);
                comandosEjecutados.push(c);
                historial.push(c);
                eventosBorrador.push({ t: 'cmd', cmd: c });
              }
            });
            histPos = historial.length;
          }
        }
      } catch (e) { /* borrador viejo o no JSON: se ignora sin romper el simulador */ }
    }

    limpiarTerm();
    escribirTerm('term-banner', 'Simulador Docker ' + root.DockerSim.dockerVersion + ' · Compose ' + root.DockerSim.composeVersion + ' listo en memoria.');
    if (comandosEjecutados.length > 0) {
      escribirTerm('term-note', 'Se restauró tu sesión anterior (' + comandosEjecutados.length + ' comando' + (comandosEjecutados.length === 1 ? '' : 's') + ').');
    }

    termEstado.textContent = 'Listo';
    renderArchivos();
    // Con Compose o varios contenedores, lo primero que ayuda es ver cómo se conectan.
    var conCompose = Object.keys(sim.files).some(function (f) { return /(^|\/)(docker-)?compose\.ya?ml$/.test(f); });
    elegirRecurso(conCompose || sim.state().containers.length > 1 ? 'topologia' : 'contenedores');
    elegirVista(esc.pestana === 'files' ? 'archivos' : 'terminal');
    avisar('accion', { texto: 'Limpiar' });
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
        cargarEscenario(m);
        break;
      case 'ejecutar':
        if (!sim) { avisar('salida', { texto: '' }); break; }
        var pendiente = cmdInput.value.trim();
        if (pendiente) {
          cmdInput.value = '';
          var r = ejecutarComando(pendiente);
          avisar('salida', { texto: r ? (r.output || '') : '' });
        } else if (archivoActivo) {
          sim.writeFile(archivoActivo, editorArchivo.value);
          registrarEventoArchivo(archivoActivo, editorArchivo.value);
          actualizarLint();
          programarBorrador();
          var nota = 'Archivo ' + archivoActivo + ' guardado. Ejecuta ahora el comando en la terminal.';
          escribirTerm('term-note', nota);
          avisar('salida', { texto: nota });
        } else {
          var ayuda = 'Escribe tu comando en la terminal de abajo y pulsa Enter o «↵».';
          escribirTerm('term-note', ayuda);
          avisar('salida', { texto: ayuda });
        }
        break;
      case 'comprobar':
        if (!sim || !comprobacion || !comprobacion.validador) {
          avisar('resultado', { aprobado: false, mensaje: 'El simulador todavía no está listo.', salida: [], linea: null, original: '' });
          break;
        }
        if (archivoActivo && !editorArchivo.hidden) {
          var prevComp = Object.prototype.hasOwnProperty.call(sim.files, archivoActivo) ? sim.files[archivoActivo] : null;
          if (prevComp !== editorArchivo.value) {
            sim.writeFile(archivoActivo, editorArchivo.value);
            registrarEventoArchivo(archivoActivo, editorArchivo.value);
          }
        }
        var res = root.DockerComprobar.validar(comprobacion.validador, sim.state());
        avisar('resultado', {
          aprobado: !!(res && res.ok),
          mensaje: (res && res.msg) || '',
          salida: [],
          linea: null,
          original: ''
        });
        break;
      case 'accion':
        elegirVista('terminal');
        limpiarTerm();
        break;
      case 'enfocar':
        if (taller.getAttribute('data-vista') === 'archivos' && !editorArchivo.hidden) {
          editorArchivo.focus();
        } else {
          cmdInput.focus();
        }
        break;
      case 'reales':
        comandosReales = Array.isArray(m.comandos) ? m.comandos : [];
        actualizarModalReales();
        break;
      case 'ping':
        avisar('listo', { capacidades: CAPACIDADES });
        break;
    }
  });

  avisar('listo', { capacidades: CAPACIDADES });
})(typeof globalThis !== 'undefined' ? globalThis : window);
