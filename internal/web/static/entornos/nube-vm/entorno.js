// Laboratorio de Nube (Etapa 39): la máquina común (linux-vm/maquina.js) con un pipeline, infraestructura y un proxy de verdad
// dentro. Aquí van las pestañas, el tablero y el editor de archivos; lo que se dibuja sale siempre de nexus-estado.
(function (root) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var taller = $('taller');
  var CORTE = 30;
  var estado = null;
  var tema = 'flujo';
  var estrecho = root.matchMedia('(max-width: 719px)');

  // «Texto con `código`» → nodos.
  function conCodigo(destino, texto) {
    destino.textContent = '';
    texto.split('`').forEach(function (t, i) {
      if (!t) return;
      if (i % 2) { var c = document.createElement('code'); c.textContent = t; destino.append(c); } else destino.append(t);
    });
  }
  function avisar(a) {
    a = a || { nivel: 'neutro', titulo: '', texto: '' };
    $('aviso').hidden = !a.titulo;
    $('aviso').setAttribute('data-nivel', a.nivel);
    $('aviso-titulo').textContent = a.titulo;
    conCodigo($('aviso-texto'), a.texto);
    vm.ajustar(); // el aviso le quita o le devuelve sitio a la terminal
  }
  var INICIO = { nivel: 'neutro', titulo: 'Todavía no has escrito nada.', texto: 'Escribe órdenes aquí y cambia archivos en la pestaña Archivos.' };

  // ---------- Tablero ----------
  function pintar() {
    if (!estado) return;
    var t = root.NubeTablero[tema](estado);
    $('tablero-titulo').textContent = t.titulo;
    $('tablero-cuerpo').setAttribute('data-tema', tema);
    $('tablero-cuerpo').replaceChildren.apply($('tablero-cuerpo'), t.nodos);
    var pill = $('tablero-estado');
    pill.hidden = false;
    if (pill.textContent !== t.pill[0]) pill.textContent = t.pill[0];
    pill.setAttribute('data-nivel', t.pill[1]);
    Array.prototype.forEach.call($('temas').children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tema') === tema ? 'true' : 'false'); });
    $('p-artefactos').replaceChildren.apply($('p-artefactos'), root.NubeTablero.artefactos(estado));
    vm.ajustar();
  }
  $('temas').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) { tema = b.getAttribute('data-tema'); pintar(); }
  });
  // Pulsar una etapa escribe la orden que enseña su registro: así también se aprende cuál es.
  $('tablero-cuerpo').addEventListener('click', function (e) {
    var b = e.target.closest('[data-etapa]');
    if (!b) return;
    vm.libre().then(function () {
      elegirVista('terminal');
      vm.escribir('\x15nexus-ci log --etapa ' + b.getAttribute('data-etapa') + '\r');
    });
  });

  var leyendo = 0;
  function actualizar(maquina) {
    var mio = ++leyendo;
    return maquina.orden('/usr/local/bin/nexus-estado', 20000).then(function (r) {
      if (mio !== leyendo) return;
      estado = JSON.parse(r.out);
      pintar();
      listarArchivos();
    }).catch(function (e) { if (mio === leyendo && root.console) root.console.warn('[nube-vm] ' + e.message); });
  }

  // ---------- Archivos ----------
  var texto = $('texto'), cual = $('cual'), nuevo = $('nuevo');
  var NUEVO = '+ Archivo nuevo…';
  var abierto = '';      // el archivo que se está viendo; '' mientras se escribe uno nuevo
  var original = '';     // como estaba en la máquina al abrirlo
  var edicion = 0;       // número del último guardado de este reto
  function sucio() { return texto.value !== original; }
  function decir(t, nivel) { $('archivo-estado').textContent = t; $('archivo-estado').setAttribute('data-nivel', nivel || ''); }
  function numerar() {
    var n = texto.value.split('\n').length, t = '';
    for (var i = 1; i <= n; i++) t += i + '\n';
    $('numeros').textContent = t;
    $('numeros').scrollTop = texto.scrollTop;
  }
  function listarArchivos() {
    var lista = estado.archivos.slice();
    if (abierto && lista.indexOf(abierto) < 0) lista.push(abierto);
    var antes = Array.prototype.map.call(cual.options, function (o) { return o.value; }).join('\n');
    if (antes !== lista.concat(NUEVO).join('\n')) {
      cual.replaceChildren.apply(cual, lista.concat(NUEVO).map(function (a) { var o = document.createElement('option'); o.value = o.textContent = a; return o; }));
    }
    cual.value = abierto || NUEVO;
    // Si una orden de la terminal cambió el archivo, se vuelve a leer, salvo que haya algo escrito sin guardar.
    if (abierto && !sucio()) abrir(abierto);
  }
  function abrir(nombre) {
    abierto = nombre;
    nuevo.hidden = true;
    return vm.orden("cat -- '" + nombre.replace(/'/g, "'\\''") + "' 2>/dev/null").then(function (r) {
      if (abierto !== nombre || (sucio() && texto.getAttribute('data-de') === nombre)) return;
      var t = r.out;
      if (t && t.slice(-1) !== '\n') t += '\n'; // la máquina recorta el último salto de línea
      original = t;
      if (texto.value !== t) texto.value = t;
      texto.setAttribute('data-de', nombre);
      numerar();
    }).catch(function () { decir('No se pudo leer el archivo.', 'error'); });
  }
  cual.addEventListener('change', function () {
    var quiere = cual.value;
    if (sucio() && !root.confirm('Hay cambios sin guardar en ' + (abierto || 'el archivo nuevo') + '. ¿Los descartas?')) { cual.value = abierto || NUEVO; return; }
    decir('');
    if (quiere !== NUEVO) { texto.value = original = ''; abrir(quiere); return; }
    abierto = '';
    texto.value = original = '';
    texto.removeAttribute('data-de');
    nuevo.hidden = false;
    nuevo.value = '';
    numerar();
    nuevo.focus();
  });
  texto.addEventListener('input', function () { numerar(); decir(sucio() ? 'Sin guardar' : ''); });
  texto.addEventListener('scroll', function () { $('numeros').scrollTop = texto.scrollTop; });

  function codificar(t) {
    var b = new TextEncoder().encode(t), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  // Guardar deja el texto en la máquina y teclea la orden que lo pone en su sitio: queda en el historial, así que al volver
  // al reto se repite en su orden, como lo demás.
  function guardar(despues) {
    var nombre = abierto || nuevo.value.trim();
    if (!/^[\w.-]+(\/[\w.-]+)*$/.test(nombre) || /(^|\/)\.\.(\/|$)/.test(nombre)) {
      decir('Escribe un nombre sin espacios, como infra.yml', 'error');
      if (!abierto) nuevo.focus();
      return Promise.resolve(false);
    }
    var t = texto.value;
    if (t && t.slice(-1) !== '\n') t += '\n';
    var n = ++edicion;
    decir('Guardando…');
    return vm.libre().then(function () {
      return vm.orden('echo ' + codificar(t) + ' | base64 -d > /var/lib/nexus/ediciones/' + n);
    }).then(function (r) {
      if (r.rc !== 0) throw new Error(r.out);
      abierto = nombre;
      nuevo.hidden = true;
      original = t;
      texto.value = t;
      texto.setAttribute('data-de', nombre);
      var enfocado = document.activeElement;
      vm.escribir('\x15nexus-guardar ' + nombre + ' ' + n + '\r');
      if (!despues && enfocado) enfocado.focus();
      decir('✓ ' + nombre + ' guardado', 'ok');
      if (despues) return vm.libre().then(function () { elegirVista('terminal'); vm.escribir(despues + '\r'); });
    }).catch(function () { decir('No se pudo guardar. Inténtalo otra vez.', 'error'); });
  }
  $('guardar').addEventListener('click', function () { guardar(); });
  $('guardar-correr').addEventListener('click', function () { guardar('nexus-ci run'); });
  root.NexusTeclas.poner(texto, { correr: function () { guardar('nexus-ci run'); } });

  // ---------- Pestañas (flechas, Inicio y Fin) ----------
  var pestanas = Array.prototype.slice.call(taller.querySelectorAll('[role="tab"]'));
  // En ancho, el tablero siempre está a la vista y no es una pestaña. Se recuerda lo que se eligió: al girar el teléfono y
  // volver, sigue ahí.
  var elegida = 'terminal';
  function elegirVista(v) {
    elegida = v;
    if (v === 'tablero' && !estrecho.matches) v = 'terminal';
    taller.setAttribute('data-vista', v);
    pestanas.forEach(function (x) {
      var si = x.getAttribute('data-vista') === v;
      x.setAttribute('aria-selected', si ? 'true' : 'false');
      x.tabIndex = si ? 0 : -1;
    });
    ['terminal', 'archivos', 'artefactos'].forEach(function (n) { $('p-' + n).hidden = n !== v; });
    if (v === 'terminal') vm.ajustar();
    if (v === 'archivos') numerar();
  }
  var barra = taller.querySelector('.vistas');
  barra.addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) elegirVista(b.getAttribute('data-vista')); });
  barra.addEventListener('keydown', function (e) {
    var ver = pestanas.filter(function (x) { return x.offsetParent; });
    var i = ver.indexOf(document.activeElement);
    var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ver.length - 1 }[e.key];
    if (i < 0 || n === undefined) return;
    e.preventDefault();
    n = (n + ver.length) % ver.length;
    ver[n].focus();
    elegirVista(ver[n].getAttribute('data-vista'));
  });
  estrecho.addEventListener('change', function () { elegirVista(elegida); });

  // Qué tablero ayuda en cada nivel, y qué archivo se abre primero.
  function temaDe(id) { var n = Number((/^NUBE-(\d+)\./.exec(id) || [])[1]); return n === 5 || n === 6 || /^NUBE-10\.3/.test(id) ? 'infra' : n === 7 || n === 8 || n === 9 || /^NUBE-10\.4/.test(id) ? 'trafico' : 'flujo'; }

  // Las órdenes que solo miran no hacen falta al volver a un reto.
  function repetir(l) {
    if (/>/.test(l)) return true;
    if (/secreto\s+poner\s+\S+\s*$/.test(l)) return false; // preguntaría el valor
    return !/^\s*(sudo\s+)?(cat|ls|head|tail|less|more|jq|curl|git\s+(log|status|diff|show)|nexus-slo|nexus-ci\s+(log|lista|validar|revisar)|nexus-iac\s+plan|nexus-servicio\s+lista|nexus-proxy\s+(status|historia))\b/.test(l);
  }

  var vm = root.NexusVM.crear({
    nombre: 'nube-vm',
    sistema: 'el laboratorio',
    barra: 'Linux real con Git y Go',
    aviso: 'Descargando el laboratorio de Nube (solo la primera vez)…',
    base: '../linux-vm/',
    estado: 'imagen-1.0.0/estado.zst',
    pantalla: $('pantalla'),
    estadoEl: $('vm-estado'),
    atajos: $('atajos'),
    corte: CORTE,
    repetir: repetir,
    // Lo guardado en Archivos viaja con el borrador: «#archivo N contenido».
    adjuntos: 'cd /var/lib/nexus/ediciones && for f in *; do [ -f "$f" ] && echo "#archivo $f $(gzip -c "$f" | base64 | tr -d "\\n")"; done',
    preparar: function (m, maquina) {
      var id = (m.comprobar && m.comprobar.validador) || '';
      var escena = (m.escenario && m.escenario.escena) || 'base';
      var previo = typeof m.codigo === 'string' ? m.codigo : (m.archivos && m.archivos['comandos.sh']) || '';
      tema = temaDe(id);
      abierto = tema === 'infra' ? 'infra.yml' : '.nexus-ci.yml';
      texto.value = original = '';
      decir('');
      edicion = 0;
      elegirVista('terminal');
      return maquina.orden('echo ' + btoa(unescape(encodeURIComponent(root.NubeEscenas.guion(escena)))) + ' | base64 -d | sh', 60000).then(function (r) {
        if (r.rc !== 0) throw new Error('No se pudo preparar el reto.');
        return previo.split('\n').reduce(function (antes, l) {
          var p = /^#archivo (\d+) ([A-Za-z0-9+\/=]+)$/.exec(l);
          if (!p) return antes;
          edicion = Math.max(edicion, Number(p[1]));
          return antes.then(function () { return maquina.orden('echo ' + p[2] + ' | base64 -d | gunzip > /var/lib/nexus/ediciones/' + p[1]); });
        }, Promise.resolve());
      }).then(function () {
        avisar(INICIO);
        return actualizar(maquina).then(function () {
          if (estado && estado.archivos.indexOf(abierto) < 0) { abierto = ''; nuevo.hidden = false; nuevo.value = tema === 'infra' ? 'infra.yml' : ''; listarArchivos(); }
        });
      });
    },
    alCallar: function (maquina, turno) {
      // La terminal llega byte a byte: las tildes se arman aquí.
      var t = turno.texto;
      try { t = decodeURIComponent(escape(t)); } catch (e) { /* se cortó a media letra */ }
      if (!turno.alAbrir) avisar(root.NubeAvisos.aviso(t, turno.cortada)); // al abrir se queda cómo empezar
      return actualizar(maquina);
    },
    validar: function (id, maquina) {
      return root.NubeComprobar.validar(id, { orden: maquina.orden }).then(function (r) { actualizar(maquina); return r; });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
