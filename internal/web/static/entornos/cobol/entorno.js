// Entorno de COBOL: editor y simulador en memoria. Corre dentro de un <iframe sandbox="allow-scripts">
// y solo habla con el aula por mensajes (docs/ENTORNOS.md). No usa red, eval ni trabajador: el
// simulador no tiene bucles, así que un programa siempre termina.
/* global NexusCobol, NexusComprobarCobol */
(function () {
  'use strict';

  var SANGRIA = '    ';
  var CAPACIDADES = { ejecutar: true, comprobar: true, consola: true };
  var texto = document.getElementById('codigo');
  var colores = document.getElementById('colores');
  var numeros = document.getElementById('numeros');
  var estado = document.getElementById('estado');
  var comprobacion = null;
  var generacion = null;
  var lineaError = null;
  var salirConTab = false;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    if (generacion !== null) m.generacion = generacion;
    // La caja aislada no tiene origen propio: solo se envía el código del propio alumno, nada secreto.
    parent.postMessage(m, '*');
  }

  // ---------- Colores del código ----------

  var REGLA = /(\*>.*)|("(?:[^"\n]|"")*"?|'(?:[^'\n]|'')*'?)|([\w-]+(?:\.\d+)?)/g;
  var CLAVES = {};
  ('IDENTIFICATION DIVISION PROGRAM-ID DATA WORKING-STORAGE SECTION PROCEDURE PIC PICTURE VALUE IS DISPLAY MOVE TO ADD ' +
    'SUBTRACT FROM MULTIPLY BY DIVIDE INTO GIVING COMPUTE ROUNDED IF THEN ELSE END-IF AND OR NOT EQUAL GREATER LESS THAN ON ' +
    'SIZE ERROR WITH NO ADVANCING ZERO ZEROS SPACE SPACES CONTINUE STOP RUN GOBACK END-ADD END-SUBTRACT END-MULTIPLY ' +
    'END-DIVIDE END-COMPUTE END-DISPLAY').split(' ').forEach(function (p) { CLAVES[p] = true; });

  function trozo(clase, contenido) {
    var n = document.createElement('span');
    if (clase) n.className = clase;
    n.textContent = contenido;
    return n;
  }

  // Una línea de código en trozos con su color. Nada cruza de línea: ni los textos ni las notas.
  function colorear(linea) {
    var trozos = [];
    var ultimo = 0;
    var m;
    REGLA.lastIndex = 0;
    while ((m = REGLA.exec(linea))) {
      var clase = m[1] ? 't-comentario' : m[2] ? 't-cadena' : /^\d+(\.\d+)?$/.test(m[0]) ? 't-numero'
        : CLAVES[m[0].toUpperCase()] === true ? 't-clave' : '';
      if (!clase) continue;
      if (m.index > ultimo) trozos.push(linea.slice(ultimo, m.index));
      trozos.push(trozo(clase, m[0]));
      ultimo = REGLA.lastIndex;
    }
    trozos.push(linea.slice(ultimo));
    return trozos;
  }

  function pintar() {
    var dibujo = document.createDocumentFragment();
    var cuenta = document.createDocumentFragment();
    texto.value.split('\n').forEach(function (linea, i) {
      var conError = i + 1 === lineaError;
      var caja = conError ? trozo('linea-error', '') : dibujo;
      caja.append.apply(caja, colorear(linea || (conError ? ' ' : '')));
      if (conError) dibujo.append(caja);
      dibujo.append('\n');
      cuenta.append(trozo(conError ? 'con-error' : '', String(i + 1)));
    });
    colores.replaceChildren(dibujo);
    numeros.replaceChildren(cuenta);
  }

  // ---------- Escritura ----------

  function insertar(trozo) {
    texto.focus();
    if (!document.execCommand || !document.execCommand('insertText', false, trozo)) {
      texto.setRangeText(trozo, texto.selectionStart, texto.selectionEnd, 'end');
      alCambiar();
    }
  }

  var esperaCambio = null;
  function alCambiar() {
    lineaError = null;
    pintar();
    clearTimeout(esperaCambio);
    esperaCambio = setTimeout(function () { avisar('cambio', { codigo: texto.value }); }, 300);
  }

  texto.addEventListener('input', alCambiar);
  texto.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { salirConTab = true; return; }
    var sola = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (e.key === 'Tab' && sola && !salirConTab) {
      e.preventDefault();
      insertar(SANGRIA);
      return;
    }
    salirConTab = false;
    if (e.key === 'Enter' && sola && !e.isComposing) {
      var antes = texto.value.slice(0, texto.selectionStart);
      e.preventDefault();
      insertar('\n' + antes.slice(antes.lastIndexOf('\n') + 1).match(/^[ \t]*/)[0]);
    }
  });
  document.addEventListener('selectionchange', function () {
    var antes = texto.value.slice(0, texto.selectionStart).split('\n');
    avisar('cursor', { linea: antes.length, columna: antes[antes.length - 1].length + 1 });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.simbolos button'), function (b) {
    // pointerdown evita que el botón le quite el foco al editor (y que se cierre el teclado del móvil).
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () { insertar(b.getAttribute('data-texto')); });
  });

  // ---------- Ejecutar y comprobar ----------

  function limpio(s) { return s.replace(/`/g, ''); }

  function guardarYa() {
    clearTimeout(esperaCambio);
    avisar('cambio', { codigo: texto.value });
  }

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';

  function ejecutar() {
    guardarYa();
    var r = NexusCobol.correr(texto.value);
    lineaError = r.error ? r.error.linea : null;
    pintar();
    avisar('salida', {
      texto: r.preparado ? r.salida.join('\n') : SIN_EMPEZAR,
      error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: '' } : null
    });
  }

  function comprobar() {
    if (!comprobacion) return;
    guardarYa();
    var r = NexusComprobarCobol.evaluar(comprobacion, texto.value, NexusCobol.correr);
    lineaError = r.aprobado ? null : r.linea;
    pintar();
    r.mensaje = limpio(r.mensaje);
    if (!r.preparado) r.salida = [SIN_EMPEZAR];
    avisar('resultado', r);
  }

  function probar(accion, que) {
    try { accion(); } catch (err) {
      avisar('error', { mensaje: 'No se pudo ' + que + ' tu código: ' + (err && err.message || err) });
    }
  }

  function enfocar(linea) {
    texto.focus();
    if (typeof linea !== 'number') return;
    var lineas = texto.value.split('\n');
    var desde = lineas.slice(0, linea - 1).join('\n').length + (linea > 1 ? 1 : 0);
    texto.setSelectionRange(desde, desde + (lineas[linea - 1] || '').length);
    document.getElementById('editor').scrollTop = Math.max(0, (linea - 3) * parseFloat(getComputedStyle(texto).lineHeight));
  }

  window.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data || {};
    if (m.tema === 'claro' || m.tema === 'oscuro') document.documentElement.setAttribute('data-theme', m.tema);
    switch (m.tipo) {
      case 'cargar':
        comprobacion = m.comprobar || null;
        generacion = typeof m.generacion === 'number' ? m.generacion : null;
        texto.placeholder = m.desdeCero === true ? 'Escribe aquí tu programa…' : '';
        texto.value = typeof m.codigo === 'string' ? m.codigo : '';
        texto.setAttribute('aria-label', 'Tu código en COBOL');
        texto.disabled = false;
        lineaError = null;
        estado.textContent = '';
        pintar();
        avisar('listo', { capacidades: CAPACIDADES });
        break;
      case 'ejecutar': probar(ejecutar, 'ejecutar'); break;
      case 'comprobar': probar(comprobar, 'comprobar'); break;
      case 'enfocar': enfocar(m.linea); break;
    }
  });

  pintar();
  avisar('listo', { capacidades: CAPACIDADES });
})();
