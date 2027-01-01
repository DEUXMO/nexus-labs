// Dibuja lo que cuenta nexus-estado (dentro de la máquina): el pipeline, la infraestructura, el tráfico y los artefactos.
// Cada dibujo devuelve { titulo, pill: [texto, nivel], nodos }.
(function (root) {
  'use strict';

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }
  function junta(padre) {
    Array.prototype.slice.call(arguments, 1).forEach(function (h) { if (h) padre.append(h); });
    return padre;
  }
  function coma(n, cifras) { return n.toFixed(cifras).replace('.', ','); }
  function cuantas(n, una, varias) { return n === 1 ? '1 ' + una : n + ' ' + varias; }

  function tabla(titulo, columnas, filas) {
    var caja = nodo('div', 'tabla');
    caja.tabIndex = 0;
    caja.setAttribute('role', 'region');
    caja.setAttribute('aria-label', titulo);
    var cab = nodo('tr');
    columnas.forEach(function (c) { var th = nodo('th', '', c); th.scope = 'col'; cab.append(th); });
    var cuerpo = nodo('tbody');
    filas.forEach(function (f) {
      var tr = nodo('tr');
      f.forEach(function (d, i) {
        var n = nodo(i ? 'td' : 'th', i ? 'mono' : '');
        if (!i) n.scope = 'row';
        if (Array.isArray(d)) { n.textContent = d[0]; n.setAttribute('data-nivel', d[1]); } else n.textContent = d;
        tr.append(n);
      });
      cuerpo.append(tr);
    });
    return junta(caja, junta(nodo('table'), nodo('caption', '', titulo), junta(nodo('thead'), cab), cuerpo));
  }

  // ---------- Pipeline ----------
  var ESTADOS = { ok: 'Bien', fallo: 'Falló', aviso: 'Falló y siguió', omitida: 'Omitida', pendiente: 'Sin correr', corriendo: 'Corriendo' };
  function flujo(m) {
    if (!m.flujo) return { titulo: 'Tu pipeline', pill: ['✕ El archivo no se puede leer', 'error'], nodos: [nodo('p', 'nota', m.flujo_error)] };
    var e = m.ejecuciones[0];
    var ahora = [];
    m.flujo.etapas.forEach(function (x) {
      var k = Object.keys(x.matriz || {})[0];
      (k ? x.matriz[k] : ['']).forEach(function (v) { ahora.push({ id: x.id, orden: x.orden, variante: k ? k + '=' + v : '', estado: 'pendiente', codigo: 0, ms: 0 }); });
    });
    var firma = function (l) { return l.map(function (x) { return x.id + x.orden + (x.variante || ''); }).join('\n'); };
    var alDia = e && firma(e.etapas) === firma(ahora);
    var lista = alDia ? e.etapas : ahora;
    var ol = nodo('ol', 'etapas');
    lista.forEach(function (x, i) {
      var b = nodo('button', 'etapa');
      b.type = 'button';
      b.setAttribute('data-nivel', x.estado);
      b.setAttribute('data-etapa', x.id);
      b.disabled = x.estado === 'pendiente' || x.estado === 'omitida';
      var dice = ESTADOS[x.estado] + (x.estado === 'ok' ? ' · ' + coma(x.ms / 1000, 1) + ' s' : x.estado === 'fallo' || x.estado === 'aviso' ? ' · código ' + x.codigo : '');
      junta(b, nodo('span', 'etapa-nombre', (i + 1) + ' · ' + x.id), x.variante ? nodo('span', 'etapa-orden', x.variante) : nodo('span', 'etapa-orden', x.orden.split('\n')[0]), nodo('span', 'etapa-estado', dice));
      if (!b.disabled) b.title = 'Ver su registro en la terminal';
      ol.append(junta(nodo('li'), b));
    });
    var malo = alDia && e.etapas.filter(function (x) { return x.estado === 'fallo'; })[0];
    // Se puede mirar a mitad de una ejecución, o después de cortarla con Ctrl+C: todavía no está en verde.
    var medias = alDia && e.estado === 'corriendo';
    var aviso = alDia && e.etapas.some(function (x) { return x.estado === 'aviso'; });
    return {
      titulo: 'Tu pipeline',
      pill: !e ? ['Todavía sin correr', ''] : !alDia ? ['Cambió desde la última vez', 'aviso'] : malo ? ['✕ Detenido en «' + malo.id + '» (código ' + malo.codigo + ')', 'error']
        : medias ? ['Sin terminar', 'aviso'] : aviso ? ['! Terminó con un fallo dentro', 'aviso'] : ['✓ En verde', 'ok'],
      nodos: [ol]
    };
  }

  // ---------- Infraestructura ----------
  function infra(m) {
    var t = 'Lo que pides y lo que corre';
    if (!m.infra) return { titulo: t, pill: m.infra_error ? ['✕ infra.yml no se puede leer', 'error'] : ['Sin infra.yml', ''], nodos: [nodo('p', 'nota', m.infra_error || 'Aquí se compara lo que dice infra.yml con lo que corre de verdad. Este proyecto todavía no tiene ese archivo.')] };
    var acciones = {};
    m.plan.acciones.forEach(function (a) { acciones[a.recurso] = a.que; });
    var apuntadas = {}, reales = {}, nombres = [];
    function ver(n) { if (nombres.indexOf(n) < 0) nombres.push(n); }
    for (var k = 1; k <= m.infra.replicas_min; k++) ver('tienda-api-' + k);
    ((m.estado && m.estado.replicas) || []).forEach(function (r) { apuntadas[r.nombre] = r.version; ver(r.nombre); });
    m.servicios.forEach(function (s) { if (s.color === 'azul' && s.viva) { reales[s.nombre] = s.version; ver(s.nombre); } });
    var que = { crear: ['+ crear', 'ok'], cambiar: ['~ cambiar', 'aviso'], quitar: ['- quitar', 'error'], reemplazar: ['± reemplazar', 'error'], choque: ['✕ choque', 'error'] };
    var filas = nombres.sort().map(function (n) {
      var pedida = Number(n.replace('tienda-api-', '')) <= m.infra.replicas_min;
      return [n, pedida ? m.infra.version : '—', apuntadas[n] || '—', reales[n] || '—', que[acciones[n]] || ['igual', '']];
    });
    var p = 'proxy-' + m.infra.puerto_proxy;
    filas.push([p, ':' + m.infra.puerto_proxy, m.estado && m.estado.puerto_proxy ? ':' + m.estado.puerto_proxy : '—', m.proxy ? ':' + m.proxy.puerto : '—', que[acciones[p]] || ['igual', '']]);
    var d = m.plan.deriva.length, a = m.plan.acciones.length;
    return {
      titulo: t,
      pill: d ? ['! Deriva: ' + cuantas(d, 'diferencia', 'diferencias'), 'aviso'] : a ? [cuantas(a, 'cambio por aplicar', 'cambios por aplicar'), 'aviso'] : ['✓ Sin deriva', 'ok'],
      nodos: [tabla('Comparación entre infra.yml, estado.json y lo que corre', ['Recurso', 'infra.yml', 'estado.json', 'Corre', 'Plan'], filas)]
    };
  }

  // ---------- Tráfico ----------
  function sondeo(nombre, codigo) {
    var s = nodo('span', 'sondeo', nombre + ' ' + (codigo || 'sin respuesta'));
    s.setAttribute('data-nivel', codigo === 200 ? 'ok' : 'error');
    return s;
  }
  function lado(m, color) {
    var copias = m.servicios.filter(function (s) { return s.color === color; });
    var peso = m.pesos[color];
    var c = junta(nodo('div', 'lado ' + color), junta(nodo('p', 'lado-cab'), nodo('strong', '', color === 'azul' ? 'Azul' : 'Verde'), nodo('span', 'peso', m.proxy ? peso + ' %' : '—')));
    var barra = nodo('progress');
    barra.max = 100;
    barra.value = m.proxy ? peso : 0;
    barra.setAttribute('aria-label', 'Parte del tráfico que recibe ' + color);
    c.append(barra);
    if (!copias.length) c.append(nodo('p', 'nota', 'Nada corriendo'));
    copias.forEach(function (s) {
      junta(c, junta(nodo('p', 'copia'), nodo('span', 'mono', s.version + ' :' + s.puerto), s.viva ? sondeo('/healthz', s.healthz) : sondeo('parada', ' '), s.viva ? sondeo('/readyz', s.readyz) : null));
    });
    return c;
  }
  function trafico(m) {
    var s = m.slo, hay = s.peticiones > 0;
    function dato(nombre, valor, nivel) { var d = junta(nodo('div', 'dato'), nodo('dt', '', nombre), nodo('dd', '', valor)); if (nivel) d.setAttribute('data-nivel', nivel); return d; }
    var mal = hay && s.errores > s.permitidos;
    var puerta = junta(nodo('div', 'puerta'), nodo('strong', '', 'Proxy'), nodo('span', 'mono', m.proxy ? ':' + m.proxy.puerto : 'parado'), nodo('span', 'nota', 'Por aquí entra todo'));
    return {
      titulo: 'Quién atiende las visitas',
      pill: !m.proxy ? ['El proxy no está corriendo', ''] : mal ? ['✕ Presupuesto de errores agotado', 'error'] : [m.pesos.verde === 0 ? 'Todo a azul' : m.pesos.azul === 0 ? 'Todo a verde' : 'Canary ' + m.pesos.azul + ' / ' + m.pesos.verde, m.pesos.verde && m.pesos.azul ? 'aviso' : 'ok'],
      nodos: [junta(nodo('div', 'trafico'), puerta, junta(nodo('div', 'lados'), lado(m, 'azul'), lado(m, 'verde')),
        junta(nodo('dl', 'datos'), dato('Peticiones', String(s.peticiones)), dato('Disponibilidad', hay ? coma(s.disponibilidad, 2) + ' %' : '—', hay ? (mal ? 'error' : 'ok') : ''), dato('p95', hay ? s.p95_ms + ' ms' : '—'), dato('Errores 5xx', String(s.errores), s.errores ? 'error' : '')))]
    };
  }

  // ---------- Artefactos y caché ----------
  function artefactos(m) {
    var filas = [];
    m.ejecuciones.forEach(function (e) { (e.artefactos || []).forEach(function (a) { filas.push([a.archivo, 'ejecución ' + e.n, a.tamano + ' bytes', a.suma]); }); });
    var r = [filas.length ? tabla('Artefactos de las últimas ejecuciones', ['Archivo', 'De', 'Tamaño', 'SHA-256'], filas) : nodo('p', 'nota', 'Ningún artefacto todavía. Una etapa deja uno cuando dice «artefacto:» y termina bien.')];
    r.push(m.cache.length ? tabla('Caché entre ejecuciones', ['Clave', 'Tamaño'], m.cache.map(function (c) { return [c.clave, c.tamano + ' bytes']; })) : nodo('p', 'nota', 'La caché está vacía.'));
    r.push(m.secretos.length ? tabla('Secretos guardados fuera de Git', ['Nombre', 'Valor'], m.secretos.map(function (s) { return [s, '***']; })) : nodo('p', 'nota', 'Ningún secreto guardado.'));
    return r;
  }

  root.NubeTablero = { flujo: flujo, infra: infra, trafico: trafico, artefactos: artefactos };
})(typeof globalThis !== 'undefined' ? globalThis : window);
