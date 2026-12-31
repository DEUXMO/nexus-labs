(function (root) {
  'use strict';

  // Un Git pequeño pero fiel: carpeta de trabajo, área de preparación, commits, ramas y servidor.
  // Los archivos son mapas nombre → texto. Lo que no está simulado responde con un error claro.

  var MAX_INPUT = 65536;
  var MAX_CMDS = 40;
  var MAX_OUTPUT = 65536;
  var BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype']);

  function esClaveSegura(k) { return typeof k === 'string' && k.length > 0 && !BLOQUEADAS.has(k); }
  function esNombre(k) { return esClaveSegura(k) && /^[\p{L}\p{N}_][\p{L}\p{N}_.\/-]*$/u.test(k) && !/\.\.|\/\/|\/$|\.$|\.lock$/.test(k); }
  function esArchivo(k) { return esClaveSegura(k) && /^[\p{L}\p{N}_.][\p{L}\p{N}_.\/-]*$/u.test(k) && !/(^|\/)(\.\.?|\.git)(\/|$)|\/$/.test(k); }
  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function fallo(msg) { var e = new Error(msg); e.git = true; return e; }

  function clonarMapa(src) {
    var out = Object.create(null);
    Object.keys(src || {}).forEach(function (k) { if (esClaveSegura(k)) out[k] = src[k]; });
    return out;
  }

  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }

  // Separa una línea en órdenes (&& y ;) y cada orden en palabras, respetando las comillas.
  function tokenizar(linea) {
    var ordenes = [{ tok: [], si: false }];
    var actual = null;
    var comilla = '';
    function cierra() { if (actual !== null) ordenes[ordenes.length - 1].tok.push(actual); actual = null; }
    for (var i = 0; i < linea.length; i++) {
      var ch = linea[i];
      if (comilla) {
        if (ch === '\\' && comilla === '"' && /["\\$`]/.test(linea[i + 1] || '')) actual += linea[++i];
        else if (ch === comilla) comilla = '';
        else actual += ch;
      } else if (ch === '"' || ch === "'") {
        comilla = ch;
        actual = actual || '';
      } else if (/\s/.test(ch)) cierra();
      else if (ch === '#' && actual === null) break;
      else if (ch === ';' || (ch === '&' && linea[i + 1] === '&')) {
        cierra();
        if (ch === '&') i++;
        ordenes.push({ tok: [], si: ch === '&' });
      } else if (ch === '>') {
        cierra();
        var doble = linea[i + 1] === '>';
        if (doble) i++;
        ordenes[ordenes.length - 1].tok.push({ a: doble ? '>>' : '>' });
      } else if (ch === '|' || ch === '&' || ch === '<') throw fallo('error: «' + ch + '» no está disponible en esta práctica.');
      else if (ch === '\\' && i + 1 < linea.length) actual = (actual || '') + linea[++i];
      else actual = (actual || '') + ch;
    }
    if (comilla) throw fallo('error: falta cerrar una comilla (' + comilla + ').');
    cierra();
    return ordenes.filter(function (o) { return o.tok.length; });
  }

  // ---------- Diferencias entre textos ----------

  function enLineas(t) {
    if (!t) return [];
    var l = t.split('\n');
    if (l[l.length - 1] === '') l.pop();
    return l;
  }

  // Parejas [i, j] de líneas iguales, en orden (subsecuencia común más larga).
  function parejas(a, b) {
    var ini = 0;
    var fin = 0;
    while (ini < a.length && ini < b.length && a[ini] === b[ini]) ini++;
    while (fin < a.length - ini && fin < b.length - ini && a[a.length - 1 - fin] === b[b.length - 1 - fin]) fin++;
    var n = a.length - ini - fin;
    var m = b.length - ini - fin;
    var out = [];
    var i, j;
    for (i = 0; i < ini; i++) out.push([i, i]);
    if (n * m <= 250000) {
      var t = [];
      for (i = n; i >= 0; i--) {
        t[i] = new Array(m + 1).fill(0);
        for (j = m - 1; i < n && j >= 0; j--) t[i][j] = a[ini + i] === b[ini + j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
      }
      for (i = 0, j = 0; i < n && j < m;) {
        if (a[ini + i] === b[ini + j]) out.push([ini + i++, ini + j++]);
        else if (t[i + 1][j] >= t[i][j + 1]) i++;
        else j++;
      }
    }
    for (i = fin; i > 0; i--) out.push([a.length - i, b.length - i]);
    return out;
  }

  function diferencia(nombre, antes, despues) {
    if (antes === despues) return '';
    var a = enLineas(antes);
    var b = enLineas(despues);
    var out = ['diff --git a/' + nombre + ' b/' + nombre];
    if (antes === undefined) out.push('archivo nuevo');
    if (despues === undefined) out.push('archivo eliminado');
    out.push('--- ' + (antes === undefined ? '/dev/null' : 'a/' + nombre), '+++ ' + (despues === undefined ? '/dev/null' : 'b/' + nombre));
    var i = 0;
    var j = 0;
    parejas(a, b).concat([[a.length, b.length]]).forEach(function (p) {
      while (i < p[0]) out.push('-' + a[i++]);
      while (j < p[1]) out.push('+' + b[j++]);
      if (p[0] < a.length) out.push(' ' + a[p[0]]);
      i = p[0] + 1;
      j = p[1] + 1;
    });
    return out.join('\n');
  }

  function diferencias(antes, despues, solo) {
    return Object.keys(Object.assign({}, antes, despues)).sort().filter(function (f) { return !solo || !solo.length || solo.indexOf(f) >= 0; })
      .map(function (f) { return diferencia(f, antes[f], despues[f]); }).filter(Boolean).join('\n');
  }

  // Une dos versiones de un archivo a partir de su versión común. Devuelve { texto, choque }.
  function unirTexto(base, mio, suyo, nombreMio, nombreSuyo) {
    var b = enLineas(base);
    var m = enLineas(mio);
    var s = enLineas(suyo);
    var pm = new Map(parejas(b, m));
    var ps = new Map(parejas(b, s));
    var out = [];
    var choque = false;
    var i = 0, j = 0, k = 0;
    for (;;) {
      if (i < b.length && pm.get(i) === j && ps.get(i) === k) { out.push(b[i]); i++; j++; k++; continue; }
      var n = i;
      while (n < b.length && !(pm.has(n) && ps.has(n))) n++;
      var fm = n < b.length ? pm.get(n) : m.length;
      var fs = n < b.length ? ps.get(n) : s.length;
      if (n >= b.length && j >= m.length && k >= s.length && i >= b.length) break;
      var tb = b.slice(i, n), tm = m.slice(j, fm), ts = s.slice(k, fs);
      var sb = tb.join('\n') + tb.length, sm = tm.join('\n') + tm.length, ss = ts.join('\n') + ts.length;
      if (sm === ss || ss === sb) out = out.concat(tm);
      else if (sm === sb) out = out.concat(ts);
      else {
        choque = true;
        var fin = [];
        while (tm.length && ts.length && tm[0] === ts[0]) { out.push(tm.shift()); ts.shift(); }
        while (tm.length && ts.length && tm[tm.length - 1] === ts[ts.length - 1]) { fin.unshift(tm.pop()); ts.pop(); }
        out = out.concat(['<<<<<<< ' + nombreMio], tm, ['======='], ts, ['>>>>>>> ' + nombreSuyo], fin);
      }
      i = n; j = fm; k = fs;
      if (n >= b.length) break;
    }
    return { texto: out.length ? out.join('\n') + '\n' : '', choque: choque };
  }

  function unirArbol(base, mio, suyo, nombreMio, nombreSuyo) {
    var files = Object.create(null);
    var choques = [];
    Object.keys(Object.assign({}, base, mio, suyo)).sort().forEach(function (f) {
      var b = base[f], m = mio[f], s = suyo[f];
      var r;
      if (m === s || s === b) r = m;
      else if (m === b) r = s;
      else if (m === undefined || s === undefined) { r = m === undefined ? s : m; choques.push(f); }
      else {
        var u = unirTexto(b, m, s, nombreMio, nombreSuyo);
        r = u.texto;
        if (u.choque) choques.push(f);
      }
      if (r !== undefined) files[f] = r;
    });
    return { files: files, choques: choques };
  }

  function crearMotor(escenario) {
    var esc = escenario || {};
    var st;

    function commitPorId(id) { return st.commits.find(function (c) { return c.id === id; }) || null; }
    function punta() { return st.branches[st.head] || null; }
    function arbol(id) { var c = id && commitPorId(id); return c ? c.files : Object.create(null); }

    function nuevoCommit(msg, branch, files, parent, parent2) {
      var c = { id: 'c' + (++st.seq), msg: msg, branch: branch, parent: parent || null, parent2: parent2 || null, files: clonarMapa(files) };
      st.commits.push(c);
      return c.id;
    }

    // Todos los commits a los que se llega desde «id», incluido él.
    function antepasados(id) {
      var vistos = new Set();
      var cola = [id];
      while (cola.length) {
        var c = commitPorId(cola.pop());
        if (!c || vistos.has(c.id)) continue;
        vistos.add(c.id);
        cola.push(c.parent, c.parent2);
      }
      return vistos;
    }

    function baseComun(a, b) {
      var deA = antepasados(a);
      var deB = antepasados(b);
      for (var i = st.commits.length - 1; i >= 0; i--) if (deA.has(st.commits[i].id) && deB.has(st.commits[i].id)) return st.commits[i].id;
      return null;
    }

    function inicializar(cfg) {
      cfg = cfg || {};
      st = {
        initialized: !!cfg.initialized,
        head: 'main', branches: Object.create(null), commits: [], seq: 0,
        working: Object.create(null), index: Object.create(null),
        stashes: [], remotes: Object.create(null), servidor: Object.create(null), remoteBranches: Object.create(null), sigue: Object.create(null),
        tags: Object.create(null), conflicts: [], fusion: null, comandos: [], anterior: null
      };
      ['remotes', 'working'].forEach(function (k) { st[k] = clonarMapa(cfg[k]); });
      if (!st.initialized) return;
      st.branches.main = null;

      var archivos = Object.create(null);
      var n = typeof cfg.seedCommits === 'number' ? Math.min(cfg.seedCommits, 10) : 0;
      for (var i = 1; i <= n; i++) {
        if (i === 1) { archivos['README.md'] = '# Proyecto NEXUS\n'; archivos['app.js'] = 'console.log("hola");\n'; }
        else if (i === 2) archivos['estilos.css'] = 'body { margin: 0; }\n';
        else archivos['README.md'] += 'Versión ' + i + '\n';
        st.branches.main = nuevoCommit(i === 1 ? 'Commit inicial' : i === 2 ? 'Agrega estilos base' : 'Actualización ' + i, 'main', archivos, st.branches.main);
      }
      (cfg.extraBranches || []).forEach(function (b) { if (esNombre(b)) st.branches[b] = st.branches.main; });
      [cfg.branchWithCommit, cfg.divergentBranch].forEach(function (r, divergente) {
        if (!r || !esNombre(r.name)) return;
        var f = clonarMapa(archivos);
        if (esArchivo(r.file)) f[r.file] = '// ' + r.file + '\n';
        st.branches[r.name] = nuevoCommit(r.msg || 'Cambio en ' + r.name, r.name, f, st.branches.main);
        if (divergente) {
          archivos['app.js'] += 'console.log("main avanza");\n';
          st.branches.main = nuevoCommit('Avance en main', 'main', archivos, st.branches.main);
        }
      });
      // Una fusión a medias: «main» y «feat/titulo» cambiaron la misma línea.
      var enChoque = (cfg.conflicts || []).filter(esArchivo);
      if (enChoque.length) {
        [['Agrega portada', '<h1>Hola</h1>\n', 'main', 'main'], ['Título en la rama', '<h1>Hola equipo</h1>\n', 'feat/titulo', 'main'], ['Título en main', '<h1>Hola NEXUS</h1>\n', 'main', 'main']].forEach(function (p) {
          enChoque.forEach(function (f) { archivos[f] = p[1]; });
          st.branches[p[2]] = nuevoCommit(p[0], p[2], archivos, st.branches[p[3]]);
        });
      }
      // Historia a medida (proyectos finales): commits con su rama y sus archivos, en orden.
      var mainTras = [st.branches.main];
      (Array.isArray(cfg.commits) ? cfg.commits.slice(0, 12) : []).forEach(function (c) {
        if (!c || !esNombre(c.branch)) return;
        if (!tiene(st.branches, c.branch)) st.branches[c.branch] = st.branches[esNombre(c.desde) && tiene(st.branches, c.desde) ? c.desde : 'main'];
        var f = clonarMapa(arbol(st.branches[c.branch]));
        Object.keys(c.files || {}).forEach(function (k) {
          if (!esArchivo(k)) return;
          if (typeof c.files[k] === 'string') f[k] = c.files[k].slice(0, 4000);
          else if (c.files[k] === null) delete f[k];
        });
        st.branches[c.branch] = nuevoCommit(String(c.msg || 'Cambio en ' + c.branch).slice(0, 200), c.branch, f, st.branches[c.branch]);
        mainTras.push(st.branches.main);
      });
      if (esNombre(cfg.head)) {
        if (!tiene(st.branches, cfg.head)) st.branches[cfg.head] = st.branches.main;
        st.head = cfg.head;
      }
      st.index = clonarMapa(arbol(punta()));
      st.working = Object.assign(clonarMapa(st.index), st.working, clonarMapa(cfg.dirty));
      (cfg.staged || []).forEach(function (f) { if (esArchivo(f)) st.index[f] = st.working[f] = st.working[f] || 'contenido\n'; });
      if (enChoque.length) fusionar('feat/titulo', {});
      (cfg.stashes || []).forEach(function (s) {
        st.stashes.push({ msg: String(s.msg || 'WIP'), base: punta(), files: Object.assign(clonarMapa(arbol(punta())), clonarMapa(s.files)) });
      });
      if (cfg.remoteBehind && st.remotes.origin) {
        // remoteCommit: el commit que un compañero ya subió. Con «tras: n» parte de main como estaba
        // después de los n primeros commits de la historia; así choca con los commits locales que vienen detrás.
        var rc = cfg.remoteCommit && typeof cfg.remoteCommit === 'object' ? cfg.remoteCommit : null;
        var tras = rc && typeof rc.tras === 'number' && rc.tras >= 0 && rc.tras < mainTras.length ? Math.floor(rc.tras) : -1;
        var desdeServidor = tras >= 0 ? mainTras[tras] : st.branches.main;
        st.remoteBranches['origin/main'] = desdeServidor;
        st.sigue.main = 'origin/main';
        var nuevo = clonarMapa(arbol(desdeServidor));
        if (rc) {
          Object.keys(rc.files || {}).forEach(function (k) { if (esArchivo(k) && typeof rc.files[k] === 'string') nuevo[k] = rc.files[k].slice(0, 4000); });
        } else nuevo['equipo.md'] = '# Notas del equipo\n';
        st.servidor['origin/main'] = nuevoCommit(rc ? String(rc.msg || 'Cambios del equipo').slice(0, 200) : 'Agrega notas del equipo', 'main', nuevo, desdeServidor);
      }
    }

    // ---------- Estado de los archivos ----------

    function preparados() {
      var h = arbol(punta());
      return Object.keys(Object.assign({}, h, st.index)).sort().filter(function (f) { return h[f] !== st.index[f] && st.conflicts.indexOf(f) < 0; });
    }
    function modificados() {
      return Object.keys(st.index).sort().filter(function (f) { return st.index[f] !== st.working[f] && st.conflicts.indexOf(f) < 0; });
    }
    function sinSeguimiento() { return Object.keys(st.working).sort().filter(function (f) { return !tiene(st.index, f) && st.conflicts.indexOf(f) < 0; }); }

    function resolver(rev) {
      var m = /^(.*?)((?:~\d*|\^)*)$/.exec(rev || 'HEAD');
      var n = m[1];
      var id = n === 'HEAD' || n === '@' || n === '' ? punta()
        : tiene(st.branches, n) ? st.branches[n]
          : tiene(st.tags, n) ? st.tags[n]
            : tiene(st.remoteBranches, n) ? st.remoteBranches[n]
              : alcanzables().has(n) || commitPorId(n) ? n : null;
      (m[2].match(/~\d*|\^/g) || []).forEach(function (p) {
        for (var i = p === '^' || p === '~' ? 1 : Number(p.slice(1)); i > 0 && id; i--) id = commitPorId(id).parent;
      });
      if (!id) throw fallo(punta() ? 'fatal: no encuentro «' + rev + '». Usa un commit (c1), una rama, una etiqueta o HEAD~1.' : 'fatal: tu rama «' + st.head + '» todavía no tiene commits.');
      return id;
    }

    function alcanzables() {
      var todos = new Set();
      [st.branches, st.tags, st.remoteBranches].forEach(function (m) {
        Object.keys(m).forEach(function (k) { antepasados(m[k]).forEach(function (id) { todos.add(id); }); });
      });
      return todos;
    }

    // Cambia los archivos de un commit a otro sin perder lo que no está guardado.
    function moverA(files, que) {
      var h = arbol(punta());
      var cambian = Object.keys(Object.assign({}, h, files)).filter(function (f) { return h[f] !== files[f]; });
      var pisados = cambian.filter(function (f) {
        if (st.index[f] === files[f] && st.working[f] === files[f]) return false;
        return st.index[f] !== h[f] || (tiene(st.working, f) && st.working[f] !== st.index[f]);
      });
      if (pisados.length) throw fallo('error: tus cambios sin guardar en ' + pisados.join(', ') + ' se perderían al ' + que + '.\nHaz un commit o usa git stash antes. No se cambió nada.');
      cambian.forEach(function (f) {
        if (files[f] === undefined) { delete st.index[f]; delete st.working[f]; } else st.index[f] = st.working[f] = files[f];
      });
    }

    function sinFusion(que) {
      if (st.fusion || st.conflicts.length) throw fallo('error: hay una fusión sin terminar. Resuélvela con git add y git commit, o cancélala con git merge --abort, antes de ' + que + '.');
    }
    function limpio(que, soloPreparados) {
      if (preparados().length || (!soloPreparados && modificados().length)) throw fallo('error: tienes cambios sin guardar. Haz un commit o usa git stash antes de ' + que + '.');
    }

    function resumen(antes, despues) {
      var n = Object.keys(Object.assign({}, antes, despues)).filter(function (f) { return antes[f] !== despues[f]; });
      return ' ' + plural(n.length, 'archivo cambiado', 'archivos cambiados') + (n.length ? ': ' + n.sort().join(', ') : '');
    }

    function fusionar(nombre, op) {
      sinFusion('hacer otra');
      var suyo = resolver(nombre);
      var mio = punta();
      var deMio = antepasados(mio);
      if (deMio.has(suyo)) return 'Ya está actualizado.';
      if (!mio || (antepasados(suyo).has(mio) && !op.noFf)) {
        var antes = arbol(mio);
        moverA(arbol(suyo), 'fusionar');
        st.branches[st.head] = suyo;
        return 'Actualizando ' + (mio || 'rama vacía') + '..' + suyo + '\nFast-forward: «' + st.head + '» avanzó hasta ' + suyo + ', sin crear un commit nuevo.\n' + resumen(antes, arbol(suyo));
      }
      if (preparados().length) throw fallo('error: tienes cambios preparados sin confirmar. Haz un commit antes de fusionar.');
      if (!baseComun(mio, suyo)) throw fallo('fatal: esas dos ramas no tienen ningún commit en común.');
      var u = unirArbol(arbol(baseComun(mio, suyo)), arbol(mio), arbol(suyo), 'HEAD', nombre);
      var msg = op.msg || "Merge branch '" + nombre + "'" + (st.head === 'main' ? '' : ' into ' + st.head);
      moverA(u.files, 'fusionar');
      if (u.choques.length) {
        st.conflicts = u.choques;
        st.fusion = { id: suyo, msg: msg };
        throw fallo(u.choques.map(function (f) { return 'CONFLICTO: las dos ramas cambiaron «' + f + '».'; }).join('\n') +
          '\nLa fusión quedó en pausa. Mira el archivo con cat, deja la versión correcta, y luego git add y git commit.');
      }
      var viejo = arbol(mio);
      st.branches[st.head] = nuevoCommit(msg, st.head, u.files, mio, suyo);
      return 'Fusión hecha con un commit nuevo: ' + punta() + ' ' + msg + '\n' + resumen(viejo, u.files);
    }

    // Aplica sobre la rama actual lo que hizo un commit (o lo contrario, para revert).
    function aplicar(files, id, alReves) {
      var c = commitPorId(id);
      var padre = arbol(c.parent);
      var u = alReves ? unirArbol(c.files, files, padre, 'HEAD', id) : unirArbol(padre, files, c.files, 'HEAD', id);
      if (u.choques.length) throw fallo('error: el cambio de ' + id + ' choca con tu versión de ' + u.choques.join(', ') + '. No se cambió nada.');
      return u.files;
    }
    function igualArbol(a, b) { return !diferencias(a, b); }

    // ---------- log ----------

    function historia(ids) {
      var vistos = new Set();
      ids.forEach(function (id) { antepasados(id).forEach(function (x) { vistos.add(x); }); });
      return st.commits.filter(function (c) { return vistos.has(c.id); }).reverse();
    }

    function adornos(id) {
      var a = [];
      if (punta() === id) a.push('HEAD -> ' + st.head);
      Object.keys(st.tags).forEach(function (t) { if (st.tags[t] === id) a.push('tag: ' + t); });
      Object.keys(st.remoteBranches).forEach(function (r) { if (st.remoteBranches[r] === id) a.push(r); });
      Object.keys(st.branches).forEach(function (b) { if (b !== st.head && st.branches[b] === id) a.push(b); });
      return a.length ? ' (' + a.join(', ') + ')' : '';
    }

    function grafo(lista, lineasDe) {
      var out = [];
      var col = []; // qué commit espera cada columna
      lista.forEach(function (c) {
        var i = col.indexOf(c.id);
        if (i < 0) { i = col.length; col.push(c.id); }
        // Varias columnas que llegan al mismo commit se juntan.
        for (var r = col.lastIndexOf(c.id); r > i; r = col.lastIndexOf(c.id)) {
          out.push(col.map(function (x, k) { return k < r ? '|' : k === r ? '/' : '/'; }).join(' ').replace(/ \//, '/'));
          col.splice(r, 1);
        }
        var otras = function (marca) { return col.map(function (x, k) { return k === i ? marca : '|'; }).join(' ') + ' '; };
        var texto = lineasDe(c);
        out.push(otras('*') + texto[0]);
        var padres = [c.parent, c.parent2].filter(Boolean);
        if (padres.length === 2) {
          col[i] = padres[0];
          if (col.indexOf(padres[1]) < 0) {
            col.splice(i + 1, 0, padres[1]);
            out.push(col.map(function (x, k) { return k <= i ? '|' : '\\'; }).join(' ').replace(/ \\/, '\\'));
          }
        } else if (padres.length) col[i] = padres[0];
        texto.slice(1).forEach(function (t) { out.push(col.map(function () { return '|'; }).join(' ') + ' ' + t); });
        if (!padres.length) col.splice(i, 1);
      });
      return out.join('\n');
    }

    // ---------- Órdenes ----------

    // Separa las opciones de lo demás. «conValor» son las que llevan algo detrás.
    function leerArgs(args, permitidas, conValor) {
      var r = { op: Object.create(null), pos: [] };
      for (var i = 0; i < args.length; i++) {
        var a = args[i];
        if (a === '--') { r.guiones = r.pos.length; continue; }
        if (a[0] !== '-' || a === '-') { r.pos.push(a); continue; }
        var valor = null;
        var ig = a.indexOf('=');
        if (a.slice(0, 2) === '--' && ig > 0) { valor = a.slice(ig + 1); a = a.slice(0, ig); }
        else if (/^-[a-z]./.test(a) && permitidas.indexOf(a) < 0) {
          // «-am» son dos opciones juntas; «-n3» y «-mTexto» llevan el valor pegado.
          var corta = a.slice(0, 2);
          if ((conValor || []).indexOf(corta) >= 0) { valor = a.slice(2); a = corta; }
          else { args = args.slice(0, i).concat(corta, '-' + a.slice(2), args.slice(i + 1)); i--; continue; }
        }
        if ((conValor || []).indexOf(a) >= 0) {
          if (valor === null) valor = args[++i];
          if (valor === undefined) throw fallo('error: la opción ' + a + ' necesita un valor.');
          (r.op[a] = r.op[a] || []).push(valor);
        } else if (permitidas.indexOf(a) >= 0) r.op[a] = true;
        else throw fallo('error: la opción «' + a + '» no está en esta práctica.');
      }
      return r;
    }

    function maximo(n, max, uso) { if (n.length > max) throw fallo('error: sobra «' + n[max] + '». Uso: ' + uso); }

    function elegir(rutas, universo) {
      var r = [];
      rutas.forEach(function (p) {
        var limpia = p.replace(/^\.\//, '').replace(/\/$/, '');
        var si = universo.filter(function (f) { return p === '.' || f === limpia || f.indexOf(limpia + '/') === 0; });
        if (!si.length && p !== '.') throw fallo('fatal: la ruta «' + p + '» no coincide con ningún archivo.' + (tiene(st.working, p) ? '' : ' Mira los nombres con ls.'));
        r = r.concat(si);
      });
      return r;
    }

    function confirmar(msg, files, p2, branch) {
      var antes = arbol(punta());
      st.branches[st.head] = nuevoCommit(msg, branch || st.head, files, punta(), p2);
      return '[' + st.head + ' ' + punta() + '] ' + msg + '\n' + resumen(antes, files);
    }

    function crearRama(n, desde) {
      if (!esNombre(n)) throw fallo('fatal: «' + n + '» no es un nombre de rama válido.');
      if (tiene(st.branches, n)) throw fallo('fatal: ya existe una rama llamada «' + n + '».');
      if (!desde && !punta()) return null;
      return resolver(desde);
    }

    function cambiarA(n) {
      if (n === '-') { n = st.anterior; if (!n || !tiene(st.branches, n)) throw fallo('fatal: no hay una rama anterior.'); }
      if (!tiene(st.branches, n)) {
        var remota = 'origin/' + n;
        if (tiene(st.remoteBranches, remota)) { sinFusion('cambiar de rama'); moverA(arbol(st.remoteBranches[remota]), 'cambiar de rama'); st.branches[n] = st.remoteBranches[remota]; st.sigue[n] = remota; }
        else throw fallo('fatal: la rama «' + n + '» no existe. Míralas con git branch o créala con git switch -c ' + n + '.');
      }
      if (n === st.head) return 'Ya estás en «' + n + '».';
      sinFusion('cambiar de rama');
      moverA(arbol(st.branches[n]), 'cambiar de rama');
      st.anterior = st.head;
      if (!punta()) delete st.branches[st.head];
      st.head = n;
      return 'Cambiado a la rama «' + n + '».';
    }

    function cambiarANueva(n, desde) {
      var id = crearRama(n, desde);
      if (id !== punta()) { sinFusion('cambiar de rama'); moverA(arbol(id), 'cambiar de rama'); }
      st.branches[n] = id;
      st.anterior = st.head;
      if (id === null) delete st.branches[st.head];
      st.head = n;
      return 'Cambiado a la nueva rama «' + n + '».';
    }

    function borrarRama(n, forzar) {
      if (!tiene(st.branches, n)) throw fallo('error: la rama «' + n + '» no existe.');
      if (n === st.head) throw fallo('error: no puedes borrar la rama en la que estás («' + n + '»). Cámbiate antes a otra.');
      if (!forzar && !antepasados(tiene(st.sigue, n) ? st.remoteBranches[st.sigue[n]] : punta()).has(st.branches[n])) {
        throw fallo('error: la rama «' + n + '» tiene commits sin fusionar. Únela primero, o bórrala de todas formas con git branch -D ' + n + '.');
      }
      var era = st.branches[n];
      delete st.branches[n];
      delete st.sigue[n];
      return 'Rama «' + n + '» eliminada (era ' + era + ').';
    }

    function remoto(n) {
      if (!tiene(st.remotes, n)) throw fallo('fatal: el remoto «' + n + '» no está configurado. Agrégalo con git remote add ' + (esNombre(n) ? n : 'origin') + ' URL.');
      return n;
    }

    function traer(r) {
      var out = [];
      Object.keys(st.servidor).forEach(function (k) {
        if (k.indexOf(r + '/') !== 0 || st.remoteBranches[k] === st.servidor[k]) return;
        out.push('   ' + (st.remoteBranches[k] || '[rama nueva]') + '..' + st.servidor[k] + '  ' + k.slice(r.length + 1) + ' -> ' + k);
        st.remoteBranches[k] = st.servidor[k];
      });
      return out.length ? 'Desde ' + st.remotes[r] + '\n' + out.join('\n') : '';
    }

    function distancia(a, b) {
      var de = antepasados(b);
      return Array.from(antepasados(a)).filter(function (id) { return !de.has(id); }).length;
    }

    var ORDENES = {
      init: function (args) {
        var a = leerArgs(args, ['-q', '--quiet'], ['-b', '--initial-branch']);
        if (st.initialized) return 'Este proyecto ya tenía un repositorio Git: no se perdió nada.';
        var n = (a.op['-b'] || a.op['--initial-branch'] || ['main'])[0];
        if (!esNombre(n)) throw fallo('fatal: «' + n + '» no es un nombre de rama válido.');
        st.initialized = true;
        st.head = n;
        st.branches[n] = null;
        return 'Repositorio Git vacío creado en .git/';
      },

      status: function (args) {
        var a = leerArgs(args, ['-s', '--short', '--porcelain', '-b']);
        var pre = preparados(), mod = modificados(), sin = sinSeguimiento(), h = arbol(punta());
        function letra(x, y) { return x === undefined ? 'A' : y === undefined ? 'D' : 'M'; }
        if (a.op['-s'] || a.op['--short'] || a.op['--porcelain']) {
          var todos = Object.keys(Object.assign({}, h, st.index, st.working)).sort();
          return todos.filter(function (f) { return sin.indexOf(f) < 0 || pre.indexOf(f) >= 0; }).map(function (f) {
            if (st.conflicts.indexOf(f) >= 0) return 'UU ' + f;
            var x = pre.indexOf(f) >= 0 ? letra(h[f], st.index[f]) : ' ';
            var y = mod.indexOf(f) >= 0 ? letra(st.index[f], st.working[f]) : ' ';
            return x + y === '  ' ? '' : x + y + ' ' + f;
          }).filter(Boolean).concat(sin.map(function (f) { return '?? ' + f; })).join('\n');
        }
        var nombres = { A: 'nuevo:      ', D: 'eliminado:  ', M: 'modificado: ' };
        var l = ['En la rama ' + st.head];
        var arriba = st.sigue[st.head];
        if (arriba && tiene(st.remoteBranches, arriba)) {
          var mas = distancia(punta(), st.remoteBranches[arriba]), menos = distancia(st.remoteBranches[arriba], punta());
          l.push(mas && menos ? 'Tu rama y «' + arriba + '» se separaron: ' + mas + ' y ' + menos + ' commits distintos.'
            : mas ? 'Tu rama va ' + plural(mas, 'commit', 'commits') + ' por delante de «' + arriba + '». Súbelos con git push.'
              : menos ? 'Tu rama va ' + plural(menos, 'commit', 'commits') + ' por detrás de «' + arriba + '». Intégralos con git pull.'
                : 'Tu rama está al día con «' + arriba + '».');
        }
        if (!punta()) l.push('', 'Todavía no hay commits.');
        if (st.fusion) l.push('', st.conflicts.length ? 'Hay una fusión en pausa: resuelve los conflictos y usa git add.' : 'Conflictos resueltos: termina la fusión con git commit.');
        if (pre.length) l.push('', 'Cambios preparados para el commit:', pre.map(function (f) { return '  ' + nombres[letra(h[f], st.index[f])] + f; }).join('\n'));
        if (st.conflicts.length) l.push('', 'Archivos en conflicto:', st.conflicts.map(function (f) { return '  ' + f; }).join('\n'));
        if (mod.length) l.push('', 'Cambios sin preparar (usa git add):', mod.map(function (f) { return '  ' + nombres[letra(st.index[f], st.working[f])] + f; }).join('\n'));
        if (sin.length) l.push('', 'Archivos sin seguimiento (usa git add para incluirlos):', sin.map(function (f) { return '  ' + f; }).join('\n'));
        if (!pre.length && !mod.length && !sin.length && !st.fusion) l.push('Nada para confirmar: la carpeta está limpia.');
        return l.join('\n');
      },

      add: function (args) {
        var a = leerArgs(args, ['-A', '--all', '-v']);
        var rutas = a.op['-A'] || a.op['--all'] ? ['.'] : a.pos;
        if (!rutas.length) throw fallo('Nada especificado, nada agregado. Indica un archivo (git add index.html) o todos (git add .).');
        elegir(rutas, Object.keys(Object.assign({}, st.index, st.working))).forEach(function (f) {
          if (tiene(st.working, f)) st.index[f] = st.working[f]; else delete st.index[f];
          st.conflicts = st.conflicts.filter(function (c) { return c !== f; });
        });
        return '';
      },

      commit: function (args) {
        var a = leerArgs(args, ['--amend', '--no-edit', '--allow-empty', '-a', '--all', '-q'], ['-m', '--message']);
        maximo(a.pos, 0, 'git commit -m "mensaje". El mensaje va entre comillas.');
        var msg = (a.op['-m'] || a.op['--message'] || []).join('\n\n').trim();
        if (st.conflicts.length) throw fallo('error: todavía hay conflictos en ' + st.conflicts.join(', ') + '. Resuélvelos y usa git add.');
        if ((a.op['-m'] || a.op['--message']) && !msg) throw fallo('Commit cancelado: el mensaje está vacío.');
        var files = clonarMapa(st.index);
        if (a.op['-a'] || a.op['--all']) Object.keys(files).forEach(function (f) { if (tiene(st.working, f)) files[f] = st.working[f]; else delete files[f]; });
        if (a.op['--amend']) {
          var u = commitPorId(punta());
          if (!u) throw fallo('fatal: no hay ningún commit para corregir.');
          if (st.fusion) throw fallo('fatal: termina la fusión antes de corregir un commit.');
          if (!msg && !a.op['--no-edit']) throw fallo('error: aquí no se abre un editor. Usa git commit --amend -m "mensaje nuevo".');
          if (!u.parent2 && !a.op['--allow-empty'] && igualArbol(files, arbol(u.parent)) && !igualArbol(u.files, arbol(u.parent))) {
            throw fallo('error: con esos cambios el commit quedaría vacío. Quítalo con git reset HEAD~1.');
          }
          st.index = files;
          st.branches[st.head] = nuevoCommit(msg || u.msg, u.branch, files, u.parent, u.parent2);
          return '[' + st.head + ' ' + punta() + '] ' + (msg || u.msg) + '\n ' + punta() + ' reemplaza a ' + u.id + '.';
        }
        if (st.fusion) {
          msg = msg || st.fusion.msg;
          st.index = files;
          var r = confirmar(msg, files, st.fusion.id);
          st.fusion = null;
          return r;
        }
        if (igualArbol(files, arbol(punta())) && !a.op['--allow-empty']) {
          throw fallo(modificados().length || sinSeguimiento().length
            ? 'No hay nada preparado para el commit. Usa git add primero.' : 'Nada para confirmar: la carpeta está limpia.');
        }
        if (!msg) throw fallo('error: falta el mensaje. Usa git commit -m "tu mensaje".');
        st.index = files;
        return confirmar(msg, files);
      },

      log: function (args) {
        args = args.map(function (x) { return /^-\d+$/.test(x) ? '-n' + x.slice(1) : x; });
        var a = leerArgs(args, ['--oneline', '--graph', '--all', '--decorate', '--stat'], ['-n', '--max-count']);
        var desde = a.op['--all'] ? Object.keys(st.branches).concat(Object.keys(st.tags), Object.keys(st.remoteBranches)).map(function (b) { return st.branches[b] || st.tags[b] || st.remoteBranches[b]; }).concat(punta())
          : a.pos.length ? a.pos.map(resolver) : [resolver('HEAD')];
        var n = Number((a.op['-n'] || a.op['--max-count'] || [Infinity])[0]);
        if (!(n >= 0)) throw fallo('fatal: el número de commits debe ser un entero.');
        var lista = historia(desde).slice(0, n);
        function lineasDe(c) {
          if (a.op['--oneline']) return [c.id + adornos(c.id) + ' ' + c.msg.split('\n')[0]];
          return ['commit ' + c.id + adornos(c.id)].concat(c.parent2 ? ['Fusión: ' + c.parent + ' ' + c.parent2] : [], ['Autor: Estudiante <estudiante@nexus.dev>', ''],
            c.msg.split('\n').map(function (l) { return '    ' + l; }), a.op['--stat'] ? ['', resumen(arbol(c.parent), c.files)] : [], ['']);
        }
        return a.op['--graph'] ? grafo(lista, lineasDe) : lista.map(function (c) { return lineasDe(c).join('\n'); }).join('\n');
      },

      diff: function (args) {
        var a = leerArgs(args, ['--staged', '--cached']);
        var revs = [];
        var corte = a.guiones === undefined ? a.pos.length : a.guiones;
        var rutas = a.pos.filter(function (p, i) {
          if (i >= corte || tiene(st.working, p) || tiene(st.index, p) || p === '.') return true;
          p.split('..').forEach(function (r) { revs.push(resolver(r)); });
          return false;
        });
        if (rutas.indexOf('.') >= 0) rutas = [];
        else if (rutas.length) rutas = elegir(rutas, Object.keys(Object.assign({}, st.index, st.working)));
        var izq = a.op['--staged'] || a.op['--cached'] || revs.length ? arbol(revs[0] || punta()) : st.index;
        var seguidos = Object.create(null);
        Object.keys(st.working).forEach(function (f) { if (tiene(st.index, f)) seguidos[f] = st.working[f]; });
        var der = revs[1] ? arbol(revs[1]) : a.op['--staged'] || a.op['--cached'] ? st.index : seguidos;
        var d = diferencias(izq, der, rutas);
        if (d) return d;
        return preparados().length && izq === st.index ? '(Sin diferencias: tus cambios ya están preparados. Míralos con git diff --staged.)' : '(Sin diferencias.)';
      },

      show: function (args) {
        var a = leerArgs(args, ['--oneline', '--stat']);
        maximo(a.pos, 1, 'git show c2');
        var c = commitPorId(resolver(a.pos[0]));
        return 'commit ' + c.id + adornos(c.id) + '\n\n    ' + c.msg + '\n\n' + (a.op['--stat'] ? resumen(arbol(c.parent), c.files) : diferencias(arbol(c.parent), c.files));
      },

      restore: function (args) {
        var a = leerArgs(args, ['--staged', '-S', '--worktree', '-W'], ['--source', '-s']);
        if (!a.pos.length) throw fallo('fatal: indica qué archivo restaurar, por ejemplo git restore app.js.');
        var prep = a.op['--staged'] || a.op['-S'];
        var carpeta = a.op['--worktree'] || a.op['-W'] || !prep;
        var fuente = a.op['--source'] || a.op['-s'];
        var origen = fuente ? arbol(resolver(fuente[0])) : prep ? arbol(punta()) : clonarMapa(st.index);
        elegir(a.pos, Object.keys(Object.assign({}, origen, st.index))).forEach(function (f) {
          if (carpeta && !prep && st.conflicts.indexOf(f) >= 0) throw fallo('error: «' + f + '» está en conflicto. Resuélvelo, o cancela con git merge --abort.');
          if (carpeta) { if (tiene(origen, f)) st.working[f] = origen[f]; else delete st.working[f]; }
          if (prep) { if (tiene(origen, f)) st.index[f] = origen[f]; else delete st.index[f]; }
        });
        return '';
      },

      branch: function (args) {
        var a = leerArgs(args, ['-d', '-D', '--delete', '-m', '-M', '-a', '--all', '-r', '-v', '-vv', '--list', '--show-current']);
        if (a.op['--show-current']) return st.head;
        if (a.op['-d'] || a.op['-D'] || a.op['--delete']) {
          if (!a.pos.length) throw fallo('fatal: indica qué rama borrar.');
          return a.pos.map(function (n) { return borrarRama(n, a.op['-D']); }).join('\n');
        }
        if (a.op['-m'] || a.op['-M']) {
          var viejo = a.pos.length > 1 ? a.pos[0] : st.head;
          var nuevo = a.pos[a.pos.length - 1];
          if (!nuevo) throw fallo('fatal: falta el nombre nuevo: git branch -m nombre.');
          if (!tiene(st.branches, viejo)) throw fallo('error: la rama «' + viejo + '» no existe.');
          if (!esNombre(nuevo)) throw fallo('fatal: «' + nuevo + '» no es un nombre de rama válido.');
          if (nuevo === viejo) return '';
          if (tiene(st.branches, nuevo) && !a.op['-M']) throw fallo('fatal: ya existe una rama llamada «' + nuevo + '».');
          if (nuevo === st.head) throw fallo('fatal: no puedes reemplazar la rama en la que estás.');
          st.branches[nuevo] = st.branches[viejo];
          delete st.branches[viejo];
          if (st.sigue[viejo]) { st.sigue[nuevo] = st.sigue[viejo]; delete st.sigue[viejo]; }
          if (viejo === st.head) st.head = nuevo;
          return '';
        }
        if (a.pos.length) {
          maximo(a.pos, 2, 'git branch nombre');
          if (!punta()) throw fallo('fatal: haz el primer commit antes de crear ramas.');
          st.branches[a.pos[0]] = crearRama(a.pos[0], a.pos[1]);
          return '';
        }
        var l = a.op['-r'] ? [] : Object.keys(st.branches).sort().filter(function (b) { return st.branches[b]; }).map(function (b) {
          var c = commitPorId(st.branches[b]);
          return (b === st.head ? '* ' : '  ') + b + (a.op['-v'] || a.op['-vv'] ? '  ' + c.id + ' ' + c.msg : '');
        });
        if (a.op['-a'] || a.op['--all'] || a.op['-r']) l = l.concat(Object.keys(st.remoteBranches).map(function (b) { return '  remotes/' + b; }));
        return l.join('\n');
      },

      'switch': function (args) {
        var a = leerArgs(args, [], ['-c', '--create']);
        var nueva = a.op['-c'] || a.op['--create'];
        maximo(a.pos, 1, 'git switch rama');
        if (nueva) return cambiarANueva(nueva[0], a.pos[0]);
        if (!a.pos.length) throw fallo('fatal: falta el nombre de la rama.');
        return cambiarA(a.pos[0]);
      },

      checkout: function (args) {
        var a = leerArgs(args, [], ['-b']);
        if (a.op['-b']) return cambiarANueva(a.op['-b'][0], a.pos[0]);
        if (!a.pos.length) throw fallo('fatal: falta el nombre de la rama.');
        if (a.guiones === 0 || (!tiene(st.branches, a.pos[0]) && tiene(st.index, a.pos[0]))) return ORDENES.restore(a.pos);
        if (!tiene(st.branches, a.pos[0]) && commitPorId(a.pos[0])) throw fallo('error: esta práctica no permite ir a un commit suelto. Míralo con git show ' + a.pos[0] + ' o crea una rama ahí: git switch -c nombre ' + a.pos[0] + '.');
        return cambiarA(a.pos[0]);
      },

      merge: function (args) {
        var a = leerArgs(args, ['--no-ff', '--abort', '--no-edit', '--ff-only'], ['-m']);
        if (a.op['--abort']) {
          if (!st.fusion) throw fallo('fatal: no hay ninguna fusión para cancelar.');
          var h = arbol(punta());
          Object.keys(Object.assign({}, st.index, h)).concat(st.conflicts).forEach(function (f) {
            if (tiene(h, f)) st.working[f] = h[f]; else delete st.working[f];
          });
          st.index = clonarMapa(h);
          st.conflicts = [];
          st.fusion = null;
          return 'Fusión cancelada: todo quedó como antes.';
        }
        if (a.pos.length !== 1) throw fallo('fatal: indica una rama para fusionar, por ejemplo git merge feat/menu.');
        if (a.op['--ff-only'] && !antepasados(resolver(a.pos[0])).has(punta()) && !antepasados(punta()).has(resolver(a.pos[0]))) throw fallo('fatal: no se puede avanzar sin un commit de fusión.');
        return fusionar(a.pos[0], { noFf: a.op['--no-ff'], msg: a.op['-m'] && a.op['-m'][0] });
      },

      stash: function (args) {
        var sub = args[0] && args[0][0] !== '-' ? args[0] : 'push';
        var a = leerArgs(args[0] === sub ? args.slice(1) : args, ['-u', '--include-untracked'], ['-m', '--message']);
        if (sub === 'list') return st.stashes.map(function (s, i) { return 'stash@{' + i + '}: ' + s.msg; }).join('\n');
        if (sub === 'push') {
          sinFusion('usar stash');
          maximo(a.pos, 0, 'git stash push -m "mensaje"');
          if (!punta()) throw fallo('fatal: haz el primer commit antes de usar stash.');
          var nuevos = a.op['-u'] || a.op['--include-untracked'] ? sinSeguimiento() : [];
          if (!preparados().length && !modificados().length && !nuevos.length) {
            if (sinSeguimiento().length) throw fallo('No hay cambios para guardar: los archivos nuevos no entran en stash salvo con git stash -u.');
            return 'No hay cambios locales para guardar.';
          }
          var h = arbol(punta());
          var files = Object.create(null);
          Object.keys(st.index).concat(nuevos).forEach(function (f) { if (tiene(st.working, f)) files[f] = st.working[f]; });
          var c = commitPorId(punta());
          var msg = (a.op['-m'] || a.op['--message'] || [])[0];
          st.stashes.unshift({ msg: msg ? 'On ' + st.head + ': ' + msg : 'WIP on ' + st.head + ': ' + c.id + ' ' + c.msg, base: c.id, files: files, nuevos: nuevos });
          Object.keys(files).concat(Object.keys(st.index)).forEach(function (f) { if (!tiene(h, f)) delete st.working[f]; });
          Object.assign(st.working, h);
          st.index = clonarMapa(h);
          return 'Guardado en stash@{0}: ' + st.stashes[0].msg + '\nTu carpeta volvió al último commit.';
        }
        if (['pop', 'apply', 'drop'].indexOf(sub) < 0) throw fallo('error: «git stash ' + sub + '» no está en esta práctica. Usa push, list, pop, apply o drop.');
        var m = /^(?:stash@\{)?(\d+)\}?$/.exec(a.pos[0] || '0');
        var s = m && st.stashes[Number(m[1])];
        if (!s) throw fallo('error: no hay ningún stash guardado' + (a.pos[0] ? ' en ' + a.pos[0] : '') + '.');
        if (sub !== 'drop') {
          sinFusion('recuperar un stash');
          var base = arbol(s.base);
          var actual = arbol(punta());
          var u = unirArbol(base, actual, s.files, 'actual', 'stash');
          var tocados = Object.keys(Object.assign({}, base, s.files)).filter(function (f) { return base[f] !== s.files[f]; });
          var pisados = tocados.filter(function (f) { return st.working[f] !== actual[f] || (st.index[f] !== actual[f]); });
          if (pisados.length) throw fallo('error: tus cambios actuales en ' + pisados.join(', ') + ' se perderían. Guárdalos antes. El stash sigue guardado.');
          if (u.choques.length) throw fallo('error: el stash choca con tu versión de ' + u.choques.join(', ') + '. No se cambió nada y el stash sigue guardado.');
          tocados.forEach(function (f) {
            if (!tiene(u.files, f)) delete st.working[f];
            else { st.working[f] = u.files[f]; if (!tiene(st.index, f) && (s.nuevos || []).indexOf(f) < 0) st.index[f] = u.files[f]; }
          });
        }
        if (sub !== 'apply') st.stashes.splice(Number(m[1]), 1);
        return sub === 'drop' ? 'Stash eliminado.' : 'Cambios recuperados: ' + s.msg + (sub === 'pop' ? '\nEl stash se quitó de la pila.' : '');
      },

      revert: function (args) {
        var a = leerArgs(args, ['--no-edit']);
        if (a.pos.length !== 1) throw fallo('fatal: indica qué commit deshacer, por ejemplo git revert HEAD.');
        sinFusion('revertir');
        limpio('revertir', true);
        var c = commitPorId(resolver(a.pos[0]));
        if (c.parent2) throw fallo('error: ' + c.id + ' es una fusión y no se puede revertir en esta práctica.');
        var files = aplicar(arbol(punta()), c.id, true);
        if (igualArbol(files, arbol(punta()))) throw fallo('Nada que revertir: ese cambio ya no está.');
        moverA(files, 'revertir');
        var t = c.msg.split('\n')[0];
        return confirmar(/^Revert "/.test(t) ? t.replace('Revert', 'Reapply').replace(/"$/, '') + '"' : 'Revert "' + t + '"', files);
      },

      'cherry-pick': function (args) {
        var a = leerArgs(args, []);
        if (!a.pos.length) throw fallo('fatal: indica qué commit traer, por ejemplo git cherry-pick c3.');
        sinFusion('hacer cherry-pick');
        limpio('hacer cherry-pick', true);
        return a.pos.map(resolver).map(function (id) {
          var c = commitPorId(id);
          if (c.parent2) throw fallo('error: ' + id + ' es una fusión: elige un commit normal.');
          var files = aplicar(arbol(punta()), id, false);
          if (igualArbol(files, arbol(punta()))) throw fallo('El cambio de ' + id + ' ya está en esta rama: no hay nada que copiar.');
          moverA(files, 'hacer cherry-pick');
          return confirmar(c.msg, files);
        }).join('\n');
      },

      rebase: function (args) {
        var a = leerArgs(args, []);
        if (a.pos.length !== 1) throw fallo('fatal: indica la rama base, por ejemplo git rebase main.');
        sinFusion('hacer rebase');
        limpio('hacer rebase');
        var base = resolver(a.pos[0]);
        if (antepasados(punta()).has(base)) return 'La rama «' + st.head + '» ya está al día.';
        var deBase = antepasados(base);
        var propios = historia([punta()]).reverse().filter(function (c) { return !deBase.has(c.id) && !c.parent2; });
        var tip = base;
        var files = arbol(base);
        var plan = propios.map(function (c) { files = aplicar(files, c.id, false); return [c, files]; });
        moverA(files, 'hacer rebase');
        plan.forEach(function (p) {
          if (!igualArbol(p[1], arbol(tip))) tip = nuevoCommit(p[0].msg, st.head, p[1], tip);
        });
        st.branches[st.head] = tip;
        return 'Rebase terminado: «' + st.head + '» quedó encima de «' + a.pos[0] + '» con ' + plural(propios.length, 'commit reescrito', 'commits reescritos') + '.';
      },

      reset: function (args) {
        var a = leerArgs(args, ['--soft', '--mixed', '--hard']);
        var modo = a.op['--hard'] ? 'hard' : a.op['--soft'] ? 'soft' : 'mixed';
        if (a.pos.length && a.guiones === undefined && !tiene(st.branches, a.pos[0]) && a.pos.every(function (p) { return p === '.' || tiene(st.index, p); })) a.guiones = 0;
        if (a.guiones !== undefined && a.pos.length) return ORDENES.restore(['--staged'].concat(a.pos));
        maximo(a.pos, 1, 'git reset --soft HEAD~1');
        var id = resolver(a.pos[0]);
        if (modo === 'soft') sinFusion('hacer reset --soft');
        var files = arbol(id);
        if (modo === 'hard') {
          Object.keys(Object.assign({}, st.index, arbol(punta()))).concat(st.conflicts).forEach(function (f) { if (!tiene(files, f)) delete st.working[f]; });
          Object.assign(st.working, files);
        }
        if (modo !== 'soft') { st.index = clonarMapa(files); st.conflicts = []; st.fusion = null; }
        st.branches[st.head] = id;
        return modo === 'hard' ? 'HEAD está ahora en ' + id + ' ' + commitPorId(id).msg : '';
      },

      rm: function (args) {
        var a = leerArgs(args, ['--cached', '-f']);
        if (!a.pos.length) throw fallo('fatal: indica qué archivo quitar.');
        elegir(a.pos, Object.keys(st.index)).forEach(function (f) {
          if (!a.op['-f'] && !a.op['--cached'] && (st.index[f] !== arbol(punta())[f] || (tiene(st.working, f) && st.working[f] !== st.index[f]))) throw fallo('error: «' + f + '» tiene cambios sin guardar.');
          delete st.index[f];
          if (!a.op['--cached']) delete st.working[f];
        });
        return '';
      },

      remote: function (args) {
        var a = leerArgs(args, ['-v', '--verbose']);
        if (a.pos[0] === 'add') {
          if (a.pos.length !== 3) throw fallo('Uso: git remote add origin URL');
          if (!esNombre(a.pos[1])) throw fallo('fatal: «' + a.pos[1] + '» no es un nombre de remoto válido.');
          if (tiene(st.remotes, a.pos[1])) throw fallo('error: el remoto «' + a.pos[1] + '» ya existe. Cámbialo con git remote set-url ' + a.pos[1] + ' URL.');
          st.remotes[a.pos[1]] = a.pos[2];
          return '';
        }
        if (a.pos[0] === 'set-url' && a.pos.length === 3) { st.remotes[remoto(a.pos[1])] = a.pos[2]; return ''; }
        if ((a.pos[0] === 'remove' || a.pos[0] === 'rm') && a.pos.length === 2) {
          delete st.remotes[remoto(a.pos[1])];
          Object.keys(st.remoteBranches).forEach(function (k) { if (k.indexOf(a.pos[1] + '/') === 0) delete st.remoteBranches[k]; });
          Object.keys(st.sigue).forEach(function (k) { if (st.sigue[k].indexOf(a.pos[1] + '/') === 0) delete st.sigue[k]; });
          return '';
        }
        if (a.pos.length) throw fallo('error: «git remote ' + a.pos[0] + '» no está en esta práctica o le falta un dato.');
        var l = Object.keys(st.remotes);
        if (!l.length) return '(No hay remotos configurados.)';
        return l.map(function (r) { return a.op['-v'] || a.op['--verbose'] ? r + '\t' + st.remotes[r] + ' (fetch)\n' + r + '\t' + st.remotes[r] + ' (push)' : r; }).join('\n');
      },

      push: function (args) {
        var a = leerArgs(args, ['-u', '--set-upstream', '--tags', '-f', '--force', '--force-with-lease', '--delete', '-d']);
        var sigue = st.sigue[st.head];
        if (!a.pos.length && !sigue && !a.op['--tags']) {
          remoto('origin');
          throw fallo('fatal: la rama «' + st.head + '» no está vinculada con el servidor.\nUsa git push -u origin ' + st.head + '.');
        }
        var r = remoto(a.pos[0] || (sigue ? sigue.split('/')[0] : 'origin'));
        if (a.op['--tags']) return 'Etiquetas publicadas en ' + r + ': ' + (Object.keys(st.tags).join(', ') || 'ninguna') + '.';
        return (a.pos.length > 1 ? a.pos.slice(1) : [st.head]).map(function (b) {
          var k = r + '/' + b;
          if (a.op['--delete'] || a.op['-d']) {
            if (!tiene(st.servidor, k)) throw fallo('error: «' + b + '» no existe en ' + r + '.');
            delete st.servidor[k];
            delete st.remoteBranches[k];
            return 'Rama «' + b + '» borrada en ' + r + '.';
          }
          if (tiene(st.tags, b)) return 'Etiqueta «' + b + '» publicada en ' + r + '.';
          if (!st.branches[b]) throw fallo('error: no hay ninguna rama «' + b + '» con commits para subir.');
          if (a.op['-u'] || a.op['--set-upstream']) var vincular = true;
          if (st.servidor[k] && !antepasados(st.branches[b]).has(st.servidor[k]) && !(a.op['-f'] || a.op['--force'] || a.op['--force-with-lease'])) {
            throw fallo('! [rechazado] ' + b + ' -> ' + b + '\nEl servidor tiene commits que tú no tienes. Haz git pull antes de subir.');
          }
          var igual = st.servidor[k] === st.branches[b];
          st.servidor[k] = st.remoteBranches[k] = st.branches[b];
          if (vincular) st.sigue[b] = k;
          return (igual ? 'Todo está actualizado.' : 'Rama «' + b + '» publicada en ' + st.remotes[r] + '.') + (vincular ? '\nLa rama «' + b + '» quedó vinculada con «' + k + '».' : '');
        }).join('\n');
      },

      fetch: function (args) {
        var a = leerArgs(args, ['--all', '--prune', '-p', '--tags']);
        return traer(remoto(a.pos[0] || 'origin')) || 'No hay novedades en el servidor.';
      },

      pull: function (args) {
        var a = leerArgs(args, ['--rebase', '--ff-only', '--no-rebase']);
        var sigue = a.pos.length > 1 ? a.pos[0] + '/' + a.pos[1] : st.sigue[st.head];
        var r = remoto(a.pos[0] || (sigue ? sigue.split('/')[0] : 'origin'));
        sinFusion('hacer pull');
        var t = traer(r);
        if (!sigue) throw fallo((t ? t + '\n' : '') + 'La rama «' + st.head + '» no está vinculada con el servidor. Indica cuál: git pull origin ' + st.head + '.');
        if (!tiene(st.remoteBranches, sigue)) throw fallo('fatal: no existe la rama «' + sigue + '» en el servidor.');
        return (t ? t + '\n' : '') + (a.op['--rebase'] ? ORDENES.rebase([sigue]) : fusionar(sigue, {}));
      },

      tag: function (args) {
        var a = leerArgs(args, ['-a', '-d', '--delete', '-l', '--list'], ['-m']);
        if (a.op['-d'] || a.op['--delete']) {
          return a.pos.map(function (t) {
            if (!tiene(st.tags, t)) throw fallo('error: la etiqueta «' + t + '» no existe.');
            delete st.tags[t];
            return 'Etiqueta «' + t + '» eliminada.';
          }).join('\n');
        }
        if (!a.pos.length || a.op['-l'] || a.op['--list']) return Object.keys(st.tags).sort().join('\n');
        maximo(a.pos, 2, 'git tag v1.0.0');
        if (!esNombre(a.pos[0])) throw fallo('fatal: «' + a.pos[0] + '» no es un nombre de etiqueta válido.');
        if (tiene(st.tags, a.pos[0])) throw fallo('fatal: la etiqueta «' + a.pos[0] + '» ya existe.');
        if (a.op['-a'] && !a.op['-m']) throw fallo('error: aquí no se abre un editor. Usa git tag -a ' + a.pos[0] + ' -m "mensaje".');
        st.tags[a.pos[0]] = resolver(a.pos[1]);
        return '';
      },

      config: function () { return ''; }
    };

    // Órdenes de terminal para ver y cambiar archivos.
    var ARCHIVOS = {
      ls: function () { return Object.keys(st.working).sort().join('\n'); },
      echo: function (args) { return args.join(' '); },
      cat: function (args) {
        if (!args.length) throw fallo('cat: indica un archivo.');
        return args.map(function (f) {
          if (!tiene(st.working, f)) throw fallo('cat: ' + f + ': no existe el archivo.');
          return st.working[f].replace(/\n$/, '');
        }).join('\n');
      },
      touch: function (args) {
        if (!args.length) throw fallo('touch: indica un archivo.');
        args.forEach(function (f) {
          if (!esArchivo(f)) throw fallo('error: nombre de archivo inválido.');
          if (!tiene(st.working, f)) st.working[f] = '';
        });
        return '';
      },
      rm: function (args) {
        if (!args.length) throw fallo('rm: indica un archivo.');
        args.forEach(function (f) {
          if (!tiene(st.working, f)) throw fallo('rm: ' + f + ': no existe el archivo.');
          delete st.working[f];
        });
        return '';
      }
    };

    function ejecutarOrden(tok) {
      var corte = tok.findIndex(function (t) { return typeof t !== 'string'; });
      var destino = null;
      if (corte >= 0) {
        destino = tok[corte + 1];
        if (tok[0] !== 'echo' && tok[0] !== 'cat') throw fallo('error: aquí solo echo y cat pueden escribir en un archivo con >.');
        if (tok.length !== corte + 2 || !esArchivo(destino)) throw fallo('error: nombre de archivo inválido después de >.');
      }
      var out;
      if (tok[0] === 'git') {
        var sub = tok[1];
        if (!sub) throw fallo('Escribe una orden después de git, por ejemplo git status.');
        if (sub === '--version') return 'git version 2 (práctica de NEXUS)';
        if (!tiene(ORDENES, sub)) throw fallo('git: «' + sub + '» no es una orden de esta práctica. Puedes usar ' + Object.keys(ORDENES).join(', ') + '.');
        if (!st.initialized && sub !== 'init' && sub !== 'config') throw fallo('fatal: esta carpeta no es un repositorio Git. Ejecuta primero git init.');
        return ORDENES[sub](tok.slice(2));
      }
      if (!tiene(ARCHIVOS, tok[0])) throw fallo('error: «' + tok[0] + '» no está en la práctica de Git. Usa git, ls, cat, touch, rm o echo "texto" > archivo.');
      out = ARCHIVOS[tok[0]](corte >= 0 ? tok.slice(1, corte) : tok.slice(1));
      if (!destino) return out;
      st.working[destino] = (tok[corte].a === '>>' ? st.working[destino] || '' : '') + out + '\n';
      return '';
    }

    function ejecutarUna(linea) {
      var out = [];
      try {
        tokenizar(linea).reduce(function (ant, o) {
          if (o.si && !ant) return ant;
          var r = ejecutarOrden(o.tok);
          if (r) out.push(r);
          // Solo cuentan las órdenes que funcionaron.
          st.comandos.push(o.tok.map(function (t) { return typeof t === 'string' ? t : t.a; }).join(' '));
          return true;
        }, true);
        return { ok: true, out: out.join('\n') };
      } catch (e) {
        if (!e.git) throw e;
        return { ok: false, out: out.concat(e.message).join('\n') };
      }
    }

    function ejecutar(texto) {
      var crudo = String(texto || '');
      if (crudo.length > MAX_INPUT) return { ok: false, salida: 'Entrada demasiado larga (máximo 64 KB).', estado: estado() };
      var lineas = crudo.split(/\r?\n/).filter(function (l) { return l.trim() && l.trim()[0] !== '#'; });
      if (!lineas.length) return { ok: false, salida: 'Escribe al menos un comando git antes de ejecutar.', estado: estado() };
      if (lineas.length > MAX_CMDS) return { ok: false, salida: 'Demasiados comandos en un solo lote (máximo 40).', estado: estado() };
      var outs = [];
      var total = 0;
      var todoOk = true;
      var ultimoOk = true; // el estado de la terminal es el del último comando
      for (var i = 0; i < lineas.length; i++) {
        var res = ejecutarUna(lineas[i].trim());
        if (!res.ok) todoOk = false;
        ultimoOk = res.ok;
        var trozo = '$ ' + lineas[i].trim() + (res.out ? '\n' + res.out : '');
        if (total + trozo.length > MAX_OUTPUT) {
          outs.push('Salida truncada: límite máximo alcanzado (64 KB).');
          todoOk = false;
          break;
        }
        outs.push(trozo);
        total += trozo.length + 2;
      }
      return { ok: todoOk, ultimoOk: ultimoOk, salida: outs.join('\n\n'), estado: estado() };
    }

    function estado() {
      var vivos = alcanzables();
      var h = arbol(punta());
      var arriba = st.servidor[st.sigue[st.head]];
      return {
        initialized: st.initialized,
        head: st.head,
        branches: clonarMapa(st.branches),
        commits: st.commits.filter(function (c) { return vivos.has(c.id); }).map(function (c) {
          return { id: c.id, msg: c.msg, branch: c.branch, parent: c.parent, parent2: c.parent2, files: clonarMapa(c.files) };
        }),
        staged: preparados(),
        dirty: modificados(),
        working: Object.keys(st.working),
        carpeta: clonarMapa(st.working),
        preparacion: clonarMapa(st.index),
        stashes: st.stashes.length,
        remotes: clonarMapa(st.remotes),
        remoteBranches: clonarMapa(st.remoteBranches),
        tags: Object.keys(st.tags),
        etiquetas: clonarMapa(st.tags),
        conflicts: st.conflicts.slice(),
        nuevos: Object.keys(st.working).filter(function (f) { return !tiene(h, f); }),
        sinSeguimiento: sinSeguimiento(),
        remoteBehind: !!arriba && !antepasados(punta()).has(arriba),
        comandos: st.comandos.slice()
      };
    }

    function iniciar(e) {
      // La fusión en conflicto del escenario avisa con un error: aquí es lo esperado.
      try { inicializar(e); } catch (x) { if (!x.git) throw x; }
    }
    iniciar(esc);
    // El punto de partida completo, con lo que solo está en el servidor: el Git real (entornos/git-vm) lo recrea.
    function semilla() {
      return {
        initialized: st.initialized, head: st.head, commits: st.commits.slice(), branches: clonarMapa(st.branches), tags: clonarMapa(st.tags),
        remotes: clonarMapa(st.remotes), remoteBranches: clonarMapa(st.remoteBranches), servidor: clonarMapa(st.servidor), sigue: clonarMapa(st.sigue),
        index: clonarMapa(st.index), working: clonarMapa(st.working), stashes: st.stashes.slice(), fusion: st.fusion
      };
    }
    return { ejecutar: ejecutar, reiniciar: function (n) { iniciar(n || esc); }, estado: estado, semilla: semilla };
  }

  var api = { create: crearMotor };
  root.GitSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
