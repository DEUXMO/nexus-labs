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

  // Proyecto final (WEB-10): la página habla con el servidor.js del alumno, dentro de la misma caja.
  // También corre dentro de la caja, justo después de preparar(). N.forzar simula un servidor caído.
  function conectar() {
    var N = window.__nexus;
    N.forzar = null;
    window.fetch = function (url, opciones) {
      var op = opciones || {};
      var metodo = String(op.method || 'GET').toUpperCase();
      var cuerpo;
      if (op.body !== undefined) { try { cuerpo = JSON.parse(op.body); } catch (e) { cuerpo = op.body; } }
      N.pedidos.push({ url: String(url), opciones: op, metodo: metodo, cuerpo: cuerpo });
      if (N.forzar === 'red') return Promise.reject(new TypeError('Failed to fetch'));
      var r = N.forzar;
      if (!r) {
        var f = N.servidor && N.servidor();
        if (typeof f !== 'function') r = { estado: 500, cuerpo: { error: 'servidor.js no tiene la función responder' } };
        else {
          try { r = f({ metodo: metodo, ruta: String(url), cuerpo: cuerpo }); } catch (e) { r = { estado: 500, cuerpo: { error: 'El servidor falló: ' + (e && e.message) } }; }
        }
      }
      if (!r || typeof r !== 'object') r = { estado: 500, cuerpo: { error: 'El servidor no respondió' } };
      var estado = Number(r.estado) || 500;
      var copia = JSON.parse(JSON.stringify(r.cuerpo === undefined ? null : r.cuerpo));
      return Promise.resolve({ ok: estado >= 200 && estado < 300, status: estado, json: function () { N.json++; return Promise.resolve(copia); } });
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

    var LISTA = '/api/v1/productos';
    function pedir(metodo, ruta, cuerpo) {
      return llamar('responder', [{ metodo: metodo, ruta: ruta, cuerpo: cuerpo }]).catch(fallo).then(function (r) {
        if (!r || typeof r !== 'object') falta('Tu servidor no respondió a ' + metodo + ' ' + ruta + ': devuelve algo con return { estado: ..., cuerpo: ... }.');
        return r;
      });
    }
    function estadoEs(r, n, que) {
      if (typeof r.estado === 'string') falta('El estado debe ser un número, sin comillas: ' + n + '.');
      if (r.estado !== n) falta('Para ' + que + ' esperaba estado ' + n + ' y tu servidor respondió ' + (r.estado === undefined ? 'sin estado' : r.estado) + '.');
    }
    function listaDe(r) {
      if (!Array.isArray(r.cuerpo) || !r.cuerpo.length || !r.cuerpo[0].nombre) falta('En el cuerpo debe ir la lista productos, sin comillas.');
      return r.cuerpo;
    }
    function conError(r, que) {
      if (!r.cuerpo || typeof r.cuerpo.error !== 'string' || !r.cuerpo.error.trim()) falta('Explica qué pasó con ' + que + ': agrega un mensaje en cuerpo: { error: "..." }.');
    }

    // ---------- Proyecto final (WEB-10): la tienda completa ----------
    function esperar(ms) { return new Promise(function (ok) { setTimeout(ok, ms || 40); }); }
    function textos() { return [].map.call(document.querySelectorAll('#lista li'), function (x) { return x.textContent.trim(); }); }
    function catalogo() { return pedir('GET', LISTA).then(function (r) { estadoEs(r, 200, 'GET ' + LISTA); return listaDe(r); }); }
    function etiqueta(campo) {
      var l = campo.id && document.querySelector('label[for="' + campo.id + '"]');
      if (!l) l = campo.closest('label');
      return l ? l.textContent.trim() : '';
    }
    function estructura() {
      var h = $('header h1');
      if (!h || !h.textContent.trim()) falta('Falta un <h1> con el nombre de la tienda dentro de <header>.');
      if (!$('main')) falta('Falta <main> para el contenido de la tienda.');
      if (!$('main #nuevo')) falta('Dentro de <main> falta la sección del formulario con id="nuevo".');
      var n = $('#nuevo input#nombre'), p = $('#nuevo input#precio'), b = $('#nuevo button#agregar');
      if (!n) falta('En #nuevo falta el campo <input id="nombre">.');
      if (!p) falta('En #nuevo falta el campo <input id="precio">.');
      if (p.type !== 'number') falta('El precio es un número: usa <input id="precio" type="number">.');
      if (!b || !b.textContent.trim()) falta('En #nuevo falta el botón <button id="agregar"> con texto.');
      if (b.type === 'submit' && b.closest('form')) falta('Dentro de un <form> el botón recarga la página al pulsarlo: ponle type="button".');
      if (!$('main ul#lista')) falta('Dentro de <main> falta la lista <ul id="lista"> para los productos.');
      if (!$('#aviso')) falta('Falta el párrafo <p id="aviso"> para los mensajes.');
    }
    function accesible() {
      [['nombre', 'el nombre'], ['precio', 'el precio']].forEach(function (c) {
        if (!etiqueta($('#' + c[0]))) falta('El campo de ' + c[1] + ' no tiene etiqueta: agrega <label for="' + c[0] + '">…</label>. El placeholder desaparece al escribir y no lo lee bien un lector de pantalla.');
      });
      var a = $('#aviso');
      if (!/^(polite|assertive)$/.test(a.getAttribute('aria-live') || '')) falta('Agrega aria-live="polite" a #aviso, para que un lector de pantalla lea los mensajes cuando cambian.');
    }
    function agregar(nombre, precio) {
      var n = $('#nombre'), p = $('#precio'), b = $('#agregar');
      if (!n || !p || !b) falta('Conserva en index.html los campos id="nombre" e id="precio" y el botón id="agregar".');
      n.value = nombre;
      p.value = precio;
      N.pedidos = [];
      b.click();
      return esperar(80).then(function () { if (N.error) falta('Al pulsar Agregar hubo un error: ' + N.error); });
    }
    function enviado() { return N.pedidos.filter(function (x) { return x.metodo === 'POST'; })[0]; }
    function tiene(nombre) { return textos().some(function (t) { return t.indexOf(nombre) >= 0; }); }
    function agregaBien(nombre, precio) {
      var antes = textos().length;
      return agregar(nombre, String(precio)).then(function () {
        var p = enviado();
        if (!p) falta('Pulsé «Agregar» y no se envió nada: usa fetch("/api/v1/productos", { method: "POST", ... }).');
        if (p.url !== LISTA) falta('El producto se envió a «' + p.url + '»: la dirección es ' + LISTA + '.');
        if (!p.cuerpo || typeof p.cuerpo !== 'object') falta('El body debe ser texto JSON: body: JSON.stringify({ nombre, precio }).');
        if (p.cuerpo.nombre !== nombre) falta('El JSON enviado debe llevar el nombre escrito en el campo.');
        if (typeof p.cuerpo.precio === 'string') falta('El precio salió como texto ("' + p.cuerpo.precio + '"): lo que escribe la persona siempre es texto. Conviértelo con Number(precio.value).');
        if (p.cuerpo.precio !== precio) falta('El JSON enviado debe llevar el precio escrito, como número.');
        if (!tiene(nombre)) falta('El servidor guardó «' + nombre + '», pero la lista de la página no lo muestra: vuelve a llamar a cargarLista() cuando la respuesta sea buena.');
        if (textos().length !== antes + 1) falta('Agregué un producto y la lista pasó de ' + antes + ' a ' + textos().length + ': debe crecer en uno.');
        if ($('#nombre').value !== '' || $('#precio').value !== '') falta('El producto se agregó, pero los campos siguen llenos: vacíalos para el siguiente.');
      });
    }
    function rechazaBien(nombre, precio) {
      var esperado, antes = textos().length;
      // Devuelve el error del servidor, para comprobar después que el aviso cambió.
      return pedir('POST', LISTA, { nombre: nombre, precio: Number(precio) }).then(function (r) {
        estadoEs(r, 400, 'un producto con precio ' + precio);
        conError(r, 'un producto con precio ' + precio);
        esperado = r.cuerpo.error;
        return agregar(nombre, String(precio));
      }).then(function () {
        var aviso = $('#aviso').textContent;
        if (aviso.indexOf(esperado) < 0) falta('El servidor respondió 400 con «' + esperado + '», y #aviso muestra «' + aviso.trim() + '». Si !res.ok, lee el cuerpo y pon su error en el aviso.');
        if (textos().length !== antes) falta('Un producto rechazado no debe aparecer en la lista.');
        if ($('#nombre').value !== nombre) falta('El servidor no aceptó el producto y se borró lo que escribió la persona: vacía los campos solo cuando salga bien.');
        return esperado;
      });
    }

    var RETOS = {
      'WEB-10.1.1': function () {
        estructura();
        return '¡Esqueleto listo! La tienda ya tiene encabezado, formulario, lista y aviso.';
      },
      'WEB-10.1.2': function () {
        estructura();
        accesible();
        return '¡Bien! Cada campo dice qué pide y los avisos se anuncian solos.';
      },
      'WEB-10.1.3': function () {
        estructura();
        accesible();
        var f = estilo($('#nuevo'));
        if (!/flex/.test(f.display)) falta('El formulario todavía no usa Flexbox: agrega display: flex dentro de #nuevo en styles.css.');
        if (f.flexWrap !== 'wrap') falta('En un celular el formulario no cabe en una fila: agrega flex-wrap: wrap dentro de #nuevo.');
        var l = estilo($('#lista'));
        if (!/grid/.test(l.display)) falta('La lista todavía no es una rejilla: agrega display: grid dentro de #lista.');
        if (!(parseFloat(l.rowGap || l.gap) > 0 || parseFloat(l.columnGap) > 0)) falta('Separa los productos: agrega gap dentro de #lista, por ejemplo gap: 8px.');
        if (l.listStyleType !== 'none' && String(l.listStyle || '').trim() !== 'none') falta('Quita las viñetas de la lista con list-style: none dentro de #lista.');
        return '¡La tienda se acomoda sola en el celular y en el computador!';
      },
      'WEB-10.2.1': function () {
        return catalogo().then(function (lista) {
          lista.forEach(function (p) {
            if (typeof p.nombre !== 'string' || typeof p.precio !== 'number') falta('Cada producto necesita nombre (texto) y precio (número, sin comillas).');
          });
          return pedir('GET', '/api/v1/clientes');
        }).then(function (r) {
          estadoEs(r, 404, 'GET /api/v1/clientes');
          conError(r, 'GET /api/v1/clientes');
          return '¡El catálogo sale del servidor! Y lo que no existe responde 404.';
        });
      },
      'WEB-10.2.2': function () {
        function rechaza(cuerpo, que) {
          return pedir('POST', LISTA, cuerpo).then(function (r) { estadoEs(r, 400, 'un producto ' + que); conError(r, 'un producto ' + que); });
        }
        return pedir('POST', LISTA, { nombre: 'Pan', precio: 3 }).then(function (r) {
          estadoEs(r, 201, 'un producto correcto');
          return rechaza({ nombre: '   ', precio: 3 }, 'con el nombre en blanco');
        }).then(function () { return rechaza({ nombre: 'Pan', precio: '3' }, 'con el precio escrito como texto ("3")'); })
          .then(function () { return rechaza({ nombre: 'Pan', precio: -1 }, 'con precio negativo'); })
          .then(function () { return rechaza({ nombre: 'Pan' }, 'sin precio'); })
          .then(function () {
            return llamar('responder', [{ metodo: 'POST', ruta: LISTA }]).catch(function () {
              falta('Si llega un POST sin cuerpo, tu servidor se rompe: revisa primero que peticion.cuerpo exista.');
            });
          }).then(function (r) {
            if (!r || r.estado !== 400) falta('Un POST sin cuerpo debe responder 400.');
            return '¡Bien protegido! Solo entra un nombre de verdad y un precio que es número.';
          });
      },
      'WEB-10.2.3': function () {
        var antes, uno;
        function crear(enviar, nombre, precio) {
          return pedir('POST', LISTA, { nombre: enviar, precio: precio }).then(function (r) {
            estadoEs(r, 201, 'un producto correcto');
            var c = r.cuerpo;
            if (!c || c.nombre !== nombre || c.precio !== precio) falta('Devuelve en el cuerpo el producto creado, con el nombre sin espacios a los lados (usa .trim()) y su precio.');
            if (c.id === undefined || c.id === null) falta('Al producto nuevo le falta el id.');
            return c;
          });
        }
        return catalogo().then(function (l) {
          antes = l.map(function (x) { return x.id; });
          return crear('Pan', 'Pan', 3);
        }).then(function (c) {
          uno = c.id;
          if (antes.indexOf(uno) >= 0) falta('El id ' + uno + ' ya lo tenía otro producto: cada uno necesita un id distinto.');
          return crear('  Leche  ', 'Leche', 4);
        }).then(function (c) {
          if (c.id === uno) falta('Creé dos productos y los dos recibieron el id ' + uno + '.');
          return pedir('POST', LISTA, { nombre: 'Cable', precio: '9' });
        }).then(function (r) {
          estadoEs(r, 400, 'un precio escrito como texto');
          return catalogo();
        }).then(function (l) {
          var n = function (x) { return l.some(function (p) { return p.nombre === x; }); };
          if (!n('Pan') || !n('Leche')) falta('Respondiste 201, pero al pedir la lista el producto nuevo no está: guárdalo con productos.push(nuevo).');
          if (n('Cable')) falta('Guardaste un producto que rechazaste con 400: guarda solo los que aceptas.');
          if (l.length !== antes.length + 2) falta('Creé dos productos y la lista creció en ' + (l.length - antes.length) + '.');
          return pedir('DELETE', LISTA);
        }).then(function (r) {
          if (r.estado === 200 || r.estado === 201) falta('Tu servidor acepta DELETE ' + LISTA + ' como si fuera otra cosa: responde 404 a lo que no atiende.');
          return '¡Servidor completo! Muestra, valida y guarda productos.';
        });
      },
      'WEB-10.3.1': function () {
        if (usaInner) falta('Crea cada <li> con document.createElement y textContent, sin innerHTML.');
        return esperar().then(catalogo).then(function (lista) {
          var t = textos();
          if (!t.length) falta('Al abrir la página la lista sigue vacía: llama a cargarLista() al final de app.js.');
          if (!N.pedidos.some(function (x) { return x.metodo === 'GET' && x.url === LISTA; })) falta('Pide la lista al servidor con fetch("' + LISTA + '").');
          if (t.length !== lista.length) falta('El servidor tiene ' + lista.length + ' productos y la página muestra ' + t.length + '.');
          lista.forEach(function (p, i) {
            if (t[i].indexOf(p.nombre) < 0 || t[i].indexOf(String(p.precio)) < 0) falta('Cada <li> debe mostrar el nombre y el precio, en el orden del servidor. Esperaba algo como «' + p.nombre + ' · $' + p.precio + '» y salió «' + t[i] + '».');
          });
          return pedir('POST', LISTA, { nombre: 'Lámpara', precio: 25 });
        }).then(function () { return llamar('cargarLista', []).catch(fallo); }).then(function () { return esperar(); }).then(catalogo).then(function (lista) {
          var t = textos();
          if (t.length !== lista.length) falta('Llamé a cargarLista() otra vez y la página quedó con ' + t.length + ' productos en vez de ' + lista.length + ': vacía #lista antes de pintarla (lista.textContent = "").');
          return '¡El catálogo de la página sale de tu servidor!';
        });
      },
      'WEB-10.3.2': function () {
        return esperar().then(function () {
          if ($('#lista img') || $('#lista script') || $('#lista b')) falta('Un nombre de producto se convirtió en código de la página: con innerHTML, cualquiera que escriba un nombre puede meter etiquetas. Usa textContent.');
          if (usaInner) falta('Pinta la lista sin innerHTML: document.createElement("li") y li.textContent.');
          if (!tiene('<b>')) falta('El producto con etiquetas en el nombre debe verse como texto en la lista.');
          return '¡Bien visto! Lo que viene de afuera se muestra como texto, nunca como código.';
        });
      },
      'WEB-10.3.3': function () {
        var a = $('#aviso');
        if (!a) falta('Conserva en index.html el párrafo id="aviso".');
        var antes;
        return esperar().then(function () {
          antes = textos().length;
          N.forzar = { estado: 500, cuerpo: { error: 'Servidor en mantenimiento' } };
          a.textContent = '';
          return llamar('cargarLista', []).catch(function (e) {
            falta('Con el servidor respondiendo 500, cargarLista() se detuvo con un error (' + (e && e.message) + '). Revisa res.ok antes de pintar.');
          });
        }).then(function () { return esperar(); }).then(function () {
          if (!a.textContent.trim()) falta('El servidor respondió 500 y #aviso quedó vacío: muestra un mensaje para la persona.');
          if (/undefined|\[object/.test($('#lista').textContent)) falta('Con el error se pintaron productos vacíos: si !res.ok, no pintes la lista.');
          if (antes && textos().length < antes) falta('El servidor respondió 500 y la lista que ya se veía desapareció: si !res.ok, avisa en #aviso y no toques la lista.');
          N.forzar = 'red';
          a.textContent = '';
          return llamar('cargarLista', []).catch(function () {
            falta('Sin conexión, fetch falla y cargarLista() se detuvo con un error: envuelve el pedido en try { ... } catch (err) { ... }.');
          });
        }).then(function () { return esperar(); }).then(function () {
          if (!a.textContent.trim()) falta('Sin conexión, #aviso quedó vacío: en el catch muestra un mensaje.');
          N.forzar = null;
          return llamar('cargarLista', []).catch(fallo);
        }).then(function () { return esperar(); }).then(function () {
          if (a.textContent.trim()) falta('El servidor volvió y el aviso de error sigue ahí: vacía #aviso cuando la lista carga bien.');
          if (!textos().length) falta('El servidor volvió y la lista quedó vacía: píntala cuando la respuesta sea buena.');
          return '¡Tu página aguanta un servidor caído y una conexión perdida!';
        });
      },
      'WEB-10.4.1': function () {
        if (!$('#agregar') || !escucha($('#agregar'), 'click')) falta('El botón #agregar todavía no escucha el clic: usa agregar.addEventListener("click", agregarProducto).');
        return esperar().then(function () { return agregaBien('Pan', 3); }).then(function () {
          return '¡La tienda funciona de punta a punta: la página crea productos en tu servidor!';
        });
      },
      'WEB-10.4.2': function () {
        var error;
        return esperar().then(function () { return rechazaBien('Pan', -5); }).then(function (e) { error = e; return agregaBien('Pan', 5); }).then(function () {
          if ($('#aviso').textContent.indexOf(error) >= 0) falta('El producto se agregó, pero #aviso sigue mostrando el error anterior: cámbialo cuando salga bien.');
          return '¡Bien! Tu página explica por qué el servidor no aceptó algo y no borra lo escrito.';
        });
      },
      'WEB-10.4.3': function () {
        estructura();
        accesible();
        if (usaInner) falta('Pinta la lista sin innerHTML: document.createElement("li") y li.textContent.');
        return pedir('POST', LISTA, { nombre: 'Pan', precio: '3' }).then(function (r) {
          estadoEs(r, 400, 'un precio escrito como texto');
          return pedir('GET', '/api/v1/clientes');
        }).then(function (r) {
          estadoEs(r, 404, 'GET /api/v1/clientes');
          return esperar();
        }).then(catalogo).then(function (lista) {
          if (textos().length !== lista.length) falta('Al abrir la página debe verse el catálogo del servidor: ' + lista.length + ' productos.');
          return agregaBien('Café', 7);
        }).then(function () {
          if (!$('#aviso').textContent.trim()) falta('Cuando un producto se agrega, dilo en #aviso, por ejemplo «Agregado: Café».');
          return rechazaBien('Té', 0);
        }).then(function () { return agregaBien('<b>Té</b>', 2); }).then(function () {
          if ($('#lista b')) falta('Un nombre con etiquetas se volvió código: usa textContent.');
          N.forzar = { estado: 500, cuerpo: { error: 'Servidor en mantenimiento' } };
          return llamar('cargarLista', []).catch(function () { falta('Con el servidor caído, cargarLista() se detuvo con un error: revisa res.ok y usa try/catch.'); });
        }).then(function () { return esperar(); }).then(function () {
          N.forzar = null;
          if (!$('#aviso').textContent.trim()) falta('Con el servidor caído, #aviso quedó vacío.');
          return '¡Tienda completa! Proyecto final de Web terminado: tu página y tu servidor trabajan juntos.';
        });
      },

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
      },
      'WEB-9.1.1': function () {
        return pedir('GET', LISTA).then(function (r) {
          estadoEs(r, 200, 'GET ' + LISTA);
          listaDe(r);
          return llamar('responder', [{ metodo: 'GET', ruta: '/api/v1/clientes' }]).catch(fallo);
        }).then(function (r) {
          if (r && r.estado === 200) falta('Tu servidor también entrega los productos cuando piden /api/v1/clientes: revisa peticion.ruta en la condición.');
          return '¡Tu servidor ya responde! Devolvió la lista con estado 200.';
        });
      },
      'WEB-9.2.1': function () {
        function noExiste(ruta) {
          return pedir('GET', ruta).then(function (r) { estadoEs(r, 404, 'GET ' + ruta); conError(r, 'GET ' + ruta); });
        }
        return pedir('GET', LISTA).then(function (r) {
          estadoEs(r, 200, 'GET ' + LISTA);
          listaDe(r);
          return noExiste('/api/v1/clientes');
        }).then(function () { return noExiste('/api/v1/pedidos'); }).then(function () {
          return '¡Bien! Entregas los productos en su ruta y respondes 404 en las demás.';
        });
      },
      'WEB-9.3.1': function () {
        function rechaza(cuerpo, que) {
          return pedir('POST', LISTA, cuerpo).then(function (r) { estadoEs(r, 400, 'un producto ' + que); conError(r, 'un producto ' + que); });
        }
        return pedir('POST', LISTA, { nombre: 'Monitor', precio: 500 }).then(function (r) {
          estadoEs(r, 201, 'un producto correcto');
          return rechaza({ precio: 500 }, 'sin nombre');
        }).then(function () { return rechaza({ nombre: 'Monitor', precio: -10 }, 'con precio negativo'); })
          .then(function () { return rechaza({ nombre: 'Monitor', precio: 0 }, 'con precio 0'); })
          .then(function () { return rechaza({ nombre: 'Monitor' }, 'sin precio'); })
          .then(function () { return '¡Datos protegidos! Aceptas lo correcto y rechazas lo demás con 400.'; });
      },
      'WEB-9.4.1': function () {
        var antes, uno;
        function crear(nombre) {
          return pedir('POST', LISTA, { nombre: nombre, precio: 500 }).then(function (r) {
            estadoEs(r, 201, 'un producto correcto');
            var c = r.cuerpo;
            if (!c || c.nombre !== nombre || c.precio !== 500) falta('Devuelve en el cuerpo el producto que acabas de crear, con su nombre y su precio.');
            if (c.id === undefined || c.id === null) falta('Al producto nuevo le falta el id: agrégalo al crearlo.');
            return c;
          });
        }
        return pedir('GET', LISTA).then(function (r) {
          antes = listaDe(r).map(function (x) { return x.id; });
          return crear('Monitor');
        }).then(function (c) {
          uno = c.id;
          if (antes.indexOf(uno) >= 0) falta('El id ' + uno + ' ya lo tenía otro producto: cada uno necesita un id distinto.');
          return crear('Cable');
        }).then(function (c) {
          if (c.id === uno) falta('Creé dos productos y los dos recibieron el id ' + uno + ': cada uno necesita un id distinto.');
          return pedir('POST', LISTA, { precio: 500 });
        }).then(function (r) {
          estadoEs(r, 400, 'un producto sin nombre');
          return pedir('GET', LISTA);
        }).then(function (r) {
          var ahora = listaDe(r);
          var tiene = function (n) { return ahora.some(function (x) { return x.nombre === n; }); };
          if (!tiene('Monitor') || !tiene('Cable')) falta('Respondiste 201, pero al pedir la lista el producto nuevo no está: agrégalo con productos.push(nuevo).');
          var ids = ahora.map(function (x) { return x.id; });
          if (ids.some(function (x, i) { return ids.indexOf(x) !== i; })) falta('Hay dos productos con el mismo id en la lista: el siguiente id es productos.length + 1.');
          if (ahora.length !== antes.length + 2) falta('Creé dos productos y la lista creció en ' + (ahora.length - antes.length) + ': agrega cada producto una vez y nunca guardes los rechazados.');
          return '¡Nivel completado! Tu servidor muestra, rechaza y crea productos.';
        });
      }
    };

    function responder(ok, msg) {
      // Aunque el código se trague el error con un try, un bucle sin fin nunca aprueba.
      if (window.__nexusBucle) { ok = false; msg = 'Tu código se quedó dando vueltas: un bucle no termina nunca. Revisa que la condición del while o del for llegue a ser falsa.'; }
      parent.postMessage({ tipo: 'revision', ok: ok, msg: msg }, '*');
    }
    if (/^WEB-([239]|10)\./.test(id) && !cargado) {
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
  [1, 2, 3, 9].forEach(function (n) { [1, 2, 3, 4].forEach(function (p) { IDS.push('WEB-' + n + '.' + p + '.1'); }); });
  // El proyecto final tiene tres retos por paso.
  [1, 2, 3, 4].forEach(function (p) { [1, 2, 3].forEach(function (r) { IDS.push('WEB-10.' + p + '.' + r); }); });
  var NOMBRES = ['tareas', 'cargarProductos', 'consultar', 'enviarProducto', 'pintarSeguro', 'responder', 'cargarLista', 'agregarProducto'];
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
    // Con servidor.js (proyecto final), ese archivo corre antes que app.js y fetch llega a su responder.
    var conServidor = typeof archivos['servidor.js'] === 'string';
    var servidor = 'try {\n' + root.WebBucles.proteger(String(archivos['servidor.js'] || '')) + '\n} catch (e) { window.__nexus.error = "servidor.js: " + (e && e.message || String(e)); }\n' +
      'window.__nexus.servidor = function () { return typeof responder === "function" ? responder : undefined; };';
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src data:; style-src data:; img-src data:">' +
      '<link rel="stylesheet" href="' + dato('text/css', ':root{--nexus-lista:1}\n' + css) + '">' +
      '<link rel="stylesheet" href="' + dato('text/css', '*{transition:none!important;animation:none!important}') + '">' +
      guion(root.WebBucles.guardia) + guion('(' + preparar + ')()') + (conServidor ? guion('(' + conectar + ')()') : '') +
      '</head><body>' + String(archivos['index.html'] || '') +
      (conServidor ? guion(servidor) : '') + guion(alumno) +
      guion('window.addEventListener("load", function () { (' + revisar + ')(' + JSON.stringify(id) + ', ' + JSON.stringify(sinComentarios) + ', !!window.__nexus.funciones); });') +
      '</body></html>';
  }

  function validar(id, archivos) {
    // Los retos del módulo SEO y GEO miran el HTML sin abrir la página: viven en seo.js.
    if (/^SEO-/.test(id) && root.SeoComprobar) return root.SeoComprobar.validar(id, archivos);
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
