(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var SimRef = root.NoSqlSim;
  if (!SimRef && typeof require === 'function') {
    SimRef = require('./nosql-sim.js');
  }

  // Documentos extra para la segunda pasada: así no aprueba una consulta que solo acierta por casualidad.
  var OTROS_DATOS =
    'db.usuarios.insertOne({ _id: 8, nombre: "Gael", pais: "México", edad: 40, rol: "admin", activo: false, tags: [] });' +
    'db.productos.insertMany([{ _id: 8, nombre: "Base", categoria: "audio", precio: 100, stock: 10, tags: [] }, { _id: 9, nombre: "Cable", categoria: "audio", precio: 12, stock: 2, tags: [] }]);' +
    'db.pedidos.insertMany([{ _id: 8, cliente: "Gael", categoria: "audio", total: 415, estado: "pagado", items: [] }, { _id: 9, cliente: "Hugo", categoria: "video", total: 131, estado: "cancelado", items: [] }]);' +
    'db.sesiones.insertOne({ _id: 8, usuario: "gael", dispositivo: "escritorio", activa: false, ttlSegundos: 0 });';

  function ejecutarLimpio(q, masDatos) {
    var sim = SimRef.create();
    if (masDatos) sim.ejecutar(OTROS_DATOS);
    var antes = sim.estado().colecciones;
    var res = sim.ejecutar(q);
    return { res: res, st: sim.estado(), antes: antes };
  }

  function ok(msg) { return { ok: true, msg: msg }; }
  function no(msg) { return { ok: false, msg: msg }; }

  // Cada reto se compara con el resultado de una consulta de referencia («ref»).
  // En los que cada quien inserta sus propios datos («mira») se revisa el documento nuevo.
  var RETOS = {
    'NOSQL-1.1.1': {
      ref: 'db.productos.find()', usa: ['find'],
      bien: '¡Excelente! Listaste los 5 documentos de productos.',
      mal: 'Usa db.productos.find() para listar todos los productos.'
    },
    'NOSQL-1.2.1': {
      ref: 'db.productos.find({ categoria: "periferico" })',
      bien: '¡Muy bien! Filtraste los 2 productos de categoría periferico.',
      mal: 'Filtra con db.productos.find({ categoria: "periferico" }).'
    },
    'NOSQL-1.3.1': {
      ref: 'db.usuarios.findOne({ nombre: "Ana" })', usa: ['findOne'],
      bien: '¡Correcto! Recuperaste únicamente el documento de Ana.',
      mal: 'Usa db.usuarios.findOne({ nombre: "Ana" }).'
    },
    'NOSQL-1.4.1': {
      ref: 'db.pedidos.countDocuments({ estado: "pagado" })', usa: ['countDocuments'],
      bien: '¡Perfecto! Hay 3 pedidos con estado pagado.',
      mal: 'Usa db.pedidos.countDocuments({ estado: "pagado" }).'
    },
    'NOSQL-2.1.1': { mira: '2.1', bien: '¡Excelente! Insertaste Silla Ergonómica en productos.', mal: 'Usa insertOne para insertar Silla Ergonómica (precio 220, stock 10).' },
    'NOSQL-2.2.1': { mira: '2.2', bien: '¡Muy bien! Insertaste al menos 2 usuarios en un solo lote.', mal: 'Usa db.usuarios.insertMany([ ... ]) con 2 documentos nuevos.' },
    'NOSQL-2.3.1': { mira: '2.3', bien: '¡Perfecto! Guardaste un objeto anidado direccion.ciudad.', mal: 'Incluye un subobjeto direccion: { ciudad: "..." } en insertOne.' },
    'NOSQL-2.4.1': { mira: '2.4', bien: '¡Excelente! Lámpara LED tiene su lista de tags.', mal: 'Inserta Lámpara LED con un arreglo tags de al menos 2 elementos.' },
    'NOSQL-3.1.1': {
      ref: 'db.pedidos.updateOne({ cliente: "Bruno" }, { $set: { estado: "pagado" } })', usa: ['$set'],
      bien: '¡Muy bien! Actualizaste el pedido de Bruno a pagado.',
      mal: 'Usa updateOne con { $set: { estado: "pagado" } } para Bruno.'
    },
    'NOSQL-3.2.1': {
      ref: 'db.productos.updateOne({ nombre: "Teclado" }, { $inc: { stock: 10 } })', usa: ['$inc'],
      bien: '¡Correcto! Incrementaste el stock de Teclado de 24 a 34 con $inc.',
      mal: 'Usa { $inc: { stock: 10 } } sobre el producto Teclado.'
    },
    'NOSQL-3.3.1': {
      ref: 'db.productos.updateMany({ categoria: "periferico" }, { $set: { enOferta: true } })', usa: ['updateMany'],
      bien: '¡Excelente! Ambos periféricos quedaron marcados en oferta.',
      mal: 'Usa db.productos.updateMany({ categoria: "periferico" }, { $set: { enOferta: true } }).'
    },
    'NOSQL-3.4.1': {
      ref: 'db.productos.updateOne({ nombre: "Mouse" }, { $push: { tags: "oferta" } })', usa: ['$push'],
      bien: '¡Perfecto! Agregaste "oferta" al arreglo tags de Mouse.',
      mal: 'Usa { $push: { tags: "oferta" } } en updateOne sobre Mouse.'
    },
    'NOSQL-4.1.1': {
      ref: 'db.sesiones.deleteOne({ dispositivo: "tablet" })', usa: ['deleteOne'],
      bien: '¡Bien hecho! Eliminaste únicamente la sesión tablet.',
      mal: 'Usa db.sesiones.deleteOne({ dispositivo: "tablet" }).'
    },
    'NOSQL-4.2.1': {
      ref: 'db.sesiones.deleteMany({ activa: false })', usa: ['deleteMany'],
      bien: '¡Excelente! Eliminaste todas las sesiones inactivas.',
      mal: 'Usa db.sesiones.deleteMany({ activa: false }).'
    },
    'NOSQL-4.3.1': {
      ref: 'db.pedidos.deleteOne({ cliente: "Elena" })', usa: ['deleteOne'],
      bien: '¡Correcto! Eliminaste solo el pedido de Elena.',
      mal: 'Usa db.pedidos.deleteOne({ cliente: "Elena" }).'
    },
    'NOSQL-4.4.1': {
      ref: 'db.productos.deleteMany({ stock: { $lt: 10 } })', usa: ['deleteMany', '$lt'],
      bien: '¡Muy bien! Eliminaste los productos con stock menor a 10.',
      mal: 'Usa db.productos.deleteMany({ stock: { $lt: 10 } }).'
    },
    'NOSQL-5.1.1': {
      ref: 'db.productos.find({ precio: { $gt: 100 } })', usa: ['$gt'],
      bien: '¡Excelente! Filtraste los 2 productos con precio > 100.',
      mal: 'Usa db.productos.find({ precio: { $gt: 100 } }).'
    },
    'NOSQL-5.2.1': {
      ref: 'db.pedidos.find({ total: { $lte: 130 } })', usa: ['$lte'],
      bien: '¡Muy bien! Incluiste los 3 pedidos con total <= 130.',
      mal: 'Usa db.pedidos.find({ total: { $lte: 130 } }).'
    },
    'NOSQL-5.3.1': {
      ref: 'db.pedidos.find({ estado: { $in: ["pagado", "enviado"] } })', usa: ['$in'],
      bien: '¡Correcto! Filtraste los 4 pedidos con $in.',
      mal: 'Usa db.pedidos.find({ estado: { $in: ["pagado", "enviado"] } }).'
    },
    'NOSQL-5.4.1': {
      ref: 'db.usuarios.find({ $or: [{ pais: "México" }, { rol: "admin" }] })', usa: ['$or'],
      bien: '¡Perfecto! Combinaste condiciones con $or.',
      mal: 'Usa $or con { pais: "México" } y { rol: "admin" } en usuarios.'
    },
    'NOSQL-6.1.1': {
      ref: 'db.productos.find({}, { nombre: 1, precio: 1 })',
      bien: '¡Muy bien! La proyección devolvió solo nombre y precio.',
      mal: 'Usa db.productos.find({}, { nombre: 1, precio: 1 }).'
    },
    'NOSQL-6.2.1': {
      ref: 'db.productos.find().sort({ precio: -1 })', usa: ['sort'], orden: true,
      bien: '¡Excelente! Ordenaste los productos de mayor a menor precio.',
      mal: 'Encadena .sort({ precio: -1 }) en db.productos.find().'
    },
    'NOSQL-6.3.1': {
      ref: 'db.productos.find().sort({ precio: -1 }).limit(2)', usa: ['sort', 'limit'], orden: true,
      bien: '¡Correcto! Obtuviste los 2 productos más caros.',
      mal: 'Usa db.productos.find().sort({ precio: -1 }).limit(2).'
    },
    'NOSQL-6.4.1': {
      ref: 'db.productos.find().sort({ precio: 1 }).skip(1).limit(2)', usa: ['sort', 'skip', 'limit'], orden: true,
      bien: '¡Perfecto! Paginaste correctamente con skip(1) y limit(2).',
      mal: 'Usa db.productos.find().sort({ precio: 1 }).skip(1).limit(2).'
    },
    'NOSQL-7.1.1': {
      ref: 'db.pedidos.aggregate([{ $match: { estado: "pagado" } }])', usa: ['aggregate', '$match'],
      bien: '¡Muy bien! Filtraste los 3 pedidos pagados con $match.',
      mal: 'Usa db.pedidos.aggregate([{ $match: { estado: "pagado" } }]).'
    },
    'NOSQL-7.2.1': {
      ref: 'db.pedidos.aggregate([{ $group: { _id: "$estado", ingresos: { $sum: "$total" } } }])', usa: ['aggregate', '$group', '$sum'],
      bien: '¡Excelente! Agrupaste pedidos por estado y sumaste ingresos.',
      mal: 'Usa $group con _id: "$estado" e ingresos: { $sum: "$total" }.'
    },
    'NOSQL-7.3.1': {
      ref: 'db.productos.aggregate([{ $group: { _id: "$categoria", cantidad: { $sum: 1 } } }, { $sort: { cantidad: -1 } }])', usa: ['aggregate', '$group', '$sort'], orden: true,
      bien: '¡Correcto! Contaste por categoría y ordenaste descendente.',
      mal: 'Agrupa productos por "$categoria" con cantidad: { $sum: 1 } y ordena con $sort.'
    },
    'NOSQL-7.4.1': {
      ref: 'db.pedidos.aggregate([{ $match: { estado: "pagado" } }, { $group: { _id: "$categoria", ventas: { $sum: "$total" } } }, { $sort: { ventas: -1 } }])', usa: ['aggregate', '$match', '$group', '$sort'], orden: true,
      bien: '¡Perfecto! Tu pipeline de 3 etapas calculó 225 en periféricos.',
      mal: 'Arma el pipeline $match -> $group -> $sort sobre pedidos.'
    },
    'NOSQL-8.1.1': {
      ref: 'db.usuarios.createIndex({ pais: 1 })',
      bien: '¡Excelente! Creaste el índice por pais en usuarios.',
      mal: 'Usa db.usuarios.createIndex({ pais: 1 }).'
    },
    'NOSQL-8.2.1': {
      ref: 'db.productos.createIndex({ categoria: 1, precio: -1 })',
      bien: '¡Muy bien! Creaste el índice compuesto en productos.',
      mal: 'Usa db.productos.createIndex({ categoria: 1, precio: -1 }).'
    },
    'NOSQL-8.3.1': {
      ref: 'db.usuarios.createIndex({ nombre: 1 }, { unique: true })',
      bien: '¡Correcto! El índice de nombre ahora es único.',
      mal: 'Usa db.usuarios.createIndex({ nombre: 1 }, { unique: true }).'
    },
    'NOSQL-8.4.1': { mira: '8.4', bien: '¡Nivel NoSQL-8 completado! Modelaste un pedido con items embebidos.', mal: 'Inserta un nuevo pedido con estado "pagado" y un arreglo items no vacío.' }
  };

  function texto(v) { return typeof v === 'string' && v.trim() !== ''; }
  function objeto(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  var MIRA = {
    '2.1': ['productos', 1, function (d) { return d.nombre === 'Silla Ergonómica' && d.categoria === 'oficina' && d.precio === 220 && d.stock === 10; }],
    '2.2': ['usuarios', 2, function (d) { return texto(d.nombre); }],
    '2.3': ['usuarios', 1, function (d) { return texto(d.nombre) && objeto(d.direccion) && texto(d.direccion.ciudad); }],
    '2.4': ['productos', 1, function (d) { return d.nombre === 'Lámpara LED' && Array.isArray(d.tags) && d.tags.length >= 2 && d.tags.every(texto); }],
    '8.4': ['pedidos', 1, function (d) {
      return texto(d.cliente) && typeof d.total === 'number' && d.estado === 'pagado' && Array.isArray(d.items) && d.items.length > 0 &&
        d.items.every(function (i) { return objeto(i) && Object.keys(i).length > 0; });
    }]
  };

  // Lo nuevo tiene la forma pedida, y lo que ya había sigue igual.
  function revisarInsercion(regla, o) {
    var bien = Object.keys(o.st.colecciones).every(function (c) {
      var antes = o.antes[c] || [];
      return JSON.stringify(o.st.colecciones[c].slice(0, antes.length)) === JSON.stringify(antes) && (c === regla[0] || o.st.colecciones[c].length === antes.length);
    });
    var nuevos = o.st.colecciones[regla[0]].slice(o.antes[regla[0]].length);
    return bien && nuevos.length === regla[1] && nuevos.every(regla[2]);
  }

  // Los campos se comparan sin importar en qué orden se escribieron; _id sobra si lo demás coincide.
  function ordenado(v) {
    if (Array.isArray(v)) return v.map(ordenado);
    if (!objeto(v)) return v;
    var o = {};
    Object.keys(v).sort().forEach(function (k) { o[k] = ordenado(v[k]); });
    return o;
  }

  function firma(docs, orden, sinId) {
    var f = docs.map(function (d) {
      var o = ordenado(d);
      if (sinId) delete o._id;
      return JSON.stringify(o);
    });
    return JSON.stringify(orden ? f : f.sort());
  }

  function firmaBase(st) {
    return JSON.stringify([ordenado(st.colecciones), st.indices.map(function (i) { return [i.coleccion, i.campos, i.unique]; })]);
  }

  function coincideCon(reto, q, masDatos) {
    var mio = ejecutarLimpio(q, masDatos);
    var ref = ejecutarLimpio(reto.ref, masDatos);
    if (firmaBase(mio.st) !== firmaBase(ref.st)) return false;
    if (!/^(find|findOne|countDocuments|aggregate)$/.test(ref.res.metodo)) return true;
    var sinId = ref.res.metodo === 'find';
    return firma(mio.res.documentos, reto.orden, sinId) === firma(ref.res.documentos, reto.orden, sinId);
  }

  function validar(id, query) {
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(query || '');
    if (entrada.length > MAX_INPUT) {
      return no('La consulta es demasiado larga (máximo 64 KB).');
    }
    var reto = RETOS[id];
    var o = ejecutarLimpio(entrada);
    if (!o.res.ok) return no(o.res.error);
    if (reto.mira) {
      if (id === 'NOSQL-2.2.1' && o.res.metodo !== 'insertMany') return no(reto.mal);
      return revisarInsercion(MIRA[reto.mira], o) ? ok(reto.bien) : no(reto.mal);
    }
    if (!coincideCon(reto, entrada, false)) return no(reto.mal);
    if (!coincideCon(reto, entrada, true)) return no('Con estos datos sale bien, pero con otros documentos daría un resultado equivocado. ' + reto.mal);
    // Las palabras que el reto pide practicar, sin mirar dentro de los textos ni de los comentarios.
    var limpio = entrada.replace(/"(?:[^"\\]|\\.)*"\s*(:)?|'(?:[^'\\]|\\.)*'\s*(:)?|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, function (m, a, b) { return a || b ? m : ' '; });
    var falta = (reto.usa || []).filter(function (p) {
      return !new RegExp(p[0] === '$' ? '\\' + p + '\\b' : '\\.\\s*' + p + '\\s*\\(').test(limpio);
    });
    return falta.length ? no('El resultado es correcto, pero este reto practica ' + falta.join(' y ') + '. ' + reto.mal) : ok(reto.bien);
  }

  var api = { validar: validar, total: Object.keys(RETOS).length };
  root.NoSqlComprobar = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
