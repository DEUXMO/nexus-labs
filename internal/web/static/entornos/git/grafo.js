// El dibujo del historial de Git, para el simulador (git) y para el Git real (git-vm).
(function (root) {
  'use strict';

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    n.className = clase || '';
    n.textContent = texto || '';
    return n;
  }

  // Un punto por commit, del más nuevo al más viejo, y una columna por rama.
  var ALTO = 28;
  var ANCHO = 16;
  function pintar(grafoEl, listaCommitsEl, st) {
    var commits = (st.commits || []).slice().reverse();
    var columnas = [];
    var lugar = Object.create(null);
    (st.commits || []).forEach(function (c) { if (columnas.indexOf(c.branch) < 0) columnas.push(c.branch); });
    commits.forEach(function (c, i) {
      lugar[c.id] = { x: 12 + columnas.indexOf(c.branch) * ANCHO, y: i * ALTO + ALTO / 2 };
    });
    var margen = 12 + Math.max(1, columnas.length) * ANCHO;
    grafoEl.textContent = '';
    listaCommitsEl.textContent = '';
    grafoEl.setAttribute('width', margen);
    grafoEl.setAttribute('height', commits.length * ALTO);
    function svg(tipo, datos) {
      var n = document.createElementNS('http://www.w3.org/2000/svg', tipo);
      Object.keys(datos).forEach(function (k) { n.setAttribute(k, datos[k]); });
      grafoEl.appendChild(n);
    }
    commits.forEach(function (c) {
      [c.parent, c.parent2].forEach(function (p) {
        if (p && lugar[p]) svg('line', { x1: lugar[c.id].x, y1: lugar[c.id].y, x2: lugar[p].x, y2: lugar[p].y });
      });
    });
    commits.forEach(function (c) {
      var actual = st.branches[st.head] === c.id;
      svg('circle', { cx: lugar[c.id].x, cy: lugar[c.id].y, r: 5, 'class': actual ? 'commit-actual' : '' });
      var li = nodo('li');
      li.style.paddingLeft = margen + 'px';
      li.title = c.id.slice(0, 7) + ' ' + c.msg;
      li.appendChild(nodo('span', 'commit-id', c.id.slice(0, 7)));
      li.appendChild(nodo('span', 'commit-msg', c.msg));
      Object.keys(st.branches).forEach(function (r) {
        if (st.branches[r] === c.id) li.appendChild(nodo('span', 'commit-rama', r));
      });
      listaCommitsEl.appendChild(li);
    });
  }

  root.GitGrafo = { pintar: pintar };
})(typeof globalThis !== 'undefined' ? globalThis : window);
