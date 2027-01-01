// Trabajador (Web Worker) del laboratorio de IA: aquí corre Python, lejos de la página. Si un programa no termina nunca, el entorno lo para y crea otro (ver entorno.js).
/* global IaComprobar, NexusComprobar, loadPyodide */
'use strict';
importScripts(self.BASE + 'comprobar.js', self.BASE + '../programacion/comprobar.js');

var PYTHON = '../programacion/pyodide-314.0.8/';
var PESO = 12143442; // bytes sin comprimir de Python, para contar el avance (lo vigila tests/entornos/ia/probar.cjs)
var listo = null; // promesa con el corrector ya preparado

function direccion(ruta) { return new URL(ruta, self.BASE).href; }

// Cuenta lo recibido para que el alumno vea el avance de verdad.
function bajar(pedir, url, sumar) {
  return pedir(url).then(function (r) {
    if (!r.ok) throw new Error('no se pudo descargar ' + url.split('/').pop());
    if (!r.body) return r;
    var lector = r.body.getReader();
    return new Response(new ReadableStream({
      pull: function (c) {
        return lector.read().then(function (x) {
          if (x.done) { c.close(); return; }
          sumar(x.value.length);
          c.enqueue(x.value);
        });
      },
      cancel: function (motivo) { return lector.cancel(motivo); }
    }), { status: r.status, headers: r.headers });
  });
}

function preparar() {
  var pedir = self.fetch.bind(self);
  var recibido = 0;
  var ultimo = -1;
  function sumar(n) {
    recibido += n;
    var p = Math.min(100, Math.floor(recibido * 100 / PESO));
    if (p !== ultimo) { ultimo = p; self.postMessage({ progreso: p }); }
  }
  function texto(ruta) {
    return pedir(direccion(ruta)).then(function (r) {
      if (!r.ok) throw new Error('no se pudo descargar ' + ruta);
      return r.text();
    });
  }
  // Python descarga sus archivos por su cuenta: se le presta un fetch que cuenta.
  self.fetch = function (url, opciones) {
    var suya = String(url && url.url || url);
    return /\.(wasm|zip)$/.test(suya) ? bajar(pedir, suya, sumar) : pedir(url, opciones);
  };
  function devolver() { self.fetch = pedir; }

  var python = direccion(PYTHON);
  return Promise.resolve().then(function () {
    if (!self.loadPyodide) importScripts(python + 'pyodide.js');
    return Promise.all([loadPyodide({ indexURL: python }), texto('nexus_ia.py'), texto('motor.py')]);
  }).then(function (x) {
    devolver();
    var py = x[0];
    py.FS.mkdirTree('/paquetes');
    py.FS.writeFile('/paquetes/nexus_ia.py', x[1]);
    py.runPython('import sys; sys.path.append("/paquetes")');
    py.runPython(x[2], { filename: 'motor.py' });
    var atender = py.globals.get('atender');
    return IaComprobar.crear(function (peticion) {
      // Comprobar corre el programa varias veces: el tiempo máximo es para cada una, y este latido lo vuelve a contar.
      self.postMessage({ latido: true });
      return JSON.parse(atender(JSON.stringify(peticion)));
    }, function (error) { return NexusComprobar.explicarError(error, 'py'); });
  }).catch(function (e) { devolver(); throw e; });
}

function pedirMotor() {
  if (!listo) {
    listo = preparar();
    listo.catch(function () { listo = null; });
  }
  return listo;
}

self.onmessage = function (e) {
  var m = e.data || {};
  pedirMotor().then(function (ia) {
    if (m.tipo === 'preparar') return true;
    return m.tipo === 'comprobar' ? ia.evaluar(m.escenario, m.reglas || {}, m.archivos) : ia.ejecutar(m.escenario, m.archivos);
  }).then(function (r) {
    self.postMessage({ id: m.id, resultado: r });
  }, function (err) {
    self.postMessage({ id: m.id, fallo: String(err && err.message || err) });
  });
};
