(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var MAX_CMDS = 40;
  var MAX_DEPTH = 32;
  var MAX_NODES = 512;
  var MAX_FILE_SIZE = 65536;
  var MAX_OUTPUT = 65536;
  var BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype']);

  function crearDir(mode) {
    return { tipo: 'dir', mode: mode || '755', hijos: Object.create(null) };
  }

  function crearArchivo(contenido, mode) {
    return { tipo: 'file', mode: mode || '644', contenido: String(contenido || '') };
  }

  function modoATexto(tipo, mode) {
    var m = String(mode || (tipo === 'dir' ? '755' : '644'));
    if (m.length !== 3) m = tipo === 'dir' ? '755' : '644';
    var out = tipo === 'dir' ? 'd' : '-';
    for (var i = 0; i < 3; i++) {
      var d = parseInt(m.charAt(i), 10);
      if (isNaN(d)) d = 0;
      out += (d & 4) ? 'r' : '-';
      out += (d & 2) ? 'w' : '-';
      out += (d & 1) ? 'x' : '-';
    }
    return out;
  }

  function tieneSegmentoBloqueado(ruta) {
    var partes = String(ruta || '').split('/');
    for (var i = 0; i < partes.length; i++) {
      if (BLOQUEADAS.has(partes[i])) return true;
    }
    return false;
  }

  function dividirPartes(linea) {
    var tokens = [];
    var actual = '';
    var enComillas = null;
    var iniciado = false;
    for (var i = 0; i < linea.length; i++) {
      var ch = linea.charAt(i);
      if (enComillas) {
        if (ch === enComillas) {
          enComillas = null;
        } else if (ch === '\\' && enComillas === '"' && i + 1 < linea.length) {
          i++;
          actual += linea.charAt(i);
        } else {
          actual += ch;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        enComillas = ch;
        iniciado = true;
        continue;
      }
      if (ch === ' ' || ch === '\t') {
        if (iniciado || actual.length > 0) {
          tokens.push(actual);
          actual = '';
          iniciado = false;
        }
        continue;
      }
      if (ch === '|') {
        if (iniciado || actual.length > 0) {
          tokens.push(actual);
          actual = '';
          iniciado = false;
        }
        tokens.push('|');
        continue;
      }
      if (ch === '>') {
        if (iniciado || actual.length > 0) {
          tokens.push(actual);
          actual = '';
          iniciado = false;
        }
        if (linea.charAt(i + 1) === '>') {
          tokens.push('>>');
          i++;
        } else {
          tokens.push('>');
        }
        continue;
      }
      actual += ch;
      iniciado = true;
    }
    if (iniciado || actual.length > 0) tokens.push(actual);
    return tokens;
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
      env: env,
      procesos: procesos,
      puertos: puertos,
      hostname: 'nexus-srv',
      comandos: []
    };
  }

  function create() {
    var st = crearSemilla();

    function reiniciar() {
      st = crearSemilla();
    }

    function normalizar(ruta) {
      var r = String(ruta || '').trim();
      if (!r || r === '.') return st.cwd;
      if (r === '~') return st.env.HOME || '/home/alumno';
      if (r.indexOf('~/') === 0) r = (st.env.HOME || '/home/alumno') + r.slice(1);
      if (r.charAt(0) !== '/') r = st.cwd + '/' + r;
      var crudos = r.split('/');
      var limpios = [];
      for (var i = 0; i < crudos.length; i++) {
        var seg = crudos[i];
        if (!seg || seg === '.') continue;
        if (BLOQUEADAS.has(seg)) return null;
        if (seg === '..') {
          limpios.pop();
        } else {
          limpios.push(seg);
        }
        if (limpios.length > MAX_DEPTH) return null;
      }
      return '/' + limpios.join('/');
    }

    function resolverNodo(rutaAbs) {
      if (rutaAbs === null) return null;
      if (rutaAbs === '/') return st.raiz;
      var partes = rutaAbs.slice(1).split('/');
      if (partes.length > MAX_DEPTH) return null;
      var actual = st.raiz;
      for (var i = 0; i < partes.length; i++) {
        var seg = partes[i];
        if (!seg || BLOQUEADAS.has(seg) || !actual || actual.tipo !== 'dir') return null;
        if (!Object.prototype.hasOwnProperty.call(actual.hijos, seg)) return null;
        actual = actual.hijos[seg];
      }
      return actual;
    }

    function resolverPadre(rutaAbs) {
      if (!rutaAbs || rutaAbs === '/') return null;
      var idx = rutaAbs.lastIndexOf('/');
      var dirPath = idx === 0 ? '/' : rutaAbs.slice(0, idx);
      var nombre = rutaAbs.slice(idx + 1);
      if (!nombre || BLOQUEADAS.has(nombre)) return null;
      var padre = resolverNodo(dirPath);
      if (!padre || padre.tipo !== 'dir') return null;
      return { padre: padre, nombre: nombre, dirPath: dirPath };
    }

    function clonarNodo(nodo, prof) {
      if (prof > MAX_DEPTH) return null;
      if (nodo.tipo === 'file') return crearArchivo(nodo.contenido, nodo.mode);
      var copia = crearDir(nodo.mode);
      var claves = Object.keys(nodo.hijos);
      for (var i = 0; i < claves.length; i++) {
        var k = claves[i];
        if (BLOQUEADAS.has(k)) continue;
        var hijo = clonarNodo(nodo.hijos[k], prof + 1);
        if (hijo) copia.hijos[k] = hijo;
      }
      return copia;
    }

    function contarNodos(nodo, prof) {
      if (!nodo || prof > MAX_DEPTH) return 0;
      if (nodo.tipo === 'file') return 1;
      var total = 1;
      var claves = Object.keys(nodo.hijos);
      for (var i = 0; i < claves.length; i++) {
        if (BLOQUEADAS.has(claves[i])) continue;
        total += contarNodos(nodo.hijos[claves[i]], prof + 1);
        if (total > MAX_NODES) return total;
      }
      return total;
    }

    function tamanoNodo(nodo, prof) {
      if (!nodo || prof > MAX_DEPTH) return 0;
      if (nodo.tipo === 'file') return Math.max(4, Math.ceil(nodo.contenido.length / 256) * 4);
      var total = 4;
      var claves = Object.keys(nodo.hijos);
      for (var i = 0; i < claves.length; i++) {
        total += tamanoNodo(nodo.hijos[claves[i]], prof + 1);
      }
      return total;
    }

    function buscarRecursivo(nodo, prefijo, nombreBuscado, resultados, prof) {
      if (!nodo || nodo.tipo !== 'dir' || prof > MAX_DEPTH) return;
      var claves = Object.keys(nodo.hijos).sort();
      for (var i = 0; i < claves.length; i++) {
        var k = claves[i];
        if (BLOQUEADAS.has(k)) continue;
        var ruta = prefijo === '.' ? ('./' + k) : (prefijo + '/' + k);
        if (!nombreBuscado || k === nombreBuscado) {
          resultados.push(ruta);
        }
        var hijo = nodo.hijos[k];
        if (hijo.tipo === 'dir') {
          buscarRecursivo(hijo, ruta, nombreBuscado, resultados, prof + 1);
        }
      }
    }

    function ejecutarSimple(tokens, stdin) {
      var cmd = tokens[0];
      var args = tokens.slice(1);
      if (!cmd) return { ok: true, out: '' };

      if (cmd === 'pwd') {
        return { ok: true, out: st.cwd + '\n' };
      }

      if (cmd === 'ls') {
        var flagL = false;
        var flagA = false;
        var rutaArg = '.';
        for (var i = 0; i < args.length; i++) {
          if (args[i].charAt(0) === '-' && args[i].length > 1) {
            if (args[i].indexOf('l') !== -1) flagL = true;
            if (args[i].indexOf('a') !== -1) flagA = true;
          } else {
            rutaArg = args[i];
          }
        }
        var abs = normalizar(rutaArg);
        var nodo = resolverNodo(abs);
        if (!nodo) return { ok: false, out: 'ls: no se puede acceder a ' + rutaArg + ': No existe el archivo o el directorio\n' };
        if (nodo.tipo === 'file') {
          var nom = abs.slice(abs.lastIndexOf('/') + 1);
          return {
            ok: true,
            out: flagL ? (modoATexto('file', nodo.mode) + ' 1 alumno alumno ' + nodo.contenido.length + ' ' + nom + '\n') : (nom + '\n')
          };
        }
        var nombres = Object.keys(nodo.hijos).sort();
        if (!flagA) nombres = nombres.filter(function (n) { return n.charAt(0) !== '.'; });
        else nombres = ['.', '..'].concat(nombres);
        if (!flagL) {
          return { ok: true, out: nombres.join('  ') + (nombres.length ? '\n' : '') };
        }
        var lineas = ['total ' + (nombres.length * 4)];
        for (var j = 0; j < nombres.length; j++) {
          var nm = nombres[j];
          if (nm === '.' || nm === '..') {
            lineas.push('drwxr-xr-x 2 alumno alumno 4096 ' + nm);
            continue;
          }
          var h = nodo.hijos[nm];
          var peso = h.tipo === 'dir' ? 4096 : h.contenido.length;
          lineas.push(modoATexto(h.tipo, h.mode) + ' 1 alumno alumno ' + peso + ' ' + nm);
        }
        return { ok: true, out: lineas.join('\n') + '\n' };
      }

      if (cmd === 'cd') {
        var dest = args[0] || st.env.HOME || '/home/alumno';
        var destAbs = normalizar(dest);
        var destNodo = resolverNodo(destAbs);
        if (!destNodo || destNodo.tipo !== 'dir') {
          return { ok: false, out: 'cd: ' + dest + ': No existe el directorio\n' };
        }
        st.cwd = destAbs;
        return { ok: true, out: '' };
      }

      if (cmd === 'mkdir') {
        var crearPadres = false;
        var rutasMk = [];
        for (var im = 0; im < args.length; im++) {
          if (args[im] === '-p') crearPadres = true;
          else rutasMk.push(args[im]);
        }
        if (!rutasMk.length) return { ok: false, out: 'mkdir: falta un operando\n' };
        for (var rm = 0; rm < rutasMk.length; rm++) {
          var targetMk = normalizar(rutasMk[rm]);
          if (!targetMk || targetMk === '/') return { ok: false, out: 'mkdir: ruta inválida\n' };
          if (resolverNodo(targetMk)) return { ok: false, out: 'mkdir: no se puede crear ' + rutasMk[rm] + ': El archivo ya existe\n' };
          if (crearPadres) {
            var segs = targetMk.slice(1).split('/');
            var cur = st.raiz;
            for (var s = 0; s < segs.length; s++) {
              if (BLOQUEADAS.has(segs[s])) return { ok: false, out: 'mkdir: nombre bloqueado\n' };
              if (!Object.prototype.hasOwnProperty.call(cur.hijos, segs[s])) {
                if (contarNodos(st.raiz, 0) + 1 > MAX_NODES) {
                  return { ok: false, out: 'mkdir: límite máximo de nodos alcanzado (' + MAX_NODES + ').\n' };
                }
                cur.hijos[segs[s]] = crearDir('755');
              }
              cur = cur.hijos[segs[s]];
              if (cur.tipo !== 'dir') return { ok: false, out: 'mkdir: no es un directorio\n' };
            }
          } else {
            var pMk = resolverPadre(targetMk);
            if (!pMk) return { ok: false, out: 'mkdir: no se puede crear ' + rutasMk[rm] + ': No existe el directorio padre\n' };
            if (contarNodos(st.raiz, 0) + 1 > MAX_NODES) {
              return { ok: false, out: 'mkdir: límite máximo de nodos alcanzado (' + MAX_NODES + ').\n' };
            }
            pMk.padre.hijos[pMk.nombre] = crearDir('755');
          }
        }
        return { ok: true, out: '' };
      }

      if (cmd === 'touch') {
        if (!args.length) return { ok: false, out: 'touch: falta un operando de archivo\n' };
        for (var it = 0; it < args.length; it++) {
          var targetT = normalizar(args[it]);
          if (!targetT) return { ok: false, out: 'touch: ruta inválida\n' };
          if (resolverNodo(targetT)) continue;
          var pT = resolverPadre(targetT);
          if (!pT) return { ok: false, out: 'touch: no se puede crear ' + args[it] + '\n' };
          if (contarNodos(st.raiz, 0) + 1 > MAX_NODES) {
            return { ok: false, out: 'touch: límite máximo de nodos alcanzado (' + MAX_NODES + ').\n' };
          }
          pT.padre.hijos[pT.nombre] = crearArchivo('', '644');
        }
        return { ok: true, out: '' };
      }

      if (cmd === 'cp') {
        if (args.length < 2) return { ok: false, out: 'cp: faltan operandos origen y destino\n' };
        var srcCp = normalizar(args[0]);
        var dstCp = normalizar(args[1]);
        if (!srcCp || srcCp === '/') return { ok: false, out: 'cp: no se puede copiar la raíz /\n' };
        if (!dstCp) return { ok: false, out: 'cp: destino inválido ' + args[1] + '\n' };
        var nSrcCp = resolverNodo(srcCp);
        if (!nSrcCp) return { ok: false, out: 'cp: no existe ' + args[0] + '\n' };
        if (nSrcCp.tipo === 'dir' && (dstCp === srcCp || dstCp.indexOf(srcCp + '/') === 0)) {
          return { ok: false, out: 'cp: no se puede copiar un directorio dentro de sí mismo\n' };
        }
        var nodosTotal = contarNodos(st.raiz, 0);
        var nodosCopia = contarNodos(nSrcCp, 0);
        if (nodosTotal + nodosCopia > MAX_NODES) {
          return { ok: false, out: 'cp: límite máximo de nodos alcanzado (' + MAX_NODES + ').\n' };
        }
        var nDstCp = resolverNodo(dstCp);
        if (nDstCp && nDstCp.tipo === 'dir') {
          var nomBase = srcCp.slice(srcCp.lastIndexOf('/') + 1);
          if (!nomBase || BLOQUEADAS.has(nomBase)) return { ok: false, out: 'cp: nombre inválido\n' };
          nDstCp.hijos[nomBase] = clonarNodo(nSrcCp, 0);
          return { ok: true, out: '' };
        }
        var pDstCp = resolverPadre(dstCp);
        if (!pDstCp) return { ok: false, out: 'cp: destino inválido ' + args[1] + '\n' };
        pDstCp.padre.hijos[pDstCp.nombre] = clonarNodo(nSrcCp, 0);
        return { ok: true, out: '' };
      }

      if (cmd === 'mv') {
        if (args.length < 2) return { ok: false, out: 'mv: faltan operandos origen y destino\n' };
        var srcMv = normalizar(args[0]);
        var dstMv = normalizar(args[1]);
        if (!srcMv || srcMv === '/') return { ok: false, out: 'mv: no se puede mover la raíz /\n' };
        if (!dstMv) return { ok: false, out: 'mv: destino inválido ' + args[1] + '\n' };
        var pSrcMv = resolverPadre(srcMv);
        if (!pSrcMv || !Object.prototype.hasOwnProperty.call(pSrcMv.padre.hijos, pSrcMv.nombre)) {
          return { ok: false, out: 'mv: no existe ' + args[0] + '\n' };
        }
        var nodoMv = pSrcMv.padre.hijos[pSrcMv.nombre];
        if (nodoMv.tipo === 'dir' && (dstMv === srcMv || dstMv.indexOf(srcMv + '/') === 0)) {
          return { ok: false, out: 'mv: no se puede mover un directorio dentro de sí mismo\n' };
        }
        var nDstMv = resolverNodo(dstMv);
        if (nDstMv && nDstMv.tipo === 'dir') {
          if (nDstMv === pSrcMv.padre) return { ok: true, out: '' };
          nDstMv.hijos[pSrcMv.nombre] = nodoMv;
          delete pSrcMv.padre.hijos[pSrcMv.nombre];
          return { ok: true, out: '' };
        }
        var pDstMv = resolverPadre(dstMv);
        if (!pDstMv) return { ok: false, out: 'mv: destino inválido ' + args[1] + '\n' };
        if (pDstMv.padre === pSrcMv.padre && pDstMv.nombre === pSrcMv.nombre) return { ok: true, out: '' };
        pDstMv.padre.hijos[pDstMv.nombre] = nodoMv;
        delete pSrcMv.padre.hijos[pSrcMv.nombre];
        return { ok: true, out: '' };
      }

      if (cmd === 'rm') {
        var recursivo = false;
        var objetivos = [];
        for (var ir = 0; ir < args.length; ir++) {
          if (args[ir].charAt(0) === '-' && args[ir].length > 1) {
            if (args[ir].indexOf('r') !== -1 || args[ir].indexOf('R') !== -1) recursivo = true;
          } else {
            objetivos.push(args[ir]);
          }
        }
        if (!objetivos.length) return { ok: false, out: 'rm: falta un operando\n' };
        for (var ro = 0; ro < objetivos.length; ro++) {
          var tRm = normalizar(objetivos[ro]);
          if (!tRm || tRm === '/') return { ok: false, out: 'rm: ruta protegida o inválida\n' };
          var pRm = resolverPadre(tRm);
          if (!pRm || !Object.prototype.hasOwnProperty.call(pRm.padre.hijos, pRm.nombre)) {
            return { ok: false, out: 'rm: no se puede borrar ' + objetivos[ro] + ': No existe el archivo o el directorio\n' };
          }
          var obj = pRm.padre.hijos[pRm.nombre];
          if (obj.tipo === 'dir' && !recursivo) {
            return { ok: false, out: 'rm: no se puede borrar ' + objetivos[ro] + ': Es un directorio (usa -r)\n' };
          }
          delete pRm.padre.hijos[pRm.nombre];
        }
        return { ok: true, out: '' };
      }

      if (cmd === 'cat') {
        if (!args.length) {
          var sCat = String(stdin || '');
          if (sCat.length > MAX_OUTPUT) return { ok: false, out: 'cat: salida máxima excedida (64 KB).\n' };
          return { ok: true, out: sCat };
        }
        var catOut = '';
        for (var ic = 0; ic < args.length; ic++) {
          var nCat = resolverNodo(normalizar(args[ic]));
          if (!nCat) return { ok: false, out: 'cat: ' + args[ic] + ': No existe el archivo\n' };
          if (nCat.tipo === 'dir') return { ok: false, out: 'cat: ' + args[ic] + ': Es un directorio\n' };
          if (catOut.length + nCat.contenido.length > MAX_OUTPUT) {
            return { ok: false, out: 'cat: salida máxima excedida (64 KB).\n' };
          }
          catOut += nCat.contenido;
        }
        return { ok: true, out: catOut };
      }

      if (cmd === 'head' || cmd === 'tail') {
        var nLines = 10;
        var fArg = null;
        for (var ih = 0; ih < args.length; ih++) {
          if (args[ih] === '-n' && args[ih + 1] !== undefined) {
            var parsed = parseInt(args[ih + 1], 10);
            nLines = isNaN(parsed) ? 10 : Math.max(0, parsed);
            ih++;
          } else {
            fArg = args[ih];
          }
        }
        var contenidoHT = String(stdin || '');
        if (fArg) {
          var nHT = resolverNodo(normalizar(fArg));
          if (!nHT || nHT.tipo !== 'file') return { ok: false, out: cmd + ': ' + fArg + ': No existe el archivo\n' };
          contenidoHT = nHT.contenido;
        }
        var arrHT = contenidoHT.split('\n');
        if (arrHT.length && arrHT[arrHT.length - 1] === '') arrHT.pop();
        var sliceHT = nLines === 0 ? [] : (cmd === 'head' ? arrHT.slice(0, nLines) : arrHT.slice(Math.max(0, arrHT.length - nLines)));
        return { ok: true, out: sliceHT.join('\n') + (sliceHT.length ? '\n' : '') };
      }

      if (cmd === 'wc') {
        var fWc = null;
        for (var iw = 0; iw < args.length; iw++) {
          if (args[iw].charAt(0) !== '-') fWc = args[iw];
        }
        var txtWc = String(stdin || '');
        if (fWc) {
          var nWc = resolverNodo(normalizar(fWc));
          if (!nWc || nWc.tipo !== 'file') return { ok: false, out: 'wc: ' + fWc + ': No existe el archivo\n' };
          txtWc = nWc.contenido;
        }
        var partesWc = txtWc.split('\n');
        var totalLineas = txtWc.length === 0 ? 0 : (partesWc[partesWc.length - 1] === '' ? partesWc.length - 1 : partesWc.length);
        return { ok: true, out: fWc ? (totalLineas + ' ' + fWc + '\n') : (totalLineas + '\n') };
      }

      if (cmd === 'grep') {
        var ignoreCase = false;
        var showNum = false;
        var posArgs = [];
        for (var ig = 0; ig < args.length; ig++) {
          if (args[ig].charAt(0) === '-' && args[ig].length > 1) {
            if (args[ig].indexOf('i') !== -1) ignoreCase = true;
            if (args[ig].indexOf('n') !== -1) showNum = true;
          } else {
            posArgs.push(args[ig]);
          }
        }
        if (!posArgs.length) return { ok: false, out: 'grep: falta el patrón de búsqueda\n' };
        var patron = String(posArgs[0]);
        var patronCmp = ignoreCase ? patron.toLowerCase() : patron;
        var srcTxt = String(stdin || '');
        if (posArgs[1]) {
          var nG = resolverNodo(normalizar(posArgs[1]));
          if (!nG || nG.tipo !== 'file') return { ok: false, out: 'grep: ' + posArgs[1] + ': No existe el archivo\n' };
          srcTxt = nG.contenido;
        }
        var lsG = srcTxt.split('\n');
        if (lsG.length && lsG[lsG.length - 1] === '') lsG.pop();
        var resG = [];
        for (var lg = 0; lg < lsG.length; lg++) {
          var lineaCmp = ignoreCase ? lsG[lg].toLowerCase() : lsG[lg];
          if (lineaCmp.indexOf(patronCmp) !== -1) {
            resG.push(showNum ? ((lg + 1) + ':' + lsG[lg]) : lsG[lg]);
          }
        }
        return { ok: true, out: resG.join('\n') + (resG.length ? '\n' : '') };
      }

      if (cmd === 'find') {
        var inicio = args[0] && args[0].charAt(0) !== '-' ? args[0] : '.';
        var nombreBusq = null;
        for (var ifd = 0; ifd < args.length; ifd++) {
          if (args[ifd] === '-name' && args[ifd + 1]) {
            nombreBusq = args[ifd + 1];
            ifd++;
          }
        }
        var nBase = resolverNodo(normalizar(inicio));
        if (!nBase || nBase.tipo !== 'dir') return { ok: false, out: 'find: ' + inicio + ': No existe el directorio\n' };
        var hallados = [];
        buscarRecursivo(nBase, inicio === './' ? '.' : inicio.replace(/\/$/, ''), nombreBusq, hallados, 0);
        return { ok: true, out: hallados.join('\n') + (hallados.length ? '\n' : '') };
      }

      if (cmd === 'echo') {
        var outEcho = args.join(' ') + '\n';
        if (outEcho.length > MAX_OUTPUT) return { ok: false, out: 'echo: salida máxima excedida (64 KB).\n' };
        return { ok: true, out: outEcho };
      }

      if (cmd === 'chmod') {
        if (args.length < 2) return { ok: false, out: 'chmod: faltan operandos modo y archivo\n' };
        var modoArg = args[0];
        var tCh = normalizar(args[1]);
        var nCh = resolverNodo(tCh);
        if (!nCh) return { ok: false, out: 'chmod: no existe ' + args[1] + '\n' };
        if (/^[0-7]{3}$/.test(modoArg)) {
          nCh.mode = modoArg;
          return { ok: true, out: '' };
        }
        if (modoArg === '+x' || modoArg === 'u+x' || modoArg === 'a+x') {
          var dig = nCh.mode.split('').map(function (c) { return parseInt(c, 10) || 0; });
          dig[0] = dig[0] | 1;
          if (modoArg === '+x' || modoArg === 'a+x') {
            dig[1] = dig[1] | 1;
            dig[2] = dig[2] | 1;
          }
          nCh.mode = dig.join('');
          return { ok: true, out: '' };
        }
        return { ok: false, out: 'chmod: modo no soportado en el simulador: ' + modoArg + '\n' };
      }

      if (cmd === 'whoami') {
        return { ok: true, out: (st.env.USER || 'alumno') + '\n' };
      }

      if (cmd === 'id') {
        return { ok: true, out: 'uid=1000(alumno) gid=1000(alumno) groups=1000(alumno),27(sudo)\n' };
      }

      if (cmd === 'env') {
        var ks = Object.keys(st.env).sort();
        var envOut = ks.map(function (k) { return k + '=' + st.env[k]; }).join('\n');
        return { ok: true, out: envOut + '\n' };
      }

      if (cmd === 'export') {
        if (!args.length) return ejecutarSimple(['env'], '');
        for (var ie = 0; ie < args.length; ie++) {
          var par = args[ie];
          var eq = par.indexOf('=');
          if (eq <= 0) return { ok: false, out: 'export: formato inválido (usa CLAVE=valor)\n' };
          var k = par.slice(0, eq).trim();
          var v = par.slice(eq + 1);
          if (BLOQUEADAS.has(k) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) {
            return { ok: false, out: 'export: nombre de variable inválido\n' };
          }
          st.env[k] = v;
        }
        return { ok: true, out: '' };
      }

      if (cmd === 'ps') {
        var detallado = args.join('').indexOf('aux') !== -1 || args.indexOf('a') !== -1;
        if (!detallado) {
          var sPs = ['  PID TTY          TIME CMD'];
          st.procesos.forEach(function (p) {
            sPs.push('  ' + p.pid + ' pts/0    00:00:01 ' + p.cmd.split(' ')[0]);
          });
          return { ok: true, out: sPs.join('\n') + '\n' };
        }
        var dPs = ['USER       PID %CPU %MEM COMMAND'];
        st.procesos.forEach(function (p) {
          dPs.push(p.user + '  ' + p.pid + '  ' + p.cpu + '  ' + p.mem + ' ' + p.cmd);
        });
        return { ok: true, out: dPs.join('\n') + '\n' };
      }

      if (cmd === 'df') {
        return {
          ok: true,
          out: 'S.ficheros     Tamaño Usados  Disp Uso% Montado en\n/dev/sda1         40G   8.2G   30G  22% /\ntmpfs            2.0G   120M  1.9G   6% /tmp\n'
        };
      }

      if (cmd === 'du') {
        var objDu = args.filter(function (a) { return a.charAt(0) !== '-'; })[0] || '.';
        var nDu = resolverNodo(normalizar(objDu));
        if (!nDu) return { ok: false, out: 'du: no existe ' + objDu + '\n' };
        return { ok: true, out: tamanoNodo(nDu, 0) + 'K\t' + objDu + '\n' };
      }

      if (cmd === 'hostname') {
        return { ok: true, out: st.hostname + '\n' };
      }

      if (cmd === 'ping') {
        var host = args.filter(function (a) { return a.charAt(0) !== '-' && !/^\d+$/.test(a); })[0] || 'localhost';
        return {
          ok: true,
          out: 'PING ' + host + ' (127.0.0.1): 56 data bytes\n' +
               '64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.04 ms\n' +
               '64 bytes from 127.0.0.1: icmp_seq=2 ttl=64 time=0.03 ms\n' +
               '--- ' + host + ' ping statistics ---\n2 packets transmitted, 2 received, 0% packet loss\n'
        };
      }

      if (cmd === 'curl') {
        var url = args.filter(function (a) { return a.charAt(0) !== '-'; })[0] || '';
        if (!url) return { ok: false, out: 'curl: falta la URL\n' };
        if (url.indexOf('localhost:3000/salud') !== -1 || url.indexOf('127.0.0.1:3000/salud') !== -1) {
          return { ok: true, out: '{"ok":true,"servicio":"nexus-labs","estado":"activo"}\n' };
        }
        return { ok: true, out: JSON.stringify({ ok: true, simulado: true, url: url }) + '\n' };
      }

      if (cmd === 'ss') {
        var lSs = ['Netid State   Local Address:Port   Process'];
        st.puertos.forEach(function (pt) {
          lSs.push(pt.proto + '   ' + pt.state + '  ' + pt.local + '   ' + pt.proc);
        });
        return { ok: true, out: lSs.join('\n') + '\n' };
      }

      return { ok: false, out: 'bash: ' + cmd + ': orden no soportada en el simulador\n' };
    }

    function ejecutarLinea(linea) {
      var cruda = String(linea || '').trim();
      if (!cruda || cruda.charAt(0) === '#') return { ok: true, out: '' };
      if (tieneSegmentoBloqueado(cruda)) {
        return { ok: false, out: 'Error de seguridad: nombre de propiedad bloqueado.\n' };
      }
      var tokens = dividirPartes(cruda);
      if (!tokens.length) return { ok: true, out: '' };

      // Separar redirección final (> o >>)
      var redirTipo = null;
      var redirArchivo = null;
      if (tokens.length >= 2 && (tokens[tokens.length - 2] === '>' || tokens[tokens.length - 2] === '>>')) {
        redirTipo = tokens[tokens.length - 2];
        redirArchivo = tokens[tokens.length - 1];
        tokens = tokens.slice(0, tokens.length - 2);
      }

      // Separar tuberías (|)
      var etapas = [];
      var actual = [];
      for (var i = 0; i < tokens.length; i++) {
        if (tokens[i] === '|') {
          if (actual.length) etapas.push(actual);
          actual = [];
        } else {
          actual.push(tokens[i]);
        }
      }
      if (actual.length) etapas.push(actual);

      st.comandos.push(cruda);
      var pipeBuf = '';
      var ultimo = { ok: true, out: '' };
      for (var e = 0; e < etapas.length; e++) {
        ultimo = ejecutarSimple(etapas[e], pipeBuf);
        if (!ultimo.ok) return ultimo;
        pipeBuf = ultimo.out;
      }

      if (redirTipo && redirArchivo) {
        var absRedir = normalizar(redirArchivo);
        if (!absRedir || absRedir === '/') return { ok: false, out: 'bash: ruta de redirección inválida\n' };
        var existente = resolverNodo(absRedir);
        if (existente && existente.tipo === 'dir') {
          return { ok: false, out: 'bash: ' + redirArchivo + ': Es un directorio\n' };
        }
        var nuevoContenido = (existente && redirTipo === '>>') ? (existente.contenido + ultimo.out) : ultimo.out;
        if (nuevoContenido.length > MAX_FILE_SIZE) {
          return { ok: false, out: 'bash: límite de tamaño de archivo excedido (64 KB).\n' };
        }
        if (existente) {
          existente.contenido = nuevoContenido;
        } else {
          var pR = resolverPadre(absRedir);
          if (!pR) return { ok: false, out: 'bash: ' + redirArchivo + ': No existe el directorio padre\n' };
          if (contarNodos(st.raiz, 0) + 1 > MAX_NODES) {
            return { ok: false, out: 'bash: límite máximo de nodos alcanzado (' + MAX_NODES + ').\n' };
          }
          pR.padre.hijos[pR.nombre] = crearArchivo(nuevoContenido, '644');
        }
        return { ok: true, out: '' };
      }

      return ultimo;
    }

    function ejecutar(texto) {
      var crudo = String(texto || '');
      if (crudo.length > MAX_INPUT) {
        return { ok: false, salida: 'Entrada demasiado larga (máximo ' + MAX_INPUT + ' caracteres).', estado: snapshot() };
      }
      var lineas = crudo.replace(/\r\n/g, '\n').split('\n');
      var salidas = [];
      var salidaTotal = 0;
      var todoOk = true;
      var ultimoOk = true; // el estado de la terminal es el del último comando
      var ejecutadas = 0;
      for (var i = 0; i < lineas.length; i++) {
        var l = lineas[i].trim();
        if (!l || l.charAt(0) === '#') continue;
        ejecutadas++;
        if (ejecutadas > MAX_CMDS) {
          salidas.push('Límite alcanzado: máximo ' + MAX_CMDS + ' comandos por ejecución.');
          todoOk = false;
          break;
        }
        var r;
        try {
          r = ejecutarLinea(l);
        } catch (err) {
          r = { ok: false, out: 'Error interno al ejecutar el comando.\n' };
        }
        var trozo = '$ ' + l + (r.out ? ('\n' + r.out.replace(/\n$/, '')) : '');
        if (salidaTotal + trozo.length > MAX_OUTPUT) {
          salidas.push('Salida truncada: límite máximo alcanzado (64 KB).');
          todoOk = false;
          break;
        }
        salidas.push(trozo);
        salidaTotal += trozo.length + 1;
        if (!r.ok) todoOk = false;
        ultimoOk = r.ok;
      }
      if (!ejecutadas) {
        return { ok: false, salida: 'Escribe al menos un comando Linux (por ejemplo: pwd).', estado: snapshot() };
      }
      return { ok: todoOk, ultimoOk: ultimoOk, salida: salidas.join('\n'), estado: snapshot() };
    }

    function listarHome() {
      var home = resolverNodo('/home/alumno');
      if (!home || home.tipo !== 'dir') return [];
      var nombres = Object.keys(home.hijos).sort();
      return nombres.filter(function (n) { return n.charAt(0) !== '.'; }).map(function (n) {
        var h = home.hijos[n];
        return { nombre: n, tipo: h.tipo, mode: h.mode };
      });
    }

    function snapshot() {
      return {
        cwd: st.cwd,
        env: Object.assign(Object.create(null), st.env),
        comandos: st.comandos.slice(),
        home: listarHome(),
        hostname: st.hostname
      };
    }

    function leerArchivo(ruta) {
      var n = resolverNodo(normalizar(ruta));
      if (!n || n.tipo !== 'file') return null;
      return { contenido: n.contenido, mode: n.mode };
    }

    function existe(ruta) {
      var n = resolverNodo(normalizar(ruta));
      return n ? n.tipo : null;
    }

    function leerModo(ruta) {
      var n = resolverNodo(normalizar(ruta));
      return n ? n.mode : null;
    }

    return {
      ejecutar: ejecutar,
      reiniciar: reiniciar,
      estado: snapshot,
      leerArchivo: leerArchivo,
      existe: existe,
      leerModo: leerModo
    };
  }

  root.LinuxSim = { create: create, MAX_INPUT: MAX_INPUT };
})(typeof globalThis !== 'undefined' ? globalThis : window);
