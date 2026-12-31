(function (root) {
  'use strict';

  // Una terminal pequeña que se comporta como bash con las herramientas de siempre.
  // Lo que no está simulado responde con un error claro: nunca se ignora en silencio.

  var MAX_INPUT = 65536;
  var MAX_CMDS = 40;
  var MAX_DEPTH = 32;
  var MAX_NODES = 512;
  var MAX_FILE_SIZE = 65536;
  var MAX_OUTPUT = 65536;
  var BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype']);

  function crearDir(mode) { return { tipo: 'dir', mode: mode || '755', hijos: Object.create(null) }; }
  function crearArchivo(contenido, mode) { return { tipo: 'file', mode: mode || '644', contenido: String(contenido || '') }; }
  function fallo(msg) { var e = new Error(msg); e.shell = true; return e; }

  function modoATexto(nodo) {
    return (nodo.tipo === 'dir' ? 'd' : '-') + nodo.mode.split('').map(function (c) {
      return (c & 4 ? 'r' : '-') + (c & 2 ? 'w' : '-') + (c & 1 ? 'x' : '-');
    }).join('');
  }

  function puede(nodo, bit) { return (Number(nodo.mode[0]) & bit) === bit; }

  // Separa una línea en palabras y operadores. Cada palabra guarda qué letras iban entre comillas,
  // porque «*.txt» con comillas no se expande.
  function leerLinea(linea, env) {
    var fichas = [];
    var txt = null;
    var com = '';
    function pon(ch, citada) { if (txt === null) { txt = ''; com = ''; } txt += ch; com += citada ? '1' : '0'; }
    function cierra() { if (txt !== null) fichas.push({ v: txt, com: com }); txt = null; }
    function variable(i, citada) {
      var m = /^\$(?:\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*)|([?#@1-9]))/.exec(linea.slice(i));
      if (!m) {
        if (/^\$[({]/.test(linea.slice(i))) throw fallo('bash: «' + linea.slice(i, i + 2) + '» no está disponible en esta práctica.');
        pon('$', true);
        return i;
      }
      var k = m[1] || m[2] || m[3];
      var valor = Object.prototype.hasOwnProperty.call(env, k) ? env[k] : '';
      valor.split('').forEach(function (c) {
        if (!citada && /\s/.test(c)) cierra(); else pon(c, citada || !/[*?\[\]]/.test(c));
      });
      return i + m[0].length - 1;
    }
    for (var i = 0; i < linea.length; i++) {
      var ch = linea[i];
      if (ch === "'") {
        var fin = linea.indexOf("'", i + 1);
        if (fin < 0) throw fallo("bash: falta cerrar una comilla (').");
        if (txt === null) { txt = ''; com = ''; }
        for (i++; i < fin; i++) pon(linea[i], true);
      } else if (ch === '"') {
        if (txt === null) { txt = ''; com = ''; }
        for (i++; i < linea.length && linea[i] !== '"'; i++) {
          if (linea[i] === '\\' && /["\\$`]/.test(linea[i + 1] || '')) pon(linea[++i], true);
          else if (linea[i] === '$') i = variable(i, true);
          else if (linea[i] === '`') throw fallo('bash: las comillas invertidas no están disponibles en esta práctica.');
          else pon(linea[i], true);
        }
        if (i >= linea.length) throw fallo('bash: falta cerrar una comilla (").');
      } else if (ch === '\\') {
        if (i + 1 < linea.length) pon(linea[++i], true);
      } else if (ch === '$') i = variable(i, false);
      else if (/\s/.test(ch)) cierra();
      else if (ch === '#' && txt === null) break;
      else if (/[|&;<>()`]/.test(ch)) {
        if (ch === '>' && txt === '2' && com === '0') { txt = null; ch = '2>'; }
        cierra();
        var sig = linea[i + 1];
        if (ch === '|' || ch === '&') {
          if (sig === ch) { i++; ch += ch; }
          else if (ch === '&') throw fallo('bash: ejecutar en segundo plano con & no está disponible en esta práctica.');
        } else if (ch === '>' || ch === '2>') {
          if (sig === '>') { i++; ch += '>'; }
          else if (ch === '2>' && linea.slice(i + 1, i + 3) === '&1') { i += 2; ch = '2>&1'; }
        } else if (ch !== ';' && !(ch === '<' && sig !== '<')) throw fallo('bash: «' + ch + '» no está disponible en esta práctica.');
        fichas.push({ op: ch, fin: i + 1 });
      } else pon(ch, false);
    }
    cierra();
    return fichas;
  }

  // Patrón de nombres: * cualquier texto, ? una letra, [abc] una de esas.
  function aRegex(patron, com) {
    var re = '';
    for (var i = 0; i < patron.length; i++) {
      var ch = patron[i];
      var libre = !com || com[i] === '0';
      var m = libre && ch === '[' ? /^\[([!^]?)([^\]\/]+)\]/.exec(patron.slice(i)) : null;
      if (m) { re += '[' + (m[1] ? '^' : '') + m[2].replace(/[\\\[\]^]/g, '\\$&') + ']'; i += m[0].length - 1; }
      else if (libre && ch === '*') { if (!/\*$/.test(re)) re += '[^/]*'; }
      else re += libre && ch === '?' ? '[^/]' : ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    try { return new RegExp('^' + re + '$', 'u'); } catch (e) { return /^(?!)/; }
  }

  function aLineas(t) {
    if (!t) return [];
    var l = t.split('\n');
    if (l[l.length - 1] === '') l.pop();
    return l;
  }
  function deLineas(l) { return l.length ? l.join('\n') + '\n' : ''; }

  // Opciones de un comando: «-la» son -l y -a. «conValor» son las que llevan algo detrás.
  function opciones(cmd, args, validas, conValor) {
    var r = { op: Object.create(null), pos: [] };
    var fin = false;
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (fin || a[0] !== '-' || a === '-') { r.pos.push(a); continue; }
      if (a === '--') { fin = true; continue; }
      if (a.slice(0, 2) === '--') throw fallo(cmd + ': la opción «' + a + '» no está en esta práctica.');
      for (var j = 1; j < a.length; j++) {
        if ((conValor || '').indexOf(a[j]) >= 0) {
          var v = a.slice(j + 1) || args[++i];
          if (v === undefined) throw fallo(cmd + ': la opción -' + a[j] + ' necesita un valor.');
          r.op[a[j]] = v;
          break;
        }
        if (validas.indexOf(a[j]) < 0) throw fallo(cmd + ': la opción «-' + a[j] + '» no está en esta práctica.');
        r.op[a[j]] = true;
      }
    }
    return r;
  }

  function crearSemilla() {
    var raiz = crearDir('755');
    var home = crearDir('755');
    var alumno = crearDir('755');

    alumno.hijos['.bashrc'] = crearArchivo('export PS1="alumno@nexus-srv:\\w$ "\n', '644');
    alumno.hijos['notas.txt'] = crearArchivo('Apuntes iniciales de Linux\n', '644');
    alumno.hijos['tmp.log'] = crearArchivo('entrada temporal\n', '644');

    var proyectos = crearDir('755');
    proyectos.hijos['README.md'] = crearArchivo('# Proyecto NEXUS\n', '644');
    alumno.hijos['proyectos'] = proyectos;

    var logs = crearDir('755');
    logs.hijos['app.log'] = crearArchivo(
      '2026-12-21 09:00:01 INFO Servidor iniciado en puerto 3000\n' +
      '2026-12-21 09:01:12 INFO Conexión a base de datos establecida\n' +
      '2026-12-21 09:02:45 ERROR No se pudo abrir config/extra.conf\n' +
      '2026-12-21 09:03:10 INFO Reintento completado\n' +
      '2026-12-21 09:04:22 ERROR Tiempo de espera agotado en servicio externo\n',
      '644'
    );
    alumno.hijos['logs'] = logs;

    var vieja = crearDir('755');
    vieja.hijos['respaldo.txt'] = crearArchivo('antiguo\n', '644');
    alumno.hijos['vieja'] = vieja;

    var scripts = crearDir('755');
    scripts.hijos['backup.sh'] = crearArchivo('#!/bin/sh\necho "Respaldo listo"\n', '644');
    alumno.hijos['scripts'] = scripts;

    var config = crearDir('755');
    config.hijos['app.conf'] = crearArchivo('APP_NAME=nexus-labs\nPORT=3000\nLOG_LEVEL=info\n', '600');
    alumno.hijos['config'] = config;

    home.hijos['alumno'] = alumno;
    raiz.hijos['home'] = home;

    var env = Object.create(null);
    env.USER = 'alumno';
    env.HOME = '/home/alumno';
    env.PATH = '/usr/bin:/bin';
    env.APP_ENV = 'dev';

    var procesos = [
      { pid: 101, user: 'root', cpu: '0.1', mem: '0.8', cmd: 'nginx: master process' },
      { pid: 214, user: 'postgres', cpu: '0.4', mem: '2.6', cmd: 'postgres: main cluster' },
      { pid: 320, user: 'alumno', cpu: '0.2', mem: '1.1', cmd: 'nexus-server --port 3000' }
    ];

    var puertos = [
      { proto: 'tcp', local: '0.0.0.0:80', state: 'LISTEN', proc: 'nginx' },
      { proto: 'tcp', local: '0.0.0.0:443', state: 'LISTEN', proc: 'nginx' },
      { proto: 'tcp', local: '127.0.0.1:3000', state: 'LISTEN', proc: 'nexus-server' },
      { proto: 'tcp', local: '127.0.0.1:5432', state: 'LISTEN', proc: 'postgres' }
    ];

    return {
      raiz: raiz,
      cwd: '/home/alumno',
      anterior: null,
      codigo: 0,
      ordenes: [],
      env: env,
      exportadas: { USER: true, HOME: true, PATH: true, APP_ENV: true },
      dentro: 0,
      procesos: procesos,
      puertos: puertos,
      hostname: 'nexus-srv',
      comandos: [],
      root: false,
      paquetes: Object.create(null),
      aptListo: false,
      pidSig: 801,
      crontab: null,
      sesion: null,
      maquinas: null,
      servicios: {
        nexus: { desc: 'Aplicación NEXUS Labs', activo: true, habilitado: true, fallo: false, pid: 320, proc: 'nexus-server', desde: 'lun 2026-12-21 09:00:01 -05', veces: 0, reinicios: 0 },
        nginx: { desc: 'A high performance web server', activo: true, habilitado: true, fallo: false, pid: 101, proc: 'nginx', desde: 'lun 2026-12-21 08:59:58 -05', veces: 0, reinicios: 0 },
        postgresql: { desc: 'PostgreSQL RDBMS', activo: true, habilitado: true, fallo: false, pid: 214, proc: 'postgres', desde: 'lun 2026-12-21 08:59:59 -05', veces: 0, reinicios: 0 }
      },
      diario: {
        nexus: ['dic 21 09:00:00 nexus-srv systemd[1]: Starting nexus.service - Aplicación NEXUS Labs...', 'dic 21 09:00:01 nexus-srv systemd[1]: Started nexus.service - Aplicación NEXUS Labs.', 'dic 21 09:00:01 nexus-srv nexus-server[320]: escuchando en 127.0.0.1:3000'],
        nginx: ['dic 21 08:59:58 nexus-srv systemd[1]: Started nginx.service - A high performance web server.'],
        postgresql: ['dic 21 08:59:59 nexus-srv systemd[1]: Started postgresql.service - PostgreSQL RDBMS.']
      }
    };
  }

  // escenario (opcional, para los proyectos finales): archivos propios dentro de /home/alumno,
  // rutas que se quitan y el servidor de la app caído. Sin escenario, todo queda como siempre.
  function create(escenario) {
    var esc = escenario && typeof escenario === 'object' ? escenario : null;
    var st = crearSemilla();

    // ---------- Rutas ----------

    function normalizar(ruta) {
      var r = String(ruta || '');
      if (r[0] !== '/') r = st.cwd + '/' + r;
      var limpios = [];
      var partes = r.split('/');
      for (var i = 0; i < partes.length; i++) {
        var seg = partes[i];
        if (!seg || seg === '.') continue;
        if (BLOQUEADAS.has(seg)) return null;
        if (seg === '..') limpios.pop(); else limpios.push(seg);
        if (limpios.length > MAX_DEPTH) return null;
      }
      return '/' + limpios.join('/');
    }

    function nodoEn(abs) {
      if (abs === null) return null;
      var n = st.raiz;
      var partes = abs.split('/').filter(Boolean);
      for (var i = 0; i < partes.length; i++) {
        if (n.tipo !== 'dir' || !Object.prototype.hasOwnProperty.call(n.hijos, partes[i])) return null;
        n = n.hijos[partes[i]];
      }
      return n;
    }

    // «archivo/» no es un archivo: la barra final pide una carpeta.
    function buscar(ruta) {
      if (ruta === '') return null;
      var n = nodoEn(normalizar(ruta));
      return n && n.tipo === 'file' && /\/$/.test(ruta) ? null : n;
    }

    function padreDe(ruta) {
      var abs = normalizar(ruta);
      if (!ruta || !abs || abs === '/') return null;
      var corte = abs.lastIndexOf('/');
      var padre = nodoEn(abs.slice(0, corte) || '/');
      return padre && padre.tipo === 'dir' ? { padre: padre, nombre: abs.slice(corte + 1), abs: abs } : null;
    }

    function contar(n) {
      return n.tipo === 'file' ? 1 : Object.keys(n.hijos).reduce(function (t, k) { return t + contar(n.hijos[k]); }, 1);
    }
    function hondura(n) {
      return n.tipo === 'file' ? 1 : 1 + Object.keys(n.hijos).reduce(function (m, k) { return Math.max(m, hondura(n.hijos[k])); }, 0);
    }
    function clonar(n) {
      if (n.tipo === 'file') { var f = crearArchivo(n.contenido, n.mode); if (n.paquete) f.paquete = n.paquete; return f; }
      var d = crearDir(n.mode);
      Object.keys(n.hijos).forEach(function (k) { d.hijos[k] = clonar(n.hijos[k]); });
      return d;
    }

    // Único sitio donde se añaden archivos o carpetas: respeta permisos y límites.
    function colocar(cmd, lugar, nodo) {
      if (!puede(lugar.padre, 2)) throw fallo(cmd + ': no se puede escribir en esa carpeta: Permiso denegado');
      if (contar(st.raiz) + contar(nodo) > MAX_NODES) throw fallo(cmd + ': límite de archivos de la práctica alcanzado (' + MAX_NODES + ').');
      if (lugar.abs.split('/').length - 2 + hondura(nodo) > MAX_DEPTH) throw fallo(cmd + ': la ruta es demasiado profunda.');
      lugar.padre.hijos[lugar.nombre] = nodo;
    }

    function leerPara(cmd, ruta) {
      var n = buscar(ruta);
      if (!n) throw fallo(cmd + ': ' + ruta + ': No existe el archivo o el directorio');
      if (n.tipo === 'dir') throw fallo(cmd + ': ' + ruta + ': Es un directorio');
      if (!puede(n, 4)) throw fallo(cmd + ': ' + ruta + ': Permiso denegado');
      return n.contenido;
    }

    function escribir(ruta, texto, agregar) {
      var abs = normalizar(ruta);
      if (abs === '/dev/null') return;
      var n = nodoEn(abs);
      if (n && n.tipo === 'dir') throw fallo('bash: ' + ruta + ': Es un directorio');
      if (n && !puede(n, 2)) throw fallo('bash: ' + ruta + ': Permiso denegado');
      var nuevo = (n && agregar ? n.contenido : '') + texto;
      if (nuevo.length > MAX_FILE_SIZE) throw fallo('bash: límite de tamaño de archivo excedido (64 KB).');
      if (n) { n.contenido = nuevo; delete n.paquete; return; }
      var lugar = padreDe(ruta);
      if (!lugar || /\/$/.test(ruta)) throw fallo('bash: ' + ruta + ': No existe el archivo o el directorio');
      colocar('bash', lugar, crearArchivo(nuevo));
    }

    function expandir(f) {
      var v = f.v;
      if (v[0] === '~' && f.com[0] === '0' && (v.length === 1 || v[1] === '/')) { v = st.env.HOME + v.slice(1); return [v]; }
      var libre = v.split('').some(function (c, i) { return /[*?\[]/.test(c) && f.com[i] === '0'; });
      if (!libre) return [v];
      var bases = [v[0] === '/' ? '/' : ''];
      var pos = 0;
      v.split('/').forEach(function (parte, i, todas) {
        var com = f.com.slice(pos, pos + parte.length);
        pos += parte.length + 1;
        if (!parte) { if (i === todas.length - 1 && i > 0) bases = bases.map(function (b) { return b.slice(-1) === '/' ? b : b + '/'; }); return; }
        var ultimo = i === todas.length - 1;
        var con = parte.split('').some(function (c, k) { return /[*?\[]/.test(c) && com[k] === '0'; });
        var re = con && aRegex(parte, com);
        var sig = [];
        bases.forEach(function (b) {
          var dir = b ? buscar(b) : nodoEn(st.cwd);
          if (!dir || dir.tipo !== 'dir') return;
          (con ? Object.keys(dir.hijos).sort().filter(function (n) { return (n[0] !== '.' || parte[0] === '.') && re.test(n); }) : [parte]).forEach(function (n) {
            var h = n === '.' || n === '..' ? dir : dir.hijos[n];
            if (h && (ultimo || h.tipo === 'dir')) sig.push(b + n + (ultimo ? '' : '/'));
          });
        });
        bases = sig;
      });
      return bases.length ? bases : [v];
    }

    // ---------- Comandos: (args, entrada, alaPantalla) → texto. Los errores se lanzan o se anotan en «e». ----------

    // Repite una acción por cada ruta: un fallo no impide seguir con las demás.
    function porCada(rutas, e, accion) {
      return rutas.map(function (r) {
        try { return accion(r) || ''; } catch (x) { if (!x.shell) throw x; e.push(x.message); return ''; }
      });
    }

    function pedir(cmd, pos, n, que) { if (pos.length < n) throw fallo(cmd + ': falta ' + que + '.'); }
    function sinArgs(cmd, args) { if (args.length) throw fallo(cmd + ': aquí se usa sin nada detrás.'); }

    function filaLarga(n, nombre, ancho) {
      var peso = String(n.tipo === 'dir' ? 4096 : bytes(n.contenido));
      return modoATexto(n) + ' ' + (n.tipo === 'dir' ? 2 : 1) + ' alumno alumno ' + peso.padStart(ancho) + ' dic 21 09:00 ' + nombre;
    }

    function bytes(t) { return unescape(encodeURIComponent(t.replace(/[\ud800-\udfff]/g, 'xx'))).length; }
    function bloques(n) { return n.tipo === 'dir' ? 4 : Math.ceil(bytes(n.contenido) / 4096) * 4; }
    function pesoKB(n) { return bloques(n) + (n.tipo === 'dir' ? Object.keys(n.hijos).reduce(function (t, k) { return t + pesoKB(n.hijos[k]); }, 0) : 0); }

    // Copiar y mover comparten todo menos lo que pasa con el original.
    function llevar(cmd, args, e) {
      var a = opciones(cmd, args, cmd === 'cp' ? 'rRafv' : 'fv');
      var recursivo = a.op.r || a.op.R || a.op.a;
      pedir(cmd, a.pos, 1, 'el archivo de origen');
      pedir(cmd, a.pos, 2, 'el destino después de «' + a.pos[0] + '»');
      var destino = a.pos.pop();
      var nd = buscar(destino);
      if (a.pos.length > 1 && (!nd || nd.tipo !== 'dir')) throw fallo(cmd + ': el destino «' + destino + '» no es una carpeta.');
      porCada(a.pos, e, function (origen) {
        var no = buscar(origen);
        if (!no) throw fallo(cmd + ': no se puede ' + (cmd === 'cp' ? 'copiar' : 'mover') + ' «' + origen + '»: No existe el archivo o el directorio');
        if (cmd === 'cp' && no.tipo === 'dir' && !recursivo) throw fallo('cp: «' + origen + '» es una carpeta: usa cp -r para copiarla con lo que tiene dentro.');
        if (cmd === 'cp' && no.tipo === 'file' && !puede(no, 4)) throw fallo('cp: «' + origen + '»: Permiso denegado');
        var absO = normalizar(origen);
        if (absO === '/') throw fallo(cmd + ': la carpeta raíz / está protegida.');
        var nombre = absO.slice(absO.lastIndexOf('/') + 1);
        var dentro = nd && nd.tipo === 'dir';
        var ruta = dentro ? destino.replace(/\/*$/, '') + '/' + nombre : destino;
        var lugar = padreDe(ruta);
        if (!lugar || (!dentro && /\/$/.test(destino) && (cmd === 'cp' || no.tipo === 'file') && no.tipo === 'file')) throw fallo(cmd + ': no existe la carpeta de destino «' + destino + '».');
        if (lugar.abs === absO) throw fallo(cmd + ': «' + origen + '» y «' + ruta + '» son el mismo archivo');
        if (no.tipo === 'dir' && lugar.abs.indexOf(absO + '/') === 0) throw fallo(cmd + ': no se puede ' + (cmd === 'cp' ? 'copiar' : 'mover') + ' «' + origen + '» dentro de sí misma.');
        if (absO.indexOf(lugar.abs + '/') === 0) throw fallo(cmd + ': «' + ruta + '» contiene a «' + origen + '»: no se puede reemplazar.');
        var ya = lugar.padre.hijos[lugar.nombre];
        if (ya && ya.tipo !== no.tipo) throw fallo(cmd + ': no se puede reemplazar «' + ruta + '»: uno es carpeta y el otro archivo.');
        if (cmd === 'mv') {
          if (ya && ya.tipo === 'dir' && Object.keys(ya.hijos).length) throw fallo('mv: no se puede mover a «' + ruta + '»: La carpeta no está vacía');
          if (st.cwd === absO || st.cwd.indexOf(absO + '/') === 0) throw fallo('mv: estás dentro de «' + origen + '»: sal con cd antes de moverla.');
          var po = padreDe(origen);
          if (!puede(po.padre, 2)) throw fallo('mv: «' + origen + '»: Permiso denegado');
          delete po.padre.hijos[po.nombre];
          try { colocar('mv', lugar, no); } catch (x) { po.padre.hijos[po.nombre] = no; throw x; }
        } else if (ya) {
          if (ya.tipo === 'file') { if (!puede(ya, 2)) throw fallo('cp: «' + ruta + '»: Permiso denegado'); ya.contenido = no.contenido; } else mezclar(no, ya);
        } else colocar('cp', lugar, clonar(no));
      });
      return '';
    }

    function mezclar(de, a) {
      Object.keys(de.hijos).forEach(function (k) {
        var x = a.hijos[k];
        if (!x) { if (contar(st.raiz) + contar(de.hijos[k]) > MAX_NODES) throw fallo('cp: límite de archivos de la práctica alcanzado (' + MAX_NODES + ').'); a.hijos[k] = clonar(de.hijos[k]); }
        else if (x.tipo !== de.hijos[k].tipo) throw fallo('cp: no se puede reemplazar «' + k + '»: uno es carpeta y el otro archivo.');
        else if (x.tipo === 'file') x.contenido = de.hijos[k].contenido;
        else mezclar(de.hijos[k], x);
      });
    }

    // Texto de los archivos nombrados o, si no hay ninguno, de la tubería.
    function entradas(cmd, rutas, entrada, e) {
      if (!rutas.length) {
        if (entrada === null) throw fallo(cmd + ': falta el nombre de un archivo.');
        return [{ n: null, t: entrada }];
      }
      return rutas.map(function (r) {
        try { return { n: r, t: r === '-' ? entrada || '' : leerPara(cmd, r) }; } catch (x) { if (!x.shell) throw x; e.push(x.message); return cmd === 'wc' && buscar(r) ? { n: r, t: '' } : null; }
      }).filter(Boolean);
    }

    function extremo(cmd) {
      return function (args, entrada, pantalla, e) {
        var a = opciones(cmd, args.map(function (x) { return /^-\d+$/.test(x) ? '-n' + x.slice(1) : x; }), '', 'n');
        var desde = cmd === 'tail' && /^\+\d+$/.test(a.op.n || '');
        if (a.op.n !== undefined && !/^\+?\d+$/.test(a.op.n)) throw fallo(cmd + ': «' + a.op.n + '» no es un número de líneas.');
        var n = a.op.n === undefined ? 10 : Number(a.op.n);
        var l = entradas(cmd, a.pos, entrada, e);
        return l.map(function (x, i) {
          var ls = aLineas(x.t);
          var sel = cmd === 'head' ? ls.slice(0, n) : desde ? ls.slice(Math.max(0, n - 1)) : n ? ls.slice(-n) : [];
          return (a.pos.length > 1 ? (i ? '\n' : '') + '==> ' + x.n + ' <==\n' : '') + deLineas(sel);
        }).join('');
      };
    }

    // Expresiones de grep: las sencillas (^ $ . * [ ]) y, con -E, también + ? | ( ) { }.
    function patronGrep(p, op) {
      var src = op.F ? p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : op.E ? p : p.replace(/\\([+?|(){}])|([+?|(){}])/g, function (m, escapado, suelto) { return escapado || '\\' + suelto; });
      // Sin repeticiones de grupos ni muchas seguidas: así ningún patrón puede bloquear la página.
      if (/\)[+*?{]/.test(src) || (src.replace(/\\./g, '').match(/[+*{]/g) || []).length > 4) throw fallo('grep: ese patrón es demasiado complicado para esta práctica.');
      if (op.w) src = '(?<!\\w)(?:' + src + ')(?!\\w)';
      try { return new RegExp(src, op.i ? 'i' : ''); } catch (x) { throw fallo('grep: el patrón «' + p + '» no es válido.'); }
    }

    // ---------- cron, ssh y scp (LIN-16) ----------
    // crontab guarda las tareas y dice cuándo toca la próxima (la práctica no espera de verdad).
    // ssh y scp llegan a un segundo equipo de práctica, «respaldo», que vive dentro del mismo simulador.
    var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    var CAMPOS = [['minuto', 0, 59], ['hora', 0, 23], ['día del mes', 1, 31], ['mes', 1, 12], ['día de la semana', 0, 7]];

    function campoCron(txt, c) {
      var nombre = c[0], min = c[1], max = c[2];
      var vale = Object.create(null);
      txt.split(',').forEach(function (parte) {
        var m = /^(\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(parte);
        if (!m) throw fallo('crontab: «' + txt + '» no es un ' + nombre + ' válido. Usa un número, *, */5 o 1-5.');
        var a = m[1] === '*' ? min : Number(m[2]);
        var b = m[1] === '*' ? max : m[3] !== undefined ? Number(m[3]) : a;
        var paso = m[4] !== undefined ? Number(m[4]) : 1;
        if (m[4] !== undefined && m[1] !== '*' && m[3] === undefined) b = max;
        if (a < min || b > max || a > b || paso < 1) throw fallo('crontab: en el ' + nombre + ' van números del ' + min + ' al ' + max + ', no «' + parte + '».');
        for (var v = a; v <= b; v += paso) vale[c[0] === 'día de la semana' && v === 7 ? 0 : v] = true;
      });
      return { todo: txt === '*', vale: vale };
    }

    function leerCrontab(texto) {
      var tareas = [];
      aLineas(texto).forEach(function (l, i) {
        var t = l.trim();
        if (!t || t[0] === '#') return;
        if (/^[A-Za-z_]\w*=/.test(t)) return;
        var p = t.split(/\s+/);
        if (p[0][0] === '@') throw fallo('crontab: en esta práctica se escriben los 5 campos, por ejemplo 0 3 * * * en lugar de ' + p[0] + '.');
        if (p.length < 6) throw fallo('crontab: la línea ' + (i + 1) + ' necesita 5 campos de tiempo y luego la orden, por ejemplo 0 3 * * * bash scripts/backup.sh.');
        tareas.push({ campos: p.slice(0, 5).map(function (x, k) { return campoCron(x, CAMPOS[k]); }), orden: p.slice(5).join(' '), linea: t });
        if (tareas.length > 20) throw fallo('crontab: demasiadas tareas para esta práctica.');
      });
      return tareas;
    }

    // La próxima vez que toca, contando desde la hora de la práctica (lun 21 dic 2026, 09:05).
    function proxima(t) {
      var f = t.campos;
      var d = new Date(Date.UTC(2026, 11, 21, 9, 6));
      for (var i = 0; i < 60 * 24 * 400; i++) {
        var dia = f[2].todo || f[4].todo ? (f[2].vale[d.getUTCDate()] && f[4].vale[d.getUTCDay()]) : (f[2].vale[d.getUTCDate()] || f[4].vale[d.getUTCDay()]);
        if (!f[3].vale[d.getUTCMonth() + 1] || !dia) { d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0)); i += 1439; continue; }
        if (f[1].vale[d.getUTCHours()] && f[0].vale[d.getUTCMinutes()]) {
          return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MESES[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
        }
        d = new Date(d.getTime() + 60000);
      }
      return 'nunca (esa fecha no existe)';
    }

    function crontabCmd(args, entrada, pantalla, e) {
      if (st.sesion) throw fallo('crontab: en esta práctica las tareas se programan en nexus-srv. Sal con exit.');
      if (args[0] === '-e') throw fallo('crontab: -e abre un editor y aquí no hay. Escribe las líneas en un archivo con echo y luego crontab archivo.');
      if (args[0] === '-l') {
        if (args.length > 1) throw fallo('crontab: -l va solo.');
        if (st.crontab === null) { e.codigo = 1; e.push('no crontab for alumno'); return ''; }
        return st.crontab;
      }
      if (args[0] === '-r') { st.crontab = null; return ''; }
      if (args.length !== 1 || args[0][0] === '-') throw fallo('crontab: usa crontab -l para ver, crontab archivo para instalar o crontab -r para borrar.');
      var texto = args[0] === '-' ? entrada || '' : leerPara('crontab', args[0]);
      var tareas = leerCrontab(texto);
      st.crontab = texto && !/\n$/.test(texto) ? texto + '\n' : texto;
      if (!tareas.length) return 'crontab: instalada sin tareas.\n';
      return 'crontab: ' + tareas.length + (tareas.length === 1 ? ' tarea instalada.' : ' tareas instaladas.') + ' Próximas veces (solo en esta práctica):\n' +
        tareas.map(function (t) { return '  ' + proxima(t) + '  →  ' + t.orden + '\n'; }).join('');
    }

    function crearRespaldo() {
      var raiz = crearDir('755');
      var home = crearDir('755');
      var alumno = crearDir('755');
      alumno.hijos['LEEME.txt'] = crearArchivo('Servidor de respaldos. Guarda las copias en respaldos/.\n', '644');
      alumno.hijos['respaldos'] = crearDir('755');
      alumno.hijos['respaldos'].hijos['app-2026-12-20.conf'] = crearArchivo('APP_NAME=nexus-labs\nPORT=3000\n', '600');
      home.hijos['alumno'] = alumno;
      raiz.hijos['home'] = home;
      return { raiz: raiz, hostname: 'respaldo' };
    }

    function hostDe(cmd, destino) {
      var m = /^(?:([A-Za-z_][\w.-]*)@)?([\w.-]+)$/.exec(destino || '');
      if (!m) throw fallo(cmd + ': escribe el equipo así: alumno@respaldo.');
      var host = m[2] === '10.0.0.20' ? 'respaldo' : m[2];
      if (host !== 'respaldo') throw fallo(cmd + ': Could not resolve hostname ' + m[2] + ': Nombre o servicio desconocido. En esta práctica el otro equipo es respaldo.');
      if (m[1] && m[1] !== 'alumno') throw fallo(cmd + ': ' + m[1] + '@respaldo: Permission denied (publickey). En respaldo solo existe el usuario alumno.');
      return host;
    }

    function llavePublica() {
      var n = nodoEn('/home/alumno/.ssh/id_ed25519.pub') || nodoEn('/home/alumno/.ssh/id_rsa.pub');
      return n && n.tipo === 'file' ? n.contenido.trim() : null;
    }

    // Cambia la terminal al otro equipo, o la devuelve.
    // Como en ssh de verdad, cada entrada empieza en la carpeta de casa del otro equipo.
    function entrar(host) {
      var m = st.maquinas[host];
      st.sesion = { host: host, local: { raiz: st.raiz, cwd: st.cwd, anterior: st.anterior, hostname: st.hostname } };
      st.raiz = m.raiz; st.cwd = '/home/alumno'; st.anterior = null; st.hostname = m.hostname;
    }
    function salir() {
      var l = st.sesion.local;
      st.raiz = l.raiz; st.cwd = l.cwd; st.anterior = l.anterior; st.hostname = l.hostname;
      st.sesion = null;
    }
    function autorizado(host) {
      var pub = llavePublica();
      var auth = st.maquinas[host].raiz.hijos.home.hijos.alumno;
      var ssh = auth.hijos['.ssh'];
      var ak = ssh && ssh.tipo === 'dir' ? ssh.hijos.authorized_keys : null;
      return !!pub && !!ak && ak.tipo === 'file' && ak.contenido.split('\n').indexOf(pub) >= 0;
    }
    function negado(cmd, host) {
      return fallo(cmd + ': alumno@' + host + ': Permission denied (publickey).' + (llavePublica() ? ' Copia tu llave con ssh-copy-id alumno@' + host + '.' : ' Primero crea tu llave con ssh-keygen -t ed25519.'));
    }

    function sshKeygenCmd(args) {
      if (st.sesion) throw fallo('ssh-keygen: crea tu llave en nexus-srv. Sal con exit.');
      var a = opciones('ssh-keygen', args, 'q', 'tfNC');
      var tipo = a.op.t || 'ed25519';
      if (tipo !== 'ed25519' && tipo !== 'rsa') throw fallo('ssh-keygen: usa -t ed25519 (o -t rsa).');
      var priv = '/home/alumno/.ssh/id_' + tipo;
      if (a.op.f !== undefined && normalizar(a.op.f) !== priv) throw fallo('ssh-keygen: en esta práctica la llave se guarda en ~/.ssh/id_' + tipo + '.');
      if (nodoEn(priv)) throw fallo('ssh-keygen: ' + priv + ' ya existe. No la pises: si la borras, pierdes el acceso donde la usabas.');
      var casa = nodoEn('/home/alumno');
      if (!casa.hijos['.ssh']) casa.hijos['.ssh'] = crearDir('700');
      var carpeta = casa.hijos['.ssh'];
      var huella = tipo === 'rsa' ? 'AAAAB3NzaC1yc2EAAAADAQABAAABgQDNexusPracticaRSA' : 'AAAAC3NzaC1lZDI1NTE5AAAAIGNleHVzLXByYWN0aWNhLWxsYXZlLWRlLWFsdW1ubw';
      carpeta.hijos['id_' + tipo] = crearArchivo('LLAVE PRIVADA DE PRÁCTICA (no es una llave real). La de verdad nunca se comparte ni se muestra.\n', '600');
      carpeta.hijos['id_' + tipo + '.pub'] = crearArchivo('ssh-' + tipo + ' ' + huella + ' ' + (a.op.C || 'alumno@nexus-srv') + '\n', '644');
      return 'Generating public/private ' + tipo + ' key pair.\n' +
        'Your identification has been saved in ' + priv + '\n' +
        'Your public key has been saved in ' + priv + '.pub\n' +
        '(En esta práctica la llave no lleva contraseña: en un servidor real te la pediría.)\n';
    }

    function sshCopyIdCmd(args) {
      if (st.sesion) throw fallo('ssh-copy-id: hazlo desde nexus-srv. Sal con exit.');
      var a = opciones('ssh-copy-id', args, '', 'i');
      pedir('ssh-copy-id', a.pos, 1, 'el equipo, por ejemplo alumno@respaldo');
      var host = hostDe('ssh-copy-id', a.pos[0]);
      var pub = llavePublica();
      if (!pub) throw fallo('ssh-copy-id: no tienes llave todavía. Créala con ssh-keygen -t ed25519.');
      if (autorizado(host)) return '/usr/bin/ssh-copy-id: WARNING: All keys were skipped because they already exist on the remote system.\n';
      var casa = st.maquinas[host].raiz.hijos.home.hijos.alumno;
      if (!casa.hijos['.ssh']) casa.hijos['.ssh'] = crearDir('700');
      var ak = casa.hijos['.ssh'].hijos.authorized_keys;
      if (!ak) ak = casa.hijos['.ssh'].hijos.authorized_keys = crearArchivo('', '600');
      ak.contenido += pub + '\n';
      return '(En esta práctica la contraseña de respaldo ya va puesta.)\nNumber of key(s) added: 1\n\nNow try logging into the machine, with: "ssh alumno@' + host + '"\n';
    }

    function sshCmd(args, entrada, pantalla, e) {
      if (st.sesion) throw fallo('ssh: ya estás dentro de ' + st.hostname + '. Sal con exit antes de ir a otro equipo.');
      // Las opciones van antes del equipo; lo que va después es la orden para el otro lado.
      var a = { op: Object.create(null), pos: [] };
      var k = 0;
      for (; k < args.length && args[k][0] === '-'; k++) {
        if (args[k] !== '-p' && args[k] !== '-i') throw fallo('ssh: la opción «' + args[k] + '» no está en esta práctica.');
        if (args[k + 1] === undefined) throw fallo('ssh: la opción ' + args[k] + ' necesita un valor.');
        a.op[args[k][1]] = args[++k];
      }
      a.pos = args.slice(k);
      pedir('ssh', a.pos, 1, 'el equipo, por ejemplo ssh alumno@respaldo');
      if (a.op.p !== undefined && a.op.p !== '22') throw fallo('ssh: connect to host respaldo port ' + a.op.p + ': Conexión rehusada. respaldo escucha en el puerto 22.');
      var host = hostDe('ssh', a.pos[0]);
      if (!autorizado(host)) throw negado('ssh', host);
      var orden = a.pos.slice(1).join(' ');
      if (!orden) {
        entrar(host);
        return 'Linux respaldo 6.1.0 x86_64\nEstás en respaldo. Para volver a nexus-srv escribe exit.\n';
      }
      // ssh equipo orden: corre una sola orden allá y vuelve.
      if (st.dentro >= 3) throw fallo('ssh: demasiadas órdenes dentro de otras.');
      entrar(host);
      st.dentro = (st.dentro || 0) + 1;
      try {
        var r = ejecutarLinea(orden);
        e.codigo = st.codigo;
        return r.out;
      } finally {
        st.dentro--;
        salir();
      }
    }

    function scpCmd(args, entrada, pantalla, e) {
      if (st.sesion) throw fallo('scp: en esta práctica se usa desde nexus-srv. Sal con exit.');
      var a = opciones('scp', args, 'r', 'P');
      if (a.pos.length !== 2) throw fallo('scp: escribe de dónde y a dónde, por ejemplo scp config/app.conf alumno@respaldo:respaldos/.');
      var remoto = a.pos.map(function (x) { return /^[^/]*:/.test(x); });
      if (remoto[0] === remoto[1]) throw fallo('scp: uno de los dos lados tiene que ser el otro equipo, con dos puntos: alumno@respaldo:respaldos/.');
      var lado = a.pos[remoto[0] ? 0 : 1];
      var corte = lado.indexOf(':');
      var host = hostDe('scp', lado.slice(0, corte));
      var rutaRemota = lado.slice(corte + 1) || '.';
      if (!autorizado(host)) throw negado('scp', host);
      var origen = remoto[0] ? rutaRemota : a.pos[0];
      var destino = remoto[0] ? a.pos[1] : rutaRemota;
      // Lee en un equipo y escribe en el otro, con los permisos de cada uno.
      if (remoto[0]) entrar(host);
      var n, copia;
      try {
        n = buscar(origen);
        if (!n) throw fallo('scp: ' + origen + ': No existe el archivo o el directorio');
        if (n.tipo === 'dir' && !a.op.r) throw fallo('scp: ' + origen + ': es una carpeta: usa scp -r.');
        if (n.tipo === 'file' && !puede(n, 4)) throw fallo('scp: ' + origen + ': Permiso denegado');
        copia = clonar(n);
      } finally { if (remoto[0]) salir(); }
      if (remoto[1]) entrar(host);
      try {
        var d = buscar(destino);
        var nombre = origen.replace(/\/+$/, '').split('/').pop();
        var ruta = d && d.tipo === 'dir' ? destino.replace(/\/+$/, '') + '/' + nombre : destino;
        var lugar = padreDe(ruta);
        if (!lugar || /\/$/.test(ruta)) throw fallo('scp: ' + destino + ': No existe el archivo o el directorio');
        var ya = lugar.padre.hijos[lugar.nombre];
        if (ya && ya.tipo !== copia.tipo) throw fallo('scp: ' + ruta + ': uno es carpeta y el otro archivo');
        if (ya) delete lugar.padre.hijos[lugar.nombre];
        colocar('scp', lugar, copia);
      } finally { if (remoto[1]) salir(); }
      return nombre + '                                   100%  ' + bytes(textoDe(copia.tipo === 'file' ? copia : crearArchivo(''))) + '     1.0KB/s   00:00\n';
    }

    // ---------- sudo, apt, systemctl y journalctl (LIN-15) ----------
    // sudo vale para todo lo que ya existe: solo cambia que la orden se hace como root.
    // apt instala de un catálogo fijo (sin internet) y systemctl maneja tres servicios de práctica.
    var CATALOGO = {
      tree: { version: '2.1.0-1', desc: 'muestra carpetas como un árbol', peso: '114 kB' },
      htop: { version: '3.2.2-2', desc: 'visor de procesos interactivo', peso: '412 kB' },
      jq: { version: '1.6-2.1', desc: 'lee y filtra JSON en la terminal', peso: '135 kB' },
      cowsay: { version: '3.03+dfsg2-8', desc: 'una vaca que dice lo que escribas', peso: '20 kB' }
    };

    function comoRoot(cmd) {
      if (!st.root) throw fallo(cmd + ': hace falta ser administrador. Prueba de nuevo con sudo delante.');
    }

    function aptCmd(args) {
      var accion = args[0];
      var resto = args.slice(1).filter(function (x) { return x !== '-y' && x !== '--yes'; });
      if (!accion) throw fallo('apt: falta qué hacer, por ejemplo sudo apt install tree.');
      if (accion === 'list') {
        if (resto[0] !== '--installed' || resto.length > 1) throw fallo('apt: aquí se usa apt list --installed.');
        return 'Listando... Hecho\n' + Object.keys(st.paquetes).sort().map(function (p) { return p + '/stable,now ' + CATALOGO[p].version + ' amd64 [instalado]\n'; }).join('');
      }
      if (accion === 'search') {
        if (!resto.length) throw fallo('apt: falta qué buscar, por ejemplo apt search json.');
        var q = resto.join(' ').toLowerCase();
        return 'Ordenando... Hecho\n' + Object.keys(CATALOGO).filter(function (p) { return p.indexOf(q) >= 0 || CATALOGO[p].desc.indexOf(q) >= 0; }).map(function (p) {
          return p + '/stable ' + CATALOGO[p].version + ' amd64\n  ' + CATALOGO[p].desc + '\n';
        }).join('');
      }
      if (['update', 'install', 'remove', 'purge', 'upgrade'].indexOf(accion) < 0) throw fallo('apt: «' + accion + '» no está en esta práctica. Usa update, install, remove, search o list --installed.');
      if (!st.root) throw fallo('E: No se pudo abrir el archivo de bloqueo: Permiso denegado. ¿Eres root? Usa sudo apt ' + accion + (resto.length ? ' ' + resto.join(' ') : '') + '.');
      if (accion === 'update') {
        st.aptListo = true;
        return 'Obj:1 http://deb.debian.org/debian bookworm InRelease\nObj:2 http://security.debian.org bookworm-security InRelease\nLeyendo lista de paquetes... Hecho\nTodos los paquetes están actualizados.\n';
      }
      if (accion === 'upgrade') return 'Leyendo lista de paquetes... Hecho\nCalculando la actualización... Hecho\n0 actualizados, 0 nuevos se instalarán, 0 para eliminar.\n';
      if (!resto.length) throw fallo('apt: falta el nombre del paquete, por ejemplo sudo apt ' + accion + ' tree.');
      var out = 'Leyendo lista de paquetes... Hecho\nCreando árbol de dependencias... Hecho\n';
      resto.forEach(function (p) {
        if (!Object.prototype.hasOwnProperty.call(CATALOGO, p)) {
          throw fallo('E: No se ha podido localizar el paquete ' + p + (st.aptListo ? '' : '. ¿Hiciste sudo apt update antes?') + ' En esta práctica hay: ' + Object.keys(CATALOGO).join(', ') + '.');
        }
      });
      if (accion === 'install') {
        var nuevos = resto.filter(function (p) { return !st.paquetes[p]; });
        resto.filter(function (p) { return st.paquetes[p]; }).forEach(function (p) { out += p + ' ya está en su versión más reciente (' + CATALOGO[p].version + ').\n'; });
        if (nuevos.length) {
          out += 'Se instalarán los siguientes paquetes NUEVOS:\n  ' + nuevos.join(' ') + '\n';
          nuevos.forEach(function (p) {
            st.paquetes[p] = true;
            out += 'Des:1 http://deb.debian.org/debian bookworm/main amd64 ' + p + ' amd64 ' + CATALOGO[p].version + ' [' + CATALOGO[p].peso + ']\nConfigurando ' + p + ' (' + CATALOGO[p].version + ') ...\n';
          });
        }
        return out;
      }
      resto.forEach(function (p) {
        if (!st.paquetes[p]) { out += 'El paquete «' + p + '» no está instalado, no se eliminará\n'; return; }
        delete st.paquetes[p];
        out += 'Se ELIMINARÁN los siguientes paquetes:\n  ' + p + '\nDesinstalando ' + p + ' (' + CATALOGO[p].version + ') ...\n';
      });
      return out;
    }

    function hace(cuando) { return 'lun 2026-12-21 ' + cuando + ' -05'; }
    function anota(nombre, linea) {
      var d = st.diario[nombre];
      d.push(linea);
      if (d.length > 60) d.shift();
    }

    // La aplicación arranca si puede leer config/app.conf, igual que nexus-server.
    function arrancar(nombre) {
      var s = st.servicios[nombre];
      if (s.activo) return true;
      if (nombre === 'nexus') {
        var n = nodoEn('/home/alumno/config/app.conf');
        var motivo = !n || n.tipo !== 'file' ? 'No existe config/app.conf' : !puede(n, 4) ? 'No se pudo leer config/app.conf: Permiso denegado' : !/^PORT=3000$/m.test(n.contenido) ? 'config/app.conf no dice PORT=3000' : '';
        if (motivo) {
          anota(nombre, 'dic 21 09:05:00 nexus-srv nexus-server[' + (st.pidSig) + ']: ERROR ' + motivo);
          anota(nombre, 'dic 21 09:05:00 nexus-srv systemd[1]: nexus.service: Failed with result \'exit-code\'.');
          anota(nombre, 'dic 21 09:05:00 nexus-srv systemd[1]: Failed to start nexus.service - Aplicación NEXUS Labs.');
          s.fallo = true;
          return false;
        }
        if (st.puertos.some(function (p) { return /:3000$/.test(p.local); })) {
          anota(nombre, 'dic 21 09:05:00 nexus-srv nexus-server[' + st.pidSig + ']: ERROR el puerto 3000 ya está en uso');
          s.fallo = true;
          return false;
        }
        st.procesos.push({ pid: st.pidSig, user: 'alumno', cpu: '0.3', mem: '1.0', cmd: 'nexus-server --port 3000' });
        st.puertos.push({ proto: 'tcp', local: '127.0.0.1:3000', state: 'LISTEN', proc: 'nexus-server' });
      }
      s.activo = true;
      s.fallo = false;
      s.pid = st.pidSig++;
      s.desde = hace('09:05:00');
      anota(nombre, 'dic 21 09:05:00 nexus-srv systemd[1]: Started ' + nombre + '.service - ' + s.desc + '.');
      if (nombre === 'nexus') anota(nombre, 'dic 21 09:05:00 nexus-srv nexus-server[' + s.pid + ']: escuchando en 127.0.0.1:3000');
      return true;
    }
    function parar(nombre) {
      var s = st.servicios[nombre];
      if (!s.activo) return;
      if (nombre === 'nexus') {
        st.procesos = st.procesos.filter(function (p) { return !/nexus-server/.test(p.cmd); });
        st.puertos = st.puertos.filter(function (p) { return !/:3000$/.test(p.local); });
      }
      s.activo = false;
      anota(nombre, 'dic 21 09:05:00 nexus-srv systemd[1]: Stopped ' + nombre + '.service - ' + s.desc + '.');
    }

    function servicioDe(cmd, arg) {
      if (!arg) throw fallo(cmd + ': falta el nombre del servicio, por ejemplo nexus.');
      var nombre = arg.replace(/\.service$/, '');
      if (!Object.prototype.hasOwnProperty.call(st.servicios, nombre)) throw fallo('Unit ' + arg + (/\.service$/.test(arg) ? '' : '.service') + ' could not be found. En esta práctica hay: ' + Object.keys(st.servicios).join(', ') + '.');
      return nombre;
    }

    function systemctlCmd(args, entrada, pantalla, e) {
      var accion = args[0];
      if (!accion) throw fallo('systemctl: falta qué hacer, por ejemplo systemctl status nexus.');
      if (accion === 'list-units') {
        return '  UNIT                LOAD   ACTIVE SUB     DESCRIPTION\n' + Object.keys(st.servicios).map(function (k) {
          var s = st.servicios[k];
          return '  ' + (k + '.service').padEnd(19) + ' loaded ' + (s.activo ? 'active ' : s.fallo ? 'failed ' : 'inactive') + ' ' + (s.activo ? 'running' : 'dead   ') + ' ' + s.desc + '\n';
        }).join('');
      }
      if (args.length > 2) throw fallo('systemctl: aquí va un servicio a la vez, por ejemplo systemctl ' + accion + ' nexus.');
      var nombre = servicioDe('systemctl', args[1]);
      var s = st.servicios[nombre];
      switch (accion) {
        case 'status': {
          var estado = s.activo ? 'active (running) since ' + s.desde : s.fallo ? 'failed (Result: exit-code)' : 'inactive (dead)';
          if (!s.activo) e.codigo = 3;
          var punto = s.activo ? '●' : s.fallo ? '×' : '○';
          return punto + ' ' + nombre + '.service - ' + s.desc + '\n' +
            '     Loaded: loaded (/etc/systemd/system/' + nombre + '.service; ' + (s.habilitado ? 'enabled' : 'disabled') + ')\n' +
            '     Active: ' + estado + '\n' +
            (s.activo ? '   Main PID: ' + s.pid + ' (' + s.proc + ')\n' : '') + '\n' +
            st.diario[nombre].slice(-3).join('\n') + '\n';
        }
        case 'is-active': if (!s.activo) e.codigo = 3; return (s.activo ? 'active' : s.fallo ? 'failed' : 'inactive') + '\n';
        case 'is-enabled': if (!s.habilitado) e.codigo = 1; return (s.habilitado ? 'enabled' : 'disabled') + '\n';
        case 'start': comoRoot('systemctl'); if (!arrancar(nombre)) throw fallo('Job for ' + nombre + '.service failed. Mira por qué con journalctl -u ' + nombre + '.'); s.veces++; return '';
        case 'stop': comoRoot('systemctl'); parar(nombre); return '';
        case 'restart': comoRoot('systemctl'); parar(nombre); if (!arrancar(nombre)) throw fallo('Job for ' + nombre + '.service failed. Mira por qué con journalctl -u ' + nombre + '.'); s.veces++; s.reinicios++; return '';
        case 'enable': case 'disable':
          comoRoot('systemctl');
          if ((accion === 'enable') === s.habilitado) return '';
          s.habilitado = accion === 'enable';
          return accion === 'enable' ? 'Created symlink /etc/systemd/system/multi-user.target.wants/' + nombre + '.service → /etc/systemd/system/' + nombre + '.service.\n' : 'Removed "/etc/systemd/system/multi-user.target.wants/' + nombre + '.service".\n';
      }
      throw fallo('systemctl: «' + accion + '» no está en esta práctica. Usa status, start, stop, restart, enable, disable o is-active.');
    }

    function journalctlCmd(args) {
      var a = opciones('journalctl', args, 'e', 'un');
      if (a.op.u === undefined) throw fallo('journalctl: aquí se usa con -u y el servicio, por ejemplo journalctl -u nexus.');
      if (a.pos.length) throw fallo('journalctl: sobra «' + a.pos[0] + '».');
      var nombre = servicioDe('journalctl', a.op.u);
      if (a.op.n !== undefined && !/^\d+$/.test(a.op.n)) throw fallo('journalctl: -n necesita un número.');
      var l = st.diario[nombre];
      if (a.op.n !== undefined) l = l.slice(-Number(a.op.n));
      return deLineas(l);
    }

    function treeCmd(args, entrada, pantalla, e) {
      if (!st.paquetes.tree) throw fallo('bash: tree: orden no encontrada. Instálala con sudo apt install tree.');
      var a = opciones('tree', args, 'ad');
      var raiz = a.pos[0] || '.';
      var n = buscar(raiz);
      if (!n || n.tipo !== 'dir') throw fallo('tree: ' + raiz + ' [error opening dir]');
      var lineas = [raiz];
      var carpetas = 0, archivos = 0;
      (function baja(x, sangria) {
        var hijos = Object.keys(x.hijos).sort().filter(function (k) { return (a.op.a || k[0] !== '.') && (!a.op.d || x.hijos[k].tipo === 'dir'); });
        hijos.forEach(function (k, i) {
          var ult = i === hijos.length - 1;
          lineas.push(sangria + (ult ? '└── ' : '├── ') + k);
          if (x.hijos[k].tipo === 'dir') { carpetas++; baja(x.hijos[k], sangria + (ult ? '    ' : '│   ')); } else archivos++;
        });
      })(n, '');
      return deLineas(lineas) + '\n' + carpetas + (carpetas === 1 ? ' directory' : ' directories') + (a.op.d ? '' : ', ' + archivos + (archivos === 1 ? ' file' : ' files')) + '\n';
    }

    function sudoCmd(args, entrada, pantalla, e) {
      if (!args.length) throw fallo('sudo: falta la orden, por ejemplo sudo apt update.');
      if (args[0] === '-l') return 'El usuario alumno puede ejecutar estas órdenes en nexus-srv:\n    (ALL : ALL) ALL\n';
      if (args[0][0] === '-') throw fallo('sudo: la opción «' + args[0] + '» no está en esta práctica.');
      if (args[0] === 'sudo') throw fallo('sudo: ya eres administrador con un solo sudo.');
      if (args[0] === 'su' || args[0] === 'bash' || args[0] === 'sh') throw fallo('sudo: en esta práctica se usa sudo delante de cada orden, no para abrir otra terminal.');
      if (!Object.prototype.hasOwnProperty.call(COMANDOS, args[0])) throw fallo('sudo: ' + args[0] + ': orden no encontrada');
      if (st.root) return COMANDOS[args[0]](args.slice(1), entrada, pantalla, e);
      st.root = true;
      try { return COMANDOS[args[0]](args.slice(1), entrada, pantalla, e); } finally { st.root = false; }
    }

    // ---------- tar y gzip: empaquetar y comprimir (LIN-14) ----------
    // Lo empaquetado no se comprime de verdad: el archivo guarda lo que tiene dentro y ocupa
    // menos en disco (un relleno de su tamaño), para que du y ls -l muestren la diferencia.
    function cajaComprimida(etiqueta, original, paquete) {
      var cabeza = etiqueta + ': archivo comprimido. No se lee con cat.\n';
      var relleno = Math.max(0, Math.ceil(bytes(original) * 0.3) - cabeza.length);
      var n = crearArchivo(cabeza + new Array(relleno + 1).join('·'), '644');
      n.paquete = paquete;
      return n;
    }
    function textoDe(n) {
      if (n.tipo !== 'file') return '';
      return n.paquete ? n.contenido + (n.paquete.gz !== undefined ? n.paquete.gz : JSON.stringify(n.paquete.entradas)) : n.contenido;
    }

    function tarCmd(args, entrada, pantalla, e) {
      // tar acepta las letras con o sin guion: czf o -czf.
      var lista = args.slice();
      if (lista.length && /^[cxtvzf]+$/.test(lista[0])) lista[0] = '-' + lista[0];
      var a = opciones('tar', lista, 'cxtvz', 'fC');
      var modos = ['c', 'x', 't'].filter(function (k) { return a.op[k]; });
      if (modos.length !== 1) throw fallo('tar: elige una sola acción: -c para crear, -x para sacar o -t para ver la lista.');
      if (a.op.f === undefined) throw fallo('tar: falta -f con el nombre del archivo, por ejemplo tar -czf respaldo.tar.gz carpeta/.');
      var nombre = a.op.f;
      if (a.op.c) {
        if (!a.pos.length) throw fallo('tar: falta qué quieres empaquetar, por ejemplo tar -czf respaldo.tar.gz config/.');
        var entradas = [];
        var total = '';
        var dicho = [];
        porCada(a.pos, e, function (r) {
          var n = buscar(r);
          if (!n) throw fallo('tar: ' + r + ': No existe el archivo o el directorio');
          var base = r.replace(/^\/+/, '').replace(/\/+$/, '');
          if (!base || base === '.' || /(^|\/)\.\.(\/|$)/.test(base)) throw fallo('tar: empaqueta una carpeta o un archivo por su nombre, no «' + r + '».');
          function mete(ruta, x) {
            if (entradas.length >= 200) throw fallo('tar: demasiados archivos para esta práctica.');
            if (x.tipo === 'file' && !puede(x, 4)) throw fallo('tar: ' + ruta + ': Permiso denegado');
            entradas.push({ ruta: ruta, tipo: x.tipo, mode: x.mode, contenido: x.tipo === 'file' ? x.contenido : '', paquete: x.paquete || null });
            dicho.push(ruta + (x.tipo === 'dir' ? '/' : ''));
            total += textoDe(x);
          }
          mete(base, n);
          recorrer(n, base, mete);
        });
        if (!entradas.length) return '';
        if (bytes(total) > MAX_FILE_SIZE) throw fallo('tar: el paquete pasa del límite de la práctica (64 KB).');
        var caja = a.op.z ? cajaComprimida('tar', total, { entradas: entradas }) : crearArchivo('tar: paquete. No se lee con cat.\n' + total.replace(/[^\n]/g, '·'), '644');
        caja.paquete = { entradas: entradas };
        var lugar = padreDe(nombre);
        if (!lugar || /\/$/.test(nombre)) throw fallo('tar: no se puede crear ' + nombre + ': No existe la carpeta');
        var ya = lugar.padre.hijos[lugar.nombre];
        if (ya && ya.tipo === 'dir') throw fallo('tar: ' + nombre + ': Es un directorio');
        if (ya) { if (!puede(ya, 2)) throw fallo('tar: ' + nombre + ': Permiso denegado'); delete lugar.padre.hijos[lugar.nombre]; }
        colocar('tar', lugar, caja);
        return a.op.v ? deLineas(dicho) : '';
      }
      var archivo = buscar(nombre);
      if (!archivo) throw fallo('tar: ' + nombre + ': No existe el archivo o el directorio');
      if (archivo.tipo === 'dir') throw fallo('tar: ' + nombre + ': Es un directorio');
      if (!puede(archivo, 4)) throw fallo('tar: ' + nombre + ': Permiso denegado');
      if (!archivo.paquete || !archivo.paquete.entradas) throw fallo('tar: ' + nombre + ': no es un paquete de tar.');
      var ents = archivo.paquete.entradas;
      if (a.op.t) return deLineas(ents.map(function (x) { return x.ruta + (x.tipo === 'dir' ? '/' : ''); }));
      var destino = a.op.C !== undefined ? a.op.C : '.';
      var d = buscar(destino);
      if (!d || d.tipo !== 'dir') throw fallo('tar: no se puede entrar en «' + destino + '»: No existe la carpeta (créala antes con mkdir).');
      var base0 = destino.replace(/\/+$/, '') || '/';
      ents.forEach(function (x) {
        var ruta = base0 + '/' + x.ruta;
        var ya = buscar(ruta);
        if (x.tipo === 'dir') {
          if (ya && ya.tipo === 'dir') return;
          if (ya) throw fallo('tar: ' + x.ruta + ': ya existe un archivo con ese nombre');
          var l = padreDe(ruta);
          if (!l) throw fallo('tar: no se pudo sacar ' + x.ruta);
          colocar('tar', l, crearDir(x.mode));
          return;
        }
        if (ya && ya.tipo === 'dir') throw fallo('tar: ' + x.ruta + ': ya existe una carpeta con ese nombre');
        var lugar = padreDe(ruta);
        if (!lugar) throw fallo('tar: no se pudo sacar ' + x.ruta);
        if (ya) { if (!puede(ya, 2)) throw fallo('tar: ' + x.ruta + ': Permiso denegado'); delete lugar.padre.hijos[lugar.nombre]; }
        var nuevo = crearArchivo(x.contenido, x.mode);
        if (x.paquete) nuevo.paquete = x.paquete;
        colocar('tar', lugar, nuevo);
      });
      return a.op.v ? deLineas(ents.map(function (x) { return x.ruta + (x.tipo === 'dir' ? '/' : ''); })) : '';
    }

    function gzipCmd(cmd) {
      return function (args, entrada, pantalla, e) {
        var a = opciones(cmd, args, 'dkv');
        var sacar = cmd === 'gunzip' || a.op.d;
        pedir(cmd, a.pos, 1, 'el archivo, por ejemplo ' + cmd + ' logs/grande.log' + (sacar ? '.gz' : ''));
        var dicho = [];
        porCada(a.pos, e, function (r) {
          var n = buscar(r);
          if (!n) throw fallo(cmd + ': ' + r + ': No existe el archivo o el directorio');
          if (n.tipo === 'dir') throw fallo(cmd + ': ' + r + ' es una carpeta: para carpetas usa tar -czf.');
          var l = padreDe(r);
          if (!puede(l.padre, 2)) throw fallo(cmd + ': ' + r + ': Permiso denegado');
          var nuevoNombre, nuevo;
          if (sacar) {
            if (!/\.gz$/.test(l.nombre) || !n.paquete || n.paquete.gz === undefined) throw fallo(cmd + ': ' + r + ': no está comprimido con gzip.');
            nuevoNombre = l.nombre.slice(0, -3);
            nuevo = crearArchivo(n.paquete.gz, n.paquete.mode || '644');
          } else {
            if (/\.gz$/.test(l.nombre)) throw fallo(cmd + ': ' + r + ' ya termina en .gz.');
            if (!puede(n, 4)) throw fallo(cmd + ': ' + r + ': Permiso denegado');
            nuevoNombre = l.nombre + '.gz';
            nuevo = cajaComprimida('gzip', n.contenido, { gz: n.contenido, mode: n.mode });
          }
          if (l.padre.hijos[nuevoNombre]) throw fallo(cmd + ': ' + nuevoNombre + ' ya existe.');
          colocar(cmd, { padre: l.padre, nombre: nuevoNombre, abs: l.abs.replace(/[^/]+$/, nuevoNombre) }, nuevo);
          if (!a.op.k) delete l.padre.hijos[l.nombre];
          if (a.op.v) dicho.push(r + ': ' + (sacar ? 'descomprimido' : 'comprimido al 70%'));
        });
        return deLineas(dicho);
      };
    }

    function zcatCmd(args, entrada, pantalla, e) {
      pedir('zcat', args, 1, 'el archivo .gz');
      return porCada(args, e, function (r) {
        var n = buscar(r);
        if (!n || n.tipo !== 'file') throw fallo('zcat: ' + r + ': No existe el archivo o el directorio');
        if (!puede(n, 4)) throw fallo('zcat: ' + r + ': Permiso denegado');
        if (!n.paquete || n.paquete.gz === undefined) throw fallo('zcat: ' + r + ': no está comprimido con gzip.');
        return n.paquete.gz;
      }).join('');
    }

    // ---------- sed y awk: lo justo para cambiar y resumir texto (LIN-12) ----------

    // Expresión de sed o awk con los mismos límites que grep, para que ningún patrón bloquee la página.
    function patronDe(cmd, p, extendido, i) {
      try { return patronGrep(p, { E: extendido, i: i }); } catch (x) {
        if (!x.shell) throw x;
        throw fallo(x.message.replace(/^grep/, cmd));
      }
    }

    // Lee «/texto/» con su separador: devuelve el texto y dónde termina.
    function hasta(txt, i, sep, cmd) {
      var r = '';
      for (; i < txt.length; i++) {
        if (txt[i] === '\\' && i + 1 < txt.length) {
          if (txt[i + 1] === sep) { r += sep; i++; continue; }
          r += txt[i] + txt[++i];
          continue;
        }
        if (txt[i] === sep) return { t: r, fin: i + 1 };
        r += txt[i];
      }
      throw fallo(cmd + ': falta cerrar con «' + sep + '». Revisa el ejemplo del reto.');
    }

    function leerSed(guion, extendido) {
      var ordenes = [];
      var i = 0;
      function blancos() { while (i < guion.length && /[\s;]/.test(guion[i])) i++; }
      function direccion() {
        if (/\d/.test(guion[i])) { var m = /^\d+/.exec(guion.slice(i)); i += m[0].length; return { n: Number(m[0]) }; }
        if (guion[i] === '$') { i++; return { ultima: true }; }
        if (guion[i] === '/') { var p = hasta(guion, i + 1, '/', 'sed'); i = p.fin; return { re: patronDe('sed', p.t, extendido) }; }
        return null;
      }
      blancos();
      while (i < guion.length) {
        if (ordenes.length >= 10) throw fallo('sed: demasiadas órdenes juntas para esta práctica.');
        var o = { desde: direccion(), hasta: null };
        if (o.desde && guion[i] === ',') { i++; o.hasta = direccion(); if (!o.hasta) throw fallo('sed: falta dónde termina el rango después de la coma.'); }
        var c = guion[i++];
        if (c === 's') {
          var sep = guion[i++];
          if (!sep || /[\s\\\n]/.test(sep)) throw fallo('sed: después de s va un separador, por ejemplo s/viejo/nuevo/.');
          var a = hasta(guion, i, sep, 'sed');
          var b = hasta(guion, a.fin, sep, 'sed');
          i = b.fin;
          var banderas = /^[gpi]*/.exec(guion.slice(i))[0];
          i += banderas.length;
          o.c = 's';
          o.re = patronDe('sed', a.t, extendido, banderas.indexOf('i') >= 0);
          if (banderas.indexOf('g') >= 0) o.re = new RegExp(o.re.source, o.re.flags + 'g');
          o.p = banderas.indexOf('p') >= 0;
          // & es lo encontrado y \1 el primer grupo, como en sed.
          o.cambio = b.t.replace(/\$/g, '$$$$').replace(/\\([1-9&n\\])|&/g, function (m, x) {
            return m === '&' ? '$&' : x === '&' ? '&' : x === 'n' ? '\n' : x === '\\' ? '\\' : '$' + x;
          });
        } else if (c === 'p' || c === 'd') {
          o.c = c;
        } else {
          throw fallo('sed: «' + (c || '') + '» no está en esta práctica. Usa s/viejo/nuevo/, p o d.');
        }
        blancos();
        if (i < guion.length && guion[i] === '}') throw fallo('sed: las llaves no están en esta práctica.');
        ordenes.push(o);
      }
      if (!ordenes.length) throw fallo('sed: falta la orden, por ejemplo sed \'s/viejo/nuevo/\' archivo.');
      return ordenes;
    }

    function pasarSed(texto, ordenes, callar) {
      var lineas = aLineas(texto);
      var fin = /\n$/.test(texto) || !texto;
      var out = [];
      lineas.forEach(function (l, k) {
        var nro = k + 1;
        var ultima = k === lineas.length - 1;
        var borrada = false;
        function cumple(d) { return d.n ? d.n === nro : d.ultima ? ultima : d.re.test(l); }
        for (var j = 0; j < ordenes.length && !borrada; j++) {
          var o = ordenes[j];
          if (o.desde) {
            if (!o.hasta) { if (!cumple(o.desde)) continue; }
            else {
              if (!o.dentro && cumple(o.desde)) { o.dentro = true; if (o.hasta.n && o.hasta.n <= nro) o.cerrar = true; }
              else if (o.dentro && cumple(o.hasta)) o.cerrar = true;
              if (!o.dentro) continue;
              if (o.cerrar) { o.dentro = false; o.cerrar = false; }
            }
          }
          if (o.c === 'd') borrada = true;
          else if (o.c === 'p') out.push(l);
          else {
            o.re.lastIndex = 0;
            if (o.re.test(l)) {
              o.re.lastIndex = 0;
              l = l.replace(o.re, o.cambio);
              if (o.p) out.push(l);
            }
          }
        }
        if (!borrada && !callar) out.push(l);
      });
      var t = out.join('\n');
      return out.length ? t + (fin || out.length !== lineas.length ? '\n' : '') : '';
    }

    function sedCmd(args, entrada, pantalla, e) {
      var a = opciones('sed', args, 'niEr', 'e');
      var guion = a.op.e !== undefined ? a.op.e : a.pos.shift();
      if (guion === undefined) throw fallo('sed: falta la orden, por ejemplo sed \'s/viejo/nuevo/\' archivo.');
      var ordenes = leerSed(guion, a.op.E || a.op.r);
      if (a.op.i) {
        if (!a.pos.length) throw fallo('sed: con -i hay que decir qué archivo cambiar.');
        porCada(a.pos, e, function (r) {
          var t = leerPara('sed', r);
          var n = buscar(r);
          if (!puede(n, 2)) throw fallo('sed: no se puede cambiar ' + r + ': Permiso denegado');
          ordenes.forEach(function (o) { o.dentro = false; });
          var nuevo = pasarSed(t, ordenes, a.op.n);
          if (nuevo.length > MAX_FILE_SIZE) throw fallo('sed: límite de tamaño de archivo excedido (64 KB).');
          n.contenido = nuevo;
          delete n.paquete;
        });
        return '';
      }
      return entradas('sed', a.pos, entrada, e).map(function (x) {
        ordenes.forEach(function (o) { o.dentro = false; });
        return pasarSed(x.t, ordenes, a.op.n);
      }).join('');
    }

    // awk: reglas «condición { acciones }» con print, campos ($1, $NF), NR, NF,
    // variables, + - * / y comparaciones. Sin bucles: nada puede quedarse dando vueltas.
    function fichasAwk(p) {
      var t = [];
      var i = 0;
      while (i < p.length) {
        var c = p[i];
        if (/[ \t]/.test(c)) { i++; continue; }
        if (c === '\n' || c === ';') { t.push({ k: ';' }); i++; continue; }
        if (c === '#') { while (i < p.length && p[i] !== '\n') i++; continue; }
        if (c === '"') {
          var s = '';
          for (i++; i < p.length && p[i] !== '"'; i++) {
            if (p[i] === '\\' && i + 1 < p.length) { i++; s += p[i] === 'n' ? '\n' : p[i] === 't' ? '\t' : p[i]; } else s += p[i];
          }
          if (i >= p.length) throw fallo('awk: falta cerrar las comillas (").');
          i++;
          t.push({ k: 'txt', v: s });
          continue;
        }
        var m = /^(\d+\.?\d*|\.\d+)/.exec(p.slice(i));
        if (m) { t.push({ k: 'num', v: Number(m[0]) }); i += m[0].length; continue; }
        m = /^[A-Za-z_]\w*/.exec(p.slice(i));
        if (m) { t.push({ k: 'id', v: m[0] }); i += m[0].length; continue; }
        if (c === '/') {
          var prev = t[t.length - 1];
          // «/» es un patrón cuando no viene detrás de algo que se pueda dividir.
          if (!prev || ['num', 'txt', 'id', ')', '$'].indexOf(prev.k) < 0 || prev.k === '$') {
            var r = hasta(p, i + 1, '/', 'awk');
            t.push({ k: 're', v: r.t });
            i = r.fin;
            continue;
          }
        }
        m = /^(\+\+|--|\+=|-=|\*=|\/=|==|!=|>=|<=|&&|\|\||!~|[-+*\/%<>=!~(){},$])/.exec(p.slice(i));
        if (!m) throw fallo('awk: «' + c + '» no está en esta práctica.');
        t.push({ k: m[0] });
        i += m[0].length;
      }
      return t;
    }

    function leerAwk(p) {
      var t = fichasAwk(p);
      var i = 0;
      function ver(k) { return t[i] && t[i].k === k; }
      function tomar(k, que) { if (!ver(k)) throw fallo('awk: falta ' + que + '. Revisa el ejemplo del reto.'); return t[i++]; }
      function saltar() { while (ver(';')) i++; }

      function primario() {
        var f = t[i];
        if (!f) throw fallo('awk: el programa terminó antes de tiempo.');
        if (f.k === 'num' || f.k === 'txt') { i++; return { k: 'val', v: f.v }; }
        if (f.k === 're') { i++; return { k: 'coincide', a: { k: 'campo', n: { k: 'val', v: 0 } }, re: patronDe('awk', f.v, true) }; }
        if (f.k === '$') { i++; return { k: 'campo', n: primario() }; }
        if (f.k === '(') { i++; var x = expr(); tomar(')', 'cerrar el paréntesis'); return x; }
        if (f.k === '-') { i++; return { k: 'op', o: '-', a: { k: 'val', v: 0 }, b: primario() }; }
        if (f.k === '!') { i++; return { k: 'no', a: primario() }; }
        if (f.k === 'id') {
          if (['print', 'BEGIN', 'END', 'if', 'for', 'while', 'printf'].indexOf(f.v) >= 0) throw fallo('awk: «' + f.v + '» no va aquí o no está en esta práctica.');
          if (BLOQUEADAS.has(f.v)) throw fallo('awk: nombre de variable no permitido.');
          i++;
          return { k: 'var', v: f.v };
        }
        throw fallo('awk: «' + f.k + '» no va en ese sitio.');
      }
      function binario(sig, ops) {
        return function () {
          var a = sig();
          while (t[i] && ops.indexOf(t[i].k) >= 0) { var o = t[i++].k; a = { k: 'op', o: o, a: a, b: sig() }; }
          return a;
        };
      }
      var mult = binario(primario, ['*', '/', '%']);
      var suma = binario(mult, ['+', '-']);
      function concat() {
        var a = suma();
        while (t[i] && ['num', 'txt', '$', 'id', '('].indexOf(t[i].k) >= 0 && !(t[i].k === 'id' && t[i].v === 'in')) a = { k: 'op', o: 'cat', a: a, b: suma() };
        return a;
      }
      function comparar() {
        var a = concat();
        if (t[i] && ['<', '>', '<=', '>=', '==', '!='].indexOf(t[i].k) >= 0) { var o = t[i++].k; return { k: 'cmp', o: o, a: a, b: concat() }; }
        if (t[i] && (t[i].k === '~' || t[i].k === '!~')) {
          var neg = t[i++].k === '!~';
          var r = tomar('re', 'un patrón entre barras, por ejemplo $2 ~ /error/');
          var c = { k: 'coincide', a: a, re: patronDe('awk', r.v, true) };
          return neg ? { k: 'no', a: c } : c;
        }
        return a;
      }
      var y = binario(comparar, ['&&']);
      var expr = binario(y, ['||']);

      function sentencia() {
        if (ver('id') && t[i].v === 'print') {
          i++;
          var lista = [];
          if (!ver(';') && !ver('}')) {
            lista.push(expr());
            while (ver(',')) { i++; lista.push(expr()); }
          }
          if (ver('>')) throw fallo('awk: para guardar la salida usa > fuera de las comillas, en la terminal.');
          return { k: 'print', lista: lista };
        }
        if (ver('id') && t[i + 1] && ['=', '+=', '-=', '*=', '/=', '++', '--'].indexOf(t[i + 1].k) >= 0) {
          var nombre = t[i].v;
          if (BLOQUEADAS.has(nombre) || nombre === 'NR' || nombre === 'NF') throw fallo('awk: no se puede cambiar ' + nombre + ' en esta práctica.');
          i++;
          var o = t[i++].k;
          if (o === '++' || o === '--') return { k: 'asigna', v: nombre, o: o === '++' ? '+=' : '-=', x: { k: 'val', v: 1 } };
          return { k: 'asigna', v: nombre, o: o, x: expr() };
        }
        if (ver('id') && ['if', 'for', 'while', 'printf', 'next', 'exit'].indexOf(t[i].v) >= 0) throw fallo('awk: «' + t[i].v + '» no está en esta práctica.');
        throw fallo('awk: dentro de las llaves usa print o una variable, por ejemplo { total += $3 }.');
      }
      function bloque() {
        tomar('{', 'abrir la llave {');
        var lista = [];
        saltar();
        while (!ver('}')) {
          if (i >= t.length) throw fallo('awk: falta cerrar la llave }.');
          lista.push(sentencia());
          saltar();
        }
        i++;
        return lista;
      }

      var reglas = [];
      saltar();
      while (i < t.length) {
        if (reglas.length >= 10) throw fallo('awk: demasiadas reglas para esta práctica.');
        var regla = { cuando: null, acciones: null };
        if (ver('id') && (t[i].v === 'BEGIN' || t[i].v === 'END')) { regla.especial = t[i++].v; regla.acciones = bloque(); }
        else {
          if (!ver('{')) regla.cuando = expr();
          if (ver('{')) regla.acciones = bloque();
          if (!regla.cuando && !regla.acciones) throw fallo('awk: falta la regla.');
        }
        reglas.push(regla);
        saltar();
      }
      if (!reglas.length) throw fallo('awk: falta el programa, por ejemplo awk \'{print $1}\' archivo.');
      return reglas;
    }

    function correrAwk(reglas, textos, sep) {
      var vars = Object.create(null);
      var out = [];
      var nr = 0;
      var campos = [''];
      function esNumero(x) { return typeof x === 'number' || (typeof x === 'string' && /^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?\s*$/.test(x)); }
      function num(x) { return typeof x === 'number' ? x : parseFloat(x) || 0; }
      function texto(x) { return typeof x === 'number' ? (Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(6)))) : String(x); }
      function campo(n) {
        n = Math.floor(num(n));
        if (n < 0 || n > 1000) throw fallo('awk: ese campo no existe.');
        return n < campos.length ? campos[n] : '';
      }
      function val(x) {
        switch (x.k) {
          case 'val': return x.v;
          case 'campo': return campo(val(x.n));
          case 'var': return x.v === 'NR' ? nr : x.v === 'NF' ? campos.length - 1 : x.v in vars ? vars[x.v] : '';
          case 'no': return verdad(val(x.a)) ? 0 : 1;
          case 'coincide': return x.re.test(texto(val(x.a))) ? 1 : 0;
          case 'cmp': {
            var a = val(x.a), b = val(x.b);
            // Como awk: si los dos parecen números se comparan como números; si no, como texto.
            var c = esNumero(a) && esNumero(b) ? num(a) - num(b) : texto(a) < texto(b) ? -1 : texto(a) > texto(b) ? 1 : 0;
            return { '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0, '==': c === 0, '!=': c !== 0 }[x.o] ? 1 : 0;
          }
          case 'op': {
            if (x.o === '&&') return verdad(val(x.a)) && verdad(val(x.b)) ? 1 : 0;
            if (x.o === '||') return verdad(val(x.a)) || verdad(val(x.b)) ? 1 : 0;
            if (x.o === 'cat') return texto(val(x.a)) + texto(val(x.b));
            var p = num(val(x.a)), q = num(val(x.b));
            if ((x.o === '/' || x.o === '%') && q === 0) throw fallo('awk: no se puede dividir entre cero.');
            return x.o === '+' ? p + q : x.o === '-' ? p - q : x.o === '*' ? p * q : x.o === '/' ? p / q : p % q;
          }
        }
        return '';
      }
      function verdad(v) { return typeof v === 'number' ? v !== 0 : esNumero(v) ? num(v) !== 0 : v !== ''; }
      function hacer(acciones) {
        (acciones || [{ k: 'print', lista: [] }]).forEach(function (s) {
          if (s.k === 'print') {
            out.push(s.lista.length ? s.lista.map(function (x) { return texto(val(x)); }).join(' ') : campos[0]);
            if (out.length > 5000) throw fallo('awk: salida máxima excedida.');
          } else {
            var actual = s.v in vars ? vars[s.v] : 0;
            var nuevo = val(s.x);
            vars[s.v] = s.o === '=' ? nuevo : s.o === '+=' ? num(actual) + num(nuevo) : s.o === '-=' ? num(actual) - num(nuevo) : s.o === '*=' ? num(actual) * num(nuevo) : num(actual) / (num(nuevo) || NaN);
            if (Number.isNaN(vars[s.v])) throw fallo('awk: no se puede dividir entre cero.');
          }
        });
      }
      reglas.forEach(function (r) { if (r.especial === 'BEGIN') hacer(r.acciones); });
      textos.forEach(function (t) {
        aLineas(t).forEach(function (l) {
          nr++;
          var partes = sep === null ? l.trim().split(/[ \t]+/).filter(Boolean) : l.split(sep);
          campos = [l].concat(partes);
          reglas.forEach(function (r) {
            if (r.especial) return;
            if (!r.cuando || verdad(val(r.cuando))) hacer(r.acciones);
          });
        });
      });
      reglas.forEach(function (r) { if (r.especial === 'END') hacer(r.acciones); });
      return deLineas(out);
    }

    function awkCmd(args, entrada, pantalla, e) {
      var a = opciones('awk', args, '', 'F');
      var programa = a.pos.shift();
      if (programa === undefined) throw fallo('awk: falta el programa, por ejemplo awk \'{print $1}\' archivo.');
      var sep = null;
      if (a.op.F !== undefined) {
        sep = a.op.F === '\\t' || a.op.F === 't' ? '\t' : a.op.F;
        if (!sep) throw fallo('awk: -F necesita un separador, por ejemplo -F,');
        if (sep.length > 1) throw fallo('awk: en esta práctica el separador de -F es un solo carácter, por ejemplo -F, o -F:');
      }
      var reglas = leerAwk(programa);
      var textos = entradas('awk', a.pos, entrada, e).map(function (x) { return x.t; });
      return correrAwk(reglas, textos, sep);
    }

    var COMANDOS = {
      pwd: function () { return st.cwd + '\n'; },

      ls: function (args, entrada, pantalla, e) {
        var a = opciones('ls', args, 'laAh1dRtrF');
        var rutas = a.pos.length ? a.pos : ['.'];
        function lista(items) {
          if (a.op.r) items.reverse();
          if (!a.op.l) return items.length ? items.map(function (x) { return x[0]; }).join(pantalla && !a.op['1'] ? '  ' : '\n') + '\n' : '';
          var ancho = Math.max.apply(null, [1].concat(items.map(function (x) { return String(x[1].tipo === 'dir' ? 4096 : bytes(x[1].contenido)).length; })));
          return deLineas(items.map(function (x) { return filaLarga(x[1], x[0], ancho); }));
        }
        var sueltos = [];
        var carpetas = [];
        porCada(rutas.slice().sort(), e, function (r) {
          var n = buscar(r);
          if (!n) throw fallo('ls: no se puede acceder a «' + r + '»: No existe el archivo o el directorio');
          if (n.tipo === 'file' || a.op.d) sueltos.push([r, n]);
          else if (!puede(n, 4)) throw fallo('ls: no se puede abrir la carpeta «' + r + '»: Permiso denegado');
          else carpetas.push([r, n]);
        });
        if (a.op.R) {
          for (var i = 0; i < carpetas.length; i++) {
            var sub = Object.keys(carpetas[i][1].hijos).sort().filter(function (k) { return carpetas[i][1].hijos[k].tipo === 'dir' && (a.op.a || a.op.A || k[0] !== '.'); });
            carpetas.splice.apply(carpetas, [i + 1, 0].concat(sub.map(function (k) { return [carpetas[i][0].replace(/\/$/, '') + '/' + k, carpetas[i][1].hijos[k]]; })));
          }
        }
        var partes = sueltos.length ? [lista(sueltos)] : [];
        carpetas.forEach(function (c) {
          var hijos = c[1].hijos;
          var nombres = Object.keys(hijos).sort().filter(function (n) { return a.op.a || a.op.A || n[0] !== '.'; }).map(function (n) { return [n, hijos[n]]; });
          if (a.op.a) nombres = [['.', c[1]], ['..', crearDir()]].concat(nombres);
          var total = a.op.l ? 'total ' + nombres.reduce(function (t, x) { return t + bloques(x[1]); }, 0) + '\n' : '';
          partes.push((rutas.length > 1 || a.op.R ? c[0] + ':\n' : '') + total + lista(nombres));
        });
        return partes.join('\n');
      },

      cd: function (args) {
        if (args.length > 1) throw fallo('cd: demasiadas carpetas: indica solo una.');
        var d = args[0] === undefined ? st.env.HOME : args[0];
        if (d === '-') { if (!st.anterior) throw fallo('cd: todavía no hay una carpeta anterior.'); d = st.anterior; }
        var n = d === '' ? nodoEn(st.cwd) : buscar(d);
        if (!n) throw fallo('cd: ' + d + ': No existe el archivo o el directorio');
        if (n.tipo !== 'dir') throw fallo('cd: ' + d + ': No es un directorio');
        if (!puede(n, 1)) throw fallo('cd: ' + d + ': Permiso denegado');
        st.anterior = st.cwd;
        st.cwd = d === '' ? st.cwd : normalizar(d);
        return args[0] === '-' ? st.cwd + '\n' : '';
      },

      mkdir: function (args, entrada, pantalla, e) {
        var a = opciones('mkdir', args, 'pv');
        pedir('mkdir', a.pos, 1, 'el nombre de la carpeta');
        porCada(a.pos, e, function (r) {
          var abs = normalizar(r);
          if (!abs) throw fallo('mkdir: «' + r + '» no es un nombre permitido o es demasiado profundo.');
          if (!a.op.p) {
            if (nodoEn(abs)) throw fallo('mkdir: no se puede crear «' + r + '»: El archivo ya existe');
            var l = padreDe(r);
            if (!l) throw fallo('mkdir: no se puede crear «' + r + '»: No existe la carpeta anterior. Con mkdir -p se crean todas.');
            return colocar('mkdir', l, crearDir());
          }
          var ruta = '';
          abs.split('/').filter(Boolean).forEach(function (seg) {
            ruta += '/' + seg;
            var n = nodoEn(ruta);
            if (n && n.tipo !== 'dir') throw fallo('mkdir: no se puede crear «' + r + '»: «' + seg + '» es un archivo');
            if (!n) colocar('mkdir', padreDe(ruta), crearDir());
          });
        });
        return '';
      },

      rmdir: function (args, entrada, pantalla, e) {
        var a = opciones('rmdir', args, '');
        pedir('rmdir', a.pos, 1, 'el nombre de la carpeta');
        porCada(a.pos, e, function (r) {
          var n = buscar(r);
          var l = padreDe(r);
          if (!n || !l) throw fallo('rmdir: «' + r + '»: No existe el archivo o el directorio');
          if (n.tipo !== 'dir') throw fallo('rmdir: «' + r + '»: No es un directorio');
          if (Object.keys(n.hijos).length) throw fallo('rmdir: «' + r + '»: La carpeta no está vacía');
          if (l.abs === st.cwd) throw fallo('rmdir: estás dentro de «' + r + '»: sal con cd antes de borrarla.');
          delete l.padre.hijos[l.nombre];
        });
        return '';
      },

      touch: function (args, entrada, pantalla, e) {
        var a = opciones('touch', args, '');
        pedir('touch', a.pos, 1, 'el nombre del archivo');
        porCada(a.pos, e, function (r) {
          if (nodoEn(normalizar(r))) { if (buscar(r)) return; throw fallo('touch: «' + r + '»: No es un directorio'); }
          var l = padreDe(r);
          if (!l || /\/$/.test(r)) throw fallo('touch: no se puede crear «' + r + '»: No existe la carpeta o el nombre no está permitido');
          colocar('touch', l, crearArchivo(''));
        });
        return '';
      },

      cp: function (args, entrada, pantalla, e) { return llevar('cp', args, e); },
      mv: function (args, entrada, pantalla, e) { return llevar('mv', args, e); },

      rm: function (args, entrada, pantalla, e) {
        var a = opciones('rm', args, 'rRfv');
        if (!a.op.f) pedir('rm', a.pos, 1, 'el nombre de lo que quieres borrar');
        porCada(a.pos, e, function (r) {
          var n = buscar(r);
          if (!n) { if (a.op.f && !nodoEn(normalizar(r))) return; throw fallo('rm: no se puede borrar «' + r + '»: No existe el archivo o el directorio'); }
          if (/(^|\/)\.\.?\/*$/.test(r)) throw fallo('rm: no se puede borrar «.» ni «..».');
          var l = padreDe(r);
          if (!l) throw fallo('rm: la carpeta raíz / está protegida.');
          if (n.tipo === 'dir' && !a.op.r && !a.op.R) throw fallo('rm: no se puede borrar «' + r + '»: Es un directorio (usa rm -r)');
          if (st.cwd === l.abs || st.cwd.indexOf(l.abs + '/') === 0) throw fallo('rm: estás dentro de «' + r + '»: sal con cd antes de borrarla.');
          if (!puede(l.padre, 2)) throw fallo('rm: no se puede borrar «' + r + '»: Permiso denegado');
          delete l.padre.hijos[l.nombre];
        });
        return '';
      },

      cat: function (args, entrada, pantalla, e) {
        var a = opciones('cat', args, 'n');
        var t = entradas('cat', a.pos, entrada, e).map(function (x) { return x.t; }).join('');
        return a.op.n ? deLineas(aLineas(t).map(function (l, i) { return String(i + 1).padStart(6) + '\t' + l; })) : t;
      },

      head: extremo('head'),
      tail: extremo('tail'),

      wc: function (args, entrada, pantalla, e) {
        var a = opciones('wc', args, 'lwcm');
        var claves = ['l', 'w', 'm', 'c'].filter(function (k) { return a.op[k]; });
        if (!claves.length) claves = ['l', 'w', 'c'];
        var filas = entradas('wc', a.pos, entrada, e).map(function (x) {
          return { n: x.n, l: x.t.split('\n').length - 1, w: (x.t.match(/\S+/g) || []).length, m: Array.from(x.t).length, c: bytes(x.t) };
        });
        if (a.pos.length > 1) filas.push(filas.reduce(function (t, f) { ['l', 'w', 'm', 'c'].forEach(function (k) { t[k] += f[k]; }); return t; }, { n: 'total', l: 0, w: 0, m: 0, c: 0 }));
        var ancho = claves.length === 1 && filas.length === 1 ? 0 : !a.pos.length || a.pos.some(function (f) { return (buscar(f) || {}).tipo === 'dir'; }) ? 7 : Math.max.apply(null, [0].concat(filas.map(function (f) { return String(Math.max(f.l, f.w, f.m, f.c)).length; })));
        return deLineas(filas.map(function (f) { return claves.map(function (k) { return String(f[k]).padStart(ancho); }).join(' ') + (f.n ? ' ' + f.n : ''); }));
      },

      grep: function (args, entrada, pantalla, e) {
        var a = opciones('grep', args, 'invcrRlwEFhHo', 'e');
        var patron = a.op.e !== undefined ? a.op.e : a.pos.shift();
        if (patron === undefined) throw fallo('grep: falta el texto que quieres buscar: grep TEXTO archivo.');
        var re = patronGrep(patron, a.op);
        var rec = a.op.r || a.op.R;
        var archivos = a.pos;
        if (rec) {
          archivos = [];
          (a.pos.length ? a.pos : ['.']).forEach(function (r) {
            var n = buscar(r);
            if (n && n.tipo === 'dir') recorrer(n, a.pos.length ? r.replace(/\/$/, '') : '', function (ruta, h) { if (h.tipo === 'file') archivos.push(ruta); });
            else archivos.push(r);
          });
        }
        var conNombre = a.op.H || (!a.op.h && (archivos.length > 1 || (rec && (a.pos.length !== 1 || (buscar(a.pos[0]) || {}).tipo === 'dir'))));
        var hubo = false;
        var out = (rec && !archivos.length ? [] : entradas('grep', archivos, entrada, e)).map(function (x) {
          var pre = conNombre && x.n ? x.n + ':' : '';
          var res = [];
          var cuantas = 0;
          // -o: solo el trozo que coincide, uno por línea (como grep -o). -c sigue contando líneas.
          var trozo = a.op.o && !a.op.v ? new RegExp(re.source, re.flags + 'g') : null;
          aLineas(x.t).forEach(function (l, i) {
            if (re.test(l) === !!a.op.v) return;
            cuantas++;
            var num = a.op.n ? (i + 1) + ':' : '';
            if (!trozo) { res.push(pre + num + l); return; }
            (l.match(trozo) || []).forEach(function (t) { if (t) res.push(pre + num + t); });
          });
          if (cuantas) hubo = true;
          if (a.op.l) return cuantas ? (x.n || '(entrada)') + '\n' : '';
          return a.op.c ? pre + cuantas + '\n' : deLineas(res);
        }).join('');
        if (!hubo) e.codigo = 1; // como grep: sin coincidencias no hay mensaje, pero tampoco éxito
        return out;
      },

      find: function (args, entrada, pantalla, e) {
        var rutas = [];
        while (args.length && args[0][0] !== '-') rutas.push(args.shift());
        var pruebas = [];
        for (var i = 0; i < args.length; i += 2) {
          var v = args[i + 1];
          if (['-name', '-iname', '-type', '-maxdepth'].indexOf(args[i]) < 0) throw fallo('find: «' + args[i] + '» no está en esta práctica. Usa -name, -iname, -type o -maxdepth.');
          if (v === undefined) throw fallo('find: falta un valor después de ' + args[i] + '.');
          if (args[i] === '-type' && v !== 'f' && v !== 'd') throw fallo('find: -type admite f (archivos) o d (carpetas).');
          if (args[i] === '-maxdepth' && !/^\d+$/.test(v)) throw fallo('find: -maxdepth necesita un número.');
          pruebas.push([args[i], args[i] === '-name' ? aRegex(v) : args[i] === '-iname' ? new RegExp(aRegex(v).source, 'iu') : v]);
        }
        var out = [];
        porCada(rutas.length ? rutas : ['.'], e, function (r) {
          var base = buscar(r);
          if (!base) throw fallo('find: «' + r + '»: No existe el archivo o el directorio');
          function mira(ruta, n, nivel) {
            var nombre = ruta === '/' ? '/' : ruta.replace(/\/+$/, '').split('/').pop();
            if (pruebas.every(function (p) { return p[0] === '-type' ? (p[1] === 'd') === (n.tipo === 'dir') : p[0] === '-maxdepth' ? nivel <= Number(p[1]) : p[1].test(nombre); })) out.push(ruta);
          }
          mira(r, base, 0);
          recorrer(base, r.replace(/\/$/, ''), mira, 1);
        });
        return deLineas(out);
      },

      sort: function (args, entrada, pantalla, e) {
        var a = opciones('sort', args, 'rnu');
        var l = [].concat.apply([], entradas('sort', a.pos, entrada, e).map(function (x) { return aLineas(x.t); }));
        l.sort(function (x, y) { return (a.op.n ? (parseFloat(x) || 0) - (parseFloat(y) || 0) : 0) || (x < y ? -1 : x > y ? 1 : 0); });
        if (a.op.u) l = l.filter(function (x, i) { return !i || x !== l[i - 1]; });
        return deLineas(a.op.r ? l.reverse() : l);
      },

      uniq: function (args, entrada, pantalla, e) {
        var a = opciones('uniq', args, 'c');
        var out = [];
        aLineas(entradas('uniq', a.pos.slice(0, 1), entrada, e).map(function (x) { return x.t; }).join('')).forEach(function (l) {
          if (out.length && out[out.length - 1][1] === l) out[out.length - 1][0]++; else out.push([1, l]);
        });
        return deLineas(out.map(function (x) { return a.op.c ? String(x[0]).padStart(7) + ' ' + x[1] : x[1]; }));
      },

      sed: sedCmd,
      crontab: crontabCmd,
      ssh: sshCmd,
      scp: scpCmd,
      'ssh-keygen': sshKeygenCmd,
      'ssh-copy-id': sshCopyIdCmd,
      apt: aptCmd,
      'apt-get': aptCmd,
      systemctl: systemctlCmd,
      journalctl: journalctlCmd,
      tree: treeCmd,
      tar: tarCmd,
      gzip: gzipCmd('gzip'),
      gunzip: gzipCmd('gunzip'),
      zcat: zcatCmd,
      awk: awkCmd,

      echo: function (args) {
        var sin = args[0] === '-n';
        return (sin ? args.slice(1) : args).join(' ') + (sin ? '' : '\n');
      },

      chmod: function (args, entrada, pantalla, e) {
        var rec = args[0] === '-R';
        if (rec) args.shift();
        pedir('chmod', args, 1, 'el permiso, por ejemplo 644 o +x');
        pedir('chmod', args, 2, 'el archivo después de «' + args[0] + '»');
        var modo = args.shift();
        if (!/^[0-7]{1,3}$/.test(modo) && !/^[ugoa]*[-+=][rwx]*(,[ugoa]*[-+=][rwx]*)*$/.test(modo)) throw fallo('chmod: «' + modo + '» no es un permiso válido. Usa números (644, 755) o letras (+x, u+w, go-r).');
        function cambia(n) {
          if (/^\d/.test(modo)) n.mode = modo.padStart(3, '0');
          else modo.split(',').forEach(function (parte) {
            var m = /^([ugoa]*)([-+=])([rwx]*)$/.exec(parte);
            var bits = (/r/.test(m[3]) ? 4 : 0) | (/w/.test(m[3]) ? 2 : 0) | (/x/.test(m[3]) ? 1 : 0);
            n.mode = n.mode.split('').map(function (d, i) {
              // Sin letra delante (+w), la máscara habitual (022) no da escritura a grupo ni a otros.
              var suyo = !m[1] || /a/.test(m[1]) || m[1].indexOf('ugo'[i]) >= 0;
              var b = !m[1] && i > 0 ? bits & 5 : bits;
              return !suyo ? d : m[2] === '+' ? d | b : m[2] === '-' ? d & ~b : b;
            }).join('');
          });
          if (rec && n.tipo === 'dir') Object.keys(n.hijos).forEach(function (k) { cambia(n.hijos[k]); });
        }
        porCada(args, e, function (r) {
          var n = buscar(r);
          if (!n) throw fallo('chmod: no se puede acceder a «' + r + '»: No existe el archivo o el directorio');
          cambia(n);
        });
        return '';
      },

      whoami: function (args) { sinArgs('whoami', args); return (st.root ? 'root' : 'alumno') + '\n'; },
      id: function (args) { sinArgs('id', args); return st.root ? 'uid=0(root) gid=0(root) groups=0(root)\n' : 'uid=1000(alumno) gid=1000(alumno) groups=1000(alumno),27(sudo)\n'; },
      hostname: function (args) { sinArgs('hostname', args); return st.hostname + '\n'; },
      env: function (args) { sinArgs('env', args); return deLineas(Object.keys(st.exportadas).sort().map(function (k) { return k + '=' + st.env[k]; })); },
      printenv: function (args) {
        if (!args.length) return COMANDOS.env([]);
        return deLineas(args.filter(function (k) { return st.exportadas[k]; }).map(function (k) { return st.env[k]; }));
      },

      'export': function (args) {
        if (!args.length) return COMANDOS.env([]);
        args.forEach(function (a) {
          var eq = a.indexOf('=');
          var k = eq < 0 ? a : a.slice(0, eq);
          if (BLOQUEADAS.has(k) || !/^[A-Za-z_]\w*$/.test(k)) throw fallo('export: «' + a + '» no es válido. Se escribe NOMBRE=valor, sin espacios alrededor del igual.');
          if (eq >= 0) st.env[k] = a.slice(eq + 1);
          if (st.env[k] !== undefined) st.exportadas[k] = true;
        });
        return '';
      },
      unset: function (args) { args.forEach(function (k) { delete st.env[k]; delete st.exportadas[k]; }); return ''; },

      ps: function (args) {
        var o = args.join('').replace(/-/g, '');
        if (o && !/^(aux|ax|au|a|x|u|e|ef|f)$/.test(o)) throw fallo('ps: esa opción no está en esta práctica. Usa ps o ps aux.');
        if (!/[axe]/.test(o)) return '    PID TTY          TIME CMD\n    410 pts/0    00:00:00 bash\n    498 pts/0    00:00:00 ps\n';
        return 'USER         PID %CPU %MEM COMMAND\n' + st.procesos.concat([
          { pid: 410, user: 'alumno', cpu: '0.0', mem: '0.1', cmd: '-bash' },
          { pid: 498, user: 'alumno', cpu: '0.0', mem: '0.0', cmd: 'ps ' + args.join(' ') }
        ]).map(function (p) { return p.user.padEnd(8) + ' ' + String(p.pid).padStart(7) + ' ' + p.cpu.padStart(4) + ' ' + p.mem.padStart(4) + ' ' + p.cmd + '\n'; }).join('');
      },

      df: function (args) {
        var a = opciones('df', args, 'hT');
        return a.op.h
          ? 'S.ficheros     Tamaño Usados  Disp Uso% Montado en\n/dev/sda1         40G   8.2G   30G  22% /\ntmpfs            2.0G   120M  1.9G   6% /tmp\n'
          : 'S.ficheros     bloques de 1K  Usados Disponibles Uso% Montado en\n/dev/sda1           41943040 8598323    31457280  22% /\ntmpfs                2097152  122880     1974272   6% /tmp\n';
      },

      du: function (args, entrada, pantalla, e) {
        var a = opciones('du', args, 'sha');
        function peso(n) { var k = pesoKB(n); return a.op.h ? (!k ? '0' : k < 10 ? k + '.0K' : k + 'K') : String(k); }
        return porCada(a.pos.length ? a.pos : ['.'], e, function (r) {
          var n = buscar(r);
          if (!n) throw fallo('du: no se puede acceder a «' + r + '»: No existe el archivo o el directorio');
          var l = [];
          (function baja(x, ruta, arriba) {
            if (x.tipo === 'dir') Object.keys(x.hijos).sort().forEach(function (k) { baja(x.hijos[k], ruta.replace(/\/$/, '') + '/' + k, false); });
            if (arriba || (!a.op.s && (x.tipo === 'dir' || a.op.a))) l.push(peso(x) + '\t' + ruta);
          })(n, r, true);
          return deLineas(l);
        }).join('');
      },

      ping: function (args) {
        var a = opciones('ping', args, '', 'ciW');
        pedir('ping', a.pos, 1, 'el equipo, por ejemplo localhost');
        var h = a.pos[0];
        if (['localhost', '127.0.0.1', st.hostname].indexOf(h) < 0) throw fallo('ping: ' + h + ': esta práctica no tiene salida a internet. Prueba con localhost.');
        var n = a.op.c === undefined ? 4 : Number(a.op.c);
        if (!(n >= 1 && n <= 20) || n % 1) throw fallo('ping: -c necesita un número de paquetes entre 1 y 20.');
        var l = ['PING ' + h + ' (127.0.0.1) 56(84) bytes of data.'];
        for (var i = 1; i <= n; i++) l.push('64 bytes from ' + h + ' (127.0.0.1): icmp_seq=' + i + ' ttl=64 time=0.0' + (3 + i % 3) + ' ms');
        if (a.op.c === undefined) l.push('^C (sin -c, ping no para solo: aquí se detiene tras 4 paquetes)');
        return deLineas(l.concat(['', '--- ' + h + ' ping statistics ---', n + ' packets transmitted, ' + n + ' received, 0% packet loss']));
      },

      curl: function (args) {
        var a = opciones('curl', args, 'siILfS', 'XHd');
        pedir('curl', a.pos, 1, 'la dirección');
        var m = /^(?:https?:\/\/)?([^\/:?#]+)(?::(\d+))?([^#]*)/.exec(a.pos[0]);
        if (!m) throw fallo('curl: «' + a.pos[0] + '» no es una dirección válida.');
        var puerto = m[2] || (/^https/.test(a.pos[0]) ? '443' : '80');
        var codigo = '200 OK';
        var cuerpo;
        if (m[1] === 'localhost' || m[1] === '127.0.0.1') {
          var escucha = st.puertos.some(function (p) { return /:(\d+)$/.exec(p.local)[1] === puerto; });
          if (puerto === '3000' && !escucha) throw fallo('curl: (7) No se pudo conectar con localhost en el puerto 3000: Conexión rehusada');
          if (puerto === '3000') {
            var salud = /^\/salud\/?(\?|$)/.test(m[3]);
            if (!salud) codigo = '404 Not Found';
            cuerpo = salud ? '{"ok":true,"servicio":"nexus-labs","estado":"activo"}' : '{"ok":false,"error":"no encontrado"}';
          } else if (puerto === '80') cuerpo = '<h1>Bienvenido a nginx</h1>';
          else throw fallo('curl: (7) No se pudo conectar con localhost en el puerto ' + puerto + ': Conexión rehusada');
        } else cuerpo = JSON.stringify({ ok: true, simulado: true, url: a.pos[0] });
        var cab = a.op.i || a.op.I ? 'HTTP/1.1 ' + codigo + '\nContent-Type: ' + (cuerpo[0] === '{' ? 'application/json' : 'text/html') + '\n\n' : '';
        return cab + (a.op.I ? '' : cuerpo + '\n');
      },

      ss: function (args) {
        var a = opciones('ss', args, 'tulnpa');
        var filas = a.op.u && !a.op.t ? [] : st.puertos;
        return deLineas(['Netid  State   Local Address:Port' + (a.op.p ? '   Process' : '')].concat(a.op.l || a.op.a ? filas.map(function (p) {
          return p.proto.padEnd(6) + ' ' + p.state.padEnd(7) + ' ' + (a.op.p ? p.local.padEnd(20) + ' ' + p.proc : p.local);
        }) : []));
      },

      date: function () { return 'lun 21 dic 2026 09:05:00 -05\n'; },
      uname: function (args) { return opciones('uname', args, 'asrn').op.a ? 'Linux nexus-srv 6.1.0 x86_64 GNU/Linux\n' : 'Linux\n'; },
      history: function () { return deLineas(st.comandos.map(function (c, i) { return String(i + 1).padStart(5) + '  ' + c; })); },
      'true': function () { return ''; },
      exit: function (args) {
        var n = args.length ? args[0] : String(st.codigo);
        if (!/^\d{1,3}$/.test(n)) throw fallo('exit: «' + n + '» no es un número. Usa exit 0 o exit 1.');
        if (!st.dentro && st.sesion) { var desde = st.sesion.host; salir(); return 'logout\nConnection to ' + desde + ' closed.\n'; }
        if (!st.dentro) throw fallo('exit: aquí cerraría la terminal. Úsalo dentro de un script para terminarlo.');
        throw { salir: true, codigo: Number(n) % 256 };
      },
      test: function (args, entrada, pantalla, e) { if (!probar('test', args)) e.codigo = 1; return ''; },
      '[': function (args, entrada, pantalla, e) {
        if (args[args.length - 1] !== ']') throw fallo('[: falta cerrar con ] (y deja un espacio antes).');
        if (!probar('[', args.slice(0, -1))) e.codigo = 1;
        return '';
      },
      'false': function (args, entrada, pantalla, e) { e.codigo = 1; return ''; },
      clear: function () { return ''; },
      sudo: sudoCmd,
      man: function (args) { throw fallo('man: el manual no está en esta práctica. Mira el ejemplo del reto' + (args[0] ? ' para «' + args[0] + '»' : '') + '.'); },
      bash: function (args, entrada, pantalla, e) { return correrGuion('bash', args, 4, e); },
      sh: function (args, entrada, pantalla, e) { return correrGuion('sh', args, 4, e); },

      // La aplicación del servidor: arranca solo si puede leer su configuración.
      'nexus-server': function (args) {
        if (args.length && !(args.length === 2 && args[0] === '--port' && args[1] === '3000')) throw fallo('nexus-server: aquí se arranca con nexus-server --port 3000.');
        if (st.puertos.some(function (p) { return /:3000$/.test(p.local); })) throw fallo('nexus-server: ya hay un servidor escuchando en el puerto 3000.');
        var conf = leerPara('nexus-server', '/home/alumno/config/app.conf');
        if (!/^PORT=3000$/m.test(conf)) throw fallo('nexus-server: config/app.conf no dice PORT=3000.');
        st.procesos.push({ pid: 733, user: 'alumno', cpu: '0.3', mem: '1.0', cmd: 'nexus-server --port 3000' });
        st.puertos.push({ proto: 'tcp', local: '127.0.0.1:3000', state: 'LISTEN', proc: 'nexus-server' });
        Object.assign(st.servicios.nexus, { activo: true, fallo: false, pid: 733 });
        return 'nexus-server: configuración leída de config/app.conf\nnexus-server: escuchando en 127.0.0.1:3000\n';
      }
    };

    function recorrer(n, ruta, accion, nivel) {
      if (n.tipo !== 'dir') return;
      Object.keys(n.hijos).sort().forEach(function (k) {
        var r = ruta ? ruta + '/' + k : ruta + k;
        accion(r, n.hijos[k], nivel);
        recorrer(n.hijos[k], r, accion, (nivel || 0) + 1);
      });
    }

    // Un script corre aparte: sus cd y sus variables no cambian tu terminal.
    // Lo que comprueban [ ... ] y test: archivos, textos vacíos y comparaciones.
    function probar(cmd, a) {
      if (a[0] === '!') return !probar(cmd, a.slice(1));
      if (a.length === 0) return false;
      if (a.length === 1) return a[0] !== '';
      if (a.length === 2) {
        var n = buscar(a[1]);
        switch (a[0]) {
          case '-e': return !!n;
          case '-f': return !!n && n.tipo === 'file';
          case '-d': return !!n && n.tipo === 'dir';
          case '-s': return !!n && n.tipo === 'file' && n.contenido.length > 0;
          case '-r': return !!n && puede(n, 4);
          case '-w': return !!n && puede(n, 2);
          case '-x': return !!n && puede(n, 1);
          case '-z': return a[1] === '';
          case '-n': return a[1] !== '';
        }
        throw fallo(cmd + ': «' + a[0] + '» no está en esta práctica. Usa -f, -d, -e, -z o -n.');
      }
      if (a.length === 3) {
        var x = a[0], o = a[1], y = a[2];
        if (o === '=' || o === '==') return x === y;
        if (o === '!=') return x !== y;
        var nums = { '-eq': 0, '-ne': 0, '-lt': 0, '-le': 0, '-gt': 0, '-ge': 0 };
        if (o in nums) {
          if (!/^-?\d+$/.test(x) || !/^-?\d+$/.test(y)) throw fallo(cmd + ': ' + o + ' compara números enteros.');
          var d = Number(x) - Number(y);
          return { '-eq': d === 0, '-ne': d !== 0, '-lt': d < 0, '-le': d <= 0, '-gt': d > 0, '-ge': d >= 0 }[o];
        }
        throw fallo(cmd + ': «' + o + '» no está en esta práctica. Usa =, != o -eq, -lt, -gt.');
      }
      throw fallo(cmd + ': demasiadas palabras. Si comparas un texto con espacios, ponlo entre comillas.');
    }

    // ---------- Scripts: if, for, $1 y exit (LIN-13) ----------
    // Un script se lee como una lista de órdenes separadas por saltos de línea o «;».
    // Las palabras if, then, else, fi, for, do y done arman bloques; lo demás se ejecuta como siempre.
    var MAX_PASOS = 400;
    var MAX_VUELTAS = 100;
    var RESERVADAS = /^(if|then|else|elif|fi|for|do|done|while|until|case|esac|function)$/;

    function partirSentencias(linea) {
      var r = [];
      var actual = '';
      var q = null;
      for (var i = 0; i < linea.length; i++) {
        var c = linea[i];
        if (q) { actual += c; if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < linea.length) actual += linea[++i]; continue; }
        if (c === "'" || c === '"') { q = c; actual += c; continue; }
        if (c === '\\' && i + 1 < linea.length) { actual += c + linea[++i]; continue; }
        if (c === '#' && !actual.trim() ) break;
        if (c === ';' && linea[i + 1] !== ';') { r.push(actual.trim()); actual = ''; continue; }
        actual += c;
      }
      r.push(actual.trim());
      return r.filter(Boolean);
    }

    function primera(s) { return (/^\S+/.exec(s) || [''])[0]; }

    function analizarGuion(sentencias) {
      var i = 0;
      function falta(que) { throw fallo('bash: error de sintaxis: falta «' + que + '». Revisa el ejemplo del reto.'); }
      // Consume la palabra clave; si trae una orden pegada («then echo hola»), la deja para leerla después.
      function quitar(kw) {
        var s = sentencias[i];
        if (s === undefined || primera(s) !== kw) falta(kw);
        var resto = s.slice(kw.length).trim();
        if (resto) sentencias[i] = resto; else i++;
      }
      function bloque(fines) {
        var nodos = [];
        while (i < sentencias.length) {
          var s = sentencias[i];
          var w = primera(s);
          if (fines.indexOf(w) >= 0) return nodos;
          if (w === 'if') {
            var cond = s.slice(2).trim();
            if (!cond) throw fallo('bash: después de if va lo que quieres comprobar, por ejemplo if [ -f archivo ]; then');
            i++;
            quitar('then');
            var si = bloque(['else', 'elif', 'fi']);
            var no = [];
            if (primera(sentencias[i] || '') === 'elif') throw fallo('bash: elif no está en esta práctica: usa else.');
            if (primera(sentencias[i] || '') === 'else') { quitar('else'); no = bloque(['fi']); }
            if (sentencias[i] !== 'fi') { if (primera(sentencias[i] || '') === 'fi') throw fallo('bash: en esta práctica no va nada después de fi.'); falta('fi'); }
            i++;
            nodos.push({ k: 'if', cond: cond, si: si, no: no });
          } else if (w === 'for') {
            var m = /^for\s+([A-Za-z_]\w*)\s+in(?:\s+(.*))?$/.exec(s);
            if (!m) throw fallo('bash: el for se escribe así: for archivo in *.log; do ... done');
            if (BLOQUEADAS.has(m[1])) throw fallo('bash: nombre de variable no permitido.');
            i++;
            quitar('do');
            var cuerpo = bloque(['done']);
            if (sentencias[i] !== 'done') { if (primera(sentencias[i] || '') === 'done') throw fallo('bash: en esta práctica no va nada después de done.'); falta('done'); }
            i++;
            nodos.push({ k: 'for', v: m[1], palabras: m[2] || '', cuerpo: cuerpo });
          } else if (RESERVADAS.test(w)) {
            if (/^(while|until|case|function)$/.test(w)) throw fallo('bash: ' + w + ' no está en esta práctica. Usa if o for.');
            throw fallo('bash: error de sintaxis cerca de «' + w + '».');
          } else {
            nodos.push({ k: 'cmd', t: s });
            i++;
          }
        }
        return nodos;
      }
      var nodos = bloque([]);
      if (i < sentencias.length) throw fallo('bash: error de sintaxis cerca de «' + primera(sentencias[i]) + '».');
      return nodos;
    }

    function correrNodos(nodos, ctx) {
      nodos.forEach(function (n) {
        if (++ctx.pasos > MAX_PASOS) throw fallo('bash: el script hizo demasiados pasos para esta práctica.');
        if (n.k === 'cmd') { ctx.out += ejecutarLinea(n.t).out; return; }
        if (n.k === 'if') {
          ctx.out += ejecutarLinea(n.cond).out;
          var rama = st.codigo === 0 ? n.si : n.no;
          st.codigo = 0; // como bash: un if sin rama que correr termina bien
          correrNodos(rama, ctx);
          return;
        }
        var palabras = [];
        leerLinea(n.palabras, entornoActual()).forEach(function (f) {
          if (f.op) throw fallo('bash: después de in van palabras o archivos, no «' + f.op + '».');
          palabras = palabras.concat(expandir(f));
        });
        if (palabras.length > MAX_VUELTAS) throw fallo('bash: el for tiene demasiadas vueltas para esta práctica.');
        st.codigo = 0;
        palabras.forEach(function (p) { st.env[n.v] = p; correrNodos(n.cuerpo, ctx); });
      });
    }

    // Variables que ve una línea: las del entorno, $? y, dentro de un script, $1…$9, $# y $@.
    function entornoActual() {
      var env = Object.assign(Object.create(null), st.env, { '?': String(st.codigo) });
      var a = st.posicionales || [];
      env['#'] = String(a.length);
      env['@'] = a.join(' ');
      for (var k = 1; k <= 9; k++) env[String(k)] = a[k - 1] || '';
      return env;
    }

    function correrGuion(cmd, args, bit, e) {
      if (!args.length) throw fallo(cmd + ': indica el script, por ejemplo ' + cmd + ' scripts/backup.sh.');
      var texto = leerPara(cmd, args[0]);
      if (!puede(buscar(args[0]), bit)) throw fallo('bash: ' + args[0] + ': Permiso denegado. Dale permiso con chmod +x ' + args[0] + '.');
      if (st.dentro >= 3) throw fallo('bash: demasiados scripts dentro de otros.');
      var lineas = texto.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l && l[0] !== '#'; });
      if (lineas.length > MAX_CMDS) throw fallo('bash: el script tiene demasiadas líneas para esta práctica.');
      var nodos = analizarGuion([].concat.apply([], lineas.map(partirSentencias)));
      var antes = { cwd: st.cwd, anterior: st.anterior, env: Object.assign(Object.create(null), st.env), exportadas: Object.assign(Object.create(null), st.exportadas), codigo: st.codigo, posicionales: st.posicionales };
      st.dentro = (st.dentro || 0) + 1;
      st.posicionales = args.slice(1, 10);
      var ctx = { pasos: 0, out: '' };
      var codigo;
      try {
        correrNodos(nodos, ctx);
        codigo = st.codigo;
      } catch (x) {
        if (!x || !x.salir) throw x;
        codigo = x.codigo;
      } finally {
        st.dentro--;
        Object.assign(st, antes);
      }
      e.codigo = codigo;
      return ctx.out;
    }

    // Una línea de la terminal que empieza con if o for: se lee como un script de una línea.
    function lineaCompuesta(linea) {
      var ctx = { pasos: 0, out: '' };
      correrNodos(analizarGuion(partirSentencias(linea)), ctx);
      if (!st.dentro) st.ordenes.push({ ok: !st.codigo, etapas: [[primera(linea)]], out: ctx.out });
      return { ok: !st.codigo, out: ctx.out };
    }

    // ---------- Línea → órdenes, tuberías y redirecciones ----------

    function ejecutarEtapa(fichas, entrada, pantalla) {
      var palabras = [];
      var salida = null;
      var errores = null;
      for (var i = 0; i < fichas.length; i++) {
        var f = fichas[i];
        if (f.op === '2>&1') { errores = 'salida'; continue; }
        if (f.op) {
          var d = fichas[++i];
          if (!d || d.op) throw fallo('bash: falta el nombre del archivo después de «' + f.op + '».');
          var rutas = expandir(d);
          if (rutas.length > 1) throw fallo('bash: ' + d.v + ': redirección ambigua: coincide con varios archivos.');
          var ruta = rutas[0];
          if (f.op === '<') entrada = leerPara('bash', ruta);
          else if (f.op[0] === '2') errores = { ruta: ruta, mas: f.op === '2>>' };
          else { if (salida) escribir(salida.ruta, '', salida.mas); salida = { ruta: ruta, mas: f.op === '>>' }; }
        } else palabras.push(f);
      }
      // La redirección se prepara antes de ejecutar: «cat a > a» vacía el archivo, como en bash.
      if (salida) escribir(salida.ruta, '', salida.mas);
      var argv = [].concat.apply([], palabras.map(function (f, k) {
        var asigna = k === 0 && /^[A-Za-z_]\w*=/.test(f.v);
        return asigna ? [f.v] : expandir(f);
      }));
      var e = [];
      var out = '';
      if (argv.length) {
        try {
          if (palabras.length === 1 && /^[A-Za-z_]\w*=/.test(argv[0])) {
            var eq = argv[0].indexOf('=');
            if (BLOQUEADAS.has(argv[0].slice(0, eq))) throw fallo('bash: nombre de variable no permitido.');
            st.env[argv[0].slice(0, eq)] = argv[0].slice(eq + 1);
          } else if (argv[0].indexOf('/') >= 0) {
            var n = buscar(argv[0]);
            if (!n) throw fallo('bash: ' + argv[0] + ': No existe el archivo o el directorio');
            if (n.tipo === 'dir') throw fallo('bash: ' + argv[0] + ': Es un directorio');
            out = correrGuion('bash', argv, 5, e);
          } else if (Object.prototype.hasOwnProperty.call(COMANDOS, argv[0])) {
            out = COMANDOS[argv[0]](argv.slice(1), entrada, pantalla && !salida, e);
          } else {
            throw fallo('bash: ' + argv[0] + ': orden no encontrada en esta práctica.' + (argv[0] !== argv[0].toLowerCase() && COMANDOS[argv[0].toLowerCase()] ? ' En Linux las mayúsculas importan: prueba ' + argv[0].toLowerCase() + '.' : ''));
          }
        } catch (x) {
          if (!x.shell) throw x;
          e.push(x.message);
        }
      }
      if (out.length > MAX_OUTPUT) { out = ''; e = ['bash: salida máxima excedida (64 KB).']; }
      var err = deLineas(e);
      if (errores === 'salida') { out = err + out; err = ''; }
      else if (errores) { escribir(errores.ruta, err, errores.mas); err = ''; }
      if (salida) { escribir(salida.ruta, out, true); out = ''; }
      return { argv: argv, out: out, err: err, codigo: e.length ? 1 : e.codigo || 0 };
    }

    function ejecutarLinea(linea) {
      var fichas;
      var res = { ok: true, out: '' };
      function leer(trozo) { return leerLinea(trozo, entornoActual()); }
      var w0 = primera(linea);
      if (RESERVADAS.test(w0)) {
        try {
          if (w0 !== 'if' && w0 !== 'for') analizarGuion([linea]);
          return lineaCompuesta(linea);
        } catch (x) {
          if (!x.shell) throw x;
          st.codigo = 2;
          return { ok: false, out: x.message + '\n' };
        }
      }
      try {
        fichas = leer(linea);
      } catch (x) {
        if (!x.shell) throw x;
        st.codigo = 2;
        return { ok: false, out: x.message + '\n' };
      }
      // Divide en órdenes unidas por ; && || y cada una en etapas unidas por |.
      var ordenes = [{ con: ';', ini: 0, etapas: [[]] }];
      for (var i = 0; i < fichas.length; i++) {
        var op = fichas[i].op;
        var o = ordenes[ordenes.length - 1];
        var etapa = o.etapas[o.etapas.length - 1];
        if (op === '|' || op === '&&' || op === '||' || op === ';') {
          if (!etapa.length) { st.codigo = 2; return { ok: false, out: 'bash: error de sintaxis cerca de «' + op + '»: falta un comando antes.\n' }; }
          if (op === '|') o.etapas.push([]); else { o.fin = fichas[i].fin - op.length; ordenes.push({ con: op, ini: fichas[i].fin, etapas: [[]] }); }
        } else etapa.push(fichas[i]);
      }
      var ult = ordenes[ordenes.length - 1];
      if (!ult.etapas[ult.etapas.length - 1].length) {
        if (ult.etapas.length > 1 || ult.con !== ';') { st.codigo = 2; return { ok: false, out: 'bash: falta un comando al final de la línea.\n' }; }
        ordenes.pop();
      }
      ordenes.forEach(function (o) {
        if ((o.con === '&&' && st.codigo) || (o.con === '||' && !st.codigo)) return;
        var paso = null;
        var argvs = [];
        // Se lee de nuevo justo antes de ejecutar: en «A=1; echo $A» la variable ya tiene su valor.
        var etapas = [[]];
        leer(linea.slice(o.ini, o.fin)).forEach(function (f) { if (f.op === '|') etapas.push([]); else etapas[etapas.length - 1].push(f); });
        etapas.forEach(function (etapa, k) {
          var r;
          try {
            r = ejecutarEtapa(etapa, paso, k === etapas.length - 1);
          } catch (x) {
            if (!x.shell) throw x;
            r = { argv: [], out: '', err: x.message + '\n', codigo: 1 };
          }
          argvs.push(r.argv);
          res.out += r.err;
          paso = r.out;
          st.codigo = r.codigo;
        });
        res.out += paso;
        if (!st.dentro) st.ordenes.push({ ok: !st.codigo, etapas: argvs, out: paso });
      });
      res.ok = !st.codigo;
      return res;
    }

    function ejecutar(texto) {
      var crudo = String(texto || '');
      if (crudo.length > MAX_INPUT) return { ok: false, salida: 'Entrada demasiado larga (máximo ' + MAX_INPUT + ' caracteres).', estado: snapshot() };
      var lineas = crudo.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l[0] !== '#'; });
      if (!lineas.length) return { ok: false, salida: 'Escribe al menos un comando Linux (por ejemplo: pwd).', estado: snapshot() };
      var salidas = [];
      var total = 0;
      var todoOk = true;
      var ultimoOk = true; // el estado de la terminal es el del último comando
      for (var i = 0; i < lineas.length; i++) {
        if (i >= MAX_CMDS) {
          salidas.push('Límite alcanzado: máximo ' + MAX_CMDS + ' comandos por ejecución.');
          todoOk = false;
          break;
        }
        st.comandos.push(lineas[i]);
        var r = ejecutarLinea(lineas[i]);
        var trozo = '$ ' + lineas[i] + (r.out ? '\n' + r.out.replace(/\n$/, '') : '');
        if (total + trozo.length > MAX_OUTPUT) {
          salidas.push('Salida truncada: límite máximo alcanzado (64 KB).');
          todoOk = false;
          break;
        }
        salidas.push(trozo);
        total += trozo.length + 1;
        if (!r.ok) todoOk = false;
        ultimoOk = r.ok;
      }
      return { ok: todoOk, ultimoOk: ultimoOk, salida: salidas.join('\n'), estado: snapshot() };
    }

    function snapshot() {
      var home = nodoEn('/home/alumno');
      return {
        cwd: st.cwd,
        env: Object.assign(Object.create(null), st.env),
        exportadas: Object.keys(st.exportadas),
        comandos: st.comandos.slice(),
        ordenes: st.ordenes.slice(),
        home: home && home.tipo === 'dir' ? Object.keys(home.hijos).sort().filter(function (n) { return n[0] !== '.'; }).map(function (n) {
          return { nombre: n, tipo: home.hijos[n].tipo, mode: home.hijos[n].mode };
        }) : [],
        hostname: st.hostname
      };
    }

    function aplicarEscenario() {
      st.maquinas = { respaldo: crearRespaldo() };
      if (!esc) return;
      if (typeof esc.crontab === 'string' && esc.crontab.length < 4096) st.crontab = esc.crontab;
      var archivos = esc.archivos && typeof esc.archivos === 'object' ? esc.archivos : {};
      Object.keys(archivos).slice(0, 40).forEach(function (rel) {
        var v = archivos[rel];
        var contenido = typeof v === 'string' ? v : v && typeof v.contenido === 'string' ? v.contenido : null;
        var modo = v && typeof v === 'object' && /^[0-7]{3}$/.test(v.modo || '') ? v.modo : '644';
        if (contenido === null || contenido.length > MAX_FILE_SIZE) return;
        var abs = normalizar('/home/alumno/' + rel);
        if (!abs || abs.indexOf('/home/alumno/') !== 0) return;
        var partes = abs.split('/').filter(Boolean);
        var n = st.raiz;
        for (var i = 0; i < partes.length - 1; i++) {
          if (!Object.prototype.hasOwnProperty.call(n.hijos, partes[i])) n.hijos[partes[i]] = crearDir('755');
          n = n.hijos[partes[i]];
          if (n.tipo !== 'dir') return;
        }
        n.hijos[partes[partes.length - 1]] = crearArchivo(contenido, modo);
      });
      (Array.isArray(esc.borrar) ? esc.borrar.slice(0, 20) : []).forEach(function (rel) {
        var abs = normalizar('/home/alumno/' + rel);
        var lugar = abs && abs.indexOf('/home/alumno/') === 0 ? padreDe(abs) : null;
        if (lugar) delete lugar.padre.hijos[lugar.nombre];
      });
      if (esc.servidorCaido) {
        st.procesos = st.procesos.filter(function (p) { return !/nexus-server/.test(p.cmd); });
        st.puertos = st.puertos.filter(function (p) { return !/:3000$/.test(p.local); });
        // El servicio quedó caído de madrugada, y el diario cuenta por qué.
        var conf = nodoEn('/home/alumno/config/app.conf');
        var motivo = conf && conf.tipo === 'file' && !puede(conf, 4) ? 'No se pudo leer config/app.conf: Permiso denegado' : 'el proceso terminó sin avisar';
        st.servicios.nexus.activo = false;
        st.servicios.nexus.fallo = true;
        st.diario.nexus.push('dic 22 03:12:07 nexus-srv nexus-server[320]: ERROR ' + motivo,
          'dic 22 03:12:10 nexus-srv systemd[1]: nexus.service: Failed with result \'exit-code\'.');
      }
      if (esc.nexusDeshabilitado) st.servicios.nexus.habilitado = false;
    }
    aplicarEscenario();

    return {
      ejecutar: ejecutar,
      reiniciar: function () { st = crearSemilla(); aplicarEscenario(); },
      estado: snapshot,
      leerArchivo: function (ruta) { var n = nodoEn(normalizar(ruta)); return n && n.tipo === 'file' ? { contenido: n.contenido, mode: n.mode } : null; },
      existe: function (ruta) { var n = nodoEn(normalizar(ruta)); return n ? n.tipo : null; },
      leerModo: function (ruta) { var n = nodoEn(normalizar(ruta)); return n ? n.mode : null; },
      escucha: function (puerto) { return st.puertos.some(function (p) { return p.local.slice(-(String(puerto).length + 1)) === ':' + puerto; }); },
      // Lo que guarda un paquete de tar (rutas) o un .gz (su texto), para los retos.
      paquete: function (ruta) { var n = nodoEn(normalizar(ruta)); return n && n.paquete ? (n.paquete.entradas ? n.paquete.entradas.map(function (x) { return x.ruta + (x.tipo === 'dir' ? '/' : ''); }) : n.paquete.gz) : null; },
      servicio: function (nombre) { var s = Object.prototype.hasOwnProperty.call(st.servicios, nombre) ? st.servicios[nombre] : null; return s ? { activo: s.activo, habilitado: s.habilitado, fallo: s.fallo, reinicios: s.reinicios, veces: s.veces } : null; },
      crontab: function () { return st.crontab; },
      // Un archivo del equipo respaldo (ruta dentro de su /home/alumno), para los retos.
      remoto: function (ruta) { var dentro = !!st.sesion; if (!dentro) entrar('respaldo'); try { var n = nodoEn(normalizar(ruta)); return n && n.tipo === 'file' ? n.contenido : n ? 'dir' : null; } finally { if (!dentro) salir(); } },
      instalado: function (p) { return !!st.paquetes[p]; },
      listar: function (ruta) { var n = nodoEn(normalizar(ruta)); return n && n.tipo === 'dir' ? Object.keys(n.hijos).sort() : null; }
    };
  }

  root.LinuxSim = { create: create, MAX_INPUT: MAX_INPUT };
})(typeof globalThis !== 'undefined' ? globalThis : window);
