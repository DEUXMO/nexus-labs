// Comprobador de los retos de Fortran. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { variable: valor }, tipos: { variable: 'real' }, datos: { variable: valor }, salida: [línea, …], usa: [texto, …], mensaje: 'si falla' }
// «entradas» cambia el valor con que se declaran esas variables, para comprobar que el programa funciona con otros números.
(function (raiz) {
  'use strict';

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function ver(v) { return Array.isArray(v) ? '[' + v.map(ver).join(', ') + ']' : typeof v === 'number' ? String(Math.round(v * 1e4) / 1e4) : String(v); }
  function cuando(entradas) {
    var n = Object.keys(entradas || {});
    return n.length ? 'Con ' + n.map(function (k) { return k + ' = ' + ver(entradas[k]); }).join(' y ') + ', ' : '';
  }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Lo mostrado, en líneas. Fortran rellena con espacios: los de más no cuentan.
  function lineas(texto) {
    var l = texto.split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); });
    if (l[l.length - 1] === '') l.pop();
    return l;
  }
  // Dos líneas son iguales si lo son sus palabras y sus números: 16.5 y 16.5000000 valen lo mismo, y 98.5999985 es 98.6.
  function iguales(a, b) {
    var x = a.split(' '), y = b.split(' ');
    return x.length === y.length && x.every(function (p, i) {
      if (p === y[i]) return true;
      if (!/^-?\d*\.?\d*(E[+-]\d+)?$/.test(p) || !/\d/.test(p) || !/\d/.test(y[i])) return false;
      var m = Number(p), n = Number(y[i]);
      return Math.abs(m - n) <= 1e-5 * Math.max(1, Math.abs(n));
    });
  }
  // Como se lee mejor en un aviso: 16.5000000 es 16.5.
  function corta(l) { return l.replace(/(\d+\.\d{5,})(?![\dE])/g, function (n) { return String(Number(Number(n).toPrecision(7))); }); }
  var TIPOS = { integer: 'un número entero: usa `integer`.', real: 'un número con decimales: usa `real`.', character: 'un texto: usa `character`.', logical: 'verdadero o falso: usa `logical`.' };

  // El primer motivo por el que un caso no se cumple, o '' si está bien. Si lo que falla es la pantalla, va con
  // «comparar»: el aula pone lo mostrado junto a lo esperado.
  function revisar(caso, r, codigo) {
    var antes = cuando(caso.entradas), i, n;
    var nombres = Object.keys(caso.tipos || {}).concat(Object.keys(caso.entradas || {}), Object.keys(caso.datos || {}));
    for (i = 0; i < nombres.length; i++) {
      n = nombres[i];
      if (!tiene(r.datos, n) || !r.datos[n].declarada) return caso.mensaje || 'Falta declarar la variable `' + n + '`, con ese nombre exacto.';
      if (tiene(caso.entradas || {}, n) && !r.datos[n].conValor) return 'Dale a `' + n + '` su valor en la misma línea donde lo declaras, con `=`.';
      if (tiene(caso.entradas || {}, n) && Array.isArray(caso.entradas[n]) && r.datos[n].n !== caso.entradas[n].length) return 'En `' + n + '` tienen que caber ' + caso.entradas[n].length + ' números.';
      if (tiene(caso.tipos || {}, n) && r.datos[n].tipo !== caso.tipos[n]) return caso.mensaje || '`' + n + '` tiene que guardar ' + TIPOS[caso.tipos[n]];
    }
    var datos = Object.keys(caso.datos || {});
    for (i = 0; i < datos.length; i++) {
      n = datos[i];
      if (!iguales(ver(r.datos[n].valor), ver(caso.datos[n]))) return caso.mensaje || mayuscula(antes + 'al final `' + n + '` vale ' + ver(r.datos[n].valor) + ' y debería valer ' + ver(caso.datos[n]) + '.');
    }
    if (caso.salida) {
      var salida = lineas(r.texto);
      if (salida.length !== caso.salida.length || !salida.every(function (l, k) { return iguales(l, caso.salida[k]); })) {
        return caso.mensaje || {
          mensaje: antes + (salida.length ? 'el programa funciona, pero no muestra lo que pide la tarea.' : 'el programa todavía no muestra nada.'),
          comparar: { tuyo: salida.slice(0, 20).map(corta).join('\n'), esperado: caso.salida.join('\n') }
        };
      }
    }
    var limpio = ' ' + codigo.replace(/!.*$/gm, '').replace(/'[^'\n]*'|"[^"\n]*"/g, ' ').toLowerCase().replace(/\s+/g, ' ') + ' ';
    for (i = 0; i < (caso.usa || []).length; i++) {
      if (!new RegExp('(^|[^a-z0-9_])' + caso.usa[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' ?') + '([^a-z0-9_]|$)').test(limpio)) return caso.mensaje || 'El resultado está bien, pero falta usar `' + caso.usa[i] + '`.';
    }
    return '';
  }

  // correr(codigo, valores) es NexusFortran.correr.
  function evaluar(spec, codigo, correr) {
    var base = correr(codigo);
    var res = { aprobado: false, mensaje: '', detalle: [], salida: lineas(base.texto), linea: null, original: '', preparado: base.preparado, base: base };
    if (base.error) {
      res.mensaje = base.error.mensaje;
      res.linea = base.error.linea;
      return res;
    }
    var casos = (spec && spec.casos) || [];
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    for (var i = 0; i < casos.length; i++) {
      var r = casos[i].entradas ? correr(codigo, casos[i].entradas) : base;
      var motivo = r.error ? cuando(casos[i].entradas) + 'el programa se detiene. ' + r.error.mensaje : revisar(casos[i], r, codigo);
      if (motivo) { res.mensaje = mayuscula(motivo.mensaje || motivo); res.comparar = motivo.comparar || null; return res; }
    }
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';
  function limpio(s) { return s.replace(/`/g, ''); }
  function visto(r) { // tal como sale de Fortran, con su espacio de delante
    if (!r.preparado) return [SIN_EMPEZAR];
    var l = r.texto.split('\n').map(function (x) { return x.replace(/\s+$/, ''); });
    l.pop();
    return l;
  }
  function ejecutar(codigo) {
    var r = raiz.NexusFortran.correr(codigo);
    return { salida: visto(r), error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: '' } : null };
  }
  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusFortran.correr);
    r.mensaje = limpio(r.mensaje);
    r.salida = visto(r.base);
    delete r.base;
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).ftn = { ejecutar: ejecutar, comprobar: comprobar };
})(typeof self !== 'undefined' ? self : this);
