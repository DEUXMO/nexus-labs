// Cómo empieza cada reto. La máquina trae la tienda con su pipeline y nada corriendo (scripts/entorno-nube-vm); una escena
// es lo que cambia sobre eso. Corre como root por el canal oculto, antes de que el alumno escriba.
(function (root) {
  'use strict';

  function archivo(nombre, lineas) { return "cat > " + nombre + " <<'FIN'\n" + lineas.join('\n') + '\nFIN'; }

  var PREPARAR = ['  - id: preparar', '    orden: go mod download'];
  var PRUEBAS = ['  - id: pruebas', '    orden: go test ./...'];
  var COMPILAR = ['  - id: compilar', '    orden: go build -o dist/tienda ./cmd/tienda'];
  var EMPAQUETAR = ['  - id: empaquetar', '    orden: tar -czf dist/tienda.tar.gz -C dist tienda', '    artefacto: dist/tienda.tar.gz'];
  var PUBLICAR = ['  - id: publicar', '    orden: nexus-publicar dist/tienda.tar.gz'];
  function flujo() {
    return archivo('.nexus-ci.yml', ['nombre: entrega-tienda'].concat([].concat.apply([], arguments)));
  }
  var E = ['etapas:'];

  var FALLO = "sed -i 's/ || socio//' envio.go"; // a los socios se les cobra el envío
  var CLAVE = 'clave-de-practica';
  // El almacén conoce la clave buena; el secreto ya guardado, solo si la escena lo pide.
  var ALMACEN = ["printf %s '" + CLAVE + "' | sha256sum | cut -d' ' -f1 > /srv/almacen/clave.sha256"];
  var SECRETO = ALMACEN.concat(["echo '" + CLAVE + "' | al 'nexus-ci secreto poner CLAVE_API' >/dev/null"]);

  var INVENTARIO = ['nexus-servicio arrancar inventario >/dev/null'];
  var MARCHA = INVENTARIO.concat(['nexus-iac apply >/dev/null']);
  // Los procesos y el proxy de ahora, para saber después si siguen siendo los mismos.
  var MARCA = ["jq -r '.[] | .nombre + \"=\" + (.pid|tostring)' /run/nube/instancias.json > /var/lib/nexus/marca", 'echo "proxy=$(jq .pid /run/nube/proxy.json)" >> /var/lib/nexus/marca'];
  function verde(v) { return ['nexus-servicio desplegar verde ' + v + ' >/dev/null']; }
  function azul(v) { return ['nexus-servicio desplegar azul ' + v + ' >/dev/null']; }
  function peso(a) { return ['nexus-proxy weight --azul=' + a + ' --verde=' + (100 - a) + ' >/dev/null']; }
  var MUERE2 = ["kill -9 $(jq -r '.[] | select(.nombre==\"tienda-api-2\").pid' /run/nube/instancias.json)"];

  // Registros de práctica: salen de una cuenta fija, así que siempre son iguales.
  function registro(nombre, n, regla) {
    return ['mkdir -p registros', "awk 'BEGIN { s = 7; for (i = 1; i <= " + n + '; i++) { s = (s * 1103 + 12345) % 65536; r = int(s / 7) % 100; ruta = r < 50 ? "/catalogo" : r < 85 ? "/envio" : "/pagar"; v = "v1.4"; e = 200; ms = 8 + int(s / 11) % 60; ' + regla +
      ' printf "{\\"hora\\":\\"2026-12-30T%02d:%02d:%02dZ\\",\\"metodo\\":\\"GET\\",\\"ruta\\":\\"%s\\",\\"estado\\":%d,\\"ms\\":%d,\\"version\\":\\"%s\\"}\\n", 8 + int(i / 60) % 12, i % 60, (i * 7) % 60, ruta, e, ms, v } }\' > registros/' + nombre];
  }
  var AYER = registro('ayer.log', 400, 'if (i % 37 == 5) { e = 503 } if (i % 53 == 9) { e = 404 } if (i % 13 == 2) { ms = 180 + int(s / 5) % 400 }');
  var HOY = registro('hoy.log', 600, 'if (i % 4 == 0) { v = "v1.6" } if (v == "v1.6" && ruta == "/pagar") { e = 500 } if (i % 149 == 3) { e = 502 } if (i % 41 == 7) { e = 404 }');

  var ESCENAS = {
    base: [],
    // ---------- Integración continua ----------
    'una-etapa': [flujo(E, PREPARAR)],
    'orden-mal': [flujo(E, COMPILAR, PRUEBAS, PREPARAR)],
    'yaml-roto': [flujo(E, PREPARAR, ['  - id: pruebas', '   orden: go test ./...'], ['  - id: compilar', '    ordn: go build -o dist/tienda ./cmd/tienda'], EMPAQUETAR)],
    licencia: [flujo(E, PREPARAR, ['  - id: licencia', '    orden: sh revisar.sh'], PRUEBAS, COMPILAR),
      archivo('revisar.sh', ['# Sin licencia no se entrega nada.', 'if [ ! -f LICENCIA.txt ]; then', '  echo "Falta LICENCIA.txt"', '  exit 3', 'fi', 'echo "Licencia en su sitio"'])],
    'sin-corte': [FALLO, flujo(E, PREPARAR, PRUEBAS, ['    detener_si_falla: false'], COMPILAR, EMPAQUETAR)],
    'con-fallo': [FALLO],
    tuberia: [FALLO, flujo(E, PREPARAR, ['  - id: pruebas', '    orden: go test ./... | tee pruebas.log'], COMPILAR, EMPAQUETAR)],
    'sin-artefacto': [flujo(E, PREPARAR, PRUEBAS, COMPILAR, EMPAQUETAR.slice(0, 2))],
    descargas: ['mkdir -p descargas', 'for v in v1.4 v1.5 v1.7; do tar -czf descargas/tienda-$v.tar.gz -C /srv/paquetes tienda-$v; done',
      '(cd descargas && sha256sum *.tar.gz > SUMAS.txt)', 'mkdir /tmp/otro', 'cp /srv/paquetes/tienda-v1.5 /tmp/otro/', 'echo nada > /tmp/otro/extra', 'tar -czf descargas/tienda-v1.5.tar.gz -C /tmp/otro tienda-v1.5 extra'],
    'sin-matriz': [flujo(E, PREPARAR, PRUEBAS, COMPILAR)],

    // ---------- Secretos ----------
    publicar: ALMACEN.concat([flujo(E, PREPARAR, COMPILAR, EMPAQUETAR, PUBLICAR), "echo '" + CLAVE + "' > /tmp/clave.txt", 'chmod 644 /tmp/clave.txt']),
    fuga: SECRETO.concat([flujo(E, PREPARAR, COMPILAR, EMPAQUETAR, ['  - id: publicar', '    secretos: [CLAVE_API]', '    orden: echo "Publico con la clave $CLAVE_API" && nexus-publicar dist/tienda.tar.gz'])]),
    'clave-en-git': SECRETO.concat([flujo(E, PREPARAR, COMPILAR, EMPAQUETAR, PUBLICAR, ['    secretos: [CLAVE_API]']), "echo 'CLAVE_API=" + CLAVE + "' > clave.env"]),
    'para-todos': SECRETO.concat([archivo('.nexus-ci.yml', ['nombre: entrega-tienda', 'secretos: [CLAVE_API]', 'etapas:'].concat(PREPARAR, ['  - id: pruebas', '    orden: env | sort && go test ./...'], COMPILAR, EMPAQUETAR, PUBLICAR))]),

    // ---------- Infraestructura ----------
    plan: INVENTARIO,
    'sin-infra': INVENTARIO.concat(['rm infra.yml']),
    marcha: MARCHA.concat(MARCA),
    'cambio-de-mas': MARCHA.concat(MARCA, ["sed -i 's/v1.4/v1.5/; s/8080/8000/; s/replicas_min: 2/replicas_min: 1/' infra.yml"]),
    'copia-caida': MARCHA.concat(MARCA, MUERE2),
    'a-mano': MARCHA.concat(['nexus-servicio escalar 3 >/dev/null'], MARCA),
    'mala-noche': MARCHA.concat(azul('v1.6'), ['rm estado.json']),

    // ---------- Despliegues ----------
    'verde-fria': MARCHA.concat(verde('v1.5'), ['nexus-servicio parar inventario >/dev/null'], MARCA),
    'verde-lista': MARCHA.concat(verde('v1.5'), MARCA),
    colgada: MARCHA.concat(["kill -STOP $(jq -r '.[] | select(.nombre==\"tienda-api-2\").pid' /run/nube/instancias.json)"], MARCA),
    'verde-rota': MARCHA.concat(verde('v1.6'), peso(90)),
    'verde-buena': MARCHA.concat(verde('v1.7')),

    // ---------- Operación ----------
    ayer: AYER,
    hoy: HOY,

    // ---------- Proyecto final ----------
    'final-1': [FALLO, flujo(E, PREPARAR, PRUEBAS, ['    detener_si_falla: false'])],
    'final-2': SECRETO.concat([archivo('.nexus-ci.yml', ['nombre: entrega-tienda', 'cache:', '  clave: gomod-v1-386', '  rutas: [.cache/mod]', 'etapas:'].concat(PREPARAR, PRUEBAS,
      ['  - id: compilar', '    orden: go build -ldflags "-X main.version=v2.0" -o dist/tienda ./cmd/tienda'], ['  - id: empaquetar', '    orden: tar -czf dist/tienda-v2.0.tar.gz -C dist tienda', '    artefacto: dist/tienda-v2.0.tar.gz'])),
      "echo 'CLAVE_API=" + CLAVE + "' > clave.env"]),
    'final-3': MARCHA.concat(['nexus-servicio desplegar azul v1.5 >/dev/null'], MARCA, MUERE2),
    'final-4': ["sed -i 's/v1.4/v1.7/' infra.yml"].concat(MARCHA, MARCA, [flujo(E, PREPARAR, PRUEBAS, ['  - id: compilar', '    orden: go build -ldflags "-X main.version=v2.0" -o dist/tienda ./cmd/tienda', '    artefacto: dist/tienda'])])
  };

  // El guion entero de una escena; «al ORDEN» la corre como alumno.
  function guion(nombre) {
    var pasos = ESCENAS[nombre];
    if (!pasos) throw new Error('No existe la escena «' + nombre + '».');
    var antes = ['set -e', 'export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root', 'cd /home/alumno',
      'al() { su alumno -s /bin/sh -c "PATH=$PATH; cd /home/alumno; $1"; }'];
    // Lo que cambia la escena queda en Git, como si alguien del equipo lo hubiera dejado así ayer.
    var despues = ['git add -A', "git diff --cached --quiet || git commit -qm 'Como quedó ayer'", 'chown -R alumno:alumno /home/alumno', 'rm -rf /tmp/nexus-ci'];
    return antes.concat(pasos, pasos.length ? despues : []).join('\n') + '\n';
  }

  root.NubeEscenas = { guion: guion, nombres: Object.keys(ESCENAS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
