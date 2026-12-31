// Trabajador (Web Worker) del entorno de Programación: aquí corre el código del alumno, lejos de la
// página. Si se cuelga, el entorno lo termina y crea otro (ver entorno.js).
/* global NexusComprobar, NexusCorrer, NexusMotores, loadPyodide */
'use strict';
importScripts(self.BASE + 'comprobar.js', self.BASE + 'correr.js');

var python = null; // promesa con la función de Python ya preparada
var pyodideListo = null;
// Bytes que baja Python la primera vez, ya sin comprimir (lo vigila tests/entornos/programacion/ordenar.cjs).
var PESO_PYTHON = 12143442;
var ayudas = null; // ayudas de los retos desde cero (correr.js), preparadas la primera vez que se usan

// Mientras baja Python se cuenta lo recibido para que el alumno vea el avance de verdad.
function contarDescarga() {
  var pedir = self.fetch;
  var recibido = 0;
  var ultimo = -1;
  self.fetch = function (url, opciones) {
    return pedir.call(self, url, opciones).then(function (r) {
      if (!r.ok || !r.body || !/\.(wasm|zip)$/.test(String(url && url.url || url))) return r;
      var lector = r.body.getReader();
      return new Response(new ReadableStream({
        pull: function (c) {
          return lector.read().then(function (x) {
            if (x.done) { c.close(); return; }
            recibido += x.value.length;
            var p = Math.min(100, Math.floor(recibido * 100 / PESO_PYTHON));
            if (p !== ultimo) { ultimo = p; self.postMessage({ progreso: p }); }
            c.enqueue(x.value);
          });
        },
        cancel: function (motivo) { return lector.cancel(motivo); }
      }), { status: r.status, headers: r.headers });
    });
  };
  return function () { self.fetch = pedir; };
}

function cargarPython() {
  if (!python) {
    var dejarDeContar = contarDescarga();
    python = (function () {
      importScripts(self.BASE + 'pyodide-314.0.8/pyodide.js');
      return loadPyodide({ indexURL: self.BASE + 'pyodide-314.0.8/' });
    })().then(function (pyodide) {
      dejarDeContar();
      pyodideListo = pyodide;
      return NexusCorrer.prepararPython(pyodide);
    });
    python.catch(function () { dejarDeContar(); python = null; });
  }
  return python;
}

function ejecutor() {
  return cargarPython().then(function (correrPython) {
    return function (codigo, lang, leer, archivos) {
      return lang === 'py' ? NexusCorrer.correrPY(correrPython, codigo, leer, archivos) : NexusCorrer.correrJS(codigo, leer, archivos);
    };
  });
}

function ejecutorJS() {
  return Promise.resolve(function (codigo, lang, leer, archivos) { return NexusCorrer.correrJS(codigo, leer, archivos); });
}

function pedirAyudas() {
  if (!ayudas) ayudas = NexusCorrer.prepararAyudas(pyodideListo);
  return ayudas;
}

// Al aprobar un reto escrito desde cero se añaden las variables paso a paso y la revisión.
// Son un extra: si algo falla aquí, el reto sigue aprobado.
function completar(r, m) {
  if (!r.aprobado || !m.desdeCero || m.lang !== 'py') return r;
  try {
    r.revision = NexusComprobar.revisionDe(m.comprobar || {}, pedirAyudas().mirar(m.codigo), r.salida || []);
    r.pasos = pedirAyudas().pasos(m.codigo);
  } catch (e) { /* sin extras */ }
  return r;
}

// Los demás lenguajes son submódulos con motor propio, en lenguajes/<carpeta>/. Solo se cargan si el alumno
// los usa, y no comparten nada con el de Python y JavaScript. Cada uno deja en NexusMotores[lang] sus
// funciones ejecutar(codigo, reglas) y comprobar(reglas, codigo), y lateral(codigo) si enseña algo junto a cada línea.
function motor(lang, carpeta) {
  if (!self.NexusMotores || !NexusMotores[lang]) {
    var base = self.BASE + 'lenguajes/' + carpeta + '/';
    importScripts(base + 'motor.js', base + 'comprobar.js');
  }
  return NexusMotores[lang];
}

function original(error) {
  return error && error.tipo !== 'Archivo' ? error.tipo + ': ' + error.mensaje : '';
}

self.onmessage = function (e) {
  var m = e.data || {};
  var responder = function (resultado) { self.postMessage({ id: m.id, resultado: resultado }); };
  var fallar = function (err) { self.postMessage({ id: m.id, fallo: String(err && err.message || err) }); };
  if (m.tipo === 'preparar' && !m.carpeta) {
    cargarPython().then(function () { responder(true); }, fallar);
    return;
  }
  if (m.lang !== 'py' && m.lang !== 'js') {
    try {
      var suyo = motor(m.lang, m.carpeta);
      if (m.tipo === 'preparar') { responder(true); return; }
      var hecho = m.tipo === 'comprobar' ? suyo.comprobar(m.comprobar || {}, m.codigo)
        : m.tipo === 'lateral' ? suyo.lateral(m.codigo)
          : m.tipo === 'revisar' ? suyo.revisar(m.codigo)
            : suyo.ejecutar(m.codigo, m.comprobar || {});
      Promise.resolve(hecho).then(responder).catch(fallar); // el de Lua contesta con una promesa
    } catch (err) { fallar(err); }
    return;
  }
  var listo = m.lang === 'py' ? ejecutor() : ejecutorJS();
  listo.then(function (ejecutar) {
    if (m.tipo === 'ejecutar') {
      return Promise.resolve(ejecutar(m.codigo, m.lang, [], m.archivos)).then(function (r) {
        var error = r.error ? {
          mensaje: r.error.archivo ? NexusComprobar.enSuArchivo(r.error, m.lang) : NexusComprobar.explicarError(r.error, m.lang),
          archivo: r.error.archivo,
          linea: r.error.linea,
          original: original(r.error)
        } : null;
        var salida = { salida: r.salida, error: error };
        if (m.pasos && m.lang === 'py' && !error) {
          try { salida.pasos = pedirAyudas().pasos(m.codigo); } catch (e) { /* las variables son un extra */ }
        }
        responder(salida);
      });
    }
    if (m.tipo === 'revisar') {
      responder(NexusComprobar.explicarAviso(pedirAyudas().revisar(m.codigo)));
      return;
    }
    if (m.tipo === 'comprobar') {
      return NexusComprobar.evaluar(m.comprobar || {}, m.codigo, m.lang, ejecutar, function (r) {
        self.postMessage({ id: m.id, parcial: r });
      }, m.archivos).then(function (r) { responder(completar(r, m)); });
    }
    fallar('mensaje desconocido');
  }).catch(fallar);
};
