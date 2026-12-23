(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var SimRef = root.GitSim;
  if (!SimRef && typeof require === 'function') SimRef = require('./git-sim.js');

  var preRes = null;

  function run(texto, esc) {
    if (preRes) return { r: preRes, st: preRes.estado };
    var sim = SimRef.create(esc || {});
    var r = sim.ejecutar(texto);
    return { r: r, st: r.estado };
  }

  function hasCmd(st, re) {
    return st.comandos.some(function (c) { return re.test(c); });
  }

  function ok(msg) { return { ok: true, msg: msg }; }
  function no(msg) { return { ok: false, msg: msg }; }

  var VALIDADORES = Object.assign(Object.create(null), {
    'GIT-1.1.1': function (t, e) { var o = run(t, e); return o.st.initialized && hasCmd(o.st, /^git\s+init\b/) ? ok('¡Repositorio iniciado con git init!') : no('Ejecuta git init para crear el repositorio.'); },
    'GIT-1.2.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+status\b/) ? ok('¡Revisaste el estado del repositorio!') : no('Ejecuta git status.'); },
    'GIT-1.3.1': function (t, e) { var o = run(t, e); return o.st.staged.indexOf('index.html') >= 0 ? ok('¡index.html está listo en staging!') : no('Usa git add index.html.'); },
    'GIT-1.4.1': function (t, e) { var o = run(t, e); return o.st.commits.length >= 1 && hasCmd(o.st, /^git\s+commit\b/) ? ok('¡Guardaste tu primer commit!') : no('Usa git add index.html y git commit -m "mensaje".'); },
    'GIT-2.1.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+log\b/) ? ok('¡Consultaste el historial con git log!') : no('Ejecuta git log.'); },
    'GIT-2.2.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+log\s+.*--oneline/) ? ok('¡Vista compacta con --oneline lista!') : no('Ejecuta git log --oneline.'); },
    'GIT-2.3.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+diff\b/) ? ok('¡Revisaste tus cambios con git diff!') : no('Ejecuta git diff.'); },
    'GIT-2.4.1': function (t, e) { var o = run(t, e); return o.st.commits.length >= 2 && hasCmd(o.st, /^git\s+add\s+\./) ? ok('¡Guardaste todos los cambios con git add . y commit!') : no('Usa git add . y luego git commit -m "mensaje".'); },
    'GIT-3.1.1': function (t, e) { var o = run(t, e); return o.st.dirty.indexOf('app.js') < 0 && hasCmd(o.st, /^git\s+restore\s+app\.js/) ? ok('¡app.js fue restaurado al último commit!') : no('Usa git restore app.js.'); },
    'GIT-3.2.1': function (t, e) { var o = run(t, e); return o.st.staged.indexOf('borrador.txt') < 0 && hasCmd(o.st, /^git\s+restore\s+--staged\s+borrador\.txt/) ? ok('¡borrador.txt salió del área de preparación!') : no('Usa git restore --staged borrador.txt.'); },
    'GIT-3.3.1': function (t, e) { var o = run(t, e); return o.st.commits.length === 2 && hasCmd(o.st, /^git\s+commit\s+.*--amend/) ? ok('¡Corregiste el último mensaje con --amend!') : no('Usa git commit --amend -m "Agrega menú principal".'); },
    'GIT-3.4.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+show\b/) ? ok('¡Inspeccionaste el commit con git show!') : no('Ejecuta git show.'); },
    'GIT-4.1.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+branch\s*$/) ? ok('¡Listaste las ramas locales!') : no('Ejecuta git branch sin argumentos.'); },
    'GIT-4.2.1': function (t, e) { var o = run(t, e); return Object.prototype.hasOwnProperty.call(o.st.branches, 'feat/menu') ? ok('¡Rama feat/menu creada!') : no('Usa git branch feat/menu.'); },
    'GIT-4.3.1': function (t, e) { var o = run(t, e); return o.st.head === 'feat/menu' && hasCmd(o.st, /^git\s+switch\s+feat\/menu/) ? ok('¡Cambiaste a la rama feat/menu!') : no('Usa git switch feat/menu.'); },
    'GIT-4.4.1': function (t, e) { var o = run(t, e); return o.st.head === 'feat/perfil' && hasCmd(o.st, /^git\s+switch\s+-c\s+feat\/perfil/) ? ok('¡Creaste y cambiaste a feat/perfil en un solo paso!') : no('Usa git switch -c feat/perfil.'); },
    'GIT-5.1.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+merge\s+feat\/menu/) && o.st.commits.length >= 4 ? ok('¡Rama feat/menu unida en main!') : no('Ejecuta git merge feat/menu estando en main.'); },
    'GIT-5.2.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+merge\s+feat\/tema/) && o.st.commits.some(function (c) { return !!c.parent2; }) ? ok('¡Fusión de 3 vías completada!') : no('Ejecuta git merge feat/tema.'); },
    'GIT-5.3.1': function (t, e) { var o = run(t, e); return !Object.prototype.hasOwnProperty.call(o.st.branches, 'feat/menu') && hasCmd(o.st, /^git\s+branch\s+-d\s+feat\/menu/) ? ok('¡Rama feat/menu eliminada de forma segura!') : no('Usa git branch -d feat/menu.'); },
    'GIT-5.4.1': function (t, e) { var o = run(t, e); return Object.prototype.hasOwnProperty.call(o.st.branches, 'feat/pie') && o.st.head === 'main' && hasCmd(o.st, /^git\s+merge\s+feat\/pie/) ? ok('¡Ciclo completo de rama, commit y merge completado!') : no('Crea feat/pie, crea pie.html, haz add/commit, vuelve a main y haz git merge feat/pie.'); },
    'GIT-6.1.1': function (t, e) { var o = run(t, e); return o.st.stashes >= 1 && o.st.dirty.length === 0 ? ok('¡Cambios guardados en stash!') : no('Usa git stash.'); },
    'GIT-6.2.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+stash\s+pop\b/) && o.st.stashes === 0 ? ok('¡Stash recuperado con éxito!') : no('Usa git stash pop.'); },
    'GIT-6.3.1': function (t, e) { var o = run(t, e); return o.st.conflicts.length === 0 && o.st.commits.length >= 3 ? ok('¡Conflicto resuelto y confirmado!') : no('Ejecuta git add index.html y git commit -m "Resuelve conflicto".'); },
    'GIT-6.4.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+revert\b/) && o.st.commits.length >= 4 ? ok('¡Commit revertido de forma segura!') : no('Usa git revert HEAD.'); },
    'GIT-7.1.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+remote\s+-v\b/) ? ok('¡Remotos listados con git remote -v!') : no('Ejecuta git remote -v.'); },
    'GIT-7.2.1': function (t, e) { var o = run(t, e); return !!o.st.remotes.origin ? ok('¡Remoto origin configurado!') : no('Usa git remote add origin https://github.com/nexus/demo.git.'); },
    'GIT-7.3.1': function (t, e) { var o = run(t, e); return !!o.st.remoteBranches['origin/main'] ? ok('¡Rama main publicada en origin!') : no('Usa git push -u origin main.'); },
    'GIT-7.4.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+fetch\b/) ? ok('¡Consultaste novedades con git fetch!') : no('Ejecuta git fetch.'); },
    'GIT-8.1.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+pull\b/) && !o.st.remoteBehind ? ok('¡Rama sincronizada con git pull!') : no('Ejecuta git pull.'); },
    'GIT-8.2.1': function (t, e) { var o = run(t, e); return !!o.st.remoteBranches['origin/feat/buscador'] ? ok('¡Rama feat/buscador publicada en origin!') : no('Usa git push -u origin feat/buscador.'); },
    'GIT-8.3.1': function (t, e) { var o = run(t, e); return o.st.tags.indexOf('v1.0.0') >= 0 ? ok('¡Etiqueta v1.0.0 creada!') : no('Usa git tag v1.0.0.'); },
    'GIT-8.4.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+log\s+.*--graph/) ? ok('¡Mostraste el grafo de ramas!') : no('Ejecuta git log --graph --oneline.'); },
    'GIT-9.1.1': function (t, e) { var o = run(t, e); return !!o.st.remoteBranches['origin/feat/api'] && o.st.commits.length >= 3 ? ok('¡Rama feat/api lista para abrir PR!') : no('Crea feat/api, agrega api.js, haz commit y ejecuta git push -u origin feat/api.'); },
    'GIT-9.2.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+cherry-pick\s+c3\b/) && o.st.commits.length >= 4 ? ok('¡Commit c3 aplicado con cherry-pick!') : no('Usa git cherry-pick c3.'); },
    'GIT-9.3.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+rebase\s+main\b/) ? ok('¡Rama feat/perfil rebasada sobre main!') : no('Usa git rebase main.'); },
    'GIT-9.4.1': function (t, e) { var o = run(t, e); return hasCmd(o.st, /^git\s+merge\s+feat\/perfil/) && o.st.tags.indexOf('v2.0.0') >= 0 ? ok('¡Entrega cerrada con merge y tag v2.0.0!') : no('Ejecuta git merge feat/perfil y git tag v2.0.0.'); }
  });

  function validar(id, texto, escenario) {
    if (!Object.prototype.hasOwnProperty.call(VALIDADORES, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(texto || '');
    if (entrada.length > MAX_INPUT) return no('Entrada demasiado larga (máximo 64 KB).');
    try {
      return VALIDADORES[id](entrada, escenario);
    } catch (err) {
      return no('No se pudo validar tu comando en este momento.');
    }
  }

  function validarConResultado(id, texto, resOpt) {
    if (!resOpt || !resOpt.estado) return validar(id, texto, {});
    preRes = resOpt;
    try {
      return validar(id, texto, {});
    } finally {
      preRes = null;
    }
  }

  var api = { validar: validar, validarConResultado: validarConResultado, total: Object.keys(VALIDADORES).length };
  root.GitComprobar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
