(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };
  var ORDEN_ARCHIVOS = ['index.html', 'styles.css', 'app.js'];

  var taller = document.getElementById('taller');
  var tabCodigo = document.getElementById('tab-codigo');
  var tabVista = document.getElementById('tab-vista');
  var btnActualizar = document.getElementById('btn-actualizar');
  var pestanasEl = document.getElementById('pestanas-archivos');
  var editorEl = document.getElementById('editor-codigo');
  var visorPrevio = document.getElementById('visor-previo');
  var previoEstado = document.getElementById('previo-estado');

  var archivos = Object.create(null);
  var archivoActivo = 'index.html';
  var comprobacion = null;
  var generacionActual = 0;
  var esperaBorrador = null;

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
    tabCodigo.setAttribute('aria-selected', enCodigo ? 'true' : 'false');
    tabCodigo.tabIndex = enCodigo ? 0 : -1;
    tabVista.setAttribute('aria-selected', enCodigo ? 'false' : 'true');
    tabVista.tabIndex = enCodigo ? -1 : 0;
    if (enfocar && enCodigo) editorEl.focus();
  }

  tabCodigo.addEventListener('click', function () { mostrarVistaMovil('codigo', true); });
  tabVista.addEventListener('click', function () { mostrarVistaMovil('vista', false); actualizarVistaPrevia(); });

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
    nombres.forEach(function (nombre) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pestana';
      b.textContent = nombre;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', nombre === archivoActivo ? 'true' : 'false');
      b.addEventListener('click', function () {
        archivoActivo = nombre;
        renderPestanas();
        editorEl.focus();
      });
      pestanasEl.appendChild(b);
    });
    editorEl.value = Object.prototype.hasOwnProperty.call(archivos, archivoActivo) ? archivos[archivoActivo] : '';
    avisar('barra', { texto: archivoActivo });
  }

  function construirDocumentoPrevio(cssDataUrl, ayudasDataUrl, jsDataUrl) {
    var html = String(archivos['index.html'] || '');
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
      jsDataUrl ? '<script src="' + jsDataUrl + '"></script>' : '',
      '</body>',
      '</html>'
    ].join('\n');
  }

  function actualizarVistaPrevia() {
    var claro = document.documentElement.getAttribute('data-theme') === 'claro';
    var fondo = claro ? '#ffffff' : '#090f1b';
    var texto = claro ? '#0f1a2a' : '#e6edf6';
    var borde = claro ? '#d5dde8' : '#24324a';
    var errColor = claro ? '#991b1b' : '#fca5a5';
    var cssBase = 'html,body{background:' + fondo + ';color:' + texto + ';font-family:system-ui,-apple-system,"Segoe UI",sans-serif;}' +
      '.card{border-color:' + borde + ';}' +
      '.nexus-preview-error{color:' + errColor + ';font-family:monospace;font-size:12px;margin-top:12px;}\n';
    var cssDataUrl = 'data:text/css;charset=utf-8,' + encodeURIComponent(cssBase + String(archivos['styles.css'] || ''));
    var jsCodigo = [
      'try {',
      String(archivos['app.js'] || ''),
      '} catch (err) {',
      '  var p = document.createElement("pre");',
      '  p.className = "nexus-preview-error";',
      '  p.textContent = "Error JS: " + (err && err.message ? err.message : String(err));',
      '  document.body.appendChild(p);',
      '}'
    ].join('\n');
    // Sin esto, una llave sin cerrar dejaba la vista previa en blanco y sin ninguna explicación.
    var ayudas = [
      'addEventListener("error", function (e) {',
      '  if (!document.body) return;',
      '  var p = document.createElement("pre");',
      '  p.className = "nexus-preview-error";',
      '  p.textContent = "Error JS: " + String(e.message || "revisa app.js").replace(/^Uncaught /, "");',
      '  document.body.appendChild(p);',
      '});',
      'window.fetch = function (url, op) {',
      '  var crear = op && String(op.method).toUpperCase() === "POST";',
      '  return Promise.resolve({ ok: true, status: crear ? 201 : 200, json: function () {',
      '    return Promise.resolve({ ok: true, data: crear ? { id: 4 } : [{ id: 1, nombre: "Teclado Mecánico", precio: 95 }] }); } });',
      '};'
    ].join('\n');
    var ayudasDataUrl = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(ayudas);
    var jsDataUrl = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(jsCodigo);
    var doc = construirDocumentoPrevio(cssDataUrl, ayudasDataUrl, jsDataUrl);
    visorPrevio.srcdoc = doc;
    previoEstado.textContent = 'Actualizada';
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
    }, 250);
  }

  editorEl.addEventListener('input', function () {
    if (!esClaveSegura(archivoActivo)) return;
    archivos[archivoActivo] = editorEl.value;
    previoEstado.textContent = 'Sin actualizar';
    programarBorrador();
  });

  btnActualizar.addEventListener('click', function () {
    if (esClaveSegura(archivoActivo)) archivos[archivoActivo] = editorEl.value;
    actualizarVistaPrevia();
  });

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
    if (!Object.prototype.hasOwnProperty.call(archivos, 'styles.css')) archivos['styles.css'] = '';
    if (!Object.prototype.hasOwnProperty.call(archivos, 'app.js')) archivos['app.js'] = '';

    var valId = comprobacion && comprobacion.validador ? String(comprobacion.validador) : '';
    if (/^WEB-1\.(?:2|3|4)\./.test(valId)) archivoActivo = 'styles.css';
    else if (/^WEB-(?:2|3)\./.test(valId)) archivoActivo = 'app.js';
    else archivoActivo = 'index.html';

    renderPestanas();
    // Un borrador guardado con un bucle sin fin bloquearía la página cada vez que se abre: espera al botón.
    if (/\b(while|for|do)\b/.test(archivos['app.js']) && archivos['app.js'] !== iniciales['app.js']) {
      previoEstado.textContent = 'Pulsa Actualizar';
    } else {
      actualizarVistaPrevia();
    }
    mostrarVistaMovil('codigo', false);
    avisar('listo', { capacidades: CAPACIDADES });
  }

  root.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data || {};
    var temaCambio = false;
    if (m.tema === 'claro' || m.tema === 'oscuro') {
      temaCambio = document.documentElement.getAttribute('data-theme') !== m.tema;
      document.documentElement.setAttribute('data-theme', m.tema);
    }
    if (m.tipo === 'tema' && temaCambio) {
      actualizarVistaPrevia();
      return;
    }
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
