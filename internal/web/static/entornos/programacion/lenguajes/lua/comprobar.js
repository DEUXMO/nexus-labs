// Comprobador de los retos de Lua. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { variable: valor }, tipos: { variable: 'numero' }, datos: { variable: valor }, salida: [línea, …], muestra: [texto, …],
//     no_muestra: [texto, …], mayusculas_da_igual: bool, mensaje: 'si falla' }
// «entradas» cambia el valor con que se crean esas variables, para comprobar que el programa funciona con otros números.
// También se puede preguntar por lo que vale algo cuando el programa ya terminó:
//   { prueba: 'mayor(3, 8)', da: 8 } o { prepara: 'local c = crear()', prueba: 'c(), c()', dan: [1, 2], salida: [línea, …] }
// Ahí «salida» es solo lo que muestra la prueba.
// Junto a los casos: usa / no_usa: [{ texto, mensaje }], palabras que el programa tiene que llevar o no.
(function (raiz) {
  'use strict';

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  // Un valor, escrito como en Lua.
  function ver(v) {
    if (v === null || v === undefined) return 'nil';
    if (Array.isArray(v)) return '{' + v.slice(0, 12).map(ver).join(', ') + (v.length > 12 ? ', …' : '') + '}';
    if (typeof v === 'object') return tiene(v, '\0') ? { 'function': 'una función' }[v['\0']] || 'una tabla' : '{' + Object.keys(v).map(function (k) { return (/^[A-Za-z_]\w*$/.test(k) ? k : '[' + (/^-?\d+$/.test(k) ? k : '"' + k + '"') + ']') + ' = ' + ver(v[k]); }).join(', ') + '}';
    return typeof v === 'string' ? '"' + v + '"' : String(v);
  }
  // Dos valores son iguales si lo son sus partes. Con decimales se perdona lo que se pierde al redondear.
  function iguales(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
    if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every(function (x, i) { return iguales(a[i], x); });
    if (b && typeof b === 'object') return !!a && typeof a === 'object' && !Array.isArray(a) && Object.keys(a).length === Object.keys(b).length && Object.keys(b).every(function (k) { return iguales(a[k], b[k]); });
    return (a === undefined ? null : a) === b;
  }
  function resumen(varias) {
    var t = varias.slice(0, 6).map(function (l) { return '«' + l + '»'; }).join(', ');
    return varias.length > 6 ? t + '…' : t;
  }
  function cuando(entradas) {
    var n = Object.keys(entradas || {});
    return n.length ? 'Con ' + n.map(function (k) { return k + ' = ' + ver(entradas[k]); }).join(' y ') + ', ' : '';
  }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Lo mostrado, en líneas. El último salto no cuenta como una línea vacía más.
  function lineas(texto) {
    var l = texto.split('\n').map(function (x) { return x.replace(/\s+$/, ''); });
    if (l[l.length - 1] === '') l.pop();
    return l;
  }
  var TIPOS = { numero: 'un número, sin comillas.', texto: 'un texto, entre comillas.' };

  // Lo que valen unas expresiones al terminar el programa.
  function revisarPrueba(caso, r) {
    var antes = caso.prepara ? 'Después de `' + caso.prepara.replace(/\n/g, '; ') + '`, ' : '', que = '`' + caso.prueba + '`';
    if (!r.preparado) return 'Quita el `return` que está suelto al final del programa, fuera de las funciones.';
    if (r.error) return antes + 'al pedir ' + que + ' el programa se detiene. ' + r.error.mensaje;
    if (caso.salida) {
      var salida = lineas(r.texto);
      if (salida.join('\n') !== caso.salida.join('\n')) return antes + (caso.prepara ? 'el programa' : que) + ' debería mostrar ' + (caso.salida.length ? resumen(caso.salida) : 'nada') + ', y muestra ' + (salida.length ? resumen(salida) : 'nada') + '.';
    }
    var quiere = tiene(caso, 'dan') ? caso.dan : tiene(caso, 'da') ? [caso.da] : null;
    if (!quiere) return '';
    var da = r.da || [];
    while (da.length && da.length > quiere.length && da[da.length - 1] === null) da = da.slice(0, -1);
    if (da.length <= quiere.length ? iguales(quiere.map(function (_, i) { return da[i] === undefined ? null : da[i]; }), quiere) : false) return '';
    var dice = function (l) { return l.length ? l.map(ver).join(', ') : 'nil'; };
    return antes + que + ' da ' + dice(da) + ' y debería dar ' + dice(quiere) + '.' + (!da.length || da.every(function (x) { return x === null; }) ? ' `nil` es «nada»: o no se devuelve nada, o lo que se devuelve no existe.' : '');
  }

  // El programa sin notas ni textos, para buscar palabras en él.
  function soloCodigo(s) {
    return s.replace(/--\[\[[\s\S]*?(\]\]|$)|--.*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, function (x) { return /^["']/.test(x) ? '""' : ' '; });
  }
  function lleva(codigo, texto) {
    if (/^\w+$/.test(texto)) return new RegExp('(^|\\W)' + texto + '(?!\\w)').test(codigo);
    return codigo.replace(/\s+/g, '').indexOf(texto.replace(/\s+/g, '')) >= 0;
  }

  // El primer motivo por el que un caso no se cumple, o '' si está bien.
  function revisar(caso, r) {
    var antes = cuando(caso.entradas);
    var i, n;
    var nombres = Object.keys(caso.tipos || {}).concat(Object.keys(caso.entradas || {}), Object.keys(caso.datos || {}));
    for (i = 0; i < nombres.length; i++) {
      n = nombres[i];
      if (!r.datos[n] || r.datos[n].tipo === 'nil') return 'Falta la variable `' + n + '`. Créala con ese nombre exacto, en minúsculas.';
      if (r.sinValor === n) return 'Dale a `' + n + '` su valor en la misma línea donde la creas, con `=`.';
      if (tiene(caso.tipos || {}, n) && r.datos[n].tipo !== caso.tipos[n]) return '`' + n + '` tiene que guardar ' + TIPOS[caso.tipos[n]];
    }
    var datos = Object.keys(caso.datos || {});
    for (i = 0; i < datos.length; i++) {
      n = datos[i];
      if (r.datos[n].valor !== caso.datos[n]) {
        return caso.mensaje || mayuscula(antes + 'al final `' + n + '` vale ' + ver(r.datos[n].valor) + ' y debería valer ' + ver(caso.datos[n]) + '.');
      }
    }
    var salida = lineas(r.texto);
    var esperado = (caso.salida || []).concat(caso.muestra || []).join(' ');
    if (/\bnil\b/.test(salida.join(' ')) && !/\bnil\b/.test(esperado)) {
      return 'En pantalla sale `nil`, que quiere decir «no hay nada». Si era un texto, ponlo entre comillas. Si era una variable, revisa que su nombre esté escrito igual que donde la creaste.';
    }
    if (caso.salida) {
      var igual = salida.length === caso.salida.length && salida.every(function (l, k) { return l === caso.salida[k]; });
      if (!igual) {
        return caso.mensaje || mayuscula(antes + 'el programa debería mostrar ' + resumen(caso.salida) + ', y muestra ' + (salida.length ? resumen(salida) : 'nada') + '.');
      }
    }
    var todo = salida.join('\n');
    var norma = function (s) { return caso.mayusculas_da_igual ? s.toLowerCase() : s; };
    for (i = 0; i < (caso.muestra || []).length; i++) {
      if (norma(todo).indexOf(norma(caso.muestra[i])) < 0) {
        return caso.mensaje || mayuscula(antes + 'el programa debería mostrar «' + caso.muestra[i] + '».');
      }
    }
    for (i = 0; i < (caso.no_muestra || []).length; i++) {
      if (norma(todo).indexOf(norma(caso.no_muestra[i])) >= 0) {
        return caso.mensaje || mayuscula(antes + 'el programa no debería mostrar «' + caso.no_muestra[i] + '».');
      }
    }
    return '';
  }

  // correr(codigo, entradas, ver) es NexusLua.correr: devuelve una promesa.
  function evaluar(spec, codigo, correr) {
    var casos = (spec && spec.casos) || [];
    var ver = [];
    casos.forEach(function (c) {
      [c.tipos, c.entradas, c.datos].forEach(function (d) {
        Object.keys(d || {}).forEach(function (n) { if (ver.indexOf(n) < 0) ver.push(n); });
      });
    });
    return correr(codigo).then(function (base) {
      var res = { aprobado: false, mensaje: '', detalle: [], salida: lineas(base.texto), linea: null, original: '', preparado: base.preparado };
      if (base.error) {
        res.mensaje = base.error.mensaje;
        res.linea = base.error.linea;
        res.original = base.error.original;
        return res;
      }
      if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
      function seguir(i) {
        if (i === casos.length) {
          var solo = soloCodigo(codigo);
          var falta = (spec.usa || []).filter(function (u) { return !lleva(solo, u.texto); })[0] || (spec.no_usa || []).filter(function (u) { return lleva(solo, u.texto); })[0];
          if (falta) { res.mensaje = falta.mensaje; return res; }
          res.aprobado = true;
          res.mensaje = 'Reto superado.';
          return res;
        }
        var c = casos[i];
        return correr(codigo, c.entradas, c.prueba ? [] : ver, c.prueba && { prepara: c.prepara, pide: c.prueba }).then(function (r) {
          var motivo = c.prueba ? (c.mensaje && revisarPrueba(c, r) ? c.mensaje : revisarPrueba(c, r)) : r.error ? cuando(casos[i].entradas) + 'el programa se detiene. ' + r.error.mensaje : revisar(casos[i], r);
          if (!motivo) return seguir(i + 1);
          res.mensaje = mayuscula(motivo);
          return res;
        });
      }
      return seguir(0);
    });
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';
  function limpio(s) { return s.replace(/`/g, ''); }

  function ejecutar(codigo) {
    return raiz.NexusLua.correr(codigo).then(function (r) {
      return {
        salida: r.preparado ? lineas(r.texto) : [SIN_EMPEZAR],
        error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: r.error.original } : null
      };
    });
  }

  function comprobar(spec, codigo) {
    return evaluar(spec, codigo, raiz.NexusLua.correr).then(function (r) {
      r.mensaje = limpio(r.mensaje);
      if (!r.preparado) r.salida = [SIN_EMPEZAR];
      return r;
    });
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).lua = { ejecutar: ejecutar, comprobar: comprobar };
})(typeof self !== 'undefined' ? self : this);
