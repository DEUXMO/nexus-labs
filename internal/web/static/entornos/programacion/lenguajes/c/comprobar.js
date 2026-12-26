// Comprobador de los retos de C. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { variable: valor }, tipos: { variable: 'int' }, datos: { variable: valor }, salida: [línea, …], muestra: [texto, …],
//     no_muestra: [texto, …], mayusculas_da_igual: bool, mensaje: 'si falla' }
// «entradas» cambia el valor con que se crean esas variables, para comprobar que el programa funciona con otros números.
// Una función se prueba sola, sin pasar por main:
//   { llama: 'sumar', args: [2, 3], devuelve: 5, queda: [null, [1, 2]], salida: […], … }
// «queda» es cómo tiene que terminar cada dato que la función puede cambiar (null: da igual).
// Junto a los casos: usa / no_usa: [{ texto, mensaje }], palabras que el programa tiene que llevar o no, y
// sin_fugas: true, si toda la memoria pedida con malloc tiene que devolverse.
(function (raiz) {
  'use strict';

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function ver(v) {
    if (Array.isArray(v)) return v.length > 12 ? v.slice(0, 12).map(ver).join(', ') + '…' : v.map(ver).join(', ');
    if (v && v.como) return v.como;
    if (v && typeof v === 'object') return '{' + Object.keys(v).map(function (k) { return k + ': ' + ver(v[k]); }).join(', ') + '}';
    return v === null ? 'nada' : typeof v === 'number' ? String(v) : '"' + v + '"';
  }
  function mejor(v) { return v === '' || (Array.isArray(v) && !v.length) ? 'vacío' : ver(v); }
  // Dos resultados son iguales si lo son sus partes. Con decimales se perdona lo que se pierde al redondear.
  function igual(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
    if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every(function (x, i) { return igual(a[i], x); });
    if (b && typeof b === 'object') return !!a && Object.keys(b).every(function (k) { return igual(a[k], b[k]); });
    return a === b;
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
  var TIPOS = {
    int: 'un número entero: usa `int`.', long: 'un número entero grande: usa `long`.', double: 'un número con decimales: usa `double`.',
    char: 'una letra: usa `char`.', 'int[]': 'varios números: usa `int`, con corchetes después del nombre.', 'int *': 'la dirección de un entero: usa `int *`.', texto: 'un texto: usa `char`, con corchetes después del nombre.'
  };

  // El primer motivo por el que un caso no se cumple, o '' si está bien.
  function revisar(caso, r) {
    var antes = caso.llama ? 'al llamar a `' + r.llamada + '`, ' : cuando(caso.entradas), quien = caso.llama ? 'la función' : 'el programa';
    var i, n;
    if (caso.llama) {
      if (r.falta) return r.falta;
      if (caso.devuelve !== undefined) {
        if (r.devuelve === undefined) return '`' + caso.llama + '` es `void` y no devuelve nada. Cambia `void` por el tipo de lo que devuelve.';
        if (!igual(r.devuelve, caso.devuelve)) return caso.mensaje || mayuscula(antes + 'devuelve ' + ver(r.nombrar(r.devuelve, -1)) + ' y debería devolver ' + ver(r.nombrar(caso.devuelve, -1)) + '.');
      }
      for (i = 0; i < (caso.queda || []).length; i++) {
        if (caso.queda[i] === null || igual(r.quedan[i], caso.queda[i])) continue;
        var toca = r.nombrar(caso.queda[i], i), hay = r.nombrar(r.quedan[i], i), cual = r.nombres[i];
        // En una lista de fichas se señala la primera que no coincide.
        if (Array.isArray(toca) && Array.isArray(hay) && toca.length > 1 && toca[0] && typeof toca[0] === 'object') {
          for (var j = 0; j < toca.length - 1 && igual(r.quedan[i][j], caso.queda[i][j]); j++);
          toca = toca[j]; hay = hay[j]; cual += '[' + j + ']';
        }
        return caso.mensaje || mayuscula(antes + '`' + cual + '` debería quedar ' + mejor(toca) + ', y queda ' + mejor(hay) + '.');
      }
    }
    var nombres = Object.keys(caso.tipos || {}).concat(Object.keys(caso.entradas || {}), Object.keys(caso.datos || {}));
    for (i = 0; i < nombres.length; i++) {
      n = nombres[i];
      if (!tiene(r.datos, n)) return 'Falta la variable `' + n + '`. Créala con ese nombre exacto, en minúsculas.';
      if (tiene(caso.entradas || {}, n) && !r.datos[n].conValor) return 'Dale a `' + n + '` su valor en la misma línea donde la creas, con `=`.';
      if (tiene(caso.tipos || {}, n) && r.datos[n].tipo !== caso.tipos[n]) return '`' + n + '` tiene que guardar ' + (TIPOS[caso.tipos[n]] || 'un `' + caso.tipos[n] + '`.');
    }
    var datos = Object.keys(caso.datos || {});
    for (i = 0; i < datos.length; i++) {
      n = datos[i];
      if (!igual(r.datos[n].valor, caso.datos[n])) {
        return caso.mensaje || mayuscula(antes + 'al final `' + n + '` vale ' + ver(r.datos[n].valor) + ' y debería valer ' + ver(caso.datos[n]) + '.');
      }
    }
    var salida = lineas(r.texto);
    if (caso.salida) {
      var mismas = salida.length === caso.salida.length && salida.every(function (l, k) { return l === caso.salida[k]; });
      if (!mismas) {
        if (!caso.mensaje && salida.length < caso.salida.length && salida.join('') === caso.salida.join('')) return 'El texto está bien, pero sale todo pegado. Añade `\\n` al final de cada línea, antes de las comillas que cierran.';
        // Con muchas líneas, se señala la primera que no coincide.
        for (i = 0; i < salida.length && salida[i] === caso.salida[i]; i++);
        if (!caso.mensaje && i > 2) {
          return mayuscula(antes + (i >= caso.salida.length ? 'sobra la línea ' + (i + 1) + ': «' + salida[i] + '».'
            : 'la línea ' + (i + 1) + ' debería ser «' + caso.salida[i] + '»' + (i < salida.length ? ', y es «' + salida[i] + '».' : ', y no hay más líneas.')));
        }
        return caso.mensaje || mayuscula(antes + quien + ' debería mostrar ' + resumen(caso.salida) + ', y muestra ' + (salida.length ? resumen(salida) : 'nada') + '.');
      }
    }
    var todo = salida.join('\n');
    var norma = function (s) { return caso.mayusculas_da_igual ? s.toLowerCase() : s; };
    for (i = 0; i < (caso.muestra || []).length; i++) {
      if (norma(todo).indexOf(norma(caso.muestra[i])) < 0) {
        return caso.mensaje || mayuscula(antes + quien + ' debería mostrar «' + caso.muestra[i] + '».');
      }
    }
    for (i = 0; i < (caso.no_muestra || []).length; i++) {
      if (norma(todo).indexOf(norma(caso.no_muestra[i])) >= 0) {
        return caso.mensaje || mayuscula(antes + quien + ' no debería mostrar «' + caso.no_muestra[i] + '».');
      }
    }
    return '';
  }

  // El programa sin notas ni textos, para buscar palabras en él.
  function soloCodigo(s) {
    return s.replace(/\/\/.*|\/\*[\s\S]*?(\*\/|$)|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, function (x) { return /^["']/.test(x) ? '""' : ' '; });
  }
  function lleva(codigo, texto) {
    if (/^\w+$/.test(texto)) return new RegExp('(^|\\W)' + texto + '(?!\\w)').test(codigo);
    return codigo.replace(/\s+/g, '').indexOf(texto.replace(/\s+/g, '')) >= 0;
  }

  // correr(codigo, valores, una función con sus datos) es NexusC.correr.
  function evaluar(spec, codigo, correr) {
    var base = correr(codigo);
    var res = { aprobado: false, mensaje: '', detalle: [], salida: lineas(base.texto), linea: null, original: '', preparado: base.preparado };
    if (base.error) {
      res.mensaje = base.error.mensaje;
      res.linea = base.error.linea;
      return res;
    }
    var casos = (spec && spec.casos) || [];
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    for (var i = 0; i < casos.length; i++) {
      var r = casos[i].entradas || casos[i].llama ? correr(codigo, casos[i].entradas, casos[i].llama && { fn: casos[i].llama, args: casos[i].args }) : base;
      var motivo = r.error ? (casos[i].llama ? 'al llamar a `' + r.llamada + '`, ' : cuando(casos[i].entradas)) + 'el programa se detiene. ' + r.error.mensaje : revisar(casos[i], r);
      if (!motivo && spec.sin_fugas && r.sinLiberar.length) motivo = 'El resultado es correcto, pero la memoria pedida en la línea ' + r.sinLiberar[0] + ' no se devuelve. Cada `malloc` necesita su `free`.';
      if (motivo) { res.mensaje = mayuscula(motivo); return res; }
    }
    var solo = soloCodigo(codigo);
    var falta = (spec.usa || []).filter(function (u) { return !lleva(solo, u.texto); })[0] || (spec.no_usa || []).filter(function (u) { return lleva(solo, u.texto); })[0];
    if (falta) { res.mensaje = falta.mensaje; return res; }
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';
  function limpio(s) { return s.replace(/`/g, ''); }

  function ejecutar(codigo) {
    var r = raiz.NexusC.correr(codigo);
    return {
      salida: r.preparado ? lineas(r.texto) : [SIN_EMPEZAR],
      error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: '' } : null
    };
  }

  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusC.correr);
    r.mensaje = limpio(r.mensaje);
    if (!r.preparado) r.salida = [SIN_EMPEZAR];
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).c = { ejecutar: ejecutar, comprobar: comprobar };
})(typeof self !== 'undefined' ? self : this);
