// Lo que se ve en el panel de resultado del laboratorio de IA. Solo pinta: los datos vienen de motor.py y comprobar.js.
// Todo entra como texto, nunca como HTML.
(function (raiz) {
  'use strict';

  var TOPE = 12; // un bucle puede dejar cien respuestas: se enseñan las primeras

  function nodo(etiqueta, clase, hijos) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    [].concat(hijos === undefined ? [] : hijos).forEach(function (h) { if (h !== null && h !== undefined) n.append(h); });
    return n;
  }

  // **negrita** y `código` de los textos del reto.
  function rico(etiqueta, clase, texto) {
    return nodo(etiqueta, clase, String(texto || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/).map(function (t) {
      if (/^\*\*.+\*\*$/.test(t)) return nodo('strong', null, t.slice(2, -2));
      if (/^`[^`]+`$/.test(t)) return nodo('code', null, t.slice(1, -1));
      return t;
    }));
  }

  function etiqueta(tipo, texto) { return nodo('span', 'pastilla' + (tipo ? ' ' + tipo : ''), texto); }
  function coma(n, decimales) { return Number(n).toFixed(decimales).replace('.', ','); }
  function contadas(n, una, varias) { return n + ' ' + (n === 1 ? una : varias); }
  function corto(t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function bonito(x) { return JSON.stringify(x, null, 2); }

  function tarjeta(tipo, titulo, mas, hijos) {
    var t = nodo('div', 'tarjeta ' + tipo, [nodo('div', 'tarjeta-cab', [nodo('p', 'tarjeta-titulo', titulo), mas ? etiqueta(tipo, mas) : null])]);
    [].concat(hijos || []).forEach(function (h) { if (h) t.append(h); });
    return t;
  }

  function vacio(titulo, texto) { return nodo('div', 'vacio', [nodo('strong', null, titulo), nodo('p', null, texto)]); }

  // Una tabla que en el teléfono se desliza sola, sin mover la página.
  function tabla(titulo, cabeza, filas) {
    var t = nodo('table', 'tabla', [
      nodo('caption', null, titulo),
      nodo('thead', null, nodo('tr', null, cabeza.map(function (c) { var th = nodo('th', null, c); th.scope = 'col'; return th; }))),
      nodo('tbody', null, filas.map(function (f) { return nodo('tr', null, f.map(function (c) { return nodo('td', null, c); })); }))
    ]);
    var caja = nodo('div', 'tabla-caja', t);
    caja.tabIndex = 0;
    caja.setAttribute('role', 'region');
    caja.setAttribute('aria-label', titulo);
    return caja;
  }

  function primeras(lista, pintar) {
    var hijos = lista.slice(0, TOPE).map(pintar);
    if (lista.length > TOPE) hijos.push(nodo('p', 'leyenda', 'Y ' + (lista.length - TOPE) + ' más.'));
    return hijos;
  }

  // ---------- El recorrido: qué pasó en cada punto de la cadena ----------

  function casilla(titulo, dato, tipo) {
    return nodo('li', tipo || null, [nodo('span', null, titulo), nodo('strong', null, dato)]);
  }

  function ultimo(traza, tipo) { return traza.filter(function (t) { return t.tipo === tipo; }).pop(); }

  var RECORRIDOS = {
    rag: function (traza) {
      var desde = traza.map(function (t) { return t.tipo; }).lastIndexOf('fragmentos');
      if (desde < 0) return null;
      var busca = traza[desde];
      var sigue = traza.slice(desde + 1);
      var elegidos = busca.filas.filter(function (f) { return f.elegido; }).map(function (f) { return f.id; });
      var cuenta = ultimo(sigue, 'tokens');
      var dijo = ultimo(sigue, 'modelo');
      var inventada = dijo && dijo.citas.filter(function (c) { return elegidos.indexOf(c) < 0; })[0];
      return [
        casilla('1 · Pregunta', corto(busca.pregunta, 34)),
        casilla('2 · BM25 + coseno', elegidos.length ? elegidos[0] + ' primero' : 'Nada útil', elegidos.length ? 'bien' : 'aviso'),
        casilla('3 · Contexto', cuenta ? cuenta.total + ' de ' + cuenta.ventana + ' tokens' : contadas(elegidos.length, 'fragmento', 'fragmentos'), cuenta && cuenta.total > cuenta.ventana ? 'mal' : ''),
        !dijo ? casilla('4 · Respuesta', 'No se preguntó al modelo') : inventada ? casilla('4 · Respuesta', 'Cita inventada: ' + inventada, 'mal')
          : casilla('4 · Respuesta', dijo.citas.length ? 'Cita ' + dijo.citas.join(', ') : 'Sin cita', dijo.citas.length ? 'bien' : 'aviso')
      ];
    },
    mcp: function (traza) {
      var m = ultimo(traza, 'mensaje');
      if (!m) return null;
      var fin = comoFue(m.vuelta);
      return [casilla('Cliente', 'El agente'), casilla('En memoria', m.metodo), casilla('Servidor MCP', fin[1], fin[0])];
    },
    agente: function (traza) {
      var pasos = traza.filter(function (t) { return t.tipo === 'paso'; });
      var dijo = ultimo(traza, 'modelo');
      if (!dijo) return null;
      var fin = /"final"/.test(dijo.dice);
      return [
        casilla('Modelo simulado', contadas(traza.filter(function (t) { return t.tipo === 'modelo'; }).length, 'pregunta', 'preguntas')),
        casilla('Herramientas', pasos.length ? contadas(pasos.length, 'uso', 'usos') + ' · ' + pasos[pasos.length - 1].herramienta : 'Ninguna'),
        casilla('Final', fin ? 'Contestó' : 'Sin respuesta final', fin ? 'bien' : 'aviso')
      ];
    }
  };

  function recorrido(flujo, traza) {
    var pasos = RECORRIDOS[flujo] && RECORRIDOS[flujo](traza);
    if (!pasos) return null;
    var lista = nodo('ol', 'flujo', pasos);
    lista.setAttribute('aria-label', 'Recorrido de la última pregunta');
    return lista;
  }

  // ---------- Pestañas ----------

  function respuesta(m) {
    var ver = nodo('details', 'ver', [nodo('summary', null, 'Lo que recibió (' + contadas(m.tokens, 'token', 'tokens') + ')'), nodo('pre', null, m.recibe)]);
    return nodo('div', 'respuesta', [
      nodo('div', 'tarjeta-cab', [nodo('strong', null, 'Respuesta del modelo simulado'), etiqueta('aviso', m.fila ? 'Escrita de antemano · fila ' + m.fila : 'Sin fila para esto')]),
      nodo('p', 'dice', m.dice), ver
    ]);
  }

  function salida(r, flujo, ir) {
    var hijos = [];
    if (r.error) {
      var boton = null;
      if (r.error.linea) {
        boton = nodo('button', 'ir-linea', 'Ir a la línea ' + r.error.linea + ' de ' + r.error.archivo);
        boton.type = 'button';
        boton.addEventListener('click', function () { ir(r.error.archivo, r.error.linea); });
      }
      hijos.push(tarjeta('mal', '✕ El programa se detuvo', '', [rico('p', null, r.error.explicado), boton]));
    }
    var traza = r.traza || [];
    hijos.push(recorrido(flujo, traza));
    if (r.salida) hijos.push(nodo('div', 'consola', [nodo('div', 'programa-cab', 'Lo que mostró el programa'), nodo('pre', null, r.salida.replace(/\n$/, ''))]));
    hijos = hijos.concat(primeras(traza.filter(function (t) { return t.tipo === 'modelo'; }), respuesta)).filter(Boolean);
    return hijos.length ? hijos : [vacio('El programa no mostró nada', 'Usa print() para ver un valor mientras trabajas.')];
  }

  function fragmentos(f) {
    return tabla('«' + f.pregunta + '»', ['Documento', 'BM25', 'Coseno', 'Puntaje', ''], f.filas.map(function (x) {
      return [[nodo('strong', null, x.id), ' ' + x.titulo], coma(x.bm25, 2), coma(x.coseno, 2), nodo('strong', null, coma(x.puntaje, 2)), x.elegido ? etiqueta('bien', '✓ Elegido') : ''];
    }));
  }

  function presupuesto(t) {
    var pasa = t.total > t.ventana;
    function fila(nombre, n, clase) {
      var barra = nodo('progress', clase);
      barra.max = t.ventana;
      barra.value = Math.min(n, t.ventana);
      barra.setAttribute('aria-label', nombre);
      return nodo('div', 'parte', [nodo('span', null, nombre), nodo('strong', null, contadas(n, 'token', 'tokens')), barra]);
    }
    var filas = t.partes.map(function (p) { return fila(p[0], p[1]); });
    if (t.reserva) filas.push(fila('Reserva para la respuesta', t.reserva));
    return nodo('div', 'tarjeta' + (pasa ? ' mal' : ''), [
      nodo('div', 'tarjeta-cab', [nodo('p', 'tarjeta-titulo', 'Presupuesto de la ventana'), etiqueta(pasa ? 'mal' : 'bien', pasa ? '✕ No cabe' : '✓ Cabe')])
    ].concat(filas, fila('Total: ' + t.total + ' de ' + t.ventana, t.total, pasa ? 'faltan' : '')));
  }

  function comoFue(vuelta) {
    if (!vuelta) return ['', 'Sin respuesta'];
    if (vuelta.error) return ['mal', 'error ' + (vuelta.error.code === undefined ? '' : vuelta.error.code)];
    if (vuelta.result && vuelta.result.isError) return ['aviso', 'isError'];
    return ['bien', 'result'];
  }

  function mensaje(m, i) {
    var fin = comoFue(m.vuelta);
    var d = nodo('details', 'mensaje', [
      nodo('summary', null, [nodo('code', null, m.metodo), etiqueta(fin[0], fin[1])]),
      nodo('div', 'ida-vuelta', [
        nodo('div', null, [nodo('span', null, 'Petición del cliente'), nodo('pre', null, bonito(m.ida))]),
        nodo('div', null, [nodo('span', null, 'Respuesta del servidor'), nodo('pre', null, m.vuelta ? bonito(m.vuelta) : 'Ninguna')])
      ])
    ]);
    d.open = i === 0;
    return d;
  }

  function paso(p) {
    return nodo('div', 'tarjeta' + (/^Error/.test(p.observacion) ? ' aviso' : ''), [
      nodo('p', 'tarjeta-titulo', 'Paso ' + p.numero + ' · ' + p.herramienta),
      nodo('pre', 'argumentos', p.argumentos),
      nodo('p', null, [nodo('strong', null, 'Observación: '), p.observacion])
    ]);
  }

  function decision(d) {
    return tarjeta(d.permitida ? 'bien' : 'mal', corto(d.accion, 200), d.permitida ? '✓ Pasa' : '✕ No pasa', d.motivo ? nodo('p', null, corto(d.motivo, 300)) : null);
  }

  function esquema(e) {
    return tarjeta(e.problemas.length ? 'mal' : 'bien', e.problemas.length ? '✕ No cumple el esquema' : '✓ Cumple el esquema', '', [
      nodo('pre', 'argumentos', e.dato),
      e.problemas.length ? nodo('ul', 'problemas', e.problemas.map(function (p) { return nodo('li', null, p); })) : null
    ]);
  }

  function evals(e) {
    var bien = e.filas.filter(function (f) { return f.pasa; }).length;
    return tabla(bien + ' de ' + e.filas.length + ' pasan', ['Caso', 'Criterio', 'Resultado'], e.filas.map(function (f) {
      var cambio = f.antes === null || f.antes === f.pasa ? '' : f.pasa ? ' · mejora' : ' · antes pasaba';
      return [nodo('strong', null, f.caso), f.criterio, etiqueta(f.pasa ? 'bien' : 'mal', (f.pasa ? '✓ Pasa' : '✕ Falla') + cambio)];
    }));
  }

  var PESTANAS = [['fragmentos', 'Fragmentos', fragmentos], ['tokens', 'Tokens', presupuesto], ['esquema', 'Esquema', esquema], ['paso', 'Pasos', paso],
    ['decision', 'Permisos', decision], ['mensaje', 'Mensajes MCP', mensaje], ['evals', 'Evaluaciones', evals]];

  function paneles(traza) {
    return PESTANAS.map(function (p) {
      var suyas = traza.filter(function (t) { return t.tipo === p[0]; });
      return suyas.length ? { nombre: p[1], hijos: primeras(suyas, p[2]) } : null;
    }).filter(Boolean);
  }

  function pasos(r) {
    return r.pasos.map(function (p) {
      return tarjeta(p.ok ? 'bien' : 'mal', (p.ok ? '✓ ' : '✕ ') + p.titulo, '', p.ok ? null : [rico('p', null, p.mensaje), p.ayuda ? rico('p', null, '**Pista:** ' + p.ayuda) : null]);
    });
  }

  function carga(p, total) {
    var barra = nodo('progress', null);
    barra.max = 100;
    if (p < 100) barra.value = p;
    barra.setAttribute('aria-label', 'Descarga de Python');
    return nodo('div', 'carga', [
      nodo('div', 'tarjeta-cab', [nodo('strong', null, p < 100 ? 'Descargando Python' : 'Arrancando Python…'), nodo('span', 'carga-pct', p < 100 ? p + ' %' : '')]),
      barra,
      nodo('p', null, (p < 100 ? coma(total * p / 100, 1) + ' MB de ' + coma(total, 1) + ' MB. ' : '') + 'Es el mismo Python de la ruta de Programación: solo se baja la primera vez. No se descarga ningún modelo de lenguaje. Puedes seguir escribiendo.')
    ]);
  }

  raiz.IaPaneles = { nodo: nodo, etiqueta: etiqueta, tarjeta: tarjeta, vacio: vacio, salida: salida, paneles: paneles, pasos: pasos, carga: carga };
})(window);
