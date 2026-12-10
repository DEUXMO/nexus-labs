// Comprobador de retos de Programación. Es la MISMA pieza en el navegador (dentro del trabajador
// del entorno) y en las pruebas automáticas (Node): lo que se prueba es lo que ve el alumno.
//
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { var: valor }, variables: { var: valor }, tipos: { var: 'texto'|'entero'|'decimal'|'numero'|'booleano' },
//     muestra: [texto | {py, js}], no_muestra: [...], mayusculas_da_igual: bool, mensaje: 'si falla',
//     ayuda: 'se añade al motivo', ocultar_esperado: bool }
// Sin «mensaje», si una variable no vale lo esperado se dice cuánto vale y cuánto debería valer
// (salvo con «ocultar_esperado», en los retos de predecir un resultado).
// «entradas» cambia el valor inicial de esas variables en el código del alumno, para comprobar que
// el programa funciona con otros datos y no solo con los del enunciado.
// Los nombres de variable se escriben como en Python; «nombres» da el equivalente en JavaScript
// ({ es_mayor: 'esMayor' }) o en cada lenguaje ({ x: { py: 'x', js: 'equis' } }).
(function (raiz) {
  'use strict';

  function nombreEn(spec, nombre, lang) {
    var n = (spec.nombres || {})[nombre];
    if (!n) return nombre;
    if (typeof n === 'string') return lang === 'js' ? n : nombre;
    return n[lang] || nombre;
  }

  function literal(v, lang) {
    if (v === true) return lang === 'py' ? 'True' : 'true';
    if (v === false) return lang === 'py' ? 'False' : 'false';
    if (v === null) return lang === 'py' ? 'None' : 'null';
    return JSON.stringify(v);
  }

  function escaparRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // Cambia el valor de la PRIMERA asignación de cada variable de entrada (al principio de una línea).
  function sustituir(codigo, lang, entradas, spec) {
    var lineas = codigo.split('\n');
    Object.keys(entradas || {}).forEach(function (clave) {
      var n = escaparRegex(nombreEn(spec, clave, lang));
      var re = lang === 'py'
        ? new RegExp('^(' + n + '\\s*=\\s*)(?!=).*$')
        : new RegExp('^((?:let|const|var)\\s+' + n + '\\s*=\\s*)[^;]*(;?.*)$');
      for (var i = 0; i < lineas.length; i++) {
        var m = lineas[i].match(re);
        if (m) {
          var resto = lang === 'py' ? '' : (m[2] || '');
          // En JavaScript se conserva lo que haya después del valor (por ejemplo, un comentario tras el «;»).
          lineas[i] = m[1] + literal(entradas[clave], lang) + (lang === 'py' ? '' : (resto.charAt(0) === ';' ? resto : ';' + resto));
          return;
        }
      }
    });
    return lineas.join('\n');
  }

  function igual(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
    return JSON.stringify(a) === JSON.stringify(b);
  }

  // Un valor tal como lo escribiría el alumno en su lenguaje («True», "hola", 3.5).
  function mostrar(v, lang) {
    if (v === undefined) return lang === 'py' ? 'None' : 'undefined';
    return literal(v, lang);
  }

  function textoDe(v, lang) {
    if (v && typeof v === 'object' && !Array.isArray(v)) return v[lang];
    return String(v);
  }

  function tipoCorrecto(esperado, real, lang) {
    if (lang === 'js' && real === 'numero') return esperado === 'numero' || esperado === 'entero' || esperado === 'decimal';
    return esperado === real;
  }

  var NOMBRE_TIPO = { texto: 'texto', entero: 'número entero', decimal: 'número con decimales', numero: 'número', booleano: 'verdadero/falso', lista: 'lista', diccionario: 'diccionario', nada: 'vacío (None)' };

  // Revisa un caso ya ejecutado. Devuelve '' si está bien o el motivo si falla.
  function revisarCaso(caso, r, lang, spec) {
    if (r.error) return faltaCrear(caso, r.error, lang, spec) || explicarError(r.error, lang);
    var salida = (r.salida || []).join('\n');
    var comparar = caso.mayusculas_da_igual ? salida.toLowerCase() : salida;
    var tipos = caso.tipos || {};
    for (var t in tipos) {
      var nt = nombreEn(spec, t, lang);
      if (!(nt in r.tipos)) return 'Falta la variable ' + nt + '.';
      if (!tipoCorrecto(tipos[t], r.tipos[nt], lang)) {
        return caso.mensaje || (nt + ' debería ser ' + NOMBRE_TIPO[tipos[t]] + ' y es ' + (NOMBRE_TIPO[r.tipos[nt]] || r.tipos[nt]) + '.');
      }
    }
    var vars = caso.variables || {};
    for (var clave in vars) {
      var n = nombreEn(spec, clave, lang);
      if (!(n in r.vars)) return 'Falta la variable ' + n + '.';
      if (!igual(r.vars[n], vars[clave])) {
        if (caso.mensaje) return caso.mensaje;
        return (caso.ocultar_esperado
          ? n + ' no tiene el valor correcto.'
          : n + ' vale ' + mostrar(r.vars[n], lang) + ' y debería valer ' + mostrar(vars[clave], lang) + '.') +
          (caso.ayuda ? ' ' + caso.ayuda : '');
      }
    }
    var muestra = caso.muestra || [];
    for (var i = 0; i < muestra.length; i++) {
      var m = textoDe(muestra[i], lang);
      if (caso.mayusculas_da_igual) m = m.toLowerCase();
      if (comparar.indexOf(m) < 0) {
        return caso.mensaje || ('Tu programa no muestra «' + textoDe(muestra[i], lang) + '».' + (caso.ayuda ? ' ' + caso.ayuda : ''));
      }
    }
    var nada = caso.no_muestra || [];
    for (var j = 0; j < nada.length; j++) {
      var x = textoDe(nada[j], lang);
      if (caso.mayusculas_da_igual) x = x.toLowerCase();
      if (comparar.indexOf(x) >= 0) return caso.mensaje || ('Tu programa muestra «' + textoDe(nada[j], lang) + '» y no debería.');
    }
    return '';
  }

  // Si el programa se detuvo porque usa una variable que el reto pide crear y aún no existe,
  // se dice eso en vez de sugerir comillas.
  function faltaCrear(caso, e, lang, spec) {
    var m = (e.mensaje || '').match(lang === 'py' ? /name '([^']+)' is not defined/ : /^(\S+) is not defined/);
    if (!m || (e.tipo !== 'NameError' && e.tipo !== 'ReferenceError')) return '';
    var pedidas = Object.keys(caso.variables || {}).concat(Object.keys(caso.tipos || {}))
      .map(function (k) { return nombreEn(spec, k, lang); });
    if (pedidas.indexOf(m[1]) < 0) return '';
    return 'Todavía no creaste la variable ' + m[1] + (e.linea ? ': la línea ' + e.linea + ' la usa' : '') +
      ', pero no existe. Créala antes de esa línea.';
  }

  function describirEntradas(caso, lang, spec) {
    var e = caso.entradas || {};
    var partes = Object.keys(e).map(function (k) { return nombreEn(spec, k, lang) + ' = ' + literal(e[k], lang); });
    return partes.length ? 'Con ' + partes.join(', ') : 'Con los datos del enunciado';
  }

  // Ejecuta todos los casos con la función «ejecutar» que da cada sitio (trabajador o Node):
  //   ejecutar(codigo, lang, nombresALeer) -> Promise<{ salida: [], vars: {}, tipos: {}, error: null | {...} }>
  function evaluar(spec, codigo, lang, ejecutar) {
    var casos = spec.casos || [];
    var detalle = [];
    var primeraSalida = null; // lo que mostró el programa con los datos del enunciado
    var i = 0;
    function siguiente() {
      if (i >= casos.length) {
        return { aprobado: true, mensaje: spec.exito || '¡Reto superado!', detalle: detalle, salida: primeraSalida || [] };
      }
      var caso = casos[i++];
      var leer = Object.keys(caso.variables || {}).concat(Object.keys(caso.tipos || {}))
        .map(function (k) { return nombreEn(spec, k, lang); });
      var programa = sustituir(codigo, lang, caso.entradas, spec);
      return Promise.resolve(ejecutar(programa, lang, leer)).then(function (r) {
        if (primeraSalida === null) primeraSalida = r.salida || [];
        var motivo = revisarCaso(caso, r, lang, spec);
        var cuando = describirEntradas(caso, lang, spec);
        detalle.push({ ok: !motivo, texto: cuando + (motivo ? ': ' + motivo : ': bien.') });
        if (motivo) {
          return {
            aprobado: false, mensaje: motivo, cuando: cuando, detalle: detalle, salida: r.salida || [],
            linea: r.error ? r.error.linea : null,
            original: r.error ? r.error.tipo + ': ' + r.error.mensaje : ''
          };
        }
        return siguiente();
      });
    }
    return Promise.resolve().then(siguiente);
  }

  // Traduce los errores de Python y JavaScript a una explicación para alguien que empieza.
  function explicarError(e, lang) {
    var py = lang === 'py';
    var donde = e.linea ? ' (línea ' + e.linea + ')' : '';
    var msg = e.mensaje || '';
    var m;
    if (e.tipo === 'Tiempo') {
      return 'Tu programa tardó demasiado y se detuvo. Suele pasar con un bucle que nunca termina: revisa que su condición llegue a cumplirse.';
    }
    if ((e.tipo === 'NameError' && (m = msg.match(/name '([^']+)' is not defined/))) ||
        (e.tipo === 'ReferenceError' && (m = msg.match(/^(\S+) is not defined/)))) {
      return (py ? 'Python' : 'JavaScript') + ' buscó algo llamado ' + m[1] + donde + ' y no lo encontró. ' +
        'Si querías mostrar ese texto, ponlo entre comillas: "' + m[1] + '". Si es una variable, revisa que esté escrita igual que donde la creaste.';
    }
    if (e.tipo === 'ReferenceError' && (m = msg.match(/Cannot access '([^']+)' before initialization/))) {
      return 'Usaste ' + m[1] + donde + ' antes de crearla. El programa se lee de arriba abajo: pon la línea que crea ' +
        m[1] + ' más arriba.';
    }
    if (e.tipo === 'IndentationError' || e.tipo === 'TabError') {
      return 'La sangría no está bien' + donde + '. Dentro de un if, else o bucle, las líneas van 4 espacios a la derecha, todas iguales.';
    }
    if (e.tipo === 'SyntaxError') {
      if (/unterminated string|Unterminated string|Invalid or unexpected token/.test(msg)) {
        return 'Hay un texto sin cerrar' + donde + ': cada texto empieza y termina con comillas.';
      }
      if (/expected ':'/.test(msg)) return 'Falta el signo de dos puntos (:) al final de la línea' + donde + '.';
      if (/never closed|was never closed|missing \) after|Unexpected end of input/.test(msg)) {
        return 'Falta cerrar un paréntesis o una llave' + donde + '.';
      }
      if (/Identifier '([^']+)' has already been declared/.test(msg)) {
        return 'Esa variable ya existe' + donde + '. Para cambiar su valor, escribe solo su nombre, sin let ni const delante.';
      }
      return 'Hay algo mal escrito' + donde + '. Revisa comillas, paréntesis y que cada instrucción esté completa.';
    }
    if (e.tipo === 'TypeError') {
      if (/can only concatenate str|unsupported operand type\(s\) for \+: 'int' and 'str'/.test(msg)) {
        return 'Intentaste sumar un texto y un número' + donde + '. Convierte el texto a número con int(...) o el número a texto con str(...).';
      }
      if (/Assignment to constant variable/.test(msg)) {
        return 'Intentaste cambiar una variable creada con const' + donde + '. Si su valor va a cambiar, créala con let.';
      }
      return 'Usaste un dato de un tipo que no sirve para esa operación' + donde + '. Revisa si es texto o número.';
    }
    if (e.tipo === 'ZeroDivisionError') return 'Tu programa intentó dividir entre cero' + donde + '.';
    if (e.tipo === 'ValueError' && /invalid literal for int/.test(msg)) {
      return 'int(...) recibió un texto que no es un número entero' + donde + '.';
    }
    return 'Tu programa se detuvo por un error' + donde + ': ' + (e.tipo || 'Error') + '.';
  }

  var api = { sustituir: sustituir, evaluar: evaluar, explicarError: explicarError, literal: literal };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusComprobar = api;
})(typeof self !== 'undefined' ? self : this);
