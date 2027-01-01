// Convierte lo que escribe nexus-mapa (dentro de la máquina) en lo que dibuja la página.
(function (root) {
  'use strict';

  // → { casa: { interfaces: [{ nombre, estado, dirs }], rutas: [{ destino, via, interfaz }], reenvia }, … }
  // y, aparte, las reglas de router: mapa.router.nat y mapa.router.filtro = { politica, reglas: [...] }
  function leer(texto) {
    var mapa = {};
    texto.split(/^@@/m).slice(1).forEach(function (bloque) {
      var fin = bloque.indexOf('\n');
      var quien = bloque.slice(0, fin).trim().split(' ');
      var lineas = bloque.slice(fin + 1).split('\n').filter(function (l) { return l.trim(); });
      var e = mapa[quien[0]] = mapa[quien[0]] || { interfaces: [], rutas: [], reenvia: false };
      if (quien[1] === 'addr') e.interfaces = lineas.map(interfaz).filter(function (i) { return i.nombre !== 'lo'; });
      else if (quien[1] === 'route') e.rutas = lineas.map(ruta);
      else if (quien[1] === 'reenvio') e.reenvia = lineas[0] === '1';
      else if (quien[1]) e[quien[1]] = reglas(lineas);
    });
    return mapa;
  }

  function interfaz(l) {
    var p = l.trim().split(/\s+/);
    return { nombre: p[0].split('@')[0], estado: p[1], dirs: p.slice(2).filter(function (d) { return !/^fe80/.test(d); }) };
  }
  function ruta(l) {
    var p = l.trim().split(/\s+/);
    var de = function (k) { var i = p.indexOf(k); return i < 0 ? '' : p[i + 1]; };
    return { destino: p[0], via: de('via'), interfaz: de('dev') };
  }
  function reglas(lineas) {
    var cab = /policy (\w+)/.exec(lineas[0] || '');
    return {
      politica: cab ? cab[1] : '',
      reglas: lineas.slice(2).map(function (l) {
        var p = l.trim().split(/\s+/);
        return { paquetes: p[0], bytes: p[1], accion: p[2], entra: p[5], sale: p[6], origen: p[7], destino: p[8], mas: p.slice(9).join(' '), proto: { 6: 'tcp', 17: 'udp', 1: 'icmp', 0: 'todo' }[p[3]] || p[3] };
      })
    };
  }

  // ¿Casa sale traducida por router? Una regla que cambia el origen al salir por eth1.
  function conNat(mapa) {
    var r = mapa.router && mapa.router.nat;
    return !!r && r.reglas.some(function (x) { return /^(MASQUERADE|SNAT)$/.test(x.accion) && (x.sale === 'eth1' || x.sale === '*'); });
  }

  root.RedesMapa = { leer: leer, conNat: conNat };
})(typeof globalThis !== 'undefined' ? globalThis : window);
