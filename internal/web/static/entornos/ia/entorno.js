// Laboratorio de IA: archivos del reto, editor y lo que pasó al ejecutarlo. Corre dentro de un <iframe sandbox="allow-scripts"> y solo
// habla con el aula por mensajes (docs/ENTORNOS.md):
//   aula → entorno: cargar {codigo, archivos, escenario {principal, fijos, flujo}, comprobar, tema, generacion}, ejecutar, comprobar, enfocar, tema, ping
//   entorno → aula: listo, cambio {codigo, generacion}, barra, correr (F5), estado, salida, resultado {aprobado, mensaje}
/* global NexusTeclas, IaPaneles */
(function () {
  'use strict';

  var R = window.IaPaneles;
  var CAPACIDADES = { ejecutar: true, comprobar: true, consola: false };
  var TIEMPO_MAXIMO = 10000; // para cada vez que corre el programa: el trabajador avisa con un latido al empezar cada una
  var PESO = 6.3; // lo que se descarga de verdad, comprimido, en MB
  var BASE = new URL('.', location.href).href;
  var COLORES = /(#.*$)|([rbfRBF]{0,2}"(?:[^"\\\n]|\\.)*"?|[rbfRBF]{0,2}'(?:[^'\\\n]|\\.)*'?)|\b(\d+(?:\.\d+)?)\b|\b(if|elif|else|for|while|def|return|in|and|or|not|is|True|False|None|import|from|as|class|break|continue|pass|assert|with|try|except|finally|raise|lambda|yield)\b|[A-Za-z_]\w*/gm;
  var CLASES = [null, 't-comentario', 't-cadena', 't-numero', 't-clave'];

  function el(id) { return document.getElementById(id); }
  var taller = el('taller');
  var texto = el('codigo');
  var colores = el('colores');
  var numeros = el('numeros');
  var cuerpo = el('res-cuerpo');

  var archivos = Object.create(null);
  var orden = [];
  var fijos = [];
  var abierto = '';
  var reglas = {};
  var escenario = {};
  var flujo = '';
  var generacion = 0;
  var marcada = null; // {archivo, linea} del último fallo
  var esperaCambio = null;
  var ocupado = false;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    // La caja no tiene origen propio, así que no puede comprobar el del aula: solo se envía el código del alumno.
    parent.postMessage(m, '*');
  }

  // ---------- Editor ----------

  function esFijo(n) { return fijos.indexOf(n) >= 0; }

  // Cada línea como lista de trozos: texto suelto o <span> con su color. Lo que no es Python va sin colores.
  function colorear(nombre, codigo) {
    return codigo.split('\n').map(function (linea) {
      if (!/\.py$/.test(nombre)) return [linea];
      var trozos = [];
      var ultimo = 0;
      var m;
      COLORES.lastIndex = 0;
      while ((m = COLORES.exec(linea))) {
        var g = m[1] ? 1 : m[2] ? 2 : m[3] ? 3 : m[4] ? 4 : 0;
        if (!g) continue;
        if (m.index > ultimo) trozos.push(linea.slice(ultimo, m.index));
        trozos.push(R.nodo('span', CLASES[g], m[0]));
        ultimo = COLORES.lastIndex;
      }
      trozos.push(linea.slice(ultimo));
      return trozos;
    });
  }

  function pintar() {
    var suya = marcada && marcada.archivo === abierto ? marcada.linea : 0;
    var lineas = colorear(abierto, texto.value);
    var hojas = document.createDocumentFragment();
    var cuantos = document.createDocumentFragment();
    lineas.forEach(function (trozos, i) {
      if (i + 1 === suya) hojas.append(R.nodo('span', 'linea-error', trozos.concat(' ')), '\n');
      else { trozos.forEach(function (t) { hojas.append(t); }); hojas.append('\n'); }
      cuantos.append(R.nodo('span', i + 1 === suya ? 'con-error' : null, String(i + 1)));
    });
    colores.replaceChildren(hojas);
    numeros.replaceChildren(cuantos);
    avisar('barra', { texto: abierto + ' · ' + lineas.length + (lineas.length === 1 ? ' línea' : ' líneas') });
  }

  function pintarArchivos() {
    el('archivos').replaceChildren.apply(el('archivos'), orden.map(function (n, i) {
      var b = R.nodo('button', null, [R.nodo('span', null, n), R.nodo('span', 'modo' + (esFijo(n) ? '' : ' editable'), esFijo(n) ? 'Solo lectura' : 'Editable')]);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'editor');
      b.setAttribute('aria-selected', n === abierto ? 'true' : 'false');
      b.tabIndex = n === abierto ? 0 : -1;
      b.addEventListener('click', function () { abrir(n); });
      b.addEventListener('keydown', function (e) {
        var paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!paso) return;
        e.preventDefault();
        abrir(orden[(i + paso + orden.length) % orden.length]);
        el('archivos').querySelector('[aria-selected="true"]').focus();
      });
      return b;
    }));
  }

  function recoger() { if (abierto && !esFijo(abierto)) archivos[abierto] = texto.value; }

  function abrir(nombre) {
    recoger();
    if (nombre !== abierto) { texto.setSelectionRange(0, 0); el('editor').scrollTop = 0; el('editor').scrollLeft = 0; }
    abierto = nombre;
    texto.value = archivos[nombre];
    texto.readOnly = esFijo(nombre);
    texto.setAttribute('aria-label', nombre + (texto.readOnly ? ', solo lectura' : ', editable'));
    el('simbolos').hidden = texto.readOnly;
    pintarArchivos();
    pintar();
  }

  function irALinea(archivo, linea) {
    if (!Object.prototype.hasOwnProperty.call(archivos, archivo)) return;
    verVista('codigo');
    abrir(archivo);
    var lineas = texto.value.split('\n');
    var desde = lineas.slice(0, linea - 1).join('\n').length + (linea > 1 ? 1 : 0);
    texto.focus();
    texto.setSelectionRange(desde, desde + (lineas[linea - 1] || '').length);
    el('editor').scrollTop = Math.max(0, (linea - 3) * parseFloat(getComputedStyle(texto).lineHeight));
  }

  function guardar() {
    clearTimeout(esperaCambio);
    esperaCambio = null;
    recoger();
    var suyos = {};
    orden.forEach(function (n) { if (!esFijo(n)) suyos[n] = archivos[n]; });
    avisar('cambio', { codigo: JSON.stringify({ v: 2, files: suyos }), generacion: generacion });
  }

  texto.addEventListener('input', function () {
    if (marcada && marcada.archivo === abierto) marcada = null;
    pintar();
    clearTimeout(esperaCambio);
    esperaCambio = setTimeout(guardar, 300);
    preparar().catch(function () { /* se avisa en el panel */ });
  });
  texto.addEventListener('blur', function () { if (esperaCambio) guardar(); });

  // En el teclado del teléfono, estos símbolos están a dos o tres toques.
  ['(', ')', '"', ':', '=', '_', '[', ']', '<', '>', '#'].forEach(function (c) {
    var b = R.nodo('button', null, c);
    b.type = 'button';
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); // el teclado no se cierra
    b.addEventListener('click', function () {
      texto.focus();
      if (!document.execCommand || !document.execCommand('insertText', false, c)) {
        texto.setRangeText(c, texto.selectionStart, texto.selectionEnd, 'end');
        texto.dispatchEvent(new Event('input'));
      }
    });
    el('simbolos').append(b);
  });
  NexusTeclas.poner(texto, {
    sangria: function () { return '    '; },
    abre: function () { return /:\s*(#.*)?$/; },
    cierra: function () { return /^\s*(else|elif\b.*|except\b.*|finally)\s*:\s*$/; },
    baja: function () { return /^\s*(return|break|continue|pass|raise)\b/; },
    correr: function () { avisar('correr'); },
    barra: el('simbolos')
  });

  // ---------- Código y Resultado: dos pantallas en el teléfono, las dos a la vez en el computador ----------

  var vistas = ['codigo', 'resultado'];
  function verVista(nombre) {
    taller.setAttribute('data-vista', nombre);
    vistas.forEach(function (v) {
      el('vista-' + v).setAttribute('aria-selected', v === nombre ? 'true' : 'false');
      el('vista-' + v).tabIndex = v === nombre ? 0 : -1;
    });
  }
  vistas.forEach(function (v, i) {
    el('vista-' + v).addEventListener('click', function () { verVista(v); });
    el('vista-' + v).addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      verVista(vistas[1 - i]);
      el('vista-' + vistas[1 - i]).focus();
    });
  });
  el('tira-ver').addEventListener('click', function () { verVista('resultado'); el('vista-resultado').focus(); });

  function ponerTira(tipo, mensaje) {
    el('tira').hidden = !mensaje;
    el('tira').className = 'tira ' + tipo;
    el('tira-texto').textContent = mensaje || '';
  }

  // ---------- Resultado ----------

  // partes: [{nombre, hijos}]. Con una sola no hay pestañas.
  function mostrar(titulo, etiquetas, partes, elegida) {
    el('titulo-resultado').textContent = titulo;
    el('etiquetas').replaceChildren.apply(el('etiquetas'), etiquetas);
    var lista = el('res-pestanas');
    lista.hidden = partes.length < 2;
    function elegir(k, enfocar) {
      Array.prototype.forEach.call(lista.children, function (b, i) {
        b.setAttribute('aria-selected', i === k ? 'true' : 'false');
        b.tabIndex = i === k ? 0 : -1;
      });
      cuerpo.replaceChildren.apply(cuerpo, partes[k].hijos);
      cuerpo.scrollTop = 0;
      if (enfocar) lista.children[k].focus();
    }
    lista.replaceChildren.apply(lista, partes.length < 2 ? [] : partes.map(function (p, i) {
      var b = R.nodo('button', null, p.nombre);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'res-cuerpo');
      b.addEventListener('click', function () { elegir(i); });
      b.addEventListener('keydown', function (e) {
        var paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!paso) return;
        e.preventDefault();
        elegir((i + paso + partes.length) % partes.length, true);
      });
      return b;
    }));
    elegir(elegida || 0);
  }

  function decir(t) { el('aviso').textContent = t; }

  var VACIO = 'Pulsa «Ejecutar» para ver qué hace el programa, o «Comprobar» cuando creas que el reto está listo. Aquí no hay un modelo de lenguaje real: lo que contesta el «modelo» está escrito de antemano.';
  function mostrarInicio() {
    mostrar('Resultado', [R.etiqueta('aviso', 'Modelo simulado'), R.etiqueta('', 'Sin ejecutar')], [{ nombre: 'Salida', hijos: [R.vacio('Todavía no has ejecutado el programa', VACIO)] }]);
  }

  function pintarResultado(r, comprobado) {
    marcada = r.error && r.error.linea ? { archivo: r.error.archivo, linea: r.error.linea } : null;
    recoger();
    pintar();
    var partes = [];
    if (comprobado && !r.error) partes.push({ nombre: 'Comprobación', hijos: R.pasos(r) });
    partes.push({ nombre: 'Salida', hijos: R.salida(r, flujo, irALinea) });
    partes = partes.concat(R.paneles(r.traza || []));
    var estado = r.error ? R.etiqueta('mal', '✕ Se detuvo') : !comprobado ? R.etiqueta('bien', '✓ Terminó') : r.aprobado ? R.etiqueta('bien', '✓ Reto aprobado') : R.etiqueta('aviso', '⚠ Todavía no');
    mostrar(comprobado ? 'Comprobación del reto' : 'Resultado', [R.etiqueta('aviso', 'Modelo simulado'), estado], partes, 0);
    if (r.error) ponerTira('mal', '✕ ' + (r.error.archivo || 'El programa') + (r.error.linea ? ', línea ' + r.error.linea : ' se detuvo'));
    else if (!comprobado) ponerTira('bien', '✓ El programa terminó');
    else ponerTira(r.aprobado ? 'bien' : 'aviso', r.aprobado ? '✓ Reto aprobado' : '⚠ Falta: ' + r.pasos[r.pasos.length - 1].titulo);
  }

  // ---------- Trabajador ----------

  var trabajador = null;
  var motorListo = null; // promesa: Python preparado en el trabajador actual
  var pendientes = {};
  var siguiente = 1;
  var avance = 0;

  function soltar(p) { clearTimeout(p.reloj); delete pendientes[p.id]; }

  function crearTrabajador() {
    // Se crea desde un blob porque la caja aislada no tiene origen propio.
    var arranque = 'self.BASE = ' + JSON.stringify(BASE) + '; importScripts(self.BASE + "trabajador.js");';
    var url = URL.createObjectURL(new Blob([arranque], { type: 'text/javascript' }));
    trabajador = new Worker(url);
    URL.revokeObjectURL(url);
    motorListo = null;
    trabajador.onmessage = function (e) {
      var m = e.data || {};
      if (typeof m.progreso === 'number') {
        avance = m.progreso;
        if (ocupado) pintarCarga();
        return;
      }
      if (m.latido) {
        Object.keys(pendientes).forEach(function (id) { darCuerda(pendientes[id]); });
        return;
      }
      var p = pendientes[m.id];
      if (!p) return;
      soltar(p);
      if (m.fallo) p.mal(new Error(m.fallo)); else p.bien(m.resultado);
    };
    trabajador.onerror = function (e) {
      e.preventDefault();
      Object.keys(pendientes).forEach(function (id) {
        var p = pendientes[id];
        soltar(p);
        p.mal(new Error(e.message || 'el trabajador falló'));
      });
      trabajador.terminate();
      trabajador = null; // se crea otro al volver a pedir algo: sin conexión, hacerlo aquí no acabaría nunca
      motorListo = null;
    };
  }

  function darCuerda(p) {
    if (!p.parar) return;
    clearTimeout(p.reloj);
    p.reloj = setTimeout(p.parar, TIEMPO_MAXIMO);
  }

  function pedir(mensaje, conTiempo) {
    return new Promise(function (bien, mal) {
      var p = { id: siguiente++, bien: bien, mal: mal };
      if (conTiempo) {
        p.parar = function () { // un programa que no termina: se para el trabajador y se prepara otro en silencio
          soltar(p);
          trabajador.terminate();
          crearTrabajador();
          bien({ tiempoAgotado: true });
          preparar().catch(function () { /* se intenta otra vez al ejecutar */ });
        };
      }
      if (!trabajador) crearTrabajador();
      pendientes[p.id] = p;
      mensaje.id = p.id;
      trabajador.postMessage(mensaje);
      darCuerda(p);
    });
  }

  function preparar() {
    if (!motorListo) {
      avance = 0;
      motorListo = pedir({ tipo: 'preparar' });
      motorListo.catch(function () {
        // Una carga a medias de Python no se puede repetir en el mismo trabajador: el próximo intento empieza en otro.
        motorListo = null;
        if (trabajador) trabajador.terminate();
        trabajador = null;
      });
    }
    return motorListo;
  }

  var cargaPintada = false;
  function pintarCarga() {
    // Con lo ya guardado en el navegador el avance salta a 100 en un instante: es el mismo panel.
    if (!cargaPintada) {
      cargaPintada = true;
      decir('Preparando Python');
      ponerTira('', 'Preparando Python…');
    }
    mostrar('Preparando el laboratorio', [R.etiqueta('', 'Primera vez')], [{ nombre: 'Salida', hijos: [R.carga(avance, PESO)] }]);
  }

  function correr(tipo) {
    var comprobado = tipo === 'comprobar';
    var suya = generacion;
    guardar();
    ocupado = true;
    cargaPintada = false;
    verVista('resultado');
    var copia = {};
    orden.forEach(function (n) { copia[n] = archivos[n]; });
    var esperaCarga = setTimeout(pintarCarga, 150);
    preparar().then(function () {
      clearTimeout(esperaCarga);
      if (suya !== generacion) return null;
      ocupado = false; // el avance de la descarga ya no cambia
      mostrar(comprobado ? 'Comprobación del reto' : 'Resultado', [], [{ nombre: 'Salida', hijos: [R.vacio(comprobado ? 'Comprobando…' : 'Ejecutando…', comprobado ? 'También lo probamos con datos que no has visto.' : 'Un momento.')] }]);
      return pedir({ tipo: tipo, escenario: escenario, reglas: reglas, archivos: copia }, true);
    }).then(function (r) {
      if (!r || suya !== generacion) return; // ya se abrió otro reto
      if (r.tiempoAgotado) {
        var aviso = 'El programa tardó más de 10 segundos y se detuvo. Suele ser un bucle que nunca termina: revisa que su condición llegue a cumplirse.';
        mostrar('Resultado', [R.etiqueta('mal', 'Detenido')], [{ nombre: 'Salida', hijos: [R.tarjeta('mal', '✕ Se cortó a los 10 segundos', '', [R.nodo('p', null, aviso), R.nodo('p', null, 'No se borró nada de tu código. Corrígelo y vuelve a ejecutar.')])] }]);
        ponerTira('mal', '✕ Se cortó a los 10 segundos');
        decir(aviso);
        if (comprobado) avisar('resultado', { aprobado: false, mensaje: aviso });
        else avisar('salida', { texto: '', error: { mensaje: aviso, linea: null, original: '' } });
        return;
      }
      pintarResultado(r, comprobado);
      if (comprobado) {
        decir(r.aprobado ? 'Reto aprobado' : 'Todavía no');
        avisar('resultado', { aprobado: r.aprobado, mensaje: String(r.mensaje).replace(/\*\*|`/g, '') });
      } else {
        decir(r.error ? 'El programa se detuvo por un error' : 'El programa terminó');
        avisar('salida', { texto: '', error: r.error ? { mensaje: r.error.explicado.replace(/\*\*|`/g, ''), linea: null, original: '' } : undefined });
      }
    }).catch(function (err) {
      clearTimeout(esperaCarga);
      ocupado = false;
      if (suya !== generacion) return;
      var boton = R.nodo('button', 'reintentar', 'Reintentar');
      boton.type = 'button';
      boton.addEventListener('click', function () { if (comprobado) correr(tipo); else avisar('correr'); });
      mostrar('Resultado', [R.etiqueta('mal', 'Sin conexión')], [{ nombre: 'Salida', hijos: [R.tarjeta('mal', '✕ No se pudo preparar Python', '', [
        R.nodo('p', null, 'No terminó de bajar Python. Revisa tu conexión y pulsa «Reintentar». Tu código sigue igual.'),
        R.nodo('p', 'detalle-tecnico', String(err && err.message || err)), boton])] }]);
      ponerTira('mal', '✕ No se pudo preparar Python');
      decir('No se pudo preparar Python');
      avisar('estado', { fase: 'error', mensaje: 'No se pudo preparar Python. Revisa tu conexión y vuelve a intentarlo.' });
    });
  }

  // ---------- Mensajes del aula ----------

  // Primero lo que se escribe, después el programa que lo usa y al final lo demás.
  function peso(n) { return !esFijo(n) ? 0 : n === escenario.principal ? 1 : 2; }

  function cargar(m) {
    clearTimeout(esperaCambio);
    esperaCambio = null;
    ocupado = false;
    generacion = typeof m.generacion === 'number' ? m.generacion : 0;
    reglas = m.comprobar || {};
    escenario = m.escenario || {};
    flujo = escenario.flujo || '';
    fijos = Array.isArray(escenario.fijos) ? escenario.fijos : [];
    archivos = Object.create(null);
    var iniciales = m.archivos && typeof m.archivos === 'object' ? m.archivos : {};
    Object.keys(iniciales).forEach(function (n) { if (typeof iniciales[n] === 'string') archivos[n] = iniciales[n]; });
    // Del borrador solo se toman los archivos que el reto deja escribir.
    try {
      var borrador = JSON.parse(m.codigo || 'null');
      var suyos = borrador && borrador.files || {};
      Object.keys(suyos).forEach(function (n) { if (n in archivos && !esFijo(n) && typeof suyos[n] === 'string') archivos[n] = suyos[n]; });
    } catch (e) { /* un borrador que no se entiende no cuenta */ }
    orden = Object.keys(archivos).sort(function (a, b) { return peso(a) - peso(b) || (a < b ? -1 : 1); });
    marcada = null;
    abierto = '';
    texto.disabled = false;
    abrir(orden[0]);
    verVista('codigo');
    ponerTira('', '');
    decir('');
    mostrarInicio();
    avisar('listo', { capacidades: CAPACIDADES });
  }

  window.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var m = e.data || {};
    if (m.tema === 'claro' || m.tema === 'oscuro') document.documentElement.setAttribute('data-theme', m.tema);
    switch (m.tipo) {
      case 'cargar': cargar(m); break;
      case 'ejecutar': correr('ejecutar'); break;
      case 'comprobar': correr('comprobar'); break;
      case 'enfocar': verVista('codigo'); texto.focus(); break;
      case 'ping': avisar('listo', { capacidades: CAPACIDADES }); break;
    }
  });

  mostrarInicio();
  avisar('listo', { capacidades: CAPACIDADES });
})();
