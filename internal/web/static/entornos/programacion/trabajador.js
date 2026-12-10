// Trabajador (Web Worker) del entorno de Programación: aquí corre el código del alumno, lejos de la
// página. Si se cuelga, el entorno lo termina y crea otro (ver entorno.js).
/* global NexusComprobar, NexusCorrer, loadPyodide */
'use strict';
importScripts(self.BASE + 'comprobar.js', self.BASE + 'correr.js');

var python = null; // promesa con la función de Python ya preparada

function cargarPython() {
  if (!python) {
    python = (function () {
      importScripts(self.BASE + 'pyodide-314.0.8/pyodide.js');
      return loadPyodide({ indexURL: self.BASE + 'pyodide-314.0.8/' });
    })().then(function (pyodide) {
      return NexusCorrer.prepararPython(pyodide);
    });
    python.catch(function () { python = null; });
  }
  return python;
}

function ejecutor() {
  return cargarPython().then(function (correrPython) {
    return function (codigo, lang, leer) {
      return lang === 'py' ? NexusCorrer.correrPY(correrPython, codigo, leer) : NexusCorrer.correrJS(codigo, leer);
    };
  });
}

function ejecutorJS() {
  return Promise.resolve(function (codigo, lang, leer) { return NexusCorrer.correrJS(codigo, leer); });
}

function original(error) {
  return error ? error.tipo + ': ' + error.mensaje : '';
}

self.onmessage = function (e) {
  var m = e.data || {};
  var responder = function (resultado) { self.postMessage({ id: m.id, resultado: resultado }); };
  var fallar = function (err) { self.postMessage({ id: m.id, fallo: String(err && err.message || err) }); };
  if (m.tipo === 'preparar') {
    cargarPython().then(function () { responder(true); }, fallar);
    return;
  }
  var listo = m.lang === 'py' ? ejecutor() : ejecutorJS();
  listo.then(function (ejecutar) {
    if (m.tipo === 'ejecutar') {
      return Promise.resolve(ejecutar(m.codigo, m.lang, [])).then(function (r) {
        var error = r.error ? {
          mensaje: NexusComprobar.explicarError(r.error, m.lang),
          linea: r.error.linea,
          original: original(r.error)
        } : null;
        responder({ salida: r.salida, error: error });
      });
    }
    if (m.tipo === 'comprobar') {
      return NexusComprobar.evaluar(m.comprobar || {}, m.codigo, m.lang, ejecutar).then(responder);
    }
    fallar('mensaje desconocido');
  }).catch(fallar);
};
