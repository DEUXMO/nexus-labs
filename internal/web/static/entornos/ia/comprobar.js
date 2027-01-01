// Corrige los retos de IA con lo que contesta motor.py. Corre en el trabajador y en Node (tests/entornos/ia/probar.cjs).
//
// Reglas de «comprobar»:
//   pruebas  [{nombre, codigo, falta}]  Python que usa los archivos del alumno con datos que no ve. Cada una empieza con
//            todo limpio. Puede llamar a debe(), igual() y cerca(), que dicen el motivo; «falta» es el motivo general.
(function (raiz) {
  'use strict';

  // pedir(peticion) → lo que contesta motor.py; explicar(error) → el error de Python en lenguaje sencillo.
  function crear(pedir, explicar) {
    function textoError(e) {
      return (e.archivo ? 'En ' + e.archivo + ': ' : '') + explicar({ tipo: e.tipo, mensaje: e.mensaje, linea: e.linea });
    }

    function suyos(escenario, archivos) {
      var fijos = escenario.fijos || [];
      return Object.keys(archivos).filter(function (n) { return fijos.indexOf(n) < 0; });
    }

    function ejecutar(escenario, archivos) {
      var r = pedir({ que: 'correr', archivos: archivos, principal: escenario.principal, suyos: suyos(escenario, archivos) });
      if (r.error) r.error.explicado = textoError(r.error);
      return r;
    }

    function evaluar(escenario, reglas, archivos) {
      var r = ejecutar(escenario, archivos);
      r.pasos = [];
      r.aprobado = false;
      if (r.error) { r.mensaje = r.error.explicado; return r; }
      var pruebas = reglas.pruebas || [];
      if (!pruebas.length) throw new Error('El reto no tiene comprobaciones');
      for (var i = 0; i < pruebas.length; i++) {
        var p = pruebas[i];
        var v = pedir({ que: 'probar', archivos: archivos, codigo: p.codigo, suyos: suyos(escenario, archivos) });
        if (v.error || 'falta' in v) {
          r.mensaje = v.error ? textoError(v.error) : v.falta || p.falta;
          r.interno = v.interno;
          r.pasos.push({ ok: false, titulo: p.nombre, mensaje: r.mensaje, ayuda: v.error || (v.falta && v.falta !== p.falta) ? p.falta : '' });
          return r;
        }
        r.pasos.push({ ok: true, titulo: p.nombre });
      }
      r.aprobado = true;
      r.mensaje = 'Cumple las ' + pruebas.length + ' comprobaciones.';
      return r;
    }

    return { ejecutar: ejecutar, evaluar: evaluar };
  }

  var api = { crear: crear };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.IaComprobar = api;
})(typeof self !== 'undefined' ? self : this);
