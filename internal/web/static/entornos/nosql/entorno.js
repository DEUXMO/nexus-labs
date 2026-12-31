(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };

  var editorEl = document.getElementById('editor-nosql');
  var btnEjecutar = document.getElementById('btn-ejecutar');
  var tallerEl = document.getElementById('taller');
  var arbolEl = document.getElementById('arbol');
  var resEstadoEl = document.getElementById('res-estado');
  var resMensajeEl = document.getElementById('res-mensaje');
  var resJsonEl = document.getElementById('res-json');
  var resIndicesEl = document.getElementById('res-indices');
  var mensajesEl = document.getElementById('res-mensajes');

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
  NexusTeclas.poner(editorEl, { correr: ejecutarConsulta, barra: document.getElementById('atajos') });
  editorEl.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      ejecutarConsulta();
    }
  });

  // ---------- Atajos: se escriben donde está el cursor ----------

  var atajosEl = document.getElementById('atajos');
  atajosEl.addEventListener('mousedown', function (e) { e.preventDefault(); }); // el teclado no se cierra
  atajosEl.addEventListener('click', function (e) {
    if (!e.target.classList.contains('atajo')) return;
    var desde = editorEl.selectionStart;
    // El cursor queda dentro: «$set: { | }» o «find(|)».
    var orden = e.target.textContent;
    var texto = orden === 'find()' ? orden : orden + ': {  }';
    editorEl.setRangeText(texto, desde, editorEl.selectionEnd, 'end');
    var dentro = desde + texto.length - (orden === 'find()' ? 1 : 2);
    editorEl.focus();
    editorEl.setSelectionRange(dentro, dentro);
    programarBorrador();
  });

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

  // ---------- Vistas del teléfono y paneles de abajo ----------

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

  var salidas = Array.prototype.slice.call(document.querySelectorAll('.salida'));
  var paneles = { documentos: resJsonEl, indices: resIndicesEl, mensajes: mensajesEl };
  function verSalida(cual) {
    salidas.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-salida') === cual ? 'true' : 'false'); });
    Object.keys(paneles).forEach(function (k) { paneles[k].hidden = k !== cual; });
  }
  salidas.forEach(function (b) { b.addEventListener('click', function () { verSalida(b.getAttribute('data-salida')); }); });

  // ---------- Bases y colecciones ----------

  var bases = [];
  var abiertos = Object.create(null); // qué bases abrió o cerró el alumno

  // Las acciones del explorador escriben el comando de verdad al final de la consulta y la ejecutan.
  function escribirYEjecutar(comando) {
    var antes = editorEl.value.replace(/\s+$/, '');
    editorEl.value = antes + (antes ? '\n' : '') + comando;
    editorEl.scrollTop = editorEl.scrollHeight;
    programarBorrador();
    elegirVista('consulta');
    verSalida('documentos');
    ejecutarConsulta();
  }

  function renderBases(lista) {
    bases = lista || [];
    var activa = bases.filter(function (b) { return b.activa; })[0] || { nombre: '', colecciones: [], indices: [] };
    var n = activa.colecciones.length;
    document.getElementById('titulo-bases').textContent = 'Bases (' + bases.length + ')';
    document.getElementById('tab-bases').textContent = 'Bases (' + bases.length + ')';
    document.getElementById('conexion').textContent = 'mongodb://local/' + activa.nombre;
    avisar('barra', { texto: activa.nombre + ' · ' + n + (n === 1 ? ' colección' : ' colecciones') + ' · ' + bases.length + (bases.length === 1 ? ' base' : ' bases') });
    arbolEl.textContent = '';
    bases.forEach(function (b) {
      var d = nodo('details', 'base' + (b.activa ? ' base-activa' : ''));
      d.open = Object.prototype.hasOwnProperty.call(abiertos, b.nombre) ? abiertos[b.nombre] : b.activa;
      d.addEventListener('toggle', function () { abiertos[b.nombre] = d.open; });
      var sum = nodo('summary');
      sum.appendChild(nodo('span', 'base-nombre', b.nombre));
      if (b.protegida && !b.activa) sum.appendChild(nodo('span', 'insignia', 'Protegida'));
      if (b.activa) sum.appendChild(nodo('span', 'insignia insignia-activa', 'Activa'));
      d.appendChild(sum);
      if (!b.colecciones.length) d.appendChild(nodo('p', 'sin-tablas', 'Sin colecciones. En MongoDB la base aparece al crear la primera.'));
      b.colecciones.forEach(function (c) {
        var fila = b.activa ? boton('coleccion', '', function () { escribirYEjecutar('db.' + c.nombre + '.find()'); }) : nodo('div', 'coleccion');
        if (b.activa) fila.setAttribute('aria-label', 'Ver los ' + c.total + ' documentos de ' + c.nombre);
        fila.appendChild(nodo('span', null, c.nombre));
        fila.appendChild(nodo('span', null, String(c.total)));
        d.appendChild(fila);
      });
      d.appendChild(b.activa
        ? boton('btn-usar', '+ Nueva colección', function () { abrirDialogo(true); })
        : boton('btn-usar', 'Usar ' + b.nombre, function () { escribirYEjecutar('use ' + b.nombre); }));
      arbolEl.appendChild(d);
    });
    // Cada colección trae de fábrica el índice de _id.
    var ixs = [];
    activa.colecciones.forEach(function (c) {
      ixs.push({ coleccion: c.nombre, campos: { _id: 1 }, unique: true });
      activa.indices.forEach(function (x) { if (x.coleccion === c.nombre) ixs.push({ coleccion: x.coleccion, campos: x.campos, unique: x.unique }); });
    });
    document.querySelector('[data-salida="indices"]').textContent = 'Índices (' + ixs.length + ')';
    pintarDocumentos(resIndicesEl, ixs, 'Esta base todavía no tiene colecciones.');
  }

  // ---------- Documentos ----------

  var MAX_TARJETAS = 200;
  function pintarDocumentos(caja, docs, vacio, esError) {
    caja.textContent = '';
    if (!docs.length) { caja.appendChild(nodo('p', 'documentos-nota' + (esError ? ' documentos-error' : ''), vacio)); return; }
    var rejilla = nodo('div', 'documentos-rejilla');
    docs.slice(0, MAX_TARJETAS).forEach(function (d) {
      var pre = nodo('pre', 'documento');
      // Se separa en claves, textos y lo demás; todo entra como texto, nunca como HTML.
      var re = /("(?:[^"\\]|\\.)*")(\s*:)?|[^"]+/g;
      var json = JSON.stringify(d, null, 2);
      var m;
      while ((m = re.exec(json))) {
        if (!m[1]) { pre.appendChild(document.createTextNode(m[0])); continue; }
        pre.appendChild(nodo('span', m[2] ? 'json-clave' : 'json-texto', m[1]));
        if (m[2]) pre.appendChild(document.createTextNode(m[2]));
      }
      rejilla.appendChild(pre);
    });
    caja.appendChild(rejilla);
    if (docs.length > MAX_TARJETAS) caja.appendChild(nodo('p', 'documentos-nota', 'Se ven los primeros ' + MAX_TARJETAS + ' de ' + docs.length + '.'));
  }

  function renderMensajes(lista) {
    document.querySelector('[data-salida="mensajes"]').textContent = 'Mensajes (' + lista.length + ')';
    mensajesEl.textContent = '';
    lista.forEach(function (m) { mensajesEl.appendChild(nodo('li', m.ok ? 'mensaje-ok' : 'mensaje-error', m.texto)); });
  }

  function ejecutarConsulta() {
    if (!sim) return null;
    sim.reiniciar();
    var res = sim.ejecutar(editorEl.value);
    renderBases(res.bases);
    renderMensajes(res.mensajes);
    document.querySelector('[data-salida="documentos"]').textContent = 'Documentos (' + res.documentos.length + ')';
    resEstadoEl.textContent = res.ok ? 'OK' : 'Error';
    resEstadoEl.setAttribute('data-nivel', res.ok ? 'ok' : 'error');
    resMensajeEl.textContent = res.ok ? res.mensaje : res.error;
    pintarDocumentos(resJsonEl, res.documentos, res.ok ? res.mensaje : res.error, !res.ok);
    return res;
  }

  // En el teléfono el resultado solo se ve en «Consulta»: al ejecutar desde «Bases» se vuelve a ella.
  function ejecutarYVer() {
    elegirVista('consulta');
    verSalida('documentos');
    ejecutarConsulta();
  }

  // ---------- Diálogo: base nueva, o solo una colección en la base activa ----------

  var dialogo = document.getElementById('dialogo-bd');
  var nombreBd = document.getElementById('nombre-bd');
  var nombreCol = document.getElementById('nombre-col');
  var errorBd = document.getElementById('error-bd');
  var soloColeccion = false;

  function comandos(base, col) { return (soloColeccion ? '' : 'use ' + base + '\n') + 'db.createCollection("' + col + '")'; }
  function previa() {
    errorBd.textContent = '';
    nombreBd.removeAttribute('aria-invalid');
    nombreCol.removeAttribute('aria-invalid');
    document.getElementById('previa-bd').textContent = comandos(nombreBd.value.trim() || 'mi_catalogo', nombreCol.value.trim() || 'libros');
  }
  function abrirDialogo(coleccion) {
    soloColeccion = coleccion;
    document.getElementById('titulo-dialogo').textContent = coleccion ? 'Nueva colección' : 'Nueva base documental';
    document.getElementById('etiqueta-col').textContent = coleccion ? 'Nombre de la colección' : 'Primera colección';
    document.getElementById('campo-base').hidden = coleccion;
    nombreBd.value = '';
    nombreCol.value = '';
    previa();
    dialogo.showModal();
    (coleccion ? nombreCol : nombreBd).focus();
  }
  function rechazar(campo, texto) {
    errorBd.textContent = texto;
    campo.setAttribute('aria-invalid', 'true');
    campo.focus();
  }
  function crear() {
    var base = nombreBd.value.trim();
    var col = nombreCol.value.trim();
    if (!soloColeccion) {
      if (!/^[a-z_][a-z0-9_]*$/.test(base)) return rechazar(nombreBd, base ? 'Usa solo minúsculas sin tilde, números y guion bajo, y no empieces por un número.' : 'Escribe un nombre para la base.');
      if (bases.some(function (b) { return b.nombre === base; })) return rechazar(nombreBd, 'Ya hay una base con ese nombre.');
    }
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(col)) return rechazar(nombreCol, col ? 'Usa solo letras sin tilde, números y guion bajo, y no empieces por un número.' : 'Escribe un nombre para la colección.');
    // El simulador tiene la última palabra: colección repetida, límite de bases…
    var prueba = root.NoSqlSim.create().ejecutar(editorEl.value + '\n' + comandos(base, col));
    if (!prueba.ok) return rechazar(soloColeccion ? nombreCol : nombreBd, prueba.error);
    dialogo.close();
    escribirYEjecutar(comandos(base, col));
  }
  [nombreBd, nombreCol].forEach(function (campo) {
    campo.addEventListener('input', previa);
    campo.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      crear();
    });
  });
  document.getElementById('btn-nueva-bd').addEventListener('click', function () { abrirDialogo(false); });
  document.getElementById('cancelar-bd').addEventListener('click', function () { dialogo.close(); });
  document.getElementById('crear-bd').addEventListener('click', crear);

  btnEjecutar.addEventListener('click', ejecutarYVer);

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    sim = root.NoSqlSim.create();

    var inicial = '';
    if (m && typeof m.codigo === 'string' && m.codigo.length > 0) {
      inicial = m.codigo;
    } else if (m && m.archivos && typeof m.archivos['consulta.js'] === 'string') {
      inicial = m.archivos['consulta.js'];
    }
    editorEl.value = inicial;

    var st = sim.estado();
    abiertos = Object.create(null);
    renderBases(st.bases);
    renderMensajes([]);
    elegirVista('consulta');
    verSalida('documentos');
    resEstadoEl.textContent = 'Listo';
    resEstadoEl.setAttribute('data-nivel', 'neutro');
    resMensajeEl.textContent = 'Pulsa «Ejecutar consulta» para ver los documentos JSON.';
    document.querySelector('[data-salida="documentos"]').textContent = 'Documentos (0)';
    pintarDocumentos(resJsonEl, [], 'Aquí aparecerán los documentos JSON devueltos por tu consulta.');
    avisar('accion', { texto: '▶ Ejecutar consulta' });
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
        cargarReto(m);
        break;
      case 'ejecutar':
        var r = ejecutarConsulta();
        avisar('salida', { texto: r ? (r.ok ? r.mensaje : r.error) : '', error: !!(r && !r.ok) });
        break;
      case 'comprobar':
        var id = comprobacion && comprobacion.validador;
        if (!id || !root.NoSqlComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'El explorador NoSQL todavía no está listo.', salida: [], linea: null, original: '' });
          break;
        }
        ejecutarConsulta();
        var res = root.NoSqlComprobar.validar(id, editorEl.value);
        avisar('resultado', {
          aprobado: !!(res && res.ok),
          mensaje: (res && res.msg) || '',
          salida: [],
          linea: null,
          original: ''
        });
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
