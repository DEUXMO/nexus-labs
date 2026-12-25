// Comprobador de los retos de Forth. Es la misma pieza en el navegador y en las pruebas automáticas.
// Un reto se comprueba con una lista de casos, escritos como datos (internal/contenido):
//   { salida: 'lo que muestra', usa: ['palabra', …], una_vez: ['12', …], pila_vacia: true, mensaje: 'si falla' }
//   { llama: 'doble', pila: [7], deja: [14], salida: 'lo que muestra', mensaje: 'si falla' }
// Con «llama» se usa la palabra que creó el alumno, con otros números en la pila, para saber si sirve siempre.
(function (raiz) {
  'use strict';

  // Los espacios de más no importan: el punto de Forth siempre deja uno detrás.
  function limpia(s) { return s.split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).join('\n').trim(); }
  function mayuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function pila(l) { return l.length ? '`' + l.join(' ') + '`' : 'la pila vacía'; }
  function sinNotas(codigo) { return codigo.replace(/(^|\s)\\\s.*$/gm, '$1').replace(/(^|\s)\(\s[^)\n]*\)/g, '$1').replace(/(^|\s)\."\s[^"\n]*"/g, '$1').toLowerCase().split(/\s+/); }

  // El primer motivo por el que un caso no se cumple, o '' si está bien. Si lo que falla es la pantalla entera, va con
  // «comparar»: el aula pone lo mostrado junto a lo esperado.
  function revisar(caso, codigo, base, correr) {
    if (caso.llama) {
      var r = correr(codigo, { llama: caso.llama, pila: caso.pila || [] });
      if (r.falta) return 'A tu programa le falta la palabra `' + caso.llama + '`. Se crea así: `: ' + caso.llama + ' … ;`.';
      var antes = 'Probé `' + (caso.pila || []).concat(caso.llama).join(' ') + '`. ';
      if (r.error) return caso.mensaje || antes + r.error.mensaje;
      if ((r.deja || []).join(' ') !== caso.deja.join(' ')) return caso.mensaje || antes + 'Deja ' + pila(r.deja) + ', y debería dejar ' + pila(caso.deja) + '.';
      if (caso.salida !== undefined && limpia(r.texto) !== caso.salida) {
        return caso.mensaje || antes + (limpia(r.texto) ? 'Muestra «' + limpia(r.texto) + '»' : 'No muestra nada') + ', y ' + (caso.salida ? 'debería mostrar «' + caso.salida + '».' : 'no debería mostrar nada.');
      }
      return '';
    }
    if (caso.salida !== undefined && limpia(base.texto) !== caso.salida) {
      if (caso.mensaje) return caso.mensaje;
      if (!limpia(base.texto)) return 'Tu programa no muestra nada. Debería mostrar «' + caso.salida.replace('\n', ' ⏎ ') + '».' + (base.pila.length ? ' El resultado se quedó en la pila: para verlo se usa el punto, `.`.' : '');
      return { mensaje: 'Tu programa funciona, pero no muestra lo que pide la tarea.', comparar: { tuyo: limpia(base.texto), esperado: caso.salida } };
    }
    var i, palabras = sinNotas(codigo);
    for (i = 0; i < (caso.usa || []).length; i++) if (palabras.indexOf(caso.usa[i]) < 0) return caso.mensaje || 'El resultado está bien, pero falta usar `' + caso.usa[i] + '`.';
    for (i = 0; i < (caso.una_vez || []).length; i++) {
      if (palabras.filter(function (p) { return p === caso.una_vez[i]; }).length !== 1) return caso.mensaje || 'El número ' + caso.una_vez[i] + ' tiene que aparecer una sola vez.';
    }
    if (caso.pila_vacia && base.pila.length) return caso.mensaje || 'Al terminar sobra algo en la pila: ' + pila(base.pila) + '.';
    return '';
  }

  // correr(codigo, extra) es NexusForth.correr.
  function evaluar(spec, codigo, correr) {
    var base = correr(codigo);
    var res = { aprobado: false, mensaje: '', detalle: [], linea: null, original: '', base: base };
    if (base.error) {
      res.mensaje = base.error.mensaje;
      res.linea = base.error.linea;
      return res;
    }
    var casos = (spec && spec.casos) || [];
    if (!casos.length) { res.mensaje = 'Este reto no tiene comprobación.'; return res; }
    if (!sinNotas(codigo).join('') && !base.texto) { res.mensaje = 'Todavía no hay nada que ejecutar. Fíjate en el ejemplo para empezar.'; return res; }
    for (var i = 0; i < casos.length; i++) {
      var motivo = revisar(casos[i], codigo, base, correr);
      if (motivo) { res.mensaje = mayuscula(motivo.mensaje || motivo); res.comparar = motivo.comparar || null; return res; }
    }
    res.aprobado = true;
    res.mensaje = 'Reto superado.';
    return res;
  }

  // ---------- Lo que usa el trabajador (trabajador.js) ----------

  function limpio(s) { return s.replace(/`/g, ''); }
  function informe(r) {
    var salida = r.texto ? r.texto.replace(/\n$/, '').split('\n').map(function (l) { return l.replace(/ +$/, ''); }) : [];
    if (r.pila.length) salida.push('', 'En la pila ' + (r.pila.length === 1 ? 'queda' : 'quedan') + ': ' + r.pila.slice(-12).join(' '));
    else if (!r.error && !salida.length) salida.push('El programa terminó sin mostrar nada.');
    return salida[0] === '' ? salida.slice(1) : salida;
  }
  function ejecutar(codigo) {
    var r = raiz.NexusForth.correr(codigo);
    return { salida: informe(r), error: r.error ? { linea: r.error.linea, mensaje: limpio(r.error.mensaje), original: '' } : null };
  }
  function comprobar(spec, codigo) {
    var r = evaluar(spec, codigo, raiz.NexusForth.correr);
    r.mensaje = limpio(r.mensaje);
    r.salida = informe(r.base);
    delete r.base;
    return r;
  }
  // La pila después de cada línea; nada en las líneas vacías, en las notas y mientras se crea una palabra.
  function lateral(codigo) {
    var filas = raiz.NexusForth.correr(codigo).porLinea;
    return Array.prototype.map.call(filas, function (p) { return !p ? '' : p.length ? (p.length > 4 ? '… ' : '') + p.slice(-4).join(' ') : 'vacía'; });
  }

  if (typeof module === 'object' && module.exports) module.exports = { evaluar: evaluar };
  else (raiz.NexusMotores = raiz.NexusMotores || {}).for = { ejecutar: ejecutar, comprobar: comprobar, lateral: lateral };
})(typeof self !== 'undefined' ? self : this);
