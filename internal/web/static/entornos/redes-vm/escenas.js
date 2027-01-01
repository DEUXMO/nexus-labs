// Cómo empieza cada reto. La máquina ya trae los cuatro equipos armados y sin NAT (scripts/entorno-redes-vm);
// una escena es lo que cambia sobre eso. Corre como root por el canal oculto, antes de que el alumno escriba.
(function (root) {
  'use strict';

  var NAT = 'en router iptables -t nat -A POSTROUTING -s 10.10.0.0/24 -o eth1 -j MASQUERADE';
  // Equipos sueltos, para los retos que arman algo aparte de la red principal.
  var SUELTOS = ['for e in pc1 pc2; do ip netns add $e; ip -n $e link set lo up; done'];
  var SEIS = [
    'ip -n casa -6 addr add 2001:db8:10::2/64 dev eth0 nodad',
    'ip -n router -6 addr add 2001:db8:10::1/64 dev eth0 nodad',
    'ip -n router -6 addr add 2001:db8:100::2/64 dev eth1 nodad',
    'ip -n internet -6 addr add 2001:db8:100::1/64 dev eth0 nodad',
    'ip -n internet -6 addr add 2001:db8:113::1/64 dev eth1 nodad',
    'ip -n web -6 addr add 2001:db8:113::10/64 dev eth0 nodad',
    'for e in router internet; do en $e sysctl -qw net.ipv6.conf.all.forwarding=1; done',
    'ip -n router -6 route add default via 2001:db8:100::1',
    'ip -n internet -6 route add 2001:db8:10::/64 via 2001:db8:100::2',
    'ip -n web -6 route add default via 2001:db8:113::1'
  ];
  // Un cliente de casa que pide /salud cada segundo: así hay algo que capturar.
  var CLIENTE = "ip netns exec casa setsid sh -c 'while :; do curl -s -m 2 http://203.0.113.10/salud; sleep 1; done' >/dev/null 2>&1 </dev/null &";
  var SIN_DIRECCIONES = [
    'for e in casa router internet web; do ip -n $e addr flush scope global; en $e sysctl -qw net.ipv4.ip_forward=0; done'
  ];

  var ESCENAS = {
    base: [],
    nat: [NAT],
    mascara: ['ip -n casa addr flush dev eth0 scope global', 'ip -n casa addr add 10.10.0.130/25 dev eth0'],
    cable: SUELTOS,
    puente: ['ip netns add switch', 'ip -n switch link set lo up',
      'for n in 1 2 3; do ip netns add pc$n; ip link add name nx0 type veth peer name nx1; ip link set nx0 netns pc$n name eth0; ip link set nx1 netns switch name p$n; ip -n pc$n link set lo up; ip -n pc$n addr add 10.30.0.$n/24 dev eth0; ip -n pc$n link set eth0 up; done'],
    vecino: ['ip -n casa neigh replace 10.10.0.1 lladdr 02:00:00:00:00:99 nud permanent dev eth0'],
    seis: [NAT].concat(SEIS),
    'sin-salida': [NAT, 'ip -n casa route del default'],
    'sin-reenvio': [NAT, 'en router sysctl -qw net.ipv4.ip_forward=0'],
    'nat-mal': ['en router iptables -t nat -A POSTROUTING -s 10.10.0.0/24 -o eth0 -j MASQUERADE'],
    publicar: [NAT, 'mkdir -p /tmp/sitio', "echo 'Hola desde casa' > /tmp/sitio/index.html",
      "printf 'pid /tmp/casa.pid;\\nerror_log /dev/null;\\nevents {}\\nhttp { access_log off; server { listen 8000; root /tmp/sitio; } }\\n' > /tmp/casa.conf",
      'en casa nginx -c /tmp/casa.conf'],
    'enlace-caido': [NAT, 'ip -n internet link set eth1 down'],
    bucle: [NAT, 'ip -n internet route add 203.0.113.0/25 via 198.51.100.2'],
    vuelta: [NAT, 'ip -n web route replace 198.51.100.0/30 via 203.0.113.99'],
    trafico: [NAT, CLIENTE],
    intruso: [NAT, CLIENTE, 'ip -n internet addr add 203.0.113.66/24 dev eth1',
      "ip netns exec internet setsid ping -I 203.0.113.66 203.0.113.10 >/dev/null 2>&1 </dev/null &"],
    orden: [NAT, 'en router iptables -A FORWARD -i eth0 -j ACCEPT', 'en router iptables -A FORWARD -p tcp --dport 8080 -j DROP'],
    silencio: [NAT, 'en router iptables -A FORWARD -p tcp --dport 8080 -j DROP'],
    vacio: ['killall nginx dnsmasq', 'for e in casa router internet web; do ip netns del $e; done'],
    cables: SIN_DIRECCIONES,
    entrega: [NAT, 'en router iptables -P FORWARD DROP',
      'en router iptables -A FORWARD -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT',
      'en router iptables -A FORWARD -i eth0 -p tcp --dport 80 -j ACCEPT']
  };

  // El guion entero de una escena; «en EQUIPO ORDEN» corre la orden dentro de ese equipo.
  function guion(nombre) {
    var pasos = ESCENAS[nombre];
    if (!pasos) throw new Error('No existe la escena «' + nombre + '».');
    return ['set -e', 'en() { ip netns exec "$@"; }'].concat(pasos).join('\n') + '\n';
  }

  root.RedesEscenas = { guion: guion, nombres: Object.keys(ESCENAS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
