// Aula: une la lección con el entorno aislado (iframe). No sabe cómo se ejecuta el código:
// solo envía y recibe los mensajes del contrato postMessage v2 (docs/ENTORNOS.md).
(function () {
  'use strict';

  var aula = document.getElementById('aula');
  if (!aula) return;

  var reto = aula.getAttribute('data-reto');
  var curso = aula.getAttribute('data-curso');
  var base = '/aula/' + curso + '/' + reto;
  var marco = document.getElementById('entorno');
  var consola = document.getElementById('consola');
  // «Ejecutar» solo muestra la salida; este aviso recuerda que los XP se ganan con «Comprobar».
  var avisoComprobar = document.getElementById('aviso-comprobar');
  var resultado = document.getElementById('resultado');
  var estadoEntorno = document.getElementById('estado-entorno');
  var errorMotor = document.getElementById('error-motor'); // solo en los entornos con el programa de verdad
  var estadoEntornoTitulo = document.getElementById('estado-entorno-titulo');
  var estadoEntornoNota = document.getElementById('estado-entorno-nota');
  var estadoEntornoDesc = document.getElementById('estado-entorno-desc');
  var avisoVacio = document.getElementById('aviso-vacio');
  var avisoGuardado = document.getElementById('aviso-guardado');
  var avisoGuardadoTexto = document.getElementById('aviso-guardado-texto');
  var botonReintentar = document.getElementById('reintentar-accion');
  var estadoGuardado = document.getElementById('estado-guardado');
  var botonEjecutar = document.getElementById('ejecutar');
  var botonComprobar = document.getElementById('comprobar');
  // En el teléfono, el botón principal del entorno («Enviar», «Vista previa») baja a la barra del aula.
  var botonPropio = document.getElementById('accion-propia');
  var botonSiguiente = document.getElementById('siguiente');
  var pestanas = { reto: document.getElementById('pestana-reto'), codigo: document.getElementById('pestana-codigo') };
  var raiz = document.documentElement;

  var datos = null;        // código inicial, escenario y comprobación, de /datos
  var entornoListo = false;
  var generacionCarga = 0;
  var accionPendiente = null;
  var capacidadComprobar = true;
  var langAttr = aula.getAttribute('data-lenguaje-activo') || '';
  var entornoAttr = aula.getAttribute('data-entorno') || 'programacion';
  var lenguaje = langAttr || (entornoAttr === 'programacion' ? 'py' : '');

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) {
    try { localStorage.setItem(k, v); return true; }
    catch (e) { return false; }
  }
  function claveCodigo(lang) {
    var sufijo = lang || (datos && datos.entorno) || entornoAttr || 'unico';
    return 'nexus-codigo:' + reto + ':' + sufijo;
  }

  function codigoInicial() {
    if (!datos || datos.inicial == null) return '';
    if (typeof datos.inicial === 'string') return datos.inicial;
    if (lenguaje && typeof datos.inicial[lenguaje] === 'string') return datos.inicial[lenguaje];
    if (typeof datos.inicial[''] === 'string') return datos.inicial[''];
    if (typeof datos.inicial.codigo === 'string') return datos.inicial.codigo;
    return '';
  }

  // ---------- Marco del aula: panel lateral, paneles de abajo, guía y ancho ----------

  // Los entornos con panel propio traen su explorador y su salida: aquí no llevan ni lateral ni paneles.
  var panelPropio = aula.getAttribute('data-panel-propio') === 'si';
  var ejecutarLateral = document.getElementById('ejecutar-lateral');
  var cursor = document.getElementById('cursor');
  var barraEntorno = document.getElementById('barra-entorno');
  var codigoActual = '';   // el del archivo abierto

  // ---------- Retos de varios archivos ----------

  var abierto = '';        // '' es el principal
  var codigos = {};        // lo último de cada archivo, por nombre
  function otrosArchivos() { return (datos && datos.archivos && datos.archivos[lenguaje]) || null; }
  function claveArchivo(nombre) { return claveCodigo(lenguaje) + (nombre ? ':' + nombre : ''); }

  function marcarAbierto() {
    Array.prototype.forEach.call(aula.querySelectorAll('[data-archivo]'), function (b) {
      var es = b.getAttribute('data-archivo') === abierto;
      b.setAttribute('aria-pressed', es ? 'true' : 'false');
      if (!b.classList.contains('ide-pestana')) { b.classList.toggle('archivo-actual', es); return; }
      if (!es) return;
      var fijo = b.hasAttribute('data-fijo');
      document.getElementById('ruta-archivo').textContent = b.textContent;
      document.getElementById('archivo-fijo').textContent = fijo ? 'Solo lectura' : '';
      document.getElementById('buscar-codigo').placeholder = 'Buscar en ' + b.textContent;
      document.querySelector('label[for="buscar-codigo"]').textContent = 'Buscar en ' + b.textContent;
      if (botonOrdenar) botonOrdenar.hidden = fijo;
      // Solo se mueve la fila de pestañas: scrollIntoView movería también la página.
      var fila = b.parentNode;
      fila.scrollLeft = Math.min(b.offsetLeft - fila.offsetLeft, Math.max(fila.scrollLeft, b.offsetLeft - fila.offsetLeft + b.offsetWidth - fila.clientWidth));
    });
  }
  function abrirArchivo(nombre) {
    if (!otrosArchivos() || !entornoListo || nombre === abierto) return;
    abierto = nombre;
    codigoActual = codigos[nombre] || '';
    marcarAbierto();
    enviar('abrir', { archivo: nombre });
    buscarEnCodigo();
  }
  Array.prototype.forEach.call(aula.querySelectorAll('[data-archivo]'), function (b) {
    b.addEventListener('click', function () { abrirArchivo(b.getAttribute('data-archivo')); });
  });

  function ponerPanel(nombre) {
    if (panelPropio) return;
    var salida = aula.querySelector('.ide-salida');
    if (salida && aula.getAttribute('data-panel') !== nombre) salida.scrollTop = 0;
    aula.setAttribute('data-panel', nombre);
    Array.prototype.forEach.call(aula.querySelectorAll('.salida-pestanas button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-panel') === nombre ? 'true' : 'false');
    });
  }

  // nombre: 'explorador', 'buscar' o '' (plegado)
  function ponerLateral(nombre) {
    document.getElementById('ide-lateral').hidden = !nombre;
    Array.prototype.forEach.call(aula.querySelectorAll('[data-lateral]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lateral') === nombre ? 'true' : 'false');
    });
    if (!nombre) return;
    document.getElementById('lateral-titulo').textContent = nombre === 'buscar' ? 'Buscar' : 'Explorador';
    document.getElementById('lateral-explorador').hidden = nombre !== 'explorador';
    document.getElementById('lateral-buscar').hidden = nombre !== 'buscar';
    if (nombre === 'buscar') {
      buscarEnCodigo();
      document.getElementById('buscar-codigo').focus();
    }
  }

  function buscarEnCodigo() {
    var campo = document.getElementById('buscar-codigo');
    if (!campo) return;
    var buscado = campo.value.trim().toLowerCase();
    var lista = document.getElementById('buscar-lista');
    var hallados = 0;
    lista.replaceChildren();
    if (buscado) {
      codigoActual.split('\n').forEach(function (linea, i) {
        if (linea.toLowerCase().indexOf(buscado) < 0) return;
        hallados += 1;
        var b = nodo('button', null, (i + 1) + ': ' + linea.trim());
        b.type = 'button';
        b.addEventListener('click', function () {
          marco.focus();
          enviar('enfocar', { linea: i + 1 });
        });
        var li = nodo('li');
        li.appendChild(b);
        lista.appendChild(li);
      });
    }
    document.getElementById('buscar-estado').textContent = !buscado ? '' :
      hallados === 0 ? 'No está en tu código.' : hallados === 1 ? '1 línea' : hallados + ' líneas';
  }

  function prepararEditor() {
    ponerPanel('terminal');
    Array.prototype.forEach.call(aula.querySelectorAll('.salida-pestanas button'), function (b) {
      b.addEventListener('click', function () { ponerPanel(b.getAttribute('data-panel')); });
    });
    Array.prototype.forEach.call(aula.querySelectorAll('[data-lateral]'), function (b) {
      b.addEventListener('click', function () {
        ponerLateral(b.getAttribute('aria-pressed') === 'true' ? '' : b.getAttribute('data-lateral'));
      });
    });
    document.getElementById('plegar-lateral').addEventListener('click', function () {
      var abierto = aula.querySelector('[data-lateral][aria-pressed="true"]');
      ponerLateral('');
      if (abierto) abierto.focus();
    });
    if (window.innerWidth < 1280) ponerLateral(''); // en pantallas justas, primero el código
    document.getElementById('buscar-codigo').addEventListener('input', buscarEnCodigo);
    ejecutarLateral.addEventListener('click', function () { botonEjecutar.click(); });
  }

  function prepararMarco() {
    var guia = document.getElementById('guia-rapida');
    if (guia.showModal) {
      Array.prototype.forEach.call(aula.querySelectorAll('#abrir-guia, [data-guia]'), function (b) {
        b.hidden = false;
        b.addEventListener('click', function () { guia.showModal(); });
      });
    }

    var divisor = document.getElementById('divisor');
    function ponerAncho(px) {
      var ancho = Math.round(Math.max(280, Math.min(560, px)));
      aula.style.setProperty('--ancho-explicacion', ancho + 'px');
      divisor.setAttribute('aria-valuenow', ancho);
      guardar('nexus-ancho-explicacion', String(ancho));
    }
    function anchoActual() { return Number(divisor.getAttribute('aria-valuenow')); }
    ponerAncho(Number(leer('nexus-ancho-explicacion')) || 340);
    divisor.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      ponerAncho(anchoActual() + (e.key === 'ArrowRight' ? 20 : -20));
    });
    divisor.addEventListener('pointerdown', function (e) {
      var x = e.clientX;
      var inicio = anchoActual();
      // La captura mantiene el arrastre aunque el ratón pase por encima del editor (otra página).
      divisor.setPointerCapture(e.pointerId);
      function mover(ev) { ponerAncho(inicio + ev.clientX - x); }
      function soltar() {
        divisor.removeEventListener('pointermove', mover);
        divisor.removeEventListener('lostpointercapture', soltar);
      }
      divisor.addEventListener('pointermove', mover);
      divisor.addEventListener('lostpointercapture', soltar);
    });
  }

  // ---------- Retos que se escriben desde cero (editor vacío) ----------

  var desdeCero = aula.getAttribute('data-editor-vacio') === 'si';
  var ejemplo = document.getElementById('ejemplo');
  var memoria = document.getElementById('ejemplo-memoria');
  var botonEjemplo = document.getElementById('ver-ejemplo');
  var eligioEjemplo = false; // si el alumno pulsó el botón, manda lo que eligió

  function ponerEjemplo(visible) {
    if (!memoria || !ejemplo) return;
    memoria.hidden = false;
    ejemplo.classList.toggle('ejemplo-tapado', !visible);
    botonEjemplo.setAttribute('aria-expanded', visible ? 'true' : 'false');
    document.getElementById('ejemplo-memoria-texto').textContent = visible
      ? 'Ocúltalo para escribirlo de memoria.' : 'Ahora escríbelo tú, de memoria.';
    botonEjemplo.textContent = visible ? 'Ocultar el ejemplo' : 'Ver el ejemplo';
  }
  // Al empezar a escribir, el ejemplo se tapa para recordarlo en vez de copiarlo.
  function taparEjemplo(codigo) {
    if (!memoria || eligioEjemplo || !codigo || !codigo.trim()) return;
    if (aula.getAttribute('data-completado') !== 'si') ponerEjemplo(false);
  }
  if (botonEjemplo) {
    botonEjemplo.addEventListener('click', function () {
      eligioEjemplo = true;
      ponerEjemplo(ejemplo.classList.contains('ejemplo-tapado'));
    });
  }

  var vaciado = document.getElementById('aviso-vaciado');
  var codigoVaciado = '';
  function ocultarVaciado() { if (vaciado) vaciado.hidden = true; }
  if (vaciado) {
    document.getElementById('recuperar-codigo').addEventListener('click', function () {
      guardar(claveCodigo(lenguaje), codigoVaciado);
      ocultarVaciado();
      cargarEntorno(codigoVaciado);
      enviar('enfocar');
    });
  }

  var trasAprobar = document.getElementById('tras-aprobar');
  var pasos = [];
  var pasoActual = 0;

  function marcarPaso(n) {
    pasoActual = Math.max(0, Math.min(pasos.length - 1, n));
    Array.prototype.forEach.call(document.querySelectorAll('#pasos-tabla tbody tr'), function (tr, i) {
      tr.classList.toggle('paso-actual', i === pasoActual);
      if (i !== pasoActual) { tr.removeAttribute('aria-current'); return; }
      tr.setAttribute('aria-current', 'step');
      var tabla = document.getElementById('pasos-tabla');
      tabla.scrollTop = tr.offsetTop - tabla.clientHeight / 2;
    });
    document.getElementById('paso-posicion').textContent = 'Paso ' + (pasoActual + 1) + ' de ' + pasos.length;
    document.getElementById('paso-anterior').disabled = pasoActual === 0;
    document.getElementById('paso-siguiente').disabled = pasoActual === pasos.length - 1;
  }

  function pintarPasos(lista) {
    pasos = Array.isArray(lista) ? lista : [];
    var nombres = [];
    pasos.forEach(function (p) {
      Object.keys(p.vars).forEach(function (n) { if (nombres.indexOf(n) < 0) nombres.push(n); });
    });
    var seccion = document.getElementById('paso-a-paso');
    seccion.hidden = !nombres.length; // sin variables no hay nada que seguir
    if (seccion.hidden) return;
    var tabla = nodo('table');
    var cabeza = tabla.createTHead().insertRow();
    ['Línea'].concat(nombres).forEach(function (n) {
      var th = nodo('th', null, n);
      th.scope = 'col';
      cabeza.appendChild(th);
    });
    var cuerpo = tabla.createTBody();
    pasos.forEach(function (p) {
      var tr = cuerpo.insertRow();
      tr.appendChild(nodo('td', null, String(p.linea)));
      nombres.forEach(function (n) {
        tr.appendChild(nodo('td', null, Object.prototype.hasOwnProperty.call(p.vars, n) ? p.vars[n] : '–'));
      });
    });
    document.getElementById('pasos-tabla').replaceChildren(tabla);
    marcarPaso(0);
  }

  function pintarRevision(lista) {
    var ul = document.getElementById('revision-lista');
    ul.replaceChildren();
    (Array.isArray(lista) ? lista : []).forEach(function (r) {
      var li = nodo('li', r.bien ? 'revision-bien' : 'revision-idea');
      li.appendChild(nodo('strong', null, r.titulo));
      li.appendChild(nodo('span', null, r.texto));
      ul.appendChild(li);
    });
    document.getElementById('revision').hidden = !ul.children.length;
  }

  if (trasAprobar) {
    document.getElementById('paso-anterior').addEventListener('click', function () { marcarPaso(pasoActual - 1); });
    document.getElementById('paso-siguiente').addEventListener('click', function () { marcarPaso(pasoActual + 1); });
  }

  function enviar(tipo, extra) {
    if (!marco || !marco.contentWindow) return;
    var m = extra || {};
    m.tipo = tipo;
    // El iframe no tiene origen propio (sandbox sin allow-same-origin): por eso '*'.
    marco.contentWindow.postMessage(m, '*');
  }

  // ---------- 4 Estados obligatorios (cargando, vacío, error con reintento, éxito) ----------

  function mostrarCargando(titulo, desc, nota) {
    if (!estadoEntorno) return;
    if (errorMotor) { ponerProgreso(); return; } // su tarjeta ya viene escrita
    if (estadoEntornoTitulo) estadoEntornoTitulo.textContent = titulo || 'Preparando el entorno…';
    if (estadoEntornoDesc) estadoEntornoDesc.textContent = desc || 'Mientras termina de prepararse, puedes leer la explicación y pensar tu solución.';
    if (estadoEntornoNota) estadoEntornoNota.textContent = nota || 'Solo la primera vez';
    ponerAvance(false);
    estadoEntorno.hidden = false;
  }

  // La tarjeta pequeña lleva una barra que va y viene, o la descarga de verdad si el entorno la cuenta (Python).
  function ponerAvance(si) {
    document.getElementById('barra-carga').hidden = si;
    document.getElementById('carga-avance').hidden = !si;
  }

  // Motores reales: la tarjeta ya viene escrita; aquí solo avanza la descarga (sin número: arrancando).
  function ponerProgreso(p) {
    var barra = document.getElementById('carga-progreso');
    var conocido = typeof p === 'number' && p >= 0 && p <= 100;
    if (conocido) barra.value = p; else barra.removeAttribute('value');
    document.getElementById('carga-porcentaje').textContent = conocido ? Math.floor(p) + ' %' : '';
    estadoEntorno.hidden = false;
  }

  function ocultarCargando() {
    if (estadoEntorno) estadoEntorno.hidden = true;
  }

  function hayContenidoEnArchivos(archivos) {
    if (!archivos || typeof archivos !== 'object') return false;
    return Object.keys(archivos).some(function (k) {
      return typeof archivos[k] === 'string' && archivos[k].trim() !== '';
    });
  }

  function actualizarVacio(codigo, archivos) {
    if (!avisoVacio) return;
    if (panelPropio || (datos && datos.escenario) || hayContenidoEnArchivos(archivos)) {
      avisoVacio.hidden = true;
      return;
    }
    var vacio = typeof codigo === 'string' && codigo.trim() === '';
    avisoVacio.hidden = !vacio;
  }

  function mostrarAvisoGuardado(mensaje, reintentarFn) {
    if (!avisoGuardado || !avisoGuardadoTexto) return;
    avisoGuardadoTexto.textContent = mensaje;
    accionPendiente = typeof reintentarFn === 'function' ? reintentarFn : null;
    if (botonReintentar) botonReintentar.disabled = false;
    avisoGuardado.hidden = false;
  }

  function ocultarAvisoGuardado() {
    if (avisoGuardado) avisoGuardado.hidden = true;
    accionPendiente = null;
  }

  if (botonReintentar) {
    botonReintentar.addEventListener('click', function () {
      if (!accionPendiente) return;
      botonReintentar.disabled = true;
      var fn = accionPendiente;
      fn();
    });
  }

  function aplicarCapacidades(cap) {
    if (!cap || typeof cap !== 'object') return;
    if (typeof cap.ejecutar === 'boolean') botonEjecutar.hidden = !cap.ejecutar;
    if (typeof cap.comprobar === 'boolean') {
      capacidadComprobar = cap.comprobar;
      if (!botonSiguiente || botonSiguiente.hidden) {
        botonComprobar.hidden = !capacidadComprobar;
      }
    }
    var panelConsola = aula.querySelector('.consola');
    if (panelConsola && typeof cap.consola === 'boolean') {
      panelConsola.hidden = !cap.consola;
    }
  }

  // ---------- Vista en móvil: pestañas Reto / Código ----------

  function mostrarVista(vista, enfocar) {
    aula.setAttribute('data-vista', vista);
    Object.keys(pestanas).forEach(function (k) {
      var activa = k === vista;
      pestanas[k].setAttribute('aria-selected', activa ? 'true' : 'false');
      pestanas[k].tabIndex = activa ? 0 : -1;
    });
    if (enfocar) {
      if (vista === 'reto') pestanas.reto.focus();
      else if (entornoListo && marco) { marco.focus(); enviar('enfocar'); }
    }
  }
  pestanas.reto.addEventListener('click', function () { mostrarVista('reto'); });
  pestanas.codigo.addEventListener('click', function () { mostrarVista('codigo'); });
  aula.querySelector('.aula-pestanas').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var otra = aula.getAttribute('data-vista') === 'reto' ? 'codigo' : 'reto';
    mostrarVista(otra);
    pestanas[otra].focus();
  });
  document.getElementById('escribir').addEventListener('click', function () { mostrarVista('codigo', true); });

  // ---------- Entorno ----------

  function cargarEntorno(recuperado) {
    if (!datos || !entornoListo) return;
    generacionCarga += 1;
    var guardado = leer(claveCodigo(lenguaje));
    var ini = codigoInicial();
    var codigo = typeof recuperado === 'string' ? recuperado : guardado !== null ? guardado : ini;
    var archivos = (!lenguaje && datos.inicial && typeof datos.inicial === 'object' && typeof datos.inicial[''] !== 'string')
      ? datos.inicial
      : undefined;
    codigos = {};
    var otros = otrosArchivos();
    if (otros) {
      archivos = otros.map(function (a) {
        var suyo = a.fijo ? null : leer(claveArchivo(a.nombre));
        codigos[a.nombre] = suyo === null ? a.codigo : suyo;
        return { nombre: a.nombre, codigo: codigos[a.nombre], fijo: a.fijo === true };
      });
    }
    enviar('cargar', {
      reto: reto,
      entorno: datos.entorno || entornoAttr,
      lenguaje: lenguaje || undefined,
      motor: aula.getAttribute('data-motor-datos') || undefined,
      codigo: codigo,
      archivos: archivos,
      abierto: abierto || undefined,
      escenario: datos.escenario || undefined,
      comprobar: datos.comprobar,
      desdeCero: desdeCero || undefined,
      tema: raiz.getAttribute('data-theme'),
      generacion: generacionCarga
    });
    codigos[''] = codigo;
    codigoActual = codigos[abierto] || '';
    if (otros) marcarAbierto();
    buscarEnCodigo();
    actualizarVacio(codigo, archivos);
    taparEjemplo(codigo);
  }

  function ocupado(si) {
    botonEjecutar.disabled = si;
    if (ejecutarLateral) ejecutarLateral.disabled = si;
    botonComprobar.disabled = si;
    if (botonPropio) botonPropio.disabled = si;
  }

  function limpiarResultado() {
    if (avisoComprobar) avisoComprobar.hidden = true;
    if (trasAprobar) trasAprobar.hidden = true;
    botonComprobar.hidden = !capacidadComprobar;
    if (botonSiguiente) botonSiguiente.hidden = true;
    resultado.hidden = true;
    resultado.className = 'aula-resultado';
    resultado.textContent = '';
    ocultarAvisoGuardado();
  }

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  // Lo que mostró el programa junto a lo que se esperaba (si el comprobador lo manda).
  function comparacion(c) {
    var caja = nodo('div', 'comparar');
    [['Tu programa mostró', c.tuyo || '(nada)'], ['Se esperaba', c.esperado]].forEach(function (par) {
      var lado = nodo('div');
      lado.appendChild(nodo('p', null, par[0]));
      var texto = nodo('pre', null, String(par[1]));
      texto.tabIndex = 0;
      lado.appendChild(texto);
      caja.appendChild(lado);
    });
    return caja;
  }

  // Todas las pruebas del reto, con lo esperado y lo que dio el programa. Con una sola, el aviso ya lo dice todo.
  function tablaPruebas(filas) {
    var bien = filas.filter(function (f) { return f.ok; }).length;
    var caja = nodo('div', 'pruebas');
    var tabla = nodo('table');
    tabla.setAttribute('role', 'table'); // en el teléfono las filas son tarjetas, y así sigue siendo una tabla
    tabla.appendChild(nodo('caption', null, bien + ' de ' + filas.length + ' pruebas aprobadas'));
    function fila(padre, celdas, etiqueta) {
      var tr = padre.insertRow();
      tr.setAttribute('role', 'row');
      return celdas.map(function (texto, i) {
        var c = nodo(etiqueta, null, texto);
        c.setAttribute('role', etiqueta === 'th' ? 'columnheader' : 'cell');
        if (etiqueta === 'td') c.setAttribute('data-titulo', TITULOS_PRUEBA[i]);
        tr.appendChild(c);
        return c;
      });
    }
    fila(tabla.createTHead(), TITULOS_PRUEBA, 'th');
    var cuerpo = tabla.createTBody();
    filas.slice(0, 40).forEach(function (f) {
      var celdas = fila(cuerpo, [f.caso, f.esperado || (f.ok === null ? '–' : 'Mira la tarea'), f.obtenido || '–', ''], 'td');
      celdas[3].appendChild(nodo('span', 'prueba-estado', f.ok ? '✓ Bien' : f.ok === null ? '○ Sin probar' : '✕ Falla'));
      celdas[3].firstChild.setAttribute('data-ok', f.ok ? 'si' : f.ok === null ? 'nada' : 'no');
    });
    caja.appendChild(tabla);
    return caja;
  }
  var TITULOS_PRUEBA = ['Prueba', 'Se esperaba', 'Tu programa', 'Estado'];

  // Los registros que dejó el programa en ensamblador, en hexadecimal y en decimal.
  function pintarRegistros(lista) {
    var caja = document.getElementById('registros');
    if (!caja) return;
    caja.hidden = !lista || !lista.length;
    if (caja.hidden) return;
    var cuerpo = nodo('tbody');
    lista.forEach(function (r) {
      var tr = cuerpo.insertRow();
      var th = nodo('th', null, r.nombre);
      th.scope = 'row';
      tr.appendChild(th);
      tr.appendChild(nodo('td', null, '0x' + (r.valor >>> 0).toString(16).toUpperCase()));
      tr.appendChild(nodo('td', null, String(r.valor)));
    });
    caja.querySelector('tbody').replaceWith(cuerpo);
  }

  // Con la línea del error, botones para ir a ella y para abrir la pista del reto.
  function botonesError(linea, archivo) {
    var fila = nodo('p', 'error-acciones');
    function boton(texto, hacer) {
      var b = nodo('button', 'ide-mini', texto);
      b.type = 'button';
      b.addEventListener('click', hacer);
      fila.appendChild(b);
    }
    boton('Ir a la línea ' + linea + (archivo ? ' de ' + archivo : ''), function () {
      abrirArchivo(archivo || '');
      marco.scrollIntoView({ block: 'nearest' });
      marco.focus();
      enviar('enfocar', { linea: linea });
    });
    var pista = aula.querySelector('.aula-pista');
    if (pista) boton('Ver una pista', function () {
      if (aula.getAttribute('data-explicacion') === 'cerrada') ponerExplicacion(true);
      if (pestanas.reto.offsetParent) mostrarVista('reto');
      pista.open = true;
      pista.querySelector('summary').focus({ preventScroll: true });
      pista.scrollIntoView({ block: 'center' });
    });
    return fila;
  }

  function mostrarError(titulo, mensaje, original, comparar, linea, pruebas, archivo) {
    limpiarResultado();
    resultado.classList.add('aula-resultado-error');
    resultado.appendChild(nodo('p', 'aula-resultado-titulo', titulo));
    resultado.appendChild(nodo('p', null, mensaje));
    if (comparar) resultado.appendChild(comparacion(comparar));
    if (linea && !panelPropio) resultado.appendChild(botonesError(linea, archivo));
    ponerPruebas(pruebas);
    if (original) {
      var d = nodo('details', 'aula-original');
      var nombreLang = aula.dataset.lenguajeNombre ? ' de ' + aula.dataset.lenguajeNombre : '';
      d.appendChild(nodo('summary', null, 'Ver el mensaje original' + nombreLang));
      d.appendChild(nodo('pre', null, original));
      resultado.appendChild(d);
    }
    resultado.hidden = false;
    ponerPanel('resultado');
    resultado.scrollIntoView({ block: 'nearest' });
    resultado.firstChild.scrollIntoView({ block: 'nearest' }); // si no cabe todo, que se vea el principio
  }

  function ponerPruebas(filas) {
    if (!panelPropio && Array.isArray(filas) && filas.length > 1) resultado.appendChild(tablaPruebas(filas));
  }

  function tituloError(linea, archivo) {
    return linea ? 'Todavía no: el programa se detuvo en la línea ' + linea + (archivo ? ' de ' + archivo : '') : 'Todavía no';
  }

  function mostrarSalida(texto, original) {
    if (!consola) return;
    consola.textContent = texto || '';
    if (original) {
      if (texto) consola.appendChild(document.createTextNode('\n'));
      consola.appendChild(nodo('span', 'consola-error', original));
    }
    if (!texto && !original) consola.textContent = 'Tu programa terminó sin mostrar nada.';
  }

  function sumarAvance() {
    var avance = document.getElementById('avance-nivel');
    if (!avance) return;
    avance.value += 1;
    document.getElementById('avance-texto').textContent = Math.floor(avance.value * 100 / avance.max) + ' %';
  }

  function guardarCompletado(xp) {
    fetch(base + '/completado', { method: 'POST', credentials: 'same-origin' })
      .then(function (resp) {
        if (resp.status === 401) throw new Error('sesion');
        if (!resp.ok) throw new Error('servidor');
        return resp.json();
      })
      .then(function (p) {
        ocultarAvisoGuardado();
        if (p.suma && xp) xp.textContent = ' +' + p.suma + ' XP';
        var x = document.getElementById('xp');
        var racha = document.getElementById('racha');
        if (x) x.textContent = p.xp;
        if (racha) racha.textContent = p.racha + (p.racha === 1 ? ' día' : ' días');
        if (aula.getAttribute('data-completado') !== 'si') sumarAvance();
        var abre = aula.getAttribute('data-abre'); // niveles en orden: este reto abrió el nivel que sigue
        if (abre && p.nuevo) {
          var candado = nodo('p', 'aula-candado', '');
          candado.appendChild(nodo('strong', null, 'Candado abierto. '));
          candado.appendChild(document.createTextNode(abre + ' '));
          var mapa = nodo('a', null, 'Volver a la ruta');
          mapa.href = '/rutas/' + aula.getAttribute('data-curso');
          candado.appendChild(mapa);
          resultado.appendChild(candado);
        }
        aula.setAttribute('data-completado', 'si');
        if (Array.isArray(p.comandos_reales) && p.comandos_reales.length > 0) {
          enviar('reales', { comandos: p.comandos_reales });
        }
      })
      .catch(function (e) {
        var msg = e.message === 'sesion' && aula.getAttribute('data-prueba') === 'si'
          ? 'Tu navegador no guardó este reto. Revisa que acepte cookies y pulsa Reintentar. Tu código sigue intacto en el editor.'
          : e.message === 'sesion'
          ? 'Tu sesión terminó y este reto no se guardó. Tu código sigue intacto en el editor; inicia sesión en otra pestaña y pulsa Reintentar.'
          : 'No se pudo guardar este reto (sin conexión). No pierdas cuidado: tu código sigue intacto en el editor.';
        mostrarAvisoGuardado(msg, function () { guardarCompletado(xp); });
      });
  }

  function alAprobar(r) {
    limpiarResultado();
    resultado.classList.add('aula-resultado-exito');
    var titulo = nodo('p', 'aula-resultado-titulo', '¡Reto superado!');
    var xp = nodo('span', 'aula-xp', '');
    titulo.appendChild(xp);
    resultado.appendChild(titulo);
    var exito = (datos && datos.exito) ? datos.exito.replace(/\*\*|`/g, '') : r.mensaje;
    resultado.appendChild(nodo('p', null, exito));
    ponerPruebas(r.detalle);
    resultado.hidden = false;
    resultado.scrollIntoView({ block: 'nearest' });
    if (botonSiguiente) {
      botonSiguiente.hidden = false;
      botonComprobar.hidden = true;
    }
    if (trasAprobar) {
      pintarPasos(r.pasos);
      pintarRevision(r.revision);
      trasAprobar.hidden = document.getElementById('paso-a-paso').hidden && document.getElementById('revision').hidden;
      ponerEjemplo(true);
      if (memoria) memoria.hidden = true; // ya lo escribió: no queda nada que recordar
    }
    var actual = aula.querySelector('.reto-actual');
    if (actual) actual.classList.add('reto-hecho', 'reto-avanza'); // el marcador se desliza al siguiente
    guardarCompletado(xp);
    ponerPanel('resultado');
  }

  window.addEventListener('message', function (e) {
    if (!marco || e.source !== marco.contentWindow || e.origin !== 'null') return;
    var m = e.data || {};
    switch (m.tipo) {
      case 'listo':
        if (m.capacidades) aplicarCapacidades(m.capacidades);
        if (!entornoListo) {
          entornoListo = true;
          cargarEntorno();
        } else if (generacionCarga > 0 && (!errorMotor || m.preparado)) { // un motor real avisa cuando ya responde
          // Antes de cargar el reto los botones siguen apagados: si no, lo que el alumno escribiera
          // en ese momento se perdería al llegar su código.
          ocultarCargando();
          ocupado(false);
        }
        break;
      case 'estado':
        if (errorMotor && m.fase === 'error') {
          ocultarCargando();
          document.getElementById('error-motor-detalle').textContent = String(m.mensaje || '').slice(0, 300);
          errorMotor.hidden = false;
        } else if (errorMotor && m.fase === 'cargando') {
          ponerProgreso(m.progreso);
        } else if (m.fase === 'cargando') {
          if (m.mensaje || !m.avance) mostrarCargando(m.mensaje || 'Cargando el motor en tu navegador…', m.detalle || 'Mientras termina de prepararse, ya puedes leer la explicación y pensar tu solución.', 'Solo la primera vez');
          if (m.avance) { ponerAvance(true); ponerProgreso(m.progreso); }
        } else if (m.fase === 'listo') {
          ocultarCargando();
          ocupado(false);
          if (m.capacidades) aplicarCapacidades(m.capacidades);
        } else if (m.fase === 'error') {
          ocultarCargando();
          ocupado(false);
          mostrarError('No se pudo preparar el entorno', m.mensaje || 'Revisa tu conexión y vuelve a intentarlo.', '');
        }
        break;
      case 'cambio':
        if (typeof m.generacion === 'number' && m.generacion !== generacionCarga) break;
        if (typeof m.codigo === 'string') {
          var deCual = otrosArchivos() && typeof m.archivo === 'string' ? m.archivo : '';
          if (deCual && !Object.prototype.hasOwnProperty.call(codigos, deCual)) break;
          var okGuardado = guardar(claveArchivo(deCual), m.codigo);
          codigos[deCual] = m.codigo;
          if (estadoGuardado) {
            estadoGuardado.textContent = okGuardado ? '✓ Guardado en este equipo' : 'Solo en esta pestaña';
            estadoGuardado.classList.toggle('guardado-ok', okGuardado);
          }
          if (deCual === abierto) codigoActual = m.codigo;
          buscarEnCodigo();
          if (deCual) break;
          actualizarVacio(m.codigo, m.archivos);
          taparEjemplo(m.codigo);
          if (m.codigo) ocultarVaciado();
        } else if (m.archivos && typeof m.archivos === 'object') {
          actualizarVacio('', m.archivos);
        }
        break;
      case 'cursor':
        if (cursor) cursor.textContent = 'Ln ' + Number(m.linea) + ', Col ' + Number(m.columna);
        break;
      case 'barra':
        if (barraEntorno && typeof m.texto === 'string') barraEntorno.textContent = m.texto.slice(0, 120);
        break;
      case 'accion':
        if (!botonPropio || typeof m.texto !== 'string') break;
        botonPropio.textContent = m.texto.slice(0, 24);
        botonPropio.hidden = false;
        break;
      case 'ordenado':
        avisarAccion(m.linea ? 'La sangría de la línea ' + Number(m.linea) + ' no casa con ningún bloque: corrígela y vuelve a ordenar.'
          : m.cambios === 0 ? 'La sangría ya estaba en orden.' : m.cambios === 1 ? 'Sangría ordenada: 1 línea.' : 'Sangría ordenada: ' + Number(m.cambios) + ' líneas.');
        break;
      case 'correr': // F5 dentro del editor
        if (!botonEjecutar.hidden) botonEjecutar.click();
        break;
      case 'salida':
        ocupado(false);
        limpiarResultado();
        ponerPanel('terminal');
        if (trasAprobar) {
          pintarPasos(m.pasos);
          pintarRevision([]);
          trasAprobar.hidden = document.getElementById('paso-a-paso').hidden;
        }
        pintarRegistros(m.registros);
        mostrarSalida(m.texto, m.error && m.error.original);
        if (m.error) mostrarError(tituloError(m.error.linea, m.error.archivo), m.error.mensaje, m.error.original, null, m.error.linea, null, m.error.archivo);
        else if (avisoComprobar && aula.getAttribute('data-completado') !== 'si') avisoComprobar.hidden = false;
        break;
      case 'resultado':
        ocupado(false);
        if (avisoComprobar) avisoComprobar.hidden = true;
        pintarRegistros(m.registros);
        mostrarSalida((m.salida || []).join('\n'), m.original);
        if (m.aprobado) alAprobar(m);
        else mostrarError(tituloError(m.linea, m.archivo), (m.cuando && !m.original ? m.cuando + ': ' : '') + m.mensaje, m.original, m.comparar, m.linea, m.detalle, m.archivo);
        break;
      case 'error':
        ocupado(false);
        mostrarError('Algo falló en el editor', m.mensaje, '');
        break;
    }
  });

  botonEjecutar.addEventListener('click', function () {
    ocupado(true);
    if (consola) consola.textContent = 'Ejecutando…';
    enviar('ejecutar', { pasos: lenguaje === 'py' });
  });
  if (botonPropio) {
    botonPropio.addEventListener('click', function () {
      marco.scrollIntoView({ block: 'nearest' });
      enviar('accion');
    });
  }
  botonComprobar.addEventListener('click', function () {
    ocupado(true);
    if (consola) consola.textContent = 'Comprobando…';
    enviar('comprobar');
  });
  // «Código inicial» / «Reiniciar» está encima del editor, en el aviso de editor vacío y en la tarea plegada.
  // Donde no se puede deshacer (el reto trae plantilla), antes pregunta si hay algo escrito que perder.
  var confirmar = document.getElementById('confirmar-reinicio');
  if (confirmar) {
    confirmar.addEventListener('close', function () { if (confirmar.returnValue === 'si') reiniciar(); });
  }
  Array.prototype.forEach.call(aula.querySelectorAll('[data-reiniciar]'), function (botonReiniciar) {
    botonReiniciar.addEventListener('click', function () {
      if (!datos) return;
      if (!confirmar || sinCambios()) { reiniciar(); return; }
      confirmar.returnValue = ''; // Escape deja el valor de la vez anterior
      confirmar.showModal();
    });
  });
  function sinCambios() {
    if (!otrosArchivos()) return !codigoActual.trim() || codigoActual === codigoInicial();
    return codigos[''] === codigoInicial() && otrosArchivos().every(function (a) { return codigos[a.nombre] === a.codigo; });
  }
  function reiniciar() {
    (otrosArchivos() || []).forEach(function (a) {
      try { localStorage.removeItem(claveArchivo(a.nombre)); } catch (e) { /* nada */ }
    });
    var antes = vaciado ? leer(claveCodigo(lenguaje)) : null;
    try { localStorage.removeItem(claveCodigo(lenguaje)); } catch (e) { /* nada */ }
    limpiarResultado();
    if (consola) consola.textContent = '';
    if (avisoVacio) avisoVacio.hidden = true;
    cargarEntorno();
    if (vaciado && antes && antes.trim()) {
      codigoVaciado = antes;
      vaciado.hidden = false;
      vaciado.scrollIntoView({ block: 'nearest' });
    }
    enviar('enfocar');
  }

  // ---------- Acciones del código: copiar y ordenar la sangría ----------

  var avisoAccion = document.getElementById('aviso-accion');
  var esperaAccion = null;
  function avisarAccion(t) {
    if (!avisoAccion) return;
    clearTimeout(esperaAccion);
    avisoAccion.textContent = t;
    esperaAccion = setTimeout(function () { avisoAccion.textContent = ''; }, 6000);
  }
  var botonCopiar = document.getElementById('copiar-codigo');
  if (botonCopiar && marco && navigator.clipboard) {
    botonCopiar.hidden = false;
    botonCopiar.addEventListener('click', function () {
      // Un instante para que llegue lo último escrito, que el editor manda al perder el foco.
      setTimeout(function () {
        navigator.clipboard.writeText(codigoActual).then(function () { avisarAccion('Código copiado.'); },
          function () { avisarAccion('Tu navegador no dejó copiar. Selecciona el código y cópialo a mano.'); });
      }, 80);
    });
  }
  var botonOrdenar = document.getElementById('ordenar-codigo');
  if (botonOrdenar && marco && ['py', 'js', 'ts', 'c'].indexOf(lenguaje) >= 0) { // los de NexusOrdenar.lenguajes
    botonOrdenar.hidden = false;
    botonOrdenar.addEventListener('click', function () { if (datos && entornoListo) enviar('ordenar'); });
  }

  // El tema del aula se copia en el editor (la caja aislada no puede leerlo).
  new MutationObserver(function () {
    enviar('tema', { tema: raiz.getAttribute('data-theme') });
  }).observe(raiz, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------- Explicación: se puede ocultar (solo en escritorio) y se recuerda ----------

  var botonExplicacion = document.getElementById('ver-explicacion');
  function ponerExplicacion(abierta) {
    aula.setAttribute('data-explicacion', abierta ? 'abierta' : 'cerrada');
    botonExplicacion.setAttribute('aria-expanded', abierta ? 'true' : 'false');
    var texto = abierta ? 'Ocultar la explicación' : 'Ver la explicación';
    botonExplicacion.setAttribute('aria-label', texto);
    botonExplicacion.title = texto;
    botonExplicacion.textContent = abierta ? '‹' : '›';
  }
  if (botonExplicacion) {
    ponerExplicacion(leer('nexus-explicacion') !== 'cerrada');
    botonExplicacion.hidden = false;
    botonExplicacion.addEventListener('click', function () {
      var abrir = aula.getAttribute('data-explicacion') === 'cerrada';
      ponerExplicacion(abrir);
      guardar('nexus-explicacion', abrir ? 'abierta' : 'cerrada');
    });
  }

  // ---------- Carga inicial de datos del reto con recuperación ----------

  // Una petición puede quedarse colgada sin dar error (visto en CI con el motor de Safari). La primera se corta
  // a los 8 s y se repite sola; si la segunda tampoco llega en 20 s, sale el aviso con «Reintentar».
  function cargarDatos(repetida) {
    mostrarCargando('Cargando el reto…', 'Preparando el editor y tu borrador guardado.', 'Un momento');
    var corte = new AbortController();
    var reloj = setTimeout(function () { corte.abort(); }, repetida ? 20000 : 8000);
    fetch(base + '/datos', { credentials: 'same-origin', signal: corte.signal })
      .then(function (r) {
        if (r.status === 401) throw new Error('sesion');
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (d) {
        clearTimeout(reloj);
        datos = d;
        ocultarAvisoGuardado();
        if (entornoListo) {
          cargarEntorno();
        } else {
          ocultarCargando();
          enviar('ping');
        }
      })
      .catch(function (e) {
        clearTimeout(reloj);
        if (corte.signal.aborted && !repetida) { cargarDatos(true); return; }
        ocultarCargando();
        var msg = e && e.message === 'sesion'
          ? 'Tu sesión terminó. Vuelve a entrar en otra pestaña y pulsa Reintentar.'
          : 'No se pudo cargar el reto. Revisa tu conexión y pulsa Reintentar sin perder tu progreso.';
        mostrarAvisoGuardado(msg, function () { cargarDatos(true); });
      });
  }

  aula.classList.add('aula-con-js');
  if (!panelPropio) prepararEditor();
  prepararMarco();
  if (!marco) return;
  marco.addEventListener('load', function () {
    if (!entornoListo) enviar('ping');
  });
  // Lo mismo si lo que no llega es el editor: se vuelve a pedir una vez.
  setTimeout(function () { if (!entornoListo) marco.src = marco.src; }, 12000);
  if (errorMotor) {
    document.getElementById('reintentar-motor').addEventListener('click', function () {
      errorMotor.hidden = true;
      entornoListo = false;
      ocupado(true);
      ponerProgreso();
      marco.src = marco.src;
    });
  }
  cargarDatos();
})();
