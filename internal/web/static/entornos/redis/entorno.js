(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };
  var $ = function (id) { return document.getElementById(id); };

  var editorEl = $('editor-redis');
  var tallerEl = $('taller');
  var arbolEl = $('arbol');
  var basesEl = $('bases');
  var salidaEl = $('res-envoltura');
  var ayudaReloj = $('ayuda-reloj');
  var RELOJ = ayudaReloj.textContent;

  var sim = root.RedisSim.create();
  var comprobacion = null;
  var generacionActual = 0;
  var esperaBorrador = null;
  var baseVista = 0; // la base que enseña el explorador; no cambia la que usan los comandos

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

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }
  function boton(clase, texto, alPulsar) {
    var b = nodo('button', clase, texto);
    b.type = 'button';
    b.addEventListener('click', alPulsar);
    return b;
  }
  function cuantas(n, que) { return n + ' ' + que + (n === 1 ? '' : 's'); }

  editorEl.addEventListener('input', programarBorrador);
  NexusTeclas.poner(editorEl, { correr: ejecutar, barra: document.getElementById('atajos') });
  editorEl.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      ejecutar();
    }
  });

  // ---------- Atajos: se escriben donde está el cursor ----------

  $('atajos').addEventListener('mousedown', function (e) { e.preventDefault(); }); // el teclado no se cierra
  $('atajos').addEventListener('click', function (e) {
    if (!e.target.classList.contains('atajo')) return;
    var t = e.target.textContent;
    editorEl.setRangeText(/^[A-Z]/.test(t) ? t + ' ' : t, editorEl.selectionStart, editorEl.selectionEnd, 'end');
    editorEl.focus();
    programarBorrador();
  });

  // ---------- Vistas del teléfono ----------

  var pestanas = Array.prototype.slice.call(document.querySelectorAll('#pestanas button'));
  function elegirVista(vista) {
    tallerEl.setAttribute('data-vista', vista);
    pestanas.forEach(function (b) {
      var activa = b.getAttribute('data-vista') === vista;
      b.setAttribute('aria-selected', activa ? 'true' : 'false');
      b.tabIndex = activa ? 0 : -1;
    });
  }
  pestanas.forEach(function (b, i) {
    b.addEventListener('click', function () { elegirVista(b.getAttribute('data-vista')); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var otra = pestanas[(i + 1) % pestanas.length];
      elegirVista(otra.getAttribute('data-vista'));
      otra.focus();
    });
  });

  // ---------- Claves ----------

  // Cómo se lee cada tipo, para que tocar una clave enseñe el comando de verdad.
  var LECTURA = { STRING: ['GET ', ''], HASH: ['HGETALL ', ''], LIST: ['LRANGE ', ' 0 -1'], ZSET: ['ZREVRANGE ', ' 0 -1 WITHSCORES'] };
  function cita(clave) { return /[\s"'\\]|^$|^#/.test(clave) ? JSON.stringify(clave) : clave; }
  function vida(ttl) { return ttl === null ? 'No caduca' : 'Caduca en ' + ttl + ' s'; }

  function verClave(c) {
    var lectura = LECTURA[c.tipo];
    var antes = editorEl.value.replace(/\s+$/, '');
    editorEl.value = antes + (antes ? '\n' : '') +
      (sim.estado().activa === baseVista ? '' : 'SELECT ' + baseVista + '\n') + lectura[0] + cita(c.clave) + lectura[1];
    editorEl.scrollTop = editorEl.scrollHeight;
    programarBorrador();
    elegirVista('consulta');
    ejecutar();
    salidaEl.scrollTop = salidaEl.scrollHeight;
  }

  function renderClaves() {
    var st = sim.estado();
    var claves = st.bases[baseVista].claves;
    $('titulo-claves').textContent = $('tab-bases').textContent = 'Claves (' + claves.length + ')';
    $('conexion').textContent = 'redis://local:6379/' + st.activa;
    avisar('barra', { texto: 'db' + st.activa + ' · ' + cuantas(st.bases[st.activa].claves.length, 'clave') });

    basesEl.textContent = '';
    st.bases.forEach(function (b) {
      if (b.numero > 1 && !b.claves.length && b.numero !== st.activa) return;
      var bt = boton('motor motor-base', 'db' + b.numero, function () {
        baseVista = b.numero;
        renderClaves();
        basesEl.querySelector('[aria-pressed="true"]').focus();
      });
      bt.setAttribute('aria-pressed', b.numero === baseVista ? 'true' : 'false');
      basesEl.appendChild(bt);
    });

    arbolEl.textContent = '';
    if (!claves.length) arbolEl.appendChild(nodo('p', 'sin-tablas', 'db' + baseVista + ' no tiene claves.'));
    claves.forEach(function (c) {
      var b = boton('clave', '', function () { verClave(c); });
      b.setAttribute('aria-label', 'Leer ' + c.clave + ', ' + c.tipo + '. ' + vida(c.ttl));
      b.appendChild(nodo('span', 'clave-nombre', c.clave));
      b.appendChild(nodo('span', 'insignia', c.tipo));
      b.appendChild(nodo('span', 'clave-vida', vida(c.ttl) + (c.tipo === 'STRING' ? '' : ' · ' + cuantas(c.total, c.tipo === 'HASH' ? 'campo' : 'elemento'))));
      arbolEl.appendChild(b);
    });
  }

  $('btn-adelantar').addEventListener('click', function () {
    var idas = sim.adelantar(60);
    renderClaves();
    ayudaReloj.textContent = idas.length ? (idas.length === 1 ? 'Caducó ' : 'Caducaron ') + idas.join(', ') + '.' : 'Pasó 1 minuto. No caducó ninguna clave.';
  });

  // ---------- Respuestas ----------

  function vaciarSalida(texto) {
    salidaEl.textContent = '';
    salidaEl.appendChild(nodo('p', 'res-vacio', texto));
  }

  function renderSalida(res) {
    if (!res.pasos.length) return vaciarSalida(res.error);
    var tabla = nodo('table', 'res-tabla res-redis');
    var cab = nodo('tr');
    ['Comando', 'Respuesta', 'Tipo y caducidad'].forEach(function (t) { var th = nodo('th', null, t); th.scope = 'col'; cab.appendChild(th); });
    tabla.appendChild(nodo('thead')).appendChild(cab);
    var cuerpo = tabla.appendChild(nodo('tbody'));
    res.pasos.forEach(function (p) {
      var tr = nodo('tr');
      tr.appendChild(nodo('td', null, p.comando));
      tr.appendChild(nodo('td', p.ok ? 'mensaje-ok' : 'mensaje-error', p.respuesta));
      tr.appendChild(nodo('td', null, p.tipo ? p.tipo + ' · ' + vida(p.ttl).toLowerCase() : '—'));
      cuerpo.appendChild(tr);
    });
    salidaEl.textContent = '';
    salidaEl.appendChild(tabla);
  }

  // Cada ejecución empieza con los datos del principio: así repetirla no cuenta dos veces.
  function ejecutar() {
    sim.reiniciar();
    var res = sim.ejecutar(editorEl.value);
    baseVista = sim.estado().activa;
    ayudaReloj.textContent = RELOJ;
    renderClaves();
    renderSalida(res);
    $('res-estado').textContent = res.ok ? 'OK' : 'Error';
    $('res-estado').setAttribute('data-nivel', res.ok ? 'ok' : 'error');
    $('res-mensaje').textContent = res.ok ? cuantas(res.pasos.length, 'comando') + ' en db' + baseVista + '.' : res.error;
    return res;
  }

  // En el teléfono las respuestas solo se ven en «Comandos».
  function ejecutarYVer() {
    elegirVista('consulta');
    ejecutar();
  }
  $('btn-ejecutar').addEventListener('click', ejecutarYVer);

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof m.generacion === 'number' ? m.generacion : 0;
    comprobacion = m.comprobar || null;
    var inicial = m.archivos && m.archivos['comandos.redis'];
    editorEl.value = typeof m.codigo === 'string' && m.codigo ? m.codigo : typeof inicial === 'string' ? inicial : '';

    sim.reiniciar();
    baseVista = 0;
    ayudaReloj.textContent = RELOJ;
    renderClaves();
    elegirVista('consulta');
    $('res-estado').textContent = 'Listo';
    $('res-estado').setAttribute('data-nivel', 'neutro');
    $('res-mensaje').textContent = 'Pulsa «Ejecutar» para ver las respuestas.';
    vaciarSalida('Aquí aparecerá lo que responda Redis a cada comando.');
    avisar('accion', { texto: '▶ Ejecutar' });
    avisar('listo', { capacidades: CAPACIDADES });
  }

  root.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data || {};
    if (m.tema === 'claro' || m.tema === 'oscuro') document.documentElement.setAttribute('data-theme', m.tema);
    switch (m.tipo) {
      case 'cargar':
        cargarReto(m);
        break;
      case 'ejecutar':
        var r = ejecutar();
        avisar('salida', { texto: r.ok ? $('res-mensaje').textContent : r.error, error: !r.ok });
        break;
      case 'comprobar':
        var id = comprobacion && comprobacion.validador;
        ejecutar();
        var res = root.RedisComprobar.validar(id, editorEl.value);
        avisar('resultado', { aprobado: res.ok, mensaje: res.msg, salida: [], linea: null, original: '' });
        break;
      case 'accion':
        ejecutarYVer();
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
