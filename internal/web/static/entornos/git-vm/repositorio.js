// Puente entre el Git real de la máquina y lo que ya sabe la práctica de Git (entornos/git):
//   sembrar(semilla)     → guion de sh que recrea el escenario de un reto en ~/proyecto y en el servidor remoto
//   leerEstado(bytes)    → la salida de nexus-estado con la misma forma que GitSim.estado(), para usar los mismos validadores
//   leerPropuestas(bytes)→ la salida de nexus-propuestas: ramas publicadas, commits, diferencias y choques
(function (root) {
  'use strict';

  var PROYECTO = '/home/alumno/proyecto';
  var REMOTOS = '/srv/remotos/equipo/';
  var FECHA = 1767225600; // fija: el mismo escenario da siempre los mismos identificadores

  var codificador = new TextEncoder();
  var decodificador = new TextDecoder();
  function aBytes(t) { return Array.from(codificador.encode(t), function (b) { return String.fromCharCode(b); }).join(''); }
  function aTexto(b) { return decodificador.decode(Uint8Array.from(b, function (c) { return c.charCodeAt(0); })); }
  function comillas(t) { return "'" + String(t).replace(/'/g, "'\\''") + "'"; }
  function mapa() { return Object.create(null); }
  function nombreRepo(url) { return String(url || '').replace(/^.*\//, '').replace(/\.git$/, '') + '.git'; }

  // ---------- Del escenario a la máquina ----------

  function datos(t) { return 'data ' + codificador.encode(t).length + '\n' + t + '\n'; }

  // Flujo para «git fast-import»: cada commit queda además como refs/cN, para que «c3» funcione como en la guía.
  function flujo(commits, refs) {
    var marca = mapa();
    var out = commits.map(function (c, i) {
      marca[c.id] = ':' + (i + 1);
      var quien = ' <estudiante@nexus.dev> ' + (FECHA + i * 3600) + ' +0000\n';
      return 'commit refs/' + c.id + '\nmark :' + (i + 1) + '\nauthor Estudiante' + quien + 'committer Estudiante' + quien + datos(c.msg + '\n') +
        (c.parent ? 'from ' + marca[c.parent] + '\n' : '') + (c.parent2 ? 'merge ' + marca[c.parent2] + '\n' : '') + 'deleteall\n' +
        Object.keys(c.files).map(function (f) { return 'M 100644 inline ' + f + '\n' + datos(c.files[f]); }).join('') + '\n';
    });
    Object.keys(refs).forEach(function (r) { if (marca[refs[r]]) out.push('reset ' + r + '\nfrom ' + marca[refs[r]] + '\n\n'); });
    return out.join('');
  }
  function importar(git, commits, refs) {
    return commits.length ? git + " fast-import --quiet --force <<'NEXUS_FIN'\n" + flujo(commits, refs) + 'NEXUS_FIN' : ':';
  }
  function escribir(f, t) {
    var carpeta = f.indexOf('/') > 0 ? 'mkdir -p ' + comillas(f.replace(/\/[^/]*$/, '')) + '; ' : '';
    return carpeta + 'echo ' + btoa(aBytes(t)) + ' | base64 -d > ' + comillas(f);
  }

  // Commits a los que se llega desde esas puntas, en el orden en que se crearon.
  function desde(commits, puntas) {
    var por = mapa();
    commits.forEach(function (c) { por[c.id] = c; });
    var vistos = mapa();
    var cola = puntas.slice();
    while (cola.length) {
      var c = por[cola.pop()];
      if (!c || vistos[c.id]) continue;
      vistos[c.id] = true;
      cola.push(c.parent, c.parent2);
    }
    return commits.filter(function (x) { return vistos[x.id]; });
  }
  function valores(o) { return Object.keys(o).map(function (k) { return o[k]; }); }

  function sembrar(s, id) {
    var g = '/usr/bin/git';
    var l = ['export HOME=/root', 'cd ' + PROYECTO + ' || exit 1',
      'find . -mindepth 1 -maxdepth 1 -exec rm -rf {} +', 'rm -rf ' + REMOTOS + '*', ': > /var/lib/nexus/ordenes'];

    // El servidor siempre tiene los dos repositorios de la guía, aunque el reto todavía no lo haya conectado.
    var delReto = s.remotes.origin ? nombreRepo(s.remotes.origin) : '';
    ['demo.git', 'tienda.git', delReto].filter(function (r, i, t) { return /^[\w.-]+$/.test(r) && t.indexOf(r) === i; }).forEach(function (r) {
      l.push(g + ' init -q --bare ' + REMOTOS + r);
      if (r !== delReto) return;
      // main ya está en el servidor, salvo en el reto que enseña a publicarla por primera vez.
      var main = s.servidor['origin/main'] || s.remoteBranches['origin/main'] || (id === 'GIT-7.3.1' ? null : s.branches.main);
      if (!main) return;
      l.push(importar(g + ' --git-dir=' + REMOTOS + r, desde(s.commits, [main]), { 'refs/heads/main': main }));
      l.push('rm -f ' + REMOTOS + r + '/refs/c[0-9]*');
    });

    if (s.initialized) {
      var refs = mapa();
      Object.keys(s.branches).forEach(function (r) { refs['refs/heads/' + r] = s.branches[r]; });
      Object.keys(s.tags).forEach(function (r) { refs['refs/tags/' + r] = s.tags[r]; });
      Object.keys(s.remoteBranches).forEach(function (r) { refs['refs/remotes/' + r] = s.remoteBranches[r]; });
      l.push(g + ' init -q');
      l.push(importar(g, desde(s.commits, valores(refs)), refs));
      l.push(g + ' symbolic-ref HEAD ' + comillas('refs/heads/' + s.head));
      Object.keys(s.remotes).forEach(function (r) { l.push(g + ' remote add ' + comillas(r) + ' ' + comillas(s.remotes[r])); });
      Object.keys(s.sigue).forEach(function (r) {
        l.push(g + ' config ' + comillas('branch.' + r + '.remote') + ' origin; ' + g + ' config ' + comillas('branch.' + r + '.merge') + ' ' + comillas('refs/heads/' + s.sigue[r].replace(/^origin\//, '')));
      });
      var punta = s.commits.filter(function (c) { return c.id === s.branches[s.head]; })[0];
      var base = punta ? punta.files : mapa();
      if (punta) l.push(g + ' reset -q --hard');
      s.stashes.forEach(function (x) {
        Object.keys(x.files).forEach(function (f) { if (x.files[f] !== base[f]) l.push(escribir(f, x.files[f])); });
        l.push(g + ' stash push -q -u -m ' + comillas(x.msg));
      });
      if (s.fusion) {
        var otra = Object.keys(s.branches).filter(function (r) { return s.branches[r] === s.fusion.id; })[0];
        l.push(g + ' merge -q ' + comillas(otra) + ' >/dev/null 2>&1');
      } else {
        Object.keys(s.index).forEach(function (f) { if (s.index[f] !== base[f]) l.push(escribir(f, s.index[f]) + '; ' + g + ' add ' + comillas(f)); });
      }
      cambios(s.fusion ? null : s.index);
    } else cambios(mapa());

    function cambios(indice) {
      if (!indice) return;
      Object.keys(s.working).forEach(function (f) { if (s.working[f] !== indice[f]) l.push(escribir(f, s.working[f])); });
      Object.keys(indice).forEach(function (f) { if (!(f in s.working)) l.push('rm -f ' + comillas(f)); });
    }
    l.push('chown -R alumno:alumno ' + PROYECTO + ' ' + REMOTOS + ' /var/lib/nexus');
    return l.join('\n') + '\n';
  }

  // ---------- De la máquina a la página ----------

  function leerEstado(b) {
    var i = 0;
    var st = {
      initialized: false, head: 'main', branches: mapa(), commits: [], staged: [], dirty: [], working: [], carpeta: mapa(), preparacion: mapa(),
      stashes: 0, remotes: mapa(), remoteBranches: mapa(), tags: [], etiquetas: mapa(), conflicts: [], nuevos: [], sinSeguimiento: [],
      remoteBehind: false, comandos: [], servidor: mapa(), fusion: false
    };
    if (!/\nFIN\s*$/.test(b)) throw new Error('la máquina no terminó de contar el estado');
    function linea() {
      var f = b.indexOf('\n', i);
      if (f < 0) f = b.length;
      var t = b.slice(i, f);
      i = f + 1;
      return t;
    }
    function hasta(fin, usar) { for (var t; i < b.length && (t = linea()) !== fin;) usar(t); }

    linea(); // ORDENES
    hasta('CARPETA', function (t) { st.comandos.push(aTexto(t)); });
    var t;
    var m;
    while (i < b.length && !/^(REPO |FIN$)/.test(t = linea())) {
      m = /^(\d+) (.+)$/.exec(t);
      if (!m) continue;
      st.carpeta[aTexto(m[2])] = aTexto(b.slice(i, i + Number(m[1])));
      i += Number(m[1]) + 1;
    }
    st.working = Object.keys(st.carpeta);
    if (t === 'FIN') { st.sinSeguimiento = st.nuevos = st.working.slice().sort(); return st; }

    st.initialized = true;
    m = /^REPO ref: refs\/heads\/(.*)$/.exec(aTexto(t));
    st.head = m ? m[1] : '(sin rama)';
    if (!m) st.suelta = t.slice(5);
    hasta('HISTORIA', function (l) {
      l = aTexto(l);
      var p = l.split(' ');
      if (p[0] === 'M') st.fusion = true;
      else if (p[0] === 'S') st.stashes = Number(p[1]);
      else if (p[0] === 'K' && (m = /^remote\.(.*)\.url$/.exec(p[1]))) st.remotes[m[1]] = p.slice(2).join(' ');
      else if (p[0] === 'R') {
        var id = p[3] || p[2];
        if ((m = /^refs\/heads\/(.*)$/.exec(p[1]))) st.branches[m[1]] = id;
        else if ((m = /^refs\/tags\/(.*)$/.exec(p[1]))) st.etiquetas[m[1]] = id;
        else if ((m = /^refs\/remotes\/(.*)$/.exec(p[1])) && !/\/HEAD$/.test(m[1])) st.remoteBranches[m[1]] = id;
      }
    });
    st.tags = Object.keys(st.etiquetas);

    var fin = b.indexOf('\nINDICE\n', i);
    var historia = b.slice(i, fin);
    i = fin + 8;
    var indice = [];
    hasta('OBJETOS', function (l) { if ((m = /^\d+ ([0-9a-f]+) (\d)\t(.*)$/.exec(l))) indice.push({ id: m[1], etapa: m[2], f: aTexto(m[3]) }); });
    var objetos = mapa();
    while (i < b.length && (m = /^([0-9a-f]{40}) \w+ (\d+)$/.exec(t = linea()))) {
      objetos[m[1]] = aTexto(b.slice(i, i + Number(m[2])));
      i += Number(m[2]) + 1;
    }
    // t es «SERVIDOR»: lo que queda son las ramas publicadas.
    hasta('FIN', function (l) {
      if (l === 'ATRAS') st.remoteBehind = true;
      else if ((m = /^V (\S+) (\S+)$/.exec(aTexto(l)))) st.servidor[m[1]] = m[2];
    });

    var por = mapa();
    historia.split('\x1e').slice(1).forEach(function (c) {
      var p = c.split('\x1f');
      m = /^C ([0-9a-f]+)\|([0-9a-f ]*)\n([\s\S]*)$/.exec(p[0]);
      var padres = m[2].split(' ').filter(Boolean);
      var files = Object.assign(mapa(), por[padres[0]] && por[padres[0]].files);
      p[1].split('\n').forEach(function (l) {
        var d = /^:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) (\w)\t(.*)$/.exec(l);
        if (!d) return;
        if (d[2] === 'D') delete files[aTexto(d[3])];
        else files[aTexto(d[3])] = objetos[d[1]] || '';
      });
      por[m[1]] = { id: m[1], msg: aTexto(m[3]).trim(), branch: '', parent: padres[0] || null, parent2: padres[1] || null, files: files };
      st.commits.push(por[m[1]]);
    });
    // Cada commit se dibuja en la columna de la primera rama que lo tiene en su línea.
    ['main'].concat(Object.keys(st.branches), Object.keys(st.remoteBranches)).forEach(function (r) {
      for (var c = por[st.branches[r] || st.remoteBranches[r]]; c && !c.branch; c = por[c.parent]) c.branch = r;
    });
    st.commits.forEach(function (c) { if (!c.branch) c.branch = 'otra'; });

    var h = (por[st.branches[st.head] || st.suelta] || { files: mapa() }).files;
    indice.forEach(function (x) {
      if (x.etapa === '0') st.preparacion[x.f] = objetos[x.id] || '';
      else if (st.conflicts.indexOf(x.f) < 0) st.conflicts.push(x.f);
    });
    var enConflicto = function (f) { return st.conflicts.indexOf(f) >= 0; };
    st.staged = Object.keys(Object.assign(mapa(), h, st.preparacion)).sort().filter(function (f) { return h[f] !== st.preparacion[f] && !enConflicto(f); });
    st.dirty = Object.keys(st.preparacion).sort().filter(function (f) { return st.preparacion[f] !== st.carpeta[f]; });
    st.sinSeguimiento = st.working.filter(function (f) { return !(f in st.preparacion) && !enConflicto(f); }).sort();
    st.nuevos = st.working.filter(function (f) { return !(f in h); });
    return st;
  }

  function leerPropuestas(b) {
    if (!/\nFIN\s*$/.test(b)) throw new Error('la máquina no terminó de leer el servidor');
    return aTexto(b).split('\x1e').slice(1).map(function (t) {
      var l = t.replace(/\n+FIN\s*$/, '\n').split('\n');
      var m = /^P (\w+) (.+)$/.exec(l[0]);
      var p = { estado: m[1], rama: m[2], commits: [], choques: [], archivos: [], mas: 0, menos: 0 };
      var i = 1;
      var x;
      for (; i < l.length && l[i] !== 'DIFF'; i++) {
        if ((x = /^C ([^|]*)\|([^|]*)\|(.*)$/.exec(l[i]))) p.commits.unshift({ id: x[1], autor: x[2], msg: x[3] });
        else if (/^X /.test(l[i])) p.choques.push({ archivo: l[i].slice(2), lineas: [] });
        else if (l[i][0] === '|' && p.choques.length) p.choques[p.choques.length - 1].lineas.push(l[i].slice(1));
      }
      var a = null;
      var antes = 0;
      var ahora = 0;
      for (i++; i < l.length; i++) {
        if ((x = /^diff --git a\/.* b\/(.*)$/.exec(l[i]))) p.archivos.push(a = { nombre: x[1], lineas: [], mas: 0, menos: 0, cuerpo: false });
        else if (!a) continue;
        else if ((x = /^@@ -(\d+)\S* \+(\d+)/.exec(l[i]))) { a.cuerpo = true; antes = Number(x[1]); ahora = Number(x[2]); a.lineas.push({ tipo: 'tramo', texto: l[i] }); }
        else if (!a.cuerpo) continue;
        else if (l[i][0] === '+') { a.mas++; a.lineas.push({ tipo: 'mas', ahora: ahora++, texto: l[i] }); }
        else if (l[i][0] === '-') { a.menos++; a.lineas.push({ tipo: 'menos', antes: antes++, texto: l[i] }); }
        else if (l[i][0] === ' ') a.lineas.push({ tipo: 'igual', antes: antes++, ahora: ahora++, texto: l[i] });
      }
      p.archivos.forEach(function (f) { p.mas += f.mas; p.menos += f.menos; delete f.cuerpo; });
      return p;
    });
  }

  var api = { sembrar: sembrar, leerEstado: leerEstado, leerPropuestas: leerPropuestas, nombreRepo: nombreRepo, aBytes: aBytes };
  root.GitVMRepo = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
