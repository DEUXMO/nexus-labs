// Lo que se ve en el panel de resultado del aula de QA: pruebas, comprobación en pasos, cobertura, cambios y propiedades.
// Solo pinta: los datos vienen de comprobar.js. Todo entra como texto, nunca como HTML.
(function (raiz) {
  'use strict';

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
      if (/^`.+`$/.test(t)) return nodo('code', null, t.slice(1, -1));
      return t;
    }));
  }

  function etiqueta(tipo, texto) { return nodo('span', 'pastilla' + (tipo ? ' ' + tipo : ''), texto); }
  function coma(n, decimales) { return Number(n).toFixed(decimales).replace('.', ','); }
  function segundos(n) { return coma(n, 2) + ' s'; }
  function porciento(bien, total) { return total ? Math.floor(bien * 100 / total) : 100; }
  function cuenta(pruebas, estado) { return pruebas.filter(function (p) { return p.estado === estado; }).length; }
  function contadas(n, una, varias) { return n + ' ' + (n === 1 ? una : varias); }

  function tarjeta(tipo, titulo, mas, hijos) {
    var t = nodo('div', 'tarjeta ' + tipo, [nodo('div', 'tarjeta-cab', [nodo('p', 'tarjeta-titulo', titulo), mas ? etiqueta(tipo, mas) : null])]);
    [].concat(hijos || []).forEach(function (h) { if (h) t.append(h); });
    return t;
  }

  // ---------- Pruebas ----------

  function botonLinea(archivo, linea, ir) {
    var b = nodo('button', 'ir-linea', 'Ir a la línea ' + linea + ' de ' + archivo);
    b.type = 'button';
    b.addEventListener('click', function () { ir(archivo, linea); });
    return b;
  }

  function detalleFallo(p, ir) {
    var caja = nodo('div', 'fallo', nodo('pre', 'fallo-texto', p.tipo + (p.mensaje ? ': ' + p.mensaje : '')));
    if (p.esperado !== undefined) {
      caja.append(nodo('div', 'comparar', [
        nodo('div', 'esperado', [nodo('span', null, 'Esperado en tu prueba'), nodo('strong', null, p.esperado)]),
        nodo('div', 'obtenido', [nodo('span', null, 'Obtenido del programa'), nodo('strong', null, p.obtenido)])
      ]));
    }
    if (p.explicado) caja.append(rico('p', null, p.explicado));
    if (p.salida) caja.append(nodo('pre', 'fallo-salida', p.salida));
    if (p.linea) caja.append(botonLinea(p.archivo, p.linea, ir));
    return caja;
  }

  function filaPrueba(p, abierta, ir) {
    var nombre = nodo('span', 'prueba-nombre', p.nombre);
    if (p.estado === 'pasa') return nodo('div', 'prueba pasa', [etiqueta('bien', '✓ Pasa'), nombre, nodo('span', 'prueba-dato', segundos(p.segundos))]);
    if (p.estado === 'saltada') return nodo('div', 'prueba', [etiqueta('', '– Saltada'), nombre]);
    var d = nodo('details', 'prueba falla', [
      nodo('summary', null, [etiqueta('mal', '✕ Falla'), nombre, nodo('span', 'prueba-dato', p.linea ? 'línea ' + p.linea : '')]),
      detalleFallo(p, ir)
    ]);
    d.open = abierta;
    return d;
  }

  function listaPruebas(pruebas, ir) {
    var primera = true;
    return nodo('div', 'pruebas', pruebas.map(function (p) {
      var abierta = p.estado === 'falla' && primera;
      if (abierta) primera = false;
      return filaPrueba(p, abierta, ir);
    }));
  }

  // ---------- Comprobar: paso a paso ----------

  function diferencia(d) {
    return nodo('div', 'dif', [
      nodo('div', 'dif-cab', [nodo('span', null, d.archivo + ' (copia defectuosa)'), nodo('span', null, 'línea ' + d.linea)]),
      nodo('pre', 'dif-antes', '- ' + d.antes),
      nodo('pre', 'dif-despues', '+ ' + d.despues)
    ]);
  }

  function pasos(r) {
    return r.pasos.map(function (p, i) {
      var tipo = p.ok ? 'bien' : p.falsoVerde ? 'aviso' : 'mal';
      var hijos = [];
      if (p.dif) {
        hijos.push(nodo('p', null, 'Cambiamos una sola cosa en una copia de ' + p.dif.archivo + '. Tus pruebas siguieron pasando:'));
        hijos.push(diferencia(p.dif));
        hijos.push(nodo('p', null, [nodo('strong', null, 'Qué falta: '), rico('span', null, p.falta)]));
      } else hijos.push(rico('p', null, p.mensaje));
      if (p.defectos) {
        hijos.push(nodo('ul', 'defectos', p.defectos.map(function (d) {
          return nodo('li', null, [nodo('strong', null, '✓ ' + d.nombre), nodo('span', null, d.texto)]);
        })));
      }
      return tarjeta(tipo, (p.ok ? '✓' : p.falsoVerde ? '⚠' : '✕') + ' Paso ' + (i + 1) + ' · ' + p.titulo, p.etiqueta, hijos);
    });
  }

  // ---------- Cobertura ----------

  function medidor(titulo, bien, total, unidad, clase) {
    var barra = nodo('progress', clase);
    barra.max = total || 1;
    barra.value = total ? bien : 1;
    barra.setAttribute('aria-label', titulo);
    return nodo('div', 'medida', [nodo('span', null, titulo), nodo('strong', null, porciento(bien, total) + ' %'), barra, nodo('span', null, total ? bien + ' de ' + total + ' ' + unidad : 'Este programa no tiene ramas')]);
  }

  // Las líneas del programa con su marca: ✓ probada, ◐ solo un camino, ✕ sin ejecutar.
  function lineasCubiertas(c, codigo, colorear) {
    var marcas = {};
    c.ejecutadas.forEach(function (n) { marcas[n] = ['bien', '✓', 'Probada']; });
    c.ramas_faltan.forEach(function (x) { if (marcas[x[0]]) marcas[x[0]] = ['aviso', '◐', 'Falta un camino']; });
    c.faltan.forEach(function (n) { marcas[n] = ['mal', '✕', 'Sin ejecutar']; });
    return nodo('ol', 'lineas', colorear(c.archivo, codigo.replace(/\n$/, '')).map(function (piezas, i) {
      var m = marcas[i + 1];
      var fila = nodo('li', m ? m[0] : null, [
        nodo('span', 'linea-n', String(i + 1)),
        nodo('span', 'linea-marca', m ? m[1] : ''),
        nodo('code', null, piezas),
        m && m[0] !== 'bien' ? etiqueta(m[0], m[2]) : null
      ]);
      if (m) fila.querySelector('.linea-marca').setAttribute('aria-label', m[2]);
      return fila;
    }));
  }

  function pendiente(c) {
    var x = [];
    if (c.faltan.length) x.push((c.faltan.length === 1 ? 'Línea ' : 'Líneas ') + c.faltan.join(', '));
    if (c.ramas_faltan.length) x.push('un camino de la línea ' + c.ramas_faltan.map(function (r) { return r[0]; }).filter(function (n, i, t) { return t.indexOf(n) === i; }).join(', '));
    return x.length ? x.join(' y ') : 'Nada';
  }

  function cobertura(r, archivos, colorear) {
    if (!r.cobertura.length) return [tarjeta('aviso', '⚠ No hay nada que medir', '', nodo('p', null, 'Ninguna prueba llegó a usar el programa. Impórtalo y llama a su función.'))];
    var hijos = [];
    r.cobertura.forEach(function (c) {
      hijos.push(nodo('div', 'medidas', [medidor('Líneas probadas', c.lineas_ok, c.lineas, 'líneas', 'lineas-ok'), medidor('Ramas probadas', c.ramas_ok, c.ramas, 'ramas', c.ramas_ok < c.ramas ? 'faltan' : 'lineas-ok')]));
      hijos.push(nodo('div', 'programa', [nodo('p', 'programa-cab', c.archivo), lineasCubiertas(c, archivos[c.archivo] || '', colorear)]));
    });
    hijos.push(nodo('p', 'leyenda', '✓ Probada   ◐ Falta un camino   ✕ Sin ejecutar'));
    var tabla = nodo('table', 'tabla', nodo('caption', null, 'Cobertura por archivo de Python'));
    var cab = tabla.createTHead().insertRow();
    ['Archivo', 'Líneas', 'Ramas', 'Pendiente'].forEach(function (t) { var th = nodo('th', null, t); th.scope = 'col'; cab.append(th); });
    var cuerpo = tabla.createTBody();
    r.cobertura.forEach(function (c) {
      var f = cuerpo.insertRow();
      [c.archivo, c.lineas_ok + ' / ' + c.lineas, c.ramas_ok + ' / ' + c.ramas, pendiente(c)].forEach(function (t) { f.append(nodo('td', null, t)); });
    });
    hijos.push(nodo('div', 'tabla-caja', tabla));
    hijos.push(nodo('div', 'nota', [nodo('strong', null, 'Recuerda: '), 'un 100 % no significa que el programa no tenga errores. Solo dice que cada línea y cada rama se ejecutó. Se mide solo Python.']));
    return hijos;
  }

  // ---------- Mutación y propiedades ----------

  function mutacion(r, ir) {
    return [nodo('p', null, 'Cada tarjeta es un solo cambio en el programa. Si tus pruebas fallan con él, lo detectaron.')].concat(r.mutacion.map(function (m) {
      var t = tarjeta(m.detectado ? 'bien' : 'mal', '', '', [
        nodo('p', null, 'Línea ' + m.linea + ' · ' + (m.detectado ? 'Lo atrapó ' + m.prueba + '.' : 'Ninguna prueba falló. Añade un caso que lo note.')),
        m.detectado ? null : botonLinea(m.archivo, m.linea, ir)
      ]);
      t.firstChild.replaceChildren(nodo('code', 'cambio', m.antes + ' → ' + m.despues), etiqueta(m.detectado ? 'bien' : 'mal', m.detectado ? '✓ Detectado' : '✕ Se escapó'));
      return t;
    }));
  }

  function propiedades(r) {
    return [nodo('p', null, 'El generador usa siempre la semilla 42: los mismos casos cada vez, aquí y en otro equipo.')].concat(r.propiedades.map(function (p) {
      return tarjeta(p.cumple ? 'bien' : 'mal', (p.cumple ? '✓ ' : '✕ ') + p.nombre, contadas(p.casos, 'caso', 'casos'),
        nodo('p', null, p.cumple ? 'La regla se cumplió en todos los casos.' : 'Un caso rompió la regla. Mira cuál en la pestaña Pruebas.'));
    }));
  }

  // ---------- Errores y estados sin resultado ----------

  function errorEscritura(e, ir) {
    var de = /^(SyntaxError|IndentationError|TabError)$/.test(e.tipo);
    var marca = e.texto && e.columna > 0 ? '\n' + e.texto + '\n' + ' '.repeat(e.columna - 1) + '^' : '';
    return tarjeta('mal', (de ? 'Error de escritura' : 'El programa no arrancó') + (e.archivo ? ' en ' + e.archivo : '') + (e.linea ? ' (línea ' + e.linea + ')' : ''), '', [
      rico('p', null, e.explicado),
      nodo('pre', 'fallo-texto', e.tipo + ': ' + e.mensaje + marca),
      nodo('p', null, 'No se borró nada de tu código. Corrígelo y vuelve a ejecutar.'),
      e.linea ? botonLinea(e.archivo, e.linea, ir) : null
    ]);
  }

  function vacio(titulo, texto) { return nodo('div', 'vacio', [nodo('strong', null, titulo), nodo('p', null, texto)]); }

  function sinPruebas() {
    return tarjeta('aviso', '⚠ No se encontró ninguna prueba', '0 pruebas', nodo('p', null, ['El archivo tiene que empezar por ', nodo('code', null, 'test_'), ' y cada función por ', nodo('code', null, 'def test_'), '. Revisa los nombres.']));
  }

  function carga(p, pesos) {
    var total = pesos.python + pesos.paquetes;
    var barra = nodo('progress', 'lineas-ok');
    barra.max = 100;
    if (p < 100) barra.value = p;
    barra.setAttribute('aria-label', 'Descarga de Python y pytest');
    return nodo('div', 'carga', [
      nodo('div', 'tarjeta-cab', [nodo('strong', null, p < 100 ? 'Descargando Python, pytest 9.2 y coverage 7.18' : 'Arrancando pytest…'), nodo('span', 'carga-pct', p < 100 ? p + ' %' : '')]),
      barra,
      nodo('p', null, (p < 100 ? coma(total * p / 100, 1) + ' MB de ' + coma(total, 1) + ' MB. ' : '') + 'Solo ocurre la primera vez; después queda guardado en tu navegador. Puedes seguir escribiendo.')
    ]);
  }

  function resumen(r) {
    var bien = cuenta(r.pruebas, 'pasa');
    var mal = cuenta(r.pruebas, 'falla');
    return contadas(bien, 'pasa', 'pasan') + (mal ? ', ' + contadas(mal, 'falla', 'fallan') : '');
  }

  raiz.QaResultado = {
    nodo: nodo, etiqueta: etiqueta, tarjeta: tarjeta, segundos: segundos, contadas: contadas, cuenta: cuenta, resumen: resumen,
    listaPruebas: listaPruebas, pasos: pasos, cobertura: cobertura, mutacion: mutacion, propiedades: propiedades,
    errorEscritura: errorEscritura, vacio: vacio, sinPruebas: sinPruebas, carga: carga
  };
})(window);
