// Comprobador de los retos de ensamblador. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con datos (internal/contenido):
//   { casos: [{ entradas: { a1: 500 }, registros: { a0: 380 }, mensaje: 'si falla' }],
//     usa: [{ texto: '0b', veces: 1, mensaje }],
//     maquina: 'mensaje si alguna línea no está escrita como número (.word)' }
// «entradas» son los registros que ya traen un valor al empezar.
(function (raiz) {
  'use strict';

  function lista(registros) {
    return Object.keys(registros).map(function (n) { return '`' + n + '` = ' + registros[n]; }).join(' y ');
  }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Lo que se enseña en la terminal: cada línea con su número y cómo quedan los registros.
  function informe(r, entradas, hex) {
    var salida = [];
    if (entradas && Object.keys(entradas).length) {
      salida.push('Al empezar: ' + lista(entradas).replace(/`/g, '').replace(' y ', ', '), '');
    }
    if (!r.programa.length) return salida.concat('El programa no tiene instrucciones.');
    salida.push('Lenguaje máquina');
    var linea = 0;
    r.programa.forEach(function (p) {
      salida.push('  ' + hex(p.codigo) + (p.linea === linea ? '' : '   ' + p.texto));
      linea = p.linea;
    });
    salida.push('', 'Registros al terminar');
    return salida.concat(r.usados.map(function (n) { return '  ' + n + ' = ' + r.registros[n]; }));
  }

  function evaluar(spec, codigo, correr) {
    var casos = (spec && spec.casos) || [];
    var primera = casos.length ? casos[0].entradas : null;
    var base = correr(codigo, primera);
    var res = { aprobado: false, mensaje: '', linea: null, base: base, pasos: [] };
    function no(mensaje, linea) { res.mensaje = mayuscula(mensaje); res.linea = linea || null; return res; }
    if (base.error) return no(base.error.mensaje, base.error.linea);
    if (!casos.length) return no('Este reto no tiene comprobación.');
    if (!base.programa.length) return no('Todavía no hay ninguna instrucción. Escribe la primera.');
    if (spec.maquina) {
      for (var j = 0; j < base.programa.length; j++) {
        if (!base.programa[j].directo) return no(spec.maquina, base.programa[j].linea);
      }
    }
    for (var i = 0; i < casos.length; i++) {
      var c = casos[i];
      var r = i ? correr(codigo, c.entradas) : base;
      var nombres = Object.keys(c.registros);
      for (var k = 0; k < nombres.length; k++) {
        var n = nombres[k];
        if (r.registros[n] !== c.registros[n]) {
          return no(c.mensaje || (c.entradas ? 'si al empezar ' + lista(c.entradas) + ', ' : '') + 'al terminar `' + n + '` vale ' +
            r.registros[n] + ' y debería valer ' + c.registros[n] + '.');
        }
      }
    }
    var limpio = String(codigo).replace(/#.*/g, '').toLowerCase();
    var falta = (spec.usa || []).filter(function (u) { return limpio.split(u.texto).length - 1 < (u.veces || 1); })[0];
    if (falta) return no(falta.mensaje);
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    res.pasos = base.pasos;
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  function limpiar(s) { return s.replace(/`/g, ''); }
  function entradasDe(spec) { return ((spec && spec.casos && spec.casos[0]) || {}).entradas; }
  var SIN_EMPEZAR = ['El programa no llegó a ejecutarse.'];

  function ejecutar(codigo, spec) {
    var r = raiz.NexusRiscv.correr(codigo, entradasDe(spec));
    return {
      salida: r.error ? SIN_EMPEZAR : informe(r, entradasDe(spec), raiz.NexusRiscv.hex),
      error: r.error ? { linea: r.error.linea, mensaje: limpiar(r.error.mensaje), original: '' } : null,
      pasos: r.error ? [] : r.pasos
    };
  }

  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusRiscv.correr);
    r.mensaje = limpiar(r.mensaje);
    r.salida = r.base.error ? SIN_EMPEZAR : informe(r.base, entradasDe(spec), raiz.NexusRiscv.hex);
    delete r.base;
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar, informe: informe };
  else {
    (raiz.NexusMotores = raiz.NexusMotores || {}).asm = {
      ejecutar: ejecutar, comprobar: comprobar, lateral: raiz.NexusRiscv.codigos
    };
  }
})(typeof self !== 'undefined' ? self : this);
