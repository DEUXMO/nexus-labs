(function (root) {
  'use strict';

  // Comprobaciones de la parte «Controlar qué ve el buscador» (SEO-4 a SEO-6). robots.txt se lee con las mismas
  // reglas que usa el inspector (SeoInspector.puede, RFC 9309): se mira qué deja pasar, no cómo está escrito.
  var A = root.SeoComprobar.ayudas;
  var falta = A.falta, plano = A.plano, todos = A.todos;

  // ---- SEO-4: robots.txt y sitemap.xml ----
  var CAMPOS = ['user-agent', 'allow', 'disallow', 'sitemap', 'crawl-delay'];

  // robots.txt como lista de reglas; avisa de lo que un robot no entendería.
  function robots(archivos) {
    var texto = String(archivos['robots.txt'] || ''), out = [], hayAgente = false;
    texto.split(/\r?\n/).forEach(function (l, i) {
      var limpia = l.replace(/#.*/, '').trim();
      if (!limpia) return;
      var m = /^([^:\s]+)\s*:\s*(.*)$/.exec(limpia);
      if (!m) falta('robots.txt, línea ' + (i + 1) + ': «' + limpia + '» no es una regla. Cada línea lleva un nombre, dos puntos y su valor, como «Disallow: /admin/».');
      var campo = m[1].toLowerCase();
      if (campo === 'noindex') falta('robots.txt, línea ' + (i + 1) + ': Google no entiende «Noindex» en robots.txt. Esa orden va en la página: <meta name="robots" content="noindex">.');
      if (CAMPOS.indexOf(campo) < 0) falta('robots.txt, línea ' + (i + 1) + ': «' + m[1] + '» no existe. Los nombres son User-agent, Disallow, Allow y Sitemap.');
      if (campo === 'user-agent') hayAgente = true;
      if ((campo === 'allow' || campo === 'disallow') && !hayAgente) falta('robots.txt, línea ' + (i + 1) + ': una regla va debajo de un User-agent. Sin él, los robots no saben para quién es.');
      if ((campo === 'allow' || campo === 'disallow') && m[2] && !/^[/*]/.test(m[2])) falta('robots.txt, línea ' + (i + 1) + ': la ruta empieza por «/», como «' + m[1] + ': /' + m[2].replace(/^https?:\/\/[^/]*\/?/, '') + '».');
      out.push({ campo: campo, valor: m[2] });
    });
    if (!out.length) falta('robots.txt está vacío. Empieza por «User-agent: *» y debajo escribe tus reglas.');
    if (!hayAgente && out.some(function (r) { return r.campo !== 'sitemap'; })) falta('Falta la línea User-agent: dice para qué robot son las reglas. «User-agent: *» vale para todos.');
    return out;
  }
  function puede(archivos, agente, ruta) { return root.SeoInspector.puede(String(archivos['robots.txt'] || ''), agente, ruta); }
  function quien(agente) { return agente === 'cualquiera' ? 'los robots' : agente; }
  function entra(archivos, agente, rutas) {
    rutas.forEach(function (r) { if (!puede(archivos, agente, r)) falta('Con tu robots.txt, ' + r + ' queda bloqueada para ' + quien(agente) + ' y debe quedar abierta.'); });
  }
  function noEntra(archivos, agente, rutas) {
    rutas.forEach(function (r) { if (puede(archivos, agente, r)) falta('Con tu robots.txt, ' + r + ' sigue abierta para ' + quien(agente) + ' y debe quedar bloqueada.'); });
  }

  function xml(archivos, nombre) {
    var texto = String(archivos[nombre] || '');
    if (!texto.trim()) falta(nombre + ' está vacío.');
    if (/^\s+<\?xml/.test(texto)) falta('En ' + nombre + ' hay un espacio o una línea antes de <?xml …?>. Tiene que ser lo primero del archivo.');
    var doc = new DOMParser().parseFromString(texto, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) falta(nombre + ' no es XML bien escrito: revisa que cada etiqueta que abre tenga su cierre, como <loc>…</loc>.');
    return doc;
  }
  // Las direcciones del sitemap, ya revisadas: completas, con https y una por <url>.
  function mapa(archivos) {
    var doc = xml(archivos, 'sitemap.xml');
    var raiz = doc.documentElement;
    if (raiz.localName !== 'urlset') falta('sitemap.xml empieza con <urlset> y lleva dentro una <url> por página.');
    if (raiz.namespaceURI !== 'http://www.sitemaps.org/schemas/sitemap/0.9') falta('A <urlset> le falta xmlns="http://www.sitemaps.org/schemas/sitemap/0.9", tal cual: dice que el archivo es un sitemap.');
    var urls = [].slice.call(raiz.children);
    if (!urls.length) falta('El sitemap no tiene páginas. Cada una va así: <url><loc>https://…</loc></url>.');
    return urls.map(function (u) {
      if (u.localName !== 'url') falta('Dentro de <urlset> solo van etiquetas <url>. Encontré <' + u.localName + '>.');
      var loc = [].filter.call(u.children, function (x) { return x.localName === 'loc'; });
      if (loc.length !== 1) falta('Cada <url> lleva una sola <loc> con la dirección de la página.');
      var d = loc[0].textContent.trim();
      if (/^http:\/\//i.test(d)) falta('«' + d + '» empieza por http://. El sitio usa https://: escribe la dirección que de verdad se abre.');
      if (!/^https:\/\/[^/\s]+(\/\S*)?$/i.test(d)) falta('«' + d + '» no es una dirección completa. En el sitemap van enteras: https://academiasol.example/…');
      return d.replace(/\/+$/, '');
    });
  }
  var SOL = 'https://academiasol.example';
  function mapaCon(archivos, debe, noDebe) {
    var d = mapa(archivos);
    d.forEach(function (x, i) { if (d.indexOf(x) !== i) falta('«' + x + '» está dos veces en el sitemap. Déjala una sola vez.'); });
    d.forEach(function (x) { if (x !== SOL && x.indexOf(SOL + '/') !== 0) falta('«' + x + '» no es de este sitio. Todas empiezan por ' + SOL + '.'); });
    (noDebe || []).forEach(function (p) { if (d.some(function (x) { return x.slice(SOL.length).indexOf(p[0]) === 0; })) falta('Quita ' + p[0] + ' del sitemap: ' + p[1]); });
    debe.forEach(function (r) { if (d.indexOf(SOL + r) < 0) falta('Al sitemap le falta ' + SOL + (r || '/') + '.'); });
    if (d.length !== debe.length) falta('En el sitemap sobra una página: van ' + debe.length + ' y hay ' + d.length + '. Revisa: ' + d.filter(function (x) { return debe.indexOf(x.slice(SOL.length)) < 0; }).join(', ') + '.');
  }
  function lineaSitemap(reglas) {
    var s = reglas.filter(function (r) { return r.campo === 'sitemap'; });
    if (!s.length) falta('Falta en robots.txt la línea que dice dónde está el mapa: «Sitemap: ' + SOL + '/sitemap.xml».');
    if (!s.some(function (r) { return r.valor === SOL + '/sitemap.xml'; })) falta('La línea Sitemap dice «' + s[0].valor + '». Va la dirección completa: ' + SOL + '/sitemap.xml.');
  }

  function leerPagina(archivos, nombre) { return new DOMParser().parseFromString(String(archivos[nombre] || ''), 'text/html'); }
  // Lo que la página pide a los buscadores en <meta name="robots">, ya revisado. '' si no pide nada.
  function metaRobots(doc, nombre) {
    var ms = todos(doc, 'meta').filter(function (m) { return (m.getAttribute('name') || '').trim().toLowerCase() === 'robots'; });
    if (ms.some(function (m) { return !m.closest('head'); })) falta('En ' + nombre + ', la etiqueta <meta name="robots"> quedó en <body>. Va dentro de <head>.');
    return ms.map(function (m) { return (m.getAttribute('content') || '').toLowerCase(); }).join(',').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function conNoindex(doc, nombre) {
    if (!metaRobots(doc, nombre).some(function (x) { return x === 'noindex' || x === 'none'; })) falta('A ' + nombre + ' le falta <meta name="robots" content="noindex"> dentro de <head>. Es la orden que saca una página de Google.');
  }

  // ---- SEO-5: páginas repetidas, privadas y enlaces de otros ----
  var NEXUS = 'https://nexuslabs.example';
  function rel(el) { return (el.getAttribute('rel') || '').toLowerCase().split(/[\s,]+/).filter(Boolean); }
  function canonica(doc, nombre, ruta) {
    var c = todos(doc, 'link').filter(function (l) { return rel(l).indexOf('canonical') >= 0; });
    if (!c.length) falta('A ' + nombre + ' le falta <link rel="canonical" href="…"> dentro de <head>.');
    if (c.some(function (l) { return !l.closest('head'); })) falta('En ' + nombre + ' hay un canonical dentro de <body>, y ahí Google no lo tiene en cuenta. Va dentro de <head>.');
    if (c.length > 1) falta('En ' + nombre + ' hay ' + c.length + ' canonical. Deja uno solo: si se contradicen, Google puede ignorarlos todos.');
    var h = (c[0].getAttribute('href') || '').trim();
    if (h.charAt(0) === '/') falta('El canonical de ' + nombre + ' dice «' + h + '». Escribe la dirección completa, con https:// y el nombre del sitio.');
    if (/^http:/i.test(h)) falta('El canonical de ' + nombre + ' empieza por http://. El sitio usa https://.');
    if (h.indexOf('?') >= 0) falta('El canonical de ' + nombre + ' lleva «' + h.slice(h.indexOf('?')) + '». La dirección buena es la limpia, sin eso.');
    if (h.replace(/\/+$/, '') !== NEXUS + ruta) falta('El canonical de ' + nombre + ' dice «' + h + '». Su dirección buena es ' + NEXUS + ruta + '.');
  }
  function sinNoindex(doc, nombre, porque) {
    var m = metaRobots(doc, nombre);
    if (m.indexOf('noindex') >= 0 || m.indexOf('none') >= 0) falta(nombre + ' pide no salir en Google. ' + porque);
  }
  function conservaH1(doc, nombre, texto) {
    if (!todos(doc, 'h1').some(function (h) { return plano(h.textContent) === plano(texto); })) falta('Conserva en ' + nombre + ' el título «' + texto + '».');
  }
  function enlaceFuera(doc, dir, quien) {
    var a = todos(doc, 'a').filter(function (x) { return (x.getAttribute('href') || '').replace(/\/+$/, '') === dir; })[0];
    if (!a) falta('Conserva el enlace de ' + quien + ', con su href. Solo le cambias el rel.');
    return a;
  }
  function pideRel(a, valor, quien, porque) {
    if (rel(a).indexOf(valor) < 0) falta('Al enlace de ' + quien + ' le falta rel="' + valor + '": ' + porque);
  }

  // ---- SEO-6: datos estructurados ----
  // Lo que una persona lee en la página: sin código, sin comentarios y sin lo escondido con hidden o style.
  function visible(doc) {
    var out = [];
    (function andar(n) {
      [].forEach.call(n.childNodes, function (h) {
        if (h.nodeType === 3) { out.push(h.data); return; }
        if (h.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(h.tagName) || h.hasAttribute('hidden')) return;
        if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(h.getAttribute('style') || '')) return;
        out.push(' '); andar(h); out.push(' ');
      });
    })(doc.body);
    return plano(out.join(''));
  }
  function seVe(doc, texto) { return (' ' + visible(doc) + ' ').indexOf(' ' + plano(texto) + ' ') >= 0; }

  // Todas las cosas que declara la página, con su @type. Vale un bloque por cosa, una lista o @graph.
  function cosas(doc) {
    var bloques = todos(doc, 'script').filter(function (s) { return (s.getAttribute('type') || '').trim().toLowerCase() === 'application/ld+json'; });
    if (!bloques.length) falta('No encontré JSON-LD. Va dentro de <script type="application/ld+json"> … </script>.');
    var out = [];
    bloques.forEach(function (b, i) {
      var d;
      try { d = JSON.parse(b.textContent); } catch (e) { falta('El bloque ' + (i + 1) + ' de JSON-LD tiene un error y el buscador lo ignora entero. Revisa las comillas dobles y que no haya coma después del último dato.'); }
      (Array.isArray(d) ? d : [d]).forEach(function (x) {
        if (!x || typeof x !== 'object') falta('El JSON-LD empieza con { y termina con }.');
        if (!/^https?:\/\/schema\.org\/?$/.test(x['@context'] || '')) falta('Al JSON-LD le falta "@context": "https://schema.org". Dice de qué vocabulario son los nombres.');
        out = out.concat(Array.isArray(x['@graph']) ? x['@graph'] : [x]);
      });
    });
    return out;
  }
  function deTipo(lista, tipo) {
    var c = lista.filter(function (x) { return x['@type'] === tipo; });
    if (!c.length) {
      var hay = lista.map(function (x) { return x['@type']; }).filter(Boolean);
      falta(hay.length ? 'No hay ninguna cosa de tipo "' + tipo + '". Encontré: ' + hay.join(', ') + '. Va en inglés y con esas mayúsculas.' : 'Falta "@type": "' + tipo + '", que dice qué cosa es.');
    }
    if (c.length > 1) falta('Hay ' + c.length + ' bloques de tipo "' + tipo + '". Deja uno solo.');
    return c[0];
  }
  function dato(x, campo, donde) {
    var v = x[campo];
    if (v === undefined || v === null || v === '') falta('A ' + (donde || x['@type']) + ' le falta "' + campo + '".');
    return v;
  }
  function academia(x) {
    if (plano(dato(x, 'name')) !== 'academia sol') falta('En Organization, "name" dice «' + x.name + '». La página se llama Academia Sol.');
    if (String(dato(x, 'url')).replace(/\/+$/, '') !== SOL) falta('En Organization, "url" dice «' + x.url + '». Va la dirección completa: ' + SOL + '/.');
  }
  function sinInventos(lista) {
    lista.forEach(function (x) {
      if (x.aggregateRating || x.review) falta('El JSON-LD todavía trae ' + (x.aggregateRating ? 'una calificación (aggregateRating)' : 'una opinión (review)') + ', y nadie la ha dado. Quítala de los datos; escribirla en la página tampoco la hace real.');
    });
  }
  function sinPreguntas(lista) {
    if (lista.some(function (x) { return x['@type'] === 'FAQPage'; })) falta('Todavía está el bloque FAQPage. Google ya no muestra nada con él: bórralo completo.');
  }
  // Un Course cuyos textos son los que se ven en la página, que debe conservar los suyos.
  function curso(doc, lista, nombre, descripcion) {
    [nombre, descripcion].forEach(function (t) { if (!seVe(doc, t)) falta('La página debe seguir diciendo «' + t + '». Lo que se corrige es el JSON-LD.'); });
    var c = deTipo(lista, 'Course');
    [['nombre', 'name'], ['descripcion', 'description'], ['proveedor', 'provider'], ['Name', 'name']].forEach(function (p) { if (p[0] in c) falta('"' + p[0] + '" no existe en schema.org. Se escribe "' + p[1] + '".'); });
    if (plano(dato(c, 'name')) !== plano(nombre)) falta('"name" dice «' + c.name + '», pero la página dice «' + nombre + '». Tienen que coincidir.');
    if (plano(dato(c, 'description')) !== plano(descripcion)) falta('"description" dice «' + c.description + '» y eso no está en la página. Usa el texto que se ve: «' + descripcion + '».');
    var p = dato(c, 'provider');
    if (typeof p !== 'object' || p['@type'] !== 'Organization') falta('"provider" es otra cosa con su tipo: { "@type": "Organization", "name": "Academia Sol" }.');
    if (plano(p.name) !== 'academia sol') falta('En "provider", "name" es Academia Sol.');
    return c;
  }
  var PYTHON = ['Curso de Python', 'Aprende a programar desde cero con retos cortos.'];

  root.SeoComprobar.agregar({
    'SEO-4.1.1': function (doc, archivos) {
      robots(archivos);
      noEntra(archivos, 'cualquiera', ['/admin/', '/admin/usuarios']);
      entra(archivos, 'cualquiera', ['/', '/cursos', '/contacto']);
      return '¡Bien! Los robots ya no pierden tiempo en /admin/ y siguen leyendo lo demás.';
    },
    'SEO-4.1.2': function (doc, archivos) {
      robots(archivos);
      entra(archivos, 'Googlebot', ['/', '/cursos', '/cursos/python']);
      noEntra(archivos, 'Googlebot', ['/admin/']);
      return '¡Salvado! Una sola barra tenía cerrado el sitio entero.';
    },
    'SEO-4.1.3': function (doc, archivos) {
      robots(archivos);
      entra(archivos, 'cualquiera', ['/cursos', '/cursos/python', '/contacto', '/blog', '/']);
      noEntra(archivos, 'cualquiera', ['/carrito/', '/carrito/pagar', '/buscar', '/buscar?q=python']);
      return '¡Eso es! Cada regla cierra solo lo que querías cerrar.';
    },
    'SEO-4.2.1': function (doc, archivos) {
      robots(archivos);
      noEntra(archivos, 'cualquiera', ['/materiales/', '/materiales/semana-1.pdf']);
      entra(archivos, 'cualquiera', ['/materiales/muestra.pdf', '/', '/cursos']);
      return '¡Bien! La carpeta sigue cerrada y la muestra gratis queda abierta.';
    },
    'SEO-4.2.2': function (doc, archivos) {
      robots(archivos);
      noEntra(archivos, 'Googlebot', ['/admin/', '/fotos-pesadas/']);
      noEntra(archivos, 'Bingbot', ['/admin/']);
      entra(archivos, 'Googlebot', ['/', '/cursos']);
      entra(archivos, 'Bingbot', ['/', '/cursos', '/fotos-pesadas/']);
      return '¡Bien visto! Googlebot solo obedece su grupo, y ahora ese grupo está completo.';
    },
    'SEO-4.2.3': function (doc, archivos) {
      robots(archivos);
      entra(archivos, 'Googlebot', ['/static/estilos.css', '/static/app.js', '/', '/cursos']);
      noEntra(archivos, 'Googlebot', ['/static/borradores/', '/static/borradores/guia.pdf', '/admin/']);
      return '¡Muy bien! Google ya puede ver la página con su diseño, como la ve la gente.';
    },
    'SEO-4.3.1': function (doc, archivos) {
      conNoindex(doc, 'index.html');
      robots(archivos);
      if (!puede(archivos, 'Googlebot', '/gracias')) falta('robots.txt todavía bloquea /gracias. Si Google no puede abrirla, nunca lee el noindex. Quita esa regla.');
      noEntra(archivos, 'Googlebot', ['/admin/']);
      entra(archivos, 'Googlebot', ['/', '/cursos']);
      return '¡Exacto! Google entra, lee noindex y la saca de los resultados.';
    },
    'SEO-4.3.2': function (doc, archivos) {
      robots(archivos);
      conNoindex(doc, 'index.html');
      entra(archivos, 'Googlebot', ['/encuesta', '/']);
      noEntra(archivos, 'Googlebot', ['/admin/']);
      return '¡Bien! La orden está donde Google la lee: en la página.';
    },
    'SEO-4.3.3': function (doc, archivos) {
      robots(archivos);
      if (/examen/i.test(String(archivos['robots.txt']))) falta('robots.txt todavía nombra la carpeta de los exámenes. Cualquiera puede abrir ese archivo y leerlo. Tampoco la dejes en un comentario.');
      if (todos(doc, 'a').some(function (a) { return /examen/i.test(a.getAttribute('href') || ''); })) falta('index.html todavía tiene el enlace a la carpeta de los exámenes. Quítalo.');
      if (/<!--[\s\S]*examen[\s\S]*?-->/i.test(String(archivos['index.html']))) falta('El enlace sigue en un comentario de index.html, y los comentarios también se pueden leer. Bórralo.');
      if (!A.enlaceA(doc, 'a', '/cursos')) falta('Conserva el enlace a /cursos.');
      noEntra(archivos, 'cualquiera', ['/admin/']);
      entra(archivos, 'cualquiera', ['/', '/cursos']);
      return '¡Bien! Lo secreto ya no se anuncia. Lo que lo protege es pedir usuario y clave.';
    },
    'SEO-4.4.1': function (doc, archivos) {
      mapaCon(archivos, ['', '/cursos', '/contacto']);
      return '¡Bien! Tu sitio ya tiene un mapa con sus tres páginas.';
    },
    'SEO-4.4.2': function (doc, archivos) {
      mapaCon(archivos, ['', '/cursos', '/cursos/python'], [['/admin', 'es el panel privado, y al mapa solo van páginas públicas.'], ['/cursos-viejos', 'esa página ya no existe y responde 404.']]);
      return '¡Eso es! Solo páginas públicas que existen, con su dirección completa.';
    },
    'SEO-4.4.3': function (doc, archivos) {
      var r = robots(archivos);
      entra(archivos, 'Googlebot', ['/', '/cursos', '/contacto', '/gracias']);
      noEntra(archivos, 'Googlebot', ['/admin/', '/admin/usuarios']);
      lineaSitemap(r);
      mapaCon(archivos, ['', '/cursos', '/cursos/python', '/contacto'], [['/admin', 'es el panel privado.'], ['/gracias', 'esa página lleva noindex. Pedirle a Google que la lea y que no la muestre es contradecirse.']]);
      return '¡Nivel completado! robots.txt cierra lo que sobra y el sitemap enseña lo que importa.';
    },

    'SEO-5.1.1': function (doc) {
      canonica(doc, 'index.html', '/rutas/python');
      conservaH1(doc, 'index.html', 'Ruta de Python');
      return '¡Bien! Todas las direcciones con ?ref= cuentan ahora para una sola página.';
    },
    'SEO-5.1.2': function (doc) {
      canonica(doc, 'index.html', '/rutas/python');
      return '¡Eso es! La ruta de Python vuelve a ser ella misma.';
    },
    'SEO-5.1.3': function (doc, archivos) {
      var imp = leerPagina(archivos, 'imprimir.html');
      canonica(doc, 'index.html', '/rutas/python');
      canonica(imp, 'imprimir.html', '/rutas/python');
      sinNoindex(imp, 'imprimir.html', 'Para una copia basta el canonical: quita el noindex.');
      return '¡Muy bien! Dos versiones, una sola página para Google.';
    },
    'SEO-5.2.1': function (doc) {
      canonica(doc, 'index.html', '/rutas/python');
      return '¡Bien! Una sola respuesta, y donde Google la busca.';
    },
    'SEO-5.2.2': function (doc) {
      sinNoindex(doc, 'index.html', 'Para juntarla con la original basta el canonical: quita el noindex.');
      canonica(doc, 'index.html', '/rutas/python');
      return '¡Exacto! Para copias, canonical. noindex queda para lo que no debe salir nunca.';
    },
    'SEO-5.2.3': function (doc, archivos) {
      canonica(doc, 'index.html', '/rutas/python');
      canonica(leerPagina(archivos, 'java.html'), 'java.html', '/rutas/java');
      var d = mapa(archivos);
      d.forEach(function (x) { if (x.indexOf('?') >= 0) falta('En el sitemap sobra «' + x + '»: solo van las direcciones buenas, las mismas del canonical.'); });
      ['/rutas/python', '/rutas/java'].forEach(function (r) { if (d.indexOf(NEXUS + r) < 0) falta('Al sitemap le falta ' + NEXUS + r + '.'); });
      if (d.length !== 2) falta('En el sitemap van dos direcciones y hay ' + d.length + '.');
      return '¡Bien visto! Dos páginas distintas, cada una con su dirección, y el mapa dice lo mismo.';
    },
    'SEO-5.3.1': function (doc) {
      conNoindex(doc, 'index.html');
      conservaH1(doc, 'index.html', 'Entra a tu cuenta');
      return '¡Bien! Se puede entrar igual, pero ya no ocupa un puesto en Google.';
    },
    'SEO-5.3.2': function (doc, archivos) {
      sinNoindex(doc, 'index.html', 'Es la portada: quita esa línea o el sitio desaparece de los resultados.');
      conservaH1(doc, 'index.html', 'Nexus Labs');
      conNoindex(leerPagina(archivos, 'entrar.html'), 'entrar.html');
      return '¡Salvada! La portada vuelve a Google y la de entrar sigue fuera.';
    },
    'SEO-5.3.3': function (doc, archivos) {
      conNoindex(doc, 'index.html');
      conNoindex(leerPagina(archivos, 'admin.html'), 'admin.html');
      robots(archivos);
      ['/cuenta', '/admin'].forEach(function (r) { if (!puede(archivos, 'Googlebot', r)) falta('robots.txt todavía bloquea ' + r + ': así Google no puede leer su noindex. Quita esa regla.'); });
      noEntra(archivos, 'Googlebot', ['/buscar']);
      entra(archivos, 'Googlebot', ['/', '/rutas/python']);
      return '¡Muy bien! Google puede leer la orden y las deja fuera. De la entrada se encarga el servidor.';
    },
    'SEO-5.4.1': function (doc) {
      pideRel(enlaceFuera(doc, 'https://apuntes-andres.example', 'Andrés'), 'ugc', 'Andrés', 'lo escribió un visitante, no tú.');
      return '¡Bien! El enlace funciona igual, pero ya no cuenta como recomendación tuya.';
    },
    'SEO-5.4.2': function (doc) {
      ['/rutas/python', '/rutas/web'].forEach(function (r) {
        var a = A.enlaceA(doc, 'nav a', r);
        if (!a) falta('Conserva en el menú el enlace a ' + r + '.');
        if (rel(a).some(function (x) { return x === 'nofollow' || x === 'ugc' || x === 'sponsored'; })) falta('El enlace del menú a ' + r + ' todavía lleva rel="' + a.getAttribute('rel') + '". Es una página tuya: quítalo.');
      });
      var p = enlaceFuera(doc, 'https://ofertas-pedro.example', 'Pedro');
      pideRel(p, 'ugc', 'Pedro', 'es un comentario de un visitante.');
      pideRel(p, 'nofollow', 'Pedro', 'no quieres respaldar esa página. Puedes poner los dos valores: rel="ugc nofollow".');
      return '¡Eso es! El menú guía a Google y el comentario queda marcado.';
    },
    'SEO-5.4.3': function (doc, archivos) {
      var oficial = enlaceFuera(doc, 'https://docs.python.org/es/3', 'la documentación oficial');
      if (rel(oficial).some(function (x) { return x === 'nofollow' || x === 'ugc' || x === 'sponsored'; })) falta('La documentación oficial la recomiendas tú: quítale rel="' + oficial.getAttribute('rel') + '".');
      pideRel(enlaceFuera(doc, 'https://teclados-rapidos.example', 'Teclados Rápidos'), 'sponsored', 'Teclados Rápidos', 'es publicidad pagada.');
      pideRel(enlaceFuera(doc, 'https://sofia.example', 'Sofía'), 'ugc', 'Sofía', 'es un comentario de una alumna.');
      canonica(doc, 'index.html', '/rutas/python');
      sinNoindex(doc, 'index.html', 'La ruta de Python sí debe salir. El noindex va solo en entrar.html.');
      conNoindex(leerPagina(archivos, 'entrar.html'), 'entrar.html');
      return '¡Nivel completado! Nexus Labs muestra lo que quiere mostrar, una sola vez, y no recomienda a quien no conoce.';
    },

    'SEO-6.1.1': function (doc) {
      academia(deTipo(cosas(doc), 'Organization'));
      return '¡Bien! Ahora el buscador sabe que Academia Sol es una organización y cuál es su página.';
    },
    'SEO-6.1.2': function (doc) {
      academia(deTipo(cosas(doc), 'Organization'));
      return '¡Arreglado! Un bloque con errores vale lo mismo que ninguno.';
    },
    'SEO-6.1.3': function (doc) {
      var o = deTipo(cosas(doc), 'Organization');
      academia(o);
      var logo = dato(o, 'logo');
      if (typeof logo === 'object') logo = logo.url || logo.contentUrl;
      if (logo !== SOL + '/logo.png') falta('"logo" dice «' + logo + '». Va la dirección completa de la imagen: ' + SOL + '/logo.png.');
      var redes = [].concat(dato(o, 'sameAs')), enPagina = todos(doc, 'a').map(function (a) { return a.getAttribute('href'); });
      redes.forEach(function (r) { if (enPagina.indexOf(r) < 0) falta('"sameAs" trae «' + r + '», y la página no enlaza ese perfil. Pon solo los tuyos.'); });
      if (redes.length !== 2 || redes[0] === redes[1]) falta('En "sameAs" van los dos perfiles de la página, GitHub y YouTube, en una lista: ["…", "…"].');
      return '¡Muy bien! Tu organización, con su logo y sus cuentas oficiales.';
    },
    'SEO-6.2.1': function (doc) {
      curso(doc, cosas(doc), PYTHON[0], PYTHON[1]);
      return '¡Bien! El buscador sabe qué curso es, de qué trata y quién lo da.';
    },
    'SEO-6.2.2': function (doc) {
      curso(doc, cosas(doc), PYTHON[0], PYTHON[1]);
      return '¡Eso es! Etiquetas en el idioma de schema.org y textos en el de tus alumnos.';
    },
    'SEO-6.2.3': function (doc) {
      var l = [].concat(dato(deTipo(cosas(doc), 'ItemList'), 'itemListElement'));
      if (l.length !== 3) falta('La página lista tres cursos y tu ItemList tiene ' + l.length + '.');
      ['python', 'linux', 'web'].forEach(function (c, i) {
        var x = l[i];
        if (x['@type'] !== 'ListItem') falta('El elemento ' + (i + 1) + ' de la lista lleva "@type": "ListItem".');
        if (Number(x.position) !== i + 1) falta('El elemento ' + (i + 1) + ' de la lista dice "position": ' + x.position + '. Van en orden: 1, 2 y 3.');
        if (String(x.url).replace(/\/+$/, '') !== SOL + '/cursos/' + c) falta('El elemento ' + (i + 1) + ' de la lista dice «' + x.url + '». Va la dirección completa y en el orden de la página: ' + SOL + '/cursos/' + c + '.');
      });
      return '¡Bien! Tres cursos, en orden y con su dirección.';
    },
    'SEO-6.3.1': function (doc) {
      curso(doc, cosas(doc), PYTHON[0], PYTHON[1]);
      return '¡Exacto! La página y sus datos cuentan la misma historia.';
    },
    'SEO-6.3.2': function (doc) {
      var l = cosas(doc);
      sinInventos(l);
      curso(doc, l, PYTHON[0], PYTHON[1]);
      return '¡Bien hecho! Cuando tengas opiniones de verdad, muéstralas en la página y entonces sí, márcalas.';
    },
    'SEO-6.3.3': function (doc) {
      if (!seVe(doc, '$50.000')) falta('La página debe seguir diciendo $50.000. Lo que se corrige es el JSON-LD.');
      var c = curso(doc, cosas(doc), 'Curso de Web', 'Aprende HTML, CSS y JavaScript.'), o = dato(c, 'offers');
      if (Array.isArray(o)) o = o[0];
      if (!/^\d+(\.\d\d)?$/.test(String(o.price))) falta('"price" dice «' + o.price + '». Es solo el número, sin puntos de miles ni símbolos: "50000".');
      if (Number(o.price) !== 50000) falta('"price" dice ' + o.price + ' y la página cobra $50.000. Escribe "50000".');
      if (o.priceCurrency !== 'COP') falta('"priceCurrency" dice «' + o.priceCurrency + '». La página cobra en pesos colombianos: "COP".');
      if (c.instructor) falta('La página no nombra a ninguna profesora: quita "instructor" del JSON-LD.');
      return '¡Muy bien! El precio que promete Google es el que cobra la página.';
    },
    'SEO-6.4.1': function (doc) {
      ['¿Necesito saber programar?', 'El curso empieza desde cero.', '¿Cuánto cuesta?', 'Es gratis.'].forEach(function (t) { if (!seVe(doc, t)) falta('Conserva en la página «' + t + '»: la gente la lee. Solo sobra el JSON-LD de las preguntas.'); });
      var l = cosas(doc);
      sinPreguntas(l);
      deTipo(l, 'Course');
      return '¡Bien! Menos código, y las respuestas siguen donde la gente las lee.';
    },
    'SEO-6.4.2': function (doc) {
      var c = curso(doc, cosas(doc), PYTHON[0], PYTHON[1]);
      if (!c.instructor || !c.timeRequired) falta('Deja el JSON-LD como estaba, con "instructor" y "timeRequired". Lo que falta está en la página.');
      if (!seVe(doc, 'Ana Ruiz')) falta('La página no dice quién enseña. Escríbelo en un párrafo que se vea: Ana Ruiz.');
      if (!/\b(8|ocho) semanas\b/.test(visible(doc))) falta('La página no dice cuánto dura el curso: 8 semanas.');
      return '¡Eso es! Primero la persona; los datos solo repiten lo que ella puede leer.';
    },
    'SEO-6.4.3': function (doc) {
      var l = cosas(doc);
      sinInventos(l);
      sinPreguntas(l);
      curso(doc, l, 'Curso de Linux', 'Domina la terminal con prácticas guiadas.');
      academia(deTipo(l, 'Organization'));
      return '¡Nivel completado! Tus datos son válidos, están completos y dicen la verdad.';
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
