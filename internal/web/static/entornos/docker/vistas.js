// Vistas gráficas del inspector de Docker: topología, logs con diagnóstico y capas de una imagen.
// Solo dibujan lo que devuelve sim.state(); no guardan nada ni cambian el simulador.
(function (root) {
  'use strict';

  var GB = 1e9;

  function el(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto !== undefined && texto !== null) n.textContent = String(texto);
    return n;
  }

  function lista(nodos, clase) {
    var ul = el('ul', clase);
    ul.setAttribute('role', 'list'); // sin viñetas, Safari deja de anunciarla como lista
    nodos.forEach(function (n) {
      var li = el('li');
      li.appendChild(n);
      ul.appendChild(li);
    });
    return ul;
  }

  function estadoDe(c) {
    if (c.oomKilled) return { clase: 'estado-error', texto: 'Sin memoria' };
    if (c.state === 'restarting') return { clase: 'estado-error', texto: 'Reiniciándose' };
    if (c.running) {
      if (c.health === 'unhealthy') return { clase: 'estado-error', texto: 'En marcha · unhealthy' };
      return { clase: 'estado-viva', texto: 'En marcha' + (c.health ? ' · ' + c.health : '') };
    }
    if (c.state === 'paused') return { clase: 'estado-detenida', texto: 'Pausado' };
    if (c.state === 'created') return { clase: 'estado-detenida', texto: 'Creado' };
    return { clase: c.exitCode > 0 ? 'estado-error' : 'estado-detenida', texto: 'Detenido (' + c.exitCode + ')' };
  }

  function pildora(c) {
    var e = estadoDe(c);
    return el('span', 'estado-pildora ' + e.clase, e.texto);
  }

  // Lo que está mal ahora mismo, en palabras. Señala el problema; arreglarlo es el reto.
  function problemas(st) {
    var out = [];
    var ctrs = st.containers || [];
    var redes = st.networks || [];
    var enRedPropia = redes.some(function (n) { return n.dns && n.containers.length > 0; });
    ctrs.forEach(function (c) {
      if (c.oomKilled) out.push({ c: c.name, grave: true, texto: 'superó su límite de memoria y Docker lo detuvo.' });
      else if (c.state === 'restarting') out.push({ c: c.name, grave: true, texto: 'arranca, falla y vuelve a empezar. Su último error está en los logs.' });
      else if (!c.running && c.state === 'exited' && c.exitCode > 0) out.push({ c: c.name, grave: true, texto: 'terminó con el código ' + c.exitCode + '. Cualquier número distinto de 0 es un error.' });
      else if (c.health === 'unhealthy') out.push({ c: c.name, grave: true, texto: 'está en marcha, pero no pasa su healthcheck.' });
      if (c.running && enRedPropia && c.networks && c.networks.bridge && Object.keys(c.networks).length === 1) {
        out.push({ c: c.name, grave: false, texto: 'está solo en la red bridge, que no encuentra contenedores por su nombre.' });
      }
    });
    return out;
  }

  function nodo(titulo, sub, clase) {
    var d = el('div', 'topo-nodo ' + (clase || ''));
    d.appendChild(el('strong', null, titulo));
    if (sub) d.appendChild(el('span', 'mono', sub));
    return d;
  }

  function topologia(st) {
    var ctrs = st.containers || [];
    var caja = el('div', 'topo');
    if (!ctrs.length) return null;

    var puertos = [];
    ctrs.forEach(function (c) {
      if (!c.running) return;
      (c.ports || []).forEach(function (p) {
        if (p.hostPort) puertos.push(nodo('localhost:' + p.hostPort, '→ ' + c.name + ':' + p.containerPort));
      });
    });
    var host = el('section', 'topo-columna');
    host.appendChild(el('h3', null, 'Tu equipo'));
    host.appendChild(puertos.length ? lista(puertos, 'topo-lista') : el('p', 'topo-nada', 'Ningún puerto publicado'));
    caja.appendChild(host);

    var centro = el('div', 'topo-redes');
    var vistos = {};
    // Las redes propias primero: son las que se están practicando.
    (st.networks || []).slice().sort(function (a, b) { return (b.dns ? 1 : 0) - (a.dns ? 1 : 0); }).forEach(function (n) {
      var suyos = ctrs.filter(function (c) { return c.networks && Object.prototype.hasOwnProperty.call(c.networks, n.name); });
      if (!suyos.length) return;
      suyos.forEach(function (c) { vistos[c.id] = true; });
      centro.appendChild(red('Red ' + n.name, n.name === 'host' || n.name === 'none' ? '' : (n.dns ? 'se encuentran por su nombre' : 'sin nombres: solo por IP') + (n.internal ? ' · interna' : ''), suyos, n.dns));
    });
    var sueltos = ctrs.filter(function (c) { return !vistos[c.id]; });
    if (sueltos.length) centro.appendChild(red('Sin red', '', sueltos, false));
    caja.appendChild(centro);

    var vols = (st.volumes || []).map(function (v) {
      return nodo(v.anonymous ? v.name.slice(0, 12) + '…' : v.name, v.usedBy && v.usedBy.length ? '← ' + v.usedBy.join(', ') : 'libre', 'topo-volumen');
    });
    var lado = el('section', 'topo-columna');
    lado.appendChild(el('h3', null, 'Volúmenes'));
    lado.appendChild(vols.length ? lista(vols, 'topo-lista') : el('p', 'topo-nada', 'Sin volúmenes: al borrar un contenedor se pierden sus datos'));
    caja.appendChild(lado);
    return caja;
  }

  function red(titulo, nota, ctrs, propia) {
    var s = el('section', 'topo-red' + (propia ? ' propia' : ''));
    s.appendChild(el('h3', null, titulo));
    if (nota) s.appendChild(el('p', 'topo-nota', nota));
    s.appendChild(lista(ctrs.map(function (c) {
      var n = nodo(c.name, c.image, estadoDe(c).clase);
      n.appendChild(pildora(c));
      return n;
    }), 'topo-lista'));
    return s;
  }

  function logs(st) {
    var ctrs = (st.containers || []).slice();
    if (!ctrs.length) return null;
    var males = problemas(st);
    var conMal = {};
    males.forEach(function (m) { if (m.grave) conMal[m.c] = true; });
    var caja = el('div', 'diag');
    var aviso = el('div', 'diag-aviso ' + (males.some(function (m) { return m.grave; }) ? 'con-error' : males.length ? 'con-aviso' : 'con-exito'));
    if (!males.length) aviso.appendChild(el('p', null, 'Ningún contenedor tiene errores a la vista.'));
    males.forEach(function (m) {
      var p = el('p');
      p.appendChild(el('strong', null, m.c));
      p.appendChild(document.createTextNode(' ' + m.texto));
      aviso.appendChild(p);
    });
    caja.appendChild(aviso);

    ctrs.sort(function (a, b) { return (conMal[b.name] ? 1 : 0) - (conMal[a.name] ? 1 : 0); });
    ctrs.forEach(function (c, i) {
      var d = el('details', 'diag-logs');
      d.open = !!conMal[c.name] || (i === 0 && !males.length);
      var s = el('summary');
      s.appendChild(el('strong', null, c.name));
      s.appendChild(pildora(c));
      d.appendChild(s);
      var lineas = (c.logs || []).slice(-12);
      var pre = el('pre', 'mono', lineas.length ? lineas.join('\n') : 'Este contenedor no ha escrito nada.');
      pre.tabIndex = 0;
      pre.setAttribute('role', 'region');
      pre.setAttribute('aria-label', 'Logs de ' + c.name);
      d.appendChild(pre);
      caja.appendChild(d);
    });
    return caja;
  }

  function peso(b) {
    if (b >= 1e9) return (b / 1e9).toFixed(2).replace('.', ',') + ' GB';
    if (b >= 1e6) return Math.round(b / 1e6) + ' MB';
    if (b >= 1e3) return Math.round(b / 1e3) + ' KB';
    return b + ' B';
  }

  function instruccion(cruda) {
    return String(cruda || '').replace(/\s*# buildkit\s*$/, '').replace(/^\/bin\/sh -c #\(nop\)\s*/, '').replace(/^RUN \/bin\/sh -c /, 'RUN ')
      .replace(/^ADD file:[0-9a-f]+ in \/\s*$/, 'Sistema base');
  }

  // Pasos reutilizados en la última construcción de esa etiqueta, leídos de lo que respondió docker build.
  function cacheDe(st, etiqueta) {
    var hist = st.history || [];
    var ref = etiqueta.replace(/:latest$/, '');
    for (var i = hist.length - 1; i >= 0; i--) {
      var h = hist[i];
      if (!/^\s*docker\s+(image\s+|buildx\s+)?build\b/.test(h.cmd) || h.exitCode !== 0) continue;
      var pone = h.cmd.split(/\s+/).some(function (p) { return p.replace(/^(-t|--tag)=/, '').replace(/:latest$/, '') === ref; });
      if (!pone) continue;
      var txt = String(h.stdout || '') + String(h.stderr || '');
      var pasos = txt.match(/^ => (CACHED )?\[[^\]\n]*\d+\/\d+\] (?!FROM)/gm) || [];
      return { total: pasos.length, reusados: pasos.filter(function (p) { return p.indexOf('CACHED') >= 0; }).length };
    }
    return null;
  }

  function capas(st, im) {
    var etiqueta = (im.repoTags && im.repoTags[0]) || im.shortId;
    var pesan = im.layers.filter(function (l) { return l.size > 0; });
    var total = pesan.reduce(function (t, l) { return t + l.size; }, 0) || 1;
    var caja = el('div', 'capas');

    var res = el('div', 'capas-resumen');
    res.appendChild(el('strong', 'capas-peso', im.sizeHuman || peso(im.size)));
    var textos = [pesan.length + (pesan.length === 1 ? ' capa con peso' : ' capas con peso')];
    var cache = cacheDe(st, etiqueta);
    if (cache && cache.total) textos.push(cache.reusados + ' de ' + cache.total + ' pasos salieron de la caché');
    res.appendChild(el('span', null, textos.join(' · ')));
    caja.appendChild(res);

    var lab = el('label', 'capas-tope');
    lab.appendChild(el('span', null, 'Frente a 1 GB'));
    var pr = document.createElement('progress');
    pr.max = GB;
    pr.value = Math.min(GB, im.size);
    lab.appendChild(pr);
    caja.appendChild(lab);

    var barra = el('div', 'capas-barra');
    barra.setAttribute('aria-hidden', 'true'); // la tabla de abajo dice lo mismo en texto
    pesan.forEach(function (l, i) {
      var t = el('span', 'tono-' + (i % 4));
      t.style.flexGrow = String(l.size / total);
      barra.appendChild(t);
    });
    caja.appendChild(barra);

    var tabla = el('table', 'tabla-recursos');
    tabla.appendChild(el('caption', 'solo-lectores', 'Capas de ' + etiqueta));
    var thead = el('thead');
    var tr = el('tr');
    ['N.º', 'Instrucción', 'Tamaño', 'Parte'].forEach(function (t) {
      var th = el('th', null, t);
      th.scope = 'col';
      tr.appendChild(th);
    });
    thead.appendChild(tr);
    tabla.appendChild(thead);
    var cuerpo = el('tbody');
    pesan.forEach(function (l, i) {
      var f = el('tr');
      var th = el('th', 'capa-num');
      th.scope = 'row';
      th.appendChild(el('span', 'capa-color tono-' + (i % 4)));
      th.appendChild(document.createTextNode(String(i + 1)));
      f.appendChild(th);
      [['Instrucción', instruccion(l.createdBy), 'mono capa-orden'], ['Tamaño', peso(l.size), 'mono'],
        ['Parte', l.size / total < 0.01 ? 'menos de 1 %' : Math.round(l.size * 100 / total) + ' %', 'mono']].forEach(function (x) {
        var td = el('td', x[2], x[1]);
        td.setAttribute('data-etiqueta', x[0]);
        f.appendChild(td);
      });
      cuerpo.appendChild(f);
    });
    tabla.appendChild(cuerpo);
    caja.appendChild(tabla);

    if (im.source === 'build') {
      var cfg = im.config || {};
      var usuario = String(cfg.User || '').split(':')[0];
      var hc = im.healthcheck && im.healthcheck.Test && im.healthcheck.Test[0] !== 'NONE';
      caja.appendChild(lista([
        [!/:latest$/.test(etiqueta) && etiqueta.indexOf(':') > 0, 'Etiqueta con versión', 'Etiqueta latest: no dice qué versión es'],
        [usuario && usuario !== 'root' && usuario !== '0', 'Corre como ' + usuario, 'Corre como root'],
        [hc, 'Tiene healthcheck', 'Sin healthcheck']
      ].map(function (r) { return el('span', 'capa-revision ' + (r[0] ? 'bien' : 'mal'), (r[0] ? '✓ ' + r[1] : '! ' + r[2])); }), 'capas-revisiones'));
    }
    return caja;
  }

  // Lo publicado con docker push en el registro del simulador; null si aún no hay nada.
  function registro(st) {
    var filas = [];
    Object.keys(st.registry || {}).forEach(function (repo) {
      var tags = st.registry[repo].tags;
      Object.keys(tags).forEach(function (t) { filas.push([repo + ':' + t, String(tags[t].digest || '').slice(0, 19), peso(tags[t].size)]); });
    });
    if (!filas.length) return null;
    var caja = el('section', 'registro');
    caja.appendChild(el('h3', null, 'Publicadas en el registro'));
    caja.appendChild(lista(filas.map(function (f) {
      var d = el('div', 'registro-fila mono');
      d.appendChild(el('strong', null, f[0]));
      d.appendChild(el('span', null, f[1] + ' · ' + f[2]));
      return d;
    }), 'topo-lista'));
    return caja;
  }

  root.DockerVistas = { problemas: problemas, topologia: topologia, logs: logs, capas: capas, registro: registro };
})(window);
