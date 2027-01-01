// Corrige los retos de QA con lo que contesta motor.py (pytest y coverage de verdad). Corre en el trabajador y en Node
// (tests/entornos/qa/probar.cjs). Un reto aprueba si las pruebas del alumno pasan con el programa bueno y además
// fallan con cada copia defectuosa: que todo salga en verde no basta.
//
// Reglas de «comprobar» (todas opcionales):
//   defectos     [{nombre, archivo, de, a, falta}]  una copia con ese cambio tiene que hacer fallar alguna prueba
//   referencia   {archivo: código}   el programa bueno, si el del reto aún no lo es
//   debe_fallar  true                con el programa de hoy alguna prueba tiene que fallar (prueba primero, o cazar un fallo)
//   variantes    [{nombre, archivos, falta}]  otros programas buenos: las pruebas tienen que pasar siempre
//   ocultas      código de pytest que revisa lo que escribió el alumno
//   cobertura    {archivos, lineas, ramas}   en por ciento
//   mutacion     {archivo}           ningún cambio pequeño puede escaparse
//   minimo       {cuantas, falta}    número de pruebas o de casos
//   usa          [{que, falta}]      llamadas, decoradores o argumentos que tiene que haber en los archivos de pruebas
//   sin_compartir  true              nada de listas sueltas que comparten las pruebas
//   una_vez      {archivo, numeros, falta}  cada número, escrito una sola vez
(function (raiz) {
  'use strict';

  function junta() { return Object.assign.apply(null, [{}].concat(Array.prototype.slice.call(arguments))); }
  function esPrueba(n) { return /^test_.*\.py$/.test(n); }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function cuenta(pruebas, estado) { return pruebas.filter(function (p) { return p.estado === estado; }).length; }

  // La primera línea distinta entre dos versiones del mismo archivo.
  function diferencia(archivo, antes, despues) {
    var a = antes.split('\n');
    var b = despues.split('\n');
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] !== b[i]) return { archivo: archivo, linea: i + 1, antes: a[i] || '', despues: b[i] || '' };
    }
    return null;
  }

  function aplicar(defecto, base) {
    var codigo = base[defecto.archivo];
    if (typeof codigo !== 'string' || codigo.split(defecto.de).length !== 2) throw new Error('El defecto «' + defecto.nombre + '» no casa con ' + defecto.archivo);
    return codigo.replace(defecto.de, function () { return defecto.a; });
  }

  // pedir(peticion) → lo que contesta motor.py; explicar(error) → el error de Python en lenguaje sencillo.
  function crear(pedir, explicar) {
    function textoError(e) {
      return (e.archivo ? 'En ' + e.archivo + ': ' : '') + explicar({ tipo: e.tipo, mensaje: e.mensaje, linea: e.linea });
    }

    function medirMutacion(archivo, archivos) {
      return pedir({ que: 'mutantes', codigo: archivos[archivo] }).map(function (m) {
        var copia = {};
        copia[archivo] = m.codigo;
        var d = pedir({ que: 'detecta', archivos: junta(archivos, copia) });
        return { archivo: archivo, linea: m.linea, antes: m.antes, despues: m.despues, detectado: !!d, prueba: d && d.nombre };
      });
    }

    function correr(reglas, archivos) {
      var r = pedir({ que: 'correr', archivos: archivos, cobertura: reglas.cobertura && reglas.cobertura.archivos });
      if (r.error) r.error.explicado = textoError(r.error);
      r.pruebas.forEach(function (p) {
        // Un fallo de assert ya se entiende; los demás errores de Python se explican.
        if (p.estado === 'falla' && !/^(AssertionError|Failed)$/.test(p.tipo)) p.explicado = explicar({ tipo: p.tipo, mensaje: p.mensaje, linea: p.linea });
      });
      if (r.propiedades) {
        r.propiedades.forEach(function (x) {
          x.cumple = r.pruebas.some(function (p) { return p.funcion === x.nombre; }) &&
            r.pruebas.every(function (p) { return p.funcion !== x.nombre || p.estado === 'pasa'; });
        });
      }
      return r;
    }

    function ejecutar(reglas, archivos) {
      var r = correr(reglas, archivos);
      if (reglas.mutacion && r.pruebas.length && cuenta(r.pruebas, 'pasa') === r.pruebas.length) r.mutacion = medirMutacion(reglas.mutacion.archivo, archivos);
      return r;
    }

    function evaluar(reglas, archivos) {
      var r = correr(reglas, archivos);
      var pasos = [];
      var base = junta(archivos, reglas.referencia);
      var deLaReferencia = Object.keys(reglas.referencia || {})[0];

      function cerrar(aprobado, mensaje) {
        r.aprobado = aprobado;
        r.mensaje = mensaje;
        r.pasos = pasos;
        return r;
      }
      function paso(ok, titulo, etiqueta, mensaje, mas) {
        pasos.push(junta({ ok: ok, titulo: titulo, etiqueta: etiqueta, mensaje: mensaje }, mas));
      }
      function noAun(titulo, etiqueta, mensaje, mas) {
        paso(false, titulo, etiqueta, mensaje, mas);
        return cerrar(false, mensaje);
      }

      if (r.error) return cerrar(false, r.error.explicado);
      if (!r.pruebas.length) return cerrar(false, 'pytest no encontró ninguna prueba. Busca funciones cuyo nombre empiece por test_.');

      var total = r.pruebas.length;
      var bien = cuenta(r.pruebas, 'pasa');
      var mal = cuenta(r.pruebas, 'falla');
      if (cuenta(r.pruebas, 'saltada')) return noAun('Hay pruebas saltadas', bien + ' / ' + total, 'Una prueba saltada no comprueba nada. Quita lo que la salta.');

      // ---------- Paso 1: con el programa del reto ----------
      if (reglas.debe_fallar) {
        if (!mal) return noAun('Ninguna prueba falla todavía', bien + ' / ' + total + ' pasan', reglas.debe_fallar);
        paso(true, 'Con el programa de hoy ' + (mal === 1 ? 'falla 1 prueba' : 'fallan ' + mal + ' pruebas'), 'Tenía que fallar', 'Eso es lo que buscábamos: tu prueba se da cuenta de que algo no está bien.');
      } else if (mal) {
        var f = r.pruebas.filter(function (p) { return p.estado === 'falla'; })[0];
        return noAun(mal === 1 ? 'Hay 1 prueba que falla' : 'Hay ' + mal + ' pruebas que fallan', bien + ' / ' + total + ' pasan',
          'Mira ' + f.nombre + (f.linea ? ', línea ' + f.linea + ' de ' + f.archivo : '') + '.');
      } else {
        paso(true, 'Tus pruebas con el programa correcto', bien + ' / ' + total + ' pasan', 'Todas terminan bien cuando el programa cumple las reglas.');
      }

      // ---------- Lo que escribió el alumno, revisado aparte ----------
      if (reglas.ocultas) {
        var suyos = {};
        Object.keys(archivos).forEach(function (n) { if (!esPrueba(n)) suyos[n] = archivos[n]; });
        suyos['test_revision.py'] = reglas.ocultas;
        var o = pedir({ que: 'correr', archivos: suyos });
        if (o.error) return noAun('Revisamos lo que escribiste', 'Falta algo', textoError(o.error));
        var no = o.pruebas.filter(function (p) { return p.estado !== 'pasa'; })[0];
        if (no) {
          return noAun('Revisamos lo que escribiste', cuenta(o.pruebas, 'pasa') + ' / ' + o.pruebas.length,
            no.tipo === 'AssertionError' && !/^assert\b/.test(no.mensaje) ? no.mensaje : no.doc || explicar({ tipo: no.tipo, mensaje: no.mensaje, linea: null }));
        }
        paso(true, 'Revisamos lo que escribiste', o.pruebas.length + ' / ' + o.pruebas.length, 'Cumple todo lo que pedía la tarea.');
      }

      if (deLaReferencia) {
        var b = pedir({ que: 'correr', archivos: base });
        var pide = b.pruebas.filter(function (p) { return p.estado !== 'pasa'; })[0];
        if (b.error || pide) {
          return noAun('Tus pruebas con el programa ya arreglado', 'No pasan',
            pide ? pide.nombre + ' pide algo que la regla no dice' + (pide.esperado ? ': esperas ' + pide.esperado + ' y lo correcto es ' + pide.obtenido : '') + '. Vuelve a leer la regla.' : textoError(b.error));
        }
      }

      var variantes = reglas.variantes || [];
      for (var i = 0; i < variantes.length; i++) {
        var v = pedir({ que: 'correr', archivos: junta(base, variantes[i].archivos) });
        if (v.error || cuenta(v.pruebas, 'pasa') !== v.pruebas.length) {
          return noAun('La misma prueba, otro resultado: ' + variantes[i].nombre, 'Inestable', variantes[i].falta);
        }
      }
      if (variantes.length) paso(true, 'Las repetimos en otras condiciones', variantes.length + ' / ' + variantes.length, 'Tus pruebas dan siempre lo mismo.');

      // ---------- Paso 2: con copias defectuosas ----------
      var defectos = reglas.defectos || [];
      var hallados = [];
      var escapa = null;
      defectos.forEach(function (d) {
        var copia = {};
        copia[d.archivo] = aplicar(d, base);
        var dif = diferencia(d.archivo, base[d.archivo], copia[d.archivo]);
        if (pedir({ que: 'detecta', archivos: junta(base, copia) })) hallados.push({ nombre: d.nombre, texto: d.de.trim() + ' cambiado a ' + d.a.trim() + ' (línea ' + dif.linea + ')' });
        else if (!escapa) escapa = { d: d, dif: dif };
      });
      if (escapa) {
        return noAun('Tus pruebas pasan, pero no detectan el programa defectuoso', hallados.length + ' de ' + defectos.length + ' detectados',
          'Cambiamos una sola cosa en una copia de ' + escapa.d.archivo + ' y tus pruebas siguieron pasando. ' + escapa.d.falta, { dif: escapa.dif, falta: escapa.d.falta, falsoVerde: true });
      }
      if (defectos.length) {
        paso(true, 'Tus pruebas sirven de verdad', hallados.length + ' / ' + defectos.length + ' detectados', 'Fallan en cuanto aparece cualquiera de estos defectos:', { defectos: hallados });
      }

      if (reglas.cobertura) {
        for (var k = 0; k < reglas.cobertura.archivos.length; k++) {
          var nombre = reglas.cobertura.archivos[k];
          var c = (r.cobertura || []).filter(function (x) { return x.archivo === nombre; })[0];
          if (!c) return noAun('Cobertura', '0 %', 'Ninguna prueba llegó a usar ' + nombre + '.');
          if (c.faltan.length) return noAun('Cobertura de líneas', c.lineas_ok + ' de ' + c.lineas, 'En ' + nombre + ' nunca se ejecutó la línea ' + c.faltan[0] + '. ¿Qué datos llevan el programa hasta ahí?');
          if (reglas.cobertura.ramas && c.ramas_faltan.length) return noAun('Cobertura de ramas', c.ramas_ok + ' de ' + c.ramas, 'En la línea ' + c.ramas_faltan[0][0] + ' de ' + nombre + ' solo probaste uno de los dos caminos.');
        }
        paso(true, 'Cobertura', '100 %', 'Cada línea' + (reglas.cobertura.ramas ? ' y cada rama' : '') + ' se ejecutó al menos una vez.');
      }

      if (reglas.mutacion) {
        r.mutacion = medirMutacion(reglas.mutacion.archivo, archivos);
        var libres = r.mutacion.filter(function (m) { return !m.detectado; });
        if (libres.length) {
          return noAun(libres.length === 1 ? 'Se escapó 1 cambio' : 'Se escaparon ' + libres.length + ' cambios', (r.mutacion.length - libres.length) + ' de ' + r.mutacion.length + ' detectados',
            'Al cambiar «' + libres[0].antes + '» por «' + libres[0].despues + '» en la línea ' + libres[0].linea + ' ninguna prueba falló. Añade un caso que lo note.');
        }
        paso(true, 'Ningún cambio se escapó', r.mutacion.length + ' de ' + r.mutacion.length, 'Cada cambio hizo fallar alguna prueba.');
      }

      // ---------- La forma que pide la tarea ----------
      if (reglas.minimo && total < reglas.minimo.cuantas) return noAun('Faltan casos', plural(total, 'prueba', 'pruebas'), reglas.minimo.falta);
      var codigos = Object.keys(archivos).filter(esPrueba).map(function (n) { return pedir({ que: 'mirar', codigo: archivos[n] }); });
      var falta = (reglas.usa || []).filter(function (u) { return !codigos.some(function (x) { return x.usa.indexOf(u.que) >= 0; }); })[0];
      if (falta) return noAun('Falta practicar lo nuevo', falta.que, falta.falta);
      if (reglas.sin_compartir) {
        var comun = codigos.map(function (x) { return x.compartidas[0]; }).filter(Boolean)[0];
        if (comun) return noAun('Tus pruebas todavía comparten datos', comun, comun + ' está fuera de las funciones, así que todas las pruebas usan la misma lista. Créala dentro de una fixture.');
      }
      if (reglas.una_vez) {
        var numeros = pedir({ que: 'mirar', codigo: archivos[reglas.una_vez.archivo] }).numeros;
        var repetido = reglas.una_vez.numeros.filter(function (n) { return numeros[n] !== 1; })[0];
        if (repetido) return noAun('Las pruebas pasan, pero falta ordenar', repetido + (numeros[repetido] ? ' sale ' + numeros[repetido] + ' veces' : ' no está'), reglas.una_vez.falta);
      }
      return cerrar(true, 'Tus pruebas hacen su trabajo.');
    }

    return { ejecutar: ejecutar, evaluar: evaluar };
  }

  var api = { crear: crear, aplicar: aplicar };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.QaComprobar = api;
})(typeof self !== 'undefined' ? self : this);
