// Comprobador de los retos de COBOL. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { DATO: valor }, datos: { DATO: valor }, salida: [línea, …], muestra: [texto, …],
//     no_muestra: [texto, …], mayusculas_da_igual: bool, mensaje: 'si falla' }
// «entradas» cambia el VALUE de esos datos, para comprobar que el programa funciona con otros números.
(function (raiz) {
  'use strict';

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function ver(v) { return typeof v === 'number' ? String(v) : '"' + v + '"'; }
  function resumen(lineas) {
    var t = lineas.slice(0, 6).map(function (l) { return '«' + l + '»'; }).join(', ');
    return lineas.length > 6 ? t + '…' : t;
  }
  function cuando(entradas) {
    var n = Object.keys(entradas || {});
    return n.length ? 'Con ' + n.map(function (k) { return k + ' = ' + ver(entradas[k]); }).join(' y ') + ', ' : '';
  }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function corta(l) { return l.length > 60 ? l.slice(0, 60) + '…' : l; }
  // Con varias líneas se dice cuál es la primera distinta; el aula pone las dos salidas juntas («comparar»).
  function distinta(debe, sale) {
    if (debe.length < 3 || !sale.length) return 'el programa debería mostrar ' + resumen(debe) + ', y muestra ' + (sale.length ? resumen(sale) : 'nada') + '.';
    var k = 0;
    while (k < debe.length && k < sale.length && debe[k] === sale[k]) k++;
    if (k === sale.length) return 'faltan líneas: después de «' + corta(sale[k - 1]) + '» debería salir «' + debe[k] + '».';
    if (k === debe.length) return 'sobran líneas: el programa tenía que terminar en «' + debe[k - 1] + '», y después muestra «' + corta(sale[k]) + '».';
    return 'la línea ' + (k + 1) + ' debería ser «' + debe[k] + '», y es «' + corta(sale[k]) + '».';
  }
  function caida(r) {
    return r.cayo ? ' Además, falta `STOP RUN.` antes del párrafo `' + r.cayo + '`: el programa siguió bajando y lo hizo otra vez.' : '';
  }

  // El primer motivo por el que un caso no se cumple, o '' si está bien.
  function revisar(caso, r) {
    var antes = cuando(caso.entradas);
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
      if ((d.tipo === 'numero') !== (typeof debe === 'number')) {
        return '`' + n + '` tiene que guardar ' + (typeof debe === 'number' ? 'un número: usa `PIC 9`.' : 'un texto: usa `PIC X`.');
      }
      if (d.valor !== debe) {
        return caso.mensaje || mayuscula(antes + 'al final `' + n + '` vale ' + ver(d.valor) + ' y debería valer ' + ver(debe) + '.' + (debe < 0 && d.valor === -debe ? ' Las cifras están bien, pero se perdió el signo.' : '') + caida(r));
      }
    }
    var salida = r.salida.map(function (l) { return l.replace(/\s+$/, ''); });
    if (caso.salida) {
      var igual = salida.length === caso.salida.length && salida.every(function (l, k) { return l === caso.salida[k]; });
      if (!igual) {
        return {
          mensaje: caso.mensaje || mayuscula(antes + distinta(caso.salida, salida)) + caida(r),
          comparar: caso.salida.length > 2 && salida.length ? { tuyo: salida.slice(0, 20).map(corta).join('\n'), esperado: caso.salida.join('\n') } : null
        };
      }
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

  // correr(codigo, valores) es NexusCobol.correr.
  function evaluar(spec, codigo, correr) {
    var base = correr(codigo);
    var res = { aprobado: false, mensaje: '', detalle: [], salida: base.salida, linea: null, original: '', preparado: base.preparado };
    if (base.error) {
      res.mensaje = base.error.mensaje;
      res.linea = base.error.linea;
      return res;
    }
    var casos = (spec && spec.casos) || [];
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    for (var i = 0; i < casos.length; i++) {
      var r = casos[i].entradas ? correr(codigo, casos[i].entradas) : base;
      var motivo = r.error ? cuando(casos[i].entradas) + 'el programa se detiene. ' + r.error.mensaje : revisar(casos[i], r);
      if (motivo) { res.mensaje = mayuscula(motivo.mensaje || motivo); res.comparar = motivo.comparar || null; return res; }
    }
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';
  function limpio(s) { return s.replace(/`/g, ''); }

  function ejecutar(codigo) {
    var r = raiz.NexusCobol.correr(codigo);
    return {
      salida: r.preparado ? r.salida : [SIN_EMPEZAR],
      error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: '' } : null
    };
  }

  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusCobol.correr);
    r.mensaje = limpio(r.mensaje);
    if (!r.preparado) r.salida = [SIN_EMPEZAR];
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).cob = { ejecutar: ejecutar, comprobar: comprobar };
})(typeof self !== 'undefined' ? self : this);
