(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var CLAVES_BLOQUEADAS = { '__proto__': true, 'constructor': true, 'prototype': true };

  function esClaveSegura(k) {
    return typeof k === 'string' && k.length > 0 && !CLAVES_BLOQUEADAS[k];
  }

  function sanitizar(val) {
    if (val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.map(sanitizar);
    var out = Object.create(null);
    var keys = Object.keys(val);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (esClaveSegura(k)) out[k] = sanitizar(val[k]);
    }
    return out;
  }

  function aPlano(val) {
    if (val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.map(aPlano);
    var out = {};
    var keys = Object.keys(val);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (esClaveSegura(k)) out[k] = aPlano(val[k]);
    }
    return out;
  }

  function clonar(v) {
    return sanitizar(JSON.parse(JSON.stringify(aPlano(v))));
  }

  // Parser seguro de literales tipo objeto/arreglo JS sin eval ni new Function.
  function parsearValorRelajado(texto) {
    var s = String(texto || '');
    var i = 0;
    function saltar() {
      while (i < s.length && /\s/.test(s[i])) i++;
    }
    function leerCadena(comilla) {
      i++; // saltar apertura
      var res = '';
      while (i < s.length && s[i] !== comilla) {
        if (s[i] === '\\' && i + 1 < s.length) {
          i++;
          var esc = s[i];
          if (esc === 'n') res += '\n';
          else if (esc === 't') res += '\t';
          else res += esc;
        } else {
          res += s[i];
        }
        i++;
      }
      if (s[i] !== comilla) throw new Error('Falta cerrar las comillas en el texto.');
      i++;
      return res;
    }
    function leerNumero() {
      var ini = i;
      if (s[i] === '-') i++;
      while (i < s.length && /\d/.test(s[i])) i++;
      if (s[i] === '.') {
        i++;
        while (i < s.length && /\d/.test(s[i])) i++;
      }
      var num = Number(s.slice(ini, i));
      if (!Number.isFinite(num)) throw new Error('Número inválido en la consulta.');
      return num;
    }
    function leerIdent() {
      var ini = i;
      while (i < s.length && /[a-zA-Z0-9_$]/.test(s[i])) i++;
      return s.slice(ini, i);
    }
    function leerValor() {
      saltar();
      if (i >= s.length) throw new Error('Argumento JSON incompleto.');
      var ch = s[i];
      if (ch === '{') {
        i++;
        var obj = Object.create(null);
        saltar();
        if (s[i] === '}') { i++; return obj; }
        while (i < s.length) {
          saltar();
          var key = (s[i] === '"' || s[i] === "'") ? leerCadena(s[i]) : leerIdent();
          if (!key) throw new Error('Se esperaba el nombre de un campo.');
          saltar();
          if (s[i] !== ':') throw new Error('Falta ":" después del campo «' + key + '».');
          i++;
          var v = leerValor();
          if (esClaveSegura(key)) obj[key] = v;
          saltar();
          if (s[i] === ',') { i++; continue; }
          if (s[i] === '}') { i++; return obj; }
          throw new Error('Se esperaba "," o "}" en el objeto.');
        }
        throw new Error('Falta cerrar una llave "}".');
      }
      if (ch === '[') {
        i++;
        var arr = [];
        saltar();
        if (s[i] === ']') { i++; return arr; }
        while (i < s.length) {
          arr.push(leerValor());
          saltar();
          if (s[i] === ',') { i++; continue; }
          if (s[i] === ']') { i++; return arr; }
          throw new Error('Se esperaba "," o "]" en la lista.');
        }
        throw new Error('Falta cerrar un corchete "]".');
      }
      if (ch === '"' || ch === "'") return leerCadena(ch);
      if (ch === '-' || /\d/.test(ch)) return leerNumero();
      var ident = leerIdent();
      if (ident === 'true') return true;
      if (ident === 'false') return false;
      if (ident === 'null') return null;
      throw new Error('Valor inesperado: «' + (ident || ch) + '».');
    }

    var args = [];
    saltar();
    if (!s.trim()) return args;
    while (i < s.length) {
      args.push(leerValor());
      saltar();
      if (s[i] === ',') { i++; continue; }
      if (i >= s.length) break;
      throw new Error('Carácter inesperado cerca de «' + s.slice(i, i + 12) + '».');
    }
    return args;
  }

  function crearSemilla() {
    var col = Object.create(null);
    col.usuarios = [
      sanitizar({ _id: 1, nombre: 'Ana', pais: 'Colombia', edad: 24, rol: 'admin', activo: true, tags: ['js', 'sql'] }),
      sanitizar({ _id: 2, nombre: 'Bruno', pais: 'México', edad: 29, rol: 'alumno', activo: true, tags: ['docker'] }),
      sanitizar({ _id: 3, nombre: 'Carla', pais: 'Colombia', edad: 21, rol: 'alumno', activo: true, tags: ['python'] }),
      sanitizar({ _id: 4, nombre: 'Diego', pais: 'España', edad: 26, rol: 'alumno', activo: false, tags: ['web'] }),
      sanitizar({ _id: 5, nombre: 'Elena', pais: 'Argentina', edad: 23, rol: 'alumno', activo: true, tags: ['datos'] })
    ];
    col.productos = [
      sanitizar({ _id: 1, nombre: 'Teclado', categoria: 'periferico', precio: 95, stock: 24, tags: ['mecanico', 'usb'] }),
      sanitizar({ _id: 2, nombre: 'Mouse', categoria: 'periferico', precio: 35, stock: 30, tags: ['ergonomico'] }),
      sanitizar({ _id: 3, nombre: 'Monitor', categoria: 'pantalla', precio: 280, stock: 8, tags: ['4k'] }),
      sanitizar({ _id: 4, nombre: 'Audífonos', categoria: 'audio', precio: 70, stock: 15, tags: ['bluetooth'] }),
      sanitizar({ _id: 5, nombre: 'Webcam', categoria: 'video', precio: 110, stock: 12, tags: ['hd'] })
    ];
    col.pedidos = [
      sanitizar({ _id: 1, cliente: 'Ana', categoria: 'periferico', total: 130, estado: 'pagado', items: [{ nombre: 'Teclado', qty: 1 }] }),
      sanitizar({ _id: 2, cliente: 'Bruno', categoria: 'pantalla', total: 280, estado: 'pendiente', items: [{ nombre: 'Monitor', qty: 1 }] }),
      sanitizar({ _id: 3, cliente: 'Carla', categoria: 'periferico', total: 95, estado: 'pagado', items: [{ nombre: 'Teclado', qty: 1 }] }),
      sanitizar({ _id: 4, cliente: 'Diego', categoria: 'video', total: 180, estado: 'enviado', items: [{ nombre: 'Webcam', qty: 1 }] }),
      sanitizar({ _id: 5, cliente: 'Elena', categoria: 'audio', total: 70, estado: 'pagado', items: [{ nombre: 'Audífonos', qty: 1 }] })
    ];
    col.sesiones = [
      sanitizar({ _id: 1, usuario: 'ana', dispositivo: 'escritorio', activa: true, ttlSegundos: 3600 }),
      sanitizar({ _id: 2, usuario: 'bruno', dispositivo: 'movil', activa: true, ttlSegundos: 1800 }),
      sanitizar({ _id: 3, usuario: 'carla', dispositivo: 'tablet', activa: false, ttlSegundos: 0 }),
      sanitizar({ _id: 4, usuario: 'diego', dispositivo: 'movil', activa: false, ttlSegundos: 0 })
    ];
    return col;
  }

  function coincide(doc, filtro) {
    if (!filtro || typeof filtro !== 'object') return true;
    var keys = Object.keys(filtro);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!esClaveSegura(k)) continue;
      var esperado = filtro[k];
      if (k === '$or' && Array.isArray(esperado)) {
        var alguno = false;
        for (var oi = 0; oi < esperado.length; oi++) {
          if (coincide(doc, esperado[oi])) { alguno = true; break; }
        }
        if (!alguno) return false;
        continue;
      }
      if (k === '$and' && Array.isArray(esperado)) {
        for (var ai = 0; ai < esperado.length; ai++) {
          if (!coincide(doc, esperado[ai])) return false;
        }
        continue;
      }
      var actual = doc[k];
      if (esperado && typeof esperado === 'object' && !Array.isArray(esperado)) {
        var ops = Object.keys(esperado);
        for (var j = 0; j < ops.length; j++) {
          var op = ops[j];
          var valOp = esperado[op];
          if (op === '$gt' && !(actual > valOp)) return false;
          if (op === '$gte' && !(actual >= valOp)) return false;
          if (op === '$lt' && !(actual < valOp)) return false;
          if (op === '$lte' && !(actual <= valOp)) return false;
          if (op === '$ne' && actual === valOp) return false;
          if (op === '$in' && (!Array.isArray(valOp) || valOp.indexOf(actual) < 0)) return false;
        }
      } else if (Array.isArray(actual)) {
        if (actual.indexOf(esperado) < 0 && JSON.stringify(actual) !== JSON.stringify(esperado)) return false;
      } else if (actual !== esperado) {
        return false;
      }
    }
    return true;
  }

  function aplicarActualizacion(doc, update) {
    if (!update || typeof update !== 'object') return;
    if (update.$set && typeof update.$set === 'object') {
      Object.keys(update.$set).forEach(function (k) {
        if (esClaveSegura(k)) doc[k] = sanitizar(update.$set[k]);
      });
    }
    if (update.$inc && typeof update.$inc === 'object') {
      Object.keys(update.$inc).forEach(function (k) {
        var d = update.$inc[k];
        if (esClaveSegura(k) && typeof d === 'number' && Number.isFinite(d)) {
          doc[k] = (typeof doc[k] === 'number' && Number.isFinite(doc[k]) ? doc[k] : 0) + d;
        }
      });
    }
    if (update.$push && typeof update.$push === 'object') {
      Object.keys(update.$push).forEach(function (k) {
        if (!esClaveSegura(k)) return;
        if (!Array.isArray(doc[k])) doc[k] = [];
        doc[k].push(sanitizar(update.$push[k]));
      });
    }
  }

  function proyectar(doc, proj) {
    if (!proj || typeof proj !== 'object') return aPlano(doc);
    var keys = Object.keys(proj);
    if (keys.length === 0) return aPlano(doc);
    var incluir = keys.some(function (k) { return proj[k] === 1 || proj[k] === true; });
    var out = {};
    if (incluir) {
      keys.forEach(function (k) {
        if (esClaveSegura(k) && (proj[k] === 1 || proj[k] === true) && doc[k] !== undefined) {
          out[k] = aPlano(doc[k]);
        }
      });
    } else {
      Object.keys(doc).forEach(function (k) {
        if (esClaveSegura(k) && proj[k] !== 0 && proj[k] !== false) {
          out[k] = aPlano(doc[k]);
        }
      });
    }
    return out;
  }

  function extraerParentesisBalanceado(str, startIdx) {
    var nivel = 0;
    var comilla = '';
    for (var i = startIdx; i < str.length; i++) {
      var ch = str[i];
      if (comilla) {
        if (ch === '\\') { i++; continue; }
        if (ch === comilla) comilla = '';
      } else {
        if (ch === '"' || ch === "'") comilla = ch;
        else if (ch === '(') nivel++;
        else if (ch === ')') {
          nivel--;
          if (nivel === 0) return { contenido: str.slice(startIdx + 1, i), fin: i };
        }
      }
    }
    throw new Error('Falta cerrar un paréntesis ")".');
  }

  function crearMotor() {
    var colecciones = crearSemilla();
    var indices = [];
    var historial = [];
    var sigId = 100;

    function resumenColecciones() {
      var out = [];
      Object.keys(colecciones).forEach(function (nombre) {
        out.push({ nombre: nombre, total: colecciones[nombre].length });
      });
      return out;
    }

    function ejecutar(raw) {
      var entrada = String(raw || '').replace(/\/\/[^\n]*/g, '').trim().replace(/;+\s*$/, '');
      if (entrada.length > MAX_INPUT) {
        return { ok: false, error: 'La consulta es demasiado larga (máximo 64 KB).', documentos: [], total: 0, colecciones: resumenColecciones(), indices: indices.slice() };
      }
      if (!entrada) {
        return { ok: false, error: 'Escribe una consulta NoSQL antes de ejecutar.', documentos: [], total: 0, colecciones: resumenColecciones(), indices: indices.slice() };
      }

      var mBase = entrada.match(/^db\.([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
      if (!mBase) {
        return { ok: false, error: 'Usa el formato db.coleccion.metodo(...). Ejemplo: db.productos.find().', documentos: [], total: 0, colecciones: resumenColecciones(), indices: indices.slice() };
      }

      var colName = mBase[1];
      var metodo = mBase[2];
      if (!esClaveSegura(colName)) {
        return { ok: false, error: 'Nombre de colección no permitido.', documentos: [], total: 0, colecciones: resumenColecciones(), indices: indices.slice() };
      }

      var res;
      try {
        var par = extraerParentesisBalanceado(entrada, mBase[0].length - 1);
        var args = parsearValorRelajado(par.contenido);
        var resto = entrada.slice(par.fin + 1).trim();

        var encadenados = [];
        while (resto.length > 0) {
          var mc = resto.match(/^\.([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
          if (!mc) throw new Error('Método encadenado inválido: ' + resto.slice(0, 20));
          var cp = extraerParentesisBalanceado(resto, mc[0].length - 1);
          encadenados.push({ nombre: mc[1], args: parsearValorRelajado(cp.contenido) });
          resto = resto.slice(cp.fin + 1).trim();
        }

        if (!Object.prototype.hasOwnProperty.call(colecciones, colName)) {
          if (metodo === 'insertOne' || metodo === 'insertMany' || metodo === 'createIndex') {
            colecciones[colName] = [];
          } else {
            throw new Error('La colección «' + colName + '» no existe.');
          }
        }

        var lista = colecciones[colName];
        if (metodo === 'find') {
          var encontrados = lista.filter(function (d) { return coincide(d, args[0]); });
          for (var ei = 0; ei < encadenados.length; ei++) {
            var ch = encadenados[ei];
            if (ch.nombre === 'sort' && ch.args[0]) {
              var sObj = ch.args[0];
              var sKey = Object.keys(sObj)[0];
              var dir = sObj[sKey] === -1 ? -1 : 1;
              encontrados.sort(function (a, b) {
                if (a[sKey] === b[sKey]) return 0;
                return a[sKey] > b[sKey] ? dir : -dir;
              });
            } else if (ch.nombre === 'skip' && typeof ch.args[0] === 'number') {
              encontrados = encontrados.slice(Math.max(0, ch.args[0]));
            } else if (ch.nombre === 'limit' && typeof ch.args[0] === 'number') {
              encontrados = encontrados.slice(0, Math.max(0, ch.args[0]));
            }
          }
          var proy = encontrados.map(function (d) { return proyectar(d, args[1]); });
          res = { ok: true, metodo: metodo, documentos: proy, total: proy.length, mensaje: proy.length + (proy.length === 1 ? ' documento encontrado.' : ' documentos encontrados.') };
        } else if (metodo === 'findOne') {
          var uno = null;
          for (var fi = 0; fi < lista.length; fi++) {
            if (coincide(lista[fi], args[0])) { uno = proyectar(lista[fi], args[1]); break; }
          }
          res = { ok: true, metodo: metodo, documentos: uno ? [uno] : [], total: uno ? 1 : 0, mensaje: uno ? '1 documento encontrado.' : 'Ningún documento coincidió.' };
        } else if (metodo === 'countDocuments') {
          var cnt = lista.filter(function (d) { return coincide(d, args[0]); }).length;
          res = { ok: true, metodo: metodo, documentos: [{ total: cnt }], total: cnt, mensaje: 'Total: ' + cnt + '.' };
        } else if (metodo === 'insertOne') {
          var docIn = sanitizar(args[0] || {});
          if (docIn._id === undefined) docIn._id = sigId++;
          lista.push(docIn);
          res = { ok: true, metodo: metodo, documentos: [aPlano(docIn)], total: 1, mensaje: '1 documento insertado en «' + colName + '».' };
        } else if (metodo === 'insertMany') {
          var arrIn = Array.isArray(args[0]) ? args[0] : [];
          var insertados = arrIn.map(function (item) {
            var d = sanitizar(item || {});
            if (d._id === undefined) d._id = sigId++;
            lista.push(d);
            return aPlano(d);
          });
          res = { ok: true, metodo: metodo, documentos: insertados, total: insertados.length, mensaje: insertados.length + ' documentos insertados en «' + colName + '».' };
        } else if (metodo === 'updateOne' || metodo === 'updateMany') {
          var mod = 0;
          for (var ui = 0; ui < lista.length; ui++) {
            if (coincide(lista[ui], args[0])) {
              aplicarActualizacion(lista[ui], args[1]);
              mod++;
              if (metodo === 'updateOne') break;
            }
          }
          res = { ok: true, metodo: metodo, documentos: [{ modificados: mod }], total: mod, mensaje: mod + (mod === 1 ? ' documento actualizado.' : ' documentos actualizados.') };
        } else if (metodo === 'deleteOne' || metodo === 'deleteMany') {
          var borrados = 0;
          var restantes = [];
          for (var di = 0; di < lista.length; di++) {
            if ((metodo === 'deleteMany' || borrados === 0) && coincide(lista[di], args[0])) {
              borrados++;
            } else {
              restantes.push(lista[di]);
            }
          }
          colecciones[colName] = restantes;
          res = { ok: true, metodo: metodo, documentos: [{ eliminados: borrados }], total: borrados, mensaje: borrados + (borrados === 1 ? ' documento eliminado.' : ' documentos eliminados.') };
        } else if (metodo === 'aggregate') {
          var pipe = Array.isArray(args[0]) ? args[0] : [];
          var docsPipe = lista.map(clonar);
          for (var pi = 0; pi < pipe.length; pi++) {
            var etapa = pipe[pi];
            if (etapa.$match) {
              docsPipe = docsPipe.filter(function (d) { return coincide(d, etapa.$match); });
            } else if (etapa.$group) {
              var gSpec = etapa.$group;
              var gMap = Object.create(null);
              var gOrden = [];
              var idExpr = gSpec._id;
              docsPipe.forEach(function (d) {
                var keyVal = typeof idExpr === 'string' && idExpr[0] === '$' ? d[idExpr.slice(1)] : idExpr;
                var keyStr = String(keyVal);
                if (!Object.prototype.hasOwnProperty.call(gMap, keyStr)) {
                  gMap[keyStr] = { key: keyVal, items: [] };
                  gOrden.push(keyStr);
                }
                gMap[keyStr].items.push(d);
              });
              docsPipe = gOrden.map(function (gk) {
                var outG = Object.create(null);
                outG._id = gMap[gk].key;
                var items = gMap[gk].items;
                Object.keys(gSpec).forEach(function (f) {
                  if (f === '_id' || !esClaveSegura(f)) return;
                  var acc = gSpec[f];
                  if (acc && typeof acc === 'object') {
                    if (acc.$sum === 1) {
                      outG[f] = items.length;
                    } else if (typeof acc.$sum === 'string' && acc.$sum[0] === '$') {
                      var sField = acc.$sum.slice(1);
                      var sum = 0;
                      items.forEach(function (it) { if (typeof it[sField] === 'number') sum += it[sField]; });
                      outG[f] = sum;
                    } else if (typeof acc.$avg === 'string' && acc.$avg[0] === '$') {
                      var aField = acc.$avg.slice(1);
                      var tot = 0;
                      var n = 0;
                      items.forEach(function (it) { if (typeof it[aField] === 'number') { tot += it[aField]; n++; } });
                      outG[f] = n ? Math.round((tot / n) * 100) / 100 : 0;
                    }
                  }
                });
                return outG;
              });
            } else if (etapa.$sort) {
              var so = etapa.$sort;
              var sk = Object.keys(so)[0];
              var sdir = so[sk] === -1 ? -1 : 1;
              docsPipe.sort(function (a, b) {
                if (a[sk] === b[sk]) return 0;
                return a[sk] > b[sk] ? sdir : -sdir;
              });
            } else if (etapa.$limit && typeof etapa.$limit === 'number') {
              docsPipe = docsPipe.slice(0, Math.max(0, etapa.$limit));
            } else if (etapa.$project) {
              docsPipe = docsPipe.map(function (d) { return proyectar(d, etapa.$project); });
            }
          }
          var outDocs = docsPipe.map(aPlano);
          res = { ok: true, metodo: metodo, documentos: outDocs, total: outDocs.length, mensaje: 'Pipeline completado: ' + outDocs.length + ' resultados.' };
        } else if (metodo === 'createIndex') {
          var campos = aPlano(args[0] || {});
          var opts = aPlano(args[1] || {});
          indices.push({ coleccion: colName, campos: campos, unique: !!opts.unique });
          res = { ok: true, metodo: metodo, documentos: [{ coleccion: colName, campos: campos, unique: !!opts.unique }], total: 1, mensaje: 'Índice creado en «' + colName + '».' };
        } else {
          throw new Error('Método no soportado: ' + metodo + '.');
        }
      } catch (err) {
        res = { ok: false, error: err && err.message ? err.message : 'Error de sintaxis en la consulta NoSQL.', documentos: [], total: 0 };
      }

      historial.push({ consulta: entrada, ok: res.ok });
      res.colecciones = resumenColecciones();
      res.indices = indices.slice();
      res.historial = historial.slice();
      return res;
    }

    function reiniciar() {
      colecciones = crearSemilla();
      indices = [];
      historial = [];
    }

    function estado() {
      var copia = Object.create(null);
      Object.keys(colecciones).forEach(function (k) {
        copia[k] = colecciones[k].map(aPlano);
      });
      return {
        colecciones: copia,
        resumen: resumenColecciones(),
        indices: indices.slice(),
        historial: historial.slice()
      };
    }

    return { ejecutar: ejecutar, reiniciar: reiniciar, estado: estado };
  }

  var api = { create: crearMotor, sanitizar: sanitizar };
  root.NoSqlSim = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
