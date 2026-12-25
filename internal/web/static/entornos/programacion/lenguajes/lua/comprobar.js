// Comprobador de los retos de Lua. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { variable: valor }, tipos: { variable: 'numero' }, datos: { variable: valor }, salida: [línea, …], muestra: [texto, …],
//     no_muestra: [texto, …], mayusculas_da_igual: bool, mensaje: 'si falla' }
// «entradas» cambia el valor con que se crean esas variables, para comprobar que el programa funciona con otros números.
(function (raiz) {
  'use strict';

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function ver(v) { return typeof v === 'number' ? String(v) : '"' + v + '"'; }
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
          res.aprobado = true;
          res.mensaje = 'Reto superado.';
          return res;
        }
        return correr(codigo, casos[i].entradas, ver).then(function (r) {
          var motivo = r.error ? cuando(casos[i].entradas) + 'el programa se detiene. ' + r.error.mensaje : revisar(casos[i], r);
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
