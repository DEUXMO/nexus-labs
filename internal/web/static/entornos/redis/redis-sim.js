(function (root) {
  'use strict';

  // Redis de práctica: vive en memoria, sin red. El reloj solo avanza con «adelantar».
  var MAX_INPUT = 65536;
  var BASES = 16;

  var SEMILLA = [
    'SET sesion:ana "activa" EX 3600',
    'SET cache:ranking "ana,elena,carla" EX 60',
    'HSET alumno:101 nombre "Ana Ruiz" curso "Bases de datos" nivel 2',
    'LPUSH cola:tareas "calificar:101" "enviar:aviso" "respaldo:notas"',
    'ZADD ranking:notas 95 ana 82 bruno 88 carla 74 diego 91 elena'
  ].join('\n');

  // Cada orden: [mínimo de datos, máximo, cómo se escribe].
  var USO = {
    PING: [0, 1, 'PING'], ECHO: [1, 1, 'ECHO texto'],
    SET: [2, 6, 'SET clave valor'], GET: [1, 1, 'GET clave'], GETDEL: [1, 1, 'GETDEL clave'],
    SETNX: [2, 2, 'SETNX clave valor'], SETEX: [3, 3, 'SETEX clave segundos valor'],
    MSET: [2, 1000, 'MSET clave valor clave valor'], MGET: [1, 1000, 'MGET clave clave'],
    APPEND: [2, 2, 'APPEND clave texto'], STRLEN: [1, 1, 'STRLEN clave'],
    INCR: [1, 1, 'INCR clave'], DECR: [1, 1, 'DECR clave'], INCRBY: [2, 2, 'INCRBY clave cantidad'], DECRBY: [2, 2, 'DECRBY clave cantidad'],
    DEL: [1, 1000, 'DEL clave'], EXISTS: [1, 1000, 'EXISTS clave'], TYPE: [1, 1, 'TYPE clave'], RENAME: [2, 2, 'RENAME clave nueva'],
    KEYS: [1, 1, 'KEYS patrón'], DBSIZE: [0, 0, 'DBSIZE'], FLUSHDB: [0, 0, 'FLUSHDB'], SELECT: [1, 1, 'SELECT número'], MOVE: [2, 2, 'MOVE clave base'],
    EXPIRE: [2, 2, 'EXPIRE clave segundos'], TTL: [1, 1, 'TTL clave'], PERSIST: [1, 1, 'PERSIST clave'],
    HSET: [3, 1000, 'HSET clave campo valor'], HGET: [2, 2, 'HGET clave campo'], HMGET: [2, 1000, 'HMGET clave campo campo'], HGETALL: [1, 1, 'HGETALL clave'],
    HDEL: [2, 1000, 'HDEL clave campo'], HEXISTS: [2, 2, 'HEXISTS clave campo'], HKEYS: [1, 1, 'HKEYS clave'], HVALS: [1, 1, 'HVALS clave'], HLEN: [1, 1, 'HLEN clave'], HINCRBY: [3, 3, 'HINCRBY clave campo cantidad'],
    LPUSH: [2, 1000, 'LPUSH clave valor'], RPUSH: [2, 1000, 'RPUSH clave valor'], LPOP: [1, 2, 'LPOP clave'], RPOP: [1, 2, 'RPOP clave'],
    LRANGE: [3, 3, 'LRANGE clave desde hasta'], LLEN: [1, 1, 'LLEN clave'], LINDEX: [2, 2, 'LINDEX clave posición'], LTRIM: [3, 3, 'LTRIM clave desde hasta'],
    ZADD: [3, 1000, 'ZADD clave puntos miembro'], ZSCORE: [2, 2, 'ZSCORE clave miembro'], ZINCRBY: [3, 3, 'ZINCRBY clave puntos miembro'],
    ZRANGE: [3, 5, 'ZRANGE clave desde hasta'], ZREVRANGE: [3, 4, 'ZREVRANGE clave desde hasta'], ZRANK: [2, 2, 'ZRANK clave miembro'], ZREVRANK: [2, 2, 'ZREVRANK clave miembro'],
    ZREM: [2, 1000, 'ZREM clave miembro'], ZCARD: [1, 1, 'ZCARD clave']
  };

  function falla(codigo, texto) { throw new Error(codigo + ' ' + texto); }

  // Separa una línea en palabras; las comillas permiten espacios.
  function palabras(linea) {
    var out = [];
    var i = 0;
    while (i < linea.length) {
      if (/\s/.test(linea[i])) { i++; continue; }
      var palabra = '';
      var comilla = linea[i] === '"' || linea[i] === "'" ? linea[i] : '';
      if (!comilla) {
        while (i < linea.length && !/\s/.test(linea[i])) palabra += linea[i++];
        out.push(palabra);
        continue;
      }
      i++;
      while (i < linea.length && linea[i] !== comilla) {
        if (linea[i] === '\\' && i + 1 < linea.length) {
          i++;
          palabra += comilla === '"' && linea[i] === 'n' ? '\n' : linea[i];
        } else {
          palabra += linea[i];
        }
        i++;
      }
      if (i >= linea.length) falla('ERR', 'Falta cerrar las comillas.');
      i++;
      if (i < linea.length && !/\s/.test(linea[i])) falla('ERR', 'Deja un espacio después de cerrar las comillas.');
      out.push(palabra);
    }
    return out;
  }

  // Patrón de KEYS con * y ?, sin expresiones regulares: un patrón raro no puede congelar la página.
  function encaja(patron, texto) {
    var p = 0, t = 0, estrella = -1, marca = 0;
    while (t < texto.length) {
      if (patron[p] === '*') { estrella = p++; marca = t; }
      else if (p < patron.length && (patron[p] === '?' || patron[p] === texto[t])) { p++; t++; }
      else if (estrella >= 0) { p = estrella + 1; t = ++marca; }
      else return false;
    }
    while (patron[p] === '*') p++;
    return p === patron.length;
  }

  function entero(v, que) {
    if (!/^-?\d{1,15}$/.test(v)) falla('ERR', (que || 'El valor') + ' tiene que ser un número entero, y es «' + v + '».');
    return Number(v);
  }
  function decimal(v) {
    if (!/^[+-]?(\d{1,15})(\.\d{1,10})?$/.test(v)) falla('ERR', 'La puntuación tiene que ser un número, y es «' + v + '». Va antes del miembro: ZADD ranking 90 ana.');
    return Number(v);
  }
  function sumar(a, b) {
    var n = a + b;
    if (!Number.isSafeInteger(n)) falla('ERR', 'El resultado es demasiado grande.');
    return n;
  }
  function trozo(lista, desde, hasta) {
    var a = entero(desde, 'La posición');
    var b = entero(hasta, 'La posición');
    if (a < 0) a = Math.max(0, lista.length + a);
    if (b < 0) b = lista.length + b;
    return lista.slice(a, b + 1);
  }

  // Respuestas, escritas como las enseña redis-cli.
  function num(n) { return '(integer) ' + n; }
  function cita(v) { return v === null || v === undefined ? '(nil)' : JSON.stringify(v); }
  function lista(vs) { return vs.length ? vs.map(function (v, i) { return (i + 1) + ') ' + cita(v); }).join('\n') : '(empty array)'; }

  function crear() {
    var bases, activa, ahora;

    function vacio() {
      bases = [];
      for (var i = 0; i < BASES; i++) bases.push(new Map());
      activa = 0;
      ahora = 0;
    }

    function leer(clave, tipo) {
      var e = bases[activa].get(clave);
      if (e && tipo && e.tipo !== tipo) falla('WRONGTYPE', '«' + clave + '» guarda un ' + e.tipo + ', y esta orden trabaja con ' + tipo + '.');
      return e;
    }
    function abrir(clave, tipo, valor) {
      var e = leer(clave, tipo);
      if (!e) { e = { tipo: tipo, valor: valor, vence: null }; bases[activa].set(clave, e); }
      return e;
    }
    // Una lista, un hash o un ranking que se queda sin elementos desaparece.
    function limpiar(clave, tamano) { if (!tamano) bases[activa].delete(clave); }
    function poner(clave, valor, segundos) { bases[activa].set(clave, { tipo: 'STRING', valor: valor, vence: segundos ? ahora + segundos : null }); }
    function plazo(v) {
      var s = entero(v, 'El tiempo de vida');
      if (s <= 0) falla('ERR', 'El tiempo de vida tiene que ser mayor que 0 segundos.');
      return s;
    }
    function contar(clave, cuanto) {
      var e = leer(clave, 'STRING');
      var n = sumar(e ? entero(e.valor, '«' + clave + '»') : 0, cuanto);
      if (e) e.valor = String(n); else poner(clave, String(n));
      return num(n);
    }
    function ordenados(clave) {
      var e = leer(clave, 'ZSET');
      return e ? Array.from(e.valor).sort(function (a, b) { return a[1] - b[1] || (a[0] < b[0] ? -1 : 1); }) : [];
    }
    function rango(a, alReves, conPuntos) {
      var z = ordenados(a[0]);
      if (alReves) z.reverse();
      var out = [];
      trozo(z, a[1], a[2]).forEach(function (m) { out.push(m[0]); if (conPuntos) out.push(String(m[1])); });
      return lista(out);
    }
    function puesto(a, alReves) {
      var z = ordenados(a[0]);
      if (alReves) z.reverse();
      var i = z.findIndex(function (m) { return m[0] === a[1]; });
      return i < 0 ? '(nil)' : num(i);
    }
    function sacar(a, porLaDerecha) {
      var e = leer(a[0], 'LIST');
      var n = a.length > 1 ? entero(a[1], 'La cantidad') : 1;
      if (n < 0) falla('ERR', 'La cantidad no puede ser negativa.');
      if (!e) return '(nil)';
      var fuera = porLaDerecha ? e.valor.splice(Math.max(0, e.valor.length - n)).reverse() : e.valor.splice(0, n);
      limpiar(a[0], e.valor.length);
      return a.length > 1 ? lista(fuera) : cita(fuera[0]);
    }
    function meter(a, porLaDerecha) {
      var e = abrir(a[0], 'LIST', []);
      a.slice(1).forEach(function (v) { if (porLaDerecha) e.valor.push(v); else e.valor.unshift(v); });
      return num(e.valor.length);
    }
    function pares(a, desde, uso) {
      if ((a.length - desde) % 2) falla('ERR', 'Los datos van de dos en dos. Se escribe así: ' + uso);
      var out = [];
      for (var i = desde; i < a.length; i += 2) out.push([a[i], a[i + 1]]);
      return out;
    }

    var ORDENES = {
      PING: function (a) { return a.length ? cita(a[0]) : 'PONG'; },
      ECHO: function (a) { return cita(a[0]); },
      SET: function (a) {
        var segundos = 0, nx = false, xx = false, conserva = false;
        for (var i = 2; i < a.length; i++) {
          var o = a[i].toUpperCase();
          if (o === 'EX' && !segundos && !conserva) {
            if (i + 1 >= a.length) falla('ERR', 'Después de EX van los segundos: SET clave valor EX 60');
            segundos = plazo(a[++i]);
          } else if (o === 'NX' && !xx) nx = true;
          else if (o === 'XX' && !nx) xx = true;
          else if (o === 'KEEPTTL' && !segundos) conserva = true;
          else falla('ERR', 'No entiendo «' + a[i] + '». Si el valor lleva espacios, ponlo entre comillas. También puedes añadir EX segundos, NX, XX o KEEPTTL.');
        }
        var antes = leer(a[0]);
        if ((nx && antes) || (xx && !antes)) return '(nil)';
        poner(a[0], a[1], segundos);
        if (conserva && antes) leer(a[0]).vence = antes.vence;
        return 'OK';
      },
      GET: function (a) { var e = leer(a[0], 'STRING'); return cita(e && e.valor); },
      GETDEL: function (a) { var e = leer(a[0], 'STRING'); bases[activa].delete(a[0]); return cita(e && e.valor); },
      SETNX: function (a) { if (leer(a[0])) return num(0); poner(a[0], a[1]); return num(1); },
      SETEX: function (a) { poner(a[0], a[2], plazo(a[1])); return 'OK'; },
      MSET: function (a) { pares(a, 0, USO.MSET[2]).forEach(function (p) { poner(p[0], p[1]); }); return 'OK'; },
      MGET: function (a) { return lista(a.map(function (k) { var e = leer(k); return e && e.tipo === 'STRING' ? e.valor : null; })); },
      APPEND: function (a) { var e = abrir(a[0], 'STRING', ''); e.valor += a[1]; return ORDENES.STRLEN([a[0]]); },
      STRLEN: function (a) { var e = leer(a[0], 'STRING'); return num(e ? new TextEncoder().encode(e.valor).length : 0); },
      INCR: function (a) { return contar(a[0], 1); },
      DECR: function (a) { return contar(a[0], -1); },
      INCRBY: function (a) { return contar(a[0], entero(a[1], 'La cantidad')); },
      DECRBY: function (a) { return contar(a[0], -entero(a[1], 'La cantidad')); },
      DEL: function (a) { return num(a.filter(function (k) { return bases[activa].delete(k); }).length); },
      EXISTS: function (a) { return num(a.filter(function (k) { return bases[activa].has(k); }).length); },
      TYPE: function (a) { var e = leer(a[0]); return e ? e.tipo.toLowerCase() : 'none'; },
      RENAME: function (a) {
        var e = leer(a[0]);
        if (!e) falla('ERR', 'La clave «' + a[0] + '» no existe.');
        bases[activa].delete(a[0]);
        bases[activa].set(a[1], e);
        return 'OK';
      },
      KEYS: function (a) { if (a[0].indexOf('[') >= 0) falla('ERR', 'En este simulador los patrones usan * y ?, sin corchetes.'); return lista(Array.from(bases[activa].keys()).filter(function (k) { return encaja(a[0], k); })); },
      DBSIZE: function () { return num(bases[activa].size); },
      FLUSHDB: function () { bases[activa].clear(); return 'OK'; },
      SELECT: function (a) {
        var n = entero(a[0], 'La base');
        if (n < 0 || n >= BASES) falla('ERR', 'Las bases van de la 0 a la ' + (BASES - 1) + '.');
        activa = n;
        return 'OK';
      },
      MOVE: function (a) {
        var n = entero(a[1], 'La base');
        if (n < 0 || n >= BASES || n === activa) falla('ERR', 'Elige otra base, de la 0 a la ' + (BASES - 1) + '.');
        var e = leer(a[0]);
        if (!e || bases[n].has(a[0])) return num(0);
        bases[activa].delete(a[0]);
        bases[n].set(a[0], e);
        return num(1);
      },
      EXPIRE: function (a) {
        var s = entero(a[1], 'El tiempo de vida');
        var e = leer(a[0]);
        if (!e) return num(0);
        if (s <= 0) bases[activa].delete(a[0]); else e.vence = ahora + s;
        return num(1);
      },
      TTL: function (a) { var e = leer(a[0]); return num(!e ? -2 : e.vence === null ? -1 : e.vence - ahora); },
      PERSIST: function (a) { var e = leer(a[0]); if (!e || e.vence === null) return num(0); e.vence = null; return num(1); },
      HSET: function (a) {
        var ps = pares(a, 1, USO.HSET[2]);
        var e = abrir(a[0], 'HASH', new Map());
        var n = 0;
        ps.forEach(function (p) { if (!e.valor.has(p[0])) n++; e.valor.set(p[0], p[1]); });
        return num(n);
      },
      HGET: function (a) { var e = leer(a[0], 'HASH'); return cita(e && e.valor.get(a[1])); },
      HMGET: function (a) { var e = leer(a[0], 'HASH'); return lista(a.slice(1).map(function (c) { return e && e.valor.has(c) ? e.valor.get(c) : null; })); },
      HGETALL: function (a) { var e = leer(a[0], 'HASH'); return lista(e ? [].concat.apply([], Array.from(e.valor)) : []); },
      HDEL: function (a) {
        var e = leer(a[0], 'HASH');
        if (!e) return num(0);
        var n = a.slice(1).filter(function (c) { return e.valor.delete(c); }).length;
        limpiar(a[0], e.valor.size);
        return num(n);
      },
      HEXISTS: function (a) { var e = leer(a[0], 'HASH'); return num(e && e.valor.has(a[1]) ? 1 : 0); },
      HKEYS: function (a) { var e = leer(a[0], 'HASH'); return lista(e ? Array.from(e.valor.keys()) : []); },
      HVALS: function (a) { var e = leer(a[0], 'HASH'); return lista(e ? Array.from(e.valor.values()) : []); },
      HLEN: function (a) { var e = leer(a[0], 'HASH'); return num(e ? e.valor.size : 0); },
      HINCRBY: function (a) {
        var cuanto = entero(a[2], 'La cantidad');
        var e = leer(a[0], 'HASH');
        var n = sumar(e && e.valor.has(a[1]) ? entero(e.valor.get(a[1]), 'El campo «' + a[1] + '»') : 0, cuanto);
        abrir(a[0], 'HASH', new Map()).valor.set(a[1], String(n));
        return num(n);
      },
      LPUSH: function (a) { return meter(a, false); },
      RPUSH: function (a) { return meter(a, true); },
      LPOP: function (a) { return sacar(a, false); },
      RPOP: function (a) { return sacar(a, true); },
      LRANGE: function (a) { var e = leer(a[0], 'LIST'); return lista(trozo(e ? e.valor : [], a[1], a[2])); },
      LLEN: function (a) { var e = leer(a[0], 'LIST'); return num(e ? e.valor.length : 0); },
      LINDEX: function (a) { var e = leer(a[0], 'LIST'); var i = entero(a[1], 'La posición'); return cita(e && e.valor[i < 0 ? e.valor.length + i : i]); },
      LTRIM: function (a) {
        var e = leer(a[0], 'LIST');
        var queda = trozo(e ? e.valor : [], a[1], a[2]);
        if (e) { e.valor = queda; limpiar(a[0], queda.length); }
        return 'OK';
      },
      ZADD: function (a) {
        var ps = pares(a, 1, USO.ZADD[2]).map(function (p) { return [p[1], decimal(p[0])]; });
        var e = abrir(a[0], 'ZSET', new Map());
        var n = 0;
        ps.forEach(function (p) { if (!e.valor.has(p[0])) n++; e.valor.set(p[0], p[1]); });
        return num(n);
      },
      ZSCORE: function (a) { var e = leer(a[0], 'ZSET'); return e && e.valor.has(a[1]) ? cita(String(e.valor.get(a[1]))) : '(nil)'; },
      ZINCRBY: function (a) {
        var cuanto = decimal(a[1]);
        var e = abrir(a[0], 'ZSET', new Map());
        var n = Number(((e.valor.get(a[2]) || 0) + cuanto).toFixed(10));
        e.valor.set(a[2], n);
        return cita(String(n));
      },
      ZRANGE: function (a) {
        var reves = false, puntos = false;
        a.slice(3).forEach(function (o) {
          if (o.toUpperCase() === 'REV') reves = true;
          else if (o.toUpperCase() === 'WITHSCORES') puntos = true;
          else falla('ERR', 'Al final de ZRANGE puedes añadir REV o WITHSCORES, no «' + o + '».');
        });
        return rango(a, reves, puntos);
      },
      ZREVRANGE: function (a) {
        if (a[3] && a[3].toUpperCase() !== 'WITHSCORES') falla('ERR', 'Al final de ZREVRANGE solo puedes añadir WITHSCORES.');
        return rango(a, true, !!a[3]);
      },
      ZRANK: function (a) { return puesto(a, false); },
      ZREVRANK: function (a) { return puesto(a, true); },
      ZREM: function (a) {
        var e = leer(a[0], 'ZSET');
        if (!e) return num(0);
        var n = a.slice(1).filter(function (m) { return e.valor.delete(m); }).length;
        limpiar(a[0], e.valor.size);
        return num(n);
      },
      ZCARD: function (a) { var e = leer(a[0], 'ZSET'); return num(e ? e.valor.size : 0); }
    };

    function correr(linea) {
      var paso = { comando: linea, orden: '', datos: [], base: activa, ok: true, respuesta: '', tipo: '', ttl: null };
      try {
        var ps = palabras(linea);
        paso.orden = ps[0].toUpperCase();
        paso.datos = ps.slice(1);
        if (!Object.prototype.hasOwnProperty.call(ORDENES, paso.orden)) falla('ERR', 'No conozco la orden «' + ps[0] + '» en este simulador. Prueba con SET, GET, EXPIRE, HSET, LPUSH o ZADD.');
        var uso = USO[paso.orden];
        if (paso.datos.length < uso[0] || paso.datos.length > uso[1]) falla('ERR', (paso.datos.length < uso[0] ? 'Faltan' : 'Sobran') + ' datos en ' + paso.orden + '. Se escribe así: ' + uso[2]);
        paso.respuesta = ORDENES[paso.orden](paso.datos);
        var e = /^(PING|ECHO|KEYS|DBSIZE|FLUSHDB|SELECT)$/.test(paso.orden) ? null : bases[activa].get(paso.datos[0]);
        if (e) { paso.tipo = e.tipo; paso.ttl = e.vence === null ? null : e.vence - ahora; }
      } catch (err) {
        paso.ok = false;
        paso.respuesta = '(error) ' + err.message;
      }
      return paso;
    }

    // Como en redis-cli, una línea con error no detiene las siguientes.
    function ejecutar(texto) {
      var entrada = String(texto || '');
      if (entrada.length > MAX_INPUT) return { ok: false, error: 'El texto es demasiado largo (máximo 64 KB).', pasos: [] };
      var pasos = entrada.split('\n').map(function (l) { return l.trim(); })
        .filter(function (l) { return l && l[0] !== '#'; }).map(correr);
      if (!pasos.length) return { ok: false, error: 'Escribe un comando antes de ejecutar.', pasos: [] };
      var malo = pasos.filter(function (p) { return !p.ok; })[0];
      return { ok: !malo, error: malo ? malo.respuesta.replace(/^\(error\) (ERR )?/, '') : '', pasos: pasos };
    }

    function adelantar(segundos) {
      ahora += segundos;
      var idas = [];
      bases.forEach(function (b) {
        Array.from(b).forEach(function (par) {
          if (par[1].vence !== null && par[1].vence <= ahora) { b.delete(par[0]); idas.push(par[0]); }
        });
      });
      return idas;
    }

    // Copia de cada base: [{ clave, tipo, ttl, total, valor }]. Las 0 y 1 salen siempre.
    function estado() {
      return {
        activa: activa,
        bases: bases.map(function (b, n) {
          return {
            numero: n,
            claves: Array.from(b).map(function (par) {
              var e = par[1];
              var valor = e.valor instanceof Map ? Array.from(e.valor) : e.valor;
              return { clave: par[0], tipo: e.tipo, ttl: e.vence === null ? null : e.vence - ahora, total: e.tipo === 'STRING' ? 1 : valor.length, valor: Array.isArray(valor) ? valor.slice() : valor };
            })
          };
        })
      };
    }

    function reiniciar() { vacio(); ejecutar(SEMILLA); }
    reiniciar();
    return { ejecutar: ejecutar, adelantar: adelantar, estado: estado, reiniciar: reiniciar };
  }

  var api = { create: crear };
  root.RedisSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
