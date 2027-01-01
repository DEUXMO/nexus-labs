// Lee lo que escriben las herramientas de red en la terminal: los paquetes de tcpdump, el resumen de ping y los
// errores más comunes. No inventa nada: si no lo reconoce, no dice nada.
(function (root) {
  'use strict';

  var LINEA = /^(\d\d:\d\d:\d\d\.\d+) IP6? (\S+) > (\S+): (.*)$/;
  var PASOS = { S: 'SYN', 'S.': 'SYN-ACK', '.': 'ACK', 'F.': 'FIN', F: 'FIN', 'FP.': 'FIN', R: 'RST', 'R.': 'RST', 'P.': 'Datos' };

  // «203.0.113.10.80» es la dirección y el puerto; «203.0.113.10», solo la dirección.
  function lado(t) {
    var m = /^(\d+\.\d+\.\d+\.\d+)(?:\.(\d+))?$/.exec(t) || /^([0-9a-f:]+)(?:\.(\d+))?$/i.exec(t);
    return m ? { ip: m[1], puerto: m[2] || '' } : { ip: t, puerto: '' };
  }

  function paquete(linea) {
    var m = LINEA.exec(linea.trim());
    if (!m) return null;
    var p = { hora: m[1], origen: lado(m[2]), destino: lado(m[3]), info: m[4], banderas: '', protocolo: '', paso: '' };
    var f = /^Flags \[([^\]]+)\]/.exec(m[4]);
    var http = /: HTTP: (.+)$/.exec(m[4]);
    if (f) {
      p.banderas = f[1];
      p.protocolo = http ? 'HTTP / TCP' : 'TCP';
      p.paso = PASOS[f[1]] || f[1];
      if (http) p.paso = http[1].replace(/^HTTP\/[\d.]+ /, '').replace(/ HTTP\/[\d.]+$/, '');
    } else if (/^ICMP6?\b/.test(m[4])) {
      p.protocolo = 'ICMP';
      p.paso = /echo request/.test(m[4]) ? 'ping: pregunta' : /echo reply/.test(m[4]) ? 'ping: respuesta' : m[4].replace(/^ICMP6?,? /, '').split(',')[0];
    } else if (p.origen.puerto === '53' || p.destino.puerto === '53') {
      p.protocolo = 'DNS / UDP';
      p.paso = p.destino.puerto === '53' ? 'Pregunta DNS' : 'Respuesta DNS';
    } else {
      p.protocolo = 'UDP';
      p.paso = 'Datos';
    }
    return p;
  }

  function paquetes(texto) {
    return texto.split(/\r?\n/).map(paquete).filter(Boolean);
  }

  // Qué conviene decirle al alumno de lo último que salió en la terminal: { nivel, titulo, texto } o null.
  function aviso(texto, cortada) {
    var ping = /(\d+) packets transmitted, (\d+) packets received/.exec(texto);
    var hay = function (re) { return re.test(texto); };
    if (cortada) return { nivel: 'aviso', titulo: 'Orden detenida a los ' + cortada + ' s', texto: 'No terminaba sola y se pulsó Ctrl+C. Ponle un límite: `ping -c 3` o `tcpdump -c 6`.' };
    if (hay(/Cannot open network namespace "([^"]+)"/)) return { nivel: 'error', titulo: 'Ese equipo no existe', texto: 'Mira los nombres con `ip netns list`.' };
    if (hay(/Operation not permitted|Permission denied|you must be root|don't have permission/i)) return { nivel: 'error', titulo: 'Falta sudo', texto: 'Las órdenes de red cambian el equipo entero y piden permiso. Escribe `sudo` delante.' };
    if (hay(/can't parse filter expression|syntax error/)) return { nivel: 'error', titulo: 'El filtro de tcpdump está mal escrito', texto: "Revísalo palabra por palabra y déjalo entre comillas simples: `'tcp port 80'`." };
    if (hay(/Network (is )?unreachable/i)) return { nivel: 'error', titulo: 'No hay camino hasta ese destino', texto: 'El paquete ni siquiera salió. Mira si la interfaz está encendida y si hay una ruta: `ip -br addr` e `ip route`.' };
    if (hay(/Nexthop has invalid gateway/)) return { nivel: 'error', titulo: 'Esa puerta de salida no está al lado', texto: 'La puerta debe ser un vecino directo, en una de tus propias redes.' };
    if (hay(/File exists/)) return { nivel: 'aviso', titulo: 'Eso ya existe', texto: 'Ya hay una dirección, ruta o interfaz igual. Mírala antes de añadirla otra vez.' };
    if (hay(/command not found|: not found/)) return { nivel: 'error', titulo: 'Esa orden no existe', texto: 'Revisa que esté bien escrita.' };
    if (!ping) return null;
    var enviados = Number(ping[1]), recibidos = Number(ping[2]);
    if (recibidos >= enviados) return { nivel: 'ok', titulo: enviados + ' paquetes enviados, ' + recibidos + ' recibidos', texto: 'El paquete llegó y la respuesta supo volver.' };
    if (recibidos) return { nivel: 'aviso', titulo: enviados + ' paquetes enviados, ' + recibidos + ' recibidos', texto: 'Se perdió una parte por el camino.' };
    return { nivel: 'error', titulo: enviados + ' paquetes enviados, 0 recibidos (100 % de pérdida)', texto: 'O no llegó, o llegó y la respuesta no supo volver. Mira las rutas de ida y las de vuelta.' };
  }

  root.RedesCaptura = { paquetes: paquetes, aviso: aviso };
})(typeof globalThis !== 'undefined' ? globalThis : window);
