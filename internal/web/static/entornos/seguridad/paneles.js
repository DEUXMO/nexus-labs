// Paneles de apoyo del Laboratorio de Seguridad: mapa de red, evidencias y calculadora CVSS.
// Enseñan lo que ya pasó en la consola; no ejecutan nada ni cuentan para aprobar.
(function (root) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  function el(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  // La caja aislada no tiene permiso para el portapapeles moderno: copiar lo seleccionado sí vale siempre.
  function copiar(nodo, aviso) {
    getSelection().selectAllChildren(nodo);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* queda seleccionado */ }
    if (ok) getSelection().removeAllRanges();
    aviso.textContent = ok ? 'Copiado' : 'Seleccionado: cópialo con Ctrl + C';
    return ok;
  }

  // ----- Mapa -----
  // r: lo que devolvió la consola. El puerto 8080 solo sale cuando el alumno ya lo encontró.
  function mapa(escenario, r) {
    $('mapa-objetivo').textContent = escenario.objetivo || 'fortaleza.local';
    $('mapa-ip').textContent = escenario.ip || '192.0.2.15';
    var fuera = /fuera de alcance autorizado \((.+)\)\./.exec(r.errorMsg || '');
    $('mapa').classList.toggle('bloqueado', !!fuera);
    $('mapa-fuera-titulo').textContent = fuera ? 'Bloqueado: ' + fuera[1] : 'Fuera del alcance';
    $('mapa-fuera-texto').textContent = fuera ? 'No salió ningún paquete. Lee scope.txt' : 'No se toca';
    var puerto = $('mapa-puerto');
    var cerrado = r.estado.port8080Closed;
    puerto.hidden = !cerrado && !/8080/.test(String(r.salida).replace(/^lab\$.*$/gm, ''));
    puerto.className = 'mapa-puerto ' + (cerrado ? 'cerrado' : 'abierto');
    puerto.textContent = cerrado ? '8080 cerrado' : '8080 abierto';
  }

  // ----- Evidencias -----
  var archivos = {};
  var elegido = null;
  var vistos = [];

  function evidencias(escenario, r) {
    archivos = escenario.archivos || {};
    var nombres = Object.keys(archivos).sort();
    var filtrados = r.estado.comandos.join('\n');
    vistos = nombres.filter(function (n) {
      return r.estado.archivosLeidos.indexOf(n) >= 0 ||
        filtrados.split('\n').some(function (c) { return /^\s*(grep|head|tail)\b/.test(c) && c.split(/\s+/).indexOf(n) >= 0; });
    });
    if (vistos.indexOf(elegido) < 0) elegido = vistos[vistos.length - 1] || null;
    $('tab-evidencias').textContent = 'Evidencias (' + vistos.length + '/' + nombres.length + ')';
    var lista = $('evid-lista');
    lista.textContent = '';
    nombres.forEach(function (n) {
      var b = el('button', 'evid-archivo mono', n);
      b.type = 'button';
      b.disabled = vistos.indexOf(n) < 0;
      if (b.disabled) b.appendChild(el('span', 'evid-sin', ' · sin abrir'));
      b.setAttribute('aria-pressed', n === elegido ? 'true' : 'false');
      b.addEventListener('click', function () {
        elegido = n;
        Array.prototype.forEach.call(lista.children, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        verArchivo();
      });
      lista.appendChild(b);
    });
    verArchivo();
  }

  function verArchivo() {
    var caja = $('evid-texto');
    caja.textContent = '';
    $('evid-copiar').hidden = !elegido;
    $('evid-nombre').textContent = elegido || 'Todavía no has abierto ningún archivo';
    if (!elegido) return;
    archivos[elegido].replace(/\n$/, '').split('\n').forEach(function (l) {
      caja.appendChild(el('div', /Failed password/.test(l) ? 'linea mal' : /Accepted (password|publickey)/.test(l) ? 'linea bien' : 'linea', l || ' '));
    });
  }

  $('evid-copiar').addEventListener('click', function () {
    var b = this;
    if (!copiar($('evid-texto'), $('copiado'))) return;
    b.textContent = 'Copiado';
    setTimeout(function () { b.textContent = 'Copiar'; $('copiado').textContent = ''; }, 2000);
  });

  // ----- CVSS 3.1 -----
  var CAMPOS = [
    ['AV', 'Desde dónde se ataca', [['N', 'Internet'], ['A', 'Red vecina'], ['L', 'El propio equipo'], ['P', 'Contacto físico']]],
    ['AC', 'Dificultad', [['L', 'Baja'], ['H', 'Alta']]],
    ['PR', 'Permisos que necesita', [['N', 'Ninguno'], ['L', 'Usuario normal'], ['H', 'Administrador']]],
    ['UI', 'Alguien debe hacer clic', [['N', 'No'], ['R', 'Sí']]],
    ['S', 'Afecta a otros sistemas', [['U', 'No'], ['C', 'Sí']]],
    ['C', 'Daño a la confidencialidad', [['N', 'Ninguno'], ['L', 'Bajo'], ['H', 'Alto']]],
    ['I', 'Daño a la integridad', [['N', 'Ninguno'], ['L', 'Bajo'], ['H', 'Alto']]],
    ['A', 'Daño a la disponibilidad', [['N', 'Ninguno'], ['L', 'Bajo'], ['H', 'Alto']]]
  ];
  CAMPOS.forEach(function (c) {
    var l = el('label', 'cvss-campo');
    l.appendChild(el('span', null, c[1] + ' (' + c[0] + ')'));
    var s = el('select');
    s.id = 'cvss-' + c[0];
    c[2].forEach(function (o) {
      var op = el('option', null, o[1]);
      op.value = o[0];
      s.appendChild(op);
    });
    s.addEventListener('change', calcular);
    l.appendChild(s);
    $('cvss-campos').appendChild(l);
  });

  function vector() {
    return CAMPOS.map(function (c) { return c[0] + ':' + $('cvss-' + c[0]).value; }).join('/');
  }

  function calcular() {
    var r = root.SeguridadSim.cvss(vector());
    $('cvss-puntos').textContent = r.score.toFixed(1);
    $('cvss-sev').textContent = r.sev;
    $('cvss-sev').setAttribute('data-sev', r.sev);
    $('cvss-barra').value = r.score;
    $('cvss-vector').textContent = 'cvss ' + vector();
  }
  calcular();

  root.SeguridadPaneles = {
    pintar: function (escenario, r) { mapa(escenario, r); evidencias(escenario, r); },
    reiniciar: function () { elegido = null; },
    vector: vector
  };
})(window);
