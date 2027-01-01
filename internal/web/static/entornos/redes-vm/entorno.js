// Laboratorio de Redes (Etapa 38): la máquina común (linux-vm/maquina.js) con cuatro equipos dentro. Aquí se dibuja
// el mapa, las rutas, las reglas y los paquetes, siempre a partir de lo que dice la máquina.
(function (root) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var SVG = 'http://www.w3.org/2000/svg';
  var taller = $('taller');
  var LINEA = ['casa', 'router', 'internet', 'web'];
  // Qué cables hay en cada red: equipo, interfaz, equipo, interfaz.
  var CABLES = [
    ['casa', 'eth0', 'router', 'eth0'], ['router', 'eth1', 'internet', 'eth0'], ['internet', 'eth1', 'web', 'eth0'],
    ['pc1', 'eth0', 'switch', 'p1'], ['pc2', 'eth0', 'switch', 'p2'], ['pc3', 'eth0', 'switch', 'p3'], ['pc1', 'eth0', 'pc2', 'eth0']
  ];
  var CORTE = 15;
  var mapa = {};
  var elegido = '';
  var paquetes = [];
  var abierto = 0;
  var estrecho = root.matchMedia('(max-width: 719px)');

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }
  function trazo(etiqueta, datos, texto) {
    var n = document.createElementNS(SVG, etiqueta);
    Object.keys(datos).forEach(function (k) { n.setAttribute(k, datos[k]); });
    if (texto !== undefined) n.textContent = texto;
    return n;
  }
  function junta(padre) {
    Array.prototype.slice.call(arguments, 1).forEach(function (h) { padre.append(h); });
    return padre;
  }
  // «Texto con `código`» → nodos.
  function conCodigo(destino, texto) {
    destino.textContent = '';
    texto.split('`').forEach(function (t, i) { if (t) destino.append(i % 2 ? nodo('code', '', t) : t); });
  }

  // ---------- Mapa ----------
  function equipos() {
    var todos = Object.keys(mapa);
    var orden = LINEA.concat(['pc1', 'pc2', 'pc3', 'switch']);
    return todos.sort(function (a, b) {
      var x = orden.indexOf(a), y = orden.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : 1);
    });
  }
  // En los retos con equipos sueltos, la red principal está de fondo y no hace falta verla.
  function visibles() {
    var todos = equipos();
    var sueltos = todos.filter(function (e) { return LINEA.indexOf(e) < 0; });
    return sueltos.some(function (e) { return /^pc\d$/.test(e); }) ? sueltos : todos;
  }
  function interfaz(equipo, nombre) {
    return (mapa[equipo] ? mapa[equipo].interfaces : []).filter(function (i) { return i.nombre === nombre; })[0];
  }
  function ipv4(equipo) {
    return [].concat.apply([], mapa[equipo].interfaces.map(function (i) { return i.dirs; })).filter(function (d) { return d.indexOf(':') < 0; });
  }
  function hacia(equipo, destino) {
    return mapa[equipo] && mapa[equipo].rutas.some(function (r) { return r.destino === destino || r.destino === 'default'; });
  }
  // Cómo vuelve la respuesta de web a casa: 'nat', 'rutas' o '' si no puede.
  function vuelta() {
    if (RedesMapa.conNat(mapa)) return 'nat';
    return hacia('web', '10.10.0.0/24') && hacia('internet', '10.10.0.0/24') ? 'rutas' : '';
  }
  function completa() {
    return LINEA.every(function (e) { return mapa[e]; }) && ipv4('casa').length > 0 && ipv4('web').length > 0;
  }
  function papel(e) {
    if (e === 'router' || e === 'internet') {
      if (!mapa[e].reenvia) return ['No reenvía', 'aviso'];
      if (e === 'internet') return ['Reenvía', ''];
      return RedesMapa.conNat(mapa) ? ['NAT activo', 'ok'] : ['Sin NAT', 'aviso'];
    }
    return [{ casa: 'Red privada', web: 'HTTP :80 · :443' }[e] || '', ''];
  }

  function dibujar() {
    var svg = $('dibujo');
    svg.textContent = '';
    var lista = visibles();
    var fila = !estrecho.matches && lista.length === 4 && lista[3] === 'web';
    var sitio = {};
    var ANCHO = 190, ALTO = 84;
    var dosFilas = lista.length > 2 && !fila;
    lista.forEach(function (e, i) {
      // Cuatro en línea, o en dos filas en redondo: casa y router arriba, web e internet abajo.
      var col = fila ? i : i % 2;
      if (!fila && lista[3] === 'web' && i > 1) col = 1 - col;
      sitio[e] = { x: fila ? 10 + i * 243 : 10 + col * 250, y: fila ? 8 : 8 + Math.floor(i / 2) * 118 };
    });
    svg.setAttribute('class', fila ? '' : 'rejilla');
    svg.setAttribute('viewBox', '0 0 ' + (fila ? 939 : 460) + ' ' + (dosFilas ? 218 : 100));
    var faltan = [];
    var v = completa() && lista[0] === 'casa' ? vuelta() : null;
    CABLES.forEach(function (c) {
      var a = sitio[c[0]], b = sitio[c[2]];
      var ia = interfaz(c[0], c[1]), ib = interfaz(c[2], c[3]);
      if (!a || !b || !ia || !ib || (c[2] === 'pc2' && sitio.switch)) return;
      var bien = ia.estado === 'UP' && ib.estado === 'UP';
      var p = [a.x + ANCHO / 2, a.y + ALTO / 2, b.x + ANCHO / 2, b.y + ALTO / 2];
      var baja = p[0] === p[2];
      // Dos líneas: la ida y la vuelta. Si la respuesta no sabe volver, la de vuelta se corta junto a router.
      [[-7, bien], [7, bien && v !== '']].forEach(function (l) {
        var dx = baja ? l[0] : 0, dy = baja ? 0 : l[0];
        svg.append(trazo('line', { x1: p[0] + dx, y1: p[1] + dy, x2: p[2] + dx, y2: p[3] + dy, 'data-nivel': l[1] ? 'ok' : 'error' }));
        if (!l[1] && (bien ? c[0] === 'router' : l[0] > 0)) svg.append(trazo('text', { x: (p[0] + p[2]) / 2 + dx, y: (p[1] + p[3]) / 2 + dy + 5, class: 'corte' }, '✕'));
      });
      if (!bien) faltan.push(c[0] + ' con ' + c[2]);
    });
    lista.forEach(function (e) {
      var s = sitio[e], m = s.x + ANCHO / 2;
      var g = trazo('g', { class: e === elegido ? 'elegido' : '' });
      g.append(trazo('rect', { x: s.x, y: s.y, width: ANCHO, height: ALTO, rx: 12 }));
      g.append(trazo('text', { x: m, y: s.y + 21, class: 'nombre' }, e));
      var dirs = ipv4(e).slice(0, 2);
      dirs.forEach(function (d, i) { g.append(trazo('text', { x: m, y: s.y + 39 + i * 15, class: 'ip' }, d)); });
      if (!dirs.length && e !== 'switch') g.append(trazo('text', { x: m, y: s.y + 41, class: 'papel' }, 'Sin dirección'));
      var q = papel(e);
      if (q[0]) g.append(trazo('text', { x: m, y: s.y + 74, class: 'papel', 'data-nivel': q[1] }, q[0]));
      svg.append(g);
    });
    svg.setAttribute('aria-label', !lista.length ? 'Todavía no hay equipos.' : lista.map(function (e) {
      return [e, ipv4(e).join(' y ') || 'sin dirección', papel(e)[0]].filter(Boolean).join(', ');
    }).join('. ') + (faltan.length ? '. Enlace apagado: ' + faltan.join(', ') : '') + '.');

    var pill = $('mapa-estado');
    pill.hidden = v === null && lista.length > 0 && !faltan.length;
    var texto = !lista.length ? ['Sin equipos todavía', ''] : faltan.length ? ['✕ Enlace apagado: ' + faltan.join(', '), 'error']
      : v === 'nat' ? ['✓ NAT activo en router', 'ok'] : v === 'rutas' ? ['✓ web sabe volver por rutas', 'ok'] : ['✕ Sin NAT: la respuesta no vuelve a casa', 'error'];
    if (pill.textContent !== texto[0]) pill.textContent = texto[0];
    pill.setAttribute('data-nivel', texto[1]);
  }

  function pintarBotones() {
    var caja = $('inspeccionar');
    var lista = visibles();
    if (lista.indexOf(elegido) < 0) elegido = '';
    var antes = Array.prototype.map.call(caja.children, function (b) { return b.getAttribute('data-equipo'); }).join();
    if (antes !== [''].concat(lista).join() || !caja.children.length) {
      caja.textContent = '';
      (lista.length ? [''].concat(lista) : []).forEach(function (e) {
        var b = nodo('button', '', e || 'Todos');
        b.type = 'button';
        b.setAttribute('data-equipo', e);
        caja.append(b);
      });
    }
    Array.prototype.forEach.call(caja.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-equipo') === elegido ? 'true' : 'false'); });
  }

  // ---------- Tablas ----------
  function tabla(titulo, columnas, filas) {
    var caja = nodo('div', 'tabla');
    caja.tabIndex = 0;
    caja.setAttribute('role', 'region');
    caja.setAttribute('aria-label', titulo);
    var cab = nodo('tr');
    columnas.forEach(function (c) { var th = nodo('th', '', c); th.scope = 'col'; cab.append(th); });
    var cuerpo = nodo('tbody');
    filas.forEach(function (f) {
      var tr = nodo('tr');
      f.forEach(function (d, i) {
        var n = nodo(i ? 'td' : 'th', i ? 'mono' : '');
        if (!i) n.scope = 'row';
        n.append(d);
        tr.append(n);
      });
      cuerpo.append(tr);
    });
    return junta(caja, junta(nodo('table'), nodo('caption', '', titulo), junta(nodo('thead'), cab), cuerpo));
  }

  function pintarRutas() {
    var p = $('p-rutas');
    p.textContent = '';
    var lista = elegido ? [elegido] : visibles();
    if (!lista.length) { p.append(nodo('p', 'nota', 'Todavía no hay equipos. Créalos en la terminal con sudo ip netns add.')); return; }
    var de = elegido ? ' de ' + elegido : '';
    var dirs = [], rutas = [];
    lista.forEach(function (e) {
      mapa[e].interfaces.forEach(function (i) { dirs.push([e, i.nombre, { UP: 'Encendida', DOWN: 'Apagada', LOWERLAYERDOWN: 'Sin nadie en la otra punta', UNKNOWN: 'Encendida' }[i.estado] || i.estado, i.dirs.join('  ') || 'sin dirección']); });
      mapa[e].rutas.forEach(function (r) { rutas.push([e, r.destino === 'default' ? 'default (todo lo demás)' : r.destino, r.via ? 'via ' + r.via : 'mismo cable', r.interfaz]); });
    });
    p.append(tabla('Interfaces y direcciones' + de, ['Equipo', 'Interfaz', 'Estado', 'Direcciones'], dirs));
    p.append(rutas.length ? tabla('Tabla de rutas' + de, ['Equipo', 'Destino', 'Puerta', 'Interfaz'], rutas) : nodo('p', 'nota', 'Ninguna ruta todavía.'));
  }

  function pintarReglas() {
    var p = $('p-reglas');
    p.textContent = '';
    var r = mapa.router;
    if (!r || !r.nat) { p.append(nodo('p', 'nota', 'Aquí salen las reglas de iptables del equipo router, cuando exista.')); return; }
    function filas(x) { return x.reglas.map(function (g) { return [g.paquetes, g.bytes, g.accion, g.proto + (g.mas ? ' ' + g.mas : ''), g.origen.replace('0.0.0.0/0', 'cualquiera'), g.entra + ' → ' + g.sale]; }); }
    var col = ['Paquetes', 'Bytes', 'Acción', 'Qué', 'Origen', 'Entra → sale'];
    p.append(r.nat.reglas.length ? tabla('NAT al salir (POSTROUTING) en router', col, filas(r.nat)) : nodo('p', 'nota', 'NAT (POSTROUTING): ninguna regla. Los paquetes de casa salen con su dirección privada.'));
    p.append(r.filtro.reglas.length ? tabla('Cortafuegos (FORWARD) en router. Por defecto: ' + r.filtro.politica, col, filas(r.filtro))
      : nodo('p', 'nota', 'Cortafuegos (FORWARD): ninguna regla. Por defecto: ' + r.filtro.politica + (r.filtro.politica === 'ACCEPT' ? ', pasa todo.' : ', no pasa nada.')));
    p.append(nodo('p', 'nota', 'En NAT solo cuenta el primer paquete de cada conexión. Una regla con 0 paquetes existe, pero todavía no ha coincidido con nada.'));
  }

  function extremo(x) { return x.ip + (x.puerto ? (x.ip.indexOf(':') < 0 ? ':' : ' puerto ') + x.puerto : ''); }
  // Qué se puede afirmar mirando solo ese paquete.
  function explicar(p) {
    var frases = {
      SYN: 'Alguien pide empezar una conexión.', 'SYN-ACK': 'El otro lado acepta la conexión.', ACK: 'Confirma que recibió lo anterior.',
      FIN: 'Se despide: no tiene más que mandar.', RST: 'Corta de golpe: ahí no hay nadie o no se quiere hablar.',
      'ping: pregunta': 'Un ping: pregunta si el otro está ahí.', 'ping: respuesta': 'La respuesta a un ping: la vuelta funciona.',
      'Pregunta DNS': 'Pregunta por un nombre.', 'Respuesta DNS': 'El servidor de nombres contesta.'
    };
    var t = frases[p.paso] || (p.protocolo === 'HTTP / TCP' ? (/^\d/.test(p.paso) ? 'La respuesta del servidor web, con su código.' : 'La petición que hace el cliente.') : 'Lleva datos.');
    if (p.origen.ip === '198.51.100.2') t += ' Sale con la dirección de router: el NAT ya ocurrió.';
    else if (p.destino.ip === '198.51.100.2') t += ' Vuelve hacia router, que lo traducirá para casa.';
    else if (p.origen.ip === '10.10.0.2') t += ' Lleva la dirección privada de casa: todavía no pasó por el NAT.';
    return t;
  }
  function pintarPaquetes() {
    var p = $('p-paquetes');
    $('tab-paquetes').textContent = 'Paquetes' + (paquetes.length ? ' (' + paquetes.length + ')' : '');
    p.textContent = '';
    if (!paquetes.length) {
      var n = nodo('p', 'nota');
      conCodigo(n, "Aquí verás uno por uno los paquetes que `tcpdump` enseñe en la terminal. Usa un filtro, como `'tcp port 80'`: sin él, los avisos entre vecinos de IPv6 esconden lo que buscas.");
      p.append(n);
      return;
    }
    if (abierto >= paquetes.length) abierto = 0;
    var t = tabla('Paquetes que capturó tcpdump', ['#', 'Origen', 'Destino', 'Paso', 'Ver'], paquetes.map(function (x, i) {
      var b = nodo('button', 'ver', i === abierto ? 'Abierto' : 'Ver');
      b.type = 'button';
      b.setAttribute('data-paquete', i);
      b.setAttribute('aria-pressed', i === abierto ? 'true' : 'false');
      b.setAttribute('aria-label', (i === abierto ? 'Abierto: paquete ' : 'Ver el paquete ') + (i + 1));
      return [String(i + 1), extremo(x.origen), extremo(x.destino), x.paso, b];
    }));
    var x = paquetes[abierto];
    var dl = nodo('dl');
    [['Hora', x.hora], ['Protocolo', x.protocolo], ['Origen', extremo(x.origen)], ['Destino', extremo(x.destino)], ['Banderas', x.banderas ? '[' + x.banderas + '] ' + x.paso : '']].forEach(function (d) {
      if (d[1]) junta(dl, nodo('dt', '', d[0]), nodo('dd', 'mono', d[1]));
    });
    var f = junta(nodo('section', 'ficha'), nodo('h3', '', 'Paquete ' + (abierto + 1)), dl, nodo('p', '', explicar(x)));
    f.setAttribute('aria-live', 'polite');
    p.append(junta(nodo('div', 'captura'), t, f));
  }

  // ---------- Avisos bajo la terminal ----------
  function avisar(a) {
    a = a || { nivel: 'neutro', titulo: '', texto: '' };
    $('aviso').hidden = !a.titulo;
    $('aviso').setAttribute('data-nivel', a.nivel);
    $('aviso-titulo').textContent = a.titulo;
    conCodigo($('aviso-texto'), a.texto);
    vm.ajustar(); // el aviso le quita o le devuelve sitio a la terminal
  }
  var INICIO = { nivel: 'neutro', titulo: 'Todavía no has escrito nada.', texto: 'Las órdenes van así: `sudo ip netns exec casa` y lo que quieras correr en ese equipo.' };

  // Linux tarda hasta un segundo en decir que un cable recién encendido ya funciona. Si alguno sale apagado, se mira una vez más.
  var leyendo = 0;
  function cableApagado() {
    return CABLES.some(function (c) {
      var ia = interfaz(c[0], c[1]), ib = interfaz(c[2], c[3]);
      return ia && ib && (ia.estado !== 'UP' || ib.estado !== 'UP');
    });
  }
  function actualizar(maquina, otraVez) {
    var mio = ++leyendo;
    return maquina.orden('/usr/local/sbin/nexus-mapa', 20000).then(function (r) {
      if (mio !== leyendo) return;
      mapa = RedesMapa.leer(r.out);
      pintarBotones();
      dibujar();
      pintarRutas();
      pintarReglas();
      if (!otraVez && cableApagado()) setTimeout(function () { if (mio === leyendo) actualizar(maquina, true); }, 1200);
    }).catch(function (e) { if (mio === leyendo && root.console) root.console.warn('[redes-vm] ' + e.message); });
  }

  // ---------- Pestañas (flechas, Inicio y Fin) ----------
  var pestanas = Array.prototype.slice.call(taller.querySelectorAll('[role="tab"]'));
  // En ancho, el mapa siempre está a la vista y no es una pestaña. Se recuerda lo que se eligió: al girar el teléfono y
  // volver, sigue ahí.
  var elegida = 'terminal';
  function elegirVista(v) {
    elegida = v;
    if (v === 'mapa' && !estrecho.matches) v = 'terminal';
    taller.setAttribute('data-vista', v);
    pestanas.forEach(function (x) {
      var si = x.getAttribute('data-vista') === v;
      x.setAttribute('aria-selected', si ? 'true' : 'false');
      x.tabIndex = si ? 0 : -1;
    });
    ['terminal', 'rutas', 'reglas', 'paquetes'].forEach(function (n) { $('p-' + n).hidden = n !== v; });
    if (v === 'terminal') vm.ajustar();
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
  estrecho.addEventListener('change', function () { elegirVista(elegida); dibujar(); });

  $('inspeccionar').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    elegido = b.getAttribute('data-equipo');
    pintarBotones();
    dibujar();
    pintarRutas();
    if (elegido) elegirVista('rutas');
  });
  $('p-paquetes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-paquete]');
    if (!b) return;
    abierto = Number(b.getAttribute('data-paquete'));
    pintarPaquetes();
    $('p-paquetes').querySelector('[data-paquete="' + abierto + '"]').focus();
  });

  var vm = root.NexusVM.crear({
    nombre: 'redes-vm',
    sistema: 'el laboratorio',
    barra: '4 equipos en Linux real',
    aviso: 'Descargando el laboratorio de Redes (solo la primera vez)…',
    base: '../linux-vm/',
    estado: 'imagen-1.0.0/estado.zst',
    pantalla: $('pantalla'),
    estadoEl: $('vm-estado'),
    atajos: $('atajos'),
    corte: CORTE,
    // Al volver a un reto se repiten las órdenes que cambian algo. Las que solo miran tardan y ya no hacen falta.
    repetir: function (l) { return />|\s-w\s/.test(l) || !/\b(ping|traceroute|tcpdump|curl|nc|nslookup|s_client|sleep)\b/.test(l); },
    preparar: function (m, maquina) {
      var escena = (m.escenario && m.escenario.escena) || 'base';
      elegido = '';
      elegirVista('terminal');
      return maquina.orden('echo ' + btoa(root.RedesEscenas.guion(escena)) + ' | base64 -d | sh', 30000).then(function (r) {
        if (r.rc !== 0) throw new Error('No se pudo preparar la red del reto.');
        avisar(INICIO);
        return actualizar(maquina);
      });
    },
    alLimpiar: function () { paquetes = []; abierto = 0; pintarPaquetes(); },
    alCallar: function (maquina, turno) {
      if (!turno.alAbrir) avisar(root.RedesCaptura.aviso(turno.texto, turno.cortada)); // al abrir se queda cómo empezar
      var nuevos = root.RedesCaptura.paquetes(maquina.salida());
      if (nuevos.length !== paquetes.length) { paquetes = nuevos; pintarPaquetes(); }
      return actualizar(maquina);
    },
    validar: function (id, maquina) {
      return root.RedesComprobar.validar(id, { orden: maquina.orden, paquetes: function () { return root.RedesCaptura.paquetes(maquina.salida()); } })
        .then(function (r) { actualizar(maquina); return r; });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
