(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var metodoEl = document.getElementById('api-metodo');
  var urlEl = document.getElementById('api-url');
  var authEl = document.getElementById('api-auth');
  var bodyEl = document.getElementById('api-body');
  var btnEnviar = document.getElementById('btn-enviar');
  var btnReset = document.getElementById('btn-reset-limite');
  var respEstado = document.getElementById('resp-estado');
  var respTiempo = document.getElementById('resp-tiempo');
  var respLimite = document.getElementById('resp-limite');
  var respCuerpo = document.getElementById('resp-cuerpo');
  var histEl = document.getElementById('api-historial');
  var histVacio = document.getElementById('hist-vacio');

  var tabs = [
    { btn: document.getElementById('tab-auth'), panel: document.getElementById('vista-auth') },
    { btn: document.getElementById('tab-body'), panel: document.getElementById('vista-body') },
    { btn: document.getElementById('tab-hist'), panel: document.getElementById('vista-hist') }
  ];

  var sim = null;
  var comprobacion = null;
  var generacionActual = 0;
  var esperaBorrador = null;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  function seleccionarTab(indice) {
    tabs.forEach(function (t, i) {
      var activa = i === indice;
      t.btn.setAttribute('aria-selected', activa ? 'true' : 'false');
      t.btn.tabIndex = activa ? 0 : -1;
      t.panel.hidden = !activa;
    });
  }

  tabs.forEach(function (t, i) {
    t.btn.addEventListener('click', function () { seleccionarTab(i); });
  });

  function programarBorrador() {
    var gen = generacionActual;
    clearTimeout(esperaBorrador);
    esperaBorrador = setTimeout(function () {
      esperaBorrador = null;
      var payload = JSON.stringify({
        v: 2,
        method: metodoEl.value,
        url: urlEl.value,
        auth: authEl.value,
        body: bodyEl.value
      });
      avisar('cambio', { codigo: payload, generacion: gen });
    }, 250);
  }

  [metodoEl, urlEl, authEl, bodyEl].forEach(function (campo) {
    campo.addEventListener('input', programarBorrador);
    campo.addEventListener('change', programarBorrador);
  });

  urlEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      enviarPeticion();
    }
  });

  function nivelEstado(status) {
    if (status >= 200 && status < 300) return 'ok';
    if (status >= 400 && status < 500) return 'aviso';
    return 'error';
  }

  function renderEstado() {
    if (!sim) return;
    var st = sim.state();
    avisar('barra', { texto: st.reqCount + (st.reqCount === 1 ? ' petición enviada' : ' peticiones enviadas') });
    respLimite.textContent = 'Cupo: ' + Math.max(0, st.rateLimit - st.reqCount) + '/' + st.rateLimit;

    histEl.textContent = '';
    if (st.history.length === 0) {
      histVacio.hidden = false;
    } else {
      histVacio.hidden = true;
      st.history.slice().reverse().forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'item-hist';
        var izq = document.createElement('span');
        izq.textContent = item.method + ' ' + item.url;
        var der = document.createElement('span');
        der.textContent = String(item.status);
        li.appendChild(izq);
        li.appendChild(der);
        histEl.appendChild(li);
      });
    }
  }

  function enviarPeticion() {
    if (!sim) return null;
    var r = sim.send({
      method: metodoEl.value,
      url: urlEl.value,
      auth: authEl.value,
      body: bodyEl.value
    });
    respEstado.textContent = r.statusText;
    respEstado.setAttribute('data-nivel', nivelEstado(r.status));
    respTiempo.textContent = r.ms + ' ms';
    respCuerpo.textContent = JSON.stringify(r.payload, null, 2);
    renderEstado();
    programarBorrador();
    return r;
  }

  btnEnviar.addEventListener('click', enviarPeticion);
  btnReset.addEventListener('click', function () {
    if (!sim) return;
    sim.resetWindow();
    respEstado.textContent = 'Ventana renovada';
    respEstado.setAttribute('data-nivel', 'neutro');
    respTiempo.textContent = '—';
    respCuerpo.textContent = 'El contador del límite de peticiones volvió a cero. Envía una nueva petición.';
    renderEstado();
  });

  function cargarEscenario(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    var esc = (m && m.escenario) || {};

    sim = root.ApiSim.create({
      rateLimit: esc.rateLimit,
      reqCount: esc.reqCount
    });

    metodoEl.value = esc.method || 'GET';
    urlEl.value = esc.url || '/api/v1/productos';
    authEl.value = typeof esc.auth === 'string' ? esc.auth : 'Bearer token-admin-2026';
    bodyEl.value = typeof esc.body === 'string' ? esc.body : '';

    if (m && typeof m.codigo === 'string' && m.codigo.trim()) {
      try {
        var b = JSON.parse(m.codigo);
        if (b && typeof b === 'object') {
          if (typeof b.method === 'string') metodoEl.value = b.method;
          if (typeof b.url === 'string') urlEl.value = b.url;
          if (typeof b.auth === 'string') authEl.value = b.auth;
          if (typeof b.body === 'string') bodyEl.value = b.body;
        }
      } catch (e) { /* borrador inválido ignorado */ }
    }

    respEstado.textContent = 'Sin enviar';
    respEstado.setAttribute('data-nivel', 'neutro');
    respTiempo.textContent = '—';
    respCuerpo.textContent = 'Pulsa «Enviar» para ejecutar tu petición HTTP contra el servidor simulado.';
    seleccionarTab(metodoEl.value === 'POST' && bodyEl.value ? 1 : 0);
    renderEstado();
    avisar('accion', { texto: '▶ Enviar' });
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
        var r = enviarPeticion();
        avisar('salida', { texto: r ? (r.statusText + ' · ' + r.method + ' ' + r.url) : '' });
        break;
      case 'comprobar':
        var id = comprobacion && comprobacion.validador;
        if (!sim || !id || !root.ApiComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'El cliente todavía no está listo.', salida: [], linea: null, original: '' });
          break;
        }
        var res = root.ApiComprobar.validar(id, sim.state());
        avisar('resultado', {
          aprobado: !!(res && res.ok),
          mensaje: (res && res.msg) || '',
          salida: [],
          linea: null,
          original: ''
        });
        break;
      case 'accion':
        enviarPeticion();
        break;
      case 'enfocar':
        urlEl.focus();
        break;
      case 'ping':
        avisar('listo', { capacidades: CAPACIDADES });
        break;
    }
  });

  avisar('listo', { capacidades: CAPACIDADES });
})(typeof globalThis !== 'undefined' ? globalThis : window);
