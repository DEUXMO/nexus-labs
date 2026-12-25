(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var MAX_CMDS = 40;
  var MAX_OUTPUT = 65536;
  var BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype']);

  function esClaveSegura(k) {
    return typeof k === 'string' && k.length > 0 && !BLOQUEADAS.has(k);
  }

  function objVacio() { return Object.create(null); }

  function clonarMapa(src) {
    var out = objVacio();
    if (!src || typeof src !== 'object') return out;
    var keys = Object.keys(src);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (esClaveSegura(k)) out[k] = src[k];
    }
    return out;
  }

  function aPlano(src) {
    var out = objVacio();
    var keys = Object.keys(src || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (esClaveSegura(k)) out[k] = src[k];
    }
    return out;
  }

  function tokenizar(linea) {
    var res = [];
    var actual = '';
    var comilla = '';
    for (var i = 0; i < linea.length; i++) {
      var ch = linea[i];
      if (comilla) {
        if (ch === '\\' && i + 1 < linea.length) { actual += linea[++i]; }
        else if (ch === comilla) comilla = '';
        else actual += ch;
      } else if (ch === '"' || ch === "'") {
        comilla = ch;
      } else if (/\s/.test(ch)) {
        if (actual) { res.push(actual); actual = ''; }
      } else {
        actual += ch;
      }
    }
    if (actual) res.push(actual);
    return res;
  }

  function crearMotor(escenario) {
    var esc = escenario || {};
    var st;

    function inicializar(e) {
      var cfg = e || {};
      st = {
        initialized: !!cfg.initialized,
        head: esClaveSegura(cfg.head) ? cfg.head : 'main',
        branches: objVacio(),
        commits: [],
        working: clonarMapa(cfg.working),
        dirty: clonarMapa(cfg.dirty),
        staged: objVacio(),
        stashes: Array.isArray(cfg.stashes) ? cfg.stashes.map(function (s) {
          return { msg: String(s.msg || 'WIP'), files: clonarMapa(s.files) };
        }) : [],
        remotes: clonarMapa(cfg.remotes),
        remoteBranches: objVacio(),
        tags: [],
        conflicts: Array.isArray(cfg.conflicts) ? cfg.conflicts.slice() : [],
        remoteBehind: !!cfg.remoteBehind,
        comandos: [],
        salida: [],
        seq: 0
      };

      if (st.initialized) {
        st.branches.main = null;
      }

      var baseFiles = clonarMapa(cfg.working);
      if (Object.keys(baseFiles).length === 0 && cfg.seedCommits) {
        baseFiles['README.md'] = '# Proyecto NEXUS\n';
        baseFiles['app.js'] = 'console.log("hola");\n';
      }

      function nuevoCommit(msg, branch, files, parent2) {
        st.seq++;
        var id = 'c' + st.seq;
        var parent = st.branches[branch] || null;
        var c = { id: id, msg: msg, branch: branch, parent: parent, parent2: parent2 || null, files: clonarMapa(files) };
        st.commits.push(c);
        st.branches[branch] = id;
        return c;
      }

      var numSeed = typeof cfg.seedCommits === 'number' ? Math.min(cfg.seedCommits, 10) : 0;
      for (var i = 1; i <= numSeed; i++) {
        var msg = i === 1 ? 'Commit inicial' : (i === 2 ? 'Agrega estilos base' : 'Actualización ' + i);
        nuevoCommit(msg, 'main', baseFiles, null);
      }
      if (numSeed > 0) {
        st.working = clonarMapa(baseFiles);
      }

      if (cfg.dirty && typeof cfg.dirty === 'object') {
        Object.keys(cfg.dirty).forEach(function (f) {
          if (esClaveSegura(f)) st.working[f] = String(cfg.dirty[f]);
        });
      }

      if (Array.isArray(cfg.staged)) {
        cfg.staged.forEach(function (f) {
          if (esClaveSegura(f)) st.staged[f] = st.working[f] || 'contenido';
        });
      }

      if (Array.isArray(cfg.extraBranches)) {
        cfg.extraBranches.forEach(function (b) {
          if (esClaveSegura(b) && !Object.prototype.hasOwnProperty.call(st.branches, b)) {
            st.branches[b] = st.branches.main || null;
          }
        });
      }

      if (cfg.branchWithCommit && esClaveSegura(cfg.branchWithCommit.name)) {
        var bw = cfg.branchWithCommit;
        st.branches[bw.name] = st.branches.main || null;
        var bf = clonarMapa(baseFiles);
        if (esClaveSegura(bw.file)) bf[bw.file] = '// ' + bw.file + '\n';
        nuevoCommit(bw.msg || 'Cambio en ' + bw.name, bw.name, bf, null);
      }

      if (cfg.divergentBranch && esClaveSegura(cfg.divergentBranch.name)) {
        var dw = cfg.divergentBranch;
        var baseTip = st.branches.main || null;
        st.branches[dw.name] = baseTip;
        var df = clonarMapa(baseFiles);
        if (esClaveSegura(dw.file)) df[dw.file] = '// ' + dw.file + '\n';
        nuevoCommit(dw.msg || 'Cambio en ' + dw.name, dw.name, df, null);
        nuevoCommit('Avance en main', 'main', baseFiles, null);
      }

      if (Array.isArray(cfg.conflicts) && cfg.conflicts.length > 0) {
        cfg.conflicts.forEach(function (f) {
          if (esClaveSegura(f)) st.working[f] = '<<<<<<< HEAD\nactual\n=======\notra\n>>>>>>> feat\n';
        });
      }

      if (typeof cfg.head === 'string' && esClaveSegura(cfg.head)) {
        if (!Object.prototype.hasOwnProperty.call(st.branches, cfg.head) && st.initialized) {
          st.branches[cfg.head] = st.branches.main || null;
        }
        st.head = cfg.head;
      }

      st._nuevoCommit = nuevoCommit;
    }

    inicializar(esc);

    function commitPorId(id) {
      for (var i = 0; i < st.commits.length; i++) {
        if (st.commits[i].id === id) return st.commits[i];
      }
      return null;
    }

    function okRes(out) { return { ok: true, out: out }; }
    function errRes(out) { return { ok: false, out: out }; }

    function ejecutarUna(rawLine) {
      var line = rawLine.trim();
      if (!line || line[0] === '#') return okRes('');
      st.comandos.push(line);

      // Comandos auxiliares para simular edición de archivos (análisis lineal sin retroceso).
      if (line.indexOf('echo ') === 0 || line.indexOf('echo\t') === 0) {
        var posRedir = line.lastIndexOf('>');
        if (posRedir > 4) {
          var crudoTxt = line.slice(4, posRedir).trim();
          var target = line.slice(posRedir + 1).trim();
          if (crudoTxt && /^[a-zA-Z0-9_./-]+$/.test(target)) {
            if (!esClaveSegura(target)) return errRes('error: nombre de archivo inválido.');
            var txt = crudoTxt;
            if ((txt[0] === '"' && txt[txt.length - 1] === '"') || (txt[0] === "'" && txt[txt.length - 1] === "'")) {
              txt = txt.slice(1, -1);
            }
            st.working[target] = txt + '\n';
            st.dirty[target] = txt + '\n';
            return okRes('');
          }
        }
      }

      var tok = tokenizar(line);
      if (tok.length === 0) return okRes('');

      if (tok[0] === 'touch' && tok[1]) {
        if (!esClaveSegura(tok[1])) return errRes('error: nombre de archivo inválido.');
        st.working[tok[1]] = st.working[tok[1]] || '// nuevo\n';
        st.dirty[tok[1]] = st.working[tok[1]];
        return okRes('');
      }

      if (tok[0] !== 'git') {
        return errRes('error: comando no reconocido en la práctica de Git: ' + tok[0] + ' (usa comandos git, touch o echo > archivo).');
      }

      var sub = tok[1] || '';
      if (sub === 'init') {
        st.initialized = true;
        if (!Object.prototype.hasOwnProperty.call(st.branches, 'main')) {
          st.branches.main = null;
          st.head = 'main';
        }
        return okRes('Repositorio Git vacío inicializado en .git/');
      }

      if (!st.initialized) {
        return errRes('fatal: no es un repositorio Git. Ejecuta primero «git init».');
      }

      if (sub === 'status') {
        var lines = ['En la rama ' + st.head];
        if (st.conflicts.length > 0) {
          lines.push('Rutas no fusionadas (conflictos): ' + st.conflicts.join(', '));
        }
        var stKeys = Object.keys(st.staged);
        if (stKeys.length > 0) lines.push('Cambios preparados: ' + stKeys.join(', '));
        var dKeys = Object.keys(st.dirty);
        if (dKeys.length > 0) lines.push('Archivos modificados: ' + dKeys.join(', '));
        if (stKeys.length === 0 && dKeys.length === 0 && st.conflicts.length === 0) {
          var sinSeg = sinCommit();
          if (sinSeg.length > 0) lines.push('Archivos sin seguimiento: ' + sinSeg.join(', '));
          else lines.push('Nada para confirmar, el árbol de trabajo está limpio.');
        }
        return okRes(lines.join('\n'));
      }

      if (sub === 'add') {
        var arg = tok[2];
        if (!arg) return errRes('fatal: indica qué archivo agregar (p. ej. git add index.html o git add .).');
        if (arg === '.' || arg === '-A') {
          Object.keys(st.working).forEach(function (f) { st.staged[f] = st.working[f]; });
          st.dirty = objVacio();
          st.conflicts = [];
          return okRes('Todos los cambios fueron añadidos al área de preparación.');
        }
        if (!esClaveSegura(arg)) return errRes('error: ruta de archivo no permitida.');
        if (!Object.prototype.hasOwnProperty.call(st.working, arg)) {
          return errRes('fatal: ruta «' + arg + '» no existe en la carpeta de trabajo.');
        }
        st.staged[arg] = st.working[arg];
        delete st.dirty[arg];
        st.conflicts = st.conflicts.filter(function (c) { return c !== arg; });
        return okRes('Agregado «' + arg + '» al área de preparación.');
      }

      if (sub === 'commit') {
        var amend = tok.indexOf('--amend') >= 0;
        var mIdx = tok.indexOf('-m');
        var msg = mIdx >= 0 && tok[mIdx + 1] ? tok[mIdx + 1] : '';
        if (amend) {
          if (st.commits.length === 0) return errRes('fatal: no hay commits para corregir.');
          var ult = st.commits[st.commits.length - 1];
          if (msg) ult.msg = msg;
          return okRes('[' + st.head + ' ' + ult.id + '] ' + ult.msg + ' (corregido)');
        }
        if (!msg) return errRes('error: falta el mensaje del commit. Usa git commit -m "tu mensaje".');
        if (Object.keys(st.staged).length === 0) return errRes('Nada preparado para commit. Usa primero git add.');
        var mergedFiles = clonarMapa(st.commits.length ? st.commits[st.commits.length - 1].files : objVacio());
        Object.keys(st.staged).forEach(function (f) { mergedFiles[f] = st.staged[f]; });
        var c = st._nuevoCommit(msg, st.head, mergedFiles, null);
        st.staged = objVacio();
        st.conflicts = [];
        return okRes('[' + st.head + ' ' + c.id + '] ' + c.msg);
      }

      if (sub === 'log') {
        var oneline = tok.indexOf('--oneline') >= 0;
        var graph = tok.indexOf('--graph') >= 0;
        if (st.commits.length === 0) return errRes('fatal: tu rama aún no tiene commits.');
        return okRes(st.commits.slice().reverse().map(function (c, i) {
          var pref = graph ? (c.parent2 ? '*   ' : (i % 2 === 1 && st.commits.length > 2 ? '| * ' : '* ')) : '';
          if (oneline) return pref + c.id + ' (' + c.branch + ') ' + c.msg;
          return 'commit ' + c.id + ' [' + c.branch + ']\n    ' + c.msg;
        }).join('\n'));
      }

      if (sub === 'diff') {
        var dk = Object.keys(st.dirty);
        if (dk.length === 0) return okRes('No hay cambios sin preparar.');
        return okRes(dk.map(function (f) {
          return 'diff --git a/' + f + ' b/' + f + '\n+ ' + String(st.dirty[f]).trim();
        }).join('\n'));
      }

      if (sub === 'show') {
        if (st.commits.length === 0) return errRes('fatal: no hay commits para mostrar.');
        var sc = st.commits[st.commits.length - 1];
        return okRes('commit ' + sc.id + ' (' + sc.branch + ')\n    ' + sc.msg + '\nArchivos: ' + Object.keys(sc.files).join(', '));
      }

      if (sub === 'restore') {
        if (tok[2] === '--staged' && tok[3]) {
          if (!esClaveSegura(tok[3])) return errRes('error: ruta de archivo no permitida.');
          delete st.staged[tok[3]];
          return okRes('Quitado «' + tok[3] + '» del área de preparación.');
        }
        if (tok[2] && esClaveSegura(tok[2])) {
          delete st.dirty[tok[2]];
          if (st.commits.length > 0 && Object.prototype.hasOwnProperty.call(st.commits[st.commits.length - 1].files, tok[2])) {
            st.working[tok[2]] = st.commits[st.commits.length - 1].files[tok[2]];
          }
          return okRes('Archivo «' + tok[2] + '» restaurado al último commit.');
        }
        return errRes('error: indica el archivo a restaurar.');
      }

      if (sub === 'branch') {
        if (!tok[2]) {
          return okRes(Object.keys(st.branches).map(function (b) {
            return (b === st.head ? '* ' : '  ') + b;
          }).join('\n'));
        }
        if ((tok[2] === '-d' || tok[2] === '-D') && tok[3]) {
          var delB = tok[3];
          if (delB === st.head) return errRes('error: no puedes borrar la rama activa «' + delB + '».');
          if (!Object.prototype.hasOwnProperty.call(st.branches, delB)) return errRes('error: la rama «' + delB + '» no existe.');
          delete st.branches[delB];
          return okRes('Rama «' + delB + '» eliminada.');
        }
        if (esClaveSegura(tok[2])) {
          st.branches[tok[2]] = st.branches[st.head] || null;
          return okRes('Rama «' + tok[2] + '» creada.');
        }
        return errRes('error: nombre de rama no válido.');
      }

      if (sub === 'switch' || sub === 'checkout') {
        if ((tok[2] === '-c' || tok[2] === '-b') && tok[3] && esClaveSegura(tok[3])) {
          st.branches[tok[3]] = st.branches[st.head] || null;
          st.head = tok[3];
          return okRes('Cambiado a nueva rama «' + tok[3] + '».');
        }
        if (tok[2] && esClaveSegura(tok[2])) {
          if (!Object.prototype.hasOwnProperty.call(st.branches, tok[2])) {
            return errRes('fatal: la rama «' + tok[2] + '» no existe.');
          }
          st.head = tok[2];
          return okRes('Cambiado a la rama «' + tok[2] + '».');
        }
        return errRes('error: indica el nombre de la rama.');
      }

      if (sub === 'merge') {
        var fromB = tok[2];
        if (!fromB || !Object.prototype.hasOwnProperty.call(st.branches, fromB)) {
          return errRes('fatal: la rama «' + (fromB || '') + '» no existe.');
        }
        var targetTip = st.branches[fromB];
        var myTip = st.branches[st.head];
        if (targetTip && myTip !== targetTip) {
          var fromC = commitPorId(targetTip);
          var fMerged = clonarMapa(st.commits.length ? st.commits[st.commits.length - 1].files : objVacio());
          if (fromC) Object.keys(fromC.files).forEach(function (k) { fMerged[k] = fromC.files[k]; });
          st._nuevoCommit('Merge branch \'' + fromB + '\' into ' + st.head, st.head, fMerged, targetTip);
        }
        return okRes('Rama «' + fromB + '» integrada en «' + st.head + '».');
      }

      if (sub === 'stash') {
        if (tok[2] === 'pop') {
          if (st.stashes.length === 0) return errRes('No hay stashes guardados.');
          var pop = st.stashes.pop();
          Object.keys(pop.files).forEach(function (f) {
            st.working[f] = pop.files[f];
            st.dirty[f] = pop.files[f];
          });
          return okRes('Stash aplicado y eliminado: ' + pop.msg);
        }
        if (Object.keys(st.dirty).length === 0) return errRes('No hay cambios locales para guardar en stash.');
        st.stashes.push({ msg: 'WIP en ' + st.head, files: clonarMapa(st.dirty) });
        st.dirty = objVacio();
        return okRes('Cambios guardados en stash@{0}.');
      }

      if (sub === 'revert') {
        if (st.commits.length === 0) return errRes('fatal: no hay commits para revertir.');
        var rev = commitPorId(st.branches[st.head]) || st.commits[st.commits.length - 1];
        st._nuevoCommit('Revert "' + rev.msg + '"', st.head, rev.files, null);
        return okRes('Commit de reversión creado para ' + rev.id + '.');
      }

      if (sub === 'remote') {
        if (tok[2] === 'add' && tok[3] && tok[4] && esClaveSegura(tok[3])) {
          st.remotes[tok[3]] = tok[4];
          return okRes('Remoto «' + tok[3] + '» agregado: ' + tok[4]);
        }
        var rKeys = Object.keys(st.remotes);
        if (rKeys.length === 0) return okRes('(sin remotos configurados)');
        return okRes(rKeys.map(function (r) {
          return r + '\t' + st.remotes[r] + ' (fetch)\n' + r + '\t' + st.remotes[r] + ' (push)';
        }).join('\n'));
      }

      if (sub === 'push') {
        var rName = tok.filter(function (t, idx) { return idx >= 2 && t[0] !== '-'; })[0] || 'origin';
        var bName = tok.filter(function (t, idx) { return idx >= 2 && t[0] !== '-'; })[1] || st.head;
        if (!Object.prototype.hasOwnProperty.call(st.remotes, rName)) {
          return errRes('fatal: el remoto «' + rName + '» no está configurado.');
        }
        if (esClaveSegura(bName)) {
          st.remoteBranches[rName + '/' + bName] = st.branches[bName] || st.branches[st.head];
        }
        return okRes('Rama «' + bName + '» publicada en ' + rName + '/' + bName + '.');
      }

      if (sub === 'fetch') {
        return okRes('Novedades consultadas desde origin sin modificar tu rama local.');
      }

      if (sub === 'pull') {
        if (st.remoteBehind) {
          st._nuevoCommit('Actualización remota desde origin/' + st.head, st.head, st.working, null);
          st.remoteBehind = false;
        }
        return okRes('Rama «' + st.head + '» sincronizada con origin/' + st.head + '.');
      }

      if (sub === 'tag') {
        if (!tok[2]) return okRes(st.tags.join('\n') || '(sin etiquetas)');
        st.tags.push(tok[2]);
        return okRes('Etiqueta «' + tok[2] + '» creada.');
      }

      if (sub === 'cherry-pick' && tok[2]) {
        var srcC = commitPorId(tok[2]);
        if (!srcC) return errRes('fatal: no se encontró el commit ' + tok[2] + '.');
        st._nuevoCommit(srcC.msg + ' (cherry-pick ' + srcC.id + ')', st.head, srcC.files, null);
        return okRes('Commit ' + srcC.id + ' aplicado en ' + st.head + '.');
      }

      if (sub === 'rebase' && tok[2]) {
        if (!Object.prototype.hasOwnProperty.call(st.branches, tok[2])) {
          return errRes('fatal: la rama «' + tok[2] + '» no existe.');
        }
        var bTip = commitPorId(st.branches[st.head]);
        if (bTip && bTip.id !== st.branches[tok[2]]) {
          bTip.parent = st.branches[tok[2]];
        }
        return okRes('Rama «' + st.head + '» rebasada sobre «' + tok[2] + '».');
      }

      return errRes('git: «' + sub + '» no es un subcomando simulado en esta práctica.');
    }

    function ejecutar(texto) {
      var crudo = String(texto || '');
      if (crudo.length > MAX_INPUT) {
        return { ok: false, salida: 'Entrada demasiado larga (máximo 64 KB).', estado: estado() };
      }
      var lineas = crudo.split(/\r?\n/).filter(function (l) { return l.trim() && l.trim()[0] !== '#'; });
      if (lineas.length === 0) {
        return { ok: false, salida: 'Escribe al menos un comando git antes de ejecutar.', estado: estado() };
      }
      if (lineas.length > MAX_CMDS) {
        return { ok: false, salida: 'Demasiados comandos en un solo lote (máximo 40).', estado: estado() };
      }
      var outs = [];
      var salidaTotal = 0;
      var todoOk = true;
      var ultimoOk = true; // el estado de la terminal es el del último comando
      try {
        for (var i = 0; i < lineas.length; i++) {
          var res = ejecutarUna(lineas[i]);
          if (!res.ok) todoOk = false;
          ultimoOk = res.ok;
          var trozo = '$ ' + lineas[i].trim() + (res.out ? '\n' + res.out : '');
          if (salidaTotal + trozo.length > MAX_OUTPUT) {
            outs.push('Salida truncada: límite máximo alcanzado (64 KB).');
            todoOk = false;
            break;
          }
          outs.push(trozo);
          salidaTotal += trozo.length + 2;
        }
      } catch (err) {
        return { ok: false, salida: 'Error al ejecutar los comandos.', estado: estado() };
      }
      var txt = outs.join('\n\n');
      st.salida = outs.slice();
      return { ok: todoOk, ultimoOk: ultimoOk, salida: txt, estado: estado() };
    }

    function reiniciar(nuevoEsc) {
      inicializar(nuevoEsc || esc);
    }

    // Archivos de la carpeta que todavía no están en el último commit.
    function sinCommit() {
      var ultimo = st.commits[st.commits.length - 1];
      return Object.keys(st.working).filter(function (f) {
        return !ultimo || !Object.prototype.hasOwnProperty.call(ultimo.files, f);
      });
    }

    function estado() {
      return {
        initialized: st.initialized,
        head: st.head,
        branches: aPlano(st.branches),
        commits: st.commits.map(function (c) { return { id: c.id, msg: c.msg, branch: c.branch, parent: c.parent, parent2: c.parent2 }; }),
        staged: Object.keys(st.staged),
        dirty: Object.keys(st.dirty),
        working: Object.keys(st.working),
        stashes: st.stashes.length,
        remotes: aPlano(st.remotes),
        remoteBranches: aPlano(st.remoteBranches),
        tags: st.tags.slice(),
        conflicts: st.conflicts.slice(),
        nuevos: sinCommit(),
        sinSeguimiento: sinCommit().filter(function (f) { return !Object.prototype.hasOwnProperty.call(st.staged, f); }),
        remoteBehind: st.remoteBehind,
        comandos: st.comandos.slice()
      };
    }

    return { ejecutar: ejecutar, reiniciar: reiniciar, estado: estado };
  }

  var api = { create: crearMotor };
  root.GitSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
