// Comprobador de los retos de ensamblador. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con datos (internal/contenido):
//   { casos: [{ entradas: { a1: 500 }, registros: { a0: 380 }, mensaje: 'si falla',
//       datos: { lista: [1, 2] }, memoria: { lista: [2, 4] }, texto: 'Hola\n', llama: 'doble' }],
//     usa: [{ texto: '0b', veces: 1, mensaje }], no_usa: [{ texto: 'mul', mensaje }],
//     maquina: 'mensaje si alguna línea no está escrita como número (.word)' }
// «entradas» son los registros que ya traen un valor al empezar, y «datos», los valores con que empieza la
// memoria. «memoria» es cómo tiene que quedar y «texto», lo que el programa muestra. Con «llama» se prueba solo
// esa función, y además tiene que devolver la pila y los registros s como estaban.
(function (raiz) {
  'use strict';

  function lista(registros) {
    return Object.keys(registros).map(function (n) { return '`' + n + '` = ' + registros[n]; }).join(' y ');
  }
  function opciones(caso) { return { datos: caso.datos, llama: caso.llama }; }
  function ver(v) { return Array.isArray(v) ? v.join(', ') : '«' + v.replace(/\n$/, '').replace(/\n/g, ' / ') + '»'; }
  function cuando(c) {
    var partes = [];
    if (c.entradas) partes.push(lista(c.entradas));
    Object.keys(c.datos || {}).forEach(function (n) { partes.push('`' + n + '` = ' + ver(c.datos[n])); });
    if (c.llama) return 'al llamar a `' + c.llama + '`' + (partes.length ? ' con ' + partes.join(' y ') : '') + ', ';
    return partes.length ? 'si al empezar ' + partes.join(' y ') + ', ' : '';
  }
  // El primer motivo por el que un caso no se cumple, o ''.
  function revisar(c, r) {
    var i, n, nombres = Object.keys(c.registros || {});
    for (i = 0; i < nombres.length; i++) {
      n = nombres[i];
      if (r.registros[n] !== c.registros[n]) {
        return c.mensaje || cuando(c) + 'al terminar `' + n + '` vale ' + r.registros[n] + ' y debería valer ' + c.registros[n] + '.';
      }
    }
    nombres = Object.keys(c.memoria || {});
    for (i = 0; i < nombres.length; i++) {
      n = nombres[i];
      if (!Object.prototype.hasOwnProperty.call(r.datos, n)) return 'Falta la etiqueta `' + n + ':` en la zona de datos.';
      var hay = r.datos[n];
      if (Array.isArray(hay) !== Array.isArray(c.memoria[n])) return '`' + n + '` tiene que guardar ' + (Array.isArray(hay) ? 'un texto: usa `.asciz`.' : 'números: usa `.word`.');
      if (String(hay) !== String(c.memoria[n])) {
        return c.mensaje || cuando(c) + 'al terminar `' + n + '` guarda ' + (hay.length ? ver(hay) : 'nada') + ' y debería guardar ' + ver(c.memoria[n]) + '.';
      }
    }
    if (c.texto !== undefined && r.texto !== c.texto) {
      return c.mensaje || cuando(c) + (!r.texto ? 'el programa no muestra nada y debería mostrar ' + ver(c.texto) + '.'
        : r.texto.trim() === c.texto.trim() ? 'el texto está bien, pero ' + (/\n$/.test(c.texto) ? 'falta el cambio de línea del final, `\\n`.' : 'sobran espacios o cambios de línea.')
          : 'el programa muestra ' + ver(r.texto.replace(/[^\x20-\x7e\n]/g, '·')) + ' y debería mostrar ' + ver(c.texto) + '.');
    }
    if (!r.salio && r.registros.sp !== r.pila) {
      return cuando(c) + 'la pila no quedó como estaba: `sp` termina ' + Math.abs(r.pila - r.registros.sp) + ' bytes ' + (r.registros.sp < r.pila ? 'más abajo' : 'más arriba') + '. Lo que se le quita a `sp` al entrar hay que devolverlo antes de `ret`.';
    }
    if (c.llama) {
      for (i = 0; i < 12; i++) {
        var q = 's' + i;
        if (r.registros[q] !== 7000 + (i < 2 ? 8 + i : 16 + i)) return '`' + c.llama + '` cambia el registro `' + q + '`, y quien la llama espera encontrarlo igual. Guárdalo en la pila al entrar y recupéralo antes de `ret`.';
      }
    }
    return '';
  }

  // La fila de un caso en la tabla de pruebas (ver comprobar.js de Programación).
  function fila(c, r, motivo) {
    var titulo = cuando(c).replace(/, $/, '');
    var esperado = [], obtenido = [];
    Object.keys(c.registros || {}).forEach(function (n) { esperado.push(n + ' = ' + c.registros[n]); obtenido.push(n + ' = ' + r.registros[n]); });
    Object.keys(c.memoria || {}).forEach(function (n) {
      esperado.push(n + ' = ' + ver(c.memoria[n]));
      obtenido.push(n + ' = ' + (r.datos[n] === undefined ? 'no existe' : ver(r.datos[n])));
    });
    if (c.texto !== undefined) { esperado.push(ver(c.texto)); obtenido.push(r.texto ? ver(r.texto.replace(/[^\x20-\x7e\n]/g, '·')) : '(nada)'); }
    var igual = esperado.join() === obtenido.join();
    if (r.error) obtenido = ['Se detuvo con un error'];
    else if (motivo && igual) { esperado.push('la pila y los registros s, igual que al entrar'); obtenido.push('cambiaron'); }
    var e = esperado.join('\n');
    return { ok: !motivo, caso: titulo ? mayuscula(titulo).replace(/`/g, '') : 'Con los datos del enunciado', esperado: motivo && c.mensaje && motivo.indexOf(e) < 0 ? '' : e, obtenido: obtenido.join('\n') };
  }

  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Lo que se enseña en la terminal: cada línea con su número y cómo quedan los registros.
  function informe(r, entradas, hex) {
    var salida = [];
    if (r.texto) salida = ['Pantalla'].concat(r.texto.replace(/\n$/, '').split('\n').map(function (l) { return '  ' + l.replace(/[^\x20-\x7e]/g, '·'); }), '');
    if (entradas && Object.keys(entradas).length) {
      salida.push('Al empezar: ' + lista(entradas).replace(/`/g, '').replace(' y ', ', '), '');
    }
    if (!r.programa.length) return salida.concat('El programa no tiene instrucciones.');
    salida.push('Lenguaje máquina');
    var linea = 0;
    r.programa.forEach(function (p) {
      salida.push('  ' + hex(p.codigo) + (p.linea === linea ? '' : '   ' + p.texto));
      linea = p.linea;
    });
    salida.push('', 'Registros al terminar');
    salida = salida.concat(r.usados.map(function (n) { return '  ' + n + ' = ' + r.registros[n]; }));
    var datos = r.nombres.map(function (d) {
      var v = r.datos[d.nombre];
      return '  ' + d.nombre + ' = ' + (Array.isArray(v) ? v.slice(0, 20).join(', ') + (v.length > 20 ? '…' : '') : '"' + v.replace(/\n/g, '\\n') + '"');
    });
    return datos.length ? salida.concat('', 'Datos al terminar', datos) : salida;
  }

  function evaluar(spec, codigo, correr) {
    var casos = (spec && spec.casos) || [];
    var primera = casos.length ? casos[0].entradas : null;
    var base = correr(codigo, primera, casos.length ? opciones(casos[0]) : {});
    var res = { aprobado: false, mensaje: '', linea: null, base: base, pasos: [], detalle: [] };
    function no(mensaje, linea) { res.mensaje = mayuscula(mensaje); res.linea = linea || null; res.pasos = []; return res; }
    if (base.error) return no(base.error.mensaje, base.error.linea);
    if (!casos.length) return no('Este reto no tiene comprobación.');
    if (!base.programa.length) return no('Todavía no hay ninguna instrucción. Escribe la primera.');
    if (spec.maquina) {
      for (var j = 0; j < base.programa.length; j++) {
        if (!base.programa[j].directo) return no(spec.maquina, base.programa[j].linea);
      }
    }
    for (var i = 0; i < casos.length; i++) {
      var c = casos[i];
      var r = i ? correr(codigo, c.entradas, opciones(c)) : base;
      var motivo = r.error ? cuando(c) + (/^El programa no termina/.test(r.error.mensaje) ? 'e' + r.error.mensaje.slice(1) : 'el programa se detiene. ' + r.error.mensaje) : revisar(c, r);
      res.detalle.push(fila(c, r, motivo));
      if (motivo && !res.mensaje) no(motivo, r.error && r.error.linea); // el aviso es del primero que falla
    }
    if (res.mensaje) return res;
    var limpio = String(codigo).replace(/#.*/g, '').toLowerCase();
    var falta = (spec.usa || []).filter(function (u) { return limpio.split(u.texto).length - 1 < (u.veces || 1); })[0];
    if (falta) return no(falta.mensaje);
    var sobra = (spec.no_usa || []).filter(function (u) { return new RegExp('(^|[^\\w.])' + u.texto + '(?!\\w)').test(limpio); })[0];
    if (sobra) return no(sobra.mensaje);
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    res.pasos = base.pasos;
    return res;
  }

  // Para el panel «Registros»: los que se usaron y siempre la pila.
  function registros(r) {
    return r.usados.filter(function (n) { return n !== 'sp'; }).concat('sp').map(function (n) { return { nombre: n, valor: r.registros[n] }; });
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  function limpiar(s) { return s.replace(/`/g, ''); }
  function primero(spec) { return (spec && spec.casos && spec.casos[0]) || {}; }
  var SIN_EMPEZAR = ['El programa no llegó a ejecutarse.'];

  function ejecutar(codigo, spec) {
    var r = raiz.NexusRiscv.correr(codigo, primero(spec).entradas, opciones(primero(spec)));
    return {
      salida: r.error ? SIN_EMPEZAR : informe(r, primero(spec).entradas, raiz.NexusRiscv.hex),
      error: r.error ? { linea: r.error.linea, mensaje: limpiar(r.error.mensaje), original: '' } : null,
      pasos: r.error ? [] : r.pasos,
      registros: r.error ? [] : registros(r)
    };
  }

  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusRiscv.correr);
    r.mensaje = limpiar(r.mensaje);
    r.salida = r.base.error ? SIN_EMPEZAR : informe(r.base, primero(spec).entradas, raiz.NexusRiscv.hex);
    r.registros = r.base.error ? [] : registros(r.base);
    delete r.base;
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar, informe: informe, opciones: opciones };
  else {
    (raiz.NexusMotores = raiz.NexusMotores || {}).asm = {
      ejecutar: ejecutar, comprobar: comprobar, lateral: raiz.NexusRiscv.codigos
    };
  }
})(typeof self !== 'undefined' ? self : this);
