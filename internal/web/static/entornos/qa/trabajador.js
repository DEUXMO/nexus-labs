// Trabajador (Web Worker) del aula de QA: aquí corren pytest y coverage, lejos de la página. Si una prueba no termina
// nunca, el entorno lo para y crea otro (ver entorno.js).
/* global QaPaquetes, QaComprobar, NexusComprobar, loadPyodide */
'use strict';
importScripts(self.BASE + 'paquetes.js', self.BASE + 'comprobar.js', self.BASE + '../programacion/comprobar.js');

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
  var total = QaPaquetes.pesoPython + QaPaquetes.pesoRuedas;
  var recibido = 0;
  var ultimo = -1;
  function sumar(n) {
    recibido += n;
    var p = Math.min(100, Math.floor(recibido * 100 / total));
    if (p !== ultimo) { ultimo = p; self.postMessage({ progreso: p }); }
  }
  // Python descarga sus archivos por su cuenta: se le presta un fetch que cuenta.
  self.fetch = function (url, opciones) {
    var texto = String(url && url.url || url);
    return /\.(wasm|zip)$/.test(texto) ? bajar(pedir, texto, sumar) : pedir(url, opciones);
  };
  function devolver() { self.fetch = pedir; }

  var python = direccion(QaPaquetes.python);
  var ruedas = Promise.all(QaPaquetes.ruedas.map(function (r) {
    return bajar(pedir, direccion(QaPaquetes.carpeta + r), sumar).then(function (x) { return x.arrayBuffer(); });
  }));
  var motor = pedir(direccion('motor.py')).then(function (r) {
    if (!r.ok) throw new Error('no se pudo descargar motor.py');
    return r.text();
  });
  return Promise.resolve().then(function () {
    if (!self.loadPyodide) importScripts(python + 'pyodide.js');
    return Promise.all([loadPyodide({ indexURL: python }), ruedas, motor]);
  }).then(function (x) {
    devolver();
    var py = x[0];
    x[1].forEach(function (datos) { py.unpackArchive(new Uint8Array(datos), 'zip', { extractDir: '/paquetes' }); });
    py.runPython('import sys; sys.path.append("/paquetes")');
    py.runPython(x[2], { filename: 'motor.py' });
    var atender = py.globals.get('atender');
    return QaComprobar.crear(function (peticion) {
      // Comprobar corre las pruebas muchas veces: el tiempo máximo es para cada una, y este latido lo vuelve a contar.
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
  pedirMotor().then(function (qa) {
    if (m.tipo === 'preparar') return true;
    return m.tipo === 'comprobar' ? qa.evaluar(m.reglas || {}, m.archivos) : qa.ejecutar(m.reglas || {}, m.archivos);
  }).then(function (r) {
    self.postMessage({ id: m.id, resultado: r });
  }, function (err) {
    self.postMessage({ id: m.id, fallo: String(err && err.message || err) });
  });
};
