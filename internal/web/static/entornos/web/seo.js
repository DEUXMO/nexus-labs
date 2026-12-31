(function (root) {
  'use strict';

  // Comprobaciones del módulo SEO y GEO (retos SEO-*). Miran el HTML como lo lee un buscador:
  // DOMParser arma la página sin ejecutar su código ni descargar nada, y se revisan las etiquetas.
  // Así vale cualquier forma correcta de escribirlo y no pasa una palabra escondida en un comentario.

  var GENERICOS = ['aqui', 'clic aqui', 'click aqui', 'haz clic aqui', 'haz click aqui', 'pulsa aqui', 'entra aqui',
    'clic', 'click', 'leer mas', 'lee mas', 'ver mas', 'mas', 'mas informacion', 'ver', 'enlace', 'link', 'este enlace'];
  var ALT_VACIOS = ['imagen', 'foto', 'fotografia', 'icono', 'img', 'logo', 'banner', 'dibujo', 'picture', 'image'];

  function falta(msg) { var e = new Error(msg); e.falta = true; throw e; }

  // Minúsculas, sin tildes ni signos: «¡Haz clic AQUÍ!» queda «haz clic aqui».
  function plano(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function palabras(t) { var p = plano(t); return p ? p.split(' ') : []; }

  function leer(archivos) {
    return new DOMParser().parseFromString(String(archivos['index.html'] || ''), 'text/html');
  }
  function todos(doc, sel) { return [].slice.call(doc.querySelectorAll(sel)); }

  function h1Con(doc, texto) {
    var buscado = plano(texto);
    var h1 = todos(doc, 'h1');
    if (!h1.length) falta('No encontré ningún <h1>. El título principal va en <h1>' + texto + '</h1>.');
    if (!h1.some(function (h) { return plano(h.textContent).indexOf(buscado) >= 0; })) {
      falta('Hay un <h1>, pero no dice «' + texto + '». Escribe ese texto dentro del <h1>.');
    }
  }

  function hrefReal(a) {
    var h = (a.getAttribute('href') || '').trim();
    return h !== '' && h.charAt(0) !== '#' && !/^javascript:/i.test(h);
  }
  function revisarHref(a) {
    var nombre = a.textContent.trim() || 'un enlace';
    if (!a.hasAttribute('href')) falta('El enlace «' + nombre + '» no tiene href: el robot no sabe adónde lleva.');
    var h = a.getAttribute('href').trim();
    if (/^javascript:/i.test(h)) falta('El enlace «' + nombre + '» tiene href="javascript:…": eso es código, no una dirección. Escribe la dirección, como href="/contacto".');
    if (h === '' || h.charAt(0) === '#') falta('El enlace «' + nombre + '» no lleva a ninguna página: escribe su dirección en href.');
  }
  function destino(a) {
    var h = (a.getAttribute('href') || '').trim();
    var m = h.match(/^https?:\/\/[^/]+(\/.*)?$/i);
    if (m) h = m[1] || '/';
    if (h.length > 1) h = h.replace(/\/+$/, '');
    return h;
  }
  function enlaceA(doc, sel, dir) {
    return todos(doc, sel).filter(function (a) { return a.tagName === 'A' && destino(a) === dir; })[0];
  }

  // Un menú: cada página con su <a href>, y nada que haga de enlace sin serlo.
  function menu(doc, paginas) {
    var nav = doc.querySelector('nav');
    if (!nav) falta('Conserva el menú <nav> en index.html.');
    paginas.forEach(function (p) {
      var a = enlaceA(doc, 'nav a', p[1]);
      if (a && plano(a.textContent).indexOf(plano(p[0])) >= 0) return;
      var otro = todos(doc, 'nav span, nav button, nav div, nav a').filter(function (el) { return plano(el.textContent) === plano(p[0]); })[0];
      if (otro && otro.tagName !== 'A') falta('«' + p[0] + '» todavía es un <' + otro.tagName.toLowerCase() + '>: cámbialo por <a href="' + p[1] + '">' + p[0] + '</a>.');
      if (otro) revisarHref(otro);
      falta('En el menú falta el enlace <a href="' + p[1] + '">' + p[0] + '</a>.');
    });
    todos(doc, 'nav span, nav button, nav div').forEach(function (el) {
      var t = plano(el.textContent);
      paginas.forEach(function (p) { if (t === plano(p[0])) falta('«' + p[0] + '» quedó también como <' + el.tagName.toLowerCase() + '> en el menú. Cámbialo por el enlace, no lo copies.'); });
    });
    todos(doc, 'nav a').forEach(revisarHref);
    if (nav.querySelector('button')) falta('Quedó un <button> en el menú: para ir a otra página se usa <a href>, no un botón.');
  }

  function textoDeEnlace(a) {
    var t = a.textContent.trim();
    if (!t) t = todos(a, 'img').map(function (i) { return i.getAttribute('alt') || ''; }).join(' ');
    return t;
  }
  function enlaceClaro(a, nombre) {
    var t = textoDeEnlace(a);
    if (!plano(t)) falta('El enlace a ' + destino(a) + ' no tiene texto: nadie sabe adónde lleva.');
    if (GENERICOS.indexOf(plano(t)) >= 0) falta('«' + t + '» no dice adónde lleva. Léelo solo, sin la frase de al lado: ¿se entiende? Nombra el destino, por ejemplo «el curso de ' + nombre + '».');
    if (plano(t).indexOf(plano(nombre)) < 0) falta('El enlace a ' + destino(a) + ' dice «' + t + '». Que nombre adónde lleva: ' + nombre + '.');
  }

  function altBueno(img, minimo) {
    if (!img.hasAttribute('alt')) falta('La foto no tiene alt. Agrega alt="…" con una descripción de lo que se ve.');
    var alt = img.getAttribute('alt');
    var p = palabras(alt);
    if (!p.length) falta('El alt de la foto está vacío. Describe lo que se ve en ella.');
    if (p.length === 1 && ALT_VACIOS.indexOf(p[0]) >= 0) falta('alt="' + alt + '" no describe nada. Cuenta qué se ve, como «Estudiantes programando en una clase».');
    var cuenta = {};
    p.forEach(function (w) { if (w.length >= 4) cuenta[w] = (cuenta[w] || 0) + 1; });
    var repetida = Object.keys(cuenta).filter(function (w) { return cuenta[w] > 1; })[0];
    if (repetida) falta('El alt repite «' + repetida + '». Eso es relleno de palabras clave y Google lo trata como spam: describe la foto una sola vez, en una frase normal.');
    if (alt.length > 125 || p.length > 16) falta('El alt es muy largo. Una frase corta basta para describir la foto.');
    if (p.length < minimo) falta('El alt «' + alt + '» es muy corto. Describe la foto con al menos ' + minimo + ' palabras.');
  }

  function parrafoEnMain(doc, minimo) {
    var ps = todos(doc, 'main p').filter(function (p) { return palabras(p.textContent).length >= minimo; });
    if (!ps.length) falta('Dentro de <main> falta un párrafo <p> de al menos ' + minimo + ' palabras que cuente qué se aprende. Un texto en un comentario o en el alt no cuenta: tiene que verse en la página.');
  }


  // ---- SEO-2: el <title> y la meta descripción ----
  var TITULO_VAGO = ['inicio', 'home', 'bienvenido', 'bienvenidos', 'bienvenida', 'pagina', 'pagina principal', 'sin titulo', 'untitled', 'documento', 'document', 'index', 'perfil'];

  function repetida(texto, veces) {
    var cuenta = {};
    palabras(texto).forEach(function (w) { if (w.length >= 4) cuenta[w] = (cuenta[w] || 0) + 1; });
    return Object.keys(cuenta).filter(function (w) { return cuenta[w] > veces; })[0];
  }

  function titulo(doc) {
    var t = todos(doc, 'title');
    if (!t.length) falta('Falta el <title>. Va dentro de <head>: <title>…</title>.');
    if (t.some(function (x) { return !x.closest('head'); })) falta('Un <title> quedó dentro de <body>. El título no se ve en la página: va dentro de <head>.');
    if (t.length > 1) falta('Hay ' + t.length + ' etiquetas <title>. Una página tiene un solo título: deja una y borra las demás.');
    var texto = t[0].textContent.trim();
    if (!plano(texto)) falta('El <title> está vacío. Escribe dentro qué hay en la página.');
    return texto;
  }
  function tituloBueno(texto, debe, nombre) {
    var p = palabras(texto);
    if (p.some(function (w) { return ['inicio', 'home', 'bienvenido', 'bienvenidos', 'bienvenida'].indexOf(w) >= 0; }) || TITULO_VAGO.indexOf(plano(texto)) >= 0) {
      falta('«' + texto + '» no dice qué hay en la página. Entre diez resultados de Google, nadie sabría qué va a encontrar.');
    }
    var r = repetida(texto, 1);
    if (r) falta('El título repite «' + r + '». Eso es relleno de palabras clave: unas pocas palabras que describen la página bastan.');
    if (texto.length > 70) falta('El título tiene ' + texto.length + ' letras. Google corta los títulos largos en sus resultados: déjalo en menos de 70.');
    (debe || []).forEach(function (w) {
      if (plano(texto).indexOf(plano(w)) < 0) falta('El título dice «' + texto + '». Tiene que nombrar ' + (nombre || w) + '.');
    });
  }
  function conMarca(texto) {
    return /[|:\-–—]\s*academia sol\s*$/i.test(texto) || /^\s*academia sol\s*[|:\-–—]/i.test(texto);
  }
  function marca(texto) {
    if (plano(texto).indexOf('academia sol') < 0) falta('El título no lleva el nombre del sitio. Agrega «Academia Sol» al principio o al final.');
    if (!conMarca(texto)) falta('«Academia Sol» tiene que ir al principio o al final, separado con |, - o :. Por ejemplo: «Curso de Linux | Academia Sol».');
  }

  function descripcion(doc) {
    var d = todos(doc, 'meta').filter(function (m) { return (m.getAttribute('name') || '').trim().toLowerCase() === 'description'; });
    if (!d.length) falta('Falta la meta descripción. Va en <head>: <meta name="description" content="…">. El name es «description», en inglés.');
    if (d.some(function (m) { return !m.closest('head'); })) falta('La meta descripción quedó dentro de <body>. Muévela a <head>.');
    if (d.length > 1) falta('Hay ' + d.length + ' meta descripciones. Una página tiene una sola: deja la que resume la página y borra las demás.');
    return (d[0].getAttribute('content') || '').trim();
  }
  function descripcionBuena(texto, minimo) {
    var p = palabras(texto);
    if (!p.length) falta('La meta descripción está vacía. Escribe en content qué hay en la página.');
    var trozos = texto.split(',').filter(function (x) { return plano(x); });
    if (trozos.length >= 4 && p.length / trozos.length <= 2.5) falta('La descripción es una lista de palabras separadas por comas. Escríbela como una o dos frases normales que cuenten qué hay en la página.');
    var r = repetida(texto, 2);
    if (r) falta('La descripción repite «' + r + '» muchas veces. Eso es relleno: cuenta lo que hay en la página con frases normales.');
    if (p.length < minimo) falta('La descripción tiene ' + p.length + ' palabras. Cuenta un poco más: al menos ' + minimo + ' palabras sobre lo que hay en la página.');
  }
  function sinKeywords(doc) {
    if (todos(doc, 'meta').some(function (m) { return (m.getAttribute('name') || '').trim().toLowerCase() === 'keywords'; })) {
      falta('Sigue la etiqueta <meta name="keywords">. Google no la usa: bórrala entera.');
    }
  }
  function vista(doc) {
    var t = titulo(doc), d = '';
    try { d = descripcion(doc); } catch (e) { d = ''; }
    if (d.length > 150) d = d.slice(0, 150).replace(/\s+\S*$/, '') + '…';
    return ' En Google se vería así: «' + t + '»' + (d ? ' · «' + d + '»' : '');
  }

  var RETOS = {
    'SEO-2.1.1': function (doc) {
      var t = titulo(doc);
      tituloBueno(t, ['python'], 'el curso de Python');
      if (palabras(t).length < 3) falta('El título «' + t + '» es muy corto. Di qué hay en la página: el curso de Python.');
      return '¡Bien! La página ya tiene título.' + vista(doc);
    },
    'SEO-2.1.2': function (doc) {
      var t = titulo(doc);
      tituloBueno(t, ['academia sol'], 'la academia: Academia Sol');
      if (!palabras(t).some(function (w) { return ['curso', 'cursos', 'programacion', 'programar', 'aprende', 'clases'].indexOf(w) >= 0; })) {
        falta('El título dice de quién es la página, pero no qué ofrece. Agrega qué hay en ella: cursos de programación.');
      }
      return '¡Mucho mejor! Quien vea el resultado ya sabe qué es la página.' + vista(doc);
    },
    'SEO-2.1.3': function (doc) {
      var t = titulo(doc);
      tituloBueno(t, ['python', 'academia sol'], 'el curso de Python y Academia Sol');
      return '¡Así está bien! Un título claro dice más que una lista.' + vista(doc);
    },
    'SEO-2.2.1': function (doc) {
      var t = titulo(doc);
      tituloBueno(t, ['linux'], 'el curso de Linux');
      marca(t);
      return '¡Bien! El título dice qué es la página y de quién es.' + vista(doc);
    },
    'SEO-2.2.2': function (doc) {
      var t = titulo(doc);
      if (palabras(t).indexOf('python') >= 0) falta('El título todavía dice Python, pero la página es del curso de Linux. Que diga lo mismo que el <h1>.');
      tituloBueno(t, ['linux'], 'el curso de Linux, como el <h1>');
      marca(t);
      return '¡Bien visto! El título y la página hablan de lo mismo.' + vista(doc);
    },
    'SEO-2.2.3': function (doc) {
      var t = titulo(doc);
      if (/2026/.test(t)) falta('El título todavía dice 2026. La página ya es de 2027: cámbialo.');
      if (!/2027/.test(t)) falta('El título tiene que decir 2027, como el <h1> de la página.');
      tituloBueno(t, ['inscripciones'], 'las inscripciones');
      return '¡Listo! El título ya está al día con la página.' + vista(doc);
    },
    'SEO-2.3.1': function (doc) {
      tituloBueno(titulo(doc), ['python'], 'el curso de Python');
      var d = descripcion(doc);
      descripcionBuena(d, 10);
      if (palabras(d).indexOf('python') < 0) falta('La descripción no dice de qué es el curso. Que nombre Python.');
      return '¡Bien! Ya tienes título y descripción.' + vista(doc);
    },
    'SEO-2.3.2': function (doc) {
      var d = descripcion(doc);
      descripcionBuena(d, 10);
      if (palabras(d).indexOf('python') < 0) falta('La descripción no dice de qué es el curso. Que nombre Python.');
      return '¡Eso es! Una frase clara se entiende mejor.' + vista(doc);
    },
    'SEO-2.3.3': function (doc) {
      var d = descripcion(doc);
      descripcionBuena(d, 10);
      var p = palabras(d);
      if (p.indexOf('linux') < 0) falta('La descripción no dice de qué es la página. Que nombre el curso de Linux.');
      if (!p.some(function (w) { return ['terminal', 'servidor', 'servidores', 'comandos', 'consola'].indexOf(w) >= 0; })) {
        falta('La descripción todavía no cuenta qué se aprende. Mira el párrafo de la página: la terminal, el servidor.');
      }
      return '¡Muy bien! La descripción cuenta lo que la persona va a encontrar.' + vista(doc);
    },
    'SEO-2.4.1': function (doc) {
      sinKeywords(doc);
      var d = descripcion(doc);
      descripcionBuena(d, 10);
      tituloBueno(titulo(doc), ['web'], 'el curso de Web');
      return '¡Limpio! El <head> solo tiene lo que de verdad usa Google.' + vista(doc);
    },
    'SEO-2.4.2': function (doc) {
      var t = titulo(doc);
      var d = descripcion(doc);
      if (palabras(t).indexOf('python') < 0) falta('Quedó el título que no habla del curso. Deja el que dice «Curso de Python».');
      if (palabras(d).indexOf('python') < 0) falta('Quedó la descripción que no habla del curso. Deja la que habla de Python.');
      return '¡Bien! Un título y una descripción, sin dudas.' + vista(doc);
    },
    'SEO-2.4.3': function (doc) {
      var t = titulo(doc);
      tituloBueno(t, ['web'], 'el curso de Web');
      marca(t);
      var d = descripcion(doc);
      descripcionBuena(d, 10);
      if (!palabras(d).some(function (w) { return ['web', 'html', 'css', 'javascript', 'pagina', 'paginas'].indexOf(w) >= 0; })) {
        falta('La descripción no cuenta de qué es la página. Mira el <h1> y el párrafo: HTML, CSS y JavaScript.');
      }
      sinKeywords(doc);
      return '¡Nivel completado! Tu página se presenta bien en Google.' + vista(doc);
    },
    'SEO-1.1.1': function (doc) {
      h1Con(doc, 'Academia Sol');
      return '¡Bien! Ahora el nombre de la academia es texto que cualquier buscador puede leer.';
    },
    'SEO-1.1.2': function (doc) {
      var resto = todos(doc, 'div, p, span').filter(function (el) { return plano(el.textContent) === plano('Cursos de programación'); });
      if (resto.length && !todos(doc, 'h1').length) falta('«Cursos de programación» sigue en un <' + resto[0].tagName.toLowerCase() + '>. Cambia la etiqueta por <h1>: el tamaño lo da el CSS, el h1 dice que es el título.');
      h1Con(doc, 'Cursos de programación');
      if (resto.length) falta('Quedó también el <' + resto[0].tagName.toLowerCase() + '> con el mismo texto. No lo copies: cambia esa etiqueta por <h1>.');
      return '¡Eso es! El título ya no solo se ve grande: ahora el buscador sabe que es el título.';
    },
    'SEO-1.1.3': function (doc) {
      h1Con(doc, 'Curso de Python');
      parrafoEnMain(doc, 12);
      return '¡Muy bien! Ahora la página dice con palabras qué enseña.';
    },
    'SEO-1.2.1': function (doc) {
      menu(doc, [['Inicio', '/'], ['Cursos', '/cursos']]);
      return '¡Listo! El robot ya puede seguir el enlace a Cursos.';
    },
    'SEO-1.2.2': function (doc) {
      menu(doc, [['Inicio', '/'], ['Precios', '/precios'], ['Contacto', '/contacto']]);
      return '¡Bien visto! Los tres enlaces del menú llevan una dirección real.';
    },
    'SEO-1.2.3': function (doc) {
      menu(doc, [['Inicio', '/'], ['Cursos', '/cursos'], ['Precios', '/precios']]);
      return '¡Menú arreglado! Desde aquí el robot llega a las tres páginas.';
    },
    'SEO-1.3.1': function (doc) {
      var a = enlaceA(doc, 'a', '/cursos/python');
      if (!a) falta('Conserva el enlace <a href="/cursos/python">.');
      enlaceClaro(a, 'Python');
      return '¡Claro y corto! Leído solo, el enlace ya dice adónde lleva.';
    },
    'SEO-1.3.2': function (doc) {
      var a = enlaceA(doc, 'a', '/cursos/web');
      if (!a) falta('Conserva el enlace <a href="/cursos/web">.');
      var img = a.querySelector('img');
      if (!img) falta('Conserva la imagen dentro del enlace.');
      if (!img.hasAttribute('alt') || !plano(img.getAttribute('alt'))) falta('La imagen del enlace tiene el alt vacío, así que el enlace no dice nada. Escribe adónde lleva, como alt="Curso de Web".');
      var alt = img.getAttribute('alt');
      if (ALT_VACIOS.indexOf(plano(alt)) >= 0) falta('alt="' + alt + '" no dice adónde lleva el enlace. Nombra el destino: el curso de Web.');
      if (palabras(alt).indexOf('web') < 0) falta('El alt dice «' + alt + '». Como es el texto del enlace, tiene que nombrar adónde lleva: el curso de Web.');
      return '¡Perfecto! El enlace con imagen ya tiene un texto que el buscador entiende.';
    },
    'SEO-1.3.3': function (doc) {
      var vistos = {};
      [['Python', '/cursos/python'], ['Web', '/cursos/web'], ['Linux', '/cursos/linux']].forEach(function (c) {
        var a = enlaceA(doc, 'a', c[1]);
        if (!a) falta('Conserva el enlace <a href="' + c[1] + '">.');
        enlaceClaro(a, c[0]);
        var t = plano(textoDeEnlace(a));
        if (vistos[t]) falta('Dos enlaces dicen lo mismo: «' + textoDeEnlace(a) + '». Cada uno lleva a un curso distinto.');
        vistos[t] = true;
      });
      return '¡Muy bien! Cada tarjeta lleva un enlace distinto que dice adónde va.';
    },
    'SEO-1.4.1': function (doc) {
      var img = doc.querySelector('img.foto') || doc.querySelector('main img');
      if (!img) falta('Conserva la foto <img class="foto"> en index.html.');
      altBueno(img, 3);
      return '¡Bien! Ahora el buscador y los lectores de pantalla saben qué muestra la foto.';
    },
    'SEO-1.4.2': function (doc) {
      var img = doc.querySelector('img.foto') || doc.querySelector('main img');
      if (!img) falta('Conserva la foto <img class="foto"> en index.html.');
      altBueno(img, 3);
      return '¡Así se hace! Una descripción honesta sirve más que una lista de palabras repetidas.';
    },
    'SEO-1.4.3': function (doc) {
      var resto = todos(doc, 'div, p, span').filter(function (el) { return plano(el.textContent) === plano('Academia Sol'); });
      if (resto.length) falta('«Academia Sol» sigue en un <' + resto[0].tagName.toLowerCase() + '>. El nombre de la página va en <h1>.');
      h1Con(doc, 'Academia Sol');
      menu(doc, [['Inicio', '/'], ['Cursos', '/cursos'], ['Contacto', '/contacto']]);
      todos(doc, 'a').forEach(function (a) {
        revisarHref(a);
        var t = textoDeEnlace(a);
        if (GENERICOS.indexOf(plano(t)) >= 0) falta('«' + t + '» no dice adónde lleva. Nombra el destino, por ejemplo «la lista de cursos».');
      });
      var img = doc.querySelector('img.foto');
      if (!img) falta('Conserva la foto <img class="foto"> en index.html.');
      altBueno(img, 3);
      return '¡Nivel completado! Tu página ya se puede recorrer y entender: lo primero que necesita cualquier buscador.';
    }
  };

  function validar(id, archivos) {
    if (!RETOS[id]) return Promise.resolve({ ok: false, msg: 'No existe validador para el reto ' + id + '.' });
    try {
      return Promise.resolve({ ok: true, msg: RETOS[id](leer(archivos || {})) });
    } catch (e) {
      return Promise.resolve({ ok: false, msg: e.falta ? e.message : 'No pude revisar tu página: ' + e.message });
    }
  }

  root.SeoComprobar = {
    validar: validar,
    ids: function () { return Object.keys(RETOS); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
