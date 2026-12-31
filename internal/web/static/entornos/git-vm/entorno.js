// Git de verdad en la máquina Linux del navegador. El reto se siembra desde el mismo escenario que usa el
// simulador (entornos/git) y se revisa con sus mismos validadores: aquí solo cambia de dónde sale el estado.
(function (root) {
  'use strict';

  var Repo = root.GitVMRepo;
  var $ = function (id) { return document.getElementById(id); };
  var taller = $('taller');
  var retoActual = '';
  var estado = null;
  var propuestas = [];
  var elegida = '';

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }
  function junta(padre) {
    Array.prototype.slice.call(arguments, 1).forEach(function (h) { padre.append(h); });
    return padre;
  }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }

  function leer(vm) {
    return vm.orden('/usr/local/sbin/nexus-estado', 20000).then(function (r) { return Repo.leerEstado(r.bytes); });
  }
  function repo() { return estado && estado.remotes.origin ? Repo.nombreRepo(estado.remotes.origin) : ''; }
  // En las órdenes que corren dentro solo entran nombres de rama y de repositorio sin nada raro.
  function seguro(t) { return /^[\p{L}\p{N}_][\p{L}\p{N}_.\/-]*$/u.test(t); }

  // ---------- Ramas, historial y servidor ----------
  var leyendo = 0;
  function actualizar(vm) {
    var mio = ++leyendo;
    return leer(vm).then(function (st) {
      if (mio !== leyendo) return null;
      estado = st;
      pintar();
      var otras = Object.keys(st.servidor).filter(function (r) { return r !== 'main'; });
      if (!otras.length || !st.servidor.main || !seguro(repo())) return [];
      return vm.orden('/usr/local/sbin/nexus-propuestas ' + repo(), 20000).then(function (r) { return Repo.leerPropuestas(r.bytes); });
    }).then(function (p) {
      if (!p || mio !== leyendo) return;
      propuestas = p;
      pintarServidor();
      if (!$('propuesta').hidden) pintarPropuesta();
    }).catch(function (e) {
      if (mio === leyendo && root.console) root.console.warn('[git-vm] ' + e.message);
    });
  }

  function pintar() {
    var lista = $('ramas');
    lista.textContent = '';
    if (!estado.initialized) lista.append(nodo('li', '', 'sin repositorio'));
    Object.keys(estado.branches).concat(Object.keys(estado.remoteBranches)).forEach(function (r) {
      var li = nodo('li', '', (r === estado.head ? '⎇ ' : '') + r);
      li.setAttribute('data-activa', r === estado.head ? 'si' : 'no');
      lista.append(li);
    });
    root.GitGrafo.pintar($('grafo'), $('lista-commits'), estado);
    $('sin-commits').hidden = estado.commits.length > 0;
    var n = estado.commits.length;
    var sin = estado.dirty.length + estado.sinSeguimiento.length + estado.conflicts.length;
    parent.postMessage({ tipo: 'barra', texto: estado.initialized ? '⎇ ' + estado.head + ' · ' + plural(n, 'commit', 'commits') + ' · ' + sin + ' sin preparar' : 'Sin repositorio' }, '*');
  }

  function abiertas() { return propuestas.filter(function (p) { return p.estado === 'abierta'; }); }
  function pintarServidor() {
    var r = repo();
    $('servidor').hidden = !r;
    if (!r) return;
    $('srv-nombre').textContent = 'equipo / ' + r.replace(/\.git$/, '');
    $('srv-ruta').textContent = '/srv/remotos/equipo/' + r;
    var n = abiertas().length;
    $('srv-resumen').textContent = n ? plural(n, 'rama lista', 'ramas listas') + ' para revisión.'
      : Object.keys(estado.servidor).length ? 'Sin ramas por revisar. Sube la tuya con git push.' : 'Todavía está vacío.';
    $('abrir-propuesta').hidden = !propuestas.length;
    $('tab-remoto').textContent = 'Servidor' + (n ? ' (' + n + ')' : '');
  }

  // ---------- Pestañas (flechas, Inicio y Fin) ----------
  function pestanas(barra, alElegir) {
    var botones = Array.prototype.slice.call(barra.querySelectorAll('[role="tab"]'));
    function elegir(b) {
      botones.forEach(function (x) {
        x.setAttribute('aria-selected', x === b ? 'true' : 'false');
        x.tabIndex = x === b ? 0 : -1;
      });
      alElegir(b, botones);
    }
    barra.addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) elegir(b); });
    barra.addEventListener('keydown', function (e) {
      var i = botones.indexOf(document.activeElement);
      var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: botones.length - 1 }[e.key];
      if (i < 0 || n === undefined) return;
      e.preventDefault();
      n = (n + botones.length) % botones.length;
      botones[n].focus();
      elegir(botones[n]);
    });
    return elegir;
  }

  // ---------- La propuesta de cambio, como en GitHub pero sin cuentas ----------
  function tabla(titulo, columnas) {
    var caja = nodo('div', 'tabla');
    caja.tabIndex = 0;
    caja.setAttribute('role', 'region');
    caja.setAttribute('aria-label', titulo);
    var t = nodo('table');
    var fila = nodo('tr');
    columnas.forEach(function (c) { var th = nodo('th', '', c); th.scope = 'col'; fila.append(th); });
    var cuerpo = nodo('tbody');
    junta(caja, junta(t, nodo('caption', '', titulo), junta(nodo('thead'), fila), cuerpo));
    return { caja: caja, cuerpo: cuerpo };
  }
  function archivo(nombre, abierto) {
    var d = nodo('details', 'archivo');
    d.open = abierto;
    var s = nodo('summary', '', nombre);
    d.append(s);
    return { d: d, s: s };
  }
  function cuenta(mas, menos) {
    return junta(nodo('span'), nodo('b', 'suma', '+' + mas), ' ', nodo('b', 'resta', '−' + menos));
  }

  function pintarArchivos(p, panel) {
    p.choques.forEach(function (c, i) {
      var a = archivo(c.archivo, i === 0);
      a.s.append(nodo('span', 'resta', 'Conflicto'));
      var t = tabla('Lo que Git no sabe unir en ' + c.archivo, ['Línea', 'De quién', 'Contenido']);
      var lado = '';
      c.lineas.forEach(function (l, n) {
        var marca = /^(<{7}|={7}|>{7})/.exec(l);
        if (marca) lado = marca[1][0] === '<' ? 'main' : marca[1][0] === '=' ? p.rama : '';
        var tr = nodo('tr');
        tr.setAttribute('data-tipo', marca ? 'tramo' : lado === 'main' ? 'menos' : lado ? 'mas' : 'igual');
        t.cuerpo.append(junta(tr, nodo('td', 'num', n + 1), nodo('td', '', marca ? 'marca' : lado), junta(nodo('td'), nodo('code', '', l))));
      });
      a.d.append(t.caja);
      panel.append(a.d);
    });
    if (p.choques.length) return;
    p.archivos.forEach(function (f, i) {
      var a = archivo(f.nombre, i === 0);
      a.s.append(cuenta(f.mas, f.menos));
      var t = tabla('Cambios de ' + f.nombre + ' (' + p.rama + ' frente a main)', ['Antes', 'Ahora', 'Código']);
      f.lineas.forEach(function (l) {
        var tr = nodo('tr');
        tr.setAttribute('data-tipo', l.tipo);
        t.cuerpo.append(junta(tr, nodo('td', 'num', l.antes || ''), nodo('td', 'num', l.ahora || ''), junta(nodo('td'), nodo('code', '', l.texto))));
      });
      if (!f.lineas.length) t.cuerpo.append(junta(nodo('tr'), nodo('td'), nodo('td'), nodo('td', '', 'Archivo vacío o sin texto que comparar.')));
      a.d.append(t.caja);
      panel.append(a.d);
    });
    if (!p.archivos.length) panel.append(nodo('p', 'nota', 'Esta rama no cambia ningún archivo frente a main.'));
  }

  function pintarPropuesta() {
    var p = propuestas.filter(function (x) { return x.rama === elegida; })[0] || abiertas()[0] || propuestas[0];
    if (!p) { cerrarPropuesta(); return; }
    elegida = p.rama;
    var ramas = $('pr-ramas');
    ramas.textContent = '';
    if (propuestas.length > 1) {
      propuestas.forEach(function (x) {
        var b = nodo('button', 'btn', x.rama);
        b.type = 'button';
        b.setAttribute('aria-pressed', x === p ? 'true' : 'false');
        b.addEventListener('click', function () { elegida = x.rama; $('pr-aviso').hidden = true; pintarPropuesta(); $('pr-titulo').focus(); });
        ramas.append(b);
      });
    }
    var abierta = p.estado === 'abierta';
    var choca = p.choques.length > 0;
    $('pr-titulo').textContent = p.commits.length ? p.commits[0].msg : p.rama;
    $('pr-estado').textContent = !abierta ? 'Unida' : choca ? 'Con conflictos' : 'Abierta';
    $('pr-estado').setAttribute('data-nivel', abierta && choca ? 'error' : 'ok');
    var meta = $('pr-meta');
    meta.textContent = '';
    junta(meta, nodo('code', '', p.rama), ' → ', nodo('code', '', 'main'));
    if (abierta) junta(meta, ' · ' + plural(p.commits.length, 'commit', 'commits') + ' · ', cuenta(p.mas, p.menos), ' líneas');

    $('pr-pestanas').hidden = !abierta;
    ['p-archivos', 'p-charla', 'p-commits'].forEach(function (id) { $(id).textContent = ''; });
    $('pt-archivos').textContent = choca ? 'Conflictos (' + p.choques.length + ')' : 'Archivos (' + p.archivos.length + ')';
    $('pt-commits').textContent = 'Commits (' + p.commits.length + ')';
    $('pr-unir').hidden = !abierta;
    if (!abierta) return;

    pintarArchivos(p, $('p-archivos'));

    var tu = nodo('div', 'charla');
    junta(tu, nodo('strong', '', 'Lo que propones'));
    var ul = nodo('ul');
    p.commits.forEach(function (c) { ul.append(nodo('li', '', c.msg)); });
    tu.append(ul);
    var rev = nodo('div', 'charla');
    junta(rev, nodo('strong', '', 'Revisión de Git'), nodo('p', '', choca
      ? 'main y tu rama cambiaron las mismas líneas en ' + p.choques.map(function (c) { return c.archivo; }).join(', ') + '.'
      : 'No choca con main: se puede unir. Antes, mira la pestaña Archivos como lo haría quien te revisa.'));
    junta($('p-charla'), tu, rev);

    var t = tabla('Commits de ' + p.rama + ' que main no tiene', ['Commit', 'Mensaje', 'Autor']);
    p.commits.forEach(function (c) { t.cuerpo.append(junta(nodo('tr'), junta(nodo('td'), nodo('code', '', c.id)), nodo('td', '', c.msg), nodo('td', '', c.autor))); });
    $('p-commits').append(t.caja);

    var texto = $('pr-unir-texto');
    texto.textContent = '';
    $('unir').hidden = choca;
    if (choca) {
      junta(texto, nodo('strong', '', 'No se puede unir todavía. '), 'Trae main a tu rama, arregla las marcas en la terminal y vuelve a subirla:');
      texto.append(nodo('code', 'pasos', 'git fetch origin\ngit merge origin/main\n# deja cada archivo sin marcas\ngit add .\ngit commit -m "Resuelve conflictos con main"\ngit push'));
    } else junta(texto, nodo('strong', '', 'Sin conflictos con main. '), 'La unión se hace en el servidor.');
  }

  function abrirPropuesta() {
    $('cuerpo').hidden = true;
    $('propuesta').hidden = false;
    $('pr-aviso').hidden = true;
    pintarPropuesta();
    $('pr-titulo').focus();
  }
  function cerrarPropuesta() {
    $('propuesta').hidden = true;
    $('cuerpo').hidden = false;
  }

  // ---------- Montaje ----------
  $('abrir-propuesta').addEventListener('click', abrirPropuesta);
  $('volver').addEventListener('click', function () { cerrarPropuesta(); elegirVista($('tab-terminal')); vm.enfocar(); });
  pestanas($('pr-pestanas'), function (b, todos) {
    todos.forEach(function (x) { $(x.getAttribute('data-panel')).hidden = x !== b; });
  });
  var elegirVista = pestanas(taller.querySelector('.vistas'), function (b) {
    cerrarPropuesta();
    taller.setAttribute('data-vista', b.getAttribute('data-vista'));
    vm.ajustar();
  });

  var dlg = $('dlg-unir');
  $('unir').addEventListener('click', function () {
    $('dlg-titulo').textContent = '¿Unir ' + elegida + ' en main?';
    dlg.showModal();
    $('dlg-no').focus(); // sin «autofocus»: dentro de un marco el navegador lo bloquea
  });
  $('dlg-no').addEventListener('click', function () { dlg.close(); });
  $('dlg-si').addEventListener('click', function () {
    var modo = dlg.querySelector('input:checked').value;
    dlg.close();
    if (!seguro(elegida) || !seguro(repo())) return;
    vm.orden('/usr/local/sbin/nexus-propuestas ' + repo() + ' ' + modo + ' ' + elegida, 20000).then(function (r) {
      return actualizar(vm).then(function () {
        var a = $('pr-aviso');
        a.hidden = false;
        a.setAttribute('data-nivel', r.rc === 0 ? 'ok' : 'error');
        a.textContent = r.rc === 0 ? elegida + ' ya está en main del servidor. Tráela a tu carpeta con git switch main y git pull origin main.'
          : 'No se pudo unir. Vuelve a la terminal, sube tu rama otra vez y prueba de nuevo.';
        $('pr-titulo').focus();
      });
    }).catch(function () {});
  });

  var vm = root.NexusVM.crear({
    nombre: 'git-vm',
    sistema: 'Git',
    barra: 'Git real en Linux',
    aviso: 'Descargando Git y Linux (solo la primera vez)…',
    base: '../linux-vm/',
    estado: 'imagen-git-1.0.0/estado.zst',
    pantalla: $('pantalla'),
    estadoEl: $('vm-estado'),
    atajos: $('atajos'),
    preparar: function (m, maquina) {
      retoActual = (m.comprobar && m.comprobar.validador) || '';
      propuestas = [];
      elegida = '';
      cerrarPropuesta();
      var guion = Repo.sembrar(root.GitSim.create(m.escenario || {}).semilla(), retoActual);
      return maquina.orden('echo ' + btoa(Repo.aBytes(guion)) + ' | base64 -d | sh', 30000).then(function (r) {
        if (r.rc !== 0) throw new Error('No se pudo preparar el repositorio del reto.');
        if (r.out.trim() && root.console) root.console.warn('[git-vm] ' + r.out.trim());
        return actualizar(maquina);
      });
    },
    alCallar: actualizar,
    validar: function (id, maquina) {
      return leer(maquina).then(function (st) { return root.GitComprobar.validarConResultado(id, '', { estado: st }); });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
