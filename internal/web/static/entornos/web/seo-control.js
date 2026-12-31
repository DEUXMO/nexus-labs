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
    if (metaRobots(doc, nombre).indexOf('noindex') < 0) falta('A ' + nombre + ' le falta <meta name="robots" content="noindex"> dentro de <head>. Es la orden que saca una página de Google.');
  }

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
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
