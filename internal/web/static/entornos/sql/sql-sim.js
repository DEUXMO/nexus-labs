(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var CLAVES_BLOQUEADAS = { '__proto__': true, 'constructor': true, 'prototype': true };

  function esClaveSegura(k) {
    return typeof k === 'string' && k.length > 0 && !CLAVES_BLOQUEADAS[k];
  }

  function clonar(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function crearObjVacio() {
    return Object.create(null);
  }

  function crearSemilla() {
    var tablas = crearObjVacio();

    tablas.alumnos = {
      columnas: ['id', 'nombre', 'correo', 'pais', 'edad', 'activo'],
      definiciones: { id: 'INT PRIMARY KEY', nombre: 'TEXT NOT NULL', correo: 'TEXT NOT NULL', pais: 'TEXT', edad: 'INT', activo: 'INT' },
      filas: [
        { id: 1, nombre: 'Ana', correo: 'ana@nexus.dev', pais: 'Colombia', edad: 24, activo: 1 },
        { id: 2, nombre: 'Bruno', correo: 'bruno@nexus.dev', pais: 'México', edad: 29, activo: 1 },
        { id: 3, nombre: 'Carla', correo: 'carla@nexus.dev', pais: 'Colombia', edad: 21, activo: 1 },
        { id: 4, nombre: 'Diego', correo: 'diego@nexus.dev', pais: 'España', edad: 26, activo: 0 },
        { id: 5, nombre: 'Elena', correo: 'elena@nexus.dev', pais: 'Argentina', edad: 23, activo: 1 },
        { id: 6, nombre: 'Felipe', correo: 'felipe@nexus.dev', pais: 'México', edad: 20, activo: 1 }
      ]
    };

    tablas.cursos = {
      columnas: ['id', 'titulo', 'categoria', 'precio', 'nivel'],
      definiciones: { id: 'INT PRIMARY KEY', titulo: 'TEXT NOT NULL', categoria: 'TEXT', precio: 'INT', nivel: 'TEXT' },
      filas: [
        { id: 1, titulo: 'Programación', categoria: 'base', precio: 0, nivel: 'inicial' },
        { id: 2, titulo: 'Web', categoria: 'desarrollo', precio: 45, nivel: 'base' },
        { id: 3, titulo: 'Bases de datos', categoria: 'datos', precio: 55, nivel: 'intermedio' },
        { id: 4, titulo: 'Docker', categoria: 'infra', precio: 60, nivel: 'intermedio' },
        { id: 5, titulo: 'Ciberseguridad', categoria: 'seguridad', precio: 80, nivel: 'avanzado' }
      ]
    };

    tablas.inscripciones = {
      columnas: ['id', 'alumno_id', 'curso_id', 'progreso'],
      definiciones: { id: 'INT PRIMARY KEY', alumno_id: 'INT', curso_id: 'INT', progreso: 'INT' },
      filas: [
        { id: 1, alumno_id: 1, curso_id: 1, progreso: 100 },
        { id: 2, alumno_id: 1, curso_id: 2, progreso: 60 },
        { id: 3, alumno_id: 2, curso_id: 1, progreso: 40 },
        { id: 4, alumno_id: 3, curso_id: 3, progreso: 80 },
        { id: 5, alumno_id: 4, curso_id: 2, progreso: 25 },
        { id: 6, alumno_id: 5, curso_id: 4, progreso: 90 }
      ]
    };

    tablas.productos = {
      columnas: ['id', 'nombre', 'categoria', 'precio', 'stock'],
      definiciones: { id: 'INT PRIMARY KEY', nombre: 'TEXT NOT NULL', categoria: 'TEXT', precio: 'INT', stock: 'INT' },
      filas: [
        { id: 1, nombre: 'Teclado', categoria: 'periferico', precio: 95, stock: 24 },
        { id: 2, nombre: 'Mouse', categoria: 'periferico', precio: 35, stock: 30 },
        { id: 3, nombre: 'Monitor', categoria: 'pantalla', precio: 280, stock: 8 },
        { id: 4, nombre: 'Audífonos', categoria: 'audio', precio: 70, stock: 15 },
        { id: 5, nombre: 'Webcam', categoria: 'video', precio: 110, stock: 12 }
      ]
    };

    tablas.pedidos = {
      columnas: ['id', 'cliente', 'total', 'estado', 'fecha'],
      definiciones: { id: 'INT PRIMARY KEY', cliente: 'TEXT NOT NULL', total: 'INT', estado: 'TEXT', fecha: 'TEXT' },
      filas: [
        { id: 1, cliente: 'Ana', total: 130, estado: 'pagado', fecha: '2026-12-01' },
        { id: 2, cliente: 'Bruno', total: 280, estado: 'pendiente', fecha: '2026-12-03' },
        { id: 3, cliente: 'Carla', total: 95, estado: 'pagado', fecha: '2026-12-04' },
        { id: 4, cliente: 'Diego', total: 180, estado: 'enviado', fecha: '2026-12-06' },
        { id: 5, cliente: 'Elena', total: 70, estado: 'pagado', fecha: '2026-12-09' }
      ]
    };

    return tablas;
  }

  function limpiarComentarios(sql) {
    var out = '';
    var enComilla = false;
    for (var i = 0; i < sql.length; i++) {
      var ch = sql[i];
      var sig = sql[i + 1];
      if (ch === "'" && sql[i - 1] !== '\\') {
        enComilla = !enComilla;
        out += ch;
      } else if (!enComilla && ch === '-' && sig === '-') {
        while (i < sql.length && sql[i] !== '\n') i++;
        out += '\n';
      } else {
        out += ch;
      }
    }
    return out;
  }

  function dividirSentencias(sql) {
    var limpio = limpiarComentarios(String(sql || ''));
    var partes = [];
    var actual = '';
    var enComilla = false;
    for (var i = 0; i < limpio.length; i++) {
      var ch = limpio[i];
      if (ch === "'" && limpio[i - 1] !== '\\') {
        enComilla = !enComilla;
        actual += ch;
      } else if (!enComilla && ch === ';') {
        if (actual.trim()) partes.push(actual.trim());
        actual = '';
      } else {
        actual += ch;
      }
    }
    if (actual.trim()) partes.push(actual.trim());
    return partes;
  }

  function dividirPorComas(texto) {
    var res = [];
    var actual = '';
    var nivel = 0;
    var enComilla = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (ch === "'" && texto[i - 1] !== '\\') {
        enComilla = !enComilla;
        actual += ch;
      } else if (!enComilla && ch === '(') {
        nivel++;
        actual += ch;
      } else if (!enComilla && ch === ')') {
        nivel--;
        actual += ch;
      } else if (!enComilla && nivel === 0 && ch === ',') {
        res.push(actual.trim());
        actual = '';
      } else {
        actual += ch;
      }
    }
    if (actual.trim()) res.push(actual.trim());
    return res;
  }

  function dividirLogico(expr, palabra) {
    var res = [];
    var actual = '';
    var enComilla = false;
    var nivel = 0;
    var upper = expr.toUpperCase();
    var target = palabra.toUpperCase();
    for (var i = 0; i < expr.length; i++) {
      var ch = expr[i];
      if (ch === "'" && expr[i - 1] !== '\\') {
        enComilla = !enComilla;
        actual += ch;
      } else if (!enComilla && ch === '(') {
        nivel++;
        actual += ch;
      } else if (!enComilla && ch === ')') {
        nivel--;
        actual += ch;
      } else if (!enComilla && nivel === 0 && upper.slice(i, i + target.length) === target) {
        var antes = i === 0 || /\s/.test(expr[i - 1]);
        var despues = i + target.length >= expr.length || /\s/.test(expr[i + target.length]);
        if (antes && despues) {
          res.push(actual.trim());
          actual = '';
          i += target.length - 1;
          continue;
        }
        actual += ch;
      } else {
        actual += ch;
      }
    }
    if (actual.trim()) res.push(actual.trim());
    return res;
  }

  function parsearValor(token) {
    var t = String(token || '').trim();
    if (/^NULL$/i.test(t)) return null;
    if (/^TRUE$/i.test(t)) return 1;
    if (/^FALSE$/i.test(t)) return 0;
    if (t.length >= 2 && t[0] === "'" && t[t.length - 1] === "'") {
      return t.slice(1, -1).replace(/''/g, "'");
    }
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    return t;
  }

  function leerCampo(fila, ref) {
    var clave = String(ref || '').trim();
    if (Object.prototype.hasOwnProperty.call(fila, clave)) return fila[clave];
    var lower = clave.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(fila, lower)) return fila[lower];
    var punto = lower.indexOf('.');
    if (punto >= 0) {
      var corta = lower.slice(punto + 1);
      if (Object.prototype.hasOwnProperty.call(fila, corta)) return fila[corta];
    }
    var keys = Object.keys(fila);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k.toLowerCase() === lower || k.toLowerCase().endsWith('.' + lower)) {
        return fila[k];
      }
    }
    return undefined;
  }

  function likeMatch(valor, patron) {
    var s = String(valor === null || valor === undefined ? '' : valor).toLowerCase();
    var p = String(patron || '').toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    return new RegExp('^' + p + '$').test(s);
  }

  function evaluarSimple(fila, cond) {
    var c = cond.trim();
    if (c[0] === '(' && c[c.length - 1] === ')') {
      return evaluarWhere(fila, c.slice(1, -1));
    }
    var mNull = c.match(/^([a-zA-Z0-9_.]+)\s+IS\s+(NOT\s+)?NULL$/i);
    if (mNull) {
      var valN = leerCampo(fila, mNull[1]);
      return mNull[2] ? (valN !== null && valN !== undefined) : (valN === null || valN === undefined);
    }
    var mIn = c.match(/^([a-zA-Z0-9_.]+)\s+IN\s*\(([\s\S]+)\)$/i);
    if (mIn) {
      var valIn = leerCampo(fila, mIn[1]);
      var lista = dividirPorComas(mIn[2]).map(parsearValor);
      return lista.indexOf(valIn) >= 0;
    }
    var mLike = c.match(/^([a-zA-Z0-9_.]+)\s+LIKE\s+'([^']*)'$/i);
    if (mLike) {
      return likeMatch(leerCampo(fila, mLike[1]), mLike[2]);
    }
    var mCmp = c.match(/^([a-zA-Z0-9_.()*\s]+?)\s*(!=|<>|>=|<=|=|>|<)\s*([\s\S]+)$/);
    if (!mCmp) return false;
    var izq = leerCampo(fila, mCmp[1]);
    var op = mCmp[2];
    var der = parsearValor(mCmp[3]);
    if (op === '=') return izq === der;
    if (op === '!=' || op === '<>') return izq !== der;
    if (op === '>') return izq > der;
    if (op === '>=') return izq >= der;
    if (op === '<') return izq < der;
    if (op === '<=') return izq <= der;
    return false;
  }

  function evaluarWhere(fila, expr) {
    if (!expr || !expr.trim()) return true;
    var oPartes = dividirLogico(expr, 'OR');
    for (var i = 0; i < oPartes.length; i++) {
      var yPartes = dividirLogico(oPartes[i], 'AND');
      var ok = true;
      for (var j = 0; j < yPartes.length; j++) {
        if (!evaluarSimple(fila, yPartes[j])) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
    return false;
  }

  function calcularAgregado(expr, filas) {
    var m = expr.trim().match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(\*|[a-zA-Z0-9_.]+)\s*\)$/i);
    if (!m) return { esAgregado: false, valor: null };
    var fn = m[1].toUpperCase();
    var arg = m[2];
    if (fn === 'COUNT') {
      if (arg === '*') return { esAgregado: true, valor: filas.length };
      var c = 0;
      for (var i = 0; i < filas.length; i++) {
        var v = leerCampo(filas[i], arg);
        if (v !== null && v !== undefined) c++;
      }
      return { esAgregado: true, valor: c };
    }
    var nums = [];
    for (var j = 0; j < filas.length; j++) {
      var nv = leerCampo(filas[j], arg);
      if (typeof nv === 'number' && Number.isFinite(nv)) nums.push(nv);
    }
    if (nums.length === 0) return { esAgregado: true, valor: 0 };
    if (fn === 'SUM') {
      var s = 0;
      for (var k = 0; k < nums.length; k++) s += nums[k];
      return { esAgregado: true, valor: s };
    }
    if (fn === 'AVG') {
      var sum = 0;
      for (var a = 0; a < nums.length; a++) sum += nums[a];
      return { esAgregado: true, valor: Math.round((sum / nums.length) * 100) / 100 };
    }
    if (fn === 'MIN') return { esAgregado: true, valor: Math.min.apply(null, nums) };
    return { esAgregado: true, valor: Math.max.apply(null, nums) };
  }

  function crearMotor() {
    var tablas = crearSemilla();
    var indices = [];
    var snapshot = null;
    var historial = [];

    function esquemaResumen() {
      var out = [];
      var nombres = Object.keys(tablas);
      for (var i = 0; i < nombres.length; i++) {
        var n = nombres[i];
        out.push({
          nombre: n,
          columnas: tablas[n].columnas.slice(),
          filas: tablas[n].filas.length
        });
      }
      return out;
    }

    function prefijarFila(fila, nombreTabla, alias) {
      var obj = crearObjVacio();
      var keys = Object.keys(fila);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (!esClaveSegura(k)) continue;
        obj[k] = fila[k];
        obj[nombreTabla + '.' + k] = fila[k];
        if (alias && alias !== nombreTabla) obj[alias + '.' + k] = fila[k];
      }
      return obj;
    }

    function ejecutarSelect(stmt) {
      var s = stmt.replace(/\s+/g, ' ').trim();
      var m = s.match(/^SELECT\s+(DISTINCT\s+)?([\s\S]+?)\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*))?([\s\S]*)$/i);
      if (!m) {
        return { ok: false, error: 'Revisa la sintaxis de tu SELECT. Ejemplo: SELECT * FROM alumnos;' };
      }
      var esDistinct = !!m[1];
      var listaColsRaw = m[2].trim();
      var tablaNombre = m[3].toLowerCase();
      var aliasIzq = m[4] && !/^(INNER|LEFT|WHERE|GROUP|HAVING|ORDER|LIMIT|OFFSET)$/i.test(m[4]) ? m[4].toLowerCase() : tablaNombre;
      var resto = (m[4] && aliasIzq === tablaNombre && /^(INNER|LEFT|WHERE|GROUP|HAVING|ORDER|LIMIT|OFFSET)$/i.test(m[4]) ? m[4] + ' ' : '') + (m[5] || '');
      resto = resto.trim();

      if (!Object.prototype.hasOwnProperty.call(tablas, tablaNombre)) {
        return { ok: false, error: 'La tabla «' + tablaNombre + '» no existe en esta base de datos.' };
      }

      var baseTabla = tablas[tablaNombre];
      var filasTrabajo = [];
      for (var i = 0; i < baseTabla.filas.length; i++) {
        filasTrabajo.push(prefijarFila(baseTabla.filas[i], tablaNombre, aliasIzq));
      }
      var columnasBase = baseTabla.columnas.slice();

      var mJoin = resto.match(/^(INNER|LEFT)\s+JOIN\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*))?\s+ON\s+([a-zA-Z0-9_.]+)\s*=\s*([a-zA-Z0-9_.]+)([\s\S]*)$/i);
      if (mJoin) {
        var tipoJoin = mJoin[1].toUpperCase();
        var tablaDerNombre = mJoin[2].toLowerCase();
        var aliasDer = mJoin[3] && !/^(WHERE|GROUP|HAVING|ORDER|LIMIT|OFFSET)$/i.test(mJoin[3]) ? mJoin[3].toLowerCase() : tablaDerNombre;
        var colOnA = mJoin[4];
        var colOnB = mJoin[5];
        resto = ((mJoin[3] && aliasDer === tablaDerNombre && /^(WHERE|GROUP|HAVING|ORDER|LIMIT|OFFSET)$/i.test(mJoin[3]) ? mJoin[3] + ' ' : '') + (mJoin[6] || '')).trim();
        if (!Object.prototype.hasOwnProperty.call(tablas, tablaDerNombre)) {
          return { ok: false, error: 'La tabla «' + tablaDerNombre + '» del JOIN no existe.' };
        }
        var tablaDer = tablas[tablaDerNombre];
        var unidas = [];
        for (var r1 = 0; r1 < filasTrabajo.length; r1++) {
          var emp = false;
          for (var r2 = 0; r2 < tablaDer.filas.length; r2++) {
            var derPref = prefijarFila(tablaDer.filas[r2], tablaDerNombre, aliasDer);
            var combined = Object.assign(crearObjVacio(), filasTrabajo[r1]);
            var dKeys = Object.keys(derPref);
            for (var dk = 0; dk < dKeys.length; dk++) {
              if (dKeys[dk].indexOf('.') >= 0 || !Object.prototype.hasOwnProperty.call(combined, dKeys[dk])) {
                combined[dKeys[dk]] = derPref[dKeys[dk]];
              }
            }
            var va = leerCampo(combined, colOnA);
            var vb = leerCampo(combined, colOnB);
            if (va !== undefined && va === vb) {
              unidas.push(combined);
              emp = true;
            }
          }
          if (!emp && tipoJoin === 'LEFT') {
            var vacia = Object.assign(crearObjVacio(), filasTrabajo[r1]);
            for (var dc = 0; dc < tablaDer.columnas.length; dc++) {
              var colD = tablaDer.columnas[dc];
              vacia[tablaDerNombre + '.' + colD] = null;
              vacia[aliasDer + '.' + colD] = null;
              if (!Object.prototype.hasOwnProperty.call(vacia, colD)) vacia[colD] = null;
            }
            unidas.push(vacia);
          }
        }
        filasTrabajo = unidas;
      }

      function extraerClausula(texto, regex) {
        var mt = texto.match(regex);
        return mt ? mt[1].trim() : null;
      }

      var whereExpr = extraerClausula(resto, /\bWHERE\s+([\s\S]+?)(?=\bGROUP\s+BY\b|\bHAVING\b|\bORDER\s+BY\b|\bLIMIT\b|\bOFFSET\b|$)/i);
      var groupExpr = extraerClausula(resto, /\bGROUP\s+BY\s+([\s\S]+?)(?=\bHAVING\b|\bORDER\s+BY\b|\bLIMIT\b|\bOFFSET\b|$)/i);
      var havingExpr = extraerClausula(resto, /\bHAVING\s+([\s\S]+?)(?=\bORDER\s+BY\b|\bLIMIT\b|\bOFFSET\b|$)/i);
      var orderExpr = extraerClausula(resto, /\bORDER\s+BY\s+([\s\S]+?)(?=\bLIMIT\b|\bOFFSET\b|$)/i);
      var limitExpr = extraerClausula(resto, /\bLIMIT\s+(\d+)/i);
      var offsetExpr = extraerClausula(resto, /\bOFFSET\s+(\d+)/i);

      if (whereExpr) {
        filasTrabajo = filasTrabajo.filter(function (f) { return evaluarWhere(f, whereExpr); });
      }

      var proyecciones = [];
      if (listaColsRaw === '*') {
        for (var ci = 0; ci < columnasBase.length; ci++) {
          proyecciones.push({ expr: columnasBase[ci], alias: columnasBase[ci] });
        }
      } else {
        var rawItems = dividirPorComas(listaColsRaw);
        for (var ri = 0; ri < rawItems.length; ri++) {
          var item = rawItems[ri];
          var mAs = item.match(/^([\s\S]+?)\s+AS\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
          if (mAs) {
            proyecciones.push({ expr: mAs[1].trim(), alias: mAs[2].trim() });
          } else {
            var nombreSimple = item.indexOf('.') >= 0 ? item.split('.').pop() : item;
            proyecciones.push({ expr: item.trim(), alias: nombreSimple.trim() });
          }
        }
      }

      var hayAgregados = proyecciones.some(function (p) { return /^(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(p.expr); });
      var filasRes = [];
      var columnasRes = proyecciones.map(function (p) { return p.alias; });

      if (groupExpr || hayAgregados) {
        var grupos = crearObjVacio();
        var ordenGrupos = [];
        if (groupExpr) {
          for (var gi = 0; gi < filasTrabajo.length; gi++) {
            var gKey = String(leerCampo(filasTrabajo[gi], groupExpr));
            if (!Object.prototype.hasOwnProperty.call(grupos, gKey)) {
              grupos[gKey] = [];
              ordenGrupos.push(gKey);
            }
            grupos[gKey].push(filasTrabajo[gi]);
          }
        } else {
          grupos['__todo__'] = filasTrabajo;
          ordenGrupos.push('__todo__');
        }

        for (var og = 0; og < ordenGrupos.length; og++) {
          var subset = grupos[ordenGrupos[og]];
          var filaAgg = crearObjVacio();
          if (havingExpr) {
            var mHav = havingExpr.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(\*|[a-zA-Z0-9_.]+)\s*\)\s*(!=|<>|>=|<=|=|>|<)\s*(-?\d+(?:\.\d+)?)$/i);
            if (mHav) {
              var hv = calcularAgregado(mHav[1] + '(' + mHav[2] + ')', subset).valor;
              var hop = mHav[3];
              var hnum = Number(mHav[4]);
              var pasa = (hop === '=' && hv === hnum) || ((hop === '!=' || hop === '<>') && hv !== hnum) ||
                (hop === '>' && hv > hnum) || (hop === '>=' && hv >= hnum) ||
                (hop === '<' && hv < hnum) || (hop === '<=' && hv <= hnum);
              if (!pasa) continue;
            }
          }
          for (var pi = 0; pi < proyecciones.length; pi++) {
            var pr = proyecciones[pi];
            var agg = calcularAgregado(pr.expr, subset);
            if (agg.esAgregado) {
              filaAgg[pr.alias] = agg.valor;
            } else {
              filaAgg[pr.alias] = subset.length > 0 ? leerCampo(subset[0], pr.expr) : null;
            }
          }
          filasRes.push(filaAgg);
        }
      } else {
        for (var fr = 0; fr < filasTrabajo.length; fr++) {
          var obj = crearObjVacio();
          for (var pj = 0; pj < proyecciones.length; pj++) {
            var val = leerCampo(filasTrabajo[fr], proyecciones[pj].expr);
            obj[proyecciones[pj].alias] = val === undefined ? null : val;
          }
          filasRes.push(obj);
        }
      }

      if (esDistinct) {
        var vistos = crearObjVacio();
        filasRes = filasRes.filter(function (f) {
          var firma = JSON.stringify(columnasRes.map(function (c) { return f[c]; }));
          if (vistos[firma]) return false;
          vistos[firma] = true;
          return true;
        });
      }

      if (orderExpr) {
        var mOrd = orderExpr.match(/^([a-zA-Z0-9_.]+)(?:\s+(ASC|DESC))?$/i);
        if (mOrd) {
          var colOrd = mOrd[1];
          var dir = (mOrd[2] || 'ASC').toUpperCase() === 'DESC' ? -1 : 1;
          filasRes.sort(function (a, b) {
            var va = leerCampo(a, colOrd);
            var vb = leerCampo(b, colOrd);
            if (va === vb) return 0;
            if (va === null || va === undefined) return 1;
            if (vb === null || vb === undefined) return -1;
            return va > vb ? dir : -dir;
          });
        }
      }

      if (offsetExpr) {
        filasRes = filasRes.slice(Number(offsetExpr));
      }
      if (limitExpr) {
        filasRes = filasRes.slice(0, Number(limitExpr));
      }

      var filasPlanas = filasRes.map(function (f) {
        var plain = {};
        for (var ck = 0; ck < columnasRes.length; ck++) {
          var cn = columnasRes[ck];
          if (esClaveSegura(cn)) plain[cn] = f[cn] === undefined ? null : f[cn];
        }
        return plain;
      });

      return {
        ok: true,
        tipo: 'select',
        columnas: columnasRes,
        filas: filasPlanas,
        afectadas: filasPlanas.length,
        mensaje: filasPlanas.length + (filasPlanas.length === 1 ? ' fila devuelta.' : ' filas devueltas.')
      };
    }

    function ejecutarUna(rawStmt) {
      var stmt = rawStmt.trim();
      var upper = stmt.toUpperCase();

      if (/^BEGIN(\s+TRANSACTION)?$/i.test(stmt)) {
        snapshot = clonar({ tablas: tablas, indices: indices });
        return { ok: true, tipo: 'tx', columnas: [], filas: [], afectadas: 0, mensaje: 'Transacción iniciada (BEGIN).' };
      }
      if (/^COMMIT$/i.test(stmt)) {
        snapshot = null;
        return { ok: true, tipo: 'tx', columnas: [], filas: [], afectadas: 0, mensaje: 'Cambios confirmados (COMMIT).' };
      }
      if (/^ROLLBACK$/i.test(stmt)) {
        if (snapshot) {
          tablas = snapshot.tablas;
          indices = snapshot.indices;
          snapshot = null;
          return { ok: true, tipo: 'tx', columnas: [], filas: [], afectadas: 0, mensaje: 'Transacción revertida (ROLLBACK). Los datos volvieron al estado anterior.' };
        }
        return { ok: true, tipo: 'tx', columnas: [], filas: [], afectadas: 0, mensaje: 'No había una transacción activa para revertir.' };
      }

      if (upper.indexOf('SELECT') === 0) {
        return ejecutarSelect(stmt);
      }

      var mIns = stmt.match(/^INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]+)\)\s*VALUES\s*\(([\s\S]+)\)$/i);
      if (mIns) {
        var tName = mIns[1].toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(tablas, tName)) {
          return { ok: false, error: 'La tabla «' + tName + '» no existe.' };
        }
        var cols = dividirPorComas(mIns[2]).map(function (c) { return c.trim().toLowerCase(); });
        var vals = dividirPorComas(mIns[3]).map(parsearValor);
        if (cols.length !== vals.length) {
          return { ok: false, error: 'La cantidad de columnas no coincide con la cantidad de valores.' };
        }
        var nueva = {};
        for (var i = 0; i < cols.length; i++) {
          if (esClaveSegura(cols[i])) nueva[cols[i]] = vals[i];
        }
        tablas[tName].filas.push(nueva);
        return { ok: true, tipo: 'insert', columnas: [], filas: [], afectadas: 1, mensaje: '1 fila insertada en «' + tName + '».' };
      }

      var mUpd = stmt.match(/^UPDATE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
      if (mUpd) {
        var uName = mUpd[1].toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(tablas, uName)) {
          return { ok: false, error: 'La tabla «' + uName + '» no existe.' };
        }
        var asigns = dividirPorComas(mUpd[2]);
        var uWhere = mUpd[3] || '';
        var uCount = 0;
        for (var ui = 0; ui < tablas[uName].filas.length; ui++) {
          var row = tablas[uName].filas[ui];
          if (evaluarWhere(row, uWhere)) {
            for (var ai = 0; ai < asigns.length; ai++) {
              var ma = asigns[ai].match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([\s\S]+)$/);
              if (ma && esClaveSegura(ma[1].toLowerCase())) {
                row[ma[1].toLowerCase()] = parsearValor(ma[2]);
              }
            }
            uCount++;
          }
        }
        return { ok: true, tipo: 'update', columnas: [], filas: [], afectadas: uCount, mensaje: uCount + (uCount === 1 ? ' fila actualizada' : ' filas actualizadas') + ' en «' + uName + '».' };
      }

      var mDel = stmt.match(/^DELETE\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+WHERE\s+([\s\S]+))?$/i);
      if (mDel) {
        var dName = mDel[1].toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(tablas, dName)) {
          return { ok: false, error: 'La tabla «' + dName + '» no existe.' };
        }
        var dWhere = mDel[2] || '';
        var antes = tablas[dName].filas.length;
        if (!dWhere.trim()) {
          tablas[dName].filas = [];
        } else {
          tablas[dName].filas = tablas[dName].filas.filter(function (f) { return !evaluarWhere(f, dWhere); });
        }
        var borradas = antes - tablas[dName].filas.length;
        return { ok: true, tipo: 'delete', columnas: [], filas: [], afectadas: borradas, mensaje: borradas + (borradas === 1 ? ' fila eliminada' : ' filas eliminadas') + ' de «' + dName + '».' };
      }

      var mCreate = stmt.match(/^CREATE\s+TABLE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]+)\)$/i);
      if (mCreate) {
        var cName = mCreate[1].toLowerCase();
        if (!esClaveSegura(cName)) return { ok: false, error: 'Nombre de tabla no permitido.' };
        var defs = dividirPorComas(mCreate[2]);
        var cCols = [];
        var cDefs = {};
        for (var di = 0; di < defs.length; di++) {
          var part = defs[di].trim().match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+([\s\S]+)$/);
          if (part && esClaveSegura(part[1].toLowerCase())) {
            cCols.push(part[1].toLowerCase());
            cDefs[part[1].toLowerCase()] = part[2].trim().toUpperCase();
          }
        }
        tablas[cName] = { columnas: cCols, definiciones: cDefs, filas: [] };
        return { ok: true, tipo: 'ddl', columnas: [], filas: [], afectadas: 0, mensaje: 'Tabla «' + cName + '» creada con ' + cCols.length + ' columnas.' };
      }

      var mAlt = stmt.match(/^ALTER\s+TABLE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+ADD\s+(?:COLUMN\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s+([a-zA-Z0-9_() ]+)$/i);
      if (mAlt) {
        var aName = mAlt[1].toLowerCase();
        var colNueva = mAlt[2].toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(tablas, aName)) {
          return { ok: false, error: 'La tabla «' + aName + '» no existe.' };
        }
        if (esClaveSegura(colNueva) && tablas[aName].columnas.indexOf(colNueva) < 0) {
          tablas[aName].columnas.push(colNueva);
          tablas[aName].definiciones[colNueva] = mAlt[3].trim().toUpperCase();
          for (var af = 0; af < tablas[aName].filas.length; af++) {
            tablas[aName].filas[af][colNueva] = null;
          }
        }
        return { ok: true, tipo: 'ddl', columnas: [], filas: [], afectadas: 0, mensaje: 'Columna «' + colNueva + '» agregada a «' + aName + '».' };
      }

      var mIdx = stmt.match(/^CREATE\s+INDEX\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+ON\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]+)\)$/i);
      if (mIdx) {
        var idxNombre = mIdx[1].toLowerCase();
        var idxTabla = mIdx[2].toLowerCase();
        var idxCols = dividirPorComas(mIdx[3]).map(function (c) { return c.trim().toLowerCase(); });
        if (!Object.prototype.hasOwnProperty.call(tablas, idxTabla)) {
          return { ok: false, error: 'La tabla «' + idxTabla + '» no existe.' };
        }
        indices.push({ nombre: idxNombre, tabla: idxTabla, columnas: idxCols });
        return { ok: true, tipo: 'ddl', columnas: [], filas: [], afectadas: 0, mensaje: 'Índice «' + idxNombre + '» creado sobre ' + idxTabla + ' (' + idxCols.join(', ') + ').' };
      }

      return { ok: false, error: 'Sentencia no reconocida. Prueba con SELECT, INSERT, UPDATE, DELETE, CREATE TABLE, ALTER TABLE, CREATE INDEX, BEGIN, COMMIT o ROLLBACK.' };
    }

    function ejecutar(sql) {
      var entrada = String(sql || '');
      if (entrada.length > MAX_INPUT) {
        return { ok: false, error: 'La consulta es demasiado larga (máximo 64 KB).', columnas: [], filas: [], tablas: esquemaResumen(), indices: indices.slice(), enTransaccion: !!snapshot };
      }
      var stmts = dividirSentencias(entrada);
      if (stmts.length === 0) {
        return { ok: false, error: 'Escribe una sentencia SQL antes de ejecutar.', columnas: [], filas: [], tablas: esquemaResumen(), indices: indices.slice(), enTransaccion: !!snapshot };
      }
      var ultimo = null;
      for (var i = 0; i < stmts.length; i++) {
        ultimo = ejecutarUna(stmts[i]);
        historial.push({ sql: stmts[i], ok: ultimo.ok });
        if (!ultimo.ok) break;
      }
      ultimo.tablas = esquemaResumen();
      ultimo.indices = indices.slice();
      ultimo.enTransaccion = !!snapshot;
      ultimo.historial = historial.slice();
      return ultimo;
    }

    function reiniciar() {
      tablas = crearSemilla();
      indices = [];
      snapshot = null;
      historial = [];
    }

    function estado() {
      return {
        tablas: clonar(tablas),
        esquema: esquemaResumen(),
        indices: indices.slice(),
        enTransaccion: !!snapshot,
        historial: historial.slice()
      };
    }

    return { ejecutar: ejecutar, reiniciar: reiniciar, estado: estado };
  }

  var api = { create: crearMotor };
  root.SqlSim = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
