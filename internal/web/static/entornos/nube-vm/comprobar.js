// Cada reto se revisa mirando cómo quedó la máquina, no el texto de las órdenes: qué dice la última ejecución, qué corre de
// verdad y qué contesta. Donde importa cómo se comporta el pipeline, se corre otra vez en una copia, con un fallo puesto.
//   ctx.orden(cmd, espera)  corre «cmd» como root en /home/alumno y devuelve { rc, out }
// Cada revisión devuelve '' si está bien, o qué falta.
(function (root) {
  'use strict';

  var ESPERA = 60000;
  var RUTA = 'export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin; ';

  function correr(c, cmd) { return c.orden(RUTA + cmd, ESPERA); }
  async function bien(c, cmd) { return (await correr(c, cmd)).rc === 0; }
  async function sale(c, cmd) { return (await correr(c, cmd)).out.trim(); }
  function alumno(cmd) { return 'su alumno -s /bin/sh -c ' + "'" + RUTA + cmd.replace(/'/g, "'\\''") + "'"; }
  async function mirar(c) { return JSON.parse(await sale(c, 'nexus-estado')); }

  async function respuesta(c) {
    return (await sale(c, 'head -c 2000 respuesta.txt 2>/dev/null')).split(/[\s,;]+/).filter(Boolean);
  }
  var SIN_RESPUESTA = 'Todavía no hay nada en respuesta.txt. Guárdala así: echo TU-RESPUESTA > respuesta.txt';
  async function esta(c, buena, pista) {
    var r = await respuesta(c);
    if (!r.length) return SIN_RESPUESTA;
    if (r.length !== buena.length) return buena.length === 1 ? 'Escribe una sola respuesta en respuesta.txt.' : 'En respuesta.txt van ' + buena.length + ' datos, separados por un espacio.';
    return r.join(' ').toLowerCase() === buena.join(' ').toLowerCase() ? '' : pista;
  }

  // ---------- El pipeline ----------
  function etapaDe(e, id) { return (e ? e.etapas : []).filter(function (x) { return x.id === id; })[0]; }
  function falla(e) { return (e.etapas.filter(function (x) { return x.estado === 'fallo'; })[0] || {}).id; }
  // La última ejecución, si es la del archivo de ahora.
  function ultima(m) {
    if (m.flujo_error) return { mal: m.flujo_error };
    var e = m.ejecuciones[0];
    if (!e) return { mal: 'Todavía no has corrido el pipeline: nexus-ci run' };
    var ahora = m.flujo.etapas.map(function (x) { return x.id + x.orden; });
    var antes = e.etapas.map(function (x) { return x.id + x.orden; }).filter(function (x, i, l) { return l.indexOf(x) === i; });
    if (ahora.join('\n') !== antes.join('\n')) return { mal: 'Cambiaste .nexus-ci.yml después de la última ejecución. Córrelo otra vez: nexus-ci run' };
    return { e: e };
  }
  function enVerde(m) {
    var u = ultima(m);
    if (u.mal) return u.mal;
    if (u.e.estado !== 'ok') return 'La última ejecución se detuvo en «' + falla(u.e) + '». Mira por qué con: nexus-ci log --etapa ' + falla(u.e);
    var a = u.e.etapas.filter(function (x) { return x.estado === 'aviso'; })[0];
    return a ? 'El pipeline acabó, pero la etapa «' + a.id + '» falló y siguió de largo.' : '';
  }
  // Corre el pipeline del alumno en una copia, con el código que se diga. Devuelve la ejecución.
  async function probarCon(c, cambio) {
    await correr(c, 'rm -rf /tmp/rev; cp -a /home/alumno /tmp/rev; cd /tmp/rev; rm -rf .nexus/ejecuciones; ' + cambio + '; chown -R alumno:alumno /tmp/rev');
    await correr(c, alumno('cd /tmp/rev && nexus-ci run >/dev/null 2>&1'));
    var t = await sale(c, 'cat /tmp/rev/.nexus/ejecuciones/1/resumen.json; rm -rf /tmp/rev');
    return t ? JSON.parse(t) : { estado: '', etapas: [] };
  }
  var CON_FALLO = 'cp /usr/share/nube/envio_test.go envio_test.go; printf "package tienda\\n\\nfunc CostoEnvio(total int, socio bool) (int, error) { return 7, nil }\\n" > envio.go';
  async function detieneElFallo(c) {
    var e = await probarCon(c, CON_FALLO);
    if (e.estado === 'ok') return 'Puse un fallo en envio.go y el pipeline terminó en verde. Tiene que detenerse en «pruebas».';
    return falla(e) === 'pruebas' ? '' : 'Puse un fallo en envio.go y el pipeline no se detuvo en «pruebas», sino en «' + falla(e) + '».';
  }
  // Las pruebas de verdad, aunque el alumno haya cambiado las suyas.
  async function codigoBueno(c) {
    var ok = await bien(c, 'rm -rf /tmp/rev; cp -a /home/alumno /tmp/rev; cd /tmp/rev; cp /usr/share/nube/envio_test.go .; go mod download >/dev/null 2>&1; go test . >/dev/null 2>&1');
    await correr(c, 'rm -rf /tmp/rev');
    return ok ? '' : 'envio.go todavía no cumple todas las pruebas: gratis desde 100000, gratis para socios y 12000 en los demás casos.';
  }
  async function artefactoBien(c, e, nombre) {
    var a = (e.artefactos || []).filter(function (x) { return x.archivo === nombre; })[0];
    if (!a) return 'La última ejecución no dejó el artefacto ' + nombre + '.';
    return (await sale(c, "sha256sum '" + nombre + "' 2>/dev/null")).split(' ')[0] === a.suma ? '' : nombre + ' ya no es el que salió de la última ejecución.';
  }
  function pide(m, id, secreto) { var x = m.flujo.etapas.filter(function (e) { return e.id === id; })[0]; return !!x && (x.secretos || []).indexOf(secreto) >= 0; }
  async function publicado(c, e, nombre) {
    var a = (e.artefactos || []).filter(function (x) { return x.archivo === 'dist/' + nombre; })[0];
    return !!a && (await sale(c, "sha256sum '/srv/almacen/paquetes/" + nombre + "' 2>/dev/null")).split(' ')[0] === a.suma;
  }
  async function nadaEnGit(c) {
    if (!(await bien(c, 'nexus-ci revisar'))) return 'Git todavía guarda la clave en uno de sus archivos. Búscala con: nexus-ci revisar';
    return (await bien(c, 'git ls-tree -r --name-only HEAD | grep -qx clave.env')) ? 'clave.env ya no está preparado, pero falta el commit que lo quita.' : '';
  }

  // ---------- Lo que corre ----------
  function deColor(m, color) { return m.servicios.filter(function (s) { return s.color === color && s.viva; }); }
  async function marca(c) {
    var r = {};
    (await sale(c, 'cat /var/lib/nexus/marca')).split('\n').forEach(function (l) { var p = l.split('='); r[p[0]] = Number(p[1]); });
    return r;
  }
  function copias(m, n, version) {
    var v = deColor(m, 'azul');
    if (v.length !== n) return 'Ahora corren ' + v.length + ' copias de tienda-api y tienen que ser ' + n + '.';
    var otra = v.filter(function (s) { return s.version !== version; })[0];
    if (otra) return otra.nombre + ' corre ' + otra.version + ' y tiene que ser ' + version + '.';
    var mala = v.filter(function (s) { return s.healthz !== 200; })[0];
    return mala ? mala.nombre + ' no contesta en /healthz.' : '';
  }
  function sinDeriva(m) {
    if (m.infra_error) return m.infra_error;
    if (!m.infra) return 'No encuentro infra.yml.';
    if (m.plan.acciones.length) return 'nexus-iac plan todavía quiere hacer cambios.';
    return m.plan.deriva.length ? 'Todavía hay deriva: ' + m.plan.deriva[0] + '.' : '';
  }
  function entrada(m, puerto) {
    if (!m.proxy) return 'El proxy no está corriendo.';
    return m.proxy.puerto === puerto ? '' : 'El proxy escucha en :' + m.proxy.puerto + ' y tiene que ser :' + puerto + '.';
  }
  async function contesta(c, puerto) { return sale(c, "curl -s -m 5 -o /dev/null -w '%{http_code}' http://localhost:" + puerto + '/catalogo'); }
  function pesos(m, azul) { return m.pesos.azul === azul ? '' : 'El reparto es azul ' + m.pesos.azul + ' %, verde ' + m.pesos.verde + ' %. Tiene que ser ' + azul + ' y ' + (100 - azul) + '.'; }
  // Peticiones que hubo mientras duró cada reparto: [{ verde, peticiones, errores }]
  async function tramos(c, m) {
    var l = (await sale(c, "jq -c '[.version,.estado]' /var/log/nube/proxy.log 2>/dev/null")).split('\n').filter(Boolean).map(JSON.parse);
    return m.repartos.map(function (r, i) {
      var t = l.slice(r.peticiones, i + 1 < m.repartos.length ? m.repartos[i + 1].peticiones : l.length);
      return { verde: r.verde, peticiones: t.length, errores: t.filter(function (x) { return x[1] >= 500; }).length };
    });
  }

  var RETOS = {
    // ---------- NUBE-1 ----------
    'NUBE-1.1.1': async function (c) {
      return enVerde(await mirar(c)) || esta(c, ['empaquetar'], 'Esa no es la última etapa. Mira el número que sale entre corchetes: [4/4 …].');
    },
    'NUBE-1.2.1': async function (c) {
      var m = await mirar(c);
      if (m.flujo_error) return m.flujo_error;
      var p = m.flujo.etapas[1];
      if (m.flujo.etapas.length < 2) return 'El pipeline todavía tiene una sola etapa.';
      if (m.flujo.etapas[0].id !== 'preparar' || p.id !== 'pruebas') return 'Tienen que ir en este orden: preparar y pruebas.';
      if (!/go test/.test(p.orden)) return 'La orden de «pruebas» tiene que ser go test ./...';
      return enVerde(m);
    },
    'NUBE-1.3.1': async function (c) {
      var m = await mirar(c);
      if (m.flujo_error) return m.flujo_error;
      var ids = m.flujo.etapas.map(function (e) { return e.id; });
      var falta = ['preparar', 'pruebas', 'compilar'].filter(function (x) { return ids.indexOf(x) < 0; });
      if (falta.length) return 'Ya no está la etapa «' + falta[0] + '». Tienen que seguir las tres.';
      if (ids.indexOf('preparar') !== 0) return '«preparar» tiene que ir primero: trae lo que necesitan las demás.';
      if (ids.indexOf('pruebas') > ids.indexOf('compilar')) return 'Primero las pruebas y después compilar: así no se construye algo roto.';
      return enVerde(m);
    },
    'NUBE-1.4.1': async function (c) {
      var m = await mirar(c);
      if (m.flujo_error) return m.flujo_error;
      if (m.flujo.etapas.map(function (e) { return e.id; }).join() !== 'preparar,pruebas,compilar,empaquetar') return 'Tienen que seguir las cuatro etapas, en su orden.';
      return enVerde(m);
    },

    // ---------- NUBE-2 ----------
    'NUBE-2.1.1': async function (c) {
      var e = (await mirar(c)).ejecuciones[0];
      if (!e) return 'Todavía no has corrido el pipeline: nexus-ci run';
      return esta(c, ['3'], 'Ese no es. Corre nexus-ci run y, justo después, echo $?. Cualquier otra orden en medio cambia el número.');
    },
    'NUBE-2.2.1': async function (c) {
      var m = await mirar(c), u = ultima(m);
      if (u.mal) return u.mal;
      if ((m.flujo.etapas.filter(function (x) { return x.id === 'pruebas'; })[0] || {}).detener_si_falla === false) return 'La etapa «pruebas» sigue diciendo detener_si_falla: false.';
      if (!etapaDe(u.e, 'empaquetar')) return 'Ya no está la etapa «empaquetar». No hay que quitarla: hay que impedir que corra si algo falló antes.';
      if (etapaDe(u.e, 'pruebas').estado === 'aviso') return 'Ya lo cambiaste. Corre otra vez el pipeline para ver que se detiene.';
      return detieneElFallo(c);
    },
    'NUBE-2.3.1': async function (c) {
      var m = await mirar(c);
      return (await codigoBueno(c)) || enVerde(m) || artefactoBien(c, m.ejecuciones[0], 'dist/tienda.tar.gz');
    },
    'NUBE-2.4.1': async function (c) {
      var u = ultima(await mirar(c));
      return u.mal || detieneElFallo(c);
    },

    // ---------- NUBE-3 ----------
    'NUBE-3.1.1': async function (c) {
      var m = await mirar(c);
      if (m.flujo_error) return m.flujo_error;
      if (!m.flujo.cache) return 'El pipeline todavía no tiene «cache:».';
      if (m.flujo.cache.clave !== 'gomod-v1-386') return 'La clave tiene que ser gomod-v1-386.';
      if (m.flujo.cache.rutas.indexOf('.cache/mod') < 0) return 'En «rutas» falta .cache/mod, donde quedan las dependencias.';
      return enVerde(m) || (m.ejecuciones[0].cache === 'restaurada' ? '' : 'La caché se guardó en esta ejecución. Corre el pipeline otra vez para ver cómo la aprovecha.');
    },
    'NUBE-3.2.1': async function (c) {
      var m = await mirar(c), malo = enVerde(m) || (await artefactoBien(c, m.ejecuciones[0], 'dist/tienda.tar.gz'));
      if (malo) return malo;
      if (!(await bien(c, 'test -s tienda.sha256'))) return 'Falta tienda.sha256, con la suma del paquete.';
      if (!/dist\/tienda\.tar\.gz/.test(await sale(c, 'cat tienda.sha256'))) return 'tienda.sha256 no nombra dist/tienda.tar.gz. Hazlo con: sha256sum dist/tienda.tar.gz > tienda.sha256';
      return (await bien(c, 'sha256sum -c tienda.sha256')) ? '' : 'La suma de tienda.sha256 no es la del paquete de ahora. Vuelve a sacarla.';
    },
    'NUBE-3.3.1': function (c) { return esta(c, ['tienda-v1.5.tar.gz'], 'Ese no es. Entra en descargas y usa sha256sum -c SUMAS.txt: dice OK o FAILED en cada uno.'); },
    'NUBE-3.4.1': async function (c) {
      var m = await mirar(c), malo = enVerde(m);
      if (malo) return malo;
      var v = m.ejecuciones[0].etapas.filter(function (e) { return e.id === 'compilar'; }).map(function (e) { return e.variante || ''; });
      if (v.indexOf('GOARCH=386') < 0 || v.indexOf('GOARCH=arm64') < 0) return 'La etapa «compilar» tiene que correr dos veces, con GOARCH 386 y arm64.';
      for (var a of ['386', 'arm64']) {
        malo = await artefactoBien(c, m.ejecuciones[0], 'dist/tienda-' + a);
        if (malo) return malo;
        if (!(await bien(c, 'grep -q \'"goarch":"' + a + '"\' dist/tienda-' + a))) return 'dist/tienda-' + a + ' no está hecho para ' + a + '.';
      }
      return '';
    },

    // ---------- NUBE-4 ----------
    'NUBE-4.1.1': async function (c) {
      var m = await mirar(c);
      if (m.secretos.indexOf('CLAVE_API') < 0) return 'El secreto CLAVE_API todavía no está guardado en nexus-ci.';
      if (m.flujo_error) return m.flujo_error;
      if (await bien(c, 'grep -rqF clave-de-practica . --exclude-dir=.nexus --exclude-dir=.git --exclude=.ash_history')) return 'El valor de la clave quedó escrito en un archivo del proyecto. Solo tiene que estar en nexus-ci.';
      if (!pide(m, 'publicar', 'CLAVE_API')) return 'La etapa «publicar» todavía no pide el secreto: le falta secretos: [CLAVE_API].';
      return enVerde(m) || ((await publicado(c, m.ejecuciones[0], 'tienda.tar.gz')) ? '' : 'El paquete no llegó al almacén.');
    },
    'NUBE-4.2.1': async function (c) {
      var m = await mirar(c);
      if (m.flujo_error) return m.flujo_error;
      if (!etapaDe({ etapas: m.flujo.etapas }, 'publicar')) return 'Ya no está la etapa «publicar». Tiene que publicar, pero sin enseñar la clave.';
      return enVerde(m) || ((await publicado(c, m.ejecuciones[0], 'tienda.tar.gz')) ? '' : 'El paquete no llegó al almacén.');
    },
    'NUBE-4.3.1': async function (c) {
      var malo = await nadaEnGit(c);
      if (malo) return malo;
      if (!(await bien(c, 'git check-ignore -q clave.env'))) return 'Falta poner clave.env en .gitignore, para que no vuelva a entrar.';
      return (await bien(c, 'grep -qxF clave-de-practica .nexus/secretos/CLAVE_API')) ? 'La clave vieja sigue en el historial de Git y sigue abriendo la puerta. Cámbiala: nexus-ci secreto rotar CLAVE_API' : '';
    },
    'NUBE-4.4.1': async function (c) {
      var m = await mirar(c);
      if (m.flujo_error) return m.flujo_error;
      if ((m.flujo.secretos || []).length) return 'El secreto sigue arriba del todo: así lo reciben todas las etapas.';
      var demas = m.flujo.etapas.filter(function (e) { return e.id !== 'publicar' && (e.secretos || []).length; })[0];
      if (demas) return 'La etapa «' + demas.id + '» no necesita el secreto. Dáselo solo a «publicar».';
      if (!pide(m, 'publicar', 'CLAVE_API')) return 'La etapa «publicar» sí lo necesita: ponle secretos: [CLAVE_API].';
      return enVerde(m);
    },

    // ---------- NUBE-5 ----------
    'NUBE-5.1.1': async function (c) {
      if ((await mirar(c)).servicios.length) return 'Aquí solo había que mirar el plan, sin aplicarlo. Empieza de nuevo el reto.';
      return esta(c, ['3'], 'No son esas. Cuenta las líneas con «+ crear»: las copias y también el proxy.');
    },
    'NUBE-5.2.1': async function (c) {
      var m = await mirar(c);
      if (m.infra_error) return m.infra_error;
      if (!m.infra) return 'Todavía no existe infra.yml.';
      if (m.infra.replicas_min !== 2 || m.infra.puerto_proxy !== 8080 || m.infra.version !== 'v1.4') return 'infra.yml tiene que pedir la versión v1.4, 2 copias y el puerto 8080.';
      return copias(m, 2, 'v1.4') || entrada(m, 8080) || sinDeriva(m) || ((await contesta(c, 8080)) === '200' ? '' : 'Todo está en marcha, pero :8080 no contesta 200.');
    },
    'NUBE-5.3.1': async function (c) {
      var m = await mirar(c);
      if (!m.infra || m.infra.replicas_min !== 3) return 'infra.yml todavía no pide 3 copias en replicas_min.';
      var antes = await marca(c);
      return copias(m, 3, 'v1.4') || sinDeriva(m) ||
        (deColor(m, 'azul').some(function (s) { return s.pid === antes['tienda-api-1']; }) ? '' : 'Las copias que ya había se pararon. Subir de 2 a 3 no obliga a tocar las otras.');
    },
    'NUBE-5.4.1': async function (c) {
      var m = await mirar(c), antes = await marca(c);
      if (!m.infra) return m.infra_error || 'No encuentro infra.yml.';
      if (m.infra.version !== 'v1.5') return 'El cambio pedido es pasar a la versión v1.5.';
      var malo = entrada(m, 8080);
      if (malo) return malo;
      if (m.proxy.pid !== antes.proxy) return 'El proxy se paró y se volvió a crear: quien estaba comprando se quedó fuera. Empieza de nuevo el reto y corrige infra.yml antes de aplicar.';
      return copias(m, 2, 'v1.5') || sinDeriva(m);
    },

    // ---------- NUBE-6 ----------
    'NUBE-6.1.1': function (c) { return esta(c, ['tienda-api-2'], 'Ese no es. En nexus-iac plan, la deriva dice qué está en estado.json y ya no corre.'); },
    'NUBE-6.2.1': async function (c) {
      var m = await mirar(c), antes = await marca(c);
      return copias(m, 2, 'v1.4') || sinDeriva(m) ||
        (deColor(m, 'azul').some(function (s) { return s.pid === antes['tienda-api-1']; }) ? '' : 'tienda-api-1 estaba bien y se reinició. Solo había que recuperar la que faltaba.');
    },
    'NUBE-6.3.1': async function (c) {
      var m = await mirar(c), antes = await marca(c), malo = copias(m, 3, 'v1.4');
      if (malo) return malo + ' Empieza de nuevo el reto si alguna se paró.';
      if (!deColor(m, 'azul').every(function (s) { return s.pid === antes[s.nombre]; })) return 'Alguna copia se reinició. El reto es quedarse con las tres tal como están.';
      if (!m.infra || m.infra.replicas_min !== 3) return 'infra.yml sigue pidiendo otra cantidad. Ponle 3 copias.';
      return sinDeriva(m);
    },
    'NUBE-6.4.1': async function (c) {
      var m = await mirar(c);
      if (m.infra && m.infra.version !== 'v1.4') return 'infra.yml tiene que seguir diciendo v1.4: es lo acordado. Lo que está mal es lo que corre.';
      return copias(m, 2, 'v1.4') || sinDeriva(m);
    },

    // ---------- NUBE-7 ----------
    'NUBE-7.1.1': function (c) { return esta(c, ['200', '503'], 'No son esos. Pregunta a :8082 primero /healthz y después /readyz, y apunta los dos códigos en ese orden.'); },
    'NUBE-7.2.1': async function (c) {
      var m = await mirar(c), antes = await marca(c), v = deColor(m, 'verde')[0];
      if (!v) return 'verde ya no está corriendo.';
      if (v.readyz !== 200) return 'verde sigue sin estar lista: /readyz responde ' + (v.readyz || 'nada') + '. ¿Qué dice que le falta?';
      return v.pid === antes['tienda-verde'] ? '' : 'verde está lista, pero la reiniciaste y no hacía falta: el problema no era suyo.';
    },
    'NUBE-7.3.1': async function (c) {
      if (!(await bien(c, 'test -s esperar.sh'))) return 'Todavía no existe esperar.sh.';
      var URL = 'http://localhost:8082/readyz';
      if (!(await bien(c, 'nexus-servicio arrancar inventario >/dev/null; ' + alumno('timeout 20 sh esperar.sh ' + URL)))) return 'Con verde lista, esperar.sh tiene que terminar con código 0.';
      await correr(c, 'nexus-servicio parar inventario');
      var r = await correr(c, alumno('timeout 30 sh esperar.sh ' + URL));
      var tarde = r.rc === 0 || r.rc === 143 || r.rc === 124 ? false : await bien(c, '(sleep 3; nexus-servicio arrancar inventario) >/dev/null 2>&1 & ' + alumno('timeout 20 sh esperar.sh ' + URL));
      await correr(c, 'nexus-servicio arrancar inventario');
      if (r.rc === 0) return 'Con /readyz en 503, esperar.sh terminó con código 0. ¿Usas curl -f? Sin eso, curl da por bueno un 503.';
      if (r.rc === 143 || r.rc === 124) return 'Si verde nunca está lista, esperar.sh no termina. Ponle un límite de 10 intentos.';
      return tarde ? '' : 'verde estuvo lista a los 3 segundos y esperar.sh ya se había rendido. Entre intento e intento, espera 1 segundo.';
    },
    'NUBE-7.4.1': async function (c) {
      var malo = await esta(c, ['tienda-api-2'], 'Esa contesta bien. Busca la que dice «no contesta» en nexus-servicio lista.');
      return malo || copias(await mirar(c), 2, 'v1.4');
    },

    // ---------- NUBE-8 ----------
    'NUBE-8.1.1': async function (c) {
      var m = await mirar(c);
      if (!deColor(m, 'azul').some(function (s) { return s.readyz === 200; })) return 'azul ya no está lista. Tiene que quedarse de respaldo, por si hay que volver.';
      return pesos(m, 0) || (/verde/.test(await sale(c, 'curl -s -m 5 -D - -o /dev/null http://localhost:8080/catalogo')) ? '' : 'El reparto está bien, pero todavía no contesta verde.');
    },
    'NUBE-8.2.1': async function (c) {
      var m = await mirar(c), malo = pesos(m, 90);
      if (malo) return malo;
      var t = (await tramos(c, m)).pop();
      return t && t.peticiones >= 100 ? '' : 'Con 90/10 han pasado ' + (t ? t.peticiones : 0) + ' peticiones. Manda 100 con: nexus-trafico 100';
    },
    'NUBE-8.3.1': async function (c) {
      var m = await mirar(c), t = await tramos(c, m);
      if (!t.some(function (x) { return x.verde > 0 && x.peticiones >= 50; })) return 'Todavía no le has mandado tráfico al canary. Sin mirar los errores no se decide: nexus-trafico 100';
      return pesos(m, 100);
    },
    'NUBE-8.4.1': async function (c) {
      var m = await mirar(c), t = await tramos(c, m);
      var falta = [10, 50, 100].filter(function (p) { return !t.some(function (x) { return x.verde === p; }); });
      if (falta.length) return 'Falta el escalón de verde al ' + falta[0] + ' %.';
      for (var p of [10, 50]) if (!t.some(function (x) { return x.verde === p && x.peticiones >= 20; })) return 'En el escalón del ' + p + ' % pasaron menos de 20 peticiones antes de subir. Manda tráfico y mira los errores en cada uno.';
      var orden = t.map(function (x) { return x.verde; });
      if (!(orden.indexOf(10) < orden.indexOf(50) && orden.indexOf(50) < orden.lastIndexOf(100))) return 'Los escalones van de menos a más: 10, 50 y 100.';
      return pesos(m, 0);
    },

    // ---------- NUBE-9 ----------
    'NUBE-9.1.1': async function (c) {
      return esta(c, [await sale(c, "jq -s 'map(select(.estado>=500))|length' registros/ayer.log")], 'No son esos. Cuenta solo los que tienen .estado de 500 o más: un 404 es una página que no existe, no un fallo del servicio.');
    },
    'NUBE-9.2.1': async function (c) {
      return esta(c, [await sale(c, 'jq .ms registros/ayer.log | sort -n | sed -n 380p')], 'Ese no es. Con 400 tiempos ordenados de menor a mayor, el p95 es el número 380.');
    },
    'NUBE-9.3.1': function (c) { return esta(c, ['12', '5'], 'Revisa la cuenta. El 0,1 % de 12000 son los errores permitidos; quítales los 7 que ya hubo.'); },
    'NUBE-9.4.1': function (c) { return esta(c, ['v1.6', '/pagar'], 'No son esos. Agrupa los errores por versión y ruta, y quédate con el grupo más grande.'); },

    // ---------- NUBE-10 ----------
    'NUBE-10.1.1': async function (c) {
      var m = await mirar(c), malo = (await codigoBueno(c)) || m.flujo_error;
      if (malo) return malo;
      var ids = m.flujo.etapas.map(function (e) { return e.id; }).join();
      if (ids !== 'preparar,pruebas,compilar,empaquetar') return 'Las etapas tienen que ser preparar, pruebas, compilar y empaquetar.';
      if (!m.flujo.cache) return 'Falta la caché de las dependencias.';
      malo = enVerde(m) || (await artefactoBien(c, m.ejecuciones[0], 'dist/tienda-v2.0.tar.gz'));
      if (malo) return malo;
      if (!(await bien(c, "tar -xzOf dist/tienda-v2.0.tar.gz | grep -q '\"version\":\"v2.0\"'"))) return 'El programa del paquete no dice que es la v2.0. Constrúyelo con -ldflags "-X main.version=v2.0".';
      return detieneElFallo(c);
    },
    'NUBE-10.2.1': async function (c) {
      var m = await mirar(c), malo = (await nadaEnGit(c)) || m.flujo_error;
      if (malo) return malo;
      if (await bien(c, 'grep -qxF clave-de-practica .nexus/secretos/CLAVE_API')) return 'La clave que estuvo en Git hay que darla por perdida. Cámbiala con nexus-ci secreto rotar CLAVE_API.';
      if (!etapaDe({ etapas: m.flujo.etapas }, 'publicar')) return 'Falta la etapa «publicar».';
      if ((m.flujo.secretos || []).length || !pide(m, 'publicar', 'CLAVE_API')) return 'El secreto tiene que recibirlo «publicar», y nadie más.';
      return enVerde(m) || ((await publicado(c, m.ejecuciones[0], 'tienda-v2.0.tar.gz')) ? '' : 'dist/tienda-v2.0.tar.gz no llegó al almacén.');
    },
    'NUBE-10.3.1': async function (c) {
      var m = await mirar(c), antes = await marca(c);
      if (!m.infra) return m.infra_error || 'No encuentro infra.yml.';
      if (m.infra.version !== 'v1.7') return 'infra.yml todavía no pide la versión v1.7.';
      return copias(m, 2, 'v1.7') || entrada(m, 8080) || (m.proxy.pid === antes.proxy ? '' : 'El proxy se reinició, y no hacía falta tocarlo.') || sinDeriva(m);
    },
    'NUBE-10.4.1': async function (c) {
      var m = await mirar(c), malo = enVerde(m), v = deColor(m, 'verde')[0];
      if (malo) return malo;
      if (!v || v.version !== 'v2.0') return 'En verde todavía no corre la v2.0 que sale de tu pipeline.';
      var t = await tramos(c, m);
      var canary = t.filter(function (x) { return x.verde === 10; })[0];
      if (!canary) return 'Antes de mandar todo a verde, déjale solo el 10 %.';
      if (canary.peticiones < 50) return 'Con verde al 10 % pasaron ' + canary.peticiones + ' peticiones. Manda al menos 50 antes de decidir.';
      if (canary.errores) return 'Hubo errores 5xx durante el canary. Así no se puede seguir.';
      return pesos(m, 0);
    }
  };

  async function validar(id, ctx) {
    var revisar = RETOS[id];
    if (!revisar) return { ok: false, msg: 'Este reto no se revisa en el laboratorio de Nube.' };
    var falta = await revisar(ctx);
    return { ok: !falta, msg: falta || 'Bien hecho.' };
  }

  root.NubeComprobar = { validar: validar, retos: Object.keys(RETOS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
