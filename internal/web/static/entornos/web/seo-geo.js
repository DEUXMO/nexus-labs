(function (root) {
  'use strict';

  // Comprobaciones de la parte «GEO» (SEO-7 y SEO-8). Miran lo que recibe un robot que no ejecuta JavaScript:
  // el texto visible del HTML. No juzgan el estilo: buscan el dato pedido, dónde está y quién lo firma.
  var A = root.SeoComprobar.ayudas;
  var falta = A.falta, plano = A.plano, palabras = A.palabras, todos = A.todos, texto = A.visible;

  function dice(el, frase) { return (' ' + texto(el) + ' ').indexOf(' ' + plano(frase) + ' ') >= 0; }
  function h2s(doc) { return todos(doc, 'h2, h3'); }
  // El título que hace esa pregunta y lo primero que hay debajo.
  function pregunta(doc, claves, ejemplo) {
    var h = h2s(doc).filter(function (x) { return claves.test(plano(x.textContent)); })[0];
    if (!h) falta('No encontré un título <h2> con la pregunta «' + ejemplo + '».');
    if (!/\?\s*$/.test(h.textContent)) falta('El título «' + h.textContent.trim() + '» no es una pregunta. Escríbelo como la haría la gente: «' + ejemplo + '»');
    var r = h.nextElementSibling;
    if (!r || !/^(P|UL|OL|DL|TABLE)$/.test(r.tagName) || !texto(r)) falta('Debajo de «' + h.textContent.trim() + '» no hay una respuesta escrita en el HTML. Ponla en un <p>, justo después.');
    return r;
  }
  // La respuesta va en la primera frase del primer párrafo.
  function responde(r, patron, que) {
    var primera = plano((r.textContent.trim().match(/^[\s\S]*?[.!?](?=\s|$)/) || [r.textContent])[0]);
    if (patron.test(primera)) return;
    if (patron.test(texto(r))) falta('La respuesta está, pero no de primera. Empieza el párrafo por ' + que + ' y deja lo demás para después.');
    falta('El primer párrafo debajo de la pregunta no dice ' + que + '. Dice: «' + r.textContent.trim().slice(0, 80) + '».');
  }
  function exagera(doc) {
    var m = /\b(el mejor|la mejor|los mejores|numero 1|numero uno|lider|increible|unico en el mundo|muchisimos?|revolucionari[oa])\b/.exec(texto(doc.body));
    if (m) falta('Todavía dice «' + m[1] + '». Eso no se puede comprobar: cambia el adjetivo por un dato o quítalo.');
  }
  function inventado(doc) {
    if (/\b(9\d|85) (de los expertos|de la gente)\b|\bexpertos\b|\bsegun estudios\b/.test(texto(doc.body))) falta('Sigue el dato que nadie midió. Si no sabes quién lo contó ni cómo, quítalo entero.');
  }
  function sinCodigo(archivos, id) {
    if (String(archivos['app.js'] || '').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').indexOf(id) >= 0) falta('app.js todavía escribe ese texto. Ya está en el HTML: quita esa línea.');
  }
  function autora(doc) {
    var a = A.enlaceA(doc, 'a', '/equipo/ana-ruiz');
    if (!a) falta(dice(doc.body, 'Ana Ruiz') ? 'El nombre está, pero no enlaza a /equipo/ana-ruiz, donde se cuenta quién es.' : 'Falta decir quién lo escribió: Ana Ruiz, con un enlace a /equipo/ana-ruiz.');
    if (!dice(a, 'Ana Ruiz')) falta('El enlace a /equipo/ana-ruiz dice «' + a.textContent.trim() + '». Pon el nombre: Ana Ruiz.');
  }
  function fecha(doc) {
    var t = doc.querySelector('time');
    if (!t) falta('Falta la fecha del último cambio dentro de <time datetime="2026-11-20">.');
    if ((t.getAttribute('datetime') || '') !== '2026-11-20') falta('datetime dice «' + (t.getAttribute('datetime') || '') + '». Va en formato año-mes-día: 2026-11-20.');
    if (!/\b20 de noviembre de 2026\b/.test(texto(t))) falta('Dentro de <time> escribe la fecha para la persona: 20 de noviembre de 2026.');
  }
  var FUENTE = 'https://docs.python.org/es/3/license.html';
  function fuente(doc, r) {
    if (!dice(r, 'Guido van Rossum')) falta('La respuesta debe decir quién creó Python: Guido van Rossum.');
    var a = todos(r, 'a').filter(function (x) { return (x.getAttribute('href') || '').trim() === FUENTE; })[0];
    if (!a) falta('En ese mismo párrafo falta el enlace a la fuente: ' + FUENTE + '.');
    if (!/python|documentacion/.test(plano(a.textContent))) falta('El enlace a la fuente dice «' + a.textContent.trim() + '». Que diga qué es: documentación oficial de Python.');
  }
  function alumnos(t) {
    if (!/\b312\b/.test(t) || !/\b400\b/.test(t)) falta('Faltan los dos números: terminaron 312 de los 400 alumnos que empezaron.');
    if (!/\b2026\b/.test(t)) falta('Un número sin fecha envejece mal: di que es de 2026.');
  }
  var SEMANAS = /\b(8|ocho) semanas\b/, GRATIS = /\bgratis\b|\bgratuito\b|\bno cuesta\b/;

  root.SeoComprobar.agregar({
    'SEO-7.1.1': function (doc) {
      responde(pregunta(doc, /\bdura\b|semanas|duracion/, '¿Cuánto dura el curso?'), SEMANAS, 'cuánto dura: 8 semanas');
      return '¡Bien! Quien pregunta recibe la respuesta en la primera línea.';
    },
    'SEO-7.1.2': function (doc, archivos) {
      responde(pregunta(doc, /\bcuesta\b|\bprecio\b/, '¿Cuánto cuesta el curso?'), GRATIS, 'el precio: es gratis');
      sinCodigo(archivos, 'precio');
      return '¡Eso es! Ahora la respuesta la lee cualquiera, con o sin JavaScript.';
    },
    'SEO-7.1.3': function (doc) {
      h2s(doc).forEach(function (h) { if (!/\?\s*$/.test(h.textContent)) falta('«' + h.textContent.trim() + '» no es una pregunta. Cámbialo por una de las tres.'); });
      responde(pregunta(doc, /\bdura\b|semanas/, '¿Cuánto dura el curso?'), SEMANAS, 'cuánto dura: 8 semanas');
      responde(pregunta(doc, /\bcuesta\b|\bprecio\b|\bvale\b/, '¿Cuánto cuesta?'), GRATIS, 'el precio: es gratis');
      responde(pregunta(doc, /\bprogramar\b/, '¿Necesito saber programar?'), /^no\b|desde cero/, 'que no hace falta');
      return '¡Muy bien! Tres preguntas claras y tres respuestas cortas.';
    },
    'SEO-7.2.1': function (doc) {
      alumnos(texto(pregunta(doc, /\bterminan\b/, '¿Cuántos alumnos terminan?')));
      exagera(doc);
      return '¡Bien! Eso se puede citar, y cualquiera puede preguntarte de dónde salió.';
    },
    'SEO-7.2.2': function (doc) {
      inventado(doc);
      var t = texto(doc.body);
      if (!/\b4 2\b/.test(t) || !/\b3 1\b/.test(t)) falta('Conserva el dato que midió la academia: 4,2 y 3,1. Ese sí se sabe de dónde sale.');
      exagera(doc);
      return '¡Bien hecho! Un dato propio y honesto vale más que diez inventados.';
    },
    'SEO-7.2.3': function (doc) {
      fuente(doc, pregunta(doc, /\bcreo\b/, '¿Quién creó Python?'));
      return '¡Bien! Ya no es «porque lo digo yo»: se puede comprobar.';
    },
    'SEO-7.3.1': function (doc) {
      autora(doc);
      return '¡Bien! Detrás de la página hay una persona con nombre.';
    },
    'SEO-7.3.2': function (doc, archivos) {
      fecha(doc);
      sinCodigo(archivos, 'fecha');
      if (/new\s+Date/.test(String(archivos['app.js'] || ''))) falta('app.js todavía calcula la fecha de hoy. Bórralo.');
      return '¡Eso es! Una fecha que dice la verdad.';
    },
    'SEO-7.3.3': function (doc) {
      var b = todos(doc, 'blockquote').filter(function (x) { return dice(x, 'Hice mi primer programa útil en la tercera semana'); })[0];
      if (!b) falta(doc.querySelector('blockquote') ? 'La cita no es exacta. Una cita textual va palabra por palabra: «Hice mi primer programa útil en la tercera semana».' : 'Falta la frase de Laura dentro de <blockquote>.');
      if (!dice(doc.body, 'Laura Méndez')) falta('Falta decir quién lo dijo, con su nombre: Laura Méndez.');
      return '¡Muy bien! Una voz real, con nombre y con sus propias palabras.';
    },
    'SEO-7.4.1': function (doc) {
      var lista = todos(doc, 'ul, ol')[0];
      if (!lista) falta('Falta la lista <ul>, con un <li> por cada error.');
      var antes = lista.previousElementSibling;
      while (antes && antes.tagName === 'P') antes = antes.previousElementSibling;
      if (!antes || antes.tagName !== 'H2') falta('Antes de la lista va un <h2> que diga de qué es, como «Lo que vemos en nuestras clases».');
      var li = todos(lista, 'li');
      [['los dos puntos', /dos puntos/], ['mezclar espacios y tabuladores', /tabulador/], ['comparar con un solo signo igual', /(un solo|un) (signo )?igual/]].forEach(function (e) {
        var x = li.filter(function (l) { return e[1].test(texto(l)); })[0];
        if (!x) falta('En la lista falta el error de ' + e[0] + ', en su propio <li>.');
        if (palabras(x.textContent).length < 4) falta('«' + x.textContent.trim() + '» es muy corto para entenderlo solo. Escribe la frase completa.');
      });
      return '¡Eso es! Esa lista solo la podía escribir alguien que da clases.';
    },
    'SEO-7.4.2': function (doc) {
      exagera(doc);
      if (!todos(doc, 'h1').some(function (h) { return dice(h, 'Curso de Python'); })) falta('Conserva el título <h1>Curso de Python</h1>.');
      var ps = todos(doc, 'p').map(texto), veces = ps.join(' . ').split('curso de python').length - 1;
      if (veces > 1) falta('Fuera del título, «curso de Python» sale ' + veces + ' veces. Con una basta.');
      if (!ps.some(function (p) { return SEMANAS.test(p); })) falta('Conserva la duración: 8 semanas.');
      if (!ps.some(function (p) { return !SEMANAS.test(p) && palabras(p).length >= 8; })) falta('Falta un párrafo de al menos 8 palabras que cuente algo útil del curso.');
      return '¡Mucho mejor! Así habla una persona.';
    },
    'SEO-7.4.3': function (doc) {
      inventado(doc);
      exagera(doc);
      h2s(doc).forEach(function (h) { if (/^(mas )?informacion$/.test(plano(h.textContent))) falta('El título «' + h.textContent.trim() + '» no dice nada. Cámbialo por una pregunta.'); });
      autora(doc);
      fecha(doc);
      responde(pregunta(doc, /\bdura\b|semanas/, '¿Cuánto dura el curso?'), SEMANAS, 'cuánto dura: 8 semanas');
      fuente(doc, pregunta(doc, /\bcreo\b/, '¿Quién creó Python?'));
      alumnos(texto(doc.body));
      return '¡Nivel completado! Una página que responde, demuestra lo que dice y tiene a alguien detrás.';
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
