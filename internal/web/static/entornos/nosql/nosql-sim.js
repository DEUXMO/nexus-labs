(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var MAX_BASES = 8;
  var BASE_RETO = 'tienda_db'; // la de los retos: no se puede borrar y es la que mira la corrección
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
          if (s[i] === '}') { i++; return obj; }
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
          saltar();
          if (s[i] === ']') { i++; return arr; }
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

  function esObjeto(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  function igual(a, b) { return a === b || (!!a && !!b && typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b)); }

  // «direccion.ciudad» o «items.nombre»: baja por objetos y, en una lista, mira cada elemento.
  function leerCampo(doc, ruta) {
    var partes = ruta.split('.');
    var v = doc;
    for (var i = 0; i < partes.length; i++) {
      if (Array.isArray(v) && !/^\d+$/.test(partes[i])) {
        var resto = partes.slice(i).join('.');
        return v.filter(esObjeto).map(function (x) { return leerCampo(x, resto); }).filter(function (x) { return x !== undefined; });
      }
      if (!v || typeof v !== 'object' || !esClaveSegura(partes[i]) || !Object.prototype.hasOwnProperty.call(v, partes[i])) return undefined;
      v = v[partes[i]];
    }
    return v;
  }

  // Devuelve [objeto, última clave] para escribir en «direccion.ciudad», creando lo que falte.
  function lugarDe(doc, ruta) {
    var partes = ruta.split('.');
    if (!partes.every(esClaveSegura)) throw new Error('Nombre de campo no permitido: «' + ruta + '».');
    if (partes[0] === '_id') throw new Error('El campo _id no se puede cambiar.');
    while (partes.length > 1) {
      var k = partes.shift();
      if (doc[k] === undefined) doc[k] = Object.create(null);
      if (!doc[k] || typeof doc[k] !== 'object') throw new Error('«' + k + '» no es un objeto: no se puede escribir dentro.');
      doc = doc[k];
    }
    return [doc, partes[0]];
  }

  var OPERADORES = {
    $eq: function (a, b) { return algunoIgual(a, b); },
    $ne: function (a, b) { return !algunoIgual(a, b); },
    $gt: function (a, b) { return a > b; },
    $gte: function (a, b) { return a >= b; },
    $lt: function (a, b) { return a < b; },
    $lte: function (a, b) { return a <= b; },
    $in: function (a, b) { return b.some(function (x) { return algunoIgual(a, x); }); },
    $nin: function (a, b) { return !b.some(function (x) { return algunoIgual(a, x); }); },
    $exists: function (a, b) { return (a !== undefined) === !!b; }
  };

  function algunoIgual(actual, esperado) {
    if (esperado === null) return actual === null || actual === undefined;
    return igual(actual, esperado) || (Array.isArray(actual) && actual.some(function (x) { return igual(x, esperado); }));
  }

  function tieneOperador(v) { return esObjeto(v) && Object.keys(v).some(function (k) { return k[0] === '$'; }); }

  // Se revisa el filtro completo antes de usarlo: un operador mal escrito avisa siempre.
  function revisarFiltro(f) {
    if (f === undefined) return;
    if (!esObjeto(f)) throw new Error('El filtro debe ser un objeto: { campo: valor }.');
    Object.keys(f).forEach(function (k) {
      var v = f[k];
      if (k === '$or' || k === '$and') {
        if (!Array.isArray(v) || !v.length) throw new Error(k + ' necesita una lista de condiciones: { ' + k + ': [{ … }, { … }] }.');
        v.forEach(revisarFiltro);
      } else if (k[0] === '$') {
        throw new Error('«' + k + '» no puede ir ahí. Se escribe dentro del campo: { precio: { ' + k + ': valor } }.');
      } else if (tieneOperador(v)) {
        Object.keys(v).forEach(function (op) {
          if (!Object.prototype.hasOwnProperty.call(OPERADORES, op)) throw new Error('No conozco el operador «' + op + '». Puedes usar ' + Object.keys(OPERADORES).join(', ') + ', $or y $and.');
          if ((op === '$in' || op === '$nin') && !Array.isArray(v[op])) throw new Error(op + ' necesita una lista: { ' + op + ': ["a", "b"] }.');
        });
      }
    });
  }

  function coincide(doc, filtro) {
    return Object.keys(filtro || {}).every(function (k) {
      var esperado = filtro[k];
      if (k === '$or') return esperado.some(function (f) { return coincide(doc, f); });
      if (k === '$and') return esperado.every(function (f) { return coincide(doc, f); });
      var actual = leerCampo(doc, k);
      if (!tieneOperador(esperado)) return algunoIgual(actual, esperado);
      return Object.keys(esperado).every(function (op) {
        var v = esperado[op];
        if (!/^\$[gl]te?$/.test(op)) return OPERADORES[op](actual, v);
        // Mayor y menor solo comparan valores del mismo tipo: "100" no es 100.
        return (Array.isArray(actual) ? actual : [actual]).some(function (x) { return x !== null && typeof x === typeof v && OPERADORES[op](x, v); });
      });
    });
  }

  function revisarActualizacion(u) {
    var ops = esObjeto(u) ? Object.keys(u) : [];
    if (!ops.length) throw new Error('Falta el cambio: el segundo argumento va como { $set: { campo: valor } }.');
    ops.forEach(function (op) {
      if (op[0] !== '$') throw new Error('Para cambiar un campo usa un operador: { $set: { ' + op + ': … } }.');
      if (['$set', '$unset', '$inc', '$push'].indexOf(op) < 0) throw new Error('No conozco el operador «' + op + '». Puedes usar $set, $unset, $inc y $push.');
      if (!esObjeto(u[op])) throw new Error(op + ' necesita un objeto: { ' + op + ': { campo: valor } }.');
    });
  }

  function aplicarActualizacion(doc, update) {
    Object.keys(update).forEach(function (op) {
      Object.keys(update[op]).forEach(function (ruta) {
        var valor = sanitizar(update[op][ruta]);
        var l = lugarDe(doc, ruta);
        var antes = l[0][l[1]];
        if (op === '$set') l[0][l[1]] = valor;
        else if (op === '$unset') delete l[0][l[1]];
        else if (op === '$inc') {
          if (typeof valor !== 'number') throw new Error('$inc necesita un número.');
          if (antes !== undefined && typeof antes !== 'number') throw new Error('$inc solo funciona en campos numéricos, y «' + ruta + '» no lo es.');
          l[0][l[1]] = (antes || 0) + valor;
        } else {
          if (antes !== undefined && !Array.isArray(antes)) throw new Error('$push solo funciona en listas, y «' + ruta + '» no lo es.');
          l[0][l[1]] = (antes || []).concat([valor]);
        }
      });
    });
  }

  function revisarProyeccion(proj) {
    if (proj === undefined) return;
    if (!esObjeto(proj)) throw new Error('La proyección debe ser un objeto: { nombre: 1 }.');
    var modos = Object.keys(proj).filter(function (k) { return k !== '_id'; }).map(function (k) { return !!proj[k]; });
    if (modos.indexOf(true) >= 0 && modos.indexOf(false) >= 0) throw new Error('En una proyección no se mezclan campos con 1 y con 0. La única excepción es _id: 0.');
  }

  function proyectar(doc, proj) {
    var keys = Object.keys(proj || {});
    if (!keys.length) return aPlano(doc);
    var otros = keys.filter(function (k) { return k !== '_id'; });
    var incluir = otros.length ? !!proj[otros[0]] : !!proj._id;
    var out = Object.create(null);
    if (!incluir) {
      out = clonar(doc);
      keys.forEach(function (k) {
        if (proj[k]) return;
        var partes = k.split('.');
        var ultimo = partes.pop();
        var donde = partes.length ? leerCampo(out, partes.join('.')) : out;
        (Array.isArray(donde) ? donde : [donde]).forEach(function (o) { if (esObjeto(o)) delete o[ultimo]; });
      });
      return aPlano(out);
    }
    // MongoDB siempre incluye _id, salvo que se pida _id: 0.
    if (doc._id !== undefined && (proj._id === undefined || proj._id)) out._id = doc._id;
    otros.forEach(function (k) {
      var expr = proj[k];
      var v = leerCampo(doc, typeof expr === 'string' && expr[0] === '$' ? expr.slice(1) : k);
      if (v === undefined) return;
      var l = lugarDe(out, k);
      l[0][l[1]] = clonar(v);
    });
    return aPlano(out);
  }

  // Orden de MongoDB entre tipos distintos: vacío, número, texto, objeto, lista, booleano.
  function rango(v) {
    return v === undefined || v === null ? 0 : typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : typeof v === 'boolean' ? 5 : Array.isArray(v) ? 4 : 3;
  }

  function ordenar(docs, spec) {
    var claves = esObjeto(spec) ? Object.keys(spec) : [];
    if (!claves.length) throw new Error('sort necesita un campo y un sentido: { precio: -1 }.');
    claves.forEach(function (k) {
      if (spec[k] !== 1 && spec[k] !== -1) throw new Error('En sort, el sentido es 1 (de menor a mayor) o -1 (de mayor a menor).');
    });
    return docs.slice().sort(function (a, b) {
      for (var i = 0; i < claves.length; i++) {
        var x = leerCampo(a, claves[i]);
        var y = leerCampo(b, claves[i]);
        var r = rango(x) - rango(y) || (rango(x) === 0 ? 0 : x < y ? -1 : x > y ? 1 : 0);
        if (r) return r * spec[claves[i]];
      }
      return 0;
    });
  }

  function entero(v, que) {
    if (typeof v !== 'number' || v % 1 || v < 0) throw new Error(que + ' necesita un número entero, por ejemplo ' + que + '(2).');
    return v;
  }

  function valorDe(expr, doc) {
    if (typeof expr === 'string' && expr[0] === '$') return leerCampo(doc, expr.slice(1));
    if (!esObjeto(expr)) return expr;
    var o = Object.create(null);
    Object.keys(expr).forEach(function (k) {
      if (k[0] === '$') throw new Error('El operador «' + k + '» no está en este simulador.');
      var v = valorDe(expr[k], doc);
      if (v !== undefined) o[k] = v;
    });
    return o;
  }

  function acumular(op, valores) {
    var nums = valores.filter(function (v) { return typeof v === 'number'; });
    var suma = nums.reduce(function (t, v) { return t + v; }, 0);
    if (op === '$sum') return Math.round(suma * 100) / 100;
    if (op === '$avg') return nums.length ? Math.round((suma / nums.length) * 100) / 100 : null;
    if (op === '$push') return valores.filter(function (v) { return v !== undefined; });
    var hay = valores.filter(function (v) { return v !== undefined && v !== null; });
    if (!hay.length) return null;
    return hay.reduce(function (m, v) { return (op === '$min' ? v < m : v > m) ? v : m; });
  }

  function agrupar(docs, spec) {
    if (!esObjeto(spec) || spec._id === undefined) throw new Error('$group necesita _id con el campo por el que agrupas: { _id: "$estado" }.');
    var campos = Object.keys(spec).filter(function (k) { return k !== '_id'; });
    campos.forEach(function (f) {
      var ops = esObjeto(spec[f]) ? Object.keys(spec[f]) : [];
      if (ops.length !== 1 || ['$sum', '$avg', '$min', '$max', '$push'].indexOf(ops[0]) < 0) {
        throw new Error('En $group, «' + f + '» necesita un cálculo: { $sum: 1 }, { $sum: "$total" }, { $avg: … }, { $min: … }, { $max: … } o { $push: … }.');
      }
    });
    var grupos = new Map();
    docs.forEach(function (d) {
      var id = valorDe(spec._id, d);
      if (id === undefined) id = null;
      var k = JSON.stringify(id);
      if (!grupos.has(k)) grupos.set(k, { id: id, docs: [] });
      grupos.get(k).docs.push(d);
    });
    return Array.from(grupos.values()).map(function (g) {
      var out = Object.create(null);
      out._id = g.id;
      campos.forEach(function (f) {
        var op = Object.keys(spec[f])[0];
        out[f] = acumular(op, g.docs.map(function (d) { return valorDe(spec[f][op], d); }));
      });
      return out;
    });
  }

  var ETAPAS = {
    $match: function (docs, v) { revisarFiltro(v); return docs.filter(function (d) { return coincide(d, v); }); },
    $group: agrupar,
    $sort: ordenar,
    $limit: function (docs, v) { return docs.slice(0, entero(v, '$limit')); },
    $skip: function (docs, v) { return docs.slice(entero(v, '$skip')); },
    $project: function (docs, v) { revisarProyeccion(v); return docs.map(function (d) { return sanitizar(proyectar(d, v)); }); },
    $count: function (docs, v) {
      if (typeof v !== 'string' || !esClaveSegura(v)) throw new Error('$count necesita un nombre: { $count: "total" }.');
      var o = Object.create(null);
      o[v] = docs.length;
      return docs.length ? [o] : [];
    },
    $unwind: function (docs, v) {
      if (typeof v !== 'string' || v[0] !== '$') throw new Error('$unwind necesita el campo de la lista: { $unwind: "$tags" }.');
      var out = [];
      docs.forEach(function (d) {
        var l = leerCampo(d, v.slice(1));
        if (l === undefined || l === null) return;
        (Array.isArray(l) ? l : [l]).forEach(function (x) {
          var c = clonar(d);
          var lugar = lugarDe(c, v.slice(1));
          lugar[0][lugar[1]] = x;
          out.push(c);
        });
      });
      return out;
    }
  };

  // Quita comentarios sin tocar los textos: "https://…" se queda entero.
  function sinComentarios(s) {
    return s.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, function (m, texto) { return texto || ' '; });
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
    throw new Error(comilla ? 'Falta cerrar las comillas en un texto.' : 'Falta cerrar un paréntesis ")".');
  }

  function crearMotor() {
    // «colecciones» e «indices» son los de la base activa; las demás esperan en «bases».
    var colecciones = crearSemilla();
    var indices = [];
    var bases = Object.create(null);
    var activa = BASE_RETO;
    var historial = [];
    var sigId = 100;
    guardarBase();

    function guardarBase() { bases[activa] = { colecciones: colecciones, indices: indices }; }

    // Como en MongoDB, una base sin colecciones no existe todavía: solo se cuenta si es la activa.
    function resumenBases() {
      guardarBase();
      return Object.keys(bases).filter(function (b) { return b === activa || b === BASE_RETO || Object.keys(bases[b].colecciones).length; }).map(function (b) {
        var cs = bases[b].colecciones;
        return {
          nombre: b, protegida: b === BASE_RETO, activa: b === activa,
          colecciones: Object.keys(cs).map(function (c) { return { nombre: c, total: cs[c].length }; }),
          indices: bases[b].indices.map(aPlano)
        };
      });
    }

    function usar(nombre) {
      if (!esClaveSegura(nombre)) throw new Error('Nombre de base no permitido.');
      if (!/^[a-z_][a-z0-9_]{0,39}$/.test(nombre)) throw new Error('El nombre de una base lleva minúsculas sin tilde, números y guion bajo, y no empieza por número (máximo 40): mi_catalogo.');
      guardarBase();
      if (!bases[nombre]) {
        if (resumenBases().length >= MAX_BASES) throw new Error('Este simulador admite ' + MAX_BASES + ' bases. Borra una con db.dropDatabase().');
        bases[nombre] = { colecciones: Object.create(null), indices: [] };
      }
      activa = nombre;
      colecciones = bases[nombre].colecciones;
      indices = bases[nombre].indices;
      return listo('use', [], 0, 'Ahora trabajas en la base «' + nombre + '».' + (Object.keys(colecciones).length ? '' : ' Se creará de verdad con su primera colección.'));
    }

    function mostrar(que) {
      if (que === 'dbs' || que === 'databases') {
        var ds = resumenBases().filter(function (b) { return b.colecciones.length; }).map(function (b) { return { base: b.nombre, colecciones: b.colecciones.length }; });
        return listo('show', ds, ds.length, ds.length + (ds.length === 1 ? ' base' : ' bases') + ' con datos.');
      }
      if (que === 'collections' || que === 'tables') {
        var cs = resumenColecciones().map(function (c) { return { coleccion: c.nombre, documentos: c.total }; });
        return listo('show', cs, cs.length, cs.length + (cs.length === 1 ? ' colección' : ' colecciones') + ' en «' + activa + '».');
      }
      throw new Error('Después de show puedes escribir dbs o collections.');
    }

    // Órdenes de la base entera: db.createCollection("x"), db.dropDatabase()…
    function correrBase(metodo, args) {
      if (metodo === 'createCollection') {
        var n = args[0];
        if (typeof n !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]{0,59}$/.test(n) || !esClaveSegura(n)) throw new Error('createCollection necesita un nombre entre comillas, con letras, números y guion bajo: db.createCollection("libros").');
        if (Object.prototype.hasOwnProperty.call(colecciones, n)) throw new Error('La colección «' + n + '» ya existe.');
        colecciones[n] = [];
        return listo(metodo, [{ ok: 1 }], 0, 'Colección «' + n + '» creada en «' + activa + '».');
      }
      if (metodo === 'dropDatabase') {
        if (activa === BASE_RETO) throw new Error('«' + BASE_RETO + '» está protegida: es la base de los retos y no se puede borrar.');
        colecciones = Object.create(null);
        indices = [];
        return listo(metodo, [{ ok: 1 }], 0, 'Base «' + activa + '» eliminada con todas sus colecciones.');
      }
      if (metodo === 'getCollectionNames') return mostrar('collections');
      throw new Error('No conozco «db.' + metodo + '()». Prueba con db.createCollection("libros"), db.dropDatabase() o db.productos.find().');
    }

    function resumenColecciones() {
      var out = [];
      Object.keys(colecciones).forEach(function (nombre) {
        out.push({ nombre: nombre, total: colecciones[nombre].length });
      });
      return out;
    }

    function listo(metodo, documentos, total, mensaje) {
      return { ok: true, metodo: metodo, documentos: documentos, total: total, mensaje: mensaje };
    }

    function cuantos(n, que, hecho) { return n + ' ' + que + (n === 1 ? '' : 's') + ' ' + hecho + (n === 1 ? '' : 's'); }

    // Ninguna colección repite _id, ni los campos de un índice único.
    function revisarUnicos(nombre, lista) {
      [{ campos: { _id: 1 } }].concat(indices.filter(function (i) { return i.coleccion === nombre && i.unique; })).forEach(function (ix) {
        var vistos = new Set();
        lista.forEach(function (d) {
          var campos = Object.keys(ix.campos);
          var v = JSON.stringify(campos.map(function (c) { var x = leerCampo(d, c); return x === undefined ? null : x; }));
          if (vistos.has(v)) throw new Error('Valor repetido en ' + campos.join(', ') + ': ' + v.slice(1, -1) + '. Ese campo no admite repetidos en «' + nombre + '».');
          vistos.add(v);
        });
      });
    }

    function insertar(nombre, docs) {
      var nuevos = docs.map(function (d) {
        if (!esObjeto(d)) throw new Error('Cada documento debe ser un objeto: { nombre: "…" }.');
        var c = sanitizar(d);
        if (c._id !== undefined) return c;
        var conId = Object.create(null);
        conId._id = sigId++;
        return Object.assign(conId, c);
      });
      var lista = (colecciones[nombre] || []).concat(nuevos);
      revisarUnicos(nombre, lista);
      colecciones[nombre] = lista;
      return nuevos.map(aPlano);
    }

    function buscar(lista, args, encadenados) {
      revisarProyeccion(args[1]);
      var docs = lista.filter(function (d) { return coincide(d, args[0]); });
      var pedido = {};
      encadenados.forEach(function (c) {
        if (['sort', 'skip', 'limit', 'toArray', 'pretty'].indexOf(c.nombre) < 0) throw new Error('Después de find() puedes encadenar .sort(), .skip() y .limit(), no «.' + c.nombre + '()».');
        pedido[c.nombre] = c.args[0];
        if (c.nombre === 'skip' || c.nombre === 'limit') entero(c.args[0], c.nombre);
      });
      // MongoDB aplica siempre ordenar → saltar → limitar, sin importar cómo se escriba.
      if ('sort' in pedido) docs = ordenar(docs, pedido.sort);
      docs = docs.slice(pedido.skip || 0);
      if (pedido.limit) docs = docs.slice(0, pedido.limit);
      return docs.map(function (d) { return proyectar(d, args[1]); });
    }

    function correr(nombre, metodo, args, encadenados) {
      var existe = Object.prototype.hasOwnProperty.call(colecciones, nombre);
      if (!existe && ['insertOne', 'insertMany', 'createIndex'].indexOf(metodo) < 0) throw new Error('La colección «' + nombre + '» no existe' + (activa === BASE_RETO ? '.' : ' en la base «' + activa + '».'));
      if (encadenados.length && metodo !== 'find') throw new Error('Solo find() admite métodos encadenados como .sort() o .limit().');
      var lista = colecciones[nombre] || [];
      var n;
      if (/^(find|findOne|countDocuments|updateOne|updateMany|deleteOne|deleteMany)$/.test(metodo)) revisarFiltro(args[0]);
      if (/^(update|delete)/.test(metodo) && args[0] === undefined) throw new Error(metodo + ' necesita un filtro: { campo: valor }.');
      switch (metodo) {
        case 'find':
          var docs = buscar(lista, args, encadenados);
          return listo(metodo, docs, docs.length, cuantos(docs.length, 'documento', 'encontrado') + '.');
        case 'findOne':
          var uno = buscar(lista, args, []).slice(0, 1);
          return listo(metodo, uno, uno.length, uno.length ? '1 documento encontrado.' : 'Ningún documento coincidió.');
        case 'countDocuments':
          n = lista.filter(function (d) { return coincide(d, args[0]); }).length;
          return listo(metodo, [{ total: n }], n, 'Total: ' + n + '.');
        case 'insertOne':
          return listo(metodo, insertar(nombre, [args[0]]), 1, '1 documento insertado en «' + nombre + '».');
        case 'insertMany':
          if (!Array.isArray(args[0]) || !args[0].length) throw new Error('insertMany necesita una lista de documentos: [{ … }, { … }].');
          var ins = insertar(nombre, args[0]);
          return listo(metodo, ins, ins.length, cuantos(ins.length, 'documento', 'insertado') + ' en «' + nombre + '».');
        case 'updateOne':
        case 'updateMany':
          revisarActualizacion(args[1]);
          n = 0;
          var copia = lista.map(function (d) {
            if ((n && metodo === 'updateOne') || !coincide(d, args[0])) return d;
            n++;
            var c = clonar(d);
            aplicarActualizacion(c, args[1]);
            return c;
          });
          revisarUnicos(nombre, copia);
          colecciones[nombre] = copia;
          return listo(metodo, [{ modificados: n }], n, cuantos(n, 'documento', 'actualizado') + '.');
        case 'deleteOne':
        case 'deleteMany':
          n = 0;
          colecciones[nombre] = lista.filter(function (d) {
            if ((n && metodo === 'deleteOne') || !coincide(d, args[0])) return true;
            n++;
            return false;
          });
          return listo(metodo, [{ eliminados: n }], n, cuantos(n, 'documento', 'eliminado') + '.');
        case 'aggregate':
          if (!Array.isArray(args[0])) throw new Error('aggregate necesita una lista de etapas: [{ $match: { … } }, …].');
          var res = args[0].reduce(function (ds, etapa) {
            var k = esObjeto(etapa) ? Object.keys(etapa) : [];
            if (k.length !== 1) throw new Error('Cada etapa es un objeto con una sola operación, por ejemplo { $match: { … } }.');
            if (!Object.prototype.hasOwnProperty.call(ETAPAS, k[0])) throw new Error('No conozco la etapa «' + k[0] + '». Puedes usar ' + Object.keys(ETAPAS).join(', ') + '.');
            return ETAPAS[k[0]](ds, etapa[k[0]]);
          }, lista.map(clonar)).map(aPlano);
          return listo(metodo, res, res.length, 'Pipeline completado: ' + res.length + (res.length === 1 ? ' resultado.' : ' resultados.'));
        case 'drop':
          delete colecciones[nombre];
          indices = indices.filter(function (i) { return i.coleccion !== nombre; });
          return listo(metodo, [], 0, 'Colección «' + nombre + '» eliminada con sus documentos.');
        case 'getIndexes':
          var ixs = [{ campos: { _id: 1 }, unique: true }].concat(indices.filter(function (i) { return i.coleccion === nombre; }).map(function (i) { return { campos: aPlano(i.campos), unique: i.unique }; }));
          return listo(metodo, ixs, ixs.length, ixs.length + (ixs.length === 1 ? ' índice' : ' índices') + ' en «' + nombre + '».');
        case 'createIndex':
          var campos = aPlano(args[0] || {});
          var claves = Object.keys(campos);
          if (!claves.length || claves.some(function (k) { return campos[k] !== 1 && campos[k] !== -1; })) throw new Error('createIndex necesita campos con 1 o -1: { pais: 1 }.');
          var ix = { coleccion: nombre, campos: campos, unique: !!(args[1] && args[1].unique) };
          if (indices.some(function (i) { return i.coleccion === nombre && JSON.stringify(i.campos) === JSON.stringify(campos); })) throw new Error('Ese índice ya existe en «' + nombre + '».');
          indices.push(ix);
          try { revisarUnicos(nombre, lista); } catch (e) { indices.pop(); throw e; }
          if (!existe) colecciones[nombre] = [];
          return listo(metodo, [aPlano(ix)], 1, 'Índice creado en «' + nombre + '».');
      }
      throw new Error('No conozco el método «' + metodo + '». Puedes usar find, findOne, countDocuments, insertOne, insertMany, updateOne, updateMany, deleteOne, deleteMany, aggregate, createIndex, getIndexes y drop.');
    }

    function ejecutar(raw) {
      var entrada = String(raw || '');
      var res;
      var mensajes = [];
      try {
        if (entrada.length > MAX_INPUT) throw new Error('La consulta es demasiado larga (máximo 64 KB).');
        var resto = sinComentarios(entrada).replace(/^[\s;]+/, '');
        if (!resto.trim()) throw new Error('Escribe una consulta NoSQL antes de ejecutar.');
        while (resto) {
          // «use» y «show» son órdenes de la consola: ocupan su línea y no llevan paréntesis.
          var orden = resto.match(/^(use|show)\b[^\S\n]*([^\s;]*)[^\S\n]*(?=[;\n]|$)/);
          if (orden) {
            if (!orden[2]) throw new Error(orden[1] === 'use' ? 'Escribe a qué base quieres cambiarte: use mi_catalogo.' : 'Después de show puedes escribir dbs o collections.');
            res = orden[1] === 'use' ? usar(orden[2]) : mostrar(orden[2]);
            mensajes.push({ ok: true, texto: res.mensaje });
            resto = resto.slice(orden[0].length).replace(/^[\s;]+/, '');
            continue;
          }
          var deBase = resto.match(/^db\s*\.\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
          if (deBase) {
            var pb = extraerParentesisBalanceado(resto, deBase[0].length - 1);
            res = correrBase(deBase[1], parsearValorRelajado(pb.contenido));
            mensajes.push({ ok: true, texto: res.mensaje });
            resto = resto.slice(pb.fin + 1).replace(/^[\s;]+/, '');
            continue;
          }
          var m = resto.match(/^db\s*\.\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\.\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
          if (!m) throw new Error('Usa el formato db.coleccion.metodo(...). Ejemplo: db.productos.find().');
          if (!esClaveSegura(m[1])) throw new Error('Nombre de colección no permitido.');
          var par = extraerParentesisBalanceado(resto, m[0].length - 1);
          var args = parsearValorRelajado(par.contenido);
          resto = resto.slice(par.fin + 1).trim();
          var encadenados = [];
          var mc;
          while ((mc = resto.match(/^\.\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/))) {
            var cp = extraerParentesisBalanceado(resto, mc[0].length - 1);
            encadenados.push({ nombre: mc[1], args: parsearValorRelajado(cp.contenido) });
            resto = resto.slice(cp.fin + 1).trim();
          }
          if (resto[0] === '.') throw new Error('Método encadenado inválido: ' + resto.slice(0, 20));
          resto = resto.replace(/^[\s;]+/, '');
          res = correr(m[1], m[2], args, encadenados);
          mensajes.push({ ok: true, texto: res.mensaje });
        }
      } catch (err) {
        res = { ok: false, error: err instanceof RangeError ? 'La consulta tiene demasiados niveles.' : err.message, documentos: [], total: 0 };
        mensajes.push({ ok: false, texto: res.error });
      }
      historial.push({ consulta: entrada.slice(0, 2000), ok: res.ok });
      res.mensajes = mensajes;
      res.bases = resumenBases();
      res.baseActiva = activa;
      res.colecciones = resumenColecciones();
      res.indices = indices.slice();
      res.historial = historial.slice();
      return res;
    }

    function reiniciar() {
      colecciones = crearSemilla();
      indices = [];
      bases = Object.create(null);
      activa = BASE_RETO;
      guardarBase();
      historial = [];
    }

    function estado() {
      guardarBase();
      // La corrección mira siempre la base de los retos, aunque el alumno esté en otra.
      var reto = bases[BASE_RETO];
      var copia = Object.create(null);
      Object.keys(reto.colecciones).forEach(function (k) {
        copia[k] = reto.colecciones[k].map(aPlano);
      });
      return {
        colecciones: copia,
        resumen: resumenColecciones(),
        indices: reto.indices.slice(),
        bases: resumenBases(),
        baseActiva: activa,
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
