(function (root) {
  'use strict';

  // Dibuja el grafo en columnas, una por etiqueta: los nodos no se mueven solos ni hay que arrastrarlos.
  var SVG = 'http://www.w3.org/2000/svg';
  var ANCHO = 185, ALTO = 104, RADIO = 29, MARGEN = 62, ARRIBA = 66;
  var MAX_NODOS = 60;

  function el(nombre, atributos, texto) {
    var e = document.createElementNS(SVG, nombre);
    Object.keys(atributos || {}).forEach(function (k) { e.setAttribute(k, atributos[k]); });
    if (texto) e.textContent = texto;
    return e;
  }
  function corto(t, n) { return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function nombreDe(n) {
    var v = n.props.get('nombre') || n.props.get('titulo') || Array.from(n.props.values())[0];
    return v === undefined ? '·' : String(v);
  }

  // st: estado del simulador. toca: { nodos, rels } que encontró la última consulta, para señalarlos.
  function dibujar(caja, st, toca) {
    caja.textContent = '';
    if (!st.nodos.length) {
      var p = document.createElement('p');
      p.className = 'res-vacio';
      p.textContent = 'El grafo está vacío.';
      caja.appendChild(p);
      return;
    }
    var columnas = [];
    var lugar = new Map();
    st.nodos.slice(0, MAX_NODOS).forEach(function (n) {
      var e = n.etiquetas[0] || '';
      var c = columnas.filter(function (x) { return x.etiqueta === e; })[0];
      if (!c) { c = { etiqueta: e, n: 0 }; columnas.push(c); }
      lugar.set(n.id, { x: MARGEN + columnas.indexOf(c) * ANCHO, y: ARRIBA + c.n * ALTO, col: columnas.indexOf(c), fila: c.n });
      c.n++;
    });
    var filas = Math.max.apply(null, columnas.map(function (c) { return c.n; }));
    // Las curvas de una misma columna salen hacia la izquierda: se les deja sitio.
    var hueco = 0;
    var w = MARGEN * 2 + (columnas.length - 1) * ANCHO, h = ARRIBA + (filas - 1) * ALTO + RADIO + 12;
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, class: columnas.length > 3 ? 'grafo-svg grafo-ancho' : 'grafo-svg', role: 'img', 'aria-label': 'Grafo con ' + st.nodos.length + ' nodos y ' + st.rels.length + ' relaciones: ' + columnas.map(function (c) { return c.n + ' ' + (c.etiqueta || 'sin etiqueta'); }).join(', ') });
    var defs = svg.appendChild(el('defs'));
    ['punta', 'punta-toca'].forEach(function (id) {
      var m = defs.appendChild(el('marker', { id: id, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' }));
      m.appendChild(el('path', { d: 'M0 0 8 4 0 8Z', class: id }));
    });
    var lineas = svg.appendChild(el('g')), nombres = svg.appendChild(el('g')), bolas = svg.appendChild(el('g'));

    var repetidas = new Map(); // relaciones entre los mismos dos nodos: cada una se curva un poco más
    st.rels.forEach(function (r) {
      var a = lugar.get(r.de), b = lugar.get(r.a);
      if (!a || !b) return;
      var par = Math.min(r.de, r.a) + '-' + Math.max(r.de, r.a);
      var n = repetidas.get(par) || 0;
      repetidas.set(par, n + 1);
      var marcada = toca && toca.rels.has(r.id);
      var clase = marcada ? 'arista arista-toca' : 'arista';
      var punta = 'url(#' + (marcada ? 'punta-toca' : 'punta') + ')';
      var tx, ty;
      if (r.de === r.a) {
        lineas.appendChild(el('path', { d: 'M' + (a.x + 20) + ' ' + (a.y - 21) + 'c 40 -30 50 40 10 34', class: clase, 'marker-end': punta }));
        tx = a.x + 62; ty = a.y;
      } else {
        // Curva: en la misma columna, para no pasar por encima de otros nodos.
        var saltos = a.col === b.col ? Math.abs(a.fila - b.fila) - 1 : a.fila === b.fila ? Math.abs(a.col - b.col) - 1 : 0;
        var curva = n * 34 * (n % 2 ? 1 : -1) + Math.min(saltos, 3) * 90;
        var dx = b.x - a.x, dy = b.y - a.y, largo = Math.sqrt(dx * dx + dy * dy);
        var signo = r.de < r.a ? 1 : -1;
        var cx = (a.x + b.x) / 2 - dy / largo * curva * signo, cy = (a.y + b.y) / 2 + dx / largo * curva * signo;
        var de = borde(a, cx, cy, RADIO), hasta = borde(b, cx, cy, RADIO + 3);
        lineas.appendChild(el('path', { d: 'M' + de.join(' ') + 'Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + hasta.join(' '), class: clase, 'marker-end': punta }));
        // El nombre va más cerca del origen: donde dos flechas se cruzan, no se tapan.
        var t = a.col === b.col || saltos ? 0.5 : 0.42;
        tx = (1 - t) * (1 - t) * a.x + 2 * t * (1 - t) * cx + t * t * b.x;
        ty = (1 - t) * (1 - t) * a.y + 2 * t * (1 - t) * cy + t * t * b.y;
      }
      var texto = corto(r.tipo, 14), ancho = texto.length * 7.1 + 8;
      hueco = Math.max(hueco, ancho / 2 + 4 - tx);
      nombres.appendChild(el('rect', { x: (tx - ancho / 2).toFixed(1), y: (ty - 8).toFixed(1), width: ancho.toFixed(1), height: 16, rx: 4, class: 'arista-fondo' }));
      nombres.appendChild(el('text', { x: tx.toFixed(1), y: (ty + 4).toFixed(1), class: marcada ? 'arista-nombre arista-nombre-toca' : 'arista-nombre' }, texto));
    });

    columnas.forEach(function (c, i) { bolas.appendChild(el('text', { x: MARGEN + i * ANCHO, y: 20, class: 'columna-nombre' }, c.etiqueta ? ':' + corto(c.etiqueta, 16) : 'Sin etiqueta')); });
    st.nodos.forEach(function (n) {
      var l = lugar.get(n.id);
      if (!l) return;
      var g = bolas.appendChild(el('g'));
      g.appendChild(el('title', {}, root.Neo4jSim.mostrar(n)));
      if (toca && toca.nodos.has(n.id)) g.appendChild(el('circle', { cx: l.x, cy: l.y, r: RADIO + 4, class: 'nodo-toca' }));
      g.appendChild(el('circle', { cx: l.x, cy: l.y, r: RADIO, class: 'nodo nodo-' + l.col % 5 }));
      g.appendChild(el('text', { x: l.x, y: l.y + 5, class: 'nodo-nombre' }, corto(nombreDe(n), 7)));
    });
    if (hueco) { svg.setAttribute('viewBox', -Math.ceil(hueco) + ' 0 ' + (w + Math.ceil(hueco)) + ' ' + h); svg.setAttribute('width', w + Math.ceil(hueco)); }
    caja.appendChild(svg);
    if (st.nodos.length > MAX_NODOS) {
      var nota = document.createElement('p');
      nota.className = 'res-vacio';
      nota.textContent = 'Se dibujan los primeros ' + MAX_NODOS + ' nodos de ' + st.nodos.length + '.';
      caja.appendChild(nota);
    }
  }

  function borde(nodo, haciaX, haciaY, radio) {
    var dx = haciaX - nodo.x, dy = haciaY - nodo.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    return [(nodo.x + dx / l * radio).toFixed(1), (nodo.y + dy / l * radio).toFixed(1)];
  }

  root.Neo4jGrafo = { dibujar: dibujar };
})(window);
