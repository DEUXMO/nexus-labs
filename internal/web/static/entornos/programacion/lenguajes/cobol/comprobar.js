// Comprobador de los retos de COBOL. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { DATO: valor }, datos: { DATO: valor }, salida: [línea, …], muestra: [texto, …],
//     no_muestra: [texto, …], mayusculas_da_igual: bool, mensaje: 'si falla',
//     archivos: { 'ventas.txt': [línea, …] }, escribe: { 'informe.txt': [línea, …] } }
// «entradas» cambia el VALUE de esos datos, para comprobar que el programa funciona con otros números.
// «archivos» cambia los de ejemplo, y «escribe» es lo que el programa tiene que dejar escrito.
(function (raiz) {
  'use strict';

  // Los archivos que cualquier programa puede leer. Los usan los retos de COB-8 y no salen del navegador.
  var ARCHIVOS = {
    'ventas.txt': [        // producto (10), cantidad (3), precio (3 y 2 decimales)
      'Pan       12000050',
      'Leche     04500125',
      'Cafe      00800990',
      'Queso     00501400'
    ],
    'movimientos.txt': [   // cuenta (4), tipo (1), monto (5 y 2 decimales)
      '1001D0050000',
      '1002R0008050',
      '1001R0012000',
      '1003D0025075'
    ]
  };
  function disco(caso) {
    var todos = {};
    Object.keys(ARCHIVOS).forEach(function (n) { todos[n] = ARCHIVOS[n]; });
    Object.keys((caso && caso.archivos) || {}).forEach(function (n) { todos[n] = caso.archivos[n]; });
    return todos;
  }

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function ver(v) { return typeof v === 'number' ? String(v) : '"' + v + '"'; }
  function resumen(lineas) {
    var t = lineas.slice(0, 6).map(function (l) { return '«' + l + '»'; }).join(', ');
    return lineas.length > 6 ? t + '…' : t;
  }
  function cuando(caso) {
    var n = Object.keys(caso.entradas || {}).map(function (k) { return k + ' = ' + ver(caso.entradas[k]); });
    Object.keys(caso.archivos || {}).forEach(function (k) { n.push(caso.archivos[k].length ? 'otras líneas en `' + k + '`' : 'el archivo `' + k + '` vacío'); });
    return n.length ? 'Con ' + n.join(' y ') + ', ' : '';
  }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function corta(l) { return l.length > 60 ? l.slice(0, 60) + '…' : l; }
  // Con varias líneas se dice cuál es la primera distinta; el aula pone las dos salidas juntas («comparar»).
  function distinta(debe, sale, archivo) {
    if (archivo && !debe.length) return '`' + archivo + '` debería quedar vacío, y tiene ' + resumen(sale) + '.';
    if (debe.length < 3 || !sale.length) {
      return archivo ? 'en `' + archivo + '` debería quedar ' + resumen(debe) + ', y ' + (sale.length ? 'queda ' + resumen(sale) : 'está vacío') + '.'
        : 'el programa debería mostrar ' + resumen(debe) + ', y muestra ' + (sale.length ? resumen(sale) : 'nada') + '.';
    }
    if (archivo) return 'en `' + archivo + '`, ' + distinta(debe, sale).replace('el programa tenía que terminar', 'tenía que terminar').replace('y después muestra', 'y después hay');
    var k = 0;
    while (k < debe.length && k < sale.length && debe[k] === sale[k]) k++;
    if (k === sale.length) return 'faltan líneas: después de «' + corta(sale[k - 1]) + '» debería salir «' + debe[k] + '».';
    if (k === debe.length) return 'sobran líneas: el programa tenía que terminar en «' + debe[k - 1] + '», y después muestra «' + corta(sale[k]) + '».';
    return 'la línea ' + (k + 1) + ' debería ser «' + debe[k] + '», y ' + (sale[k] ? 'es «' + corta(sale[k]) + '».' : 'está en blanco.');
  }
  function caida(r) {
    return r.cayo ? ' Además, falta `STOP RUN.` antes del párrafo `' + r.cayo + '`: el programa siguió bajando y lo hizo otra vez.' : '';
  }

  function sinCola(l) { return l.replace(/\s+$/, ''); }
  function iguales(a, b) { return a.length === b.length && a.every(function (l, k) { return l === b[k]; }); }
  function juntas(debe, sale) {
    return debe.length > 2 && sale.length ? { tuyo: sale.slice(0, 20).map(corta).join('\n'), esperado: debe.join('\n') } : null;
  }

  // El primer motivo por el que un caso no se cumple, o '' si está bien.
  function revisar(caso, r) {
    var antes = cuando(caso);
    var nombres = Object.keys(caso.entradas || {});
    for (var i = 0; i < nombres.length; i++) {
      if (!tiene(r.datos, nombres[i])) return 'Falta el dato `' + nombres[i] + '`. Créalo con ese nombre exacto en `WORKING-STORAGE SECTION`.';
      if (!r.datos[nombres[i]].conValor) return 'Dale a `' + nombres[i] + '` su valor inicial con `VALUE`, en su línea `01`.';
    }
    var datos = Object.keys(caso.datos || {});
    for (i = 0; i < datos.length; i++) {
      var n = datos[i];
      var debe = caso.datos[n];
      var d = r.datos[n];
      if (!d) return 'Falta el dato `' + n + '`. Créalo con ese nombre exacto en `WORKING-STORAGE SECTION`.';
      if (Array.isArray(debe) !== Array.isArray(d.valor)) return Array.isArray(debe) ? '`' + n + '` tiene que ser una tabla: le falta `OCCURS`.' : '`' + n + '` tiene que ser un solo dato, sin `OCCURS`.';
      if (Array.isArray(debe)) {
        if (d.valor.length !== debe.length) return 'La tabla `' + n + '` tiene ' + d.valor.length + ' casillas y necesita ' + debe.length + '.';
        for (var c = 0; c < debe.length; c++) {
          if (d.valor[c] !== debe[c]) return caso.mensaje || mayuscula(antes + 'al final `' + n + '(' + (c + 1) + ')` vale ' + ver(d.valor[c]) + ' y debería valer ' + ver(debe[c]) + '.' + caida(r));
        }
        continue;
      }
      if ((d.tipo === 'numero') !== (typeof debe === 'number')) {
        return '`' + n + '` tiene que guardar ' + (typeof debe === 'number' ? 'un número: usa `PIC 9`.' : 'un texto: usa `PIC X`.');
      }
      if (d.valor !== debe) {
        return caso.mensaje || mayuscula(antes + 'al final `' + n + '` vale ' + ver(d.valor) + ' y debería valer ' + ver(debe) + '.' + (debe < 0 && d.valor === -debe ? ' Las cifras están bien, pero se perdió el signo.' : '') + caida(r));
      }
    }
    var escritos = Object.keys(caso.escribe || {});
    for (i = 0; i < escritos.length; i++) {
      var a = escritos[i];
      if (!tiene(r.archivos, a)) return mayuscula(antes + 'el programa no escribe el archivo `' + a + '`. Ábrelo con `OPEN OUTPUT` y revisa su nombre en el `SELECT`.');
      var lineas = r.archivos[a].map(sinCola);
      if (!iguales(lineas, caso.escribe[a])) {
        return { mensaje: caso.mensaje || mayuscula(antes + distinta(caso.escribe[a], lineas, a)) + caida(r), comparar: juntas(caso.escribe[a], lineas) };
      }
    }
    var salida = r.salida.map(sinCola);
    if (caso.salida && !iguales(salida, caso.salida)) {
      return { mensaje: caso.mensaje || mayuscula(antes + distinta(caso.salida, salida)) + caida(r), comparar: juntas(caso.salida, salida) };
    }
    var todo = salida.join('\n');
    var norma = function (s) { return caso.mayusculas_da_igual ? s.toLowerCase() : s; };
    for (i = 0; i < (caso.muestra || []).length; i++) {
      if (norma(todo).indexOf(norma(caso.muestra[i])) < 0) {
        return caso.mensaje || mayuscula(antes + 'el programa debería mostrar ' + resumen(caso.muestra[i].split('\n')) + ', y muestra ' + (todo ? resumen(salida) : 'nada') + '.');
      }
    }
    for (i = 0; i < (caso.no_muestra || []).length; i++) {
      if (norma(todo).indexOf(norma(caso.no_muestra[i])) >= 0) {
        return caso.mensaje || mayuscula(antes + 'el programa no debería mostrar «' + caso.no_muestra[i] + '».');
      }
    }
    return '';
  }

  // correr(codigo, valores, archivos) es NexusCobol.correr.
  function evaluar(spec, codigo, correr) {
    var base = correr(codigo, {}, disco());
    var res = { aprobado: false, mensaje: '', detalle: [], salida: base.salida, archivos: base.archivos, linea: null, original: '', preparado: base.preparado };
    if (base.error) {
      res.mensaje = base.error.mensaje + caida(base);
      res.linea = base.error.linea;
      return res;
    }
    var casos = (spec && spec.casos) || [];
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    for (var i = 0; i < casos.length; i++) {
      var r = casos[i].entradas || casos[i].archivos ? correr(codigo, casos[i].entradas || {}, disco(casos[i])) : base;
      var motivo = r.error ? cuando(casos[i]) + 'el programa se detiene. ' + r.error.mensaje + caida(r) : revisar(casos[i], r);
      if (motivo) { res.mensaje = mayuscula(motivo.mensaje || motivo); res.comparar = motivo.comparar || null; return res; }
    }
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';
  function limpio(s) { return s.replace(/`/g, ''); }

  // Detrás de lo que muestra el programa se enseñan los archivos que dejó escritos.
  function pantalla(r) {
    var s = r.salida.slice();
    Object.keys(r.archivos).forEach(function (n) {
      s.push('── ' + n + (r.archivos[n].length ? ' ──' : ' (vacío) ──'));
      s = s.concat(r.archivos[n]);
    });
    return s;
  }

  function ejecutar(codigo) {
    var r = raiz.NexusCobol.correr(codigo, {}, disco());
    return {
      salida: r.preparado ? pantalla(r) : [SIN_EMPEZAR],
      error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje + caida(r)), original: '' } : null
    };
  }

  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusCobol.correr);
    r.mensaje = limpio(r.mensaje);
    r.salida = r.preparado ? pantalla(r) : [SIN_EMPEZAR];
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar, disco: disco };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).cob = { ejecutar: ejecutar, comprobar: comprobar };
})(typeof self !== 'undefined' ? self : this);
