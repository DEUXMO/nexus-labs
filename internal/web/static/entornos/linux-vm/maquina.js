// Una máquina Linux real dentro del navegador, para las prácticas que la usan (linux-vm y git-vm):
// v86 emula un PC de 32 bits en WebAssembly y arranca desde un estado guardado; xterm.js dibuja la terminal.
// Dos puertos serie: ttyS0 es la consola del alumno; ttyS1 es un canal oculto (nexus-agente) por el
// que la página corre comandos como root para preparar y revisar el reto.
//
// NexusVM.crear({
//   nombre, sistema, barra, aviso   textos
//   estado                          ruta del estado guardado
//   base                            carpeta donde está emulador-0.5.530/
//   pantalla, estadoEl, atajos      elementos de la página
//   preparar(m, vm)                 opcional: deja listo el escenario del reto antes de repetir lo escrito
//   alCallar(vm, turno)             opcional: la consola terminó de responder a un Enter. turno.texto es lo que
//                                   salió desde ese Enter y turno.cortada, los segundos si hubo que pararla. Con turno.alAbrir
//                                   nadie ha escrito nada: solo salió el indicador
//   corte                           opcional: segundos que puede tardar una orden antes de pulsar Ctrl+C por el alumno
//   repetir(linea)                  opcional: si esa orden guardada se repite al volver al reto (todas, si falta)
//   adjuntos                        opcional: orden que escribe líneas «#…» para guardar junto al historial. No se repiten:
//                                   las lee preparar(m, vm) en m.codigo
//   alLimpiar(vm)                   opcional: se vació la pantalla o empezó otro reto
//   validar(id, vm)                 revisa el reto → promesa de { ok, msg }
// })
(function (root) {
  'use strict';

  var CAPACIDADES = { ejecutar: false, comprobar: true, consola: false };
  var MAX_HISTORIAL = 200;

  function avisar(tipo, datos) {
    var m = datos || {};
    m.tipo = tipo;
    parent.postMessage(m, '*');
  }

  // xterm.js añade sus estilos con <style>, que la CSP de la caja bloquea y anota como error. Aquí recibe en su
  // lugar una etiqueta sin efecto, y su texto se copia a hojas construidas (adoptedStyleSheets), que sí valen.
  var crearElemento = document.createElement.bind(document);
  document.createElement = function (etiqueta, opciones) {
    if (String(etiqueta).toLowerCase() !== 'style') return crearElemento(etiqueta, opciones);
    var e = crearElemento('nexus-estilo');
    e.hidden = true;
    return e;
  };
  function espejoEstilos(contenedor) {
    if (!('adoptedStyleSheets' in document) || typeof CSSStyleSheet !== 'function') return;
    var hojas = new Map();
    function copiar(el) {
      var h = hojas.get(el);
      if (!h) {
        try { h = new CSSStyleSheet(); } catch (e) { return; }
        hojas.set(el, h);
        document.adoptedStyleSheets = document.adoptedStyleSheets.concat([h]);
      }
      try { h.replaceSync(el.textContent || ''); } catch (e) { /* regla rara: se ignora */ }
    }
    function quitar(el) {
      var h = hojas.get(el);
      if (!h) return;
      hojas.delete(el);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function (x) { return x !== h; });
    }
    new MutationObserver(function (cambios) {
      cambios.forEach(function (c) {
        var t = c.target.nodeType === 1 ? c.target : c.target.parentNode;
        if (t && t.tagName === 'NEXUS-ESTILO') copiar(t);
        c.addedNodes.forEach(function (n) {
          if (n.tagName === 'NEXUS-ESTILO') copiar(n);
          else if (n.querySelectorAll) n.querySelectorAll('nexus-estilo').forEach(copiar);
        });
        c.removedNodes.forEach(function (n) { if (n.tagName === 'NEXUS-ESTILO') quitar(n); });
      });
    }).observe(contenedor, { subtree: true, childList: true, characterData: true });
  }

  function crear(op) {
    var base = op.base || '';
    var emu = null;
    var estadoLimpio = null; // bytes del estado guardado, para volver a empezar cada reto
    var comprobacion = null;
    var generacionActual = 0;
    var listaVM = null;      // promesa: la máquina está lista
    var cargaEnCurso = Promise.resolve();
    var guardarPendiente = null;
    var tInicio = performance.now();
    var tUltima = 0;         // última vez que la consola escribió algo
    var cola = '';           // lo último que escribió
    var salida = '';         // todo lo que salió en este reto, con tope
    var desdeEnter = 0;      // dónde empieza en «salida» la respuesta al último Enter
    var tTecla = 0;          // última tecla del alumno
    var vm = {};

    function ponerEstado(texto, nivel) {
      op.estadoEl.textContent = texto;
      op.estadoEl.setAttribute('data-nivel', nivel || 'neutro');
    }

    // ---------- Terminal en pantalla ----------
    espejoEstilos(op.pantalla);
    var estrecho = root.matchMedia && root.matchMedia('(max-width: 480px)').matches;
    var term = new root.Terminal({
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontSize: estrecho ? 13 : 14,
      scrollback: 1000,
      theme: { background: '#090f1b', foreground: '#e6edf6', cursor: '#38bdf8', selectionBackground: '#24324a' }
    });
    var ajuste = new root.FitAddon.FitAddon();
    term.loadAddon(ajuste);
    term.open(op.pantalla);
    function ajustar() { try { ajuste.fit(); } catch (e) { /* sin tamaño todavía */ } }
    ajustar();
    term.write('Preparando ' + op.sistema + ' en tu navegador…\r\n');

    root.addEventListener('resize', ajustar);
    term.onResize(function (t) {
      if (!emu) return;
      orden('stty -F /dev/ttyS0 rows ' + (t.rows | 0) + ' cols ' + (t.cols | 0)).catch(function () {});
    });

    // ---------- Puertos serie ----------
    var codificador = new TextEncoder();
    function enviarSerie(n, texto) {
      if (!emu) return;
      var b = codificador.encode(texto);
      for (var i = 0; i < b.length; i++) emu.bus.send('serial' + n + '-input', b[i]);
    }

    // La salida de la consola se junta y se pinta una vez por cuadro.
    var porPintar = [];
    var pintando = false;
    function pintar() {
      pintando = false;
      if (!porPintar.length) return;
      term.write(new Uint8Array(porPintar));
      porPintar = [];
    }

    var pendientes = new Map();
    var sigId = 1;
    var linea1 = '';
    function decodificar(bin) {
      var u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(u);
    }
    function respuestaAgente(l) {
      var m = /^(\d+) (\d+) ([A-Za-z0-9+/=]*)$/.exec(l);
      if (!m) return;
      var p = pendientes.get(m[1]);
      if (!p) return;
      pendientes.delete(m[1]);
      clearTimeout(p.t);
      var bin = atob(m[3]);
      p.ok({ rc: Number(m[2]), bytes: bin, out: decodificar(bin) });
    }
    // Corre un comando de una línea como root en /home/alumno, sin que el alumno lo vea.
    function orden(cmd, espera) {
      return new Promise(function (ok, mal) {
        var id = String(sigId++);
        var t = setTimeout(function () { pendientes.delete(id); mal(new Error('La máquina no respondió a tiempo.')); }, espera || 10000);
        pendientes.set(id, { ok: ok, t: t });
        enviarSerie(1, id + ' ' + String(cmd).replace(/[\r\n]+/g, ' ') + '\n');
      });
    }

    // ---------- Lo que escribe el alumno ----------
    // La consola terminó de responder cuando vuelve a mostrar el indicador («$ ») y lleva un rato sin escribir. Detrás
    // del indicador pueden ir códigos de la terminal, como «\x1b[J» si cambió de tamaño (al abrir el teclado del teléfono).
    // Un programa que se queda esperando no lo muestra: a los 8 s se sigue adelante.
    var turno = 0;
    var esperando = false;
    var ocupada = Promise.resolve();
    function olvidarSalida() {
      salida = '';
      desdeEnter = 0;
      if (op.alLimpiar) op.alLimpiar(vm);
    }
    // «repitiendo»: se están volviendo a escribir órdenes guardadas; juntas pueden tardar más que una sola.
    // «alAbrir»: el reto acaba de abrirse y no hay nada que repetir; lo que salga no responde a ninguna orden.
    function esperarCalma(repitiendo, alAbrir) {
      var mio = ++turno;
      var cortada = 0;       // cuándo se pulsó Ctrl+C por él
      var desde = performance.now();
      tUltima = desde;
      cola = '';
      esperando = true;
      ocupada = new Promise(function (ok) {
        (function mirar() {
          if (mio !== turno) { ok(ocupada); return; }
          var ahora = performance.now();
          var callada = ahora - tUltima > 400 && /\$ (\x1b\[[0-9;]*[A-Za-z])*$/.test(cola);
          if (op.corte && !callada && !cortada && ahora - Math.max(repitiendo ? tUltima : desde, tTecla) > op.corte * 1000) {
            cortada = ahora;
            enviarSerie(0, '\x03');
          }
          var rendirse = op.corte ? cortada && ahora - cortada > 3000 : ahora - Math.max(desde, tUltima) > 8000;
          if (callada || rendirse) {
            esperando = false;
            ok();
            if (op.alCallar) op.alCallar(vm, { texto: salida.slice(desdeEnter), cortada: cortada ? op.corte : 0, alAbrir: !!alAbrir });
            return;
          }
          setTimeout(mirar, 100);
        })();
      });
      return ocupada;
    }

    term.onData(function (d) {
      enviarSerie(0, d);
      tTecla = performance.now();
      if (d.indexOf('\r') >= 0) {
        desdeEnter = salida.length;
        clearTimeout(guardarPendiente);
        guardarPendiente = setTimeout(guardarHistorial, 600);
        esperarCalma();
      }
    });

    // El borrador del alumno es su historial: al volver al reto se repite sobre el estado limpio.
    function guardarHistorial() {
      var gen = generacionActual;
      orden('cat /home/alumno/.ash_history 2>/dev/null; ' + (op.adjuntos || 'true')).then(function (r) {
        if (gen !== generacionActual) return;
        var lineas = r.out.split('\n').filter(function (l) { return l.trim(); });
        var adjuntos = op.adjuntos ? lineas.filter(function (l) { return l[0] === '#'; }) : [];
        if (op.adjuntos) lineas = lineas.filter(function (l) { return l[0] !== '#'; });
        lineas = lineas.slice(-MAX_HISTORIAL).concat(adjuntos);
        avisar('cambio', { codigo: lineas.join('\n'), generacion: gen });
      }).catch(function () {});
    }

    op.atajos.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var teclas = { tab: '\t', ctrlc: '\x03', arriba: '\x1b[A', abajo: '\x1b[B', derecha: '\x1b[C', izquierda: '\x1b[D' };
      var tecla = b.getAttribute('data-tecla');
      // «|» dentro de data-comando marca dónde queda el cursor.
      var orden = (b.getAttribute('data-comando') || '').split('|');
      var texto = tecla ? teclas[tecla] : b.getAttribute('data-escribe') || orden.join('') + teclas.izquierda.repeat((orden[1] || '').length);
      if (texto) term.input(texto, true);
      term.focus();
    });

    // ---------- Arranque ----------
    function descargarEstado() {
      return fetch(op.estado).then(function (r) {
        if (!r.ok) throw new Error('No se pudo descargar ' + op.sistema + ' (' + r.status + ').');
        var total = Number(r.headers.get('Content-Length')) || 0;
        if (!r.body || !r.body.getReader || !total) return r.arrayBuffer();
        var lector = r.body.getReader();
        var trozos = [];
        var llevo = 0;
        var ultimo = -1;
        function leer() {
          return lector.read().then(function (p) {
            if (p.done) {
              var u = new Uint8Array(llevo);
              var o = 0;
              trozos.forEach(function (t) { u.set(t, o); o += t.length; });
              return u.buffer;
            }
            trozos.push(p.value);
            llevo += p.value.length;
            var pc = Math.min(99, Math.floor(llevo * 100 / total));
            if (pc !== ultimo && pc % 5 === 0) {
              ultimo = pc;
              ponerEstado('Descargando ' + op.sistema + '… ' + pc + ' %');
              avisar('estado', { fase: 'cargando', progreso: pc });
            }
            return leer();
          });
        }
        return leer();
      });
    }

    function arrancar() {
      avisar('estado', { fase: 'cargando', mensaje: op.aviso });
      ponerEstado('Descargando ' + op.sistema + '…');
      return descargarEstado().then(function (buf) {
        estadoLimpio = new Uint8Array(buf);
        var tDescarga = performance.now();
        ponerEstado('Arrancando ' + op.sistema + '…');
        avisar('estado', { fase: 'cargando' });
        return new Promise(function (ok, mal) {
          emu = new root.V86({
            wasm_path: base + 'emulador-0.5.530/v86.wasm',
            bios: { url: base + 'emulador-0.5.530/seabios.bin' },
            initial_state: { buffer: estadoLimpio.slice().buffer },
            memory_size: 96 * 1024 * 1024,
            vga_memory_size: 2 * 1024 * 1024,
            uart1: true,
            autostart: true,
            disable_speaker: true,
            disable_keyboard: true,
            disable_mouse: true
          });
          emu.add_listener('serial0-output-byte', function (b) {
            porPintar.push(b);
            tUltima = performance.now();
            cola = (cola + String.fromCharCode(b)).slice(-40);
            salida += String.fromCharCode(b);
            if (salida.length > 400000) { salida = salida.slice(-200000); desdeEnter = Math.max(0, desdeEnter - 200000); }
            if (b === 10 && !esperando) esperarCalma();
            if (!pintando) { pintando = true; requestAnimationFrame(pintar); }
          });
          emu.add_listener('serial1-output-byte', function (b) {
            if (b === 10) { respuestaAgente(linea1); linea1 = ''; } else if (linea1.length < 1 << 20) linea1 += String.fromCharCode(b);
          });
          emu.add_listener('emulator-ready', function () {
            var tListo = performance.now();
            // Medidas para el prototipo: se ven en la barra del aula y en la consola del navegador.
            var medida = 'descarga ' + ((tDescarga - tInicio) / 1000).toFixed(1) + ' s · arranque ' + ((tListo - tDescarga) / 1000).toFixed(1) + ' s';
            if (root.console) root.console.info('[' + op.nombre + '] ' + medida);
            avisar('barra', { texto: op.barra + ' · ' + medida });
            ok();
          });
          setTimeout(function () { mal(new Error(op.sistema + ' tardó demasiado en arrancar.')); }, 90000);
        });
      });
    }

    // Cada reto empieza desde el estado limpio y repite lo que el alumno ya había escrito.
    function cargarReto(m) {
      generacionActual = (m && Number.isFinite(m.generacion)) ? m.generacion : 0;
      comprobacion = (m && m.comprobar) || null;
      var previo = '';
      if (m && typeof m.codigo === 'string') previo = m.codigo;
      else if (m && m.archivos && typeof m.archivos['comandos.sh'] === 'string') previo = m.archivos['comandos.sh'];
      var gen = generacionActual;

      cargaEnCurso = cargaEnCurso.then(function () { return listaVM; }).then(function () {
        if (gen !== generacionActual) return;
        ponerEstado('Preparando el reto…');
        emu.stop();
        return emu.restore_state(estadoLimpio.slice().buffer).then(function () {
          emu.run();
          term.reset();
          olvidarSalida();
          // El estado guardado trae la hora del día en que se armó: se pone la de ahora.
          return orden('date -s @' + Math.floor(Date.now() / 1000) + ' >/dev/null; stty -F /dev/ttyS0 rows ' + term.rows + ' cols ' + term.cols);
        }).then(function () {
          return op.preparar ? op.preparar(m || {}, vm) : null;
        }).then(function () {
          var lineas = previo.split(/\r?\n/).filter(function (l) { return l.trim() && l.trim()[0] !== '#' && (!op.repetir || op.repetir(l)); }).slice(-MAX_HISTORIAL);
          // Ctrl+L limpia y vuelve a mostrar el indicador; después se repiten los comandos guardados.
          enviarSerie(0, '\x0c' + lineas.map(function (l) { return l + '\r'; }).join(''));
          esperarCalma(true, !lineas.length);
          if (m && m.escenario && !op.preparar) term.write('\r\n(Este reto trae archivos propios que la terminal real todavía no prepara.)\r\n');
          ponerEstado('Lista', 'ok');
          avisar('accion', { texto: 'Limpiar' });
          avisar('estado', { fase: 'listo', capacidades: CAPACIDADES });
          avisar('listo', { capacidades: CAPACIDADES, preparado: true });
          // Solo si ya se estaba en la terminal: quien lee la explicación no pierde su sitio.
          if (document.hasFocus()) term.focus();
        });
      }).catch(function (err) {
        ponerEstado('Error', 'error');
        avisar('estado', { fase: 'error', mensaje: (err && err.message) || 'No se pudo preparar ' + op.sistema + '.' });
      });
    }

    function comprobar() {
      function decir(ok, msg) { avisar('resultado', { aprobado: ok, mensaje: msg, salida: [], linea: null, original: '' }); }
      var id = comprobacion && comprobacion.validador;
      if (!id || !emu) { decir(false, 'La terminal todavía no está lista.'); return; }
      // Si el último comando sigue corriendo, se revisa cuando acabe.
      ocupada.then(function () { return op.validar(id, vm); }).then(function (res) {
        decir(!!res.ok, res.msg || '');
      }).catch(function (err) {
        decir(false, 'No se pudo comprobar: ' + (err && err.message));
      });
    }

    root.addEventListener('message', function (e) {
      if (e.source !== parent) return;
      var m = e.data;
      if (!m || typeof m !== 'object') return;
      if (m.tema === 'claro' || m.tema === 'oscuro') document.documentElement.setAttribute('data-theme', m.tema);
      switch (m.tipo) {
        case 'cargar': cargarReto(m); break;
        case 'comprobar': comprobar(); break;
        case 'ejecutar': avisar('salida', { texto: '', error: null }); break;
        case 'accion': term.clear(); olvidarSalida(); term.focus(); break;
        case 'enfocar': term.focus(); break;
        case 'ping': avisar('listo', { capacidades: CAPACIDADES }); break;
      }
    });

    vm.orden = orden;
    vm.salida = function () { return salida; };
    vm.libre = function () { return ocupada; }; // promesa: la última orden terminó
    vm.ajustar = ajustar;
    vm.enfocar = function () { term.focus(); };
    vm.escribir = function (t) { term.input(t, true); term.focus(); };

    listaVM = arrancar();
    listaVM.catch(function (err) {
      ponerEstado('Error', 'error');
      term.write('\r\nNo se pudo arrancar ' + op.sistema + ': ' + ((err && err.message) || '') + '\r\n');
      avisar('estado', { fase: 'error', mensaje: (err && err.message) || 'No se pudo arrancar ' + op.sistema + '.' });
    });
    avisar('listo', { capacidades: CAPACIDADES });
    return vm;
  }

  root.NexusVM = { crear: crear };
})(typeof globalThis !== 'undefined' ? globalThis : window);
