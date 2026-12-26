// Comprobador de los retos de Prolog. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { consultas: [{ pregunta, respuestas: [línea, …] }], agrega: 'hechos.', preguntas: cuántas, muestra: [línea, …],
//     muestra_fin: [valor, …], no_muestra_fin: [valor, …], usa: 'palabra', no_usa: 'palabra', mensaje: 'si falla' }
// Si importa el orden de lo que contesta, la consulta lleva «orden: [línea, …]» en vez de «respuestas».
// «consultas» le hace preguntas al programa del alumno, y «agrega» le añade hechos antes, para saber si sus reglas
// sirven con otros datos. «muestra» y «muestra_fin» miran lo que contestan las preguntas que escribió el alumno.
(function (raiz) {
  'use strict';

  function unicas(l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }).sort(); }
  function resumen(varias) {
    var l = varias.filter(function (x, i) { return varias.indexOf(x) === i; });
    var t = l.slice(0, 5).map(function (x) { return '«' + x + '»'; }).join(', ');
    return l.length > 5 ? t + '…' : t;
  }
  var CUANTOS = ['ningún dato', 'un dato', 'dos datos', 'tres datos', 'cuatro datos', 'cinco datos', 'seis datos'];
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // El primer motivo por el que un caso no se cumple, o '' si está bien.
  function revisar(caso, codigo, base, correr) {
    var i;
    if (caso.consultas) {
      var r = correr(codigo, { agrega: caso.agrega, consultas: caso.consultas.map(function (c) { return c.pregunta; }) });
      for (i = 0; i < caso.consultas.length; i++) {
        var c = caso.consultas[i], dice = r.respuestas[i];
        var falta = !dice && r.error.falta;
        if (falta && (c.pregunta + '(').indexOf(falta.nombre + '(') === 0) return 'A tu programa le falta `' + falta.nombre + '`. Escríbelo con ese nombre exacto, en minúscula' + (falta.datos ? ', y con ' + CUANTOS[falta.datos] + ' entre los paréntesis.' : '.');
        if (!dice) return caso.agrega && caso.mensaje || 'Le pregunté «?- ' + c.pregunta + '.» a tu programa. ' + r.error.mensaje;
        dice = dice.join('\n').split('\n');
        if (c.orden) {
          if (dice.join('\n') === c.orden.join('\n')) continue;
          if (caso.mensaje) return caso.mensaje;
          for (var j = 0; dice[j] === c.orden[j]; j++);
          if (j >= c.orden.length) return 'Le pregunté «?- ' + c.pregunta + '.» a tu programa. Después de lo que debía decir, sobra «' + dice[j] + '».';
          return 'Le pregunté «?- ' + c.pregunta + '.» a tu programa. ' + (j ? 'La línea ' + (j + 1) : 'Lo primero que contesta') + (j >= dice.length ? ' no sale, y debería ser «' : ' es «' + dice[j] + '», y debería ser «') + c.orden[j] + '».';
        }
        if (unicas(dice).join('\n') !== unicas(c.respuestas).join('\n')) {
          return caso.mensaje || 'Le pregunté «?- ' + c.pregunta + '.» a tu programa. Contesta ' + resumen(dice) + ', y debería contestar ' + resumen(c.respuestas) + '.';
        }
      }
    }
    var limpioDeNotas = codigo.replace(/%.*/g, '').replace(/"[^"\n]*"|'[^'\n]*'/g, "''");
    var esta = function (p) { return p && (/^\w+$/.test(p) ? new RegExp('(^|[^\\w])' + p + '(?![\\w])').test(limpioDeNotas) : limpioDeNotas.indexOf(p) >= 0); };
    if (caso.usa && !esta(caso.usa)) return caso.mensaje || 'En este reto hay que usar `' + caso.usa + '`.';
    if (caso.no_usa && esta(caso.no_usa)) return caso.mensaje || 'En este reto no hace falta `' + caso.no_usa + '`.';
    if (caso.preguntas && base.preguntas < caso.preguntas) return caso.mensaje || 'Falta tu pregunta. Las preguntas empiezan por `?-` y terminan en punto.';
    var dichas = base.lineas.filter(function (l) { return l.slice(0, 2) !== '?-'; });
    var hay = function (v) { return dichas.some(function (l) { return l.split(', ').some(function (p) { return p.slice(-(v.length + 3)) === ' = ' + v; }); }); };
    for (i = 0; i < (caso.muestra || []).length; i++) if (dichas.indexOf(caso.muestra[i]) < 0) return caso.mensaje || 'Ninguna de tus preguntas contesta «' + caso.muestra[i] + '».';
    for (i = 0; i < (caso.muestra_fin || []).length; i++) if (!hay(caso.muestra_fin[i])) return caso.mensaje || 'Tus preguntas deberían encontrar «' + caso.muestra_fin[i] + '».';
    for (i = 0; i < (caso.no_muestra_fin || []).length; i++) if (hay(caso.no_muestra_fin[i])) return caso.mensaje || 'Tus preguntas no deberían encontrar «' + caso.no_muestra_fin[i] + '».';
    return '';
  }

  // correr(codigo, extra) es NexusProlog.correr.
  function evaluar(spec, codigo, correr) {
    var base = correr(codigo);
    var res = { aprobado: false, mensaje: '', detalle: [], salida: base.lineas, linea: null, original: '', preparado: base.preparado };
    if (base.error) {
      res.mensaje = base.error.mensaje;
      res.linea = base.error.linea;
      return res;
    }
    var casos = (spec && spec.casos) || [];
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    if (!base.hechos && !base.preguntas) { res.mensaje = 'Todavía no hay ningún hecho. Empieza por escribir uno, como en el ejemplo.'; return res; }
    for (var i = 0; i < casos.length; i++) {
      var motivo = revisar(casos[i], codigo, base, correr);
      if (motivo) {
        res.mensaje = mayuscula(motivo);
        var sola = base.solas[0];
        if (sola && casos[i].consultas) res.mensaje += ' Mira también la variable `' + sola.nombre + '` de la regla de la línea ' + sola.linea + ': sale una sola vez. ¿Está bien escrita?';
        return res;
      }
    }
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  var SIN_EMPEZAR = 'El programa no llegó a ejecutarse.';
  function limpio(s) { return s.replace(/`/g, ''); }

  function ejecutar(codigo) {
    var r = raiz.NexusProlog.correr(codigo);
    var salida = r.lineas;
    if (!r.preparado) salida = [SIN_EMPEZAR];
    else if (!r.preguntas && !r.error && r.hechos) salida = salida.concat('Prolog ya lo sabe, pero no le preguntaste nada. Una pregunta empieza por ?-');
    return { salida: salida, error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: '' } : null };
  }

  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusProlog.correr);
    r.mensaje = limpio(r.mensaje);
    if (!r.preparado) r.salida = [SIN_EMPEZAR];
    return r;
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).pro = { ejecutar: ejecutar, comprobar: comprobar };
})(typeof self !== 'undefined' ? self : this);
