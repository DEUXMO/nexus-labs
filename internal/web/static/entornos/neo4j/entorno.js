(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };
  var $ = function (id) { return document.getElementById(id); };
  var MAX_FILAS = 200;

  var editorEl = $('editor-cypher');
  var tallerEl = $('taller');
  var salidaEl = $('res-envoltura');

  var sim = root.Neo4jSim.create();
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

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  editorEl.addEventListener('input', programarBorrador);
  NexusTeclas.poner(editorEl, { correr: ejecutar, barra: document.getElementById('atajos') });
  editorEl.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      ejecutar();
    }
  });

  // ---------- Atajos: [lo que se escribe, cuántas letras retrocede el cursor para quedar dentro] ----------

  var ATAJOS = { '( )': ['()', 1], '-[:]->': ['-[:]->', 3], '<-[:]-': ['<-[:]-', 2], '{ }': ['{}', 1], '"': ['""', 1] };
  $('atajos').addEventListener('mousedown', function (e) { e.preventDefault(); }); // el teclado no se cierra
  $('atajos').addEventListener('click', function (e) {
    if (!e.target.classList.contains('atajo')) return;
    var a = ATAJOS[e.target.textContent] || [e.target.textContent + ' ', 0];
    editorEl.setRangeText(a[0], editorEl.selectionStart, editorEl.selectionEnd, 'end');
    editorEl.selectionStart = editorEl.selectionEnd -= a[1];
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

  // ---------- Grafo y lista de lo que hay ----------

  // Tocar una etiqueta o una relación añade la consulta de verdad y la ejecuta.
  function escribirYEjecutar(consulta) {
    var antes = editorEl.value.replace(/\s+$/, '');
    // Un comentario al final se tragaría el «;»: en ese caso va en su propia línea.
    var ultima = antes.slice(antes.lastIndexOf('\n') + 1);
    editorEl.value = antes + (!antes || /;$/.test(antes) ? '' : ultima.indexOf('//') >= 0 ? '\n;' : ';') + (antes ? '\n' : '') + consulta;
    editorEl.scrollTop = editorEl.scrollHeight;
    programarBorrador();
    ejecutar();
  }

  function renderLista(caja, pares, abre, cierra, consulta) {
    caja.textContent = '';
    if (!pares.length) caja.appendChild(nodo('p', 'sin-tablas', 'Ninguna todavía.'));
    pares.forEach(function (par) {
      var b = nodo('button', 'coleccion');
      b.type = 'button';
      b.setAttribute('aria-label', 'Ver ' + par[0] + ' (' + par[1] + ')');
      b.appendChild(nodo('span', null, abre + par[0] + cierra));
      b.appendChild(nodo('span', null, String(par[1])));
      b.addEventListener('click', function () { escribirYEjecutar(consulta(par[0])); });
      caja.appendChild(b);
    });
  }

  function renderGrafo(toca) {
    var st = sim.estado();
    root.Neo4jGrafo.dibujar($('grafo'), st, toca);
    renderLista($('etiquetas'), st.etiquetas, ':', '', function (e) { return 'MATCH (n:' + e + ') RETURN n'; });
    renderLista($('tipos'), st.tipos, '[:', ']', function (t) { return 'MATCH (a)-[r:' + t + ']->(b) RETURN a, r, b'; });
    avisar('barra', { texto: st.nodos.length + (st.nodos.length === 1 ? ' nodo' : ' nodos') + ' · ' + st.rels.length + (st.rels.length === 1 ? ' relación' : ' relaciones') });
  }

  // ---------- Resultado ----------

  function vaciarSalida(texto) {
    salidaEl.textContent = '';
    salidaEl.appendChild(nodo('p', 'res-vacio', texto));
  }

  function renderSalida(c) {
    if (!c || !c.devuelve) return vaciarSalida(c ? 'La consulta no devuelve filas. Mira el cambio en el grafo.' : 'Corrige la consulta y vuelve a ejecutar.');
    if (!c.filas.length) return vaciarSalida('Ninguna fila.');
    var tabla = nodo('table', 'res-tabla res-redis');
    var cab = nodo('tr');
    c.columnas.forEach(function (t) { var th = nodo('th', null, t); th.scope = 'col'; cab.appendChild(th); });
    tabla.appendChild(nodo('thead')).appendChild(cab);
    var cuerpo = tabla.appendChild(nodo('tbody'));
    c.filas.slice(0, MAX_FILAS).forEach(function (f) {
      var tr = nodo('tr');
      // Los textos solos se leen mejor sin comillas; dentro de un nodo o una lista, las llevan.
      f.forEach(function (v) { tr.appendChild(nodo('td', v === null ? 'valor-nulo' : null, typeof v === 'string' ? v : root.Neo4jSim.mostrar(v))); });
      cuerpo.appendChild(tr);
    });
    salidaEl.textContent = '';
    salidaEl.appendChild(tabla);
    if (c.filas.length > MAX_FILAS) salidaEl.appendChild(nodo('p', 'res-vacio', 'Se ven las primeras ' + MAX_FILAS + ' filas de ' + c.filas.length + '.'));
  }

  // Cada ejecución empieza con el grafo del principio: así repetirla no crea los nodos dos veces.
  function ejecutar() {
    sim.reiniciar();
    var res = sim.ejecutar(editorEl.value);
    var ultima = res.ok ? res.consultas[res.consultas.length - 1] : null;
    renderGrafo(ultima && ultima.toca);
    renderSalida(ultima);
    $('res-estado').textContent = res.ok ? 'OK' : 'Error';
    $('res-estado').setAttribute('data-nivel', res.ok ? 'ok' : 'error');
    $('res-mensaje').textContent = res.ok ? ultima.mensaje : res.error;
    return res;
  }
  // En el teléfono, un error solo se lee en «Cypher».
  function ejecutarYVer() { if (!ejecutar().ok) elegirVista('consulta'); }
  $('btn-ejecutar').addEventListener('click', ejecutarYVer);

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof m.generacion === 'number' ? m.generacion : 0;
    comprobacion = m.comprobar || null;
    var inicial = m.archivos && m.archivos['consulta.cypher'];
    editorEl.value = typeof m.codigo === 'string' && m.codigo ? m.codigo : typeof inicial === 'string' ? inicial : '';

    sim.reiniciar();
    renderGrafo(null);
    elegirVista('consulta');
    $('res-estado').textContent = 'Listo';
    $('res-estado').setAttribute('data-nivel', 'neutro');
    $('res-mensaje').textContent = 'Pulsa «Ejecutar» para ver el resultado.';
    vaciarSalida('Aquí aparecerán las filas que devuelva RETURN.');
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
        avisar('salida', { texto: $('res-mensaje').textContent, error: !r.ok });
        break;
      case 'comprobar':
        ejecutar();
        var res = root.Neo4jComprobar.validar(comprobacion && comprobacion.validador, editorEl.value);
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
