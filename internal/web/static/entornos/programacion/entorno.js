// Entorno de Programación: editor + ejecución en un trabajador. Corre dentro de un
// <iframe sandbox="allow-scripts"> y solo habla con el aula por mensajes (docs/ENTORNOS.md):
//   aula → entorno: cargar {reto, lenguaje, codigo, comprobar, desdeCero, tema}, ejecutar {pasos}, comprobar, tema {tema}, enfocar {linea}, ordenar
//   entorno → aula: listo, cambio {codigo}, cursor {linea, columna}, correr (F5), ordenado {cambios} o {linea}, salida {texto, error, pasos}, resultado {...}, error {mensaje}
(function () {
  'use strict';

  var NOMBRES = { py: 'Python', js: 'JavaScript' };
  var TIEMPO_MAXIMO = { js: 5000, py: 10000 };
  var SANGRIA = { py: '    ', js: '  ' };
  // Tras una línea que termina así, la siguiente lleva una sangría más.
  var ABRE = { py: /:\s*(#.*)?$/, js: /[{(\[]\s*$/ };
  // Una línea así vuelve a la altura de su bloque al escribir sus dos puntos.
  var CIERRA = { py: /^\s*(else|elif\b.*|except\b.*|finally)\s*:\s*$/ };
  // Después de una línea así, la siguiente va un nivel menos: el bloque ya terminó.
  var BAJA = { py: /^\s*(return|break|continue|pass|raise)\b/ };
  var BASE = new URL('.', location.href).href;

  var texto = document.getElementById('codigo');
  var colores = document.getElementById('colores');
  var numeros = document.getElementById('numeros');
  var estado = document.getElementById('estado');
  var simbolos = document.querySelectorAll('.simbolos button');

  var lenguaje = 'py';
  var comprobacion = null;
  var lineaError = null;
  var errorEn = '';       // el archivo de esa línea; '' es el principal
  // Los demás archivos del programa: { nombre: { codigo, fijo } }, o nada si es uno solo. El cuadro de texto tiene
  // siempre el archivo abierto; mientras no es el principal, el código del principal espera en «principal».
  var archivos = null;
  var abierto = '';
  var principal = '';
  var desdeCero = false; // el reto se escribe con el editor vacío: hay subrayado, paso a paso y revisión

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    // La caja aislada no tiene origen propio, así que no puede comprobar el del aula: solo se envía
    // el código del propio alumno, nada secreto.
    parent.postMessage(m, '*');
  }

  // ---------- Colores del código ----------

  var REGLAS = {
    py: /(#.*$)|([rbfRBF]{0,2}"(?:[^"\\\n]|\\.)*"?|[rbfRBF]{0,2}'(?:[^'\\\n]|\\.)*'?)|\b(\d+(?:\.\d+)?)\b|\b(if|elif|else|for|while|def|return|in|and|or|not|is|True|False|None|print|import|from|as|class|break|continue|pass|int|str|float|bool|len|range|input|type|list|dict|try|except|finally|raise|with|lambda)\b/gm,
    js: /(\/\/.*$)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\.)*`?)|\b(\d+(?:\.\d+)?)\b|\b(const|let|var|if|else|for|while|do|function|return|of|in|true|false|null|undefined|console|log|new|class|break|continue|typeof|Number|String|Boolean|Math|switch|case|default|try|catch|finally|throw)\b/gm
  };

  // Los demás lenguajes son submódulos (lenguajes/<nombre>/): cada uno trae aquí su nombre, sus colores y su
  // sangría, y al trabajador su motor. El editor solo pone la pantalla; si uno falla, los otros siguen igual.
  var SUBMODULOS = window.NexusLenguajes || {};
  Object.keys(SUBMODULOS).forEach(function (id) {
    var l = SUBMODULOS[id];
    NOMBRES[id] = l.nombre;
    TIEMPO_MAXIMO[id] = l.tiempoMaximo;
    SANGRIA[id] = l.sangria;
    ABRE[id] = l.abre || null;
    REGLAS[id] = l.colores;
  });

  // Columna de la derecha, solo en los lenguajes que tienen algo que enseñar junto a cada línea.
  var lateral = document.getElementById('lateral');
  var pedidoLateral = 0;
  function pintarLateral() {
    var l = SUBMODULOS[lenguaje];
    lateral.hidden = !(l && l.lateral);
    if (lateral.hidden) return;
    var pedido = ++pedidoLateral;
    pedir({ tipo: 'lateral', lang: lenguaje, carpeta: l.carpeta, codigo: texto.value }).then(function (lineas) {
      if (pedido === pedidoLateral) lateral.textContent = lineas.join('\n') + '\n';
    }, function () { lateral.textContent = ''; });
  }

  function escapar(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function colorear(codigo) {
    var re = REGLAS[lenguaje];
    re.lastIndex = 0;
    var html = '';
    var ultimo = 0;
    var m;
    while ((m = re.exec(codigo))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      html += escapar(codigo.slice(ultimo, m.index));
      var clase = m[1] ? 't-comentario' : m[2] ? 't-cadena' : m[3] ? 't-numero' : m[4] ? 't-clave' : ''; // sin grupo: una palabra corriente
      html += clase ? '<span class="' + clase + '">' + escapar(m[0]) + '</span>' : escapar(m[0]);
      ultimo = re.lastIndex;
    }
    html += escapar(codigo.slice(ultimo));
    return html;
  }

  function pintar() {
    var codigo = texto.value;
    var lineas = codigo.split('\n');
    var html = colorear(codigo).split('\n');
    var suya = errorEn === abierto ? lineaError : null;
    if (suya && html[lineaError - 1] !== undefined) {
      html[lineaError - 1] = '<span class="linea-error">' + (html[lineaError - 1] || ' ') + '<span class="marca-error">✕ Línea ' + lineaError + '</span></span>';
    }
    // El salto final extra mantiene la última línea vacía con altura, igual que en el textarea.
    colores.innerHTML = html.join('\n') + '\n';
    var n = '';
    for (var i = 1; i <= lineas.length; i++) {
      n += '<span' + (i === suya ? ' class="con-error"' : '') + '>' + i + '</span>';
    }
    numeros.innerHTML = n;
  }

  // ---------- Avisos mientras se escribe (Python en los retos desde cero, y los tipos de TypeScript) ----------

  var marcas = document.getElementById('marcas');
  var globo = document.getElementById('aviso-codigo');
  var avisoCodigo = null; // { linea, desde, hasta, mensaje } de la última revisión
  var version = 0;        // cambia con cada tecla: una respuesta de antes se descarta
  var esperaRevision = null;

  function quitarAviso() {
    avisoCodigo = null;
    version++;
    clearTimeout(esperaRevision);
    pintarAviso();
  }

  // Lo que el alumno está escribiendo ahora mismo no se corrige: se espera a que pase a otra cosa.
  function escribiendoAhi(a) {
    var antes = texto.value.slice(0, texto.selectionStart).split('\n');
    if (document.activeElement !== texto) return false;
    if (typeof a.desde !== 'number') {
      return antes.length === a.linea || !texto.value.split('\n')[antes.length - 1].trim() && antes.length === a.linea + 1;
    }
    var col = antes[antes.length - 1].length;
    return antes.length === a.linea && col >= a.desde && col <= a.hasta;
  }

  function pintarAviso() {
    var a = avisoCodigo;
    var ver = !!a && !escribiendoAhi(a);
    if (!ver) {
      marcas.textContent = '';
      globo.hidden = true;
      return;
    }
    if (!globo.hidden && globo.textContent.indexOf(a.mensaje) >= 0) return;
    var lineas = texto.value.split('\n');
    var linea = lineas[a.linea - 1] || '';
    var desde = typeof a.desde === 'number' ? a.desde : linea.length - linea.trimStart().length;
    var hasta = typeof a.hasta === 'number' ? a.hasta : linea.trimEnd().length;
    var marca = document.createElement('span');
    marca.textContent = linea.slice(desde, hasta) || ' ';
    marcas.replaceChildren(lineas.slice(0, a.linea - 1).map(function (l) { return l + '\n'; }).join('') + linea.slice(0, desde), marca);
    // El mensaje va debajo de la última línea escrita, para no tapar nunca el código.
    var ultima = Math.max(texto.value.trimEnd().split('\n').length, texto.value.slice(0, texto.selectionStart).split('\n').length);
    globo.textContent = (ultima > a.linea ? 'Línea ' + a.linea + ': ' : '') + a.mensaje;
    globo.hidden = false;
    var alto = marca.getBoundingClientRect().height;
    var filas = parseFloat(getComputedStyle(marcas).lineHeight) || alto;
    globo.style.top = (parseFloat(getComputedStyle(marcas).paddingTop) + ultima * filas + 6) + 'px';
    globo.style.left = Math.max(4, Math.min(ultima > a.linea ? 4 : marca.offsetLeft, marcas.clientWidth - globo.offsetWidth - 8)) + 'px';
  }
  document.addEventListener('selectionchange', function () {
    if (avisoCodigo) pintarAviso();
    var antes = texto.value.slice(0, texto.selectionStart).split('\n');
    avisar('cursor', { linea: antes.length, columna: antes[antes.length - 1].length + 1 });
  });
  // Al salir del editor el aula recibe ya lo último escrito: «Copiar código» no puede quedarse atrás.
  texto.addEventListener('blur', function () {
    if (avisoCodigo) pintarAviso();
    if (esperaCambio) avisarCambio();
  });

  function revisarPronto() {
    quitarAviso();
    var lang = lenguaje;
    var submodulo = SUBMODULOS[lang];
    var tipos = !!submodulo && submodulo.revisa === true; // TypeScript mira los tipos en todos sus retos
    if (abierto || !tipos && (!desdeCero || lang !== 'py') || !texto.value.trim()) return;
    var pedida = version;
    esperaRevision = setTimeout(function () {
      (tipos ? prepararSubmodulo(lang) : prepararPython()).then(function () {
        if (pedida !== version) return null;
        return pedir({ tipo: 'revisar', lang: lang, carpeta: tipos ? submodulo.carpeta : undefined, codigo: texto.value });
      }).then(function (a) {
        if (pedida !== version || !a || !a.linea) return;
        avisoCodigo = a;
        pintarAviso();
      }).catch(function () { /* el aviso es una ayuda: si falla, se sigue escribiendo igual */ });
    }, 700);
  }

  // ---------- Escritura ----------

  function insertar(trozo) {
    if (texto.readOnly) return;
    texto.focus();
    // execCommand conserva el «deshacer» del navegador; si no existe, se inserta a mano.
    if (!document.execCommand || !document.execCommand('insertText', false, trozo)) {
      texto.setRangeText(trozo, texto.selectionStart, texto.selectionEnd, 'end');
      alCambiar();
    }
  }

  var esperaCambio = null;
  function alCambiar() {
    if (lineaError) { lineaError = null; }
    pintar();
    pintarLateral();
    clearTimeout(esperaCambio);
    esperaCambio = setTimeout(avisarCambio, 300);
  }
  function avisarCambio() {
    clearTimeout(esperaCambio);
    esperaCambio = null;
    if (!texto.readOnly) avisar('cambio', { codigo: texto.value, archivo: abierto });
  }

  // Guarda lo que hay en el cuadro de texto en su archivo.
  function recoger() {
    if (abierto) archivos[abierto].codigo = texto.value; else principal = texto.value;
  }
  function abrir(nombre) {
    if (!archivos || nombre === abierto || (nombre && !Object.prototype.hasOwnProperty.call(archivos, nombre))) return;
    if (esperaCambio) avisarCambio();
    recoger();
    abierto = nombre;
    mostrarAbierto();
  }
  function mostrarAbierto() {
    texto.value = abierto ? archivos[abierto].codigo : principal;
    texto.readOnly = !!abierto && archivos[abierto].fijo;
    texto.setAttribute('aria-label', abierto ? 'Archivo ' + abierto + (texto.readOnly ? ', solo lectura' : '') : 'Tu código en ' + NOMBRES[lenguaje]);
    document.getElementById('solo-lectura').hidden = !texto.readOnly; // en el teléfono ocupa el sitio de los símbolos
    document.getElementById('simbolos').hidden = texto.readOnly;
    document.getElementById('editor').scrollTop = 0;
    texto.setSelectionRange(0, 0);
    quitarAviso();
    pintar();
  }

  // Deja el cursor en la misma línea, y Ctrl + Z lo deshace de una vez.
  function ordenar() {
    if (texto.readOnly) { avisar('ordenado', { cambios: 0 }); return; }
    var r = NexusOrdenar.ordenar(texto.value, lenguaje, SANGRIA[lenguaje]);
    if (r.linea) { enfocar(r.linea); avisar('ordenado', { linea: r.linea }); return; }
    if (r.cambios) {
      var linea = texto.value.slice(0, texto.selectionStart).split('\n').length;
      var caja = document.getElementById('editor');
      var alto = caja.scrollTop;
      texto.focus();
      texto.select();
      insertar(r.codigo);
      var antes = r.codigo.split('\n').slice(0, linea).join('\n').length;
      texto.setSelectionRange(antes, antes);
      caja.scrollTop = alto; // pegar el texto movía la vista
    }
    avisar('ordenado', { cambios: r.cambios });
  }

  texto.addEventListener('input', alCambiar);
  texto.addEventListener('input', revisarPronto);
  texto.addEventListener('input', function () {
    (lenguaje === 'py' ? prepararPython() : prepararSubmodulo(lenguaje)).catch(function () { /* se avisa en el estado */ });
  });
  NexusTeclas.poner(texto, {
    sangria: function () { return SANGRIA[lenguaje]; },
    abre: function () { return ABRE[lenguaje]; },
    cierra: function () { return CIERRA[lenguaje] || null; },
    baja: function () { return BAJA[lenguaje] || null; },
    correr: function () { avisar('correr'); }, // lo decide el aula: es lo mismo que pulsar «Ejecutar»
    barra: document.getElementById('simbolos')
  });

  Array.prototype.forEach.call(simbolos, function (b) {
    // pointerdown evita que el botón le quite el foco al editor (y que se cierre el teclado del móvil).
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      insertar(b.getAttribute('data-texto'));
    });
  });

  function mostrarSimbolos() {
    Array.prototype.forEach.call(simbolos, function (b) {
      var solo = b.getAttribute('data-lenguaje');
      b.hidden = !!solo && solo.split(' ').indexOf(lenguaje) < 0;
    });
  }

  // ---------- Trabajador ----------

  var trabajador = null;
  var pythonListo = null; // promesa: Python cargado en el trabajador actual
  var submoduloListo = {}; // lo mismo, para los submódulos que piden «preparar»
  var pendientes = {};
  var siguienteId = 1;
  var cargaVisible = false; // tras un bucle infinito, Python vuelve a cargar en silencio

  function crearTrabajador() {
    // El trabajador se crea desde un blob porque la caja aislada no tiene origen propio.
    var arranque = 'self.BASE = ' + JSON.stringify(BASE) + '; importScripts(self.BASE + "trabajador.js");';
    var url = URL.createObjectURL(new Blob([arranque], { type: 'text/javascript' }));
    trabajador = new Worker(url);
    URL.revokeObjectURL(url);
    pythonListo = null;
    submoduloListo = {};
    trabajador.onmessage = function (e) {
      var m = e.data || {};
      if (typeof m.progreso === 'number') {
        // Al 100 % ya bajó todo y falta arrancar: la barra queda sin número.
        if (cargaVisible) avisar('estado', { fase: 'cargando', avance: true, progreso: m.progreso < 100 ? m.progreso : undefined });
        return;
      }
      var p = pendientes[m.id];
      if (!p) return;
      if (m.parcial) { // ya falló un caso: los demás tienen un segundo para completar la tabla
        p.parcial = m.parcial;
        clearTimeout(p.reloj);
        p.reloj = setTimeout(p.parar, 1000);
        return;
      }
      delete pendientes[m.id];
      clearTimeout(p.reloj);
      if (m.fallo) p.mal(new Error(m.fallo)); else p.bien(m.resultado);
    };
    trabajador.onerror = function (e) {
      e.preventDefault();
      Object.keys(pendientes).forEach(function (id) {
        clearTimeout(pendientes[id].reloj);
        pendientes[id].mal(new Error(e.message || 'el trabajador falló'));
        delete pendientes[id];
      });
    };
  }

  function pedir(mensaje, tiempo) {
    var id = siguienteId++;
    mensaje.id = id;
    return new Promise(function (bien, mal) {
      var p = { bien: bien, mal: mal, reloj: null };
      if (tiempo) {
        p.parar = function () {
          // Bucle infinito o programa demasiado lento: se para el trabajador y se crea otro.
          delete pendientes[id];
          trabajador.terminate();
          crearTrabajador();
          if (mensaje.lang === 'py') recargarPython();
          bien(p.parcial || { tiempoAgotado: true });
        };
        p.reloj = setTimeout(p.parar, tiempo);
      }
      pendientes[id] = p;
      trabajador.postMessage(mensaje);
    });
  }

  var CAPACIDADES = { ejecutar: true, comprobar: true, consola: true };

  function prepararPython() {
    if (!pythonListo) {
      cargaVisible = true;
      avisar('estado', { fase: 'cargando', avance: true, progreso: 0, mensaje: 'Cargando Python…', detalle: 'Es Python 3.14 de verdad. Baja 6,3 MB una sola vez y después queda guardado. Puedes seguir escribiendo.' });
      pythonListo = pedir({ tipo: 'preparar' }).then(function () {
        estado.textContent = '';
        avisar('estado', { fase: 'listo', capacidades: CAPACIDADES });
      }, function (err) {
        pythonListo = null;
        estado.textContent = 'No se pudo preparar Python. Revisa tu conexión y vuelve a intentarlo.';
        avisar('estado', { fase: 'error', mensaje: 'No se pudo preparar Python. Revisa tu conexión y vuelve a intentarlo.' });
        throw err;
      });
    }
    return pythonListo;
  }

  // Tras cortar un bucle infinito, el trabajador nuevo empieza a cargar Python enseguida y sin avisos,
  // mientras el alumno lee el mensaje y corrige su código. En un teléfono lento eso ahorra varios segundos
  // al volver a pulsar «Ejecutar». Si falla, prepararPython lo intenta otra vez y avisa como siempre.
  function recargarPython() {
    cargaVisible = false;
    pythonListo = pedir({ tipo: 'preparar' }).then(function () { /* listo en silencio */ }, function (err) {
      pythonListo = null;
      throw err;
    });
    pythonListo.catch(function () { /* se reintenta en prepararPython */ });
  }

  // Un submódulo con «preparar» (TypeScript) descarga su motor antes de que empiece a contar el tiempo del programa.
  function prepararSubmodulo(lang) {
    var l = SUBMODULOS[lang];
    if (!l || !l.preparar) return Promise.resolve();
    if (!submoduloListo[lang]) {
      estado.textContent = 'Preparando ' + l.nombre + '… La primera vez tarda unos segundos; las siguientes es inmediato.';
      avisar('estado', { fase: 'cargando', mensaje: 'Cargando ' + l.nombre + ' en tu navegador…' });
      submoduloListo[lang] = pedir({ tipo: 'preparar', lang: lang, carpeta: l.carpeta }).then(function () {
        estado.textContent = '';
        avisar('estado', { fase: 'listo', capacidades: CAPACIDADES });
      }, function (err) {
        delete submoduloListo[lang];
        estado.textContent = 'No se pudo preparar ' + l.nombre + '. Revisa tu conexión y vuelve a intentarlo.';
        avisar('estado', { fase: 'error', mensaje: estado.textContent });
        throw err;
      });
    }
    return submoduloListo[lang];
  }

  function correr(tipo, conPasos) {
    var lang = lenguaje;
    // Antes de ejecutar se guarda lo último escrito, por si el alumno pasa enseguida al siguiente reto.
    avisarCambio();
    recoger();
    var otros;
    if (archivos) {
      otros = {};
      Object.keys(archivos).forEach(function (n) { otros[n] = archivos[n].codigo; });
    }
    var listo = lang === 'py' ? prepararPython() : prepararSubmodulo(lang);
    return listo.then(function () {
      return pedir({ tipo: tipo, lang: lang, codigo: principal, archivos: otros, comprobar: comprobacion, carpeta: (SUBMODULOS[lang] || {}).carpeta, desdeCero: desdeCero, pasos: conPasos === true }, TIEMPO_MAXIMO[lang]);
    }).then(function (r) {
      if (r && r.tiempoAgotado) {
        return { tiempoAgotado: true };
      }
      return r;
    });
  }

  function marcarLinea(n, archivo) {
    lineaError = n || null;
    errorEn = archivo || '';
    pintar();
  }

  var MENSAJE_TIEMPO = 'Tu programa tardó demasiado y se detuvo. Suele pasar con un bucle que nunca termina: revisa que su condición llegue a cumplirse.';

  function detenido() {
    return 'Detenido: tardó más de ' + (TIEMPO_MAXIMO[lenguaje] / 1000) + ' segundos.';
  }

  function ejecutar(conPasos) {
    correr('ejecutar', conPasos).then(function (r) {
      if (r.tiempoAgotado) {
        marcarLinea(null);
        avisar('salida', { texto: '', error: { mensaje: MENSAJE_TIEMPO, linea: null, original: detenido() } });
        return;
      }
      if (r.error) marcarLinea(r.error.linea, r.error.archivo); else marcarLinea(null);
      avisar('salida', { texto: r.salida.join('\n'), error: r.error, pasos: r.pasos, registros: r.registros });
    }, function (err) {
      avisar('error', { mensaje: 'No se pudo ejecutar tu código: ' + err.message });
    });
  }

  function comprobar() {
    if (!comprobacion) return;
    correr('comprobar').then(function (r) {
      if (r.tiempoAgotado) {
        marcarLinea(null);
        avisar('resultado', { aprobado: false, mensaje: MENSAJE_TIEMPO, linea: null, original: detenido(), detalle: [], salida: [] });
        return;
      }
      marcarLinea(r.aprobado ? null : r.linea, r.archivo);
      avisar('resultado', r);
    }, function (err) {
      avisar('error', { mensaje: 'No se pudo comprobar tu código: ' + err.message });
    });
  }

  function enfocar(linea) {
    texto.focus();
    if (typeof linea !== 'number') return;
    var lineas = texto.value.split('\n');
    var desde = lineas.slice(0, linea - 1).join('\n').length + (linea > 1 ? 1 : 0);
    texto.setSelectionRange(desde, desde + (lineas[linea - 1] || '').length);
    var alto = parseFloat(getComputedStyle(texto).lineHeight);
    document.getElementById('editor').scrollTop = Math.max(0, (linea - 3) * alto);
  }

  // ---------- Mensajes del aula ----------

  window.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data || {};
    if (m.tema === 'claro' || m.tema === 'oscuro') document.documentElement.setAttribute('data-theme', m.tema);
    switch (m.tipo) {
      case 'cargar':
        lenguaje = Object.prototype.hasOwnProperty.call(NOMBRES, m.lenguaje) ? m.lenguaje : 'py';
        comprobacion = m.comprobar || null;
        desdeCero = m.desdeCero === true;
        texto.placeholder = desdeCero ? 'Escribe aquí tu programa…' : '';
        clearTimeout(esperaCambio);
        esperaCambio = null;
        principal = typeof m.codigo === 'string' ? m.codigo : '';
        archivos = null;
        if (Array.isArray(m.archivos)) {
          archivos = {};
          m.archivos.forEach(function (a) { archivos[a.nombre] = { codigo: String(a.codigo), fijo: a.fijo === true }; });
        }
        abierto = archivos && typeof m.abierto === 'string' && archivos[m.abierto] ? m.abierto : '';
        texto.disabled = false;
        lineaError = null;
        errorEn = '';
        mostrarSimbolos();
        mostrarAbierto();
        pintarLateral();
        // Python (~6 MB la primera vez) no se descarga al abrir la página: empieza a prepararse cuando
        // el alumno escribe o pulsa Ejecutar/Comprobar. Así leer el reto no gasta datos del móvil.
        estado.textContent = '';
        avisar('listo', { lenguaje: lenguaje, capacidades: CAPACIDADES });
        break;
      case 'ejecutar': ejecutar(m.pasos); break;
      case 'comprobar': comprobar(); break;
      case 'abrir': abrir(String(m.archivo || '')); break;
      case 'enfocar': enfocar(m.linea); break;
      case 'ordenar': ordenar(); break;
      // Si el editor cargó antes que la página, su primer «listo» se perdió: aquí lo repite.
      case 'ping': avisar('listo', { lenguaje: lenguaje, capacidades: CAPACIDADES }); break;
    }
  });

  crearTrabajador();
  pintar();
  avisar('listo', { lenguaje: null, capacidades: CAPACIDADES });
})();
