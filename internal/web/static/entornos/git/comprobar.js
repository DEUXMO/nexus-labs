(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var SimRef = root.GitSim;
  if (!SimRef && typeof require === 'function') SimRef = require('./git-sim.js');

  var preRes = null;

  // Lo que miran los retos: el estado del repositorio y las órdenes que sí funcionaron.
  function run(texto, esc) {
    var st = preRes ? preRes.estado : SimRef.create(esc || {}).ejecutar(texto).estado;
    var commit = function (id) { return st.commits.filter(function (c) { return c.id === id; })[0] || null; };
    var ultimo = commit(st.branches[st.head]);
    return {
      st: st,
      commit: commit,
      ultimo: ultimo,
      enCommit: function (f) { return !!ultimo && typeof ultimo.files[f] === 'string'; },
      hizo: function (re) { return st.comandos.some(function (c) { return re.test(c); }); },
      desciende: function (id, de) {
        for (var c = commit(id); c; c = commit(c.parent)) if (c.id === de) return true;
        return false;
      }
    };
  }

  function limpia(o) { return !o.st.dirty.length && !o.st.staged.length && !o.st.sinSeguimiento.length; }

  function ok(msg) { return { ok: true, msg: msg }; }
  function no(msg) { return { ok: false, msg: msg }; }

  // [se cumple, mensaje si aprueba, mensaje si falta algo]
  var RETOS = {
    'GIT-1.1.1': [function (o) { return o.st.initialized && o.hizo(/^git init\b/); },
      '¡Repositorio iniciado con git init!',
      'Ejecuta git init para crear el repositorio.'],
    'GIT-1.2.1': [function (o) { return o.hizo(/^git status\b/); },
      '¡Revisaste el estado del repositorio!',
      'Ejecuta git status.'],
    'GIT-1.3.1': [function (o) { return o.st.staged.join() === 'index.html'; },
      '¡index.html está listo en staging!',
      'Usa git add index.html.'],
    'GIT-1.4.1': [function (o) { return o.st.commits.length >= 1 && o.enCommit('index.html'); },
      '¡Guardaste tu primer commit!',
      'Usa git add index.html y git commit -m "mensaje".'],
    'GIT-2.1.1': [function (o) { return o.hizo(/^git log\b/); },
      '¡Consultaste el historial con git log!',
      'Ejecuta git log.'],
    'GIT-2.2.1': [function (o) { return o.hizo(/^git log\b.*--oneline/); },
      '¡Vista compacta con --oneline lista!',
      'Ejecuta git log --oneline.'],
    'GIT-2.3.1': [function (o) { return o.hizo(/^git diff\b/); },
      '¡Revisaste tus cambios con git diff!',
      'Ejecuta git diff.'],
    'GIT-2.4.1': [function (o) { return o.st.commits.length >= 2 && limpia(o) && o.enCommit('styles.css') && o.hizo(/^git add (\.|-A|--all)( |$)/); },
      '¡Guardaste todos los cambios con git add . y commit!',
      'Usa git add . y luego git commit -m "mensaje".'],
    'GIT-3.1.1': [function (o) { return o.st.dirty.indexOf('app.js') < 0 && o.st.commits.length === 1 && o.hizo(/^git restore\b.*\bapp\.js/); },
      '¡app.js fue restaurado al último commit!',
      'Usa git restore app.js.'],
    'GIT-3.2.1': [function (o) { return o.st.staged.indexOf('borrador.txt') < 0 && o.st.carpeta['borrador.txt'] !== undefined && !o.enCommit('borrador.txt'); },
      '¡borrador.txt salió del área de preparación!',
      'Usa git restore --staged borrador.txt.'],
    'GIT-3.3.1': [function (o) { return o.st.commits.length === 2 && o.ultimo && o.ultimo.msg === 'Agrega menú principal'; },
      '¡Corregiste el último mensaje con --amend!',
      'Usa git commit --amend -m "Agrega menú principal".'],
    'GIT-3.4.1': [function (o) { return o.hizo(/^git show\b/); },
      '¡Inspeccionaste el commit con git show!',
      'Ejecuta git show.'],
    'GIT-4.1.1': [function (o) { return o.hizo(/^git branch( -a| -v| --all| --list)?$/); },
      '¡Listaste las ramas locales!',
      'Ejecuta git branch sin argumentos.'],
    'GIT-4.2.1': [function (o) { return o.st.head === 'main' && !!o.st.branches['feat/menu']; },
      '¡Rama feat/menu creada!',
      'Usa git branch feat/menu.'],
    'GIT-4.3.1': [function (o) { return o.st.head === 'feat/menu'; },
      '¡Cambiaste a la rama feat/menu!',
      'Usa git switch feat/menu.'],
    'GIT-4.4.1': [function (o) { return o.st.head === 'feat/perfil' && !!o.st.branches.main; },
      '¡Creaste y cambiaste a feat/perfil en un solo paso!',
      'Usa git switch -c feat/perfil.'],
    'GIT-5.1.1': [function (o) { return o.st.head === 'main' && o.enCommit('menu.html'); },
      '¡Rama feat/menu unida en main!',
      'Ejecuta git merge feat/menu estando en main.'],
    'GIT-5.2.1': [function (o) { return o.st.head === 'main' && o.enCommit('tema.css') && o.st.commits.some(function (c) { return !!c.parent2; }); },
      '¡Fusión de 3 vías completada!',
      'Ejecuta git merge feat/tema.'],
    'GIT-5.3.1': [function (o) { return !o.st.branches['feat/menu'] && !!o.st.branches.main; },
      '¡Rama feat/menu eliminada de forma segura!',
      'Usa git branch -d feat/menu.'],
    'GIT-5.4.1': [function (o) { return o.st.head === 'main' && o.enCommit('pie.html') && o.hizo(/^git merge\b.*feat\/pie/); },
      '¡Ciclo completo de rama, commit y merge completado!',
      'Crea feat/pie, crea pie.html, haz add/commit, vuelve a main y haz git merge feat/pie.'],
    'GIT-6.1.1': [function (o) { return o.st.stashes >= 1 && limpia(o); },
      '¡Cambios guardados en stash!',
      'Usa git stash.'],
    'GIT-6.2.1': [function (o) { return o.st.stashes === 0 && /recuperado/.test(o.st.carpeta['app.js']); },
      '¡Stash recuperado con éxito!',
      'Usa git stash pop.'],
    'GIT-6.3.1': [function (o) { return o.st.head === 'main' && !o.st.conflicts.length && o.ultimo && !!o.ultimo.parent2 && !/^(<{7}|={7}|>{7})/m.test(o.ultimo.files['index.html'] || '') && !!(o.ultimo.files['index.html'] || '').trim(); },
      '¡Conflicto resuelto y confirmado!',
      'Deja la versión correcta con echo "<h1>Hola equipo NEXUS</h1>" > index.html, y luego git add index.html y git commit -m "Resuelve conflicto".'],
    'GIT-6.4.1': [function (o) { return o.st.commits.length >= 4 && o.ultimo && /^Revert "Actualización 3"/.test(o.ultimo.msg); },
      '¡Commit revertido de forma segura!',
      'Usa git revert HEAD.'],
    'GIT-7.1.1': [function (o) { return o.hizo(/^git remote (-v|--verbose)$/); },
      '¡Remotos listados con git remote -v!',
      'Ejecuta git remote -v.'],
    'GIT-7.2.1': [function (o) { return /^https:\/\/github\.com\/nexus\/demo(\.git)?$/.test(o.st.remotes.origin || ''); },
      '¡Remoto origin configurado!',
      'Usa git remote add origin https://github.com/nexus/demo.git.'],
    'GIT-7.3.1': [function (o) { return !!o.st.branches.main && o.st.remoteBranches['origin/main'] === o.st.branches.main; },
      '¡Rama main publicada en origin!',
      'Usa git push -u origin main.'],
    'GIT-7.4.1': [function (o) { return o.hizo(/^git fetch\b/) && o.st.remoteBehind; },
      '¡Consultaste novedades con git fetch!',
      'Ejecuta git fetch.'],
    'GIT-8.1.1': [function (o) { return !o.st.remoteBehind && o.enCommit('equipo.md') && o.hizo(/^git pull\b/); },
      '¡Rama sincronizada con git pull!',
      'Ejecuta git pull.'],
    'GIT-8.2.1': [function (o) { return !!o.st.remoteBranches['origin/feat/buscador']; },
      '¡Rama feat/buscador publicada en origin!',
      'Usa git push -u origin feat/buscador.'],
    'GIT-8.3.1': [function (o) { return !!o.ultimo && o.st.etiquetas['v1.0.0'] === o.ultimo.id; },
      '¡Etiqueta v1.0.0 creada!',
      'Usa git tag v1.0.0.'],
    'GIT-8.4.1': [function (o) { return o.hizo(/^git log\b.*--graph/); },
      '¡Mostraste el grafo de ramas!',
      'Ejecuta git log --graph --oneline.'],
    'GIT-9.1.1': [function (o) { return !!o.st.remoteBranches['origin/feat/api'] && 'api.js' in (o.commit(o.st.remoteBranches['origin/feat/api']) || { files: {} }).files; },
      '¡Rama feat/api lista para abrir PR!',
      'Crea feat/api, agrega api.js, haz commit y ejecuta git push -u origin feat/api.'],
    'GIT-9.2.1': [function (o) { return o.st.head === 'main' && o.enCommit('fix.js') && o.hizo(/^git cherry-pick\b/); },
      '¡Commit c3 aplicado con cherry-pick!',
      'Usa git cherry-pick c3.'],
    'GIT-9.3.1': [function (o) { return o.st.head === 'feat/perfil' && o.desciende(o.st.branches['feat/perfil'], o.st.branches.main) && o.enCommit('perfil.js') && !o.st.commits.some(function (c) { return !!c.parent2; }); },
      '¡Rama feat/perfil rebasada sobre main!',
      'Usa git rebase main.'],
    'GIT-9.4.1': [function (o) { return o.st.head === 'main' && o.enCommit('perfil.js') && !!o.ultimo && o.st.etiquetas['v2.0.0'] === o.ultimo.id; },
      '¡Entrega cerrada con merge y tag v2.0.0!',
      'Ejecuta git merge feat/perfil y git tag v2.0.0.']
  };

  function validar(id, texto, escenario) {
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(texto || '');
    if (entrada.length > MAX_INPUT) return no('Entrada demasiado larga (máximo 64 KB).');
    try {
      return RETOS[id][0](run(entrada, escenario)) ? ok(RETOS[id][1]) : no(RETOS[id][2]);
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

  var api = { validar: validar, validarConResultado: validarConResultado, total: Object.keys(RETOS).length };
  root.GitComprobar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
