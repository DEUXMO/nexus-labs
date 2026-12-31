// Comprobador de retos de Programación. Es la MISMA pieza en el navegador (dentro del trabajador
// del entorno) y en las pruebas automáticas (Node): lo que se prueba es lo que ve el alumno.
//
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { entradas: { var: valor }, variables: { var: valor }, tipos: { var: 'texto'|'entero'|'decimal'|'numero'|'booleano' },
//     muestra: [texto | {py, js}], no_muestra: [...], mayusculas_da_igual: bool, mensaje: 'si falla',
//     ayuda: 'se añade al motivo' (o { py, js }), ocultar_esperado: bool,
//     si_nada: 'qué decir si una llamada devuelve None o undefined' (también en cada llamada) }
// Sin «mensaje», si una variable no vale lo esperado se dice cuánto vale y cuánto debería valer
// (salvo con «ocultar_esperado», en los retos de predecir un resultado).
// «entradas» cambia el valor inicial de esas variables en el código del alumno, para comprobar que
// el programa funciona con otros datos y no solo con los del enunciado.
// «salida»: [línea, …] es lo que el programa debe mostrar, exacto y en orden.
// «llamadas» prueba funciones: [{ funcion: 'area', args: [3, 4], devuelve: 12 }] llama a la función del alumno
// con esos datos. Para pruebas más largas: { expr: {py, js}, antes: {py, js}, texto: 'cómo se describe', devuelve }.
// Si la función no devuelve nada (falta return, o usa print en su lugar), se dice así.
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
    if (v === undefined) return lang === 'py' ? 'None' : 'undefined';
    if (Array.isArray(v)) return '[' + v.map(function (x) { return literal(x, lang); }).join(', ') + ']';
    if (typeof v === 'object') {
      return '{' + Object.keys(v).map(function (k) { return JSON.stringify(k) + ': ' + literal(v[k], lang); }).join(', ') + '}';
    }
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
    if (b === null) return a === null || a === undefined;
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.length === b.length && a.every(function (x, i) { return igual(x, b[i]); });
    }
    // Diccionarios (objetos en JavaScript): mismas claves y mismos valores, en cualquier orden.
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      var ka = Object.keys(a), kb = Object.keys(b);
      return ka.length === kb.length && kb.every(function (k) {
        return Object.prototype.hasOwnProperty.call(a, k) && igual(a[k], b[k]);
      });
    }
    return JSON.stringify(a) === JSON.stringify(b);
  }

  // ---------- Llamadas a funciones ----------

  function enLang(v, lang) { return v && typeof v === 'object' ? (v[lang] || '') : (v || ''); }

  function expresion(ll, lang, spec) {
    if (ll.expr) return enLang(ll.expr, lang);
    return nombreEn(spec, ll.funcion, lang) + '(' + (ll.args || []).map(function (a) { return literal(a, lang); }).join(', ') + ')';
  }

  function describirLlamada(ll, lang, spec) { return ll.texto ? enLang(ll.texto, lang) : expresion(ll, lang, spec); }

  // Código que se añade al final del programa del alumno para hacer las llamadas y guardar lo que devuelven.
  // En JavaScript se guarda en un objeto de la consola, que sobrevive aunque una llamada falle.
  function codigoLlamadas(lls, lang, spec) {
    return lls.map(function (ll, i) {
      var antes = enLang(ll.antes, lang);
      if (lang === 'py') {
        return '__nexus_paso = ' + i + '\n' + (antes ? antes + '\n' : '') + '__nexus_r' + i + ' = ' + expresion(ll, lang, spec);
      }
      return 'console.__n.paso = ' + i + ';\n{\n' + (antes ? antes + '\n' : '') + 'console.__n.r' + i + ' = ' + expresion(ll, lang, spec) + ';\n}';
    }).join('\n');
  }

  function leidoLlamada(r, k) { return r.vars['__nexus_' + k]; }
  function hayLlamada(r, k) { return ('__nexus_' + k) in r.vars; }

  // Revisa las llamadas de un caso. Devuelve '' si todas devolvieron lo esperado.
  function revisarLlamadas(caso, r, lang, spec, lineas) {
    var lls = caso.llamadas || [];
    if (!lls.length) return '';
    if (r.error) {
      if (!hayLlamada(r, 'paso')) return '';
      var ll = lls[leidoLlamada(r, 'paso')] || lls[0];
      var e = r.error;
      var fuera = !e.linea || e.linea > lineas;
      var nombre = ll.funcion ? nombreEn(spec, ll.funcion, lang) : '';
      var m = (e.mensaje || '').match(/name '([^']+)' is not defined|^(\S+) is not defined/);
      if (fuera && m && nombre && (m[1] || m[2]) === nombre) {
        return 'Falta la función ' + nombre + ': créala con ese nombre exacto.';
      }
      var copia = { tipo: e.tipo, mensaje: e.mensaje, linea: fuera ? null : e.linea };
      return 'Al llamar ' + describirLlamada(ll, lang, spec) + ': ' + explicarError(copia, lang);
    }
    for (var i = 0; i < lls.length; i++) {
      var got = leidoLlamada(r, 'r' + i);
      var want = lls[i].devuelve;
      var d = describirLlamada(lls[i], lang, spec);
      var ayuda = enLang(lls[i].ayuda || caso.ayuda, lang);
      ayuda = ayuda ? ' ' + ayuda : '';
      if (want !== null && (got === null || got === undefined)) {
        var siNada = enLang(lls[i].si_nada || caso.si_nada, lang);
        if (siNada) return d + ' ' + siNada;
        // Aquí no se añade la ayuda: habla de la lógica, y el problema aún es que no hay return.
        return d + ' no devolvió nada. ¿Te falta el return? Con ' + (lang === 'py' ? 'print' : 'console.log') + ' el valor se muestra, pero la función no lo devuelve.';
      }
      if (!igual(got, want)) {
        if (enLang(caso.mensaje, lang)) return enLang(caso.mensaje, lang);
        return (caso.ocultar_esperado
          ? d + ' no devolvió lo correcto.'
          : d + ' devolvió ' + mostrar(got, lang) + ' y debería devolver ' + mostrar(want, lang) + '.') + ayuda;
      }
    }
    return '';
  }

  // Un error que salió de otro archivo del programa dice de cuál.
  function enSuArchivo(e, lang) {
    return 'En ' + e.archivo + (e.linea ? ', línea ' + e.linea : '') + ': ' + explicarError({ tipo: e.tipo, mensaje: e.mensaje, linea: null, texto: e.texto }, lang);
  }

  // Un valor tal como lo escribiría el alumno en su lenguaje («True», "hola", 3.5).
  function mostrar(v, lang) {
    if (v === undefined) return lang === 'py' ? 'None' : 'undefined';
    if (v && v.__nexus_funcion) return 'una función';
    if (typeof v === 'number' && isNaN(v)) return 'NaN («no es un número»)';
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
  function revisarCaso(caso, r, lang, spec, lineas) {
    if (r.error && r.error.archivo) return enSuArchivo(r.error, lang);
    var llamada = r.error ? revisarLlamadas(caso, r, lang, spec, lineas) : '';
    if (llamada) return llamada;
    if (r.error) return faltaCrear(caso, r.error, lang, spec) || explicarError(r.error, lang);
    var salida = (r.salida || []).join('\n');
    var comparar = caso.mayusculas_da_igual ? salida.toLowerCase() : salida;
    var tipos = caso.tipos || {};
    for (var t in tipos) {
      var nt = nombreEn(spec, t, lang);
      if (!(nt in r.tipos)) return 'Falta la variable ' + nt + '.';
      if (!tipoCorrecto(tipos[t], r.tipos[nt], lang)) {
        return enLang(caso.mensaje, lang) || (nt + ' debería ser ' + NOMBRE_TIPO[tipos[t]] + ' y es ' + (NOMBRE_TIPO[r.tipos[nt]] || r.tipos[nt]) + '.');
      }
    }
    var vars = caso.variables || {};
    for (var clave in vars) {
      var n = nombreEn(spec, clave, lang);
      if (!(n in r.vars)) return 'Falta la variable ' + n + '.';
      if (!igual(r.vars[n], vars[clave])) {
        if (enLang(caso.mensaje, lang)) return enLang(caso.mensaje, lang);
        return (caso.ocultar_esperado
          ? n + ' no tiene el valor correcto.'
          : n + ' vale ' + mostrar(r.vars[n], lang) + ' y debería valer ' + mostrar(vars[clave], lang) + '.') +
          (caso.ayuda ? ' ' + enLang(caso.ayuda, lang) : '');
      }
    }
    if (caso.salida) {
      var dif = compararSalida(caso.salida, r.salida || [], lang);
      if (dif) return enLang(caso.mensaje, lang) || (dif + (caso.ayuda ? ' ' + enLang(caso.ayuda, lang) : ''));
    }
    var muestra = caso.muestra || [];
    for (var i = 0; i < muestra.length; i++) {
      var m = textoDe(muestra[i], lang);
      if (caso.mayusculas_da_igual) m = m.toLowerCase();
      if (comparar.indexOf(m) < 0) {
        return enLang(caso.mensaje, lang) || ('Tu programa no muestra «' + textoDe(muestra[i], lang) + '».' + (caso.ayuda ? ' ' + enLang(caso.ayuda, lang) : ''));
      }
    }
    var nada = caso.no_muestra || [];
    for (var j = 0; j < nada.length; j++) {
      var x = textoDe(nada[j], lang);
      if (caso.mayusculas_da_igual) x = x.toLowerCase();
      if (comparar.indexOf(x) >= 0) return enLang(caso.mensaje, lang) || ('Tu programa muestra «' + textoDe(nada[j], lang) + '» y no debería.');
    }
    return revisarLlamadas(caso, r, lang, spec, lineas);
  }

  // «salida»: lo que el programa debe mostrar, línea por línea (sin contar espacios al final).
  // Se señala la primera diferencia, que es lo que el alumno necesita para corregir.
  function compararSalida(esperada, real, lang) {
    var e = esperada.map(function (x) { return textoDe(x, lang).replace(/\s+$/, ''); });
    var r = real.map(function (x) { return String(x).replace(/\s+$/, ''); });
    for (var i = 0; i < Math.max(e.length, r.length); i++) {
      if (i >= r.length) return 'Falta la línea ' + (i + 1) + ' de lo que muestra tu programa: debería ser «' + e[i] + '».';
      if (i >= e.length) return 'Tu programa muestra una línea de más: «' + r[i] + '».';
      if (e[i] !== r[i]) return 'La línea ' + (i + 1) + ' que muestra tu programa es «' + r[i] + '» y debería ser «' + e[i] + '».';
    }
    return '';
  }

  // Lo que mostró el programa y lo que se esperaba, para verlos juntos. Solo si la salida es lo que falla y el
  // reto ya dice lo esperado: con «ocultar_esperado», o si su mensaje no lo nombra, sería regalar la respuesta.
  function compararPantallas(caso, r, motivo, lang) {
    if (r.error || caso.ocultar_esperado) return null;
    var tuyo = (r.salida || []).join('\n');
    var esperado;
    if (caso.salida) {
      if (!compararSalida(caso.salida, r.salida || [], lang)) return null;
      esperado = caso.salida.map(function (x) { return textoDe(x, lang); });
    } else {
      var igualar = function (t) { return caso.mayusculas_da_igual ? t.toLowerCase() : t; };
      esperado = (caso.muestra || []).map(function (x) { return textoDe(x, lang); })
        .filter(function (x) { return igualar(tuyo).indexOf(igualar(x)) < 0; });
    }
    if (!esperado.length) return null;
    if (enLang(caso.mensaje, lang) && !esperado.every(function (x) { return motivo.indexOf(x) >= 0; })) return null;
    return { tuyo: tuyo, esperado: esperado.join('\n') };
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
    if (!partes.length && (caso.llamadas || []).length) {
      return 'Al probar ' + caso.llamadas.map(function (ll) { return describirLlamada(ll, lang, spec); }).join(', ');
    }
    var otros = Object.keys(enLang(caso.archivos, lang) || {});
    if (otros.length) partes.push('otro ' + otros.join(' y otro '));
    return partes.length ? 'Con ' + partes.join(', ') : 'Con los datos del enunciado';
  }

  // ---------- La tabla de pruebas ----------
  // Cada fila: { ok: true | false | null (sin probar), caso, esperado, obtenido }. «esperado» va vacío cuando
  // decirlo sería regalar la respuesta, con la misma regla que compararPantallas.

  function pares(caso, lang, spec, valor) {
    return Object.keys(caso.variables || {}).map(function (k) {
      var n = nombreEn(spec, k, lang);
      return n + ' = ' + valor(n, k);
    }).join('\n');
  }

  function filaPrograma(caso, r, lang, spec, ok) {
    var salida = (r.salida || []).join('\n');
    var tipos = Object.keys(caso.tipos || {});
    var pantalla = (caso.salida || caso.muestra || []).map(function (x) { return textoDe(x, lang); }).join('\n');
    var esperado = [pares(caso, lang, spec, function (n, k) { return mostrar(caso.variables[k], lang); }),
      tipos.map(function (k) { return nombreEn(spec, k, lang) + ': ' + NOMBRE_TIPO[caso.tipos[k]]; }).join('\n'), pantalla,
      (caso.no_muestra || []).map(function (x) { return 'sin «' + textoDe(x, lang) + '»'; }).join('\n')];
    var obtenido = [pares(caso, lang, spec, function (n) { return n in r.vars ? mostrar(r.vars[n], lang) : 'no existe'; }),
      tipos.map(function (k) { var n = nombreEn(spec, k, lang); return n + ': ' + (n in r.tipos ? NOMBRE_TIPO[r.tipos[n]] || r.tipos[n] : 'no existe'); }).join('\n'),
      pantalla || caso.no_muestra ? salida || '(nada)' : ''];
    return { ok: ok, esperado: esperado.filter(Boolean).join('\n'), obtenido: r.error ? 'Se detuvo con un error' : obtenido.filter(Boolean).join('\n') };
  }

  function filasDe(caso, r, motivo, lang, spec, lineas) {
    var lls = caso.llamadas || [];
    var datos = Object.keys(caso.entradas || caso.archivos || {}).length ? describirEntradas(caso, lang, spec) : '';
    var callar = !!motivo && (caso.ocultar_esperado || !!enLang(caso.mensaje, lang));
    var filas = [];
    if (!r.error) {
      filas = lls.map(function (ll, i) {
        var got = leidoLlamada(r, 'r' + i);
        return { ok: igual(got, ll.devuelve), caso: (datos ? datos + ': ' : '') + describirLlamada(ll, lang, spec), esperado: mostrar(ll.devuelve, lang), obtenido: mostrar(got, lang) };
      });
    }
    var solo = {};
    Object.keys(caso).forEach(function (k) { if (k !== 'llamadas') solo[k] = caso[k]; });
    var bien = !r.error && !revisarCaso(solo, r, lang, spec, lineas);
    if (!filas.length || !bien || caso.variables || caso.tipos || caso.salida || caso.muestra || caso.no_muestra) {
      var f = filaPrograma(caso, r, lang, spec, bien && (!!filas.length || !motivo));
      f.caso = datos || (r.error && lls.length ? describirEntradas(caso, lang, spec) : 'Con los datos del enunciado');
      filas.unshift(f);
    }
    // Un mensaje propio que no nombra lo esperado es una decisión del reto: la tabla tampoco lo dice.
    filas.forEach(function (x) {
      if (!x.ok && callar && (caso.ocultar_esperado || motivo.indexOf(x.esperado) < 0)) x.esperado = '';
    });
    return filas;
  }

  function sinProbar(casos, lang, spec) {
    return casos.map(function (c) { return { ok: null, caso: describirEntradas(c, lang, spec), esperado: '', obtenido: '' }; });
  }

  // Ejecuta todos los casos con la función «ejecutar» que da cada sitio (trabajador o Node):
  //   ejecutar(codigo, lang, nombresALeer) -> Promise<{ salida: [], vars: {}, tipos: {}, error: null | {...} }>
  // El resultado es el del primer caso que falla. Con «alFallar», que lo recibe en ese momento, los demás se
  // prueban también para la tabla: otro caso puede no terminar nunca, y quien llama pone el límite.
  // «archivos» son los demás archivos del programa; un caso puede cambiar alguno con su propio «archivos», para
  // comprobar que el programa los usa de verdad.
  function evaluar(spec, codigo, lang, ejecutar, alFallar, archivos) {
    var casos = spec.casos || [];
    var detalle = [];
    var primeraSalida = null; // lo que mostró el programa con los datos del enunciado
    var fallo = null;
    var i = 0;
    function siguiente() {
      if (fallo && i >= casos.length) return fallo;
      if (i >= casos.length) {
        return { aprobado: true, mensaje: spec.exito || '¡Reto superado!', detalle: detalle, salida: primeraSalida || [] };
      }
      var caso = casos[i++];
      var leer = Object.keys(caso.variables || {}).concat(Object.keys(caso.tipos || {}))
        .map(function (k) { return nombreEn(spec, k, lang); });
      var programa = sustituir(codigo, lang, caso.entradas, spec);
      var lineas = programa.split('\n').length;
      var lls = caso.llamadas || [];
      if (lls.length) {
        programa += '\n' + codigoLlamadas(lls, lang, spec);
        leer = leer.concat(['__nexus_paso'], lls.map(function (_, k) { return '__nexus_r' + k; }));
      }
      var suyos = archivos && Object.assign({}, archivos, enLang(caso.archivos, lang) || {});
      return Promise.resolve(ejecutar(programa, lang, leer, suyos)).then(function (r) {
        if (primeraSalida === null) primeraSalida = r.salida || [];
        // El texto de la línea del error ayuda a explicarlo (por ejemplo, si llama a una función).
        if (r.error && !r.error.archivo && r.error.linea && r.error.linea <= lineas) r.error.texto = programa.split('\n')[r.error.linea - 1];
        var motivo = revisarCaso(caso, r, lang, spec, lineas);
        var cuando = describirEntradas(caso, lang, spec);
        detalle.push.apply(detalle, filasDe(caso, r, motivo, lang, spec, lineas));
        if (motivo && !fallo) {
          fallo = {
            // Si el caso solo llama funciones, el mensaje ya nombra la llamada.
            aprobado: false, mensaje: motivo, cuando: lls.length && !caso.entradas ? '' : cuando, detalle: detalle, salida: r.salida || [],
            comparar: compararPantallas(caso, r, motivo, lang),
            // Una línea más allá del código del alumno es de las llamadas de prueba: no se señala.
            linea: r.error && r.error.linea && (r.error.archivo || r.error.linea <= lineas) ? r.error.linea : null,
            archivo: r.error && r.error.archivo || undefined,
            original: r.error && r.error.tipo !== 'Archivo' ? r.error.tipo + ': ' + r.error.mensaje : ''
          };
          fallo.detalle = detalle.concat(sinProbar(casos.slice(i), lang, spec));
          if (r.error || !alFallar || i === casos.length) return fallo;
          alFallar(fallo);
          fallo.detalle = detalle;
        }
        return siguiente();
      });
    }
    return Promise.resolve().then(siguiente);
  }

  // Aviso mientras el alumno escribe (solo Python). «r» es lo que devuelve __nexus_revisar.
  function explicarAviso(r) {
    if (!r) return null;
    if (r.tipo !== 'Nombre') return { linea: r.linea, mensaje: explicarError({ tipo: r.tipo, mensaje: r.mensaje, linea: null }, 'py') };
    return {
      linea: r.linea, desde: r.desde, hasta: r.hasta,
      mensaje: '«' + r.nombre + '» no existe. ' + (r.parecido
        ? '¿Querías escribir «' + r.parecido + '»?'
        : 'Si es un texto, ponlo entre comillas; si es una variable, créala antes.')
    };
  }

  // Revisión de un programa ya aprobado: reglas fijas, sin opinar de lo que no se puede comprobar.
  // «m» es lo que devuelve __nexus_mirar. Como mucho, un acierto y dos ideas.
  function revisionDe(spec, m, salida) {
    var lista = [];
    var conDatos = (spec.casos || []).filter(function (c) { return Object.keys(c.entradas || {}).length; })[0];
    if (conDatos) lista.push({ bien: true, titulo: 'Bien hecho', texto: 'Tu programa también funciona con otros datos, no solo con los del enunciado.' });
    else lista.push({ bien: true, titulo: 'Bien hecho', texto: 'Escribiste el programa completo desde cero.' });
    var ideas = [];
    var cortas = m.variables.filter(function (v) { return v.length === 1 && v !== '_'; });
    if (cortas.length) ideas.push(['Para mejorar', 'El nombre «' + cortas[0] + '» dice poco. Uno más claro explica qué guarda la variable.']);
    if (m.con_true) ideas.push(['Para mejorar', 'No hace falta escribir == True: la condición ya es verdadera o falsa.']);
    if (!salida.length) ideas.push(['Para probar', 'Tu programa no muestra nada. Añade un print para ver lo que guardaste.']);
    else if (m.sin_usar.length) ideas.push(['Para mejorar', 'Creaste «' + m.sin_usar[0] + '», pero no la usas en ninguna línea.']);
    if (conDatos) {
      var clave = Object.keys(conDatos.entradas)[0];
      ideas.push(['Para probar', 'Cambia ' + clave + ' a ' + literal(conDatos.entradas[clave], 'py') + ' y pulsa «Ejecutar»: mira cómo cambia el resultado.']);
    }
    return lista.concat(ideas.slice(0, 2).map(function (i) { return { bien: false, titulo: i[0], texto: i[1] }; }));
  }

  // Traduce los errores de Python y JavaScript a una explicación para alguien que empieza.
  function explicarError(e, lang) {
    var py = lang === 'py';
    var donde = e.linea ? ' (línea ' + e.linea + ')' : '';
    var msg = e.mensaje || '';
    var m;
    if (e.tipo === 'Archivo') return msg; // lo escribe correr.js: ya va explicado
    if ((m = msg.match(/^No module named '([^']+)'/))) return 'No existe el archivo ' + m[1] + '.py' + donde + '. Revisa cómo se llama en el explorador.';
    if ((m = msg.match(/^cannot import name '([^']+)' from (?:partially initialized module )?'([^']+)'/))) return 'En ' + m[2] + '.py no hay nada llamado ' + m[1] + donde + '. Revisa el nombre.';
    if (e.tipo === 'FileNotFoundError' && (m = msg.match(/: '([^']+)'/))) return 'No existe el archivo «' + m[1] + '»' + donde + '. Revisa cómo se llama en el explorador.';
    if (/import statement outside a module|import declarations may only|Unexpected token 'export'|Unexpected identifier.*import/.test(msg)) return 'Revisa cómo está escrita la línea del import: import { nombre } from "./archivo.js";';
    if (e.tipo === 'Tiempo') {
      return 'Tu programa tardó demasiado y se detuvo. Suele pasar con un bucle que nunca termina: revisa que su condición llegue a cumplirse.';
    }
    if ((e.tipo === 'NameError' && (m = msg.match(/name '([^']+)' is not defined/))) ||
        (e.tipo === 'ReferenceError' && (m = msg.match(/^(\S+) is not defined/)))) {
      if (e.texto && /^[A-Z]/.test(m[1]) && new RegExp('(^|[^\\w.])' + escaparRegex(m[1]) + '\\s*\\(').test(e.texto)) {
        return 'Usaste la clase ' + m[1] + donde + ', pero todavía no existe. Créala más arriba con class, con ese nombre exacto.';
      }
      if (e.texto && new RegExp('(^|[^\\w.])' + escaparRegex(m[1]) + '\\s*\\(').test(e.texto)) {
        return 'Llamaste a la función ' + m[1] + donde + ', pero todavía no existe. Créala más arriba con ' +
          (py ? 'def' : 'function') + ', con ese nombre exacto.';
      }
      return (py ? 'Python' : 'JavaScript') + ' buscó algo llamado ' + m[1] + donde + ' y no lo encontró. ' +
        'Si querías mostrar ese texto, ponlo entre comillas: "' + m[1] + '". Si es una variable, revisa que esté escrita igual que donde la creaste.';
    }
    if (e.tipo === 'UnboundLocalError' && (m = msg.match(/local variable '([^']+)'/))) {
      return 'Dentro de la función, ' + m[1] + ' es una variable nueva (local), porque le das un valor ahí; y la usaste' + donde +
        ' antes de dárselo. La variable de afuera no se cambia así: revisa la explicación del reto.';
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
      if (/parameter without a default follows parameter with a default|non-default argument follows default argument/.test(msg)) {
        return 'Hay un parámetro sin valor por defecto después de uno que sí lo tiene' + donde + '. Los parámetros con valor por defecto (los que llevan =) van al final.';
      }
      if (/Identifier '([^']+)' has already been declared/.test(msg)) {
        return 'Esa variable ya existe' + donde + '. Para cambiar su valor, escribe solo su nombre, sin let ni const delante.';
      }
      return 'Hay algo mal escrito' + donde + '. Revisa comillas, paréntesis y que cada instrucción esté completa.';
    }
    if (e.tipo === 'TypeError' && /Cannot read properties of null|null is not an object/.test(msg)) {
      return 'Intentaste leer dentro de algo que vale null («nada»)' + donde + '. En un árbol pasa al llegar a un hijo que no existe: pregunta si es null antes de leer dentro.';
    }
    if (e.tipo === 'TypeError' && /Cannot read properties of (undefined|null)|undefined is not an object/.test(msg)) {
      return 'Intentaste leer dentro de algo que no existe' + donde + ': vale undefined. Suele pasar al pedir una posición fuera de la lista (van de 0 a length - 1) o al usar lo que devuelve una función que no tiene return.';
    }
    // Clases y objetos
    if (e.tipo === 'AttributeError' && (m = msg.match(/^'(\w+)' object has no attribute '(\w+)'/)) && m[1] !== 'NoneType') {
      return 'Los objetos de tipo ' + m[1] + ' no tienen ningún dato ni método llamado ' + m[2] + donde + '. Si es un dato del objeto, ' +
        'guárdalo en __init__ con self.' + m[2] + ' = ...; si es un método, revisa que esté dentro de la clase (con su sangría) y escrito igual.';
    }
    if (e.tipo === 'AttributeError' && /^'NoneType' object has no attribute/.test(msg)) {
      return 'Intentaste usar un dato o método de None («nada»)' + donde + '. Suele pasar cuando una función o un método no tiene return.';
    }
    if (e.tipo === 'ReferenceError' && /super constructor/.test(msg)) {
      return 'En una clase hija, el constructor tiene que llamar a super(...) antes de usar this' + donde + '.';
    }
    if (e.tipo === 'TypeError' && (m = msg.match(/^Class constructor (\w+) cannot be invoked without 'new'/))) {
      return 'Para crear un objeto de la clase ' + m[1] + ' escribe new ' + m[1] + '(...)' + donde + '.';
    }
    if (e.tipo === 'TypeError' && (m = msg.match(/^[\w$.\[\]]+\.(\w+) is not a function/))) {
      return 'Ese dato no tiene un método llamado ' + m[1] + donde + '. Si es un objeto de tu clase, revisa que el método esté escrito dentro de la clase y con el mismo nombre.';
    }
    if (e.tipo === 'TypeError' && (m = msg.match(/^(\w+)\(\) takes no arguments/))) {
      return 'Le pasaste datos a ' + m[1] + '(...)' + donde + ', pero la clase no tiene un __init__ que los reciba. Revisa que se llame __init__, con dos guiones bajos a cada lado.';
    }
    if (e.tipo === 'TypeError' && (m = msg.match(/^(\w+)\.(\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:was|were) given/))) {
      var recibe = +m[3] - 1, dados = +m[4] - 1;
      if (m[2] === '__init__') {
        return 'Al crear un objeto ' + m[1] + donde + ' le pasaste ' + dados + (dados === 1 ? ' dato' : ' datos') + ', pero su __init__ recibe ' +
          recibe + ' (sin contar self).';
      }
      if (+m[3] === 0) {
        return 'El método ' + m[2] + ' de ' + m[1] + ' no tiene self' + donde + '. El primer parámetro de un método siempre es self: def ' + m[2] + '(self, ...).';
      }
      return 'El método ' + m[2] + ' recibe ' + recibe + (recibe === 1 ? ' dato' : ' datos') + ', pero lo llamaste con ' + dados + donde + '.';
    }
    if (e.tipo === 'TypeError' && (m = msg.match(/^(\w+)\.(\w+)\(\) missing \d+ required positional arguments?: (.+)$/))) {
      var faltan = m[3].replace(/'/g, '').replace(' and ', ' y ');
      if (m[2] === '__init__') return 'Al crear un objeto ' + m[1] + donde + ' falta' + (/ y /.test(faltan) ? 'n los datos ' : ' el dato ') + faltan + '.';
      return 'A la llamada del método ' + m[2] + ' le falta' + (/ y /.test(faltan) ? 'n los datos ' : ' el dato ') + faltan + donde + '.';
    }
    if (e.tipo === 'TypeError') {
      if (/is not iterable|object is not iterable/.test(msg)) {
        return 'Intentaste recorrer con un ciclo algo que no es una lista' + donde + '. Revisa que exista antes de recorrerlo (por ejemplo, una clave que no está en el diccionario).';
      }
      if (/can only concatenate str|unsupported operand type\(s\) for \+: 'int' and 'str'/.test(msg)) {
        return 'Intentaste sumar un texto y un número' + donde + '. Convierte el texto a número con int(...) o el número a texto con str(...).';
      }
      if ((m = msg.match(/^(\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:was|were) given/))) {
        return 'La función ' + m[1] + ' recibe ' + m[2] + (m[2] === '1' ? ' dato' : ' datos') + ', pero la llamaste con ' + m[3] + donde +
          '. Revisa los parámetros entre paréntesis de su def.';
      }
      if ((m = msg.match(/^(\w+)\(\) missing \d+ required positional arguments?: (.+)$/))) {
        return 'A la llamada de ' + m[1] + ' le falta' + (/ and /.test(m[2]) ? 'n los datos ' : ' el dato ') + m[2].replace(/'/g, '').replace(' and ', ' y ') + donde + '.';
      }
      if (/object is not callable| is not a function/.test(msg)) {
        return 'Intentaste usar como función algo que no es una función' + donde + '. Para pasar una función como dato, escribe solo su nombre, sin paréntesis.';
      }
      if (/'NoneType' object is not subscriptable/.test(msg)) {
        return 'Intentaste leer dentro de None («nada»)' + donde + '. Pasa cuando una función no devolvió nada, o en un árbol al llegar a un hijo que no existe: pregunta si es None antes de leer dentro.';
      }
      if (/'NoneType'/.test(msg)) {
        return 'Hiciste una operación con None, que significa «nada»' + donde + '. Suele pasar cuando una función muestra el resultado con print pero no lo devuelve con return.';
      }
      if (/Assignment to constant variable/.test(msg)) {
        return 'Intentaste cambiar una variable creada con const' + donde + '. Si su valor va a cambiar, créala con let.';
      }
      return 'Usaste un dato de un tipo que no sirve para esa operación' + donde + '. Revisa si es texto o número.';
    }
    if (e.tipo === 'KeyError') {
      return 'Buscaste la clave ' + msg + ' y no existe en el diccionario' + donde + '. Revisa antes con in, o usa .get(clave, valor_si_no_existe).';
    }
    if (e.tipo === 'IndexError') {
      return /string/.test(msg)
        ? 'Pediste una posición que el texto no tiene' + donde + '. Las posiciones van de 0 a len(texto) - 1.'
        : 'Pediste una posición que la lista no tiene' + donde + '. Las posiciones van de 0 a len(lista) - 1.';
    }
    if (e.tipo === 'RecursionError' || (e.tipo === 'RangeError' && /call stack/.test(msg))) {
      return 'La función se llamó a sí misma demasiadas veces y no terminó' + donde + '. Revisa el caso base: la condición que devuelve un resultado sin volver a llamarse, y que cada llamada se acerque a ella. Si recorres un grafo, que no vuelvas a un lugar ya visitado.';
    }
    if (e.tipo === 'ZeroDivisionError') return 'Tu programa intentó dividir entre cero' + donde + '.';
    if (e.tipo === 'ValueError' && /invalid literal for int/.test(msg)) {
      return 'int(...) recibió un texto que no es un número entero' + donde + '.';
    }
    return 'Tu programa se detuvo por un error' + donde + ': ' + (e.tipo || 'Error') + (msg ? ' («' + msg + '»)' : '') + '.';
  }

  var api = { sustituir: sustituir, evaluar: evaluar, explicarError: explicarError, enSuArchivo: enSuArchivo, explicarAviso: explicarAviso, revisionDe: revisionDe, literal: literal };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusComprobar = api;
})(typeof self !== 'undefined' ? self : this);
