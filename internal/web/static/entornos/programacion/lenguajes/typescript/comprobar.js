// Comprobador de los retos de TypeScript. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { variable: valor }, salida: [línea, …], mensaje: 'si falla' }
//   { tipos: { nombre: 'string' } }              esa variable existe, con su tipo escrito
//   { llama: 'doble(7)', da: 14 }                lo que devuelve una función del alumno
//   { rechaza: "doble('7')", mensaje: '…' }      TypeScript tiene que avisar si se añade esa línea
//   { acepta: "const e: Estado = 'activo';" }    y esta la tiene que dejar pasar
//   { usa: [texto, …], mensaje: '…' }          y «no_usa», lo contrario
// «dice» cambia cómo se nombra una llamada larga en el aviso.
(function (raiz) {
  'use strict';

  var ver = typeof module === 'object' && module.exports ? null : raiz.NexusTypeScript.formatear;
  function mostrar(v) { return typeof v === 'string' ? "'" + v + "'" : ver(v, true, 0); }
  function lineas(texto) {
    var l = texto.split('\n').map(function (x) { return x.replace(/\s+$/, ''); });
    if (l[l.length - 1] === '') l.pop();
    return l;
  }
  function cuando(entradas) {
    var n = Object.keys(entradas || {});
    return n.length ? 'Con ' + n.map(function (k) { return k + ' = ' + mostrar(entradas[k]); }).join(' y ') + ', ' : '';
  }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function igual(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      var x = Object.keys(a), y = Object.keys(b);
      return Array.isArray(a) === Array.isArray(b) && x.length === y.length && x.every(function (k) { return igual(a[k], b[k]); });
    }
    return a === b;
  }
  // El programa sin notas ni textos, para mirar solo lo que se escribió como código.
  function soloCodigo(c) { return c.replace(/\/\*[\s\S]*?\*\/|\/\/.*$|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/gm, ' '); }

  function faltaCrear(nombre) { return 'A tu programa le falta `' + nombre + '`, con ese nombre exacto.'; }

  // El primer motivo por el que un caso no se cumple, o '' si está bien. Si lo que falla es la pantalla, va con
  // «comparar»: el aula pone lo mostrado junto a lo esperado.
  function revisar(caso, r, codigo, prueba, motor) {
    var antes = cuando(caso.entradas), i, n, d;
    if (r.falta) return 'Crea `' + r.falta + '` con su valor en la misma línea, como en el ejemplo.';
    var nombres = Object.keys(caso.tipos || {});
    for (i = 0; i < nombres.length; i++) {
      n = nombres[i]; d = motor.tipoDe(r, n);
      if (!d) return caso.mensaje || 'Falta `' + n + '`. Créala con ese nombre exacto.';
      if (!d.escrito) return caso.mensaje || 'A `' + n + '` le falta decir su tipo, después del nombre: `' + n + ': ' + caso.tipos[n] + '`.';
      if (d.tipo !== caso.tipos[n]) return caso.mensaje || 'El tipo de `' + n + '` tiene que ser `' + caso.tipos[n] + '`, y es `' + d.tipo + '`.';
    }
    if (caso.salida) {
      var salida = lineas(r.texto);
      if (salida.join('\n') !== caso.salida.join('\n')) {
        return caso.mensaje || {
          mensaje: antes + (salida.length ? 'el programa funciona, pero no muestra lo que pide la tarea.' : 'el programa todavía no muestra nada.'),
          comparar: { tuyo: salida.slice(0, 20).join('\n'), esperado: caso.salida.join('\n') }
        };
      }
    }
    if (caso.llama) {
      n = prueba.error && /(?:^|: )(\w+) is not defined|can't find variable: (\w+)/i.exec(prueba.error.original);
      if (n) return faltaCrear(n[1] || n[2]);
      if (prueba.error) return 'Probé `' + (caso.dice || caso.llama) + '`. ' + prueba.error.mensaje;
      if (!igual(prueba.valor, caso.da)) {
        return caso.mensaje || 'Probé `' + (caso.dice || caso.llama) + '`. Devuelve ' + mostrar(prueba.valor) + ' y debería devolver ' + mostrar(caso.da) + '.' +
          (prueba.valor === undefined && !/\breturn\b|=>/.test(soloCodigo(codigo)) ? ' ¿Le falta el `return`?' : '');
      }
    }
    if (caso.rechaza && !motor.alAnadir(codigo, caso.rechaza)) return caso.mensaje || 'TypeScript debería avisar con `' + caso.rechaza + '`, y lo deja pasar. Revisa los tipos.';
    if (caso.acepta) {
      d = motor.alAnadir(codigo, caso.acepta);
      n = d && /^TS(?:2304|2552|2749|2693): Cannot find name '(\w+)'/.exec(d.original);
      if (n) return faltaCrear(n[1]);
      if (d) return caso.mensaje || 'Probé a añadir `' + caso.acepta + '` y no funciona. ' + d.mensaje;
    }
    var limpio = soloCodigo(codigo).replace(/\s+/g, ' ');
    for (i = 0; i < (caso.usa || []).length; i++) if (limpio.indexOf(caso.usa[i]) < 0) return caso.mensaje || 'El resultado está bien, pero falta usar `' + caso.usa[i] + '`.';
    for (i = 0; i < (caso.no_usa || []).length; i++) if (limpio.indexOf(caso.no_usa[i]) >= 0) return caso.mensaje || 'El resultado está bien. Ahora consíguelo sin `' + caso.no_usa[i] + '`.';
    return '';
  }

  // Las filas de un caso en la tabla de pruebas (ver comprobar.js de Programación).
  function fila(caso, r, prueba, motivo) {
    var esperado = [], obtenido = [], titulo = [];
    var datos = cuando(caso.entradas).replace(/, $/, '');
    if (caso.salida) { esperado.push(caso.salida.join('\n')); obtenido.push(lineas(r.texto).join('\n') || '(nada)'); }
    if (caso.llama) {
      titulo.push(caso.dice || caso.llama);
      esperado.push(mostrar(caso.da));
      obtenido.push(!prueba ? '' : prueba.error ? 'Se detuvo con un error' : mostrar(prueba.valor));
    }
    if (caso.tipos) { titulo.push('Tipos de ' + Object.keys(caso.tipos).join(' y ')); esperado.push(Object.keys(caso.tipos).map(function (n) { return n + ': ' + caso.tipos[n]; }).join('\n')); obtenido.push(motivo ? 'no coinciden' : 'coinciden'); }
    if (caso.rechaza) { titulo.push(caso.rechaza); esperado.push('TypeScript avisa'); obtenido.push(motivo ? 'lo deja pasar' : 'avisa'); }
    if (caso.acepta) { titulo.push(caso.acepta); esperado.push('TypeScript lo acepta'); obtenido.push(motivo ? 'avisa' : 'lo acepta'); }
    if (!esperado.length) titulo.push('Cómo está escrito');
    var e = esperado.join('\n');
    if (r.error) obtenido = ['Se detuvo con un error'];
    return { ok: !motivo, caso: limpio([datos].concat(titulo).filter(Boolean).join(': ') || 'Con los datos del enunciado'), esperado: motivo && caso.mensaje && !caso.rechaza && !caso.acepta && motivo.indexOf(e) < 0 ? '' : e, obtenido: obtenido.join('\n') };
  }

  // motor es lo que devuelve fabrica() en motor.js.
  function evaluar(spec, codigo, motor) {
    var casos = (spec && spec.casos) || [];
    var llamadas = casos.filter(function (c) { return c.llama; }).map(function (c) { return c.llama; });
    var base = motor.correr(codigo, null, llamadas);
    var res = { aprobado: false, mensaje: '', detalle: [], salida: lineas(base.texto), linea: null, original: '', preparado: base.preparado };
    if (!base.error && !soloCodigo(codigo).trim()) { res.mensaje = 'Todavía no hay nada que ejecutar. Fíjate en el ejemplo para empezar.'; return res; }
    if (base.error) {
      res.mensaje = base.error.mensaje;
      res.linea = base.error.linea;
      res.original = base.error.original;
      return res;
    }
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    if (/(:|<|\bas) ?any\b/.test(soloCodigo(codigo).replace(/\s+/g, ' '))) { res.mensaje = 'Con `any`, TypeScript deja de revisar ese dato. Pon su tipo de verdad.'; return res; }
    var k = 0;
    for (var i = 0; i < casos.length; i++) {
      // Tras un fallo solo se siguen probando los casos que no vuelven a ejecutar el programa.
      if (res.mensaje && casos[i].entradas) { if (casos[i].llama) k++; res.detalle.push({ ok: null, caso: cuando(casos[i].entradas).replace(/, $/, ''), esperado: '', obtenido: '' }); continue; }
      var r = casos[i].entradas ? motor.correr(codigo, casos[i].entradas) : base;
      var prueba = casos[i].llama ? base.pruebas[k++] : null;
      var motivo = r.error ? cuando(casos[i].entradas) + 'el programa se detiene. ' + r.error.mensaje : revisar(casos[i], r, codigo, prueba, motor);
      res.detalle.push(fila(casos[i], r, prueba, motivo && (motivo.mensaje || motivo)));
      if (motivo && !res.mensaje) { res.mensaje = mayuscula(motivo.mensaje || motivo); res.comparar = motivo.comparar || null; }
    }
    if (res.mensaje) return res;
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse: TypeScript lo revisa antes.';
  function limpio(s) { return s.replace(/`` ` ``/g, '«\u0060»').replace(/`([^`]*)`/g, '$1'); }

  function ejecutar(codigo) {
    var r = raiz.NexusTypeScript.correr(codigo);
    return {
      salida: r.preparado || !r.error ? lineas(r.texto) : [SIN_EMPEZAR],
      error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: r.error.original } : null
    };
  }
  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusTypeScript);
    r.mensaje = limpio(r.mensaje);
    if (!r.preparado) r.salida = [SIN_EMPEZAR];
    return r;
  }

  // El primer aviso de tipos mientras se escribe, o null.
  function revisarTipos(codigo) {
    var a = raiz.NexusTypeScript.revisar(codigo);
    return a ? { linea: a.linea, mensaje: limpio(a.mensaje) } : null;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar, conFormato: function (f) { ver = f; } };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).ts = { ejecutar: ejecutar, comprobar: comprobar, revisar: revisarTipos };
})(typeof self !== 'undefined' ? self : this);
