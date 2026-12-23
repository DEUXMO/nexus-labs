(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var SimRef = root.NoSqlSim;
  if (!SimRef && typeof require === 'function') {
    SimRef = require('./nosql-sim.js');
  }

  function ejecutarLimpio(q) {
    var sim = SimRef.create();
    var res = sim.ejecutar(q);
    return { res: res, st: sim.estado() };
  }

  function ok(msg) { return { ok: true, msg: msg }; }
  function no(msg) { return { ok: false, msg: msg }; }

  var VALIDADORES = {
    'NOSQL-1.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('db.productos.find(') >= 0 && o.res.documentos.length === 5)
        ? ok('¡Excelente! Listaste los 5 documentos de productos.')
        : no('Usa db.productos.find() para listar todos los productos.');
    },
    'NOSQL-1.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (o.res.documentos.length === 2 && o.res.documentos.every(function (d) { return d.categoria === 'periferico'; }))
        ? ok('¡Muy bien! Filtraste los 2 productos de categoría periferico.')
        : no('Filtra con db.productos.find({ categoria: "periferico" }).');
    },
    'NOSQL-1.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.findOne(') >= 0 && o.res.documentos.length === 1 && o.res.documentos[0].nombre === 'Ana')
        ? ok('¡Correcto! Recuperaste únicamente el documento de Ana.')
        : no('Usa db.usuarios.findOne({ nombre: "Ana" }).');
    },
    'NOSQL-1.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.countDocuments(') >= 0 && o.res.total === 3)
        ? ok('¡Perfecto! Hay 3 pedidos con estado pagado.')
        : no('Usa db.pedidos.countDocuments({ estado: "pagado" }).');
    },
    'NOSQL-2.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.colecciones.productos.some(function (d) { return d.nombre === 'Silla Ergonómica' && d.precio === 220; });
      return ex ? ok('¡Excelente! Insertaste Silla Ergonómica en productos.') : no('Usa insertOne para insertar Silla Ergonómica (precio 220, stock 10).');
    },
    'NOSQL-2.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.insertMany(') >= 0 && o.st.colecciones.usuarios.length >= 7)
        ? ok('¡Muy bien! Insertaste al menos 2 usuarios en un solo lote.')
        : no('Usa db.usuarios.insertMany([ ... ]) con 2 documentos nuevos.');
    },
    'NOSQL-2.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.colecciones.usuarios.some(function (d) { return d.direccion && typeof d.direccion === 'object' && d.direccion.ciudad; });
      return ex ? ok('¡Perfecto! Guardaste un objeto anidado direccion.ciudad.') : no('Incluye un subobjeto direccion: { ciudad: "..." } en insertOne.');
    },
    'NOSQL-2.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.colecciones.productos.some(function (d) { return d.nombre === 'Lámpara LED' && Array.isArray(d.tags) && d.tags.length >= 2; });
      return ex ? ok('¡Excelente! Lámpara LED tiene su lista de tags.') : no('Inserta Lámpara LED con un arreglo tags de al menos 2 elementos.');
    },
    'NOSQL-3.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var b = o.st.colecciones.pedidos.filter(function (d) { return d.cliente === 'Bruno'; })[0];
      return (q.indexOf('$set') >= 0 && b && b.estado === 'pagado')
        ? ok('¡Muy bien! Actualizaste el pedido de Bruno a pagado.')
        : no('Usa updateOne con { $set: { estado: "pagado" } } para Bruno.');
    },
    'NOSQL-3.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var t = o.st.colecciones.productos.filter(function (d) { return d.nombre === 'Teclado'; })[0];
      return (q.indexOf('$inc') >= 0 && t && t.stock === 34)
        ? ok('¡Correcto! Incrementaste el stock de Teclado de 24 a 34 con $inc.')
        : no('Usa { $inc: { stock: 10 } } sobre el producto Teclado.');
    },
    'NOSQL-3.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var per = o.st.colecciones.productos.filter(function (d) { return d.categoria === 'periferico'; });
      return (q.indexOf('.updateMany(') >= 0 && per.length === 2 && per.every(function (d) { return d.enOferta === true; }))
        ? ok('¡Excelente! Ambos periféricos quedaron marcados en oferta.')
        : no('Usa db.productos.updateMany({ categoria: "periferico" }, { $set: { enOferta: true } }).');
    },
    'NOSQL-3.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var m = o.st.colecciones.productos.filter(function (d) { return d.nombre === 'Mouse'; })[0];
      return (q.indexOf('$push') >= 0 && m && Array.isArray(m.tags) && m.tags.indexOf('oferta') >= 0)
        ? ok('¡Perfecto! Agregaste "oferta" al arreglo tags de Mouse.')
        : no('Usa { $push: { tags: "oferta" } } en updateOne sobre Mouse.');
    },
    'NOSQL-4.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var s = o.st.colecciones.sesiones;
      return (q.indexOf('.deleteOne(') >= 0 && s.length === 3 && !s.some(function (d) { return d.dispositivo === 'tablet'; }))
        ? ok('¡Bien hecho! Eliminaste únicamente la sesión tablet.')
        : no('Usa db.sesiones.deleteOne({ dispositivo: "tablet" }).');
    },
    'NOSQL-4.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var s = o.st.colecciones.sesiones;
      return (q.indexOf('.deleteMany(') >= 0 && s.length === 2 && s.every(function (d) { return d.activa === true; }))
        ? ok('¡Excelente! Eliminaste todas las sesiones inactivas.')
        : no('Usa db.sesiones.deleteMany({ activa: false }).');
    },
    'NOSQL-4.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var p = o.st.colecciones.pedidos;
      return (q.indexOf('.deleteOne(') >= 0 && p.length === 4 && !p.some(function (d) { return d.cliente === 'Elena'; }))
        ? ok('¡Correcto! Eliminaste solo el pedido de Elena.')
        : no('Usa db.pedidos.deleteOne({ cliente: "Elena" }).');
    },
    'NOSQL-4.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var p = o.st.colecciones.productos;
      return (q.indexOf('$lt') >= 0 && p.length === 4 && !p.some(function (d) { return d.stock < 10; }))
        ? ok('¡Muy bien! Eliminaste los productos con stock menor a 10.')
        : no('Usa db.productos.deleteMany({ stock: { $lt: 10 } }).');
    },
    'NOSQL-5.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$gt') >= 0 && o.res.documentos.length === 2 && o.res.documentos.every(function (d) { return d.precio > 100; }))
        ? ok('¡Excelente! Filtraste los 2 productos con precio > 100.')
        : no('Usa db.productos.find({ precio: { $gt: 100 } }).');
    },
    'NOSQL-5.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$lte') >= 0 && o.res.documentos.length === 3 && o.res.documentos.every(function (d) { return d.total <= 130; }))
        ? ok('¡Muy bien! Incluiste los 3 pedidos con total <= 130.')
        : no('Usa db.pedidos.find({ total: { $lte: 130 } }).');
    },
    'NOSQL-5.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$in') >= 0 && o.res.documentos.length === 4)
        ? ok('¡Correcto! Filtraste los 4 pedidos con $in.')
        : no('Usa db.pedidos.find({ estado: { $in: ["pagado", "enviado"] } }).');
    },
    'NOSQL-5.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$or') >= 0 && o.res.documentos.length === 2)
        ? ok('¡Perfecto! Combinaste condiciones con $or.')
        : no('Usa $or con { pais: "México" } y { rol: "admin" } en usuarios.');
    },
    'NOSQL-6.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var d0 = o.res.documentos[0];
      return (o.res.documentos.length === 5 && d0 && Object.keys(d0).length === 2 && d0.nombre && d0.precio !== undefined)
        ? ok('¡Muy bien! La proyección devolvió solo nombre y precio.')
        : no('Usa db.productos.find({}, { nombre: 1, precio: 1 }).');
    },
    'NOSQL-6.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.sort(') >= 0 && o.res.documentos.length === 5 && o.res.documentos[0].precio === 280)
        ? ok('¡Excelente! Ordenaste los productos de mayor a menor precio.')
        : no('Encadena .sort({ precio: -1 }) en db.productos.find().');
    },
    'NOSQL-6.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.sort(') >= 0 && q.indexOf('.limit(2)') >= 0 && o.res.documentos.length === 2 && o.res.documentos[0].precio === 280)
        ? ok('¡Correcto! Obtuviste los 2 productos más caros.')
        : no('Usa db.productos.find().sort({ precio: -1 }).limit(2).');
    },
    'NOSQL-6.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.skip(1)') >= 0 && q.indexOf('.limit(2)') >= 0 && o.res.documentos.length === 2 && o.res.documentos[0].precio === 70)
        ? ok('¡Perfecto! Paginaste correctamente con skip(1) y limit(2).')
        : no('Usa db.productos.find().sort({ precio: 1 }).skip(1).limit(2).');
    },
    'NOSQL-7.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('.aggregate(') >= 0 && q.indexOf('$match') >= 0 && o.res.documentos.length === 3)
        ? ok('¡Muy bien! Filtraste los 3 pedidos pagados con $match.')
        : no('Usa db.pedidos.aggregate([{ $match: { estado: "pagado" } }]).');
    },
    'NOSQL-7.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$group') >= 0 && q.indexOf('$sum') >= 0 && o.res.documentos.length === 3 && o.res.documentos[0].ingresos !== undefined)
        ? ok('¡Excelente! Agrupaste pedidos por estado y sumaste ingresos.')
        : no('Usa $group con _id: "$estado" e ingresos: { $sum: "$total" }.');
    },
    'NOSQL-7.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$group') >= 0 && q.indexOf('$sort') >= 0 && o.res.documentos.length === 4 && o.res.documentos[0].cantidad === 2)
        ? ok('¡Correcto! Contaste por categoría y ordenaste descendente.')
        : no('Agrupa productos por "$categoria" con cantidad: { $sum: 1 } y ordena con $sort.');
    },
    'NOSQL-7.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      return (q.indexOf('$match') >= 0 && q.indexOf('$group') >= 0 && q.indexOf('$sort') >= 0 && o.res.documentos.length === 2 && o.res.documentos[0].ventas === 225)
        ? ok('¡Perfecto! Tu pipeline de 3 etapas calculó 225 en periféricos.')
        : no('Arma el pipeline $match -> $group -> $sort sobre pedidos.');
    },
    'NOSQL-8.1.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.indices.some(function (i) { return i.coleccion === 'usuarios' && i.campos.pais === 1; });
      return ex ? ok('¡Excelente! Creaste el índice por pais en usuarios.') : no('Usa db.usuarios.createIndex({ pais: 1 }).');
    },
    'NOSQL-8.2.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.indices.some(function (i) { return i.coleccion === 'productos' && i.campos.categoria === 1 && i.campos.precio === -1; });
      return ex ? ok('¡Muy bien! Creaste el índice compuesto en productos.') : no('Usa db.productos.createIndex({ categoria: 1, precio: -1 }).');
    },
    'NOSQL-8.3.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.indices.some(function (i) { return i.coleccion === 'usuarios' && i.campos.nombre === 1 && i.unique === true; });
      return ex ? ok('¡Correcto! El índice de nombre ahora es único.') : no('Usa db.usuarios.createIndex({ nombre: 1 }, { unique: true }).');
    },
    'NOSQL-8.4.1': function (q) {
      var o = ejecutarLimpio(q);
      if (!o.res.ok) return no(o.res.error);
      var ex = o.st.colecciones.pedidos.some(function (d) {
        return d._id >= 100 && d.estado === 'pagado' && Array.isArray(d.items) && d.items.length >= 1;
      });
      return ex
        ? ok('¡Nivel NoSQL-8 completado! Modelaste un pedido con items embebidos.')
        : no('Inserta un nuevo pedido con estado "pagado" y un arreglo items no vacío.');
    }
  };

  function validar(id, query) {
    if (!Object.prototype.hasOwnProperty.call(VALIDADORES, id)) {
      return no('No se encontró el validador para este reto.');
    }
    var entrada = String(query || '');
    if (entrada.length > MAX_INPUT) {
      return no('La consulta es demasiado larga (máximo 64 KB).');
    }
    return VALIDADORES[id](entrada);
  }

  var api = { validar: validar, total: Object.keys(VALIDADORES).length };
  root.NoSqlComprobar = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
