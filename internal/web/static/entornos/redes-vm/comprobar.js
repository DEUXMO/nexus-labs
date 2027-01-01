// Cada reto se revisa mirando cómo quedó la red, no el texto de las órdenes: se prueba de verdad si un equipo llega a
// otro. Donde la tarea es leer o capturar, se mira el archivo que dejó el alumno o los paquetes que capturó.
//   ctx.orden(cmd, espera)  corre «cmd» como root en /home/alumno y devuelve { rc, out }
//   ctx.paquetes()          los paquetes que tcpdump enseñó en la terminal (captura.js)
// Cada revisión devuelve '' si está bien, o qué falta.
(function (root) {
  'use strict';

  var ESPERA = 25000;

  function en(c, equipo, cmd) { return c.orden('ip netns exec ' + equipo + ' ' + cmd, ESPERA); }
  async function bien(c, equipo, cmd) { return (await en(c, equipo, cmd)).rc === 0; }
  async function sale(c, equipo, cmd) { return (await en(c, equipo, cmd)).out; }
  function llega(c, equipo, ip) { return bien(c, equipo, 'ping -c 2 -W 1 ' + ip); }
  async function leer(c, archivo) {
    var r = await c.orden('head -c 20000 /home/alumno/' + archivo + ' 2>/dev/null');
    return r.out.trim();
  }
  // Las palabras de respuesta.txt, en minúsculas y sin adornos.
  async function respuesta(c) {
    return (await leer(c, 'respuesta.txt')).toLowerCase().split(/[\s,;]+/).filter(Boolean);
  }
  var SIN_RESPUESTA = 'Todavía no hay nada en respuesta.txt. Guárdala así: echo TU-RESPUESTA > respuesta.txt';
  function direcciones(texto) { return texto.match(/inet6? \S+/g) || []; }
  async function tiene(c, equipo, interfaz, dir) {
    return direcciones(await sale(c, equipo, 'ip addr show dev ' + interfaz)).some(function (l) { return l.split(' ')[1] === dir; });
  }
  // Una punta de un cable: [su número, el de la otra punta, sus marcas]. Las marcas dicen si el alumno la encendió.
  // «operstate» no sirve para eso: Linux lo actualiza después, hasta un segundo más tarde, y una respuesta correcta salía mal.
  async function punta(c, equipo, interfaz) {
    var d = '/sys/class/net/' + interfaz + '/';
    return (await sale(c, equipo, 'cat ' + d + 'ifindex ' + d + 'iflink ' + d + 'flags')).trim().split('\n');
  }
  function encendida(marcas) { return (parseInt(marcas, 16) & 1) === 1; }
  // El saludo TLS cuesta mucho en un procesador emulado: en un equipo lento tarda varios segundos.
  async function web(c, equipo, url, mas) {
    return sale(c, equipo, 'curl -s -o /dev/null ' + (/^https/.test(url) ? '-m 12' : '--connect-timeout 3 -m 8') + " -w '%{http_code}' " + (mas || '') + ' ' + url);
  }
  // Reglas de una cadena con sus contadores: [{ pkts, accion, resto }]
  async function reglas(c, cadena, tabla) {
    var t = await sale(c, 'router', 'iptables ' + (tabla ? '-t ' + tabla + ' ' : '') + '-L ' + cadena + ' -v -n -x');
    return t.split('\n').slice(2).map(function (l) {
      var p = l.trim().split(/\s+/);
      return p.length > 6 ? { pkts: Number(p[0]), accion: p[2], entra: p[5], sale: p[6], origen: p[7], resto: l } : null;
    }).filter(Boolean);
  }
  async function politica(c) { return (/policy (\w+)/.exec(await sale(c, 'router', 'iptables -L FORWARD -n')) || [])[1]; }
  async function reenvia(c, equipo) { return (await sale(c, equipo, 'cat /proc/sys/net/ipv4/ip_forward')).trim() === '1'; }
  function pcap(c, archivo) { return c.orden('tcpdump -nn -r /home/alumno/' + archivo + ' 2>/dev/null', ESPERA).then(function (r) { return root.RedesCaptura.paquetes(r.out); }); }
  function esPuerto(p, n) { return p.origen.puerto === n || p.destino.puerto === n; }
  var UNA = 'Escribe una sola respuesta en respuesta.txt.';

  async function una(c, buenas, pista) {
    var r = await respuesta(c);
    if (!r.length) return SIN_RESPUESTA;
    if (r.length > 1) return UNA;
    return buenas.indexOf(r[0]) >= 0 ? '' : pista;
  }
  async function bloqueo8080(c, accion) {
    if ((await web(c, 'casa', 'http://203.0.113.10/salud')) !== '200') return 'Ahora casa tampoco llega al puerto 80. Solo hay que cortar el 8080.';
    if ((await web(c, 'casa', 'http://203.0.113.10:8080/')) !== '000') return 'casa todavía entra al puerto 8080 de web.';
    var r = (await reglas(c, 'FORWARD')).filter(function (x) { return x.accion === accion && /dpt:8080/.test(x.resto); });
    return r.length ? '' : 'El 8080 ya no responde, pero no por una regla ' + accion + ' en la cadena FORWARD de router.';
  }

  var RETOS = {
    // ---------- RED-1 ----------
    'RED-1.1.1': function (c) { return una(c, ['10.10.0.2/24'], 'No es esa. Busca la línea de eth0 en casa y copia la dirección con su máscara, las dos partes.'); },
    'RED-1.2.1': async function (c) {
      var r = await respuesta(c);
      if (!r.length) return SIN_RESPUESTA;
      if (r.length !== 2) return 'Van dos direcciones: la de la red y la de difusión, separadas por un espacio.';
      if (r[0].replace('/25', '') !== '10.10.0.128') return 'La dirección de red no es ' + r[0] + '. Con /25 cada red tiene 128 direcciones: la primera mitad empieza en .0 y la segunda en .128.';
      return r[1] === '10.10.0.255' ? '' : 'La red está bien. La de difusión es la última dirección de esa mitad.';
    },
    'RED-1.3.1': async function (c) {
      if (!(await bien(c, 'casa', 'ip link show dev lab0'))) return 'casa todavía no tiene la interfaz lab0.';
      if (!(await tiene(c, 'casa', 'lab0', '10.20.0.1/24'))) return 'lab0 existe, pero no tiene la dirección 10.20.0.1/24.';
      return /<[^>]*\bUP\b/.test(await sale(c, 'casa', 'ip link show dev lab0')) ? '' : 'lab0 tiene su dirección, pero está apagada.';
    },
    'RED-1.4.1': async function (c) {
      if (!(await tiene(c, 'casa', 'eth0', '10.10.0.130/24'))) return 'eth0 de casa debe tener 10.10.0.130 con la máscara /24, la misma que usa router.';
      if (await tiene(c, 'casa', 'eth0', '10.10.0.130/25')) return 'Ya pusiste la buena, pero la dirección con /25 sigue ahí. Quítala con ip addr del.';
      return (await llega(c, 'casa', '10.10.0.1')) ? '' : 'La máscara está bien, pero casa no llega a 10.10.0.1.';
    },

    // ---------- RED-2 ----------
    'RED-2.1.1': async function (c) {
      var mac = (await sale(c, 'router', 'cat /sys/class/net/eth0/address')).trim();
      return una(c, [mac], 'Esa no es la dirección MAC de router en la red de casa. En ip neigh va después de «lladdr».');
    },
    'RED-2.2.1': async function (c) {
      if (!(await tiene(c, 'pc1', 'eth0', '10.30.0.1/24'))) return 'pc1 necesita una interfaz eth0 con 10.30.0.1/24.';
      if (!(await tiene(c, 'pc2', 'eth0', '10.30.0.2/24'))) return 'pc2 necesita una interfaz eth0 con 10.30.0.2/24.';
      return (await llega(c, 'pc1', '10.30.0.2')) ? '' : 'Las direcciones están, pero pc1 no llega a pc2. ¿Están encendidas las dos puntas del cable?';
    },
    'RED-2.3.1': async function (c) {
      var puertos = await sale(c, 'switch', 'bridge link');
      var faltan = ['p1', 'p2', 'p3'].filter(function (p) { return !new RegExp('\\b' + p + '(@\\S+)?:').test(puertos); });
      if (faltan.length) return 'Falta conectar al puente: ' + faltan.join(', ') + '.';
      if (!(await llega(c, 'pc1', '10.30.0.3'))) return 'Los tres cables están en el puente, pero pc1 no llega a pc3. Mira si están encendidos el puente y sus puertos.';
      return (await llega(c, 'pc2', '10.30.0.3')) ? '' : 'pc2 todavía no llega a pc3.';
    },
    'RED-2.4.1': async function (c) {
      if (/02:00:00:00:00:99/.test(await sale(c, 'casa', 'ip neigh'))) return 'casa sigue usando la MAC falsa 02:00:00:00:00:99 para hablar con 10.10.0.1.';
      return (await llega(c, 'casa', '10.10.0.1')) ? '' : 'La MAC falsa ya no está, pero casa no llega a router.';
    },

    // ---------- RED-3 ----------
    'RED-3.1.1': async function (c) {
      var m = /inet6 (fe80::[0-9a-f:]+)\/64/.exec(await sale(c, 'router', 'ip -6 addr show dev eth0'));
      return una(c, m ? [m[1], m[1] + '/64', m[1] + '%eth0'] : [], 'No es esa. Busca en router la dirección de eth0 que empieza por fe80.');
    },
    'RED-3.2.1': async function (c) {
      if (!(await tiene(c, 'casa', 'eth0', '2001:db8:10::2/64'))) return 'eth0 de casa necesita 2001:db8:10::2/64.';
      if (!(await tiene(c, 'router', 'eth0', '2001:db8:10::1/64'))) return 'eth0 de router necesita 2001:db8:10::1/64.';
      return (await bien(c, 'casa', 'ping -6 -c 2 -W 2 2001:db8:10::1')) ? '' : 'Las direcciones están, pero casa no llega a router por IPv6.';
    },
    'RED-3.3.1': function (c) { return una(c, ['2001:db8:10::1'], 'Todavía no. Quita los ceros de la izquierda de cada grupo y cambia la fila de grupos en cero por ::, una sola vez.'); },
    'RED-3.4.1': async function (c) {
      if ((await web(c, 'casa', "'http://[2001:db8:113::10]/salud'")) !== '200') {
        return /^default/m.test(await sale(c, 'casa', 'ip -6 route')) ? 'casa ya tiene salida por IPv6, pero no llega a web. La puerta es 2001:db8:10::1.' : 'casa todavía no tiene ruta por defecto en IPv6.';
      }
      return (await web(c, 'casa', 'http://203.0.113.10/salud')) === '200' ? '' : 'IPv6 ya funciona, pero ahora IPv4 no. Tienen que servir las dos.';
    },

    // ---------- RED-4 ----------
    'RED-4.1.1': function (c) { return una(c, ['10.10.0.1'], 'Esa no es la puerta que usa casa. Va después de la palabra «via».'); },
    'RED-4.2.1': async function (c) {
      if (!/^default via 10\.10\.0\.1 /m.test(await sale(c, 'casa', 'ip route'))) return 'casa todavía no tiene una ruta por defecto hacia router (10.10.0.1).';
      return (await web(c, 'casa', 'http://203.0.113.10/salud')) === '200' ? '' : 'La ruta está, pero casa no llega a web.';
    },
    'RED-4.3.1': async function (c) {
      if ((await reglas(c, 'POSTROUTING', 'nat')).length) return 'Aquí no se usa NAT: el reto es enseñar el camino de vuelta con rutas. Quita la regla con iptables -t nat -F.';
      if (!/10\.10\.0\.0\/24 via 203\.0\.113\.1/.test(await sale(c, 'web', 'ip route'))) return 'web todavía no sabe por dónde se vuelve a 10.10.0.0/24.';
      if (!/10\.10\.0\.0\/24 via 198\.51\.100\.2/.test(await sale(c, 'internet', 'ip route'))) return 'web ya sabe volver, pero internet no: también necesita una ruta hacia 10.10.0.0/24.';
      return (await llega(c, 'casa', '203.0.113.10')) ? '' : 'Las dos rutas están, pero casa no recibe respuesta de web.';
    },
    'RED-4.4.1': async function (c) {
      if (!(await reenvia(c, 'router'))) return 'router sigue sin reenviar: net.ipv4.ip_forward vale 0.';
      return (await llega(c, 'casa', '203.0.113.10')) ? '' : 'El reenvío está encendido, pero casa no llega a web.';
    },

    // ---------- RED-5 ----------
    'RED-5.1.1': function (c) { return una(c, ['web'], 'No es ese. Pregunta en cada equipo por dónde se va a 10.10.0.2 y quédate con el que recibe el ping y no sabe responder.'); },
    'RED-5.2.1': async function (c) {
      var r = (await reglas(c, 'POSTROUTING', 'nat')).filter(function (x) { return x.accion === 'MASQUERADE' && x.sale === 'eth1'; });
      if (!r.length) return 'router todavía no tiene una regla MASQUERADE que salga por eth1.';
      return (await llega(c, 'casa', '203.0.113.10')) ? '' : 'La regla está, pero casa no recibe respuesta. ¿El origen es 10.10.0.0/24?';
    },
    'RED-5.3.1': async function (c) {
      var r = await reglas(c, 'POSTROUTING', 'nat');
      if (r.some(function (x) { return x.sale === 'eth0'; })) return 'La regla que sale por eth0 sigue ahí y no hace falta. Bórrala con -D.';
      if (!r.some(function (x) { return x.accion === 'MASQUERADE' && x.sale === 'eth1'; })) return 'Falta la regla buena: la que sale por eth1.';
      return (await llega(c, 'casa', '203.0.113.10')) ? '' : 'La regla está en eth1, pero casa no recibe respuesta.';
    },
    'RED-5.4.1': async function (c) {
      var t = await sale(c, 'internet', 'curl -s -m 3 http://198.51.100.2:8080/');
      if (/Hola desde casa/.test(t)) return '';
      return /DNAT/.test(await sale(c, 'router', 'iptables -t nat -L PREROUTING -n')) ? 'Hay una regla DNAT, pero internet no ve la página de casa. Revisa el puerto (8080) y el destino (10.10.0.2:8000).' : 'Falta la regla DNAT en la cadena PREROUTING de router.';
    },

    // ---------- RED-6 ----------
    'RED-6.1.1': function (c) { return una(c, ['198.51.100.1'], 'Ese no es el segundo salto. En traceroute, cada línea numerada es un equipo del camino.'); },
    'RED-6.2.1': async function (c) { return (await web(c, 'casa', 'http://203.0.113.10/salud')) === '200' ? '' : 'casa sigue sin llegar a web. Busca en cada equipo una interfaz que diga DOWN.'; },
    'RED-6.3.1': async function (c) {
      if (/via 198\.51\.100\.2/.test(await sale(c, 'internet', 'ip route'))) return 'internet todavía devuelve a router lo que va para web.';
      return (await llega(c, 'casa', '203.0.113.10')) ? '' : 'La ruta mala ya no está, pero casa no llega a web. ¿Borraste también la de 203.0.113.0/24?';
    },
    'RED-6.4.1': async function (c) {
      if (/via 203\.0\.113\.99/.test(await sale(c, 'web', 'ip route'))) return 'web sigue mandando las respuestas a 203.0.113.99, que no existe.';
      return (await llega(c, 'casa', '203.0.113.10')) ? '' : 'web ya no usa la puerta mala, pero le falta la buena: 203.0.113.1.';
    },

    // ---------- RED-7 ----------
    'RED-7.1.1': async function (c) {
      var p = c.paquetes();
      if (!p.length) return 'Todavía no hay paquetes capturados en la terminal.';
      if (p.some(function (x) { return !esPuerto(x, '80'); })) return "Se coló tráfico que no es del puerto 80. Usa el filtro 'tcp port 80'. Con «Limpiar» empiezas otra captura.";
      if (p.length < 6) return 'Van ' + p.length + ' paquetes. Captura 6 con -c 6.';
      return p.some(function (x) { return x.origen.ip === '198.51.100.2' || x.destino.ip === '198.51.100.2'; }) ? '' : 'Esos paquetes no son de eth1 de router: ahí el origen ya es 198.51.100.2.';
    },
    'RED-7.2.1': async function (c) {
      if ((await c.orden('test -s /home/alumno/salud.pcap')).rc !== 0) return 'No existe salud.pcap. Guárdala con la opción -w salud.pcap.';
      var p = await pcap(c, 'salud.pcap');
      if (!p.length) return 'salud.pcap no tiene paquetes. Si lo hiciste con «>», ese archivo es texto: usa -w.';
      if (p.some(function (x) { return !esPuerto(x, '80'); })) return 'En salud.pcap hay tráfico que no es del puerto 80.';
      return p.length >= 10 ? '' : 'salud.pcap tiene ' + p.length + ' paquetes y hacen falta 10.';
    },
    'RED-7.3.1': function (c) { return una(c, ['203.0.113.10', '203.0.113.10.80', '203.0.113.10:80'], 'Ese no es quien contesta. Busca la línea con Flags [S.] y mira la dirección de la izquierda.'); },
    'RED-7.4.1': function (c) { return una(c, ['203.0.113.66'], 'No es esa. En web, filtra solo icmp y mira quién manda los «echo request».'); },

    // ---------- RED-8 ----------
    'RED-8.1.1': async function (c) {
      var antes = (await reglas(c, 'FORWARD')).filter(function (x) { return x.accion === 'DROP' && /dpt:8080/.test(x.resto); });
      var mal = antes.length ? '' : 'router todavía no tiene en FORWARD una regla DROP para el puerto 8080.';
      if (mal) return mal;
      if (!antes.some(function (x) { return x.pkts > 0; })) return 'La regla está, pero su contador sigue en 0. Intenta entrar al 8080 desde casa para probarla.';
      return bloqueo8080(c, 'DROP');
    },
    'RED-8.2.1': function (c) { return bloqueo8080(c, 'DROP'); },
    'RED-8.3.1': async function (c) {
      if ((await reglas(c, 'FORWARD')).some(function (x) { return x.accion === 'DROP' && /dpt:8080/.test(x.resto); })) return 'La regla DROP sigue ahí. Cámbiala por REJECT.';
      return bloqueo8080(c, 'REJECT');
    },
    'RED-8.4.1': async function (c) {
      if ((await politica(c)) !== 'DROP') return 'La política de FORWARD sigue en ACCEPT: lo que no nombres, pasa.';
      if ((await web(c, 'casa', 'http://203.0.113.10/salud')) !== '200') return 'casa no llega al puerto 80 de web. ¿Dejas volver las respuestas (ESTABLISHED,RELATED)?';
      if ((await web(c, 'casa', 'https://www.nexus.test/salud', '--resolve www.nexus.test:443:203.0.113.10')) !== '200') return 'El 80 pasa, pero el 443 no.';
      if ((await web(c, 'casa', 'http://203.0.113.10:8080/')) !== '000') return 'El panel del puerto 8080 sigue abierto.';
      return (await llega(c, 'casa', '203.0.113.10')) ? 'También pasa el ping, y no lo pediste. Abre solo los puertos 80 y 443.' : '';
    },

    // ---------- RED-9 ----------
    'RED-9.1.1': async function (c) {
      var r = await respuesta(c);
      if (!r.length) return SIN_RESPUESTA;
      if (r.indexOf('203.0.113.10') < 0) return 'Falta la dirección IPv4, la del registro A.';
      if (r.indexOf('2001:db8:113::10') < 0) return 'Falta la dirección IPv6, la del registro AAAA.';
      return r.length === 2 ? '' : 'Hay algo de más en respuesta.txt. Deja solo las dos direcciones.';
    },
    'RED-9.2.1': function (c) { return una(c, ['www.nexus.test', 'www.nexus.test.'], 'No es ese. Pregunta con -type=cname y copia el nombre de la derecha.'); },
    'RED-9.3.1': async function (c) {
      var t = await leer(c, 'cabeceras.txt');
      if (!t) return 'Todavía no existe cabeceras.txt.';
      if (!/^HTTP\/[\d.]+ 301/m.test(t)) return /^HTTP\//m.test(t) ? 'Ahí hay cabeceras, pero no las del salto 301. Pide /catalogo sin la barra final y sin -L.' : 'En cabeceras.txt no están las cabeceras. Pídelas con -I.';
      return una(c, ['http://www.nexus.test/catalogo/'], 'Esa no es la dirección nueva. Es lo que va después de «Location:».');
    },
    'RED-9.4.1': async function (c) {
      var t = await leer(c, 'certificado.txt');
      if (!t) return 'Todavía no existe certificado.txt, o está vacío.';
      if (!/CN ?= ?viejo\.nexus\.test/.test(t)) return 'Ahí no se ve el nombre viejo.nexus.test. Añade -subject, y usa -servername para pedir ese certificado y no otro.';
      return /notAfter=.*2025/.test(t) ? '' : 'Falta la fecha de vencimiento. Añade -enddate o -dates.';
    },

    // ---------- RED-10 ----------
    'RED-10.1.1': async function (c) {
      var lista = (await c.orden('ip netns list')).out;
      var falta = ['casa', 'router', 'internet', 'web'].filter(function (e) { return !new RegExp('^' + e + '\\b', 'm').test(lista); });
      if (falta.length) return 'Falta crear: ' + falta.join(', ') + '.';
      var cables = [['casa', 'eth0', 'router', 'eth0'], ['router', 'eth1', 'internet', 'eth0'], ['internet', 'eth1', 'web', 'eth0']];
      for (var i = 0; i < cables.length; i++) {
        var k = cables[i];
        var a = await punta(c, k[0], k[1]), b = await punta(c, k[2], k[3]);
        if (a.length !== 3 || b.length !== 3) return 'Falta el cable entre ' + k[1] + ' de ' + k[0] + ' y ' + k[3] + ' de ' + k[2] + '.';
        if (a[0] !== b[1] || b[0] !== a[1]) return k[1] + ' de ' + k[0] + ' y ' + k[3] + ' de ' + k[2] + ' no son las dos puntas del mismo cable.';
        if (!encendida(a[2]) || !encendida(b[2])) return 'El cable entre ' + k[0] + ' y ' + k[2] + ' está, pero falta encender una de sus puntas.';
      }
      return '';
    },
    'RED-10.2.1': async function (c) {
      var dirs = [['casa', 'eth0', '10.10.0.2/24'], ['router', 'eth0', '10.10.0.1/24'], ['router', 'eth1', '198.51.100.2/30'], ['internet', 'eth0', '198.51.100.1/30'], ['internet', 'eth1', '203.0.113.1/24'], ['web', 'eth0', '203.0.113.10/24']];
      for (var i = 0; i < dirs.length; i++) if (!(await tiene(c, dirs[i][0], dirs[i][1], dirs[i][2]))) return 'Falta ' + dirs[i][2] + ' en ' + dirs[i][1] + ' de ' + dirs[i][0] + '.';
      if (!/^default via 10\.10\.0\.1 /m.test(await sale(c, 'casa', 'ip route'))) return 'casa no tiene su ruta por defecto (10.10.0.1).';
      if (!/^default via 198\.51\.100\.1 /m.test(await sale(c, 'router', 'ip route'))) return 'router no tiene su ruta por defecto (198.51.100.1).';
      if (!/^198\.51\.100\.0\/30 via 203\.0\.113\.1 /m.test(await sale(c, 'web', 'ip route'))) return 'web no sabe volver a 198.51.100.0/30. Su puerta es 203.0.113.1.';
      if (!(await reenvia(c, 'router'))) return 'router no reenvía todavía (net.ipv4.ip_forward).';
      if (!(await reenvia(c, 'internet'))) return 'internet no reenvía todavía (net.ipv4.ip_forward).';
      return (await llega(c, 'router', '203.0.113.10')) ? '' : 'Está todo escrito, pero router no llega a web.';
    },
    'RED-10.3.1': async function (c) {
      if (!(await reglas(c, 'POSTROUTING', 'nat')).some(function (x) { return x.accion === 'MASQUERADE' && x.sale === 'eth1'; })) return 'Falta el NAT: MASQUERADE al salir por eth1.';
      if ((await politica(c)) !== 'DROP') return 'La política de FORWARD todavía no es DROP.';
      if ((await web(c, 'casa', 'http://203.0.113.10/salud')) !== '200') return 'casa no llega al puerto 80 de web. Revisa que pasen el 80 y las respuestas.';
      if ((await web(c, 'casa', 'http://203.0.113.10:8080/')) !== '000') return 'El puerto 8080 sigue abierto.';
      return (await llega(c, 'casa', '203.0.113.10')) ? 'El ping también pasa. Deja solo el puerto 80.' : '';
    },
    'RED-10.4.1': async function (c) {
      if ((await c.orden('test -s /home/alumno/entrega.pcap')).rc !== 0) return 'No existe entrega.pcap, o todavía está vacía.';
      var p = await pcap(c, 'entrega.pcap');
      if (!p.length) return 'entrega.pcap no tiene paquetes.';
      if (p.some(function (x) { return !esPuerto(x, '80'); })) return 'En entrega.pcap hay tráfico que no es del puerto 80.';
      if (!p.some(function (x) { return x.origen.ip === '198.51.100.2' && x.banderas === 'S'; })) return 'No se ve salir una conexión desde 198.51.100.2. Captura en eth1 de router y empieza a capturar antes de pedir la página.';
      return p.some(function (x) { return x.origen.ip === '203.0.113.10' && /^200/.test(x.paso); }) ? '' : 'Se ve la conexión, pero no la respuesta 200 de web. Captura unos paquetes más.';
    }
  };

  async function validar(id, ctx) {
    var revisar = RETOS[id];
    if (!revisar) return { ok: false, msg: 'Este reto no se revisa en el laboratorio de Redes.' };
    var falta = await revisar(ctx);
    return { ok: !falta, msg: falta || 'Bien hecho.' };
  }

  root.RedesComprobar = { validar: validar, retos: Object.keys(RETOS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
