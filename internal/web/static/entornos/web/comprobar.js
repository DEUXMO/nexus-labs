(function (root) {
  'use strict';

  // La página del alumno se abre en una caja aislada aparte y se usa de verdad: se miran los
  // estilos calculados, se pulsan los botones y se llaman sus funciones. Así vale cualquier forma
  // correcta de escribir el código, y no pasa un código que tiene la palabra buscada pero no funciona.

  // Esta función NO corre aquí: se copia como texto dentro de la caja, antes del código del alumno.
  function preparar() {
    var N = window.__nexus = { pedidos: [], json: 0, escuchas: [], alternadas: [], error: '' };
    window.addEventListener('error', function (e) { if (!N.error) N.error = String(e.message || '').replace(/^Uncaught /, ''); e.preventDefault(); });
    var escuchar = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (tipo) {
      N.escuchas.push({ en: this, tipo: String(tipo) });
      return escuchar.apply(this, arguments);
    };
    var alternar = DOMTokenList.prototype.toggle;
    DOMTokenList.prototype.toggle = function (clase) {
      N.alternadas.push(String(clase));
      return alternar.apply(this, arguments);
    };
    // Servidor de mentira: responde sin salir a internet.
    window.fetch = function (url, opciones) {
      N.pedidos.push({ url: String(url), opciones: opciones || {} });
      return Promise.resolve({
        ok: true,
        status: 200,
        json: function () { N.json++; return Promise.resolve({ ok: true, data: [{ id: 1, nombre: 'Teclado Mecánico' }] }); }
      });
    };
  }

  // También corre dentro de la caja, después del código del alumno.
  function revisar(id, js, cargado) {
    var N = window.__nexus;
    var $ = function (s) { return document.querySelector(s); };
    var estilo = function (el) { return getComputedStyle(el); };
    var escucha = function (el, tipo) { return N.escuchas.some(function (x) { return x.en === el && x.tipo === tipo; }); };
    var usaInner = /\.(innerHTML|outerHTML)\s*\+?=|insertAdjacentHTML/.test(js);
    // «Falta» corta la revisión con el mensaje para el alumno.
    function falta(msg) { var e = new Error(msg); e.falta = true; throw e; }
    function llamar(nombre, args) {
      var f = N.funciones && N.funciones[nombre];
      if (typeof f !== 'function') falta('No encuentro la función ' + nombre + ' en app.js: conserva su nombre.');
      return new Promise(function (ok) { ok(f.apply(null, args)); });
    }
    function fallo(e) { falta('Tu función se detuvo con un error: ' + (e && e.message ? e.message : e)); }

    var RETOS = {
      'WEB-1.1.1': function () {
        var h1 = $('main h1');
        var b = $('main button');
        if (!h1 || !h1.textContent.trim()) falta('Falta un <h1> con texto dentro de <main> en index.html.');
        if (!b || !b.textContent.trim()) falta('Falta un <button> con texto dentro de <main> en index.html.');
        if (h1.contains(b)) falta('El botón quedó dentro del título: cierra el <h1> con </h1> antes del <button>.');
        return '¡Muy bien! Tu HTML semántico incluye main, h1 y button.';
      },
      'WEB-1.2.1': function () {
        var s = $('.toolbar') && estilo($('.toolbar'));
        if (!s) falta('No encuentro la barra: conserva class="toolbar" en index.html.');
        if (!/flex/.test(s.display)) falta('La barra todavía no usa Flexbox: agrega display: flex dentro de .toolbar en styles.css.');
        if (s.justifyContent !== 'space-between') falta('Falta separar los extremos: agrega justify-content: space-between dentro de .toolbar.');
        return '¡Excelente! Tu barra usa Flexbox con separación automática.';
      },
      'WEB-1.3.1': function () {
        var s = $('.grid') && estilo($('.grid'));
        if (!s) falta('No encuentro la rejilla: conserva class="grid" en index.html.');
        if (!/grid/.test(s.display)) falta('Todavía no es una rejilla: agrega display: grid dentro de .grid en styles.css.');
        var c = s.gridTemplateColumns.split(' ').map(parseFloat);
        if (c.length !== 2 || Math.abs(c[0] - c[1]) > 2) falta('Deben salir dos columnas iguales: usa grid-template-columns: repeat(2, 1fr) dentro de .grid.');
        return '¡Muy bien! Tu rejilla CSS Grid está activa.';
      },
      'WEB-1.4.1': function () {
        var b = $('.cta');
        if (!b) falta('No encuentro el botón: conserva class="cta" en index.html.');
        var fondo = function () { var s = estilo(b); return s.backgroundColor + s.backgroundImage; };
        var antes = fondo();
        b.classList.add('nexus-hover');
        if (fondo() === antes) falta('Al pasar el cursor el fondo no cambia: añade .cta:hover con un background distinto en styles.css.');
        return '¡Nivel 1 completado! Tu botón responde visualmente al pasar el cursor.';
      },
      'WEB-2.1.1': function () {
        var b = $('#btn');
        var m = $('#msg');
        if (!b || !m) falta('Conserva en index.html el botón id="btn" y el texto id="msg".');
        if (!escucha(b, 'click')) falta('El botón todavía no escucha el clic: usa btn.addEventListener("click", ...) en app.js.');
        if (usaInner) falta('Cambia el mensaje con msg.textContent, sin innerHTML.');
        var antes = m.textContent;
        b.click();
        if (N.error) falta('Al pulsar el botón hubo un error: ' + N.error);
        if (m.textContent === antes || !m.textContent.trim()) falta('Pulsé el botón y el mensaje no cambió: asigna msg.textContent dentro de la función del clic.');
        return '¡Perfecto! Conectaste el clic usando addEventListener y textContent.';
      },
      'WEB-2.2.1': function () {
        var f = $('#loginForm');
        if (!f) falta('Conserva en index.html el formulario id="loginForm".');
        if (!escucha(f, 'submit')) falta('El formulario todavía no escucha el envío: usa form.addEventListener("submit", ...) en app.js.');
        var e = new Event('submit', { bubbles: true, cancelable: true });
        f.dispatchEvent(e);
        if (N.error) falta('Al enviar el formulario hubo un error: ' + N.error);
        if (!e.defaultPrevented) falta('Envié el formulario y la página se recargaría: llama a e.preventDefault() dentro de la función.');
        return '¡Correcto! El formulario ya detiene la recarga con preventDefault().';
      },
      'WEB-2.3.1': function () {
        var li = [].map.call(document.querySelectorAll('#lista li'), function (x) { return x.textContent.trim(); });
        if (usaInner) falta('Crea cada elemento con document.createElement("li"), sin innerHTML.');
        if (!li.length) falta('La lista sigue vacía: crea un li por tarea y agrégalo con ul.appendChild(li).');
        if (li.join('|') !== (N.funciones.tareas || []).join('|')) falta('La lista debe tener un li por cada tarea, con su texto y en el mismo orden. Ahora muestra: ' + li.join(', '));
        return '¡Genial! Creas los elementos <li> de forma segura a partir del arreglo.';
      },
      'WEB-2.4.1': function () {
        var b = $('#badge');
        if (!b) falta('Conserva en index.html la etiqueta id="badge".');
        if (!N.alternadas.length) b.click();
        if (N.alternadas.indexOf('activo') < 0) falta('Usa badge.classList.toggle("activo") en app.js.');
        if (!b.classList.contains('activo')) falta('La etiqueta terminó sin la clase activo: alterna la clase una sola vez.');
        return '¡Nivel 2 completado! Ya alternas clases CSS con classList.toggle.';
      },
      'WEB-3.1.1': function () {
        N.pedidos = [];
        N.json = 0;
        return llamar('cargarProductos', []).catch(fallo).then(function () {
          if (!N.pedidos.length) falta('La función no pide nada: usa await fetch("/api/v1/productos").');
          if (N.pedidos[0].url !== '/api/v1/productos') falta('Pediste «' + N.pedidos[0].url + '»: la dirección es /api/v1/productos.');
          if (!N.json) falta('Falta leer la respuesta con await res.json().');
          if (!/\bawait\b/.test(js)) falta('Espera la respuesta con await, como pide el reto.');
          return '¡Excelente! Ya sabes pedir y leer datos JSON con async/await.';
        });
      },
      'WEB-3.2.1': function () {
        var miro = 0;
        var respuesta = function (bien) {
          return {
            get ok() { miro++; return bien; },
            status: bien ? 200 : 500,
            json: function () { return bien ? Promise.resolve({ ok: true }) : Promise.reject(new Error('Respuesta sin JSON')); }
          };
        };
        return llamar('consultar', [respuesta(true)]).catch(fallo).then(function () {
          if (!miro) falta('Comprueba la respuesta con res.ok dentro de consultar(res).');
          return llamar('consultar', [respuesta(false)]);
        }).then(function () {
          return llamar('consultar', [null]);
        }).catch(function (e) {
          if (e && e.falta) throw e;
          falta('Cuando algo falla, el error se escapa de la función: envuelve la lógica en try { ... } catch (err) { ... }.');
        }).then(function () { return '¡Bien hecho! Tu código revisa res.ok y atrapa el error con try/catch.'; });
      },
      'WEB-3.3.1': function () {
        N.pedidos = [];
        return llamar('enviarProducto', ['Mouse']).catch(fallo).then(function () {
          var p = N.pedidos[0];
          if (!p) falta('La función no envía nada: usa fetch("/api/v1/productos", { ... }).');
          if (String(p.opciones.method).toUpperCase() !== 'POST') falta('Falta indicar method: "POST" dentro de fetch.');
          var cuerpo = null;
          try { cuerpo = JSON.parse(p.opciones.body); } catch (e) { falta('El body debe ser texto JSON: usa body: JSON.stringify({ nombre }).'); }
          if (!cuerpo || cuerpo.nombre !== 'Mouse') falta('El JSON enviado no lleva el nombre recibido: usa JSON.stringify({ nombre }).');
          return '¡Perfecto! Tu petición envía datos JSON válidos con método POST.';
        });
      },
      'WEB-3.4.1': function () {
        var prueba = '<b>Ana</b>';
        var c = $('#card');
        if (!c) falta('Conserva en index.html la tarjeta id="card".');
        return llamar('pintarSeguro', [prueba]).catch(fallo).then(function () {
          if (usaInner || c.children.length) falta('El texto recibido se convirtió en etiquetas: usa el.textContent y evita innerHTML.');
          if (c.textContent !== prueba) falta('La tarjeta no muestra el nombre recibido: asigna el.textContent = nombre.');
          return '¡Excelente! Muestras texto externo con textContent sin usar innerHTML.';
        });
      }
    };

    function responder(ok, msg) {
      // Aunque el código se trague el error con un try, un bucle sin fin nunca aprueba.
      if (window.__nexusBucle) { ok = false; msg = 'Tu código se quedó dando vueltas: un bucle no termina nunca. Revisa que la condición del while o del for llegue a ser falsa.'; }
      parent.postMessage({ tipo: 'revision', ok: ok, msg: msg }, '*');
    }
    if (/^WEB-[23]/.test(id) && !cargado) {
      responder(false, 'app.js no se puede leer. ' + (N.error || 'Revisa que cada llave, paréntesis y comilla esté cerrada.'));
      return;
    }
    if (N.error) { responder(false, 'Tu código se detuvo con un error: ' + N.error); return; }
    // Firefox puede avisar «load» antes de aplicar los estilos: se espera a la marca que va en la misma hoja.
    function conEstilos(intentos) {
      if (getComputedStyle(document.documentElement).getPropertyValue('--nexus-lista').trim() === '1') return Promise.resolve();
      if (!intentos) falta('No pude leer tus estilos a tiempo. Pulsa «Comprobar» otra vez.');
      return new Promise(function (ok) { setTimeout(ok, 20); }).then(function () { return conEstilos(intentos - 1); });
    }
    new Promise(function (ok) { ok(conEstilos(150)); }).then(function () { return RETOS[id](); }).then(function (msg) { responder(true, msg); }, function (e) {
      responder(false, e.falta ? e.message : 'No pude revisar tu página: ' + e.message);
    });
  }

  var IDS = [];
  [1, 2, 3].forEach(function (n) { [1, 2, 3, 4].forEach(function (p) { IDS.push('WEB-' + n + '.' + p + '.1'); }); });
  var NOMBRES = ['tareas', 'cargarProductos', 'consultar', 'enviarProducto', 'pintarSeguro'];
  var ESPERA = 6000;

  function dato(tipo, texto) { return 'data:' + tipo + ';charset=utf-8,' + encodeURIComponent(texto); }

  function documento(id, archivos) {
    // «:hover» pasa a ser una clase para poder encenderla sin un cursor real.
    var css = String(archivos['styles.css'] || '').replace(/:hover\b/g, '.nexus-hover');
    var js = String(archivos['app.js'] || '');
    var sinComentarios = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    var alumno = 'try {\n' + root.WebBucles.proteger(js) + '\n;window.__nexus.funciones = {' + NOMBRES.map(function (n) {
      return n + ': typeof ' + n + ' === "undefined" ? undefined : ' + n;
    }).join(', ') + '};\n} catch (e) { window.__nexus.error = e && e.message || String(e); window.__nexus.funciones = {}; }';
    var guion = function (texto) { return '<script src="' + dato('text/javascript', texto) + '"></' + 'script>'; };
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src data:; style-src data:; img-src data:">' +
      '<link rel="stylesheet" href="' + dato('text/css', ':root{--nexus-lista:1}\n' + css) + '">' +
      '<link rel="stylesheet" href="' + dato('text/css', '*{transition:none!important;animation:none!important}') + '">' +
      guion(root.WebBucles.guardia) + guion('(' + preparar + ')()') + '</head><body>' + String(archivos['index.html'] || '') +
      guion(alumno) +
      guion('window.addEventListener("load", function () { (' + revisar + ')(' + JSON.stringify(id) + ', ' + JSON.stringify(sinComentarios) + ', !!window.__nexus.funciones); });') +
      '</body></html>';
  }

  function validar(id, archivos) {
    if (IDS.indexOf(id) < 0) return Promise.resolve({ ok: false, msg: 'No existe validador para el reto ' + id + '.' });
    return new Promise(function (listo) {
      var caja = document.createElement('iframe');
      caja.setAttribute('sandbox', 'allow-scripts');
      caja.setAttribute('aria-hidden', 'true');
      caja.title = 'Revisión automática';
      caja.tabIndex = -1;
      caja.className = 'caja-revision';
      var plazo = setTimeout(function () { cerrar({ ok: false, msg: 'La revisión tardó demasiado: busca una espera que no termina en app.js o una etiqueta sin cerrar en index.html.' }); }, ESPERA);
      function cerrar(res) {
        clearTimeout(plazo);
        root.removeEventListener('message', oir);
        caja.remove();
        listo(res);
      }
      function oir(e) {
        if (e.source !== caja.contentWindow || !e.data || e.data.tipo !== 'revision') return;
        cerrar({ ok: e.data.ok === true, msg: String(e.data.msg || '').slice(0, 400) });
      }
      root.addEventListener('message', oir);
      caja.srcdoc = documento(id, archivos || {});
      document.body.appendChild(caja);
    });
  }

  root.WebComprobar = {
    validar: validar,
    contar: function () { return IDS.length; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
