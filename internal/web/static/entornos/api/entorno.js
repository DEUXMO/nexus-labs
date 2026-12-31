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
  var respPeso = document.getElementById('resp-peso');
  var explicaEl = document.getElementById('explica');
  var respCurl = document.getElementById('resp-curl');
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

  // Pestañas: clic, o flechas con el teclado.
  function grupoDePestanas(lista) {
    function elegir(indice) {
      lista.forEach(function (t, i) {
        var activa = i === indice;
        t.btn.setAttribute('aria-selected', activa ? 'true' : 'false');
        t.btn.tabIndex = activa ? 0 : -1;
        t.panel.hidden = !activa;
      });
    }
    lista.forEach(function (t, i) {
      t.btn.addEventListener('click', function () { elegir(i); });
      t.btn.addEventListener('keydown', function (e) {
        var paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!paso) return;
        e.preventDefault();
        var otra = (i + paso + lista.length) % lista.length;
        elegir(otra);
        lista[otra].btn.focus();
      });
    });
    return elegir;
  }

  var seleccionarTab = grupoDePestanas(tabs);
  var respuestas = [
    { btn: document.getElementById('tab-json'), panel: respCuerpo },
    { btn: document.getElementById('tab-cabeceras'), panel: document.getElementById('resp-cabeceras') },
    { btn: document.getElementById('tab-curl'), panel: respCurl }
  ];
  var verRespuesta = grupoDePestanas(respuestas);

  // Las rutas que entiende api-sim.js. Elegir una pone el método y la ruta; el cuerpo lo escribe el alumno.
  var COLECCION = [
    ['Productos', [['GET', '/api/v1/productos'], ['POST', '/api/v1/productos'], ['GET', '/api/v1/productos/1'], ['DELETE', '/api/v1/productos/1']]],
    ['Pagos y tareas', [['POST', '/api/v1/pagos'], ['POST', '/api/v1/jobs'], ['POST', '/api/v1/webhooks/stripe']]],
    ['Seguridad y errores', [['GET', '/api/v1/admin/audit'], ['GET', '/api/v1/auth/pkce-status'], ['GET', '/api/v1/problem-demo']]],
    ['Salud y métricas', [['GET', '/api/v1/health'], ['GET', '/api/v1/metrics'], ['GET', '/api/v1/cache/stats'], ['GET', '/api/v1/outbox/status']]]
  ];
  var coleccionEl = document.getElementById('coleccion');
  var btnRutas = document.getElementById('btn-rutas');
  var estrecho = matchMedia('(max-width: 720px)');

  function abrirRutas(si) {
    btnRutas.setAttribute('aria-expanded', si ? 'true' : 'false');
    coleccionEl.hidden = !si;
    document.getElementById('cuerpo').classList.toggle('sin-rutas', !si);
  }

  COLECCION.forEach(function (g) {
    var d = document.createElement('details');
    d.open = true;
    var t = document.createElement('summary');
    t.textContent = g[0];
    d.appendChild(t);
    g[1].forEach(function (x) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.metodo = x[0];
      b.dataset.ruta = x[1];
      var m = document.createElement('span');
      m.className = 'metodo';
      m.textContent = x[0];
      b.appendChild(m);
      b.appendChild(document.createTextNode(' ' + x[1].replace('/api/v1', '')));
      b.title = x[1];
      b.addEventListener('click', function () {
        metodoEl.value = x[0];
        urlEl.value = x[1];
        if (estrecho.matches) { abrirRutas(false); btnRutas.focus(); }
        if (x[0] === 'POST') seleccionarTab(1);
        alEditar();
      });
      d.appendChild(b);
    });
    coleccionEl.appendChild(d);
  });
  btnRutas.addEventListener('click', function () { abrirRutas(coleccionEl.hidden); });
  estrecho.addEventListener('change', function () { abrirRutas(!estrecho.matches); });
  abrirRutas(!estrecho.matches);

  var accesos = Array.prototype.slice.call(document.querySelectorAll('#accesos button'));
  accesos.forEach(function (b) {
    b.addEventListener('click', function () { authEl.value = b.dataset.auth; alEditar(); });
  });

  function entreComillas(t) { return "'" + String(t).replace(/'/g, "'\\''") + "'"; }

  function curl() {
    var ruta = urlEl.value.trim();
    var partes = ['curl -X ' + metodoEl.value + ' ' + entreComillas(/^https?:/i.test(ruta) ? ruta : 'https://api.nexus.dev' + ruta)];
    if (authEl.value.trim()) partes.push('-H ' + entreComillas('Authorization: ' + authEl.value.trim()));
    if (bodyEl.value.trim() && metodoEl.value !== 'GET') partes.push('-H ' + entreComillas('Content-Type: application/json'), '-d ' + entreComillas(bodyEl.value.trim()));
    return partes.join(' \\\n  ');
  }

  // Lo que se ve a la vez que se escribe: la ruta y el acceso marcados, y el cURL.
  function reflejar() {
    Array.prototype.forEach.call(coleccionEl.querySelectorAll('button'), function (b) {
      if (b.dataset.metodo === metodoEl.value && b.dataset.ruta === urlEl.value.trim()) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    accesos.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.auth === authEl.value.trim() ? 'true' : 'false'); });
    respCurl.textContent = curl();
  }

  function alEditar() {
    reflejar();
    programarBorrador();
  }

  var copiado = document.getElementById('copiado');
  document.getElementById('btn-copiar').addEventListener('click', function () {
    var panel = respuestas.filter(function (t) { return !t.panel.hidden; })[0].panel;
    // La caja aislada no tiene permiso para el portapapeles moderno: se copia lo seleccionado, que sí vale siempre.
    getSelection().selectAllChildren(panel);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* queda seleccionado */ }
    if (ok) getSelection().removeAllRanges();
    copiado.textContent = ok ? 'Copiado' : 'Seleccionado: cópialo con Ctrl + C';
    this.textContent = ok ? 'Copiado' : 'Copiar';
    var boton = this;
    setTimeout(function () { boton.textContent = 'Copiar'; copiado.textContent = ''; }, 2000);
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
    campo.addEventListener('input', alEditar);
    campo.addEventListener('change', alEditar);
  });

  NexusTeclas.poner(bodyEl, { abre: function () { return /[{[]\s*$/; }, correr: enviarPeticion });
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

  var EXPLICA = {
    200: 'Todo salió bien y la respuesta trae lo que pediste.',
    201: 'Se creó algo nuevo. La cabecera Location, si viene, dice en qué ruta quedó.',
    202: 'El servidor aceptó el trabajo, pero todavía no lo ha terminado: lo hará en segundo plano.',
    400: 'El servidor entendió la ruta, pero no los datos. Revisa el cuerpo que enviaste.',
    401: 'El servidor no sabe quién eres: falta el token o no es válido.',
    403: 'El servidor sabe quién eres, pero tu rol no tiene permiso para esto.',
    404: 'Esa ruta, o ese elemento, no existe.',
    405: 'La ruta existe, pero no acepta ese método. La cabecera Allow dice cuáles sí.',
    422: 'Los datos se leen bien, pero no cumplen una regla. El formato RFC 9457 lo explica con type, title, status y detail.',
    429: 'Hiciste demasiadas peticiones seguidas. Espera lo que dice Retry-After o pulsa «Reiniciar ventana».'
  };

  function pintarRespuesta(r) {
    explicaEl.hidden = !r;
    explicaEl.textContent = r ? (EXPLICA[r.status] || '') : '';
    explicaEl.setAttribute('data-nivel', r ? nivelEstado(r.status) : 'neutro');
    respPeso.textContent = r ? r.bytes + ' B · Motor local' : '';
    btnReset.classList.toggle('urgente', !!r && r.status === 429);
    var filas = document.getElementById('cabeceras-filas');
    filas.textContent = '';
    (r ? r.cabeceras : []).forEach(function (c) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = c[0];
      var td = document.createElement('td');
      td.textContent = c[1];
      tr.appendChild(th);
      tr.appendChild(td);
      filas.appendChild(tr);
    });
    respuestas[1].btn.textContent = r ? 'Cabeceras (' + r.cabeceras.length + ')' : 'Cabeceras';
  }

  function renderEstado() {
    if (!sim) return;
    var st = sim.state();
    avisar('barra', { texto: st.reqCount + (st.reqCount === 1 ? ' petición enviada' : ' peticiones enviadas') });
    tabs[2].btn.textContent = 'Historial (' + st.history.length + ')';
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
    pintarRespuesta(r);
    respCuerpo.textContent = JSON.stringify(r.payload, null, 2);
    renderEstado();
    // En el teléfono la respuesta queda debajo de los datos de la petición.
    if (estrecho.matches) respEstado.parentNode.scrollIntoView({ block: 'start' });
    programarBorrador();
    return r;
  }

  btnEnviar.addEventListener('click', enviarPeticion);
  btnReset.addEventListener('click', function () {
    if (!sim) return;
    sim.resetWindow();
    respEstado.textContent = 'Ventana renovada';
    respEstado.setAttribute('data-nivel', 'neutro');
    pintarRespuesta(null);
    verRespuesta(0);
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
    pintarRespuesta(null);
    verRespuesta(0);
    reflejar();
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
