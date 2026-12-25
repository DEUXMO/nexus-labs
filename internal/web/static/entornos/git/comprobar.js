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

  // ---------- Ayudas del proyecto final (GIT-10) ----------
  // Commits a los que se llega desde «id» siguiendo los dos padres de cada fusión.
  function alcance(o, id) {
    var vistos = Object.create(null);
    var cola = [id];
    while (cola.length) {
      var c = o.commit(cola.pop());
      if (!c || vistos[c.id]) continue;
      vistos[c.id] = c;
      cola.push(c.parent, c.parent2);
    }
    return vistos;
  }
  function llegaA(o, desde, msg) {
    var v = alcance(o, desde);
    return Object.keys(v).some(function (k) { return v[k].msg === msg; });
  }
  function archivo(o, rama, f) {
    var c = o.commit(o.st.branches[rama]);
    return c && typeof c.files[f] === 'string' ? c.files[f] : '';
  }
  function conMarcas(o, id) {
    var c = o.commit(id);
    if (!c) return '';
    return Object.keys(c.files).filter(function (f) { return /^(<{7}|={7}|>{7})/m.test(c.files[f]); }).join(', ');
  }
  var GENERICO = /^(wip|cambios?|arreglos?|update|updates|fix|varios|commit|test|prueba|asdf|listo|ok|\.+)$/i;
  function mensajeClaro(m) { m = String(m || '').trim(); return m.length >= 10 && !GENERICO.test(m) && !/^(wip|fix)\b/i.test(m); }
  // Commits nuevos de una rama: los que no vienen de main ni son fusiones ni estaban en el escenario.
  function propios(o, rama, deEscenario) {
    var main = alcance(o, o.st.branches.main);
    var v = alcance(o, o.st.branches[rama]);
    return Object.keys(v).map(function (k) { return v[k]; }).filter(function (c) {
      return !main[c.id] && !c.parent2 && (deEscenario || []).indexOf(c.msg) < 0;
    });
  }
  function precioBien(t) { return /^const envio = 7;$/m.test(t) && /^const iva = 0\.19;$/m.test(t) && (t.match(/^const envio/mg) || []).length === 1; }
  var EQUIPO = 'Sube el envío a 7';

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
      'Ejecuta git merge feat/perfil y git tag v2.0.0.'],

    // ---------- GIT-10 · Proyecto final: sacar la versión 3.0 con tu equipo ----------
    'GIT-10.1.1': [function (o) {
      var t = o.st.carpeta['precios.js'] || '';
      if (o.st.remoteBehind) return 'Todavía no tienes el cambio de tu compañera: guarda lo tuyo con git stash y luego haz git pull.';
      if (o.st.stashes) return 'Tu descuento sigue guardado en el stash: recupéralo con git stash pop.';
      if (!/envio = 7/.test(t)) return 'En precios.js falta el envío a 7 que subió el equipo.';
      if (!/descuento/.test(t)) return 'Se perdió tu línea del descuento en precios.js. Usa git stash antes del pull y git stash pop después.';
      return true;
    }, '¡Al día! Trajiste el cambio del equipo sin perder tu descuento.', 'Usa git stash, git pull y git stash pop.'],

    'GIT-10.1.2': [function (o) {
      if (o.st.head !== 'feat/carrito') return 'Termina en tu rama feat/carrito: ahí es donde necesitas lo del equipo.';
      if (!llegaA(o, o.st.branches['feat/carrito'], EQUIPO)) return 'feat/carrito todavía no tiene el envío a 7 del equipo. Tu rama no está vinculada al servidor: trae main.';
      if (!archivo(o, 'feat/carrito', 'carrito.js')) return 'Se perdió carrito.js de tu rama.';
      if (o.st.conflicts.length) return 'Quedó una fusión sin terminar.';
      return true;
    }, '¡Tu rama ya tiene lo último del equipo!', 'Actualiza main con git pull y llévalo a feat/carrito con git merge main (o git pull origin main).'],

    'GIT-10.1.3': [function (o) {
      if (o.st.head !== 'feat/carrito') return 'Termina en tu rama feat/carrito.';
      if (!llegaA(o, o.st.branches['feat/carrito'], EQUIPO)) return 'feat/carrito todavía no tiene el envío a 7 del equipo.';
      if (o.st.stashes) return 'Tu función sigue en el stash: recupérala con git stash pop.';
      if (!/agregar/.test(archivo(o, 'feat/carrito', 'carrito.js'))) return 'La función agregar no está guardada en un commit de feat/carrito.';
      if (!limpia(o)) return 'Quedan cambios sin guardar: revisa git status.';
      var nuevos = propios(o, 'feat/carrito', ['Empieza el carrito']);
      if (!nuevos.length || !nuevos.every(function (c) { return mensajeClaro(c.msg); })) return 'Ponle a tu commit un mensaje que diga qué hace, por ejemplo "Agrega productos al carrito".';
      return true;
    }, '¡Listo para empezar el día: tu función guardada y la rama al día!', 'Trae lo del equipo, recupera tu función y guárdala con un commit claro.'],

    'GIT-10.2.1': [function (o) {
      if (o.st.head !== 'feat/carrito') return 'Trabaja en la rama feat/carrito.';
      var nuevos = propios(o, 'feat/carrito', ['Empieza el carrito']);
      var t = archivo(o, 'feat/carrito', 'carrito.js');
      if (!/agregar/.test(t) || !/total/.test(t)) return 'En el último commit de carrito.js deben estar las dos funciones: agregar y total.';
      if (nuevos.length < 2) return 'Guarda cada función en su propio commit: uno para agregar y otro para total.';
      var msgs = nuevos.map(function (c) { return c.msg.trim().toLowerCase(); });
      if (!nuevos.every(function (c) { return mensajeClaro(c.msg); }) || msgs.some(function (m, i) { return msgs.indexOf(m) !== i; })) {
        return 'Cada commit necesita un mensaje distinto que diga qué hace, como "Calcula el total del carrito". "cambios" o "wip" no sirven.';
      }
      if (!limpia(o)) return 'Quedan cambios sin guardar: revisa git status.';
      return true;
    }, '¡Dos commits pequeños y claros: así se revisa fácil!', 'Haz un commit para agregar y otro para total, con mensajes claros.'],

    'GIT-10.2.2': [function (o) {
      if (o.st.head !== 'feat/carrito') return 'Trabaja en la rama feat/carrito.';
      if (o.st.sinSeguimiento.indexOf('descuento.js') >= 0) return 'descuento.js sigue sin seguimiento: git commit -a no incluye archivos nuevos. Agrégalo con git add.';
      if (!archivo(o, 'feat/carrito', 'descuento.js')) return 'descuento.js no está en ningún commit de feat/carrito.';
      if (!/agregar/.test(archivo(o, 'feat/carrito', 'carrito.js'))) return 'Tu cambio de carrito.js no está en un commit.';
      if (!limpia(o)) return 'Quedan cambios sin guardar: revisa git status.';
      if (!propios(o, 'feat/carrito', ['Empieza el carrito']).every(function (c) { return mensajeClaro(c.msg); })) return 'Usa mensajes que digan qué hace cada commit.';
      return true;
    }, '¡No se quedó nada afuera! Revisar git status antes de subir evita sorpresas.', 'Agrega descuento.js y carrito.js con git add y guárdalos con un commit claro.'],

    'GIT-10.2.3': [function (o) {
      var punta = o.st.branches['feat/carrito'];
      if (!/agregar/.test(archivo(o, 'feat/carrito', 'carrito.js'))) return 'Primero guarda la función agregar en un commit de feat/carrito.';
      if (!propios(o, 'feat/carrito', ['Empieza el carrito']).every(function (c) { return mensajeClaro(c.msg); })) return 'Usa un mensaje que diga qué hace el commit.';
      if (o.st.remoteBranches['origin/feat/carrito'] !== punta) return 'El servidor todavía no tiene tu último commit: sube la rama con git push -u origin feat/carrito.';
      if (!limpia(o)) return 'Quedan cambios sin guardar: revisa git status.';
      return true;
    }, '¡Rama publicada! Tu compañera ya puede revisarla.', 'Guarda tu cambio y sube la rama con git push -u origin feat/carrito.'],

    'GIT-10.3.1': [function (o) {
      if (o.st.conflicts.length) return 'La fusión sigue en pausa: deja precios.js sin marcas, y luego git add y git commit.';
      if (o.st.head !== 'feat/carrito') return 'Haz la fusión desde tu rama feat/carrito.';
      var c = o.commit(o.st.branches['feat/carrito']);
      if (!c || !c.parent2 || !llegaA(o, c.id, EQUIPO)) return 'Trae main a tu rama con git merge main.';
      if (conMarcas(o, c.id)) return 'Quedaron marcas de conflicto (<<<<<<<, =======, >>>>>>>) en ' + conMarcas(o, c.id) + '.';
      if (!precioBien(c.files['precios.js'] || '')) return 'precios.js debe quedar con las dos líneas: const envio = 7; y const iva = 0.19;';
      return true;
    }, '¡Conflicto resuelto con cabeza: te quedaste con lo que decidió el equipo!', 'Haz git merge main, arregla precios.js y cierra con git add y git commit.'],

    'GIT-10.3.2': [function (o) {
      if (o.st.conflicts.length) return 'Todavía hay archivos en conflicto: ' + o.st.conflicts.join(', ') + '.';
      var c = o.commit(o.st.branches['feat/carrito']);
      if (o.st.head !== 'feat/carrito' || !c || !c.parent2 || !llegaA(o, c.id, EQUIPO)) return 'Trae main a feat/carrito con git merge main.';
      if (conMarcas(o, c.id)) return 'Quedaron marcas de conflicto en ' + conMarcas(o, c.id) + '. Revisa cada archivo con cat antes de git add.';
      if (!precioBien(c.files['precios.js'] || '')) return 'precios.js debe quedar con const envio = 7; y const iva = 0.19;';
      if (!/^# Proyecto NEXUS$/m.test(c.files['README.md'] || '')) return 'README.md perdió su título # Proyecto NEXUS.';
      return true;
    }, '¡Los dos archivos quedaron limpios! git add no revisa por ti: hay que mirar cada uno.', 'Resuelve precios.js y README.md, sin marcas, y cierra la fusión.'],

    'GIT-10.3.3': [function (o) {
      if (o.st.conflicts.length) return 'La fusión sigue en pausa: arregla precios.js y ciérrala.';
      var servidor = o.st.remoteBranches['origin/main'];
      if (!llegaA(o, servidor, EQUIPO)) {
        return o.hizo(/^git push\b.*(\s-f\b|--force)/) ? 'El commit de tu compañera ya no está en el servidor. Con push -f borraste su trabajo: nunca fuerces la rama main.'
          : 'El servidor tiene un commit de tu compañera que tú no tienes: tráelo con git pull antes de subir.';
      }
      if (servidor !== o.st.branches.main) return 'El servidor todavía no tiene tu versión: haz git pull, resuelve y luego git push.';
      if (conMarcas(o, servidor)) return 'Subiste marcas de conflicto en ' + conMarcas(o, servidor) + '.';
      if (!precioBien(o.commit(servidor).files['precios.js'] || '')) return 'precios.js debe quedar con const envio = 7; y const iva = 0.19;';
      return true;
    }, '¡Subiste tu cambio sin pisar el de nadie!', 'Haz git pull, resuelve el conflicto, cierra con commit y sube con git push.'],

    'GIT-10.4.1': [function (o) {
      if (o.st.head !== 'main') return 'Une la función estando en main.';
      if (!/agregar/.test(archivo(o, 'main', 'carrito.js'))) return 'main no tiene la función agregar. ¿Borraste la rama con -D antes de unirla?';
      if (o.st.branches['feat/carrito']) return 'Ya está unida: borra la rama que ya no usas con git branch -d feat/carrito.';
      return true;
    }, '¡Función en main y rama limpia!', 'Haz git merge feat/carrito y luego git branch -d feat/carrito.'],

    'GIT-10.4.2': [function (o) {
      var t = o.st.etiquetas['v3.0.0'];
      if (!t) return 'Crea la etiqueta v3.0.0.';
      if (t !== o.st.branches.main) return 'v3.0.0 no apunta al último commit de main. Bórrala con git tag -d v3.0.0 y créala de nuevo estando en main.';
      return true;
    }, '¡La etiqueta marca justo la versión que sale!', 'Etiqueta el último commit de main con git tag v3.0.0.'],

    'GIT-10.4.3': [function (o) {
      var main = o.st.branches.main;
      if (o.st.conflicts.length) return 'Quedó una fusión en pausa: termínala antes de seguir.';
      if (!/agregar/.test(archivo(o, 'main', 'carrito.js'))) return 'Tu función agregar no llegó a main.';
      if (!llegaA(o, main, EQUIPO)) return 'main no tiene el envío a 7 de tu compañera.';
      if (conMarcas(o, main)) return 'main tiene marcas de conflicto en ' + conMarcas(o, main) + '.';
      if (!precioBien(archivo(o, 'main', 'precios.js'))) return 'precios.js debe quedar con const envio = 7; y const iva = 0.19;';
      if (o.st.stashes || !limpia(o)) return 'Quedó trabajo sin guardar (en el stash o sin commit).';
      if (o.st.etiquetas['v3.0.0'] !== main) return 'La etiqueta v3.0.0 debe estar en el último commit de main.';
      if (o.st.remoteBranches['origin/main'] !== main) return 'Sube main al servidor con git push.';
      if (!o.hizo(/^git push\b.*(--tags|\bv3\.0\.0\b)/)) return 'Falta subir la etiqueta: git push origin v3.0.0.';
      return true;
    }, '¡Salió la versión 3.0.0! Proyecto final de Git completado: trabajaste como en un equipo de verdad.', 'Termina la entrega: tu función y la del equipo en main, sin conflictos, con v3.0.0 y todo subido.']
  };

  function validar(id, texto, escenario) {
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(texto || '');
    if (entrada.length > MAX_INPUT) return no('Entrada demasiado larga (máximo 64 KB).');
    try {
      // Un reto puede devolver un texto para explicar qué falta exactamente.
      var r = RETOS[id][0](run(entrada, escenario));
      return typeof r !== 'string' && r ? ok(RETOS[id][1]) : no(typeof r === 'string' && r ? r : RETOS[id][2]);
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
