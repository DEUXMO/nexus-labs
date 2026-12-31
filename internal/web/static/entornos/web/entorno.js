(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };
  var ORDEN_ARCHIVOS = ['index.html', 'robots.txt', 'sitemap.xml', 'llms.txt', 'styles.css', 'servidor.js', 'app.js'];

  var taller = document.getElementById('taller');
  var btnActualizar = document.getElementById('btn-actualizar');
  var pestanasEl = document.getElementById('pestanas-archivos');
  var editorEl = document.getElementById('editor-codigo');
  var visorPrevio = document.getElementById('visor-previo');
  var previoEstado = document.getElementById('previo-estado');
  var numerosEl = document.getElementById('numeros');
  var previoCaja = document.getElementById('previo-caja');

  var archivos = Object.create(null);
  var archivoActivo = 'index.html';
  var pagina = 'index.html'; // la que se ve en la vista previa: la última .html que se abrió
  var comprobacion = null;
  var generacionActual = 0;
  var esperaBorrador = null;
  var fondoElegido = null; // null: el mismo tema del aula
  var vuelta = 0; // cada vez que se pinta la página: lo que mande una anterior se descarta
  var consola = [];
  var red = [];
  var pestanaElegida = false;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  function esClaveSegura(nombre) {
    return nombre && nombre !== '__proto__' && nombre !== 'constructor' && nombre !== 'prototype';
  }

  function mostrarVistaMovil(vista, enfocar) {
    var v = vista === 'vista' ? 'vista' : 'codigo';
    taller.setAttribute('data-vista', v);
    var enCodigo = v === 'codigo';
    renderPestanas();
    if (!enCodigo) actualizarVistaPrevia();
    avisar('accion', { texto: enCodigo ? '▶ Vista previa' : 'Ver el código' });
    if (enfocar && enCodigo) editorEl.focus();
  }

  function listaArchivos() {
    var res = [];
    ORDEN_ARCHIVOS.forEach(function (n) {
      if (Object.prototype.hasOwnProperty.call(archivos, n)) res.push(n);
    });
    Object.keys(archivos).forEach(function (n) {
      if (res.indexOf(n) < 0 && esClaveSegura(n)) res.push(n);
    });
    return res;
  }

  function renderPestanas() {
    pestanasEl.textContent = '';
    var nombres = listaArchivos();
    if (nombres.length === 0) return;
    if (nombres.indexOf(archivoActivo) < 0) archivoActivo = nombres[0];
    var enCodigo = taller.getAttribute('data-vista') === 'codigo';
    nombres.forEach(function (nombre) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pestana';
      b.textContent = nombre;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', enCodigo && nombre === archivoActivo ? 'true' : 'false');
      b.addEventListener('click', function () {
        archivoActivo = nombre;
        mostrarVistaMovil('codigo', true);
      });
      pestanasEl.appendChild(b);
    });
    pestanasEl.setAttribute('data-cuantos', nombres.length);
    if (/\.html$/.test(archivoActivo) && pagina !== archivoActivo) { pagina = archivoActivo; actualizarVistaPrevia(); }
    editorEl.value = Object.prototype.hasOwnProperty.call(archivos, archivoActivo) ? archivos[archivoActivo] : '';
    pintarNumeros();
  }

  // ---------- Números de línea ----------

  function pintarNumeros() {
    var n = editorEl.value.split('\n').length;
    if (numerosEl.childElementCount !== n) {
      numerosEl.textContent = '';
      for (var i = 1; i <= n; i++) {
        var d = document.createElement('span');
        d.textContent = i;
        numerosEl.appendChild(d);
      }
    }
    var conError = consola.filter(function (m) { return m.error && m.archivo === archivoActivo; }).map(function (m) { return m.linea; });
    Array.prototype.forEach.call(numerosEl.children, function (d, k) { d.className = conError.indexOf(k + 1) >= 0 ? 'con-error' : ''; });
    numerosEl.scrollTop = editorEl.scrollTop;
    avisar('barra', { texto: archivoActivo + ' · ' + n + (n === 1 ? ' línea' : ' líneas') });
  }

  editorEl.addEventListener('scroll', function () { numerosEl.scrollTop = editorEl.scrollTop; });

  function irALinea(archivo, linea) {
    archivoActivo = archivo;
    mostrarVistaMovil('codigo', true);
    var lineas = editorEl.value.split('\n');
    var desde = lineas.slice(0, linea - 1).join('\n').length + (linea > 1 ? 1 : 0);
    editorEl.setSelectionRange(desde, desde + (lineas[linea - 1] || '').length);
    editorEl.scrollTop = Math.max(0, (linea - 4) * parseFloat(getComputedStyle(editorEl).lineHeight));
  }

  // ---------- Consola y Red ----------

  var bandejas = ['consola', 'red'].map(function (n) {
    return { nombre: n, tab: document.getElementById('tab-' + n), panel: document.getElementById('vista-' + n) };
  });

  function abrirBandeja(nombre) {
    bandejas.forEach(function (b) {
      var si = b.nombre === nombre;
      b.tab.setAttribute('aria-selected', si ? 'true' : 'false');
      b.tab.tabIndex = si ? 0 : -1;
      b.panel.hidden = !si;
    });
  }

  bandejas.forEach(function (b, i) {
    b.tab.addEventListener('click', function () { pestanaElegida = true; abrirBandeja(b.nombre); });
    b.tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      pestanaElegida = true;
      abrirBandeja(bandejas[1 - i].nombre);
      bandejas[1 - i].tab.focus();
    });
  });

  function vaciarBandeja() {
    consola = [];
    red = [];
    document.getElementById('mensajes').textContent = '';
    document.getElementById('red-filas').textContent = '';
    contarBandeja();
  }

  function contarBandeja() {
    var errores = consola.filter(function (m) { return m.error; }).length;
    bandejas[0].tab.textContent = 'Consola (' + consola.length + ')';
    bandejas[0].tab.className = errores ? 'con-error' : '';
    bandejas[1].tab.textContent = 'Red (' + red.length + ')';
    document.getElementById('consola-vacia').hidden = consola.length > 0;
    document.getElementById('red-vacia').hidden = red.length > 0;
    document.getElementById('red').hidden = red.length === 0;
    previoEstado.textContent = errores ? errores + (errores === 1 ? ' error' : ' errores') : 'Actualizada';
    previoEstado.setAttribute('data-nivel', errores ? 'error' : 'ok');
    pintarNumeros();
  }

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  // Lo manda la página del alumno, así que es solo texto: se recorta y nunca se interpreta.
  function recibirDePagina(m) {
    if (m.vuelta !== vuelta) return;
    if (m.nexus === 'consola' && consola.length < 100) {
      var linea = Number(m.linea);
      var archivo = Object.prototype.hasOwnProperty.call(archivos, m.archivo) ? m.archivo : null;
      if (archivo) linea = Math.min(linea, archivos[archivo].split('\n').length);
      var x = { error: m.nivel === 'error', archivo: archivo, linea: archivo && linea > 0 ? linea : null };
      consola.push(x);
      var li = nodo('li', x.error ? 'mensaje-error' : null);
      li.appendChild(nodo('span', null, String(m.texto).slice(0, 500)));
      if (x.linea) {
        var ir = nodo('button', 'ir-linea', archivo + ':' + x.linea);
        ir.type = 'button';
        ir.setAttribute('aria-label', 'Ir a la línea ' + x.linea + ' de ' + archivo);
        ir.addEventListener('click', function () { irALinea(archivo, x.linea); });
        li.appendChild(ir);
      }
      document.getElementById('mensajes').appendChild(li);
      if (x.error) abrirBandeja('consola');
    } else if (m.nexus === 'red' && red.length < 100) {
      red.push(m);
      var estado = Number(m.estado);
      var tr = nodo('tr');
      tr.appendChild(nodo('td', null, String(m.metodo).slice(0, 10)));
      tr.appendChild(nodo('td', 'ruta', String(m.ruta).slice(0, 200)));
      tr.appendChild(nodo('td', estado < 400 ? 'estado-ok' : 'estado-mal', String(estado)));
      tr.appendChild(nodo('td', null, typeof archivos['servidor.js'] === 'string' ? 'servidor.js' : 'API de ejemplo'));
      document.getElementById('red-filas').appendChild(tr);
      if (!pestanaElegida && !consola.length) abrirBandeja('red');
    } else return;
    contarBandeja();
  }

  // ---------- Vista previa ----------

  function fondoClaro() {
    return fondoElegido === null ? document.documentElement.getAttribute('data-theme') === 'claro' : fondoElegido;
  }

  // Se cambia sin volver a pintar la página: no se pierde lo que el alumno haya escrito en ella.
  function pintarFondo() {
    var claro = fondoClaro();
    document.getElementById('fondo-claro').setAttribute('aria-pressed', claro ? 'true' : 'false');
    document.getElementById('fondo-oscuro').setAttribute('aria-pressed', claro ? 'false' : 'true');
    previoCaja.setAttribute('data-fondo', claro ? 'claro' : 'oscuro');
    if (visorPrevio.contentWindow) visorPrevio.contentWindow.postMessage({ nexus: 'fondo', claro: claro }, '*');
  }
  document.getElementById('fondo-claro').addEventListener('click', function () { fondoElegido = true; pintarFondo(); });
  document.getElementById('fondo-oscuro').addEventListener('click', function () { fondoElegido = false; pintarFondo(); });

  // «Móvil» da a la página 390 px de verdad (sus @media lo notan); si el hueco es menor, se encoge entera.
  function ajustarAncho() {
    var movil = previoCaja.getAttribute('data-ancho') === 'movil';
    var escala = movil ? Math.min(1, (previoCaja.clientWidth - 16) / 390) : 1;
    visorPrevio.style.transform = escala < 1 ? 'scale(' + escala + ')' : '';
    visorPrevio.style.height = escala < 1 ? (previoCaja.clientHeight / escala) + 'px' : '';
    visorPrevio.style.left = movil ? Math.max(8, (previoCaja.clientWidth - 390 * escala) / 2) + 'px' : '';
  }
  ['escritorio', 'movil'].forEach(function (n, i, todos) {
    document.getElementById('ancho-' + n).addEventListener('click', function () {
      previoCaja.setAttribute('data-ancho', n);
      todos.forEach(function (o) { document.getElementById('ancho-' + o).setAttribute('aria-pressed', o === n ? 'true' : 'false'); });
      ajustarAncho();
    });
  });
  new ResizeObserver(ajustarAncho).observe(previoCaja);

  // No corre aquí: se copia como texto en la página del alumno, antes de su código.
  function ayudante(vuelta, claro) {
    var fuera = window.parent;
    var raiz = document.documentElement;
    var pintar = function (c) { raiz.setAttribute('data-fondo', c ? 'claro' : 'oscuro'); };
    pintar(claro);
    window.addEventListener('message', function (e) {
      if (e.source === fuera && e.data && e.data.nexus === 'fondo') pintar(e.data.claro);
    });
    var decir = function (tipo, d) { d.nexus = tipo; d.vuelta = vuelta; fuera.postMessage(d, '*'); };
    var texto = function (v) {
      if (typeof v === 'string') return v;
      if (v instanceof Error) return v.name + ': ' + v.message;
      try { var j = JSON.stringify(v); return j === undefined ? String(v) : j; } catch (e) { return String(v); }
    };
    ['log', 'info', 'warn', 'error'].forEach(function (n) {
      var original = console[n];
      console[n] = function () {
        decir('consola', { nivel: n, texto: Array.prototype.map.call(arguments, texto).join(' ').slice(0, 500) });
        original.apply(console, arguments);
      };
    });
    window.addEventListener('error', function (e) {
      if (!e.message) return;
      var s = Array.prototype.filter.call(document.scripts, function (x) { return x.dataset.archivo && x.src === e.filename; })[0];
      decir('consola', { nivel: 'error', texto: String(e.message).replace(/^Uncaught /, ''), archivo: s && s.dataset.archivo, linea: e.lineno });
    });
    window.addEventListener('unhandledrejection', function (e) { decir('consola', { nivel: 'error', texto: texto(e.reason) }); });
    window.__nexusRed = function (metodo, ruta, estado) { decir('red', { metodo: metodo, ruta: String(ruta), estado: estado }); };
  }

  function construirDocumentoPrevio(cssDataUrl, ayudasDataUrl, codigo) {
    // Una redirección de práctica (SEO-9) no se lleva la vista previa a otro sitio.
    var html = String(archivos[pagina] || '').replace(/http-equiv(\s*=\s*["']?\s*refresh)/gi, 'data-http-equiv$1');
    var csp = "default-src 'none'; script-src data:; style-src data:; img-src data:;";
    return [
      '<!DOCTYPE html>',
      '<html lang="es">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta http-equiv="Content-Security-Policy" content="' + csp + '">',
      cssDataUrl ? '<link rel="stylesheet" href="' + cssDataUrl + '">' : '',
      '<script src="' + ayudasDataUrl + '"></script>',
      '</head>',
      '<body>',
      html,
      codigo.map(function (c) { return '<script crossorigin data-archivo="' + c.archivo + '" src="' + c.url + '"></script>'; }).join('\n'),
      '</body>',
      '</html>'
    ].join('\n');
  }

  function actualizarVistaPrevia() {
    vuelta += 1;
    var cssBase = 'html{--nx-fondo:#090f1b;--nx-texto:#e6edf6;--nx-borde:#24324a;color-scheme:dark}' +
      'html[data-fondo="claro"]{--nx-fondo:#ffffff;--nx-texto:#0f1a2a;--nx-borde:#d5dde8;color-scheme:light}' +
      'body{background:var(--nx-fondo);}html,body{color:var(--nx-texto);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;}' +
      '.card{border-color:var(--nx-borde);}\n';
    var cssDataUrl = 'data:text/css;charset=utf-8,' + encodeURIComponent(cssBase + String(archivos['styles.css'] || ''));
    // Proyecto final (WEB-10): con servidor.js, la vista previa usa el servidor del alumno.
    var conServidor = typeof archivos['servidor.js'] === 'string';
    // Cada archivo va en su propio script y empieza en su línea 1: así el error dice la línea que ve el alumno.
    // «crossorigin» hace que Firefox cuente el error completo y no solo «Script error».
    // Entre llaves, para que dos archivos puedan usar el mismo nombre con const.
    var codigo = (conServidor ? ['servidor.js', 'app.js'] : ['app.js']).map(function (n) {
      return { archivo: n, url: 'data:text/javascript;charset=utf-8,' + encodeURIComponent('{' + root.WebBucles.proteger(String(archivos[n] || '')) + '\n}') };
    });
    var ayudas = [
      root.WebBucles.guardia,
      '(' + ayudante + ')(' + vuelta + ',' + fondoClaro() + ');',
    ].concat(conServidor ? [
      'window.fetch = function (url, op) {',
      '  op = op || {};',
      '  var cuerpo; if (op.body !== undefined) { try { cuerpo = JSON.parse(op.body); } catch (e) { cuerpo = op.body; } }',
      '  var r;',
      '  if (typeof responder !== "function") r = { estado: 500, cuerpo: { error: "servidor.js no tiene la función responder" } };',
      '  else { try { r = responder({ metodo: String(op.method || "GET").toUpperCase(), ruta: String(url), cuerpo: cuerpo }); }',
      '    catch (e) { r = { estado: 500, cuerpo: { error: "El servidor falló: " + (e && e.message) } }; } }',
      '  if (!r || typeof r !== "object") r = { estado: 500, cuerpo: { error: "El servidor no respondió" } };',
      '  var estado = Number(r.estado) || 500;',
      '  __nexusRed(String(op.method || "GET").toUpperCase(), url, estado);',
      '  var copia = JSON.parse(JSON.stringify(r.cuerpo === undefined ? null : r.cuerpo));',
      '  return Promise.resolve({ ok: estado >= 200 && estado < 300, status: estado, json: function () { return Promise.resolve(copia); } });',
      '};'
    ] : [
      'window.fetch = function (url, op) {',
      '  var crear = op && String(op.method).toUpperCase() === "POST";',
      '  __nexusRed(crear ? "POST" : String((op && op.method) || "GET").toUpperCase(), url, crear ? 201 : 200);',
      '  return Promise.resolve({ ok: true, status: crear ? 201 : 200, json: function () {',
      '    return Promise.resolve({ ok: true, data: crear ? { id: 4 } : [{ id: 1, nombre: "Teclado Mecánico", precio: 95 }] }); } });',
      '};'
    ]).join('\n');
    var ayudasDataUrl = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(ayudas);
    var doc = construirDocumentoPrevio(cssDataUrl, ayudasDataUrl, codigo);
    vaciarBandeja();
    visorPrevio.srcdoc = doc;
    root.SeoInspector.pintar();
  }

  function copiarArchivosPlano() {
    var copia = {};
    listaArchivos().forEach(function (n) { copia[n] = archivos[n]; });
    return copia;
  }

  function programarBorrador() {
    var gen = generacionActual;
    clearTimeout(esperaBorrador);
    esperaBorrador = setTimeout(function () {
      esperaBorrador = null;
      avisar('cambio', {
        codigo: JSON.stringify({ v: 2, files: copiarArchivosPlano() }),
        archivos: copiarArchivosPlano(),
        generacion: gen
      });
      root.SeoInspector.pintar(); // el inspector va al ritmo de lo que escribe
    }, 250);
  }

  editorEl.addEventListener('input', function () {
    if (!esClaveSegura(archivoActivo)) return;
    archivos[archivoActivo] = editorEl.value;
    previoEstado.textContent = 'Sin actualizar';
    previoEstado.setAttribute('data-nivel', 'espera');
    pintarNumeros();
    programarBorrador();
  });

  // En el teclado del teléfono, estos símbolos están a dos o tres toques.
  ['<', '>', '/', '{', '}', ';', '=', '"'].forEach(function (c) {
    var b = nodo('button', null, c);
    b.type = 'button';
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); // el teclado no se cierra
    b.addEventListener('click', function () {
      editorEl.focus();
      editorEl.setRangeText(c, editorEl.selectionStart, editorEl.selectionEnd, 'end');
      editorEl.dispatchEvent(new Event('input'));
    });
    document.getElementById('simbolos').appendChild(b);
  });

  function actualizar() {
    if (esClaveSegura(archivoActivo)) archivos[archivoActivo] = editorEl.value;
    actualizarVistaPrevia();
  }
  btnActualizar.addEventListener('click', actualizar);
  // En el teléfono la vista previa es otra pantalla: F5 lleva a ella, igual que «▶ Vista previa».
  function correrTecla() {
    if (matchMedia('(max-width: 720px)').matches) mostrarVistaMovil('vista'); else actualizar();
  }
  NexusTeclas.poner(editorEl, { abre: function () { return /[{([]\s*$/; }, correr: correrTecla, barra: document.getElementById('simbolos') });

  root.SeoInspector.preparar(copiarArchivosPlano, function () { return pagina; });

  function cargarReto(m) {
    clearTimeout(esperaBorrador);
    esperaBorrador = null;
    generacionActual = typeof (m && m.generacion) === 'number' ? m.generacion : 0;
    comprobacion = (m && m.comprobar) || null;
    archivos = Object.create(null);

    var iniciales = (m && m.archivos && typeof m.archivos === 'object') ? m.archivos : {};
    Object.keys(iniciales).forEach(function (k) {
      if (esClaveSegura(k) && typeof iniciales[k] === 'string') {
        archivos[k] = iniciales[k];
      }
    });

    if (m && typeof m.codigo === 'string' && m.codigo.trim()) {
      try {
        var borrador = JSON.parse(m.codigo);
        if (borrador && borrador.files && typeof borrador.files === 'object') {
          Object.keys(borrador.files).forEach(function (k) {
            if (esClaveSegura(k) && typeof borrador.files[k] === 'string') {
              archivos[k] = borrador.files[k];
            }
          });
        }
      } catch (e) { /* se ignoran borradores antiguos no válidos */ }
    }

    if (!Object.prototype.hasOwnProperty.call(archivos, 'index.html')) archivos['index.html'] = '';

    var valId = comprobacion && comprobacion.validador ? String(comprobacion.validador) : '';
    // Los retos de SEO enseñan solo sus archivos; los demás llevan siempre los tres de una página.
    if (!/^SEO-/.test(valId)) ['styles.css', 'app.js'].forEach(function (n) { if (!Object.prototype.hasOwnProperty.call(archivos, n)) archivos[n] = ''; });
    if (comprobacion && esClaveSegura(comprobacion.archivo) && Object.prototype.hasOwnProperty.call(archivos, comprobacion.archivo)) archivoActivo = comprobacion.archivo;
    else if (/^WEB-1\.(?:2|3|4)\./.test(valId)) archivoActivo = 'styles.css';
    else if (/^WEB-(?:2|3|9)\./.test(valId)) archivoActivo = 'app.js';
    else archivoActivo = 'index.html';

    pestanaElegida = false;
    abrirBandeja('consola');
    pagina = /\.html$/.test(archivoActivo) ? archivoActivo : 'index.html';
    root.SeoInspector.mostrar(/^SEO-/.test(valId), comprobacion && comprobacion.vista, comprobacion && comprobacion.rutas);
    pintarFondo();
    mostrarVistaMovil('codigo', false);
    actualizarVistaPrevia();
    avisar('listo', { capacidades: CAPACIDADES });
  }

  root.addEventListener('message', function (e) {
    if (e.source === visorPrevio.contentWindow) { if (e.data && e.data.nexus) recibirDePagina(e.data); return; }
    if (e.source !== parent) return;
    var m = e.data || {};
    var temaCambio = false;
    if (m.tema === 'claro' || m.tema === 'oscuro') {
      temaCambio = document.documentElement.getAttribute('data-theme') !== m.tema;
      document.documentElement.setAttribute('data-theme', m.tema);
    }
    if (temaCambio) pintarFondo();
    if (m.tipo === 'tema') return;
    switch (m.tipo) {
      case 'cargar':
        cargarReto(m);
        break;
      case 'ejecutar':
        if (esClaveSegura(archivoActivo)) archivos[archivoActivo] = editorEl.value;
        actualizarVistaPrevia();
        avisar('salida', { texto: 'Vista previa actualizada.' });
        break;
      case 'comprobar':
        if (esClaveSegura(archivoActivo)) archivos[archivoActivo] = editorEl.value;
        actualizarVistaPrevia();
        var id = comprobacion && comprobacion.validador;
        if (!id || !root.WebComprobar) {
          avisar('resultado', { aprobado: false, mensaje: 'La práctica todavía no está lista.', salida: [], linea: null, original: '' });
          break;
        }
        var genRevision = generacionActual;
        root.WebComprobar.validar(id, copiarArchivosPlano()).then(function (res) {
          if (genRevision !== generacionActual) return; // ya se abrió otro reto
          avisar('resultado', {
            aprobado: !!(res && res.ok),
            mensaje: (res && res.msg) || '',
            salida: [],
            linea: null,
            original: ''
          });
        });
        break;
      case 'accion':
        mostrarVistaMovil(taller.getAttribute('data-vista') === 'codigo' ? 'vista' : 'codigo', true);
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
