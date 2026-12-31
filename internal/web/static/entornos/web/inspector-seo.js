(function (root) {
  'use strict';

  // Inspector de los retos SEO-*: cómo ven la página un buscador y un robot de IA. Lee los archivos del alumno con
  // DOMParser: no ejecuta su código, no descarga nada y todo lo que escribe sale como texto.

  var DIRECCION = 'https://tu-sitio.com';
  var AGENTES = [['Googlebot', 'Buscador de Google'], ['Bingbot', 'Buscador de Bing'], ['OAI-SearchBot', 'Búsqueda de ChatGPT'],
    ['Claude-SearchBot', 'Búsqueda de Claude'], ['PerplexityBot', 'Búsqueda de Perplexity'], ['GPTBot', 'Entrenar a ChatGPT'], ['ClaudeBot', 'Entrenar a Claude'], ['Google-Extended', 'Entrenar a Gemini']];

  function limpio(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }

  // ¿Deja robots.txt que ese robot lea esa ruta? Vale el grupo con su nombre y, si no hay, el de «*».
  // Dentro del grupo gana la regla más larga y, si empatan, Allow (RFC 9309).
  function puede(robots, agente, ruta) {
    var grupos = [], actual = null, enAgentes = false;
    String(robots || '').split(/\r?\n/).forEach(function (l) {
      var m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(l.replace(/#.*/, ''));
      if (!m) return;
      var campo = m[1].toLowerCase();
      if (campo === 'user-agent') {
        if (!enAgentes) { actual = { agentes: [], reglas: [] }; grupos.push(actual); }
        actual.agentes.push(m[2].toLowerCase());
        enAgentes = true;
      } else if (campo === 'allow' || campo === 'disallow') {
        enAgentes = false;
        if (actual && m[2]) actual.reglas.push({ deja: campo === 'allow', ruta: m[2] });
      }
    });
    var de = function (n) { return grupos.filter(function (g) { return g.agentes.indexOf(n) >= 0; }); };
    var suyos = de(agente.toLowerCase());
    if (!suyos.length) suyos = de('*');
    var gana = null;
    suyos.forEach(function (g) {
      g.reglas.forEach(function (r) {
        var fin = r.ruta.slice(-1) === '$';
        var patron = (fin ? r.ruta.slice(0, -1) : r.ruta).split('*').map(function (p) { return p.replace(/[.+?^${}()|[\]\\]/g, '\\$&'); }).join('.*');
        if (!new RegExp('^' + patron + (fin ? '$' : '')).test(ruta)) return;
        if (!gana || r.ruta.length > gana.ruta.length || (r.ruta.length === gana.ruta.length && r.deja)) gana = r;
      });
    });
    return !gana || gana.deja;
  }

  function datosJson(doc, archivos) {
    return [].map.call(doc.querySelectorAll('script[type="application/ld+json"]'), function (s) { return s.textContent; })
      .concat(typeof archivos['schema.json'] === 'string' ? [archivos['schema.json']] : [])
      .map(function (texto) {
        try {
          var d = JSON.parse(texto);
          var lista = Array.isArray(d) ? d : d && Array.isArray(d['@graph']) ? d['@graph'] : [d];
          return { bien: true, cosas: lista.filter(function (x) { return x && typeof x === 'object'; }) };
        } catch (e) { return { bien: false, error: e.message }; }
      });
  }

  // El texto en el orden de la página, como lo recibe un robot que no ejecuta JavaScript.
  function lectura(doc) {
    var out = [];
    (function andar(n) {
      [].forEach.call(n.childNodes, function (h) {
        if (h.nodeType === 3) {
          if (limpio(h.data)) out.push({ tipo: 'texto', texto: limpio(h.data) });
          return;
        }
        if (h.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|SVG)$/i.test(h.tagName)) return;
        if (h.tagName === 'IMG') {
          out.push(h.hasAttribute('alt') ? { tipo: 'imagen', texto: limpio(h.getAttribute('alt')) || '(decorativa)' } : { tipo: 'mal', texto: 'Imagen sin alt: no sabe qué muestra' });
        } else if (/^H[1-6]$/.test(h.tagName)) {
          out.push({ tipo: 'titulo', nivel: h.tagName.toLowerCase(), texto: limpio(h.textContent) || '(vacío)' });
        } else if (/^(P|LI|TD|TH|A|BUTTON|DT|DD|FIGCAPTION|CAPTION)$/.test(h.tagName) && !h.querySelector('img,ul,ol,table')) {
          if (limpio(h.textContent)) out.push({ tipo: 'texto', texto: limpio(h.textContent) });
        } else andar(h);
      });
    })(doc.body);
    return out;
  }

  function analizar(archivos, pagina) {
    var doc = new DOMParser().parseFromString(String(archivos[pagina || 'index.html'] || ''), 'text/html');
    var meta = function (sel) { var m = doc.querySelector(sel); return m ? limpio(m.getAttribute('content')) : ''; };
    var canonica = doc.querySelector('link[rel="canonical"]');
    var robots = archivos['robots.txt'];
    return {
      titulo: limpio((doc.querySelector('title') || {}).textContent),
      descripcion: meta('meta[name="description" i]'),
      direccion: (canonica && limpio(canonica.getAttribute('href'))) || DIRECCION,
      noindex: /noindex|none/i.test(meta('meta[name="robots" i]')),
      bloqueada: !puede(robots, 'Googlebot', '/'),
      social: { titulo: meta('meta[property="og:title"]'), descripcion: meta('meta[property="og:description"]'), imagen: meta('meta[property="og:image"]') },
      datos: datosJson(doc, archivos),
      lectura: lectura(doc),
      enlaces: [].map.call(doc.querySelectorAll('a'), function (a) {
        var h = limpio(a.getAttribute('href'));
        var img = a.querySelector('img[alt]');
        return { texto: limpio(a.textContent) || (img && limpio(img.getAttribute('alt'))) || '(sin texto)', destino: h || 'sin href', sigue: !!h && h.charAt(0) !== '#' && !/^(javascript|mailto|tel):/i.test(h) };
      }),
      accesos: typeof robots === 'string' ? AGENTES.map(function (a) { return { nombre: a[0], que: a[1], entra: puede(robots, a[0], '/') }; }) : null,
      mapa: typeof archivos['sitemap.xml'] === 'string' ? (archivos['sitemap.xml'].match(/<loc>/g) || []).length : null,
      rutas: typeof robots === 'string' && rutas ? rutas.map(function (r) { return { ruta: r, entra: puede(robots, 'Googlebot', r) }; }) : null,
      llms: typeof archivos['llms.txt'] === 'string' ? archivos['llms.txt'] : null
    };
  }

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }
  function caja(titulo) {
    var c = nodo('section', 'insp-caja');
    c.appendChild(nodo('h3', null, titulo));
    [].slice.call(arguments, 1).forEach(function (x) { if (x) c.appendChild(x); });
    return c;
  }
  function pildora(bien, texto) { return nodo('span', 'insp-pildora ' + (bien ? 'insp-bien' : 'insp-mal'), texto); }
  function tabla(leyenda, columnas, filas) {
    var t = nodo('table', 'insp-tabla');
    t.appendChild(nodo('caption', 'solo-lectores', leyenda));
    var cab = t.appendChild(nodo('thead')).appendChild(nodo('tr'));
    columnas.forEach(function (c) { cab.appendChild(nodo('th', null, c)).scope = 'col'; });
    var cuerpo = t.appendChild(nodo('tbody'));
    filas.forEach(function (f) {
      var tr = cuerpo.appendChild(nodo('tr'));
      f.forEach(function (c) { var td = tr.appendChild(nodo('td')); if (typeof c === 'string') td.textContent = c; else td.appendChild(c); });
    });
    return t;
  }

  var VISTAS = {
    buscador: function (a) {
      var res = nodo('div', 'insp-resultado');
      res.appendChild(nodo('p', 'insp-direccion', a.direccion));
      res.appendChild(nodo('p', 'insp-titulo', a.titulo || 'Sin <title>'));
      res.appendChild(nodo('p', null, a.descripcion || 'Sin descripción: el buscador escoge un trozo del texto de la página.'));
      var fuera = a.bloqueada ? 'robots.txt no deja entrar a Google' : a.noindex ? 'noindex: pides que no salga en los resultados' : '';
      var c = [caja('Así puede salir en Google', pildora(!fuera, fuera || 'Puede salir en los resultados'), res,
        nodo('p', 'insp-nota', 'Título: ' + a.titulo.length + ' letras · Descripción: ' + a.descripcion.length + ' letras. Si no caben, Google los corta, y a veces escribe otros.'))];
      var s = a.social;
      if (s.titulo || s.descripcion || s.imagen) {
        var t = nodo('div', 'insp-social');
        t.appendChild(nodo('p', 'insp-social-imagen', s.imagen ? 'Imagen: ' + s.imagen : 'Sin og:image'));
        t.appendChild(nodo('p', 'insp-social-titulo', s.titulo || a.titulo || 'Sin título'));
        t.appendChild(nodo('p', null, s.descripcion || a.descripcion));
        c.push(caja('Al compartir el enlace', t));
      }
      return c;
    },
    ia: function (a) {
      var l = nodo('ol', 'insp-lectura');
      a.lectura.forEach(function (x) {
        var li = l.appendChild(nodo('li', 'insp-' + x.tipo));
        var marca = x.tipo === 'titulo' ? x.nivel : x.tipo === 'imagen' ? 'alt' : '';
        if (marca) li.appendChild(nodo('code', null, marca));
        li.appendChild(nodo('span', null, x.texto));
      });
      var c = [caja('Lo que lee un robot de IA', nodo('p', 'insp-nota', 'Muchos no ejecutan JavaScript ni aplican el CSS: solo les llega esto, en este orden.'), a.lectura.length ? l : nodo('p', 'vacio', 'La página no tiene texto.'))];
      if (a.llms !== null) c.push(caja('llms.txt', nodo('p', 'insp-nota', 'Es una propuesta: no todos los asistentes lo leen.'), nodo('pre', 'insp-pre', a.llms || '(vacío)')));
      return c;
    },
    datos: function (a) {
      if (!a.datos.length) return [caja('Datos estructurados', nodo('p', 'insp-nota', 'Esta página no tiene JSON-LD. Sirve para decirle al buscador de qué trata: un curso, una receta, un evento… No es obligatorio.'))];
      return a.datos.map(function (d, i) {
        var titulo = 'Bloque ' + (i + 1);
        if (!d.bien) return caja(titulo, pildora(false, 'JSON con error'), nodo('p', 'insp-nota', 'El buscador lo ignora entero. ' + d.error));
        return caja.apply(null, [titulo, pildora(true, 'JSON válido')].concat(d.cosas.map(function (x) {
          return tabla('Propiedades', ['Propiedad', 'Valor'], Object.keys(x).map(function (k) { return [k, typeof x[k] === 'object' ? JSON.stringify(x[k]) : String(x[k])]; }));
        })));
      });
    },
    rastreo: function (a) {
      var siguen = a.enlaces.filter(function (e) { return e.sigue; }).length;
      var c = [];
      if (a.rutas) c.push(caja('Qué puede leer Googlebot', tabla('Rutas del reto', ['Ruta', 'Con tu robots.txt'], a.rutas.map(function (r) { return [r.ruta, pildora(r.entra, r.entra ? 'Entra' : 'No entra')]; }))));
      c.push(caja('Enlaces', a.enlaces.length
        ? tabla('Enlaces de la página', ['Texto', 'Destino', 'Robot'], a.enlaces.map(function (e) { return [e.texto, e.destino, pildora(e.sigue, e.sigue ? 'Lo sigue' : 'No lo sigue')]; }))
        : nodo('p', 'vacio', 'No hay enlaces <a>: el robot no puede pasar a otra página.'),
      a.enlaces.length ? nodo('p', 'insp-nota', 'Puede seguir ' + siguen + ' de ' + a.enlaces.length + '.') : null));
      if (a.accesos) c.push(caja('robots.txt', tabla('Qué robots pueden leer la portada', ['Robot', 'Para qué', 'Portada'], a.accesos.map(function (r) { return [r.nombre, r.que, pildora(r.entra, r.entra ? 'Entra' : 'No entra')]; }))));
      if (a.mapa !== null) c.push(caja('sitemap.xml', nodo('p', null, a.mapa === 1 ? '1 dirección.' : a.mapa + ' direcciones.')));
      return c;
    }
  };

  var ORDEN = ['pagina', 'buscador', 'ia', 'datos', 'rastreo'];
  var barra = null, vista = null, abierta = 'pagina', leer = null, cual = null, rutas = null;

  function pintar() {
    if (!barra || barra.hidden || abierta === 'pagina') return;
    var arriba = vista.scrollTop;
    vista.textContent = '';
    VISTAS[abierta](analizar(leer(), cual())).forEach(function (n) { vista.appendChild(n); });
    vista.scrollTop = arriba;
  }

  function abrir(nombre, enfocar) {
    abierta = nombre;
    ORDEN.forEach(function (n) {
      var b = document.getElementById('insp-' + n);
      b.setAttribute('aria-selected', n === nombre ? 'true' : 'false');
      b.tabIndex = n === nombre ? 0 : -1;
      if (n === nombre && enfocar) b.focus();
    });
    document.getElementById('panel-previo').setAttribute('data-inspector', nombre === 'pagina' ? 'no' : 'si');
    vista.hidden = nombre === 'pagina';
    vista.setAttribute('aria-labelledby', 'insp-' + nombre);
    vista.scrollTop = 0;
    pintar();
  }

  // leerArchivos devuelve los archivos como están ahora en el editor; quePagina, la que se está viendo.
  function preparar(leerArchivos, quePagina) {
    leer = leerArchivos;
    cual = quePagina;
    barra = document.getElementById('insp-pestanas');
    vista = document.getElementById('insp-vista');
    ORDEN.forEach(function (n, i) {
      var b = document.getElementById('insp-' + n);
      b.addEventListener('click', function () { abrir(n); });
      b.addEventListener('keydown', function (e) {
        var a = { ArrowRight: i + 1, ArrowLeft: i - 1 + ORDEN.length, Home: 0, End: ORDEN.length - 1 }[e.key];
        if (a === undefined) return;
        e.preventDefault();
        abrir(ORDEN[a % ORDEN.length], true);
      });
    });
  }

  // Solo en los retos de SEO y GEO; en los demás el taller queda como estaba.
  // Cada reto puede decir con qué vista abre (comprobar.vista) y qué rutas enseña Rastreo (comprobar.rutas).
  function mostrar(esSeo, vistaInicial, rutasReto) {
    rutas = Array.isArray(rutasReto) ? rutasReto : null;
    barra.hidden = !esSeo;
    abrir(!esSeo ? 'pagina' : ORDEN.indexOf(vistaInicial) >= 0 ? vistaInicial : 'buscador');
  }

  root.SeoInspector = { puede: puede, analizar: analizar, preparar: preparar, mostrar: mostrar, pintar: pintar };
})(typeof globalThis !== 'undefined' ? globalThis : window);
