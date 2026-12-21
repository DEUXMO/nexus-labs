(function (root) {
  'use strict';

  function limpiarComentariosJS(s) {
    return String(s || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
  }

  function ok(msg) { return { ok: true, msg: msg }; }
  function fail(msg) { return { ok: false, msg: msg }; }

  var VALIDADORES = {
    'WEB-1.1.1': function (archivos) {
      var html = String(archivos['index.html'] || '').replace(/<!--[\s\S]*?-->/g, '');
      if (/<main[\s>]/i.test(html) && /<h1[\s>][\s\S]*?<\/h1>/i.test(html) && /<button[\s>][\s\S]*?<\/button>/i.test(html)) {
        return ok('¡Muy bien! Tu HTML semántico incluye main, h1 y button.');
      }
      return fail('Falta incluir un <h1> y un <button> completos dentro de <main> en index.html.');
    },
    'WEB-1.2.1': function (archivos) {
      var css = String(archivos['styles.css'] || '').replace(/\/\*[\s\S]*?\*\//g, '');
      if (/display\s*:\s*flex/i.test(css) && /justify-content\s*:\s*space-between/i.test(css)) {
        return ok('¡Excelente! Tu barra usa Flexbox con separación automática.');
      }
      return fail('Agrega display: flex y justify-content: space-between dentro de .toolbar en styles.css.');
    },
    'WEB-1.3.1': function (archivos) {
      var css = String(archivos['styles.css'] || '').replace(/\/\*[\s\S]*?\*\//g, '');
      if (/display\s*:\s*grid/i.test(css) && /grid-template-columns\s*:\s*[^;}\s]+/i.test(css)) {
        return ok('¡Muy bien! Tu rejilla CSS Grid está activa.');
      }
      return fail('Define display: grid y grid-template-columns dentro de .grid en styles.css.');
    },
    'WEB-1.4.1': function (archivos) {
      var css = String(archivos['styles.css'] || '').replace(/\/\*[\s\S]*?\*\//g, '');
      if (/\.cta\s*:hover\s*\{[^}]*background(?:-color)?\s*:/i.test(css)) {
        return ok('¡Nivel 1 completado! Tu botón responde visualmente al pasar el cursor.');
      }
      return fail('Añade una regla .cta:hover con la propiedad background en styles.css.');
    },
    'WEB-2.1.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/addEventListener\s*\(\s*['"]click['"]/i.test(js) && /\.textContent\s*=/i.test(js)) {
        return ok('¡Perfecto! Conectaste el clic usando addEventListener y textContent.');
      }
      return fail('En app.js usa addEventListener("click", ...) y actualiza msg.textContent.');
    },
    'WEB-2.2.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/addEventListener\s*\(\s*['"]submit['"]/i.test(js) && /preventDefault\s*\(\s*\)/i.test(js)) {
        return ok('¡Correcto! El formulario ya detiene la recarga con preventDefault().');
      }
      return fail('Escucha el evento "submit" en form y llama a e.preventDefault() en app.js.');
    },
    'WEB-2.3.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/createElement\s*\(\s*['"]li['"]\s*\)/i.test(js) && /appendChild\s*\(/i.test(js)) {
        return ok('¡Genial! Creas los elementos <li> de forma segura a partir del arreglo.');
      }
      return fail('Usa document.createElement("li") y ul.appendChild(...) en app.js.');
    },
    'WEB-2.4.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/classList\.toggle\s*\(\s*['"][^'"]+['"]/i.test(js)) {
        return ok('¡Nivel 2 completado! Ya alternas clases CSS con classList.toggle.');
      }
      return fail('Usa badge.classList.toggle("activo") en app.js.');
    },
    'WEB-3.1.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/async\s+function/i.test(js) && /await\s+fetch\s*\(/i.test(js) && /\.json\s*\(\s*\)/i.test(js)) {
        return ok('¡Excelente! Ya sabes pedir y leer datos JSON con async/await.');
      }
      return fail('En app.js usa async function, await fetch(...) y await res.json().');
    },
    'WEB-3.2.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/try\s*\{[\s\S]*catch\s*\(/i.test(js) && /\bres\.ok\b/i.test(js)) {
        return ok('¡Bien hecho! Proteges la petición con try/catch y res.ok.');
      }
      return fail('Envuelve la comprobación en try { ... } catch (...) y verifica res.ok en app.js.');
    },
    'WEB-3.3.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/method\s*:\s*['"]POST['"]/i.test(js) && /JSON\.stringify\s*\(/i.test(js)) {
        return ok('¡Perfecto! Tu petición envía datos JSON válidos con método POST.');
      }
      return fail('Configura method: "POST" y body con JSON.stringify(...) dentro de fetch en app.js.');
    },
    'WEB-3.4.1': function (archivos) {
      var js = limpiarComentariosJS(archivos['app.js']);
      if (/\.textContent\s*=/i.test(js) && !/\.innerHTML\s*=/i.test(js)) {
        return ok('¡Excelente! Muestras texto externo con textContent sin usar innerHTML.');
      }
      return fail('Asigna el texto usando el.textContent = ... y evita innerHTML en app.js.');
    }
  };

  function validar(id, archivos) {
    var fn = Object.prototype.hasOwnProperty.call(VALIDADORES, id) ? VALIDADORES[id] : null;
    if (!fn) {
      return fail('No existe validador para el reto ' + id + '.');
    }
    return fn(archivos || {});
  }

  root.WebComprobar = {
    validar: validar,
    contar: function () { return Object.keys(VALIDADORES).length; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
