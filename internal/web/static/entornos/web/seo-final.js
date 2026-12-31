(function (root) {
  'use strict';

  // Comprobaciones de la parte 4: lo que castiga Google (SEO-9) y el proyecto final (SEO-10).
  // Buscan la trampa en todo el código, también en comentarios y atributos: moverla de sitio no es quitarla.
  var A = root.SeoComprobar.ayudas;
  var falta = A.falta, plano = A.plano, palabras = A.palabras, todos = A.todos, visible = A.visible;

  function rel(el) { return (el.getAttribute('rel') || '').toLowerCase().split(/[\s,]+/).filter(Boolean); }
  function seVe(doc, frase) { return (' ' + visible(doc.body) + ' ').indexOf(' ' + plano(frase) + ' ') >= 0; }
  function conserva(doc, frases) { frases.forEach(function (f) { if (!seVe(doc, f)) falta('La página debe seguir diciendo «' + f + '».'); }); }
  function sinRastro(archivos, patron, msg) {
    Object.keys(archivos).forEach(function (n) { if (patron.test(plano(archivos[n]))) falta(msg.replace('%', n)); });
  }
  var CURSO = ['Curso de Python', 'Aprende a programar desde cero con retos cortos.'];

  function sinOculto(archivos) {
    sinRastro(archivos, /python barato|python online aprender|python python python/, 'En % sigue la lista de palabras clave. No basta con enseñarla ni con esconderla de otra forma: bórrala.');
    if (/\.claves\b/.test(String(archivos['styles.css'] || ''))) return 'En styles.css sobra ya la regla .claves.';
    return '';
  }
  function sinRelleno(doc) {
    todos(doc, 'p, li').forEach(function (p) {
      if (visible(p).split('curso de python').length > 2) falta('«' + p.textContent.trim().slice(0, 60) + '…» repite «curso de Python». Dilo una sola vez, en una frase normal.');
    });
  }
  function sinCloaking(archivos) {
    if (/useragent|googlebot|\bbot\b/i.test(String(archivos['app.js'] || ''))) falta('app.js todavía mira si quien visita es un robot. Con eso le enseña una cosa a Google y otra a la gente: bórralo.');
    sinRastro(archivos, /certificado oficial/, 'En % sigue la promesa del «certificado oficial», y es falsa. Quítala.');
  }
  function sinDesvio(doc, archivos) {
    if (todos(doc, 'meta').some(function (m) { return /refresh/i.test(m.getAttribute('http-equiv') || ''); })) falta('index.html todavía lleva una redirección en <meta http-equiv="refresh">. Bórrala.');
    if (/\blocation\b|document\.referrer/.test(String(archivos['app.js'] || ''))) falta('app.js todavía manda a la gente a otra página. Borra ese código.');
    sinRastro(archivos, /apuestas rapidas/, 'En % sigue la dirección del sitio de apuestas. Quítala.');
  }
  function patrocinado(doc, dir, nombre) {
    var a = todos(doc, 'a').filter(function (x) { return (x.getAttribute('href') || '').replace(/\/+$/, '') === dir; })[0];
    if (!a) falta('Conserva el enlace de ' + nombre + ': es publicidad, y está permitida si se marca.');
    if (rel(a).indexOf('sponsored') < 0 && rel(a).indexOf('nofollow') < 0) falta('El enlace de ' + nombre + ' es pagado y no lo dice. Agrega rel="sponsored".');
  }
  function sinAmigos(archivos) {
    sinRastro(archivos, /prestamos ya|relojes top|pastillas 24|sitios amigos/, 'En % sigue la sección «Sitios amigos». Quítala entera, con su título.');
  }
  function limpio(doc, dir) {
    var a = todos(doc, 'a').filter(function (x) { return (x.getAttribute('href') || '').replace(/\/+$/, '') === dir; })[0];
    if (!a) falta('Conserva el enlace a ' + dir + '/: ayuda a quien lee.');
    if (rel(a).some(function (x) { return x === 'nofollow' || x === 'sponsored' || x === 'ugc'; })) falta('El enlace a ' + dir + '/ lo recomiendas tú: déjalo sin rel.');
  }
  function pregunta(doc) {
    var d = doc.querySelector('details');
    if (!d || !/empieza desde cero/.test(visible(d))) falta('Conserva la pregunta desplegable (<details>): la gente puede abrirla y leerla. No es una trampa.');
  }
  // Las rutas del sitemap, sin mirar su forma: eso ya se practicó en SEO-4.
  function rutasMapa(archivos) {
    return (String(archivos['sitemap.xml'] || '').match(/<loc>[^<]*<\/loc>/g) || []).map(function (l) { return l.replace(/<\/?loc>/g, '').trim().replace('https://academiasol.example', '').replace(/\/+$/, ''); });
  }
  var ORIGINAL = palabras('Python es un lenguaje de programación potente y fácil de aprender que tiene estructuras de datos eficientes de alto nivel');

  // ---- SEO-10: auditoría de una página entera ----
  var SOL = 'https://academiasol.example';
  function cabecera(doc) {
    var t = A.titulo(doc);
    if (!/python/.test(plano(t)) || !/academia sol/.test(plano(t))) falta('El título dice «' + t + '». Que nombre el curso de Python y a Academia Sol.');
    if (t.length > 70) falta('El título tiene ' + t.length + ' letras y Google lo cortaría. Déjalo en menos de 70.');
    if (A.repetida(t, 1)) falta('El título repite palabras. Con decirlo una vez basta.');
    var ds = todos(doc, 'meta').filter(function (m) { return (m.getAttribute('name') || '').toLowerCase() === 'description'; });
    if (ds.length !== 1 || !ds[0].closest('head')) falta(ds.length > 1 ? 'Hay ' + ds.length + ' descripciones. Deja una.' : 'Falta <meta name="description" content="…"> dentro de <head>.');
    var d = (ds[0].getAttribute('content') || '').trim();
    if (d.length < 50 || d.length > 160) falta('La descripción tiene ' + d.length + ' letras. Escribe entre 50 y 160: qué se aprende y cuánto dura.');
    if (!/python/.test(plano(d)) || A.repetida(d, 2)) falta('La descripción debe hablar del curso de Python en frases normales, sin repetir palabras.');
    var c = todos(doc, 'link').filter(function (l) { return rel(l).indexOf('canonical') >= 0; });
    if (c.length !== 1 || !c[0].closest('head')) falta(c.length > 1 ? 'Hay más de un canonical. Deja uno.' : 'Falta el <link rel="canonical"> dentro de <head>.');
    if ((c[0].getAttribute('href') || '').trim().replace(/\/+$/, '') !== SOL + '/cursos/python') falta('El canonical dice «' + c[0].getAttribute('href') + '». Esta página es ' + SOL + '/cursos/python.');
  }
  function puerta(doc, archivos) {
    A.sinNoindex(doc, 'index.html', 'Quita el noindex: es una de las dos razones por las que no aparece.');
    A.robots(archivos);
    A.entra(archivos, 'Googlebot', ['/', '/cursos/python', '/cursos/python/temario']);
    A.noEntra(archivos, 'Googlebot', ['/admin/']);
  }
  function contenido(doc) {
    var h1 = todos(doc, 'h1');
    if (h1.length !== 1 || plano(h1[0].textContent) !== 'curso de python') falta(h1.length > 1 ? 'Hay ' + h1.length + ' <h1>. Deja solo el del curso.' : 'El título principal de la página va en <h1>Curso de Python</h1>.');
    conserva(doc, [CURSO[1]]);
    var h = todos(doc, 'h2, h3, h4, h5, h6').filter(function (x) { return /\bdura\b/.test(plano(x.textContent)); })[0];
    if (!h) falta('Conserva la pregunta «¿Cuánto dura?» como título.');
    if (h.tagName !== 'H2') falta('«' + h.textContent.trim() + '» es un <' + h.tagName.toLowerCase() + '>. Después del <h1> va un <h2>, sin saltos.');
    var r = h.nextElementSibling;
    if (!r || !/^(P|UL|OL)$/.test(r.tagName) || !/^([a-z]+ ){0,5}(8|ocho) semanas\b/.test(visible(r)) || /encanta/.test(visible(r).split(' semanas')[0])) falta('Debajo de la pregunta, empieza por la respuesta: «Dura 8 semanas».');
    var img = doc.querySelector('img');
    if (!img) falta('Conserva la foto.');
    if (palabras(img.getAttribute('alt')).length < 3) falta('La foto necesita un alt que cuente qué se ve: una estudiante programando.');
    var malo = todos(doc, 'a').filter(function (a) { return !/^(\/|https?:)/.test((a.getAttribute('href') || '').trim()); })[0];
    if (malo) falta('El enlace «' + malo.textContent.trim() + '» no lleva a una dirección que un robot pueda seguir. Escribe href="/cursos/python/temario".');
    if (!A.enlaceA(doc, 'a', '/cursos/python/temario')) falta('Falta el enlace al temario: /cursos/python/temario.');
  }
  function archivosDelSitio(archivos) {
    A.lineaSitemap(A.robots(archivos));
    A.noEntra(archivos, 'Googlebot', ['/admin/']);
    A.entra(archivos, 'Googlebot', ['/', '/cursos/python']);
    A.mapa(archivos, ['', '/cursos/python'], [['/admin', 'es el panel privado.']]);
  }
  function datosHonestos(doc, archivos) {
    sinRastro(archivos, /python barato/, 'En % sigue el párrafo de palabras clave. Escondido o a la vista, sobra: bórralo.');
    var l = A.cosas(doc);
    A.sinInventos(l);
    A.curso(doc, l, CURSO[0], CURSO[1]);
  }

  root.SeoComprobar.agregar({
    'SEO-9.1.1': function (doc, archivos) {
      var nota = sinOculto(archivos);
      conserva(doc, CURSO);
      return '¡Bien! Google y las personas ven lo mismo.' + (nota ? ' ' + nota : '');
    },
    'SEO-9.1.2': function (doc, archivos) {
      sinOculto(archivos);
      pregunta(doc);
      conserva(doc, CURSO);
      return '¡Exacto! Un desplegable ayuda; un texto invisible engaña.';
    },
    'SEO-9.1.3': function (doc, archivos) {
      sinRelleno(doc);
      sinRastro(archivos, /pereira|barranquilla|cartagena/, 'En % sigue la lista de ciudades. El curso es en línea: cuenta eso.');
      if (!/\ben linea\b|\bonline\b|\bvirtual\b/.test(visible(doc.body))) falta('Falta decir en una frase que el curso es en línea.');
      conserva(doc, CURSO);
      var img = doc.querySelector('img');
      if (!img) falta('Conserva la foto.');
      var alt = plano(img.getAttribute('alt'));
      if (!alt) falta('El alt de la foto está vacío. Describe lo que se ve: una estudiante programando.');
      if (A.repetida(alt, 1)) falta('El alt todavía repite palabras clave. Describe la foto una sola vez.');
      if (!/program/.test(alt) || palabras(alt).length < 3) falta('El alt dice «' + img.getAttribute('alt') + '». Cuenta qué se ve: una estudiante programando.');
      return '¡Mucho mejor! Una frase que alguien diría en voz alta.';
    },
    'SEO-9.2.1': function (doc, archivos) {
      sinCloaking(archivos);
      conserva(doc, CURSO);
      return '¡Bien! Una sola página, igual para todos.';
    },
    'SEO-9.2.2': function (doc, archivos) {
      sinDesvio(doc, archivos);
      conserva(doc, CURSO);
      return '¡Bien! Quien busca Python encuentra Python.';
    },
    'SEO-9.2.3': function (doc) {
      var m = todos(doc, 'meta').filter(function (x) { return /refresh/i.test(x.getAttribute('http-equiv') || ''); })[0];
      if (!m) falta('Conserva la redirección: la página se mudó de verdad. Solo cambia adónde lleva.');
      var c = /^\s*0\s*;\s*url\s*=\s*['"]?([^'"\s]+)/i.exec(m.getAttribute('content') || '');
      if (!c) falta('La redirección se escribe content="0; url=https://…".');
      var va = c[1].replace(/^https:\/\/academiasol\.example/i, '').replace(/\/+$/, '');
      if (va !== '/cursos/python') falta('La redirección lleva a «' + c[1] + '». Quien buscaba el curso de Python debe llegar al curso: https://academiasol.example/cursos/python.');
      if (!A.enlaceA(doc, 'a', '/cursos/python')) falta('Agrega en el párrafo un enlace <a> a la página nueva, por si la redirección falla.');
      return '¡Bien! Eso es una mudanza honesta: buscas Python y llegas a Python.';
    },
    'SEO-9.3.1': function (doc, archivos) {
      if (todos(doc, 'a').some(function (a) { return /python-en-/.test(a.getAttribute('href') || ''); })) falta('index.html todavía enlaza páginas por ciudad. El curso es uno solo.');
      if (!A.enlaceA(doc, 'a', '/cursos/python')) falta('Falta el enlace al curso: /cursos/python.');
      var r = rutasMapa(archivos);
      if (r.some(function (x) { return /python-en-/.test(x); })) falta('sitemap.xml todavía lista páginas por ciudad. Quítalas.');
      if (r.indexOf('/cursos/python') < 0) falta('Al sitemap le falta https://academiasol.example/cursos/python.');
      return '¡Bien! Una página que vale la pena en lugar de cuatro que sobran.';
    },
    'SEO-9.3.2': function (doc, archivos) {
      ['cali', 'pereira'].forEach(function (c) { if (A.enlaceA(doc, 'a', '/python-en-' + c)) falta('En ' + c.charAt(0).toUpperCase() + c.slice(1) + ' no hay sede: quita ese enlace.'); });
      if (!A.enlaceA(doc, 'a', '/python-en-medellin')) falta('Conserva el enlace a Medellín: esa sede existe.');
      var m = new DOMParser().parseFromString(String(archivos['medellin.html'] || ''), 'text/html'), t = visible(m.body);
      if (/el mejor|gente de medellin/.test(t)) falta('medellin.html todavía tiene la frase vacía. Cámbiala por los datos de la sede.');
      if (!/sabados?/.test(t) || !/\b9\b[a-z ]*\b12\b/.test(t)) falta('En medellin.html falta el horario: sábados de 9 a 12.');
      if (!/calle 10 (no |n |numero )?5 20/.test(t)) falta('En medellin.html falta la dirección: Calle 10 # 5-20.');
      if (t.split('medellin').length > 3) falta('medellin.html repite «Medellín» demasiadas veces. Con el título basta.');
      return '¡Eso es! Esa página ya sirve a alguien que vive en Medellín.';
    },
    'SEO-9.3.3': function (doc) {
      var ps = todos(doc, 'p').map(visible);
      ps.forEach(function (p) {
        for (var i = 0; i + 6 <= ORIGINAL.length; i++) if (p.indexOf(ORIGINAL.slice(i, i + 6).join(' ')) >= 0) falta('Todavía hay un trozo copiado del original: «' + ORIGINAL.slice(i, i + 6).join(' ') + '…». Explícalo con tus palabras.');
      });
      if (!ps.some(function (p) { return palabras(p).length >= 12; })) falta('Falta tu explicación: un párrafo de al menos 12 palabras.');
      var a = todos(doc, 'a').filter(function (x) { return (x.getAttribute('href') || '').indexOf('https://docs.python.org/es/3/tutorial') === 0; })[0];
      if (!a) falta('Falta el enlace al original: https://docs.python.org/es/3/tutorial/.');
      if (!/tutorial|python/.test(plano(a.textContent))) falta('El enlace al original dice «' + a.textContent.trim() + '». Que diga qué es: tutorial oficial de Python.');
      return '¡Muy bien! Tu explicación, y el crédito a quien lo merece.';
    },
    'SEO-9.4.1': function (doc) {
      patrocinado(doc, 'https://teclados-rapidos.example', 'Teclados Rápidos');
      patrocinado(doc, 'https://cafe-norte.example', 'Café Norte');
      limpio(doc, 'https://docs.python.org/es/3');
      return '¡Bien! El patrocinador aparece y nadie hace trampa.';
    },
    'SEO-9.4.2': function (doc, archivos) {
      sinAmigos(archivos);
      limpio(doc, 'https://docs.python.org/es/3/tutorial');
      conserva(doc, CURSO);
      return '¡Eso es! Un enlace útil vale más que tres de relleno.';
    },
    'SEO-9.4.3': function (doc, archivos) {
      sinOculto(archivos);
      sinRelleno(doc);
      sinCloaking(archivos);
      sinDesvio(doc, archivos);
      sinAmigos(archivos);
      patrocinado(doc, 'https://teclados-rapidos.example', 'Teclados Rápidos');
      pregunta(doc);
      conserva(doc, CURSO);
      return '¡Nivel completado! Una página limpia tarda más en subir, pero nadie te la puede tumbar.';
    },

    'SEO-10.1.1': function (doc) {
      cabecera(doc);
      return '¡Bien! Ya se entiende qué hay en la página antes de abrirla.';
    },
    'SEO-10.1.2': function (doc, archivos) {
      puerta(doc, archivos);
      cabecera(doc);
      return '¡Encontrado! Seis meses perdidos por dos líneas.';
    },
    'SEO-10.1.3': function (doc) {
      contenido(doc);
      return '¡Muy bien! La página se entiende con los ojos, con un lector de pantalla y con un robot.';
    },
    'SEO-10.2.1': function (doc, archivos) {
      archivosDelSitio(archivos);
      return '¡Bien! El sitio enseña lo suyo y guarda lo privado.';
    },
    'SEO-10.2.2': function (doc, archivos) {
      datosHonestos(doc, archivos);
      return '¡Bien hecho! Menos brillo, y nada que esconder.';
    },
    'SEO-10.2.3': function (doc, archivos) {
      // En el orden de una auditoría: lo que impide salir, lo que engaña, lo que no se entiende y lo que falta.
      puerta(doc, archivos);
      sinRastro(archivos, /python barato/, 'En % sigue el párrafo de palabras clave. Escondido o a la vista, sobra: bórralo.');
      contenido(doc);
      datosHonestos(doc, archivos);
      cabecera(doc);
      archivosDelSitio(archivos);
      return '¡Página lista! Ahora vas a escribir un programa que haga esta revisión por ti.';
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
