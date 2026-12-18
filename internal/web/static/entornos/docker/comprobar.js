// Validadores deterministas de los 96 retos DOCK-1..8 (migrados desde operacion-fortaleza).
// Script puro sin acceso al DOM ni a la red; evalúa únicamente el objeto sim.state().
(function (root) {
  'use strict';

  var VALIDADORES = Object.create(null);

  // ===== DOCK-1: Fundamentos de Contenedores, Puertos, Variables y Limpieza =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasHttp200Log(c) {
    return (c?.logs || []).some((l) => /"(?:GET|HEAD)\s+\/.*"\s+200\b/.test(l));
  }
    VALIDADORES["DOCK-1.1.1"] = (st) => {
              const hasImg = st.images.some((i) => i.repoTags.includes('hello-world:latest'));
              const c = st.containers.find((x) => String(x.image || '').startsWith('hello-world'));
              if (!hasImg || !c) return fail('Aún no se descargó y ejecutó hello-world.');
              if (c.state !== 'exited' || c.exitCode !== 0) return fail(`El contenedor existe pero su estado es ${c.state} (código ${c.exitCode}).`);
              if (!c.logs.some((l) => l.includes('Hello from Docker!'))) return fail('Falta la salida esperada en los logs del contenedor.');
              return ok('¡Bien hecho! Docker descargó hello-world:latest, ejecutó el contenedor y el proceso salió limpiamente con código 0.');
            };
    VALIDADORES["DOCK-1.1.2"] = (st) => {
              if (st.containers.some((c) => c.name === 'prueba-vieja')) {
                return fail('Todavía existe el contenedor detenido prueba-vieja. Bórralo con docker rm.');
              }
              if (st.containers.length > 0) {
                return fail('Quedó un contenedor en el host. Recuerda usar --rm al ejecutar Python para que se borre al terminar.');
              }
              const usedRm = (st.autoRemoved || []).some((x) => String(x.image || '').startsWith('python:') && x.exitCode === 0);
              if (!usedRm) {
                return fail('Falta ejecutar un contenedor de python:* usando --rm (hacer pull o borrar a mano con docker rm no cuenta).');
              }
              return ok('¡Exacto! Limpiaste el contenedor olvidado y ejecutaste Python con --rm sin dejar basura en el host.');
            };
    VALIDADORES["DOCK-1.1.3"] = (st) => {
              const azul = st.containers.find((c) => c.name === 'web-azul');
              const verde = st.containers.find((c) => c.name === 'web-verde');
              if (!azul || !verde) return fail('Deben existir los contenedores web-azul y web-verde.');
              if (!azul.running || !verde.running) return fail('Ambos contenedores deben estar en ejecución (running).');
              if (!hasPublishedPort(azul, 8081, 80)) return fail('web-azul debe publicar el puerto 8081->80.');
              if (!hasPublishedPort(verde, 8082, 80)) return fail('web-verde debe publicar el puerto 8082->80.');
              if (azul.imageId !== verde.imageId || !azul.image.startsWith('nginx:alpine')) {
                return fail('Ambos deben usar exactamente la imagen nginx:alpine.');
              }
              if (!hasHttp200Log(azul) || !hasHttp200Log(verde)) {
                return fail('Verifica ambos servidores con curl http://localhost:8081 y curl http://localhost:8082.');
              }
              return ok('¡Caso Real resuelto! Una misma imagen nginx:alpine sirvió para aislar dos instancias independientes respondiendo por HTTP.');
            };
    VALIDADORES["DOCK-1.2.1"] = (st) => {
              const c = st.containers.find((x) => x.name === 'portal');
              if (!c || !c.running) return fail('Falta el contenedor portal en ejecución.');
              if (!c.image.startsWith('nginx')) return fail('El contenedor portal debe usar la imagen nginx.');
              if (!hasPublishedPort(c, 8080, 80)) return fail('Falta publicar el puerto 8080:80 en portal.');
              if (!hasHttp200Log(c)) return fail('Haz una petición con curl http://localhost:8080 para confirmar que responde.');
              return ok('¡Correcto! portal está publicado en el puerto 8080 y respondió 200 OK.');
            };
    VALIDADORES["DOCK-1.2.2"] = (st) => {
              if (st.containers.some((c) => c.name === 'tienda-vieja')) {
                return fail('tienda-vieja sigue existiendo y reteniendo el puerto 8000.');
              }
              const nw = st.containers.find((c) => c.name === 'nueva-web');
              if (!nw || !nw.running) return fail('Falta el contenedor nueva-web en ejecución.');
              if (!String(nw.image || '').startsWith('nginx:alpine')) return fail('nueva-web debe usar la imagen nginx:alpine.');
              if (!hasPublishedPort(nw, 8000, 80)) return fail('nueva-web aún no tiene publicado el puerto 8000->80.');
              if (!hasHttp200Log(nw)) return fail('Verifica la respuesta ejecutando curl http://localhost:8000.');
              return ok('¡Trampa resuelta! Liberaste el puerto 8000 y recreaste nueva-web con el mapeo correcto.');
            };
    VALIDADORES["DOCK-1.2.3"] = (st) => {
              const fe = st.containers.find((c) => c.name === 'frontend');
              const docs = st.containers.find((c) => c.name === 'docs');
              if (!fe || !fe.running || !String(fe.image || '').startsWith('nginx:alpine')) return fail('Falta el contenedor frontend (nginx:alpine) en ejecución.');
              if (!docs || !docs.running || !String(docs.image || '').startsWith('httpd:alpine')) return fail('Falta el contenedor docs (httpd:alpine) en ejecución.');
              if (!hasPublishedPort(fe, 8081, 80)) return fail('frontend debe publicar el puerto 8081:80.');
              if (!hasPublishedPort(docs, 8082, 80)) return fail('docs debe publicar el puerto 8082:80.');
              if (!hasHttp200Log(fe) || !hasHttp200Log(docs)) return fail('Comprueba ambos servicios con curl http://localhost:8081 y curl http://localhost:8082.');
              return ok('¡Excelente! Evitaste la colisión del puerto 8080 y dejaste frontend y docs sirviendo tráfico.');
            };
    VALIDADORES["DOCK-1.3.1"] = (st) => {
              const db = st.containers.find((c) => c.name === 'db-lab');
              if (!db || !db.running) return fail('Falta el contenedor db-lab en ejecución.');
              if (!db.image.startsWith('postgres')) return fail('db-lab debe usar postgres:16-alpine.');
              const e = db.envMap || {};
              if (e.POSTGRES_USER !== 'alumno' || e.POSTGRES_PASSWORD !== 'clave_segura' || e.POSTGRES_DB !== 'tienda') {
                return fail('Faltan o no coinciden POSTGRES_USER=alumno, POSTGRES_PASSWORD=clave_segura y POSTGRES_DB=tienda.');
              }
              return ok('¡Perfecto! PostgreSQL arrancó inicializando usuario, contraseña y base de datos mediante variables -e.');
            };
    VALIDADORES["DOCK-1.3.2"] = (st) => {
              const db = st.containers.find((c) => c.name === 'db-rota');
              if (!db) return fail('Recrea el contenedor db-rota con POSTGRES_PASSWORD.');
              if (!db.running) return fail('db-rota sigue detenido; revisa docker logs db-rota y recréalo con -e POSTGRES_PASSWORD=...');
              if (!db.image.startsWith('postgres')) return fail('db-rota debe usar postgres:16-alpine.');
              if (!db.envMap?.POSTGRES_PASSWORD || !String(db.envMap.POSTGRES_PASSWORD).trim()) {
                return fail('POSTGRES_PASSWORD debe tener un valor no vacío.');
              }
              return ok('¡Diagnóstico completado! Leíste el fallo y levantaste db-rota con la configuración obligatoria.');
            };
    VALIDADORES["DOCK-1.3.3"] = (st) => {
              const c = st.containers.find((x) => x.name === 'api-prod');
              if (!c || !c.running) return fail('Falta el contenedor api-prod en ejecución.');
              if (!c.image.startsWith('nginx:alpine')) return fail('api-prod debe usar la imagen nginx:alpine.');
              if (!hasPublishedPort(c, 9090, 80)) return fail('Falta publicar -p 9090:80.');
              if (c.envMap?.APP_ENV !== 'production' || c.envMap?.LOG_LEVEL !== 'warn') {
                return fail('Faltan -e APP_ENV=production y -e LOG_LEVEL=warn.');
              }
              if (c.memory !== 256 * 1024 * 1024) return fail('Falta el límite --memory 256m.');
              if (c.cpus !== 0.5) return fail('Falta el límite --cpus 0.5.');
              return ok('¡Impecable! api-prod está corriendo con su configuración y límites de memoria/CPU activos en Cgroups.');
            };
    VALIDADORES["DOCK-1.4.1"] = (st) => {
              if ((st.autoRemoved || []).length > 0) {
                return fail('Ejecutaste un contenedor con --rm en lugar de usar solo docker pull. Pulsa «↺ Reiniciar» para reintentarlo sin crear contenedores.');
              }
              if (st.containers.length > 0) return fail('No debes crear contenedores en este reto, solo descargar las imágenes.');
              const hasAlpine = st.images.some((i) => i.repoTags.includes('alpine:3.20'));
              const hasRedis = st.images.some((i) => i.repoTags.includes('redis:7-alpine'));
              if (!hasAlpine || !hasRedis) return fail('Falta descargar alpine:3.20 y redis:7-alpine.');
              return ok('¡Correcto! Ambas imágenes están almacenadas localmente con versiones fijas.');
            };
    VALIDADORES["DOCK-1.4.2"] = (st) => {
              if (st.containers.some((c) => c.name === 'tarea-vieja')) {
                return fail('Primero elimina el contenedor detenido tarea-vieja.');
              }
              if (st.images.some((i) => i.repoTags.includes('alpine:3.20'))) {
                return fail('Falta eliminar la imagen alpine:3.20 con docker rmi.');
              }
              if (!st.images.some((i) => i.repoTags.includes('busybox:1.36'))) {
                return fail('Debes conservar la imagen busybox:1.36.');
              }
              return ok('¡Resuelto! Eliminaste la referencia del contenedor detenido y pudiste liberar la imagen alpine:3.20.');
            };
    VALIDADORES["DOCK-1.4.3"] = (st) => {
              const web = st.containers.find((c) => c.name === 'web-prod');
              if (!web || !web.running) return fail('web-prod debe seguir en ejecución sin interrupciones.');
              if (web.finishedAt !== null || web.startedAt !== web.created || (web.restartCount || 0) > 0 || web.labels?.env !== 'prod-live') {
                return fail('web-prod fue detenido, reiniciado o recreado durante la limpieza. Pulsa «↺ Reiniciar» para limpiarlo sin interrumpir web-prod.');
              }
              if (st.containers.length !== 1) return fail('Aún quedan contenedores detenidos por limpiar (usa docker container prune -f).');
              if (st.images.length !== 1 || !st.images[0].repoTags.includes('nginx:alpine')) {
                return fail('Aún quedan imágenes sin uso (usa docker image prune -a -f para dejar solo nginx:alpine).');
              }
              return ok('¡Nivel 1 completado! Limpiaste el disco recuperando espacio y manteniendo web-prod en línea.');
            };
  })();

  // ===== DOCK-2: Ciclo de vida, Inspección, Exec/cp y Etiquetado =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasHttp200Log(c) {
    return (c?.logs || []).some((l) => /"(?:GET|HEAD)\s+\/.*"\s+200\b/.test(l));
  }
    VALIDADORES["DOCK-2.1.1"] = (st) => {
              const tienda = st.containers.find((c) => c.name === 'tienda-web');
              const resp = st.containers.find((c) => c.name === 'respaldo');
              if (!tienda || !tienda.running) return fail('Falta el contenedor tienda-web en ejecución.');
              if (!String(tienda.image || '').startsWith('jpadillaa/grocerylistapp')) {
                return fail('tienda-web debe usar la imagen jpadillaa/grocerylistapp:latest.');
              }
              if (!hasPublishedPort(tienda, 8080, 8080)) return fail('tienda-web debe publicar el puerto 8080->8080.');
              if (!resp) return fail('Falta crear el contenedor respaldo.');
              if (resp.state !== 'created') return fail(`respaldo debe quedar en estado created (actual: ${resp.state}).`);
              if (!String(resp.image || '').startsWith('nginx:alpine')) return fail('respaldo debe usar la imagen nginx:alpine.');
              return ok('¡Correcto! tienda-web está sirviendo en 8080 y respaldo quedó preparado en estado created.');
            };
    VALIDADORES["DOCK-2.1.2"] = (st) => {
              const api = st.containers.find((c) => c.name === 'api-pausada');
              if (!api) return fail('Eliminaste api-pausada; pulsa «↺ Reiniciar» y reanúdalo sin borrarlo.');
              if (api.state === 'paused') return fail('api-pausada sigue pausada. Usa docker unpause api-pausada.');
              if (!api.running) return fail('api-pausada debe quedar en ejecución (running).');
              if (api.labels?.origin !== 'original' || api.startedAt !== api.created || api.finishedAt !== null) {
                return fail('Debías reanudar el contenedor original sin reiniciarlo ni recrearlo. Pulsa «↺ Reiniciar» para reintentarlo.');
              }
              if (!hasPublishedPort(api, 8080, 80)) return fail('api-pausada debe mantener el puerto 8080->80.');
              if (!hasHttp200Log(api)) return fail('Verifica la respuesta ejecutando curl http://localhost:8080.');
              return ok('¡Trampa superada! Reanudaste api-pausada al instante conservando su proceso y sirviendo tráfico.');
            };
    VALIDADORES["DOCK-2.1.3"] = (st) => {
              if (st.containers.some((c) => ['bloqueado', 'viejo-1', 'viejo-2'].includes(c.name))) {
                return fail('Aún quedan contenedores antiguos (bloqueado, viejo-1 o viejo-2). Retíralos.');
              }
              const a1 = st.containers.find((c) => c.name === 'app-1');
              const a2 = st.containers.find((c) => c.name === 'app-2');
              if (!a1 || !a2 || !a1.running || !a2.running) {
                return fail('Deben estar en ejecución los contenedores app-1 y app-2.');
              }
              if (st.containers.length !== 2) {
                return fail('Solo deben quedar app-1 y app-2 en el host.');
              }
              if (a1.imageId !== a2.imageId || !String(a1.image || '').startsWith('jpadillaa/grocerylistapp')) {
                return fail('Ambos contenedores deben usar exactamente la imagen jpadillaa/grocerylistapp:latest.');
              }
              if (!hasPublishedPort(a1, 8081, 8080)) return fail('app-1 debe publicar -p 8081:8080.');
              if (!hasPublishedPort(a2, 8082, 8080)) return fail('app-2 debe publicar -p 8082:8080.');
              return ok('¡Caso Real completado! Dos instancias independientes de GroceryListApp corren en paralelo en 8081 y 8082.');
            };
    VALIDADORES["DOCK-2.2.1"] = (st) => {
              const web = st.containers.find((c) => c.name === 'web-audit');
              if (!web || !web.running) return fail('web-audit debe seguir en ejecución.');
              const expectedIp = web.networks?.bridge?.ip || '';
              const ipFile = String(st.files['ip.txt'] || '').trim();
              const portFile = String(st.files['puerto.txt'] || '');
              if (ipFile !== expectedIp) {
                return fail('ip.txt debe contener la IP real de web-audit (consúltala con docker inspect -f).');
              }
              if (!portFile.includes('80/tcp -> 0.0.0.0:8090')) {
                return fail('puerto.txt debe contener la salida de docker port web-audit (80/tcp -> 0.0.0.0:8090).');
              }
              return ok(`¡Perfecto! Extrajiste la IP (${expectedIp}) con inspect -f y el mapeo 80/tcp -> 0.0.0.0:8090.`);
            };
    VALIDADORES["DOCK-2.2.2"] = (st) => {
              const m = st.containers.find((c) => c.name === 'mysql-oom');
              if (!m) return fail('Falta recrear el contenedor mysql-oom.');
              if (m.oomKilled) return fail('mysql-oom volvió a morir por OOM (límite de memoria demasiado bajo). Usa --memory 512m.');
              if (!m.running) return fail('mysql-oom debe quedar en ejecución (running).');
              if (!String(m.image || '').startsWith('mysql:8')) return fail('mysql-oom debe usar la imagen mysql:8.');
              if (m.envMap?.MYSQL_ROOT_PASSWORD !== 'clave_db') return fail('Conserva -e MYSQL_ROOT_PASSWORD=clave_db.');
              if ((m.memory || 0) < 512 * 1024 * 1024) return fail('Asigna al menos --memory 512m en mysql-oom.');
              return ok('¡Diagnóstico certero! Confirmaste el OOMKilled (137) y levantaste mysql-oom con 512MiB.');
            };
    VALIDADORES["DOCK-2.2.3"] = (st) => {
              if (st.containers.some((c) => c.name === 'ocupante')) {
                return fail('La misión pide retirar ocupante (docker rm -f ocupante o docker rm si ya lo detuviste).');
              }
              const portal = st.containers.find((c) => c.name === 'portal-v2');
              if (!portal || !portal.running || !String(portal.image || '').startsWith('nginx:alpine')) {
                return fail('portal-v2 (nginx:alpine) debe quedar en ejecución.');
              }
              if (!hasPublishedPort(portal, 8085, 80)) return fail('portal-v2 debe publicar 8085->80.');
              if (!hasHttp200Log(portal)) return fail('Comprueba portal-v2 con curl http://localhost:8085.');
              const db = st.containers.find((c) => c.name === 'db-ventas');
              if (!db || !db.running || db.oomKilled) return fail('db-ventas debe recrearse sin OOM y quedar running.');
              if (!String(db.image || '').startsWith('mysql:8') || db.envMap?.MYSQL_ROOT_PASSWORD !== 'ventas_pass') {
                return fail('db-ventas debe usar mysql:8 con MYSQL_ROOT_PASSWORD=ventas_pass.');
              }
              if ((db.memory || 0) < 512 * 1024 * 1024) return fail('db-ventas requiere al menos --memory 512m.');
              return ok('¡Rescate completado! Liberaste el puerto para portal-v2 y recuperaste db-ventas con RAM suficiente.');
            };
    VALIDADORES["DOCK-2.3.1"] = (st) => {
              const w = st.containers.find((c) => c.name === 'web-cp');
              if (!w || !w.running) return fail('web-cp debe seguir en ejecución.');
              if (!(w.changedFiles || []).includes('/usr/share/nginx/html/index.html')) {
                return fail('Falta copiar ./index.html hacia web-cp:/usr/share/nginx/html/.');
              }
              if (w.changedFileContents?.['/usr/share/nginx/html/index.html'] !== st.files['index.html']) {
                return fail('El contenido de /usr/share/nginx/html/index.html dentro de web-cp no coincide con ./index.html del proyecto.');
              }
              if (!String(st.files['nginx.conf'] || '').includes('worker_processes')) {
                return fail('Falta extraer web-cp:/etc/nginx/nginx.conf a ./nginx.conf.');
              }
              if (!hasHttp200Log(w)) return fail('Ejecuta curl http://localhost:8080 para verificar el nuevo HTML.');
              return ok('¡Bien hecho! Transferiste index.html al contenedor, extrajiste nginx.conf al host y verificaste la respuesta HTTP.');
            };
    VALIDADORES["DOCK-2.3.2"] = (st) => {
              const a = st.containers.find((c) => c.name === 'caja-alpine');
              if (!a) return fail('caja-alpine debe existir.');
              if (!a.running) return fail('caja-alpine sigue detenida. Arranca el contenedor con docker start caja-alpine.');
              if (!String(a.image || '').startsWith('alpine:3.20')) return fail('caja-alpine debe seguir usando alpine:3.20.');
              if (String(a.changedFileContents?.['/tmp/verificado.txt'] || '').trim() !== 'ok') {
                return fail('Falta escribir "ok" dentro de /tmp/verificado.txt en caja-alpine usando docker exec con sh.');
              }
              return ok('¡Trampa superada! Iniciaste caja-alpine y ejecutaste sh correctamente dentro de Alpine.');
            };
    VALIDADORES["DOCK-2.3.3"] = (st) => {
              const t = st.containers.find((c) => c.name === 'tienda-prod');
              if (!t || !t.running) return fail('tienda-prod debe seguir en ejecución.');
              if (t.labels?.env !== 'prod' || t.startedAt !== t.created || t.finishedAt !== null) {
                return fail('tienda-prod fue detenido, reiniciado o recreado. Pulsa «↺ Reiniciar» y aplica el cambio en caliente.');
              }
              if (!String(st.files['default.conf.bak'] || '').includes('/usr/share/nginx/html')) {
                return fail('Falta respaldar tienda-prod:/etc/nginx/conf.d/default.conf en ./default.conf.bak.');
              }
              if (!(t.changedFiles || []).includes('/usr/share/nginx/html/index.html')) {
                return fail('Falta copiar ./mantenimiento.html a tienda-prod:/usr/share/nginx/html/index.html.');
              }
              if (t.changedFileContents?.['/usr/share/nginx/html/index.html'] !== st.files['mantenimiento.html']) {
                return fail('El contenido de /usr/share/nginx/html/index.html dentro de tienda-prod no coincide con ./mantenimiento.html.');
              }
              if (!hasHttp200Log(t)) return fail('Comprueba el servicio en http://localhost:8088 con curl.');
              return ok('¡Cambio en caliente exitoso! Respaldaste la configuración y publicaste la página sin interrumpir tienda-prod.');
            };
    VALIDADORES["DOCK-2.4.1"] = (st) => {
              if (st.containers.some((c) => c.name === 'app-temp')) {
                return fail('app-temp todavía conserva su nombre anterior. Usa docker rename.');
              }
              const f = st.containers.find((c) => c.name === 'frontend-v1');
              if (!f || !f.running) return fail('Falta el contenedor frontend-v1 en ejecución.');
              if (f.labels?.origin !== 'orig' || f.startedAt !== f.created || f.finishedAt !== null) {
                return fail('frontend-v1 fue reiniciado o recreado; usa docker rename sobre app-temp sin detenerlo. Pulsa «↺ Reiniciar» si es necesario.');
              }
              if (!hasPublishedPort(f, 8080, 80)) return fail('frontend-v1 debe conservar -p 8080:80.');
              const tagged = st.images.some((im) => im.repoTags.includes('nginx:alpine') && im.repoTags.includes('mi-frontend:1.0'));
              if (!tagged) return fail('Falta etiquetar nginx:alpine como mi-frontend:1.0 con docker tag.');
              return ok('¡Exacto! Renombraste el contenedor en caliente a frontend-v1 y creaste la etiqueta mi-frontend:1.0.');
            };
    VALIDADORES["DOCK-2.4.2"] = (st) => {
              const old = st.containers.find((c) => c.name === 'api-old');
              if (!old || old.state !== 'exited' || old.labels?.rev !== 'old') {
                return fail('Debes renombrar el contenedor caído original a api-old (sin borrarlo).');
              }
              const neo = st.containers.find((c) => c.name === 'api');
              if (!neo || !neo.running) return fail('Falta levantar el nuevo contenedor api en ejecución.');
              if (!String(neo.image || '').startsWith('nginx:alpine')) return fail('El nuevo api debe usar nginx:alpine.');
              if (!hasPublishedPort(neo, 8080, 80)) return fail('El nuevo api debe publicar el puerto 8080:80.');
              return ok('¡Resuelto! Conservaste api-old intacto para auditoría y levantaste el nuevo api en el puerto 8080.');
            };
    VALIDADORES["DOCK-2.4.3"] = (st) => {
              const prod = st.containers.find((c) => c.name === 'prod-app');
              if (!prod || !prod.running) return fail('prod-app debe seguir en ejecución.');
              if (prod.labels?.tier !== 'prod' || prod.startedAt !== prod.created || prod.finishedAt !== null) {
                return fail('prod-app fue detenido, reiniciado o recreado. Pulsa «↺ Reiniciar» y limpia solo los Exited.');
              }
              if (st.containers.length !== 1) return fail('Aún quedan contenedores detenidos sin eliminar.');
              const tagged = st.images.some((im) => im.repoTags.includes('jpadillaa/grocerylistapp:latest') && im.repoTags.includes('grocery:release-2'));
              if (!tagged) return fail('Falta etiquetar jpadillaa/grocerylistapp:latest como grocery:release-2.');
              return ok('¡Nivel 2 completado! Aplicaste limpieza filtrada sin tocar producción y etiquetaste la nueva versión.');
            };
  })();

  // ===== DOCK-3: Restart Policies, Endurecimiento, Bind Mounts (:ro) y Volúmenes =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasHttp200Log(c) {
    return (c?.logs || []).some((l) => /"(?:GET|HEAD)\s+\/.*"\s+200\b/.test(l));
  }

  function normPath(p) {
    return String(p || '').replace(/\/+$/, '') || '/';
  }

  function hasBindMount(c, targetPath, sourceSuffix, requireRo) {
    const tgt = normPath(targetPath);
    const suf = normPath(sourceSuffix);
    return (c?.mounts || []).some((m) => {
      if (m.type !== 'bind') return false;
      if (normPath(m.target) !== tgt) return false;
      if (requireRo && !m.readOnly) return false;
      const src = normPath(m.source);
      return src === suf || src.endsWith('/' + suf.replace(/^\.\//, '')) || src.endsWith(suf);
    });
  }

  function hasVolumeMount(c, volName, targetPath) {
    const tgt = normPath(targetPath);
    return (c?.mounts || []).some((m) => m.type === 'volume' && m.name === volName && normPath(m.target) === tgt);
  }

  function hasTmpfsMount(c, targetPath) {
    const tgt = normPath(targetPath);
    return (c?.mounts || []).some((m) => m.type === 'tmpfs' && normPath(m.target) === tgt);
  }

  function readTmpfsFile(c, targetPath, fileName) {
    const tgt = normPath(targetPath);
    const entry = Object.entries(c?.tmpfsFiles || {}).find(([k]) => normPath(k) === tgt);
    return String(entry?.[1]?.[fileName] || '');
  }

  function readPgJson(st, volName) {
    const vol = (st.volumes || []).find((v) => v.name === volName);
    if (!vol || !vol.files) return null;
    try {
      return JSON.parse(vol.files['base/sim-db.json'] || 'null');
    } catch {
      return null;
    }
  }
    VALIDADORES["DOCK-3.1.1"] = (st) => {
              const api = st.containers.find((c) => c.name === 'api-resiliente');
              if (!api || !api.running) return fail('Falta el contenedor api-resiliente en ejecución.');
              if (!String(api.image || '').startsWith('nginx:alpine') || !hasPublishedPort(api, 8080, 80)) {
                return fail('api-resiliente debe usar nginx:alpine con -p 8080:80.');
              }
              if (api.restartPolicy !== 'unless-stopped') return fail('api-resiliente requiere --restart unless-stopped.');
              const w = st.containers.find((c) => c.name === 'worker-lento');
              if (!w || !w.running) return fail('worker-lento debe seguir corriendo.');
              if (w.labels?.origin !== 'orig' || w.startedAt !== w.created || w.finishedAt !== null) {
                return fail('Debes actualizar worker-lento en caliente con docker update sin recrearlo ni reiniciarlo. Pulsa «↺ Reiniciar» si hace falta.');
              }
              if (w.memory !== 256 * 1024 * 1024 || w.cpus !== 0.5 || w.restartPolicy !== 'on-failure' || w.restartMaxRetries !== 3) {
                return fail('Actualiza worker-lento con --memory 256m --cpus 0.5 --restart on-failure:3.');
              }
              return ok('¡Correcto! api-resiliente tiene unless-stopped y worker-lento quedó acotado en vivo con docker update.');
            };
    VALIDADORES["DOCK-3.1.2"] = (st) => {
              const db = st.containers.find((c) => c.name === 'db-bucle');
              if (!db) return fail('Falta recrear db-bucle con POSTGRES_PASSWORD.');
              if (db.state === 'restarting' || !db.running) {
                return fail(`db-bucle sigue inestable (${db.state}). Retíralo con docker rm -f db-bucle y recréalo con POSTGRES_PASSWORD.`);
              }
              if (!String(db.image || '').startsWith('postgres:16-alpine')) return fail('db-bucle debe usar postgres:16-alpine.');
              if (db.envMap?.POSTGRES_PASSWORD !== 'clave_segura') return fail('Configura -e POSTGRES_PASSWORD=clave_segura.');
              if (db.restartPolicy !== 'unless-stopped') return fail('Usa --restart unless-stopped en db-bucle.');
              if ((db.restartCount || 0) > 0) return fail('db-bucle acumula reinicios; asegúrate de recrearlo limpio.');
              return ok('¡Bucle resuelto! Diagnosticaste el fallo de configuración y levantaste db-bucle estable.');
            };
    VALIDADORES["DOCK-3.1.3"] = (st) => {
              const web = st.containers.find((c) => c.name === 'web-live');
              const cache = st.containers.find((c) => c.name === 'cache-live');
              const db = st.containers.find((c) => c.name === 'db-caida');
              if (!web || !web.running || web.labels?.env !== 'prod' || web.startedAt !== web.created || web.finishedAt !== null) {
                return fail('web-live debe mantenerse en ejecución sin reiniciarse ni recrearse. Pulsa «↺ Reiniciar» si lo interrumpiste.');
              }
              if (!cache || !cache.running || cache.labels?.env !== 'prod' || cache.startedAt !== cache.created || cache.finishedAt !== null) {
                return fail('cache-live debe mantenerse en ejecución sin reiniciarse ni recrearse. Pulsa «↺ Reiniciar» si lo interrumpiste.');
              }
              if (web.restartPolicy !== 'unless-stopped' || web.memory !== 256 * 1024 * 1024) {
                return fail('web-live requiere --restart unless-stopped y --memory 256m mediante docker update.');
              }
              if (cache.restartPolicy !== 'unless-stopped' || cache.memory !== 256 * 1024 * 1024) {
                return fail('cache-live requiere --restart unless-stopped y --memory 256m mediante docker update.');
              }
              if (!db || !db.running || db.state === 'restarting' || (db.restartCount || 0) > 0) {
                return fail('db-caida debe quedar en running sin reinicios.');
              }
              if (!String(db.image || '').startsWith('postgres:16-alpine') || db.envMap?.POSTGRES_PASSWORD !== 'prod_pass') {
                return fail('db-caida debe usar postgres:16-alpine con POSTGRES_PASSWORD=prod_pass.');
              }
              if (db.restartPolicy !== 'unless-stopped' || (db.memory || 0) < 512 * 1024 * 1024) {
                return fail('db-caida requiere --restart unless-stopped y --memory 512m.');
              }
              return ok('¡Impecable! Endureciste web-live y cache-live sin tiempo de caída y recuperaste db-caida.');
            };
    VALIDADORES["DOCK-3.2.1"] = (st) => {
              const c = st.containers.find((x) => x.name === 'app-segura');
              if (!c || !c.running) return fail('Falta el contenedor app-segura en ejecución.');
              if (!String(c.image || '').startsWith('alpine:3.20')) return fail('app-segura debe usar alpine:3.20.');
              if (c.user !== 'nobody') return fail('Falta ejecutar con -u nobody.');
              if (c.workdir !== '/tmp') return fail('Falta establecer -w /tmp.');
              if (!c.readOnly) return fail('Falta activar --read-only.');
              if (c.labels?.env !== 'prod' || c.labels?.owner !== 'backend') {
                return fail('Faltan las etiquetas --label env=prod y --label owner=backend.');
              }
              return ok('¡Excelente! app-segura corre con usuario sin privilegios, workdir /tmp, raíz solo lectura y etiquetas.');
            };
    VALIDADORES["DOCK-3.2.2"] = (st) => {
              const c = st.containers.find((x) => x.name === 'worker-ro');
              if (!c || !c.running) return fail('Falta el contenedor worker-ro en ejecución.');
              if (c.user !== 'nobody' || !c.readOnly) return fail('worker-ro requiere -u nobody y --read-only.');
              if (!hasTmpfsMount(c, '/data')) return fail('Monta almacenamiento temporal en /data con --tmpfs /data.');
              if (readTmpfsFile(c, '/data', 'estado.txt').trim() !== 'listo') {
                return fail('Falta escribir "listo" en /data/estado.txt dentro de worker-ro.');
              }
              return ok('¡Trampa resuelta! Protegiste la raíz con --read-only y habilitaste escritura temporal en RAM con --tmpfs /data.');
            };
    VALIDADORES["DOCK-3.2.3"] = (st) => {
              const c = st.containers.find((x) => x.name === 'mi-apache');
              if (!c || !c.running) return fail('Falta el contenedor mi-apache en ejecución.');
              if (!String(c.image || '').startsWith('httpd:2.4-alpine')) return fail('mi-apache debe usar httpd:2.4-alpine.');
              if (!hasPublishedPort(c, 8080, 80)) return fail('Falta publicar -p 8080:80.');
              if (!hasBindMount(c, '/usr/local/apache2/htdocs', 'sitio', true)) {
                return fail('Monta ./sitio en /usr/local/apache2/htdocs/ en modo solo lectura (:ro).');
              }
              if (c.restartPolicy !== 'unless-stopped' || c.memory !== 256 * 1024 * 1024 || c.labels?.app !== 'portal-apache') {
                return fail('Configura --restart unless-stopped, --memory 256m y --label app=portal-apache.');
              }
              if (!hasHttp200Log(c)) return fail('Comprueba Apache ejecutando curl http://localhost:8080.');
              return ok('¡Servicio listo! Apache corre con variante Alpine, montaje :ro, límite de memoria, reinicio automático y etiqueta.');
            };
    VALIDADORES["DOCK-3.3.1"] = (st) => {
              const hasFull = st.images.some((i) => i.repoTags.includes('httpd:2.4'));
              const hasAlp = st.images.some((i) => i.repoTags.includes('httpd:2.4-alpine'));
              if (!hasFull || !hasAlp) return fail('Descarga ambas variantes: httpd:2.4 y httpd:2.4-alpine.');
              const c = st.containers.find((x) => x.name === 'web-apache');
              if (!c || !c.running || !String(c.image || '').startsWith('httpd:2.4-alpine')) {
                return fail('Falta el contenedor web-apache corriendo con httpd:2.4-alpine.');
              }
              if (!hasPublishedPort(c, 8080, 80)) return fail('web-apache debe publicar -p 8080:80.');
              if (!hasBindMount(c, '/usr/local/apache2/htdocs', 'sitio', true)) {
                return fail('Monta ./sitio en /usr/local/apache2/htdocs/:ro.');
              }
              if (!hasHttp200Log(c)) return fail('Verifica la respuesta con curl http://localhost:8080.');
              return ok('¡Correcto! Comparaste las variantes de httpd y publicaste el sitio desde ./sitio en solo lectura.');
            };
    VALIDADORES["DOCK-3.3.2"] = (st) => {
              const c = st.containers.find((x) => x.name === 'apache-mal');
              if (!c || !c.running) return fail('Falta recrear apache-mal en ejecución.');
              if (!String(c.image || '').startsWith('httpd:2.4-alpine')) return fail('apache-mal debe usar httpd:2.4-alpine.');
              if (!hasPublishedPort(c, 8080, 80)) return fail('apache-mal debe publicar -p 8080:80.');
              if (!hasBindMount(c, '/usr/local/apache2/htdocs', 'web', true)) {
                return fail('apache-mal debe montar ./web en /usr/local/apache2/htdocs/:ro.');
              }
              if (!hasHttp200Log(c)) return fail('Prueba con curl http://localhost:8080 que ahora sirve el HTML.');
              return ok('¡Trampa resuelta! Corregiste el DocumentRoot de Apache y lo protegiste con :ro.');
            };
    VALIDADORES["DOCK-3.3.3"] = (st) => {
              const c = st.containers.find((x) => x.name === 'portal-vivo');
              if (!c || !c.running || c.labels?.env !== 'live' || c.startedAt !== c.created || c.finishedAt !== null) {
                return fail('portal-vivo debe seguir corriendo sin haberse detenido, reiniciado ni recreado. Pulsa «↺ Reiniciar» si lo interrumpiste.');
              }
              if (!String(st.files['sitio/index.html'] || '').includes('Version 2')) {
                return fail('Actualiza ./sitio/index.html en el host para que contenga "Version 2".');
              }
              if (!(c.httpHits || []).some((h) => h.status === 200 && String(h.body || '').includes('Version 2'))) {
                return fail('Ejecuta curl http://localhost:8080 DESPUÉS de guardar sitio/index.html para comprobar que Apache ya sirve "Version 2".');
              }
              return ok('¡Actualización en caliente comprobada! El bind mount reflejó "Version 2" sin tocar portal-vivo.');
            };
    VALIDADORES["DOCK-3.4.1"] = (st) => {
              const pg = st.containers.find((c) => c.name === 'mi-postgres');
              if (!pg || !pg.running) return fail('Falta el contenedor mi-postgres en ejecución.');
              if (!String(pg.image || '').startsWith('postgres:17.5')) return fail('mi-postgres debe usar postgres:17.5.');
              if (!hasPublishedPort(pg, 5432, 5432)) return fail('mi-postgres debe publicar -p 5432:5432.');
              if (pg.envMap?.POSTGRES_USER !== 'estudiante' || pg.envMap?.POSTGRES_PASSWORD !== 'docker2025' || pg.envMap?.POSTGRES_DB !== 'universidad') {
                return fail('Carga las variables desde .env usando --env-file .env.');
              }
              if (!hasVolumeMount(pg, 'pgdata-lab', '/var/lib/postgresql/data')) {
                return fail('Monta el volumen pgdata-lab en /var/lib/postgresql/data.');
              }
              const dbJson = readPgJson(st, 'pgdata-lab');
              const rows = dbJson?.databases?.universidad?.tables?.cursos?.rows || [];
              if (!rows.length) return fail('Crea la tabla cursos en la base universidad e inserta al menos 1 fila.');
              return ok('¡Bien hecho! PostgreSQL corre con .env, puerto 5432 y datos guardados dentro de pgdata-lab.');
            };
    VALIDADORES["DOCK-3.4.2"] = (st) => {
              const db = st.containers.find((c) => c.name === 'db-efimera');
              if (!db || !db.running) return fail('Falta recrear db-efimera en ejecución.');
              if (!String(db.image || '').startsWith('postgres:16-alpine')) return fail('db-efimera debe usar postgres:16-alpine.');
              if (!hasVolumeMount(db, 'pg-seguro', '/var/lib/postgresql/data')) {
                return fail('db-efimera debe montar el volumen nombrado pg-seguro:/var/lib/postgresql/data.');
              }
              const dbJson = readPgJson(st, 'pg-seguro');
              const rows = dbJson?.databases?.universidad?.tables?.alumnos?.rows || [];
              if (!rows.length) return fail('Falta crear la tabla alumnos e insertar al menos 1 fila en universidad.');
              return ok('¡Trampa superada! Migraste db-efimera a un volumen nombrado persistente en pg-seguro.');
            };
    VALIDADORES["DOCK-3.4.3"] = (st) => {
              if (st.containers.some((c) => c.name === 'pg-v1' || c.name === 'cache-v1')) {
                return fail('Elimina los contenedores antiguos pg-v1 y cache-v1 (sin borrar sus volúmenes).');
              }
              const pg2 = st.containers.find((c) => c.name === 'pg-v2');
              const c2 = st.containers.find((c) => c.name === 'cache-v2');
              if (!pg2 || !pg2.running || !String(pg2.image || '').startsWith('postgres:16-alpine')) {
                return fail('Falta el contenedor pg-v2 corriendo con postgres:16-alpine.');
              }
              if (!c2 || !c2.running || !String(c2.image || '').startsWith('redis:7-alpine')) {
                return fail('Falta el contenedor cache-v2 corriendo con redis:7-alpine.');
              }
              if (pg2.restartPolicy !== 'unless-stopped' || c2.restartPolicy !== 'unless-stopped') {
                return fail('Tanto pg-v2 como cache-v2 deben tener --restart unless-stopped.');
              }
              if (!hasVolumeMount(pg2, 'pgdata-prod', '/var/lib/postgresql/data') || !hasVolumeMount(c2, 'redis-prod', '/data')) {
                return fail('Conecta pg-v2 a pgdata-prod (/var/lib/postgresql/data) y cache-v2 a redis-prod (/data).');
              }
              const dbJson = readPgJson(st, 'pgdata-prod');
              const rows = dbJson?.databases?.universidad?.tables?.pedidos?.rows || [];
              if (rows.length < 2 || !rows.some((r) => r.item === 'Laptop')) {
                return fail('pgdata-prod debe conservar el pedido original ("Laptop") y tener al menos 2 filas tras insertar desde pg-v2.');
              }
              const rVol = (st.volumes || []).find((v) => v.name === 'redis-prod');
              let rStore = {};
              try { rStore = JSON.parse(rVol?.files?.['dump.rdb'] || '{}'); } catch {}
              if (rStore.estado !== 'activo') {
                return fail('redis-prod perdió la clave estado="activo". Pulsa «↺ Reiniciar» si eliminaste el volumen por error.');
              }
              return ok('¡Nivel 3 completado! Destruiste v1 y levantaste v2 conservando datos de PostgreSQL y Redis en sus volúmenes.');
            };
  })();

  // ===== DOCK-4: Dockerfile, Capas, .dockerignore y Contenerización Real =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function findImg(st, ref) {
    return (st.images || []).find((i) => Array.isArray(i.repoTags) && i.repoTags.includes(ref));
  }

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasEnv(imgOrC, kv) {
    const arr = imgOrC?.config?.Env || imgOrC?.env || [];
    return arr.includes(kv);
  }

  function hasVolumeMount(c, volName, targetPath) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) => m.type === 'volume' && m.name === volName && norm(m.target) === norm(targetPath));
  }

  function hasDepCacheOrder(img) {
    const layers = (img?.layers || []).map((l) => String(l.createdBy || ''));
    const idxReq = layers.findIndex((s) => /^COPY\b/i.test(s) && s.includes('requirements.txt'));
    const idxPip = layers.findIndex((s) => /^RUN\b/i.test(s) && s.includes('pip install'));
    const idxAll = layers.findIndex((s) => /^COPY\s+(?:--[^\s]+\s+)*\.\/?(?:\s+\S+)?$/i.test(s.replace(/#.*$/, '').trim()));
    return idxReq >= 0 && idxPip > idxReq && idxAll > idxPip;
  }

  function pipLayerId(img) {
    const l = (img?.layers || []).find((x) => /^RUN\b/i.test(String(x.createdBy || '')) && String(x.createdBy || '').includes('pip install'));
    return l ? l.id : null;
  }

  function hasHit(c, pathPrefix, textNeedle) {
    return (c?.httpHits || []).some((h) => h.status === 200 && String(h.path || '').startsWith(pathPrefix) && (!textNeedle || String(h.body || '').includes(textNeedle)));
  }
    VALIDADORES["DOCK-4.1.1"] = (st) => {
              const img = findImg(st, 'hola-flask:1.0');
              if (!img) return fail('Falta construir la imagen hola-flask:1.0 con docker build -t hola-flask:1.0 .');
              if (img.config?.WorkingDir !== '/app') return fail('Falta WORKDIR /app en el Dockerfile de hola-flask:1.0.');
              if (!(img.pip || []).includes('flask')) return fail('Instala flask desde requirements.txt con RUN pip install --no-cache-dir -r requirements.txt.');
              if (!hasDepCacheOrder(img)) return fail('Copia e instala requirements.txt antes de COPY . . para aprovechar la caché.');
              if (!img.config?.ExposedPorts?.['5000/tcp']) return fail('Documenta el puerto con EXPOSE 5000.');
              const cmd = img.config?.Cmd;
              if (!Array.isArray(cmd) || cmd[0] !== 'python' || cmd[1] !== 'app.py') {
                return fail('Usa CMD ["python", "app.py"] en formato JSON (exec form).');
              }
              const c = st.containers.find((x) => x.name === 'api-hola');
              if (!c || !c.running || c.imageId !== img.id) return fail('Ejecuta api-hola usando la imagen hola-flask:1.0.');
              if (!hasPublishedPort(c, 5000, 5000)) return fail('Publica el puerto -p 5000:5000 en api-hola.');
              if (!hasHit(c, '/health', 'ok')) return fail('Comprueba la ruta /health con curl http://localhost:5000/health.');
              return ok('¡Excelente! Construiste hola-flask:1.0 con capas ordenadas y verificaste api-hola en /health.');
            };
    VALIDADORES["DOCK-4.1.2"] = (st) => {
              const img = findImg(st, 'util-curl:1.0');
              if (!img) return fail('Construye la imagen util-curl:1.0 tras corregir el Dockerfile.');
              const runLayers = (img.layers || []).map((l) => String(l.createdBy || '')).filter((s) => /^RUN\b/.test(s));
              const singleCombined = runLayers.some((s) => /apt-get\s+update/.test(s) && /apt-get\s+install/.test(s) && s.includes('curl') && /rm\s+-rf?\s+\/var\/lib\/apt\/lists/.test(s));
              const hasSplitUpdate = runLayers.some((s) => /apt-get\s+update/.test(s) && !/apt-get\s+install/.test(s));
              const hasSplitClean = runLayers.some((s) => /^RUN\s+\/bin\/sh\s+-c\s+rm\s+-rf?\s+\/var\/lib\/apt\/lists/.test(s) && !/apt-get\s+install/.test(s));
              if (!singleCombined || hasSplitUpdate || hasSplitClean) {
                return fail('Combina apt-get update, apt-get install ... curl y rm -rf /var/lib/apt/lists/* en UN único RUN.');
              }
              const c = st.containers.find((x) => x.name === 'check-curl');
              if (!c || c.imageId !== img.id) return fail('Ejecuta el contenedor check-curl a partir de util-curl:1.0.');
              if (c.exitCode !== 0 || !(c.logs || []).some((l) => l.includes('curl'))) {
                return fail('check-curl debe terminar con código 0 imprimiendo la versión de curl.');
              }
              return ok('¡Trampa evitada! Encadenaste update, install y limpieza en una sola capa limpia.');
            };
    VALIDADORES["DOCK-4.1.3"] = (st) => {
              const img = findImg(st, 'api-lista:1.0');
              if (!img) return fail('Falta construir la imagen corregida api-lista:1.0.');
              if (!(img.pip || []).includes('flask') || !hasDepCacheOrder(img)) {
                return fail('api-lista:1.0 debe copiar requirements.txt e instalar dependencias antes de COPY . .');
              }
              const c = st.containers.find((x) => x.name === 'servicio-api');
              if (!c || !c.running || c.imageId !== img.id) {
                return fail('Retira el contenedor servicio-api caído y relánzalo con la nueva imagen api-lista:1.0.');
              }
              if (!hasPublishedPort(c, 5050, 5000)) return fail('servicio-api debe publicar -p 5050:5000.');
              if (!hasHit(c, '/health', 'ok')) return fail('Verifica servicio-api con curl http://localhost:5050/health.');
              return ok('¡Rescate completado! Diagnosticaste el ModuleNotFoundError y desplegaste api-lista:1.0 saludable.');
            };
    VALIDADORES["DOCK-4.2.1"] = (st) => {
              const img = findImg(st, 'saludador:2.0');
              if (!img) return fail('Construye la imagen saludador:2.0 pasando --build-arg APP_VERSION=2.0.');
              const hasArgInstr = (img.layers || []).some((l) => /^ARG\s+APP_VERSION\b/.test(String(l.createdBy || '')));
              if (!hasArgInstr) return fail('Declara ARG APP_VERSION=1.0 en el Dockerfile en lugar de fijar la versión a mano.');
              if (img.config?.Labels?.version !== '2.0') return fail('Usa LABEL version="${APP_VERSION}" y construye con --build-arg APP_VERSION=2.0.');
              if (!hasEnv(img, 'APP_ENV=produccion')) return fail('Falta ENV APP_ENV=produccion en el Dockerfile.');
              if ((img.config?.Env || []).some((e) => e.startsWith('APP_VERSION='))) {
                return fail('APP_VERSION debe declararse con ARG (solo build), no con ENV.');
              }
              const ep = img.config?.Entrypoint;
              const cmd = img.config?.Cmd;
              if (!Array.isArray(ep) || ep[0] !== 'echo' || ep[1] !== 'Saludo:') {
                return fail('Configura ENTRYPOINT ["echo", "Saludo:"] en formato JSON.');
              }
              if (!Array.isArray(cmd) || cmd[0] !== 'hola') {
                return fail('Configura CMD ["hola"] como argumento por defecto.');
              }
              const cDef = st.containers.find((x) => x.name === 'saludo-def');
              const cCus = st.containers.find((x) => x.name === 'saludo-custom');
              if (!cDef || cDef.imageId !== img.id || !(cDef.logs || []).some((l) => l.includes('Saludo: hola'))) {
                return fail('Ejecuta docker run --name saludo-def saludador:2.0 para comprobar "Saludo: hola".');
              }
              if (!cCus || cCus.imageId !== img.id || !(cCus.logs || []).some((l) => l.includes('Saludo: mundo'))) {
                return fail('Ejecuta docker run --name saludo-custom saludador:2.0 mundo para comprobar "Saludo: mundo".');
              }
              return ok('¡Dominado! Combinaste ENTRYPOINT + CMD sobrescribible y separaste ARG (build) de ENV (runtime).');
            };
    VALIDADORES["DOCK-4.2.2"] = (st) => {
              const img = findImg(st, 'api-local:2.0');
              if (!img) return fail('Falta construir la imagen api-local:2.0 tras cambiar el host a 0.0.0.0.');
              const c = st.containers.find((x) => x.name === 'api-web');
              if (!c || !c.running || c.imageId !== img.id) {
                return fail('Reemplaza api-web para que ejecute la nueva imagen api-local:2.0.');
              }
              if (!hasPublishedPort(c, 5000, 5000)) return fail('api-web debe publicar -p 5000:5000.');
              if (!(c.logs || []).some((l) => l.includes('0.0.0.0'))) {
                return fail('api-web sigue sin escuchar en 0.0.0.0; revisa app.py y reconstruye.');
              }
              if (!hasHit(c, '/health', 'ok')) return fail('Verifica la respuesta con curl http://localhost:5000/health.');
              return ok('¡Trampa resuelta! Al enlazar en 0.0.0.0, Docker puede publicar el servicio al host.');
            };
    VALIDADORES["DOCK-4.2.3"] = (st) => {
              const img = findImg(st, 'servicio-prod:1.0');
              if (!img) return fail('Construye la imagen servicio-prod:1.0 usando -f docker/Dockerfile.prod.');
              if (st.files['Dockerfile']) return fail('No dupliques un Dockerfile en la raíz; compila docker/Dockerfile.prod con -f.');
              const cmd = img.config?.Cmd;
              if (!Array.isArray(cmd) || cmd[0] !== 'python' || cmd[1] !== 'app.py') {
                return fail('docker/Dockerfile.prod debe usar formato JSON: CMD ["python", "app.py"] (sin forma shell /bin/sh -c).');
              }
              if (img.config?.Labels?.env !== 'prod' || !hasEnv(img, 'PORT=5000')) {
                return fail('Añade LABEL env="prod" y ENV PORT=5000 en docker/Dockerfile.prod.');
              }
              const c = st.containers.find((x) => x.name === 'app-prod');
              if (!c || !c.running || c.imageId !== img.id) return fail('Arranca el contenedor app-prod con servicio-prod:1.0.');
              if (!hasPublishedPort(c, 5005, 5000)) return fail('Publica app-prod en -p 5005:5000.');
              if (!hasHit(c, '/health', 'ok')) return fail('Verifica el despliegue con curl http://localhost:5005/health.');
              return ok('¡Caso real superado! Compilaste desde docker/Dockerfile.prod sin advertencias shell y validaste /health.');
            };
    VALIDADORES["DOCK-4.3.1"] = (st) => {
              const img = findImg(st, 'app-limpia:1.0');
              if (!img) return fail('Falta construir app-limpia:1.0 tras crear .dockerignore.');
              const files = img.files || [];
              if (!files.includes('/app/app.py') || !files.includes('/app/requirements.txt')) {
                return fail('La imagen debe seguir incluyendo app.py y requirements.txt dentro de /app.');
              }
              const leaked = files.filter((f) => f.endsWith('/.env') || f.endsWith('/debug.log') || f.endsWith('/README.md') || f.includes('/tests/') || f.endsWith('/Dockerfile'));
              if (leaked.length) {
                return fail('Se colaron archivos en la imagen (' + leaked.join(', ') + '). Exclúyelos en .dockerignore y reconstruye app-limpia:1.0.');
              }
              return ok('¡Contexto limpio! app-limpia:1.0 contiene únicamente el código de la aplicación.');
            };
    VALIDADORES["DOCK-4.3.2"] = (st) => {
              const img = findImg(st, 'app-segura:2.0');
              if (!img) return fail('Falta construir app-segura:2.0 después de completar .dockerignore.');
              const files = img.files || [];
              if (!files.includes('/app/app.py')) return fail('app-segura:2.0 debe conservar /app/app.py.');
              const leaked = files.filter((f) => f.endsWith('/.env') || f.endsWith('.db') || f.includes('/data/') || f.includes('/secretos/'));
              if (leaked.length) {
                return fail('Todavía quedan datos sensibles en app-segura:2.0 (' + leaked.join(', ') + '). Añádelos a .dockerignore.');
              }
              return ok('¡Fuga bloqueada! Ni .env, ni bases locales ni llaves privadas viajaron a app-segura:2.0.');
            };
    VALIDADORES["DOCK-4.3.3"] = (st) => {
              const i1 = findImg(st, 'api-cache:1.0');
              const i2 = findImg(st, 'api-cache:2.0');
              if (!i1) return fail('Falta construir primero api-cache:1.0 con el orden de capas corregido.');
              if (!hasDepCacheOrder(i1)) return fail('Corrige el orden (COPY requirements.txt . -> RUN pip install -> COPY . .) ANTES de construir api-cache:1.0.');
              if (!i2) return fail('Tras actualizar app.py con "Hola v2", construye api-cache:2.0.');
              if (!hasDepCacheOrder(i2)) return fail('Ordena COPY requirements.txt . y RUN pip install ... antes de COPY . . en el Dockerfile.');
              if (i1.id === i2.id) return fail('api-cache:2.0 no puede ser idéntica a la 1.0: edita app.py con "Hola v2" y vuelve a construir.');
              const p1 = pipLayerId(i1), p2 = pipLayerId(i2);
              if (!p1 || p1 !== p2) return fail('api-cache:2.0 debe reutilizar la misma capa en caché de pip install creada en api-cache:1.0.');
              const leaked = (i2.files || []).filter((f) => f.endsWith('/.env') || f.includes('/.git/') || f.includes('/tests/') || f.endsWith('/README.md') || f.endsWith('/Dockerfile'));
              if (leaked.length) return fail('Completa .dockerignore para excluir .git, .env, tests/, *.md y Dockerfile (' + leaked[0] + ').');
              const c = st.containers.find((x) => x.name === 'api-v2');
              if (!c || !c.running || c.imageId !== i2.id) return fail('Despliega api-v2 usando api-cache:2.0.');
              if (!hasPublishedPort(c, 5002, 5000)) return fail('Publica api-v2 en -p 5002:5000.');
              if (!hasHit(c, '/', 'Hola v2')) return fail('Actualiza "/" en app.py a "Hola v2", reconstruye api-cache:2.0 y compruébalo con curl http://localhost:5002/.');
              return ok('¡Caché aprovechada! api-cache:2.0 reutilizó las dependencias y sirvió "Hola v2".');
            };
    VALIDADORES["DOCK-4.4.1"] = (st) => {
              const img = findImg(st, 'grocerylistapp:1.0.0');
              if (!img) return fail('Falta construir la imagen grocerylistapp:1.0.0.');
              if (img.config?.WorkingDir !== '/app') return fail('Falta WORKDIR /app.');
              if (!(img.pip || []).includes('flask') || !(img.pip || []).includes('gunicorn')) {
                return fail('Instala requirements.txt (flask y gunicorn) con RUN pip install --no-cache-dir -r requirements.txt.');
              }
              if (!hasDepCacheOrder(img)) return fail('Copia e instala requirements.txt antes de COPY . .');
              if (!hasEnv(img, 'PORT=8080') || !hasEnv(img, 'DATA_DIR=/data') || !hasEnv(img, 'DB_PATH=/data/shop.db')) {
                return fail('Define ENV PORT=8080, DATA_DIR=/data y DB_PATH=/data/shop.db.');
              }
              if (!img.config?.ExposedPorts?.['8080/tcp']) return fail('Documenta el puerto con EXPOSE 8080.');
              const cmdStr = (img.config?.Cmd || []).join(' ');
              if (!cmdStr.includes('exec gunicorn') || !cmdStr.includes('app.main:app')) {
                return fail('El CMD debe iniciar "exec gunicorn" sirviendo "app.main:app" para que reciba SIGTERM directamente.');
              }
              const files = img.files || [];
              if (!files.includes('/app/app/main.py')) return fail('Falta copiar el código de la app (COPY . .) en /app.');
              const leaked = files.filter((f) => f.endsWith('/.env') || f.endsWith('.db') || f.includes('/data/') || f.includes('/tests/') || f.endsWith('.md'));
              if (leaked.length) return fail('Excluye .env, tests/, data/, *.db y *.md en .dockerignore (' + leaked[0] + ').');
              return ok('¡Imagen grocerylistapp:1.0.0 lista! Capas ordenadas, variables configuradas y contexto limpio.');
            };
    VALIDADORES["DOCK-4.4.2"] = (st) => {
              const c = st.containers.find((x) => x.name === 'grocerylist');
              if (!c || !c.running || !String(c.image || '').startsWith('grocerylistapp:1.0.0')) {
                return fail('Levanta grocerylist corriendo con la imagen grocerylistapp:1.0.0.');
              }
              if (!hasPublishedPort(c, 8081, 8080)) return fail('Remapea el puerto del host usando -p 8081:8080.');
              if (!hasVolumeMount(c, 'grocerylist-data', '/data')) return fail('Monta el volumen grocerylist-data en /data.');
              if (!hasHit(c, '/health', 'ok')) return fail('Comprueba la ruta de salud con curl http://localhost:8081/health.');
              return ok('¡Puerto resuelto! Remapeaste al 8081 del host manteniendo intacta la imagen.');
            };
    VALIDADORES["DOCK-4.4.3"] = (st) => {
              const img = findImg(st, 'grocerylistapp:1.0.0');
              if (!img) return fail('Construye grocerylistapp:1.0.0 desde el Dockerfile.');
              if (!hasDepCacheOrder(img)) return fail('Ordena COPY requirements.txt . y RUN pip install ... antes de COPY . .');
              const leaked = (img.files || []).filter((f) => f.endsWith('/.env') || f.endsWith('.db') || f.includes('/data/') || f.includes('/tests/'));
              if (leaked.length) return fail('Excluye .env, tests/, data/ y *.db en .dockerignore.');
              const c = st.containers.find((x) => x.name === 'grocerylist');
              if (!c || !c.running || c.imageId !== img.id) return fail('Asegúrate de que grocerylist esté corriendo con grocerylistapp:1.0.0.');
              if (!hasPublishedPort(c, 8080, 8080) || c.restartPolicy !== 'unless-stopped') {
                return fail('Configura -p 8080:8080 y --restart unless-stopped en grocerylist.');
              }
              if (!hasVolumeMount(c, 'grocerylist-data', '/data')) return fail('Monta el volumen grocerylist-data en /data.');
              const vol = (st.volumes || []).find((v) => v.name === 'grocerylist-data');
              if (!vol || String(vol.files?.['registro.txt'] || '').trim() !== 'leche') {
                return fail('Escribe "leche" en /data/registro.txt dentro de grocerylist para comprobar el volumen.');
              }
              if ((c.bootCount || 0) < 2) {
                return fail('Completa la prueba de reinicio ejecutando docker stop grocerylist y luego docker start grocerylist.');
              }
              if (!(c.httpHits || []).some((h) => h.status === 200 && String(h.path || '').startsWith('/health') && String(h.body || '').includes('ok') && (h.boot || 1) >= 2)) {
                return fail('Ejecuta curl http://localhost:8080/health DESPUÉS de docker stop + docker start para verificar la salud tras el reinicio.');
              }
              return ok('¡Nivel 4 completado! Contenerizaste GroceryListApp de principio a fin con caché, .dockerignore y persistencia.');
            };
  })();

  // ===== DOCK-5: Optimización, Multi-stage Builds, HEALTHCHECK y Registry =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function findImg(st, ref) {
    return (st.images || []).find((i) => Array.isArray(i.repoTags) && i.repoTags.includes(ref));
  }

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasVolumeMount(c, volName, targetPath) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) => m.type === 'volume' && m.name === volName && norm(m.target) === norm(targetPath));
  }

  function hasTmpfsMount(c, targetPath) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) => m.type === 'tmpfs' && norm(m.target) === norm(targetPath));
  }

  function hasHit(c, pathPrefix, textNeedle) {
    return (c?.httpHits || []).some((h) => h.status === 200 && String(h.path || '').startsWith(pathPrefix) && (!textNeedle || String(h.body || '').includes(textNeedle)));
  }

  function hasDepOrder(img, manifestPattern, installRegex) {
    const layers = (img?.layers || []).map((l) => String(l.createdBy || ''));
    const reMan = manifestPattern instanceof RegExp ? manifestPattern : new RegExp(String(manifestPattern).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const idxMan = layers.findIndex((s) => /^COPY\b/i.test(s) && reMan.test(s));
    const idxInst = layers.findIndex((s) => /^RUN\b/i.test(s) && installRegex.test(s));
    const idxAll = layers.findIndex((s) => /^COPY\s+(?:--[^\s]+\s+)*\.\/?(?:\s+\S+)?$/i.test(s.replace(/#.*$/, '').trim()));
    return idxMan >= 0 && idxInst > idxMan && idxAll > idxInst;
  }

  function hasFromStageCopy(img, needle) {
    return (img?.layers || []).some((l) => {
      const s = String(l.createdBy || '');
      return /^COPY\s+--from=\S+/i.test(s) && (!needle || s.includes(needle));
    });
  }

  function hasDirectPipInstall(img) {
    return (img?.layers || []).some((l) => {
      const s = String(l.createdBy || '');
      return /^RUN\b/i.test(s) && /\bpip\s+install\b/i.test(s);
    });
  }
    VALIDADORES["DOCK-5.1.1"] = (st) => {
              const img = findImg(st, 'api-ligera:1.0.0');
              if (!img) return fail('Falta construir la imagen optimizada api-ligera:1.0.0.');
              if (img.size >= 220 * 1024 * 1024) return fail('api-ligera:1.0.0 sigue siendo muy pesada; cambia a python:3.12-slim.');
              if (!hasDepOrder(img, 'requirements.txt', /pip install.*--no-cache-dir/)) {
                return fail('Ordena COPY requirements.txt . y RUN pip install --no-cache-dir -r requirements.txt antes de COPY . .');
              }
              if (img.config?.Labels?.['org.opencontainers.image.version'] !== '1.0.0') {
                return fail('Añade LABEL org.opencontainers.image.version="1.0.0".');
              }
              if (img.config?.User !== 'nobody') return fail('Configura USER nobody para no correr como root.');
              return ok('¡Imagen adelgazada! Pasaste de >1 GB a ~130 MB con caché óptima, etiqueta OCI y sin root.');
            };
    VALIDADORES["DOCK-5.1.2"] = (st) => {
              const img = findImg(st, 'cli-alpine:1.0');
              if (!img) return fail('Corrige Dockerfile cambiando apt-get por apk add --no-cache curl y construye cli-alpine:1.0.');
              if (img.size >= 30 * 1024 * 1024) return fail('cli-alpine:1.0 debe mantenerse basada en alpine (< 30 MB).');
              const hasApk = (img.layers || []).some((l) => /apk\s+(?:add\s+--no-cache|--no-cache\s+add)\s+curl/.test(String(l.createdBy || '')));
              if (!hasApk) return fail('Usa RUN apk add --no-cache curl en Alpine.');
              if (img.config?.User !== 'nobody') return fail('Añade USER nobody al Dockerfile.');
              const c = st.containers.find((x) => x.name === 'test-apk');
              if (!c || c.imageId !== img.id || c.exitCode !== 0 || !(c.logs || []).some((l) => l.includes('curl'))) {
                return fail('Ejecuta docker run --name test-apk cli-alpine:1.0 y confirma la salida de curl.');
              }
              return ok('¡Trampa Alpine superada! Imagen mínima con apk add --no-cache y USER nobody.');
            };
    VALIDADORES["DOCK-5.1.3"] = (st) => {
              const img = findImg(st, 'node-ligera:1.0.0');
              if (!img) return fail('Construye la imagen optimizada node-ligera:1.0.0.');
              if (img.size >= 220 * 1024 * 1024) return fail('node-ligera:1.0.0 supera 220 MB; usa FROM node:20-alpine.');
              if (!hasDepOrder(img, /package(?:\*|\.json)/, /npm\s+(install|ci).*(--omit=dev|--production|--only=production)/)) {
                return fail('Copia package.json y ejecuta npm install --omit=dev antes de copiar todo el código.');
              }
              const files = img.files || [];
              if (!files.includes('/app/node_modules/express/package.json')) return fail('Falta instalar dependencias de producción (express).');
              if (files.includes('/app/node_modules/jest/package.json')) return fail('Se instaló jest (devDependency); añade --omit=dev en npm install.');
              if (files.some((f) => f.endsWith('/.env') || f.includes('/tests/'))) return fail('Excluye .env y tests/ en .dockerignore.');
              if (img.config?.User !== 'node') return fail('Ejecuta la imagen con USER node.');
              const c = st.containers.find((x) => x.name === 'web-node');
              if (!c || !c.running || c.imageId !== img.id) return fail('Arranca web-node con node-ligera:1.0.0.');
              if (!hasPublishedPort(c, 3000, 3000) || c.user !== 'node') return fail('web-node debe publicar -p 3000:3000 y correr como usuario node.');
              if (!hasHit(c, '/health', 'ok')) return fail('Verifica curl http://localhost:3000/health.');
              return ok('¡De >1.1 GB a ~140 MB! Imagen Node Alpine sin devDependencies, sin secretos y ejecutando como USER node.');
            };
    VALIDADORES["DOCK-5.2.1"] = (st) => {
              const img = findImg(st, 'goapp:1.0');
              if (!img) return fail('Falta construir goapp:1.0.');
              if (img.size >= 30 * 1024 * 1024) return fail('goapp:1.0 pesa demasiado (' + img.sizeHuman + '); debe usar una etapa final FROM alpine:3.20 (< 30 MB).');
              if (!hasFromStageCopy(img, 'main')) return fail('Usa un build multi-stage copiando el binario compilado con COPY --from=builder /build/main /app/main.');
              const files = img.files || [];
              if (!files.includes('/app/main')) return fail('Copia el binario compilado con COPY --from=builder /build/main /app/main.');
              if (files.some((f) => f.endsWith('.go'))) return fail('No copies el código fuente (.go) a la imagen final.');
              if (img.config?.User !== 'appuser') return fail('Crea y usa USER appuser en la etapa final.');
              return ok('¡Multi-stage logrado! goapp:1.0 pesa <30 MB, corre sin root y sin compilador ni código fuente.');
            };
    VALIDADORES["DOCK-5.2.2"] = (st) => {
              const b = findImg(st, 'goapp:builder');
              const p = findImg(st, 'goapp:prod');
              if (!b) return fail('Construye la etapa builder por separado con docker build --target builder -t goapp:builder .');
              if (!(b.files || []).includes('/build/main.go')) return fail('goapp:builder debe corresponder a la etapa builder (con /build/main.go).');
              if (!p) return fail('Construye también la imagen final completa goapp:prod.');
              if (p.size >= 30 * 1024 * 1024 || (p.files || []).some((f) => f.endsWith('.go')) || !(p.files || []).includes('/app/main')) {
                return fail('goapp:prod debe ser la etapa final optimizada (< 30 MB, con /app/main y sin .go).');
              }
              return ok('¡Alias corregido y --target dominado! Compilaste goapp:builder y goapp:prod limpiamente.');
            };
    VALIDADORES["DOCK-5.2.3"] = (st) => {
              const img = findImg(st, 'py-ms:1.0');
              if (!img) return fail('Construye la imagen multi-stage py-ms:1.0.');
              if (!hasFromStageCopy(img, '/opt/venv') || hasDirectPipInstall(img) || !(img.pip || []).includes('flask')) {
                return fail('Usa multi-stage real: instala en builder y copia /opt/venv en runtime con COPY --from=builder /opt/venv /opt/venv (sin pip install en runtime).');
              }
              if (img.config?.User !== 'appuser') return fail('Configura USER appuser en la etapa runtime.');
              if (!img.healthcheck) return fail('Define HEALTHCHECK comprobando http://localhost:5000/health.');
              const c = st.containers.find((x) => x.name === 'api-ms');
              if (!c || !c.running || c.imageId !== img.id) return fail('Levanta api-ms con py-ms:1.0.');
              if (!hasPublishedPort(c, 5010, 5000) || c.user !== 'appuser') return fail('api-ms debe publicar -p 5010:5000 y correr como appuser.');
              if (c.health !== 'healthy') return fail('api-ms debe reportar estado healthy (revisa HEALTHCHECK y curl instalado).');
              if (!hasHit(c, '/health', 'ok')) return fail('Prueba el servicio con curl http://localhost:5010/health.');
              return ok('¡Multi-stage Python completo! /opt/venv aislado, usuario appuser y estado healthy.');
            };
    VALIDADORES["DOCK-5.3.1"] = (st) => {
              if (!st.loggedIn || st.loggedInUser !== 'ana' || st.loginMethod !== 'stdin') {
                return fail('Inicia sesión como usuario "ana" usando --password-stdin (no uses -p).');
              }
              if (!findImg(st, 'ana/mi-app:1.0.0')) return fail('Etiqueta la imagen con docker tag mi-app:1.0.0 ana/mi-app:1.0.0.');
              if (!st.registry?.['ana/mi-app']?.tags?.['1.0.0']) {
                return fail('Falta publicar ana/mi-app:1.0.0 en el registro con docker push.');
              }
              return ok('¡Publicado! Autenticaste de forma segura y subiste ana/mi-app:1.0.0.');
            };
    VALIDADORES["DOCK-5.3.2"] = (st) => {
              if (!st.loggedIn || st.loggedInUser !== 'devops' || st.loginMethod !== 'stdin') {
                return fail('Inicia sesión como devops usando --password-stdin (sin -p).');
              }
              if (!findImg(st, 'devops/servicio:1.0.0')) return fail('Etiqueta como devops/servicio:1.0.0 antes de hacer push.');
              if (!st.registry?.['devops/servicio']?.tags?.['1.0.0']) return fail('Publica devops/servicio:1.0.0 con docker push.');
              return ok('¡Acceso resuelto! Corregiste el namespace y autenticaste la cuenta correcta.');
            };
    VALIDADORES["DOCK-5.3.3"] = (st) => {
              const t100 = st.registry?.['ana/portal']?.tags?.['1.0.0'];
              const t101 = st.registry?.['ana/portal']?.tags?.['1.0.1'];
              if (!t100) return fail('No elimines ni sobrescribas el tag 1.0.0 del registro.');
              if (!(t100.cmd || []).some((x) => String(x).includes('release-1.0.0')) || t100.labels?.['org.opencontainers.image.version'] !== '1.0.0') {
                return fail('El tag 1.0.0 del registro fue modificado; debe mantenerse intacto con la versión 1.0.0 original.');
              }
              if (!t101) return fail('Construye y publica el nuevo parche ana/portal:1.0.1 en el registro.');
              if (t101.labels?.['org.opencontainers.image.version'] !== '1.0.1') {
                return fail('Configura LABEL org.opencontainers.image.version="1.0.1" antes de publicar ana/portal:1.0.1.');
              }
              if (t100.id === t101.id) return fail('ana/portal:1.0.1 debe ser una compilación nueva con CMD ["echo", "release-1.0.1"], distinta de 1.0.0.');
              const local101 = findImg(st, 'ana/portal:1.0.1');
              if (!local101 || local101.source !== 'registry') {
                return fail('Borra la copia local con docker rmi ana/portal:1.0.1 para que docker run la descargue desde el registro.');
              }
              const c = st.containers.find((x) => x.name === 'check-release');
              if (!c || c.exitCode !== 0 || c.imageId !== local101.id || !(c.logs || []).some((l) => l.includes('release-1.0.1'))) {
                return fail('Tras borrar la copia local con docker rmi, ejecuta docker run --name check-release ana/portal:1.0.1.');
              }
              return ok('¡Versionado inmutable! 1.0.0 sigue intacta, 1.0.1 publicada y verificada tras pull remoto.');
            };
    VALIDADORES["DOCK-5.4.1"] = (st) => {
              const img = findImg(st, 'grocerylistapp:2.0.0');
              if (!img) return fail('Falta construir la imagen grocerylistapp:2.0.0.');
              if (!hasFromStageCopy(img, '/opt/venv') || hasDirectPipInstall(img) || !(img.pip || []).includes('flask') || !(img.pip || []).includes('gunicorn')) {
                return fail('Usa multi-stage real: instala en builder y hereda flask y gunicorn en runtime con COPY --from=builder /opt/venv /opt/venv.');
              }
              if (img.config?.Labels?.['org.opencontainers.image.title'] !== 'GroceryListApp' || img.config?.Labels?.['org.opencontainers.image.version'] !== '2.0.0') {
                return fail('Incluye etiquetas OCI org.opencontainers.image.title="GroceryListApp" y org.opencontainers.image.version="2.0.0".');
              }
              if (img.config?.User !== 'appuser') return fail('Configura USER appuser antes de EXPOSE/CMD.');
              if (!img.healthcheck) return fail('Define HEALTHCHECK comprobando http://localhost:${PORT}/health.');
              const ep = img.config?.Entrypoint || [];
              if (!Array.isArray(ep) || !ep.some((x) => x.includes('tini'))) {
                return fail('Configura ENTRYPOINT ["/usr/bin/tini", "--"].');
              }
              const cmdStr = (img.config?.Cmd || []).join(' ');
              if (!cmdStr.includes('exec gunicorn') || !cmdStr.includes('app.main:app')) {
                return fail('El CMD debe iniciar exec gunicorn sirviendo "app.main:app".');
              }
              return ok('¡Imagen v2.0.0 lista! Multi-stage, Tini, appuser, metadatos OCI y HEALTHCHECK en regla.');
            };
    VALIDADORES["DOCK-5.4.2"] = (st) => {
              const img = findImg(st, 'grocery-okhc:1.0');
              if (!img) return fail('Construye la imagen reparada grocery-okhc:1.0.');
              const c = st.containers.find((x) => x.name === 'grocery-hc');
              if (!c || !c.running || c.imageId !== img.id) return fail('Reemplaza grocery-hc usando grocery-okhc:1.0.');
              if (!hasPublishedPort(c, 8085, 8080)) return fail('Publica grocery-hc en -p 8085:8080.');
              if (c.health !== 'healthy') return fail('grocery-hc aún no reporta healthy; instala curl en un solo RUN limpio y reconstruye.');
              return ok('¡Salud recuperada! Con curl instalado en runtime, grocery-hc reporta healthy.');
            };
    VALIDADORES["DOCK-5.4.3"] = (st) => {
              const img = findImg(st, 'grocerylistapp:2.0.0');
              if (!img) return fail('Construye grocerylistapp:2.0.0 tras completar USER appuser y HEALTHCHECK.');
              if (img.config?.User !== 'appuser') return fail('Añade USER appuser al Dockerfile.');
              if (!img.healthcheck) return fail('Añade HEALTHCHECK al Dockerfile.');
              const c = st.containers.find((x) => x.name === 'grocerylist');
              if (!c || !c.running || c.imageId !== img.id) return fail('Levanta grocerylist corriendo grocerylistapp:2.0.0.');
              if (c.restartPolicy !== 'unless-stopped' || c.memory !== 256 * 1024 * 1024 || c.cpus !== 0.5 || !c.readOnly || !hasTmpfsMount(c, '/tmp')) {
                return fail('Aplica todas las restricciones en docker run: --restart unless-stopped, --memory 256m, --cpus 0.5, --read-only y --tmpfs /tmp.');
              }
              if (!hasPublishedPort(c, 8080, 8080) || !hasVolumeMount(c, 'grocerylist-data', '/data')) {
                return fail('Publica -p 8080:8080 y monta -v grocerylist-data:/data.');
              }
              if (c.health !== 'healthy' || !hasHit(c, '/health', 'ok')) {
                return fail('Comprueba que grocerylist está healthy y responde a curl http://localhost:8080/health.');
              }
              if (!st.loggedIn || st.loggedInUser !== 'alumno' || st.loginMethod !== 'stdin' || !st.registry?.['alumno/grocerylistapp']?.tags?.['2.0.0']) {
                return fail('Inicia sesión como "alumno" con --password-stdin y publica alumno/grocerylistapp:2.0.0 con docker tag y docker push.');
              }
              return ok('¡Nivel 5 completado! Construiste, endureciste, verificaste salud y publicaste GroceryListApp v2.0.0.');
            };
  })();

  // ===== DOCK-6: Orquestación Multi-Contenedor con Docker Compose =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function findSvc(st, svcName) {
    return (st?.containers || []).find((c) => c.compose?.service === svcName);
  }

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasAnyHostPort(c) {
    return (c?.ports || []).some((p) => p.hostPort != null && Number(p.hostPort) > 0);
  }

  function hasVolumeMount(c, volShortName, targetPath) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) => m.type === 'volume' && (m.name === volShortName || String(m.name || '').endsWith('_' + volShortName)) && norm(m.target) === norm(targetPath));
  }

  function findVolume(st, volShortName) {
    return (st?.volumes || []).find((v) => v.labels?.['com.docker.compose.volume'] === volShortName || v.name === volShortName || String(v.name || '').endsWith('_' + volShortName));
  }

  function hasBindMount(c, targetPath, requireRo) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) => m.type === 'bind' && norm(m.target) === norm(targetPath) && (!requireRo || !!m.readOnly));
  }

  function hasNet(c, netShortName) {
    return Object.keys(c?.networks || {}).some((n) => n === netShortName || n.endsWith('_' + netShortName));
  }

  function hasDepApplied(c, depSvc, cond) {
    return String(c?.labels?.['com.docker.compose.depends_on'] || '').split(',').some((x) => x.startsWith(depSvc + ':' + cond));
  }

  function hasHealthCmd(c, needle1, needle2) {
    const cmd = Array.isArray(c?.healthcheck?.Test) ? c.healthcheck.Test.join(' ') : '';
    return cmd.includes(needle1) && (!needle2 || cmd.includes(needle2));
  }

  function hasSnapshotFile(st, volShortName, fileName, textNeedle) {
    return (st?.composeDownSnapshots || []).some((snap) =>
      Object.keys(snap || {}).some((vn) =>
        (vn === volShortName || vn.endsWith('_' + volShortName)) &&
        String(snap[vn]?.[fileName] || '').includes(textNeedle)
      )
    );
  }

  function hasHit(c, pathPrefix, textNeedle) {
    return (c?.httpHits || []).some((h) => h.status === 200 && String(h.path || '').startsWith(pathPrefix) && (!textNeedle || String(h.body || '').includes(textNeedle)));
  }

  function parseComposeDoc(st) {
    const raw = st?.files?.['compose.yml'] || st?.files?.['compose.yaml'] || st?.files?.['docker-compose.yml'] || '';
    if (!raw || typeof DockerSim === 'undefined' || typeof DockerSim.parseCompose !== 'function') return null;
    try {
      const parsed = DockerSim.parseCompose(raw);
      return parsed && parsed.data ? parsed.data : null;
    } catch (_) {
      return null;
    }
  }
    VALIDADORES["DOCK-6.1.1"] = (st) => {
              const web = findSvc(st, 'web');
              const cache = findSvc(st, 'cache');
              const db = findSvc(st, 'db');
              if (!web || !web.running || !web.image.startsWith('nginx')) return fail('Falta el servicio web corriendo con nginx:alpine.');
              if (!hasPublishedPort(web, 8080, 80)) return fail('Publica ports: ["8080:80"] en web.');
              if (!cache || !cache.running || !cache.image.startsWith('redis')) return fail('Falta el servicio cache corriendo con redis:7-alpine.');
              if (hasAnyHostPort(cache)) return fail('cache no debe publicar ports hacia el host.');
              if (!db || !db.running || !db.image.startsWith('postgres')) return fail('Falta el servicio db corriendo con postgres:16-alpine.');
              if (hasAnyHostPort(db)) return fail('db no debe publicar ports hacia el host.');
              if (!db.envMap?.POSTGRES_PASSWORD) return fail('Define POSTGRES_PASSWORD en db.');
              if (!hasVolumeMount(db, 'db-data', '/var/lib/postgresql/data') || !findVolume(st, 'db-data')) {
                return fail('Declara y monta el volumen nombrado db-data:/var/lib/postgresql/data.');
              }
              return ok('¡Primer Compose en marcha! Tres servicios corriendo en su red privada con db-data persistente.');
            };
    VALIDADORES["DOCK-6.1.2"] = (st) => {
              const legacy = (st.containers || []).find((c) => c.name === 'legacy-web');
              if (!legacy || !legacy.running || !hasPublishedPort(legacy, 8080, 80)) {
                return fail('Mantén legacy-web activo en 8080:80; cambia el puerto de web en compose.yml.');
              }
              const web = findSvc(st, 'web');
              const api = findSvc(st, 'api');
              if (!web || !web.running || !hasPublishedPort(web, 8081, 80)) {
                return fail('Remapea web a "8081:80" en compose.yml y levanta la pila.');
              }
              if (!api || !api.running) return fail('Falta el servicio api corriendo en la pila Compose.');
              if (hasAnyHostPort(api)) return fail('Quita ports del servicio api en compose.yml para que solo sea accesible dentro de la red Compose.');
              if (!hasHit(web, '/', '')) return fail('Comprueba el servicio web con curl http://localhost:8081.');
              return ok('¡Choque resuelto! web escucha en 8081:80 junto a legacy-web y api quedó aislada internamente.');
            };
    VALIDADORES["DOCK-6.1.3"] = (st) => {
              const api = findSvc(st, 'api');
              const web = findSvc(st, 'web');
              if (!api || !api.running) return fail('Falta el servicio api compilado y corriendo.');
              if (hasAnyHostPort(api)) return fail('api debe quedar sin ports hacia el host (solo accesible vía Nginx).');
              if (!web || !web.running || !web.image.startsWith('nginx')) return fail('Falta el servicio web corriendo con nginx:alpine.');
              if (!hasPublishedPort(web, 8082, 80)) return fail('Publica ports: ["8082:80"] en web.');
              if (!hasBindMount(web, '/etc/nginx/conf.d/default.conf', true)) {
                return fail('Monta ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro en modo solo lectura.');
              }
              if (!hasHit(web, '/api/items', 'catalog') || !hasHit(api, '/api/items', 'catalog')) {
                return fail('Prueba la ruta completa con curl http://localhost:8082/api/items.');
              }
              return ok('¡Reverse proxy funcionando! Nginx en 8082 enruta hacia api:5000 por DNS interno.');
            };
    VALIDADORES["DOCK-6.2.1"] = (st) => {
              const doc = parseComposeDoc(st);
              const cond = doc?.services?.web?.depends_on?.db?.condition;
              if (cond !== 'service_healthy') {
                return fail('Configura depends_on -> db -> condition: service_healthy en el servicio web.');
              }
              const db = findSvc(st, 'db');
              const web = findSvc(st, 'web');
              if (!db || !db.running || db.health !== 'healthy' || !hasHealthCmd(db, 'pg_isready')) {
                return fail('Añade healthcheck con pg_isready a db y levántalo en estado healthy.');
              }
              if (!web || !web.running || !hasPublishedPort(web, 8083, 80) || !hasDepApplied(web, 'db', 'service_healthy')) {
                return fail('Vuelve a levantar web en 8083:80 con docker compose up -d aplicando condition: service_healthy.');
              }
              return ok('¡Dependencia sincronizada! web arrancó solo cuando db reportó healthy.');
            };
    VALIDADORES["DOCK-6.2.2"] = (st) => {
              const doc = parseComposeDoc(st);
              if (doc?.services?.web?.depends_on?.cache?.condition !== 'service_healthy') {
                return fail('Mantén depends_on -> cache -> condition: service_healthy en web.');
              }
              const cache = findSvc(st, 'cache');
              const web = findSvc(st, 'web');
              if (!cache || !cache.running || cache.health !== 'healthy' || !hasHealthCmd(cache, 'redis-cli', 'ping')) {
                return fail('Añade healthcheck: test: ["CMD", "redis-cli", "ping"] a cache y levanta la pila.');
              }
              if (!web || !web.running || !hasPublishedPort(web, 8087, 80) || !hasDepApplied(web, 'cache', 'service_healthy')) {
                return fail('Asegúrate de que web quede corriendo tras que cache pase a healthy.');
              }
              return ok('¡Trampa superada! cache reporta healthy con redis-cli ping y web arrancó detrás.');
            };
    VALIDADORES["DOCK-6.2.3"] = (st) => {
              if ((st.composeDownVolumesCount || 0) > 0) {
                return fail('Usaste docker compose down -v y destruiste el volumen notas-data. Usa down SIN -v.');
              }
              if ((st.composeDownCount || 0) < 1) {
                return fail('Ejecuta docker compose down (sin -v) antes de volver a levantar v2 con --build.');
              }
              const app = findSvc(st, 'app');
              if (!app || !app.running || !hasPublishedPort(app, 8084, 5000)) {
                return fail('Levanta app con docker compose up -d --build tras actualizar app.py.');
              }
              if (!hasVolumeMount(app, 'notas-data', '/data')) {
                return fail('Mantén el montaje notas-data:/data en compose.yml.');
              }
              if (!hasSnapshotFile(st, 'notas-data', 'registro.txt', 'dato-seguro')) {
                return fail('Escribe "dato-seguro" en /data/registro.txt ANTES de ejecutar docker compose down para demostrar persistencia.');
              }
              const vol = findVolume(st, 'notas-data');
              const txt = vol?.files?.['registro.txt'] || '';
              if (!String(txt).includes('dato-seguro')) {
                return fail('Falta /data/registro.txt con "dato-seguro" en notas-data tras el reinicio.');
              }
              if (!hasHit(app, '/', 'v2')) {
                return fail('Actualiza app.py para devolver "v2", reconstruye y comprueba curl http://localhost:8084/.');
              }
              return ok('¡Despliegue limpio! Actualizaste app a v2 manteniendo intacto el volumen notas-data.');
            };
    VALIDADORES["DOCK-6.3.1"] = (st) => {
              const netFront = (st.networks || []).find((n) => n.name === 'frontend' || n.name.endsWith('_frontend'));
              const netBack = (st.networks || []).find((n) => n.name === 'backend' || n.name.endsWith('_backend'));
              if (!netFront || !netBack) return fail('Declara las redes frontend y backend en compose.yml.');
              if (!netBack.internal) return fail('Configura internal: true en la red backend.');
              const web = findSvc(st, 'web');
              const api = findSvc(st, 'api');
              const db = findSvc(st, 'db');
              if (!web || !web.running || !hasPublishedPort(web, 8085, 80) || !hasNet(web, 'frontend') || hasNet(web, 'backend')) {
                return fail('web debe correr en 8085:80 conectado solo a frontend.');
              }
              if (!api || !api.running || hasAnyHostPort(api) || !hasNet(api, 'frontend') || !hasNet(api, 'backend')) {
                return fail('api debe correr sin ports y conectada tanto a frontend como a backend.');
              }
              if (!db || !db.running || hasAnyHostPort(db) || hasNet(db, 'frontend') || !hasNet(db, 'backend')) {
                return fail('db debe quedar sin ports al host y conectada solo a backend.');
              }
              return ok('¡Red segmentada! web y db están aisladas entre sí y backend es internal: true.');
            };
    VALIDADORES["DOCK-6.3.2"] = (st) => {
              if ((st.composeDownVolumesCount || 0) > 0) {
                return fail('Usaste docker compose down -v y destruiste pg-datos. Reinicia usando down SIN -v.');
              }
              const giLines = String(st.files?.['.gitignore'] || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
              const idxWild = giLines.findIndex((l) => l === '.env*' || l === '.env.*');
              const idxEx = giLines.indexOf('!.env.example');
              if (idxWild < 0 || !giLines.some((l) => l === 'secrets/' || l === 'secrets') || idxEx < idxWild) {
                return fail('Incluye .env* (o .env.*), secrets/ y después !.env.example en .gitignore.');
              }
              const doc = parseComposeDoc(st);
              const dbRaw = doc?.services?.db;
              if (dbRaw?.environment && Object.prototype.hasOwnProperty.call(dbRaw.environment, 'POSTGRES_PASSWORD')) {
                return fail('Elimina POSTGRES_PASSWORD de environment en compose.yml para no dejar la clave en el YAML.');
              }
              const envFiles = Array.isArray(dbRaw?.env_file) ? dbRaw.env_file : (dbRaw?.env_file ? [dbRaw.env_file] : []);
              if (!envFiles.some((e) => String(e).includes('.env'))) {
                return fail('Configura env_file: .env en el servicio db dentro de compose.yml.');
              }
              if ((st.composeDownCount || 0) < 1) {
                return fail('Reinicia la pila con docker compose down (sin -v) y docker compose up -d.');
              }
              const db = findSvc(st, 'db');
              if (!db || !db.running) return fail('Levanta el servicio db con docker compose up -d.');
              if (db.envMap?.POSTGRES_DB !== 'tienda' || db.envMap?.POSTGRES_PASSWORD !== 'supersecreta') {
                return fail('Asegúrate de que db carga las variables desde .env.');
              }
              const vol = findVolume(st, 'pg-datos');
              if (!hasSnapshotFile(st, 'pg-datos', 'sentinel.txt', 'backup.ok') || !String(vol?.files?.['sentinel.txt'] || '').includes('backup.ok')) {
                return fail('Se perdió sentinel.txt en pg-datos (usa docker compose down sin -v).');
              }
              return ok('¡Secretos protegidos! .gitignore blindado con .env* + !.env.example, variables vía env_file y volumen intacto.');
            };
    VALIDADORES["DOCK-6.3.3"] = (st) => {
              const doc = parseComposeDoc(st);
              if (doc?.services?.api?.depends_on?.db?.condition !== 'service_healthy') {
                return fail('Configura depends_on -> db -> condition: service_healthy en api.');
              }
              const db = findSvc(st, 'db');
              const api = findSvc(st, 'api');
              if (!db || !db.running || db.health !== 'healthy' || !hasHealthCmd(db, 'pg_isready') || db.restartPolicy !== 'unless-stopped') {
                return fail('db debe estar running (healthy con pg_isready) y restart: unless-stopped.');
              }
              if (db.envMap?.POSTGRES_DB !== 'nexusdb' || db.envMap?.POSTGRES_USER !== 'nexus' || !hasVolumeMount(db, 'nexus-db', '/var/lib/postgresql/data')) {
                return fail('Configura env_file: .env (nexus/nexusdb) y volumen nexus-db:/var/lib/postgresql/data en db.');
              }
              if (!api || !api.running || api.restartPolicy !== 'unless-stopped' || !hasPublishedPort(api, 8086, 5000) || !hasDepApplied(api, 'db', 'service_healthy')) {
                return fail('api debe estar running en 8086:5000 con restart: unless-stopped esperando a db healthy.');
              }
              if (api.envMap?.APP_ENV !== 'production') return fail('Define APP_ENV=production en .env y usa env_file: .env en api.');
              if (!hasHit(api, '/status', 'production')) return fail('Comprueba la configuración cargada con curl http://localhost:8086/status.');
              return ok('¡Pila resiliente lista! Variables desde .env, espera por salud de Postgres y restart: unless-stopped.');
            };
    VALIDADORES["DOCK-6.4.1"] = (st) => {
              const doc = parseComposeDoc(st);
              if (doc?.services?.web?.depends_on?.app?.condition !== 'service_healthy') {
                return fail('Configura depends_on -> app -> condition: service_healthy en web.');
              }
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy' || hasAnyHostPort(app)) {
                return fail('app debe correr healthy y sin publicar ports hacia el host.');
              }
              if (app.restartPolicy !== 'unless-stopped' || !hasVolumeMount(app, 'grocerylist-data', '/data')) {
                return fail('Añade restart: unless-stopped y monta grocerylist-data:/data en app.');
              }
              if (!web || !web.running || !hasPublishedPort(web, 80, 80) || web.restartPolicy !== 'unless-stopped' || !hasDepApplied(web, 'app', 'service_healthy')) {
                return fail('web debe publicar "80:80" con restart: unless-stopped y depender de app (service_healthy).');
              }
              if (!hasBindMount(web, '/etc/nginx/conf.d/default.conf', true)) {
                return fail('Monta ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro.');
              }
              if (!hasHit(web, '/', 'Grocery List') || !hasHit(app, '/', 'Grocery List')) {
                return fail('Verifica el proxy inverso ejecutando curl http://localhost/.');
              }
              return ok('¡Lab 07 base funcionando! Nginx en 80:80 sirve GroceryListApp v2 tras esperar su estado healthy.');
            };
    VALIDADORES["DOCK-6.4.2"] = (st) => {
              const hp = (st.containers || []).find((c) => c.name === 'host-proxy');
              if (!hp || !hp.running || !hasPublishedPort(hp, 80, 80)) {
                return fail('No detengas host-proxy en el puerto 80; remapea web a 8888:80.');
              }
              const web = findSvc(st, 'web');
              const app = findSvc(st, 'app');
              if (!app || !app.running || app.health !== 'healthy' || hasAnyHostPort(app)) {
                return fail('app debe correr healthy y sin exponer puerto al host.');
              }
              if (!web || !web.running || !hasPublishedPort(web, 8888, 80)) {
                return fail('Remapea web a "8888:80" en compose.yml y levanta la pila.');
              }
              if (!hasHit(web, '/health', 'ok') || !hasHit(app, '/health', 'ok')) {
                return fail('Corrige proxy_pass a http://app:8080; y comprueba con curl http://localhost:8888/health.');
              }
              return ok('¡502 y colisión de puerto resueltos! web responde en 8888 y enruta hacia app:8080.');
            };
    VALIDADORES["DOCK-6.4.3"] = (st) => {
              if ((st.composeDownVolumesCount || 0) > 0) {
                return fail('Usaste docker compose down -v y destruiste grocerylist-data. Reinicia con down SIN -v.');
              }
              const gNet = (st.networks || []).find((n) => n.name === 'grocery-net' || n.name.endsWith('_grocery-net'));
              if (!gNet) return fail('Declara la red dedicada grocery-net en compose.yml.');
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy' || hasAnyHostPort(app) || !hasNet(app, 'grocery-net')) {
                return fail('app debe correr healthy, sin ports al host y conectado a grocery-net.');
              }
              if (!web || !web.running || !hasPublishedPort(web, 8888, 80) || !hasNet(web, 'grocery-net')) {
                return fail('web debe publicar "8888:80" y estar conectado a grocery-net.');
              }
              if (app.restartPolicy !== 'unless-stopped' || web.restartPolicy !== 'unless-stopped') {
                return fail('Mantén restart: unless-stopped tanto en app como en web.');
              }
              if ((st.composeDownCount || 0) < 1) {
                return fail('Ejecuta docker compose down (sin -v) y docker compose up -d para aplicar la red y validar la persistencia.');
              }
              if (!hasSnapshotFile(st, 'grocerylist-data', 'lista.txt', 'leche') || !hasSnapshotFile(st, 'grocerylist-data', 'lista.txt', 'huevos')) {
                return fail('Añade "huevos" (conservando "leche") en /data/lista.txt ANTES de ejecutar docker compose down para demostrar la persistencia.');
              }
              const vol = findVolume(st, 'grocerylist-data');
              const lista = String(vol?.files?.['lista.txt'] || '');
              if (!lista.includes('leche') || !lista.includes('huevos')) {
                return fail('El volumen grocerylist-data debe conservar "leche" y "huevos" en /data/lista.txt tras el reinicio.');
              }
              if (!hasHit(web, '/', 'Grocery List') || !hasHit(web, '/health', 'ok')) {
                return fail('Comprueba ambos endpoints vía Nginx: curl http://localhost:8888/ y curl http://localhost:8888/health.');
              }
              return ok('¡Nivel 6 completado! Pila GroceryListApp v2 en red grocery-net con Nginx reverse proxy y persistencia demostrada.');
            };
  })();

  // ===== DOCK-7: Variables de Entorno, Precedencia y Gestión de Secretos =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  function findImg(st, ref) {
    return (st?.images || []).find((i) => Array.isArray(i.repoTags) && i.repoTags.includes(ref));
  }

  function findSvc(st, svcName) {
    return (st?.containers || []).find((c) => c.compose?.service === svcName);
  }

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasAnyHostPort(c) {
    return (c?.ports || []).some((p) => p.hostPort != null && Number(p.hostPort) > 0);
  }

  function hasVolumeMount(c, volShortName, targetPath) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) => m.type === 'volume' && (m.name === volShortName || String(m.name || '').endsWith('_' + volShortName)) && norm(m.target) === norm(targetPath));
  }



  function hasNet(c, netShortName) {
    return Object.keys(c?.networks || {}).some((n) => n === netShortName || n.endsWith('_' + netShortName));
  }

  function hasDepApplied(c, depSvc, cond) {
    return String(c?.labels?.['com.docker.compose.depends_on'] || '').split(',').some((x) => x.startsWith(depSvc + ':' + cond));
  }

  function hasHit(c, pathPrefix, textNeedle) {
    return (c?.httpHits || []).some((h) => h.status === 200 && String(h.path || '').startsWith(pathPrefix) && (!textNeedle || String(h.body || '').includes(textNeedle)));
  }

  function parseComposeDoc(st) {
    const raw = st?.files?.['compose.yml'] || st?.files?.['compose.yaml'] || st?.files?.['docker-compose.yml'] || '';
    if (!raw || typeof DockerSim === 'undefined' || typeof DockerSim.parseCompose !== 'function') return null;
    try {
      const parsed = DockerSim.parseCompose(raw);
      return parsed && parsed.data ? parsed.data : null;
    } catch (_) {
      return null;
    }
  }

  function imageContainsSecret(img, needles) {
    const list = needles.map((n) => String(n));
    const layerHit = (img?.layers || []).some((l) => list.some((n) => String(l.createdBy || '').includes(n)));
    const envHit = (img?.config?.Env || []).some((e) => list.some((n) => String(e || '').includes(n)));
    return layerHit || envHit;
  }

  function hasExactEnvFile(svcRaw, targetName) {
    const raw = svcRaw?.env_file;
    const list = Array.isArray(raw) ? raw : (raw != null ? [raw] : []);
    return list.some((item) => {
      const p = typeof item === 'string' ? item : String(item?.path || '');
      const clean = p.trim().replace(/^\.\//, '');
      return clean === targetName;
    });
  }

  function svcEnvHasKey(svcRaw, key) {
    const env = svcRaw?.environment;
    if (!env) return false;
    if (Array.isArray(env)) return env.some((line) => String(line).split('=')[0].trim() === key);
    if (typeof env === 'object') return Object.prototype.hasOwnProperty.call(env, key);
    return false;
  }

  function bindMountSourceEndsWith(c, targetPath, suffix) {
    const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';
    return (c?.mounts || []).some((m) =>
      m.type === 'bind' &&
      norm(m.target) === norm(targetPath) &&
      !!m.readOnly &&
      String(m.source || '').replace(/\\/g, '/').endsWith(suffix)
    );
  }
    VALIDADORES["DOCK-7.1.1"] = (st) => {
              const cy = String(st.files?.['compose.yml'] || '');
              if (!cy.includes('${APP_PORT}') || !cy.includes('${APP_ENV}') || !cy.includes('${POSTGRES_PASSWORD}')) {
                return fail('Mantén las referencias ${APP_PORT}, ${APP_ENV} y ${POSTGRES_PASSWORD} en compose.yml (parametrizando desde .env).');
              }
              const dotEnv = String(st.files?.['.env'] || '');
              if (!dotEnv.includes('APP_PORT=8090') || !dotEnv.includes('APP_ENV=staging')) {
                return fail('Define APP_PORT=8090 y APP_ENV=staging dentro de .env.');
              }
              const api = findSvc(st, 'api');
              const db = findSvc(st, 'db');
              if (!db || !db.running || db.envMap?.POSTGRES_DB !== 'appdb' || db.envMap?.POSTGRES_USER !== 'app' || db.envMap?.POSTGRES_PASSWORD !== 'clave_staging') {
                return fail('Define POSTGRES_USER=app, POSTGRES_PASSWORD=clave_staging y POSTGRES_DB=appdb en .env y levanta la pila.');
              }
              if (!api || !api.running || !hasPublishedPort(api, 8090, 5000)) {
                return fail('Define APP_PORT=8090 en .env para publicar api en 8090:5000.');
              }
              if (api.envMap?.APP_ENV !== 'staging' || api.envMap?.LOG_LEVEL !== 'info') {
                return fail('Define APP_ENV=staging y LOG_LEVEL=info en .env y vuelve a levantar.');
              }
              if (!hasHit(api, '/info', 'env=staging level=info')) {
                return fail('Comprueba el servicio en staging ejecutando curl http://localhost:8090/info.');
              }
              return ok('¡Entorno parametrizado! .env resolvió puertos y variables de api y db sin tocar compose.yml.');
            };
    VALIDADORES["DOCK-7.1.2"] = (st) => {
              const cy = String(st.files?.['compose.yml'] || '');
              if (!cy.includes('${APP_PORT}') || !cy.includes('${LOG_LEVEL}')) {
                return fail('No fijes valores en compose.yml: mantén ${APP_PORT} y ${LOG_LEVEL} e interpola desde .env.');
              }
              const dotEnv = String(st.files?.['.env'] || '');
              if (!dotEnv.includes('APP_PORT=8091') || !dotEnv.includes('LOG_LEVEL=info')) {
                return fail('Crea .env definiendo APP_PORT=8091 y LOG_LEVEL=info.');
              }
              const api = findSvc(st, 'api');
              if (!api || !api.running || !hasPublishedPort(api, 8091, 5000)) {
                return fail('Crea .env con APP_PORT=8091 para que api publique 8091:5000 (no puerto vacío).');
              }
              if (api.envMap?.LOG_LEVEL !== 'info') {
                return fail('Define LOG_LEVEL=info en .env.');
              }
              if (!hasHit(api, '/info', 'env=dev level=info')) {
                return fail('Verifica el endpoint resuelto con curl http://localhost:8091/info.');
              }
              return ok('¡Sustitución corregida! Ya no hay variables vacías al procesar compose.yml.');
            };
    VALIDADORES["DOCK-7.1.3"] = (st) => {
              const dotEnv = String(st.files?.['.env'] || '');
              if (!dotEnv.includes('APP_ENV=staging') || !dotEnv.includes('APP_PORT=8090')) {
                return fail('No edites .env de staging; crea prod.env y usa --env-file prod.env.');
              }
              const prodEnv = String(st.files?.['prod.env'] || '');
              if (!prodEnv.includes('APP_ENV=production') || !prodEnv.includes('APP_PORT=8092')) {
                return fail('Crea prod.env con APP_ENV=production, APP_PORT=8092 y LOG_LEVEL=warn.');
              }
              const cy = String(st.files?.['compose.yml'] || '');
              if (!cy.includes('${APP_PORT}') || !cy.includes('${APP_ENV}')) {
                return fail('Mantén ${APP_PORT} y ${APP_ENV} en compose.yml sin valores fijos.');
              }
              const img = findImg(st, 'portal:1.0.0');
              const api = findSvc(st, 'api');
              if (!img || !api || !api.running || api.imageId !== img.id) {
                return fail('Mantén y reutiliza la imagen inmutable portal:1.0.0.');
              }
              if (!hasPublishedPort(api, 8092, 5000) || api.envMap?.APP_ENV !== 'production' || api.envMap?.LOG_LEVEL !== 'warn') {
                return fail('Despliega con docker compose --env-file prod.env up -d usando APP_ENV=production, APP_PORT=8092 y LOG_LEVEL=warn.');
              }
              if (!hasHit(api, '/info', 'env=production level=warn')) {
                return fail('Verifica el despliegue de producción con curl http://localhost:8092/info.');
              }
              return ok('¡Misma imagen, nuevo ambiente! Promocionaste portal:1.0.0 a producción con --env-file prod.env.');
            };
    VALIDADORES["DOCK-7.2.1"] = (st) => {
              const doc = parseComposeDoc(st);
              if (!hasExactEnvFile(doc?.services?.api, 'app.env') || !hasExactEnvFile(doc?.services?.db, 'db.env')) {
                return fail('Declara env_file: ./app.env en api y env_file: ./db.env en db.');
              }
              const api = findSvc(st, 'api');
              const db = findSvc(st, 'db');
              if (!api || !api.running || !hasPublishedPort(api, 8090, 5000)) return fail('Levanta api en 8090:5000.');
              if (api.envMap?.API_TOKEN !== 'tok_app_77' || api.envMap?.POSTGRES_PASSWORD) {
                return fail('api debe recibir API_TOKEN desde app.env y NO tener POSTGRES_PASSWORD.');
              }
              if (!db || !db.running || db.envMap?.POSTGRES_DB !== 'tiendadb' || db.envMap?.API_TOKEN) {
                return fail('db debe recibir POSTGRES_DB=tiendadb desde db.env y NO tener API_TOKEN.');
              }
              return ok('¡Segmentación limpia! Cada servicio carga únicamente su propio archivo env_file.');
            };
    VALIDADORES["DOCK-7.2.2"] = (st) => {
              const cy = String(st.files?.['compose.yml'] || '');
              if (!cy.includes('${WEB_PORT}')) {
                return fail('Mantén "${WEB_PORT}:5000" en compose.yml e interpola desde .env.');
              }
              const dotEnv = String(st.files?.['.env'] || '');
              if (!dotEnv.includes('WEB_PORT=8093')) {
                return fail('Crea .env con WEB_PORT=8093 (env_file no interpola el YAML).');
              }
              const api = findSvc(st, 'api');
              if (!api || !api.running || !hasPublishedPort(api, 8093, 5000)) {
                return fail('Define WEB_PORT=8093 en .env (no solo en web.env) para interpolar 8093:5000.');
              }
              if (api.envMap?.APP_MODE !== 'canary') return fail('Mantén env_file: ./web.env cargando APP_MODE=canary.');
              if (!hasHit(api, '/mode', 'mode=canary')) return fail('Comprueba el servicio con curl http://localhost:8093/mode.');
              return ok('¡Diferencia dominada! .env interpoló compose.yml y env_file inyectó APP_MODE en el contenedor.');
            };
    VALIDADORES["DOCK-7.2.3"] = (st) => {
              const api = findSvc(st, 'api');
              if (!api || !api.running || !hasPublishedPort(api, 8094, 5000)) return fail('Levanta api en 8094:5000.');
              if (api.envMap?.LOG_LEVEL !== 'info') return fail('Quita LOG_LEVEL: debug de environment en compose.yml para que api herede LOG_LEVEL=info desde app.env.');
              if (!hasHit(api, '/info', 'level=info')) return fail('Comprueba el nivel activo en api con curl http://localhost:8094/info.');
              const probe = (st.containers || []).find((c) => c.name === 'probe-trace');
              if (!probe || probe.compose?.service !== 'api' || probe.envMap?.LOG_LEVEL !== 'trace' || !(probe.logs || []).some((l) => l.includes('LOG_LEVEL=trace'))) {
                return fail('Ejecuta la tarea puntual con Compose CLI: docker compose run --name probe-trace -e LOG_LEVEL=trace api env.');
              }
              return ok('¡Precedencia demostrada! app.env ganó al ENV base y run -e LOG_LEVEL=trace sobrescribió a todos.');
            };
    VALIDADORES["DOCK-7.3.1"] = (st) => {
              const api = findSvc(st, 'api');
              if (!api || !api.running || !hasPublishedPort(api, 8095, 5000)) return fail('Levanta api en 8095:5000 con docker compose up -d --build.');
              const img = (st.images || []).find((i) => i.id === api.imageId);
              if (!img || imageContainsSecret(img, ['super_secreto', 'API_SECRET', 'DB_PASS', '1234'])) {
                return fail('La imagen todavía conserva secretos en ENV/ARG (docker history); elimínalos del Dockerfile y reconstruye con --build.');
              }
              if ((img.files || []).some((f) => f.endsWith('/.env') || f.includes('/secrets/'))) {
                return fail('.env entró en la imagen durante COPY . .; añade .dockerignore excluyendo .env y reconstruye.');
              }
              const doc = parseComposeDoc(st);
              if (!hasExactEnvFile(doc?.services?.api, '.env') || svcEnvHasKey(doc?.services?.api, 'API_SECRET')) {
                return fail('Inyecta API_SECRET desde env_file: .env (sin escribir API_SECRET en environment de compose.yml).');
              }
              const dotEnv = String(st.files?.['.env'] || '');
              if (!/^\s*API_SECRET=.+/m.test(dotEnv) || dotEnv.includes('super_secreto')) {
                return fail('Define una nueva API_SECRET dentro de .env.');
              }
              if (!api.envMap?.API_SECRET || api.envMap.API_SECRET === 'super_secreto') {
                return fail('Asegúrate de que el contenedor api recibe la nueva API_SECRET desde .env.');
              }
              return ok('¡Capas limpias! Imagen protegida con .dockerignore, sin ENV/ARG secretos y clave inyectada vía env_file.');
            };
    VALIDADORES["DOCK-7.3.2"] = (st) => {
              const ex = String(st.files?.['.env.example'] || '');
              if (ex.includes('LeakPass2024!') || ex.includes('RotadaSeguro2026!') || !ex.includes('DB_PASS=')) {
                return fail('Limpia .env.example dejando DB_PASS= vacío (sin contraseñas reales).');
              }
              const gi = String(st.files?.['.gitignore'] || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
              const iWild = gi.findIndex((l) => l === '.env.*' || l === '.env*');
              const iEx = gi.indexOf('!.env.example');
              if (!gi.includes('.env') || iWild < 0 || !gi.some((l) => l === 'secrets/' || l === 'secrets') || iEx < iWild) {
                return fail('Completa .gitignore con .env, .env.*, secrets/ y al final !.env.example.');
              }
              const api = findSvc(st, 'api');
              if (!api || !api.running || api.envMap?.DB_PASS !== 'RotadaSeguro2026!') {
                return fail('Rota DB_PASS=RotadaSeguro2026! en .env y recrea api con docker compose up -d.');
              }
              return ok('¡Fuga mitigada y credencial rotada! Plantilla limpia, .gitignore completo y clave nueva aplicada con up -d.');
            };
    VALIDADORES["DOCK-7.3.3"] = (st) => {
              if (!String(st.files?.['secrets/db_password.txt'] || '').includes('clave_archivo_seguro')) {
                return fail('Crea secrets/db_password.txt con el secreto "clave_archivo_seguro".');
              }
              const gi = String(st.files?.['.gitignore'] || '').split(/\r?\n/).map((l) => l.trim());
              if (!gi.some((l) => l === 'secrets/' || l === 'secrets')) return fail('Protege la carpeta secrets/ en .gitignore.');
              const api = findSvc(st, 'api');
              if (!api || !api.running || !hasPublishedPort(api, 8096, 5000)) return fail('Levanta api en 8096:5000.');
              const img = (st.images || []).find((i) => i.id === api.imageId);
              if (!img || (img.files || []).some((f) => f.includes('/secrets/') || f.endsWith('/.env'))) {
                return fail('secrets/ se copió dentro de la imagen; crea .dockerignore excluyendo secrets/ y reconstruye.');
              }
              if (!bindMountSourceEndsWith(api, '/run/secrets/db_password', 'secrets/db_password.txt')) {
                return fail('Monta ./secrets/db_password.txt:/run/secrets/db_password:ro en modo solo lectura.');
              }
              if (api.envMap?.DB_PASSWORD_FILE !== '/run/secrets/db_password' || api.envMap?.DB_PASSWORD) {
                return fail('Define DB_PASSWORD_FILE=/run/secrets/db_password y NO expongas DB_PASSWORD en env.');
              }
              if (!hasHit(api, '/health', 'ok')) return fail('Verifica la aplicación con curl http://localhost:8096/health.');
              return ok('¡Secreto montado en solo lectura! Imagen limpia con .dockerignore y inspect solo ve DB_PASSWORD_FILE.');
            };
    VALIDADORES["DOCK-7.4.1"] = (st) => {
              const ex = String(st.files?.['.env.example'] || '');
              if (!ex.includes('WEB_PORT=') || !ex.includes('APP_ENV=') || ex.includes('8890') || ex.includes('staging')) {
                return fail('Crea .env.example como plantilla vacía (WEB_PORT= y APP_ENV= sin valores reales).');
              }
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy' || hasAnyHostPort(app) || app.envMap?.APP_ENV !== 'staging') {
                return fail('app debe correr healthy sin ports al host y con APP_ENV=staging vía .env.');
              }
              if (!web || !web.running || !hasPublishedPort(web, 8890, 80) || !hasDepApplied(web, 'app', 'service_healthy')) {
                return fail('web debe publicar 8890:80 (interpolado desde WEB_PORT) esperando a app healthy.');
              }
              if (!hasHit(web, '/info', 'env=staging') || !hasHit(web, '/health', 'ok')) {
                return fail('Verifica ambos endpoints a través de Nginx: curl http://localhost:8890/info y /health.');
              }
              return ok('¡GroceryListApp parametrizada! .env controla puerto y ambiente con plantilla limpia.');
            };
    VALIDADORES["DOCK-7.4.2"] = (st) => {
              const doc = parseComposeDoc(st);
              if (!hasExactEnvFile(doc?.services?.db, 'db.env') || svcEnvHasKey(doc?.services?.db, 'POSTGRES_PASSWORD')) {
                return fail('Usa env_file: db.env en db y quita POSTGRES_PASSWORD fijo de environment en compose.yml.');
              }
              if (!hasExactEnvFile(doc?.services?.app, '.env') || svcEnvHasKey(doc?.services?.app, 'SECRET_KEY')) {
                return fail('Usa env_file: .env en app sin dejar SECRET_KEY fija en compose.yml.');
              }
              const app = findSvc(st, 'app');
              const db = findSvc(st, 'db');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy') return fail('Reconstruye y levanta app en estado healthy.');
              const img = (st.images || []).find((i) => i.id === app.imageId);
              if (!img || imageContainsSecret(img, ['prod_leak_999', 'SECRET_KEY'])) {
                return fail('La imagen de app aún tiene SECRET_KEY en el Dockerfile; bórralo y reconstruye con --build.');
              }
              if (app.envMap?.SECRET_KEY !== 'app_key_runtime_2026') return fail('Pasa SECRET_KEY=app_key_runtime_2026 mediante .env + env_file.');
              if (!db || !db.running || hasAnyHostPort(db) || db.envMap?.POSTGRES_PASSWORD !== 'db_runtime_2026' || db.envMap?.POSTGRES_DB !== 'grocerydb') {
                return fail('Quita ports de db y carga POSTGRES_* desde db.env con env_file.');
              }
              const gi = String(st.files?.['.gitignore'] || '').split(/\r?\n/).map((l) => l.trim());
              const hasEnvRule = gi.includes('.env') || gi.includes('.env*');
              const hasDbEnvRule = gi.includes('db.env') || gi.includes('*.env');
              if (!hasEnvRule || !hasDbEnvRule) return fail('Ignora .env y db.env (o *.env) en .gitignore.');
              if (!web || !web.running || !hasPublishedPort(web, 8890, 80) || !hasHit(web, '/health', 'ok')) {
                return fail('Verifica la pila reparada con curl http://localhost:8890/health.');
              }
              return ok('¡Auditoría aprobada! Imagen limpia de SECRET_KEY, db sin puertos públicos y env_file protegidos.');
            };
    VALIDADORES["DOCK-7.4.3"] = (st) => {
              const cy = String(st.files?.['compose.yml'] || '');
              if (!cy.includes('${WEB_PORT}')) {
                return fail('Usa "${WEB_PORT}:80" en web para parametrizar el puerto desde prod.env.');
              }
              const prodEnv = String(st.files?.['prod.env'] || '');
              if (!prodEnv.includes('WEB_PORT=8891') || !prodEnv.includes('APP_ENV=production')) {
                return fail('Crea prod.env con WEB_PORT=8891 y APP_ENV=production.');
              }
              const doc = parseComposeDoc(st);
              if (!hasExactEnvFile(doc?.services?.app, 'prod.env')) {
                return fail('Configura env_file: prod.env en app.');
              }
              if (!String(st.files?.['secrets/session.key'] || '').includes('clave_sesion_prod_2026')) {
                return fail('Crea secrets/session.key con "clave_sesion_prod_2026".');
              }
              const gi = String(st.files?.['.gitignore'] || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
              const iWild = gi.findIndex((l) => l === '.env.*' || l === '.env*');
              if (!gi.includes('.env') || iWild < 0 || !gi.includes('*.env') || !gi.some((l) => l === 'secrets/' || l === 'secrets') || gi.indexOf('!.env.example') < iWild) {
                return fail('Completa .gitignore con .env, .env.*, *.env, secrets/ y !.env.example.');
              }
              const gNet = (st.networks || []).find((n) => n.name === 'grocery-net' || n.name.endsWith('_grocery-net'));
              if (!gNet) return fail('Declara y usa la red dedicada grocery-net.');
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy' || hasAnyHostPort(app) || !hasNet(app, 'grocery-net')) {
                return fail('app debe correr healthy sin ports al host en grocery-net.');
              }
              if (!bindMountSourceEndsWith(app, '/run/secrets/session_key', 'secrets/session.key') || !hasVolumeMount(app, 'grocerylist-data', '/data')) {
                return fail('Monta ./secrets/session.key:/run/secrets/session_key:ro y grocerylist-data:/data en app.');
              }
              if (app.envMap?.SESSION_KEY_FILE !== '/run/secrets/session_key' || app.envMap?.SESSION_KEY || app.envMap?.APP_ENV !== 'production') {
                return fail('Configura APP_ENV=production vía prod.env y SESSION_KEY_FILE=/run/secrets/session_key (sin SESSION_KEY en env).');
              }
              if (!web || !web.running || !hasPublishedPort(web, 8891, 80) || !hasNet(web, 'grocery-net') || !hasDepApplied(web, 'app', 'service_healthy')) {
                return fail('web debe publicar 8891:80 (vía --env-file prod.env) conectado a grocery-net esperando a app healthy.');
              }
              if (!hasHit(web, '/', 'Grocery List') || !hasHit(web, '/health', 'ok') || !hasHit(web, '/info', 'env=production')) {
                return fail('Comprueba /, /health e /info en http://localhost:8891.');
              }
              return ok('¡Nivel 7 completado! Despliegue multi-ambiente blindado con prod.env, secreto montado :ro y GroceryListApp healthy.');
            };
  })();

  // ===== DOCK-8: Redes, Persistencia y Diagnóstico de Aplicaciones Compuestas =====
  (function () {
const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });
  const norm = (p) => String(p || '').replace(/\/+$/, '') || '/';

  function findCtr(st, name) {
    return (st?.containers || []).find((c) => c.name === name);
  }

  function findSvc(st, svcName) {
    return (st?.containers || []).find((c) => c.compose?.service === svcName);
  }

  function findNet(st, shortName) {
    return (st?.networks || []).find((n) => !n.builtin && (n.name === shortName || n.name.endsWith('_' + shortName)));
  }

  function findVolume(st, volShortName) {
    return (st?.volumes || []).find((v) => v.labels?.['com.docker.compose.volume'] === volShortName || v.name === volShortName || String(v.name || '').endsWith('_' + volShortName));
  }

  function hasPublishedPort(c, hostPort, containerPort) {
    return (c?.ports || []).some((p) => Number(p.hostPort) === Number(hostPort) && Number(p.containerPort) === Number(containerPort));
  }

  function hasAnyHostPort(c) {
    return (c?.ports || []).some((p) => p.hostPort != null && Number(p.hostPort) > 0);
  }

  function hasVolumeMount(c, volShortName, targetPath) {
    return (c?.mounts || []).some((m) => m.type === 'volume' && !m.anonymous && (m.name === volShortName || String(m.name || '').endsWith('_' + volShortName)) && norm(m.target) === norm(targetPath));
  }

  function hasBindMount(c, targetPath, requireRo) {
    return (c?.mounts || []).some((m) => m.type === 'bind' && norm(m.target) === norm(targetPath) && (!requireRo || !!m.readOnly));
  }

  function hasNet(c, netShortName) {
    return Object.keys(c?.networks || {}).some((n) => n === netShortName || n.endsWith('_' + netShortName));
  }

  // Nombres cortos de las redes de un contenedor (sin el prefijo del proyecto Compose).
  function netNames(c) {
    const prefix = c?.compose?.project ? c.compose.project + '_' : '';
    return Object.keys(c?.networks || {}).map((n) => (prefix && n.startsWith(prefix) ? n.slice(prefix.length) : n)).sort();
  }

  function onlyNets(c, list) {
    const got = netNames(c);
    const want = list.slice().sort();
    return got.length === want.length && got.every((n, i) => n === want[i]);
  }

  function hasHit(c, pathPrefix, textNeedle) {
    return (c?.httpHits || []).some((h) => h.status === 200 && String(h.path || '').startsWith(pathPrefix) && (!textNeedle || String(h.body || '').includes(textNeedle)));
  }

  function hasSnapshotFile(st, volShortName, fileName, textNeedle) {
    return (st?.composeDownSnapshots || []).some((snap) =>
      Object.keys(snap || {}).some((vn) =>
        (vn === volShortName || vn.endsWith('_' + volShortName)) &&
        String(snap[vn]?.[fileName] || '').includes(textNeedle)
      )
    );
  }

  function parseComposeDoc(st) {
    const raw = st?.files?.['compose.yml'] || st?.files?.['compose.yaml'] || st?.files?.['docker-compose.yml'] || '';
    if (!raw || typeof DockerSim === 'undefined' || typeof DockerSim.parseCompose !== 'function') return null;
    try {
      const parsed = DockerSim.parseCompose(raw);
      return parsed && parsed.data ? parsed.data : null;
    } catch (_) {
      return null;
    }
  }

  function hasExactEnvFile(svcRaw, targetName) {
    const raw = svcRaw?.env_file;
    const list = Array.isArray(raw) ? raw : (raw != null ? [raw] : []);
    return list.some((item) => {
      const p = typeof item === 'string' ? item : String(item?.path || '');
      return p.trim().replace(/^\.\//, '') === targetName;
    });
  }

  function svcEnvHasKey(svcRaw, key) {
    const env = svcRaw?.environment;
    if (!env) return false;
    if (Array.isArray(env)) return env.some((line) => String(line).split('=')[0].trim() === key);
    if (typeof env === 'object') return Object.prototype.hasOwnProperty.call(env, key);
    return false;
  }

  // Destinos de proxy_pass escritos en un archivo de configuración de Nginx.
  function proxyTargets(st, fileName) {
    const txt = String(st?.files?.[fileName] || '');
    const outList = [];
    const re = /^\s*proxy_pass\s+https?:\/\/([^;\s]+)\s*;/gm;
    let m;
    while ((m = re.exec(txt))) outList.push(m[1].replace(/\/$/, ''));
    return outList;
  }

  function proxyOnlyTo(st, fileName, target) {
    const list = proxyTargets(st, fileName);
    return list.length > 0 && list.every((t) => t === target);
  }
    VALIDADORES["DOCK-8.1.1"] = (st) => {
              if (!findNet(st, 'app-net')) return fail('Crea la red con docker network create app-net.');
              const cat = findCtr(st, 'catalogo');
              const cli = findCtr(st, 'cliente');
              if (!cat || !cat.running || !hasNet(cat, 'app-net')) return fail('Arranca catalogo (nginx:alpine) con --network app-net.');
              if (hasAnyHostPort(cat)) return fail('catalogo es un servicio interno: arráncalo sin -p.');
              if (!cli || !cli.running || !hasNet(cli, 'app-net')) return fail('Arranca cliente (alpine sleep 3600) con --network app-net.');
              if (!hasHit(cat, '/', 'nginx')) return fail('Pide la página desde cliente: docker exec cliente wget -qO- http://catalogo.');
              return ok('¡Red propia funcionando! cliente encontró a catalogo por su nombre, sin IP y sin puertos publicados.');
            };
    VALIDADORES["DOCK-8.1.2"] = (st) => {
              const inv = findCtr(st, 'inventario');
              const caja = findCtr(st, 'caja');
              if (!inv || !inv.running) return fail('inventario debe seguir en ejecución.');
              if (!String(inv.changedFileContents?.['/usr/share/nginx/html/lote.txt'] || '').includes('lote-77')) {
                return fail('Recreaste inventario y se perdió lote.txt. Reinicia el reto y usa docker network connect, sin borrar el contenedor.');
              }
              if (!hasNet(inv, 'red-tienda')) return fail('Conecta inventario a la red de caja: docker network connect red-tienda inventario.');
              if (hasAnyHostPort(inv)) return fail('No hace falta publicar puertos: la comunicación es entre contenedores.');
              if (!caja || !caja.running || !hasNet(caja, 'red-tienda')) return fail('caja debe seguir en ejecución dentro de red-tienda.');
              if (!hasHit(inv, '/lote.txt', 'lote-77')) return fail('Lee el archivo desde caja: docker exec caja wget -qO- http://inventario/lote.txt.');
              return ok('¡Resuelto sin recrear nada! inventario se unió a red-tienda y caja lo encuentra por nombre.');
            };
    VALIDADORES["DOCK-8.1.3"] = (st) => {
              if (!findNet(st, 'app-net')) return fail('Crea la red app-net.');
              const app = findCtr(st, 'app');
              const web = findCtr(st, 'web');
              if (!app || !app.running || !String(app.image || '').startsWith('grocerylistapp') || !hasNet(app, 'app-net')) {
                return fail('Arranca app con la imagen grocerylistapp:1.0.0 dentro de app-net.');
              }
              if (hasAnyHostPort(app)) return fail('app no debe publicar puertos: solo se llega a ella a través de web.');
              if (!hasVolumeMount(app, 'grocerylist-data', '/data')) return fail('Monta el volumen nombrado en app: -v grocerylist-data:/data.');
              if (!proxyOnlyTo(st, 'default.conf', 'app:8080')) return fail('default.conf debe reenviar con proxy_pass http://app:8080; (el nombre del contenedor, no una IP ni localhost).');
              if (!web || !web.running || !hasNet(web, 'app-net')) return fail('Arranca web (nginx:alpine) dentro de app-net. Si se detuvo, revisa docker logs web.');
              if (!hasPublishedPort(web, 8100, 80)) return fail('web debe publicar -p 8100:80.');
              if (!hasBindMount(web, '/etc/nginx/conf.d/default.conf', true)) return fail('Monta default.conf en /etc/nginx/conf.d/default.conf con :ro.');
              if (!hasHit(web, '/health', 'ok')) return fail('Comprueba el recorrido completo: curl http://localhost:8100/health.');
              return ok('¡Proxy inverso montado a mano! web es la única puerta de entrada y encuentra a app por su nombre.');
            };
    VALIDADORES["DOCK-8.2.1"] = (st) => {
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              const mon = findSvc(st, 'monitor');
              if (!app || !web || !mon) return fail('Levanta los tres servicios con docker compose up -d --build.');
              if (!findNet(st, 'frontend') || !findNet(st, 'backend')) return fail('Declara las redes frontend y backend en compose.yml.');
              if (!web.running || !onlyNets(web, ['frontend'])) return fail('web debe estar solo en frontend.');
              if (!mon.running || !onlyNets(mon, ['backend'])) return fail('monitor debe estar solo en backend.');
              if (!app.running || !onlyNets(app, ['backend', 'frontend'])) return fail('app debe estar en frontend y en backend.');
              if (hasAnyHostPort(app) || hasAnyHostPort(mon)) return fail('Solo web publica un puerto.');
              if (!hasPublishedPort(web, 8120, 80) || !hasHit(web, '/health', 'ok')) return fail('Comprueba la entrada pública: curl http://localhost:8120/health.');
              return ok('¡Topología segmentada! web y monitor no comparten red; app habla con los dos.');
            };
    VALIDADORES["DOCK-8.2.2"] = (st) => {
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              const cache = findSvc(st, 'cache');
              if (!app || !app.running) return fail('app debe estar en ejecución.');
              if (hasAnyHostPort(app)) return fail('Quita ports de app: publicar el puerto no conecta contenedores y expone un servicio interno.');
              if (!onlyNets(app, ['backend', 'frontend'])) return fail('app debe estar en frontend y en backend para hablar con web y con cache.');
              if (!cache || !cache.running || !onlyNets(cache, ['backend']) || hasAnyHostPort(cache)) return fail('cache debe seguir solo en backend y sin puertos.');
              if (!web || !web.running) return fail('web sigue detenido: ejecuta docker compose up -d y revisa docker compose logs web.');
              if (!onlyNets(web, ['frontend'])) return fail('web debe estar solo en frontend: no debe compartir red con cache.');
              if (!hasPublishedPort(web, 8121, 80) || !hasHit(web, '/health', 'ok')) return fail('Comprueba curl http://localhost:8121/health.');
              return ok('¡Causa real corregida! La red compartida conecta a web con app; el puerto publicado sobraba.');
            };
    VALIDADORES["DOCK-8.2.3"] = (st) => {
              const targets = proxyTargets(st, 'nginx/default.conf');
              if (targets.some((t) => /^\d+\.\d+\.\d+\.\d+/.test(t))) return fail('proxy_pass sigue apuntando a una IP. Usa el nombre del servicio: http://app:8080;');
              if (!proxyOnlyTo(st, 'nginx/default.conf', 'app:8080')) return fail('Escribe proxy_pass http://app:8080; en nginx/default.conf.');
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || hasAnyHostPort(app)) return fail('app debe seguir en ejecución y sin puertos publicados.');
              if (!web || !web.running) return fail('web debe estar en ejecución.');
              const hadError = (web.httpHits || []).some((h) => h.status >= 500);
              if (hadError && (web.bootCount || 0) < 2) return fail('Nginx solo lee su configuración al arrancar: ejecuta docker compose restart web.');
              const good = (web.httpHits || []).some((h) => h.status === 200 && h.path === '/health' && String(h.body || '').includes('ok') && h.boot === web.bootCount);
              if (!good) return fail('Comprueba el resultado después de reiniciar: curl http://localhost:8125/health.');
              return ok('¡Configuración a prueba de recreaciones! web encuentra a app por nombre, tenga la IP que tenga.');
            };
    VALIDADORES["DOCK-8.3.1"] = (st) => {
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || !web || !web.running) return fail('Levanta app y web con docker compose up -d --build.');
              if (!hasBindMount(web, '/etc/nginx/conf.d/default.conf', true)) return fail('Monta ./nginx/default.conf en web con :ro (solo lectura).');
              if (!hasBindMount(app, '/app/app', false)) return fail('Monta el código en app: - ./app:/app/app');
              if (!hasVolumeMount(app, 'grocerylist-data', '/data')) return fail('Los datos van en el volumen nombrado: - grocerylist-data:/data (y decláralo en volumes:).');
              if (hasAnyHostPort(app)) return fail('app no publica puertos.');
              if (!String(st.files?.['app/test_bind.py'] || '').trim()) return fail('Crea app/test_bind.py en el anfitrión y léelo con docker compose exec app cat /app/app/test_bind.py.');
              if (!hasPublishedPort(web, 8130, 80) || !hasHit(web, '/health', 'ok')) return fail('Comprueba curl http://localhost:8130/health (web debe reenviar a app).');
              return ok('¡Tres montajes, tres propósitos! Configuración en solo lectura, código por bind mount y datos en volumen nombrado.');
            };
    VALIDADORES["DOCK-8.3.2"] = (st) => {
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running) return fail('app debe estar en ejecución.');
              if (!hasVolumeMount(app, 'grocerylist-data', '/data')) return fail('El volumen debe montarse donde escribe la aplicación: - grocerylist-data:/data');
              if (!hasSnapshotFile(st, 'grocerylist-data', 'lista.txt', 'leche')) {
                return fail('Guarda leche en /data/lista.txt y después recrea con docker compose down (sin -v) y docker compose up -d.');
              }
              const vol = findVolume(st, 'grocerylist-data');
              if (!String(vol?.files?.['lista.txt'] || '').includes('leche')) return fail('El dato no está en el volumen. ¿Usaste down -v? Guárdalo de nuevo y recrea sin -v.');
              if (!web || !web.running || !hasHit(web, '/health', 'ok')) return fail('Comprueba la pila: curl http://localhost:8131/health.');
              return ok('¡Persistencia demostrada! El dato sobrevivió a la recreación porque el volumen está en la ruta correcta.');
            };
    VALIDADORES["DOCK-8.3.3"] = (st) => {
              const isDataVol = (m) => m.type === 'volume' && !m.anonymous && (m.name === 'grocerylist-data' || String(m.name || '').endsWith('_grocerylist-data'));
              const isBackupBind = (m) => m.type === 'bind' && String(m.source || '').replace(/\\/g, '/').endsWith('/respaldo');
              const removed = st.autoRemoved || [];
              const didBackup = removed.some((r) =>
                r.exitCode === 0 && (r.downVolsAt || 0) === 0 &&
                (r.mounts || []).some((m) => isDataVol(m) && m.readOnly === true) &&
                (r.mounts || []).some((m) => isBackupBind(m) && !m.readOnly)
              );
              const didRestore = removed.some((r) =>
                r.exitCode === 0 && (r.downVolsAt || 0) >= 1 &&
                (r.mounts || []).some((m) => isDataVol(m) && !m.readOnly) &&
                (r.mounts || []).some((m) => isBackupBind(m))
              );
              if (!didBackup) {
                return fail('Realiza primero el respaldo con un contenedor temporal --rm montando proyecto_grocerylist-data en :ro y $(pwd)/respaldo en escritura antes de down -v.');
              }
              const copia = String(st.files?.['respaldo/lista.txt'] || '');
              if (!copia.includes('leche') || !copia.includes('huevos')) {
                return fail('Falta el respaldo: copia /origen/lista.txt a respaldo/lista.txt con el contenedor temporal antes de borrar nada.');
              }
              if ((st.composeDownVolumesCount || 0) < 1) return fail('Simula el desastre con docker compose down -v (el respaldo ya está a salvo).');
              const app = findSvc(st, 'app');
              if (!app || !app.running || !hasVolumeMount(app, 'grocerylist-data', '/data')) return fail('Levanta de nuevo la pila con docker compose up -d.');
              if (!didRestore) {
                return fail('Restaura respaldo/lista.txt usando otro contenedor temporal --rm montando proyecto_grocerylist-data en escritura después del down -v.');
              }
              const vol = findVolume(st, 'grocerylist-data');
              const lista = String(vol?.files?.['lista.txt'] || '');
              if (!lista.includes('leche') || !lista.includes('huevos')) {
                return fail('Restaura la copia al volumen: monta proyecto_grocerylist-data en /destino y copia /respaldo/lista.txt.');
              }
              if ((st.containers || []).some((c) => !c.compose)) return fail('Quedó un contenedor temporal sin borrar: usa --rm en los contenedores de respaldo (o elimínalo con docker rm).');
              return ok('¡Respaldo y restauración probados! El volumen se destruyó y los datos volvieron desde la copia.');
            };
    VALIDADORES["DOCK-8.4.1"] = (st) => {
              const envTxt = String(st.files?.['.env'] || '');
              if (!envTxt.includes('FLASK_CONFIG=app.config.DevelopmentConfig') || !/^PORT=8080\s*$/m.test(envTxt)) {
                return fail('Recupera .env con sus valores: mv .env.backup .env');
              }
              const doc = parseComposeDoc(st);
              if (!hasExactEnvFile(doc?.services?.app, '.env') || svcEnvHasKey(doc?.services?.app, 'FLASK_CONFIG')) {
                return fail('No cambies compose.yml: app debe seguir cargando su configuración con env_file: .env');
              }
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy') return fail('Levanta la pila con docker compose up -d --build: app debe quedar healthy.');
              if (app.envMap?.FLASK_CONFIG !== 'app.config.DevelopmentConfig' || app.envMap?.DB_PATH !== '/data/shop.db') {
                return fail('app no tiene las variables de .env. Compruébalo con docker compose exec app env.');
              }
              if (!web || !web.running || !hasHit(web, '/health', 'ok')) return fail('Comprueba curl http://localhost:8140/health.');
              return ok('¡Diagnóstico correcto! El fallo estaba en la configuración externa, no en la imagen ni en el código.');
            };
    VALIDADORES["DOCK-8.4.2"] = (st) => {
              if (!proxyOnlyTo(st, 'nginx/default.conf', 'app:8080')) return fail('Corrige quien llama: proxy_pass http://app:8080; en nginx/default.conf.');
              const doc = parseComposeDoc(st);
              if (!doc?.services?.app || doc?.services?.grocery) return fail('No renombres el servicio en compose.yml: debe seguir llamándose app.');
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || hasAnyHostPort(app)) return fail('app debe estar en ejecución y sin puertos publicados.');
              const aliases = Object.values(app.networks || {}).reduce((acc, n) => acc.concat(n.aliases || []), []);
              if (aliases.includes('grocery')) return fail('No añadas el alias grocery: corrige el nombre en nginx/default.conf.');
              if (!web || !web.running) return fail('web sigue detenido: ejecuta docker compose up -d.');
              if (!hasPublishedPort(web, 8141, 80) || !hasHit(web, '/health', 'ok')) return fail('Comprueba curl http://localhost:8141/health.');
              return ok('¡Nombre corregido en su origen! El nombre de red de un servicio es su clave en compose.yml.');
            };
    VALIDADORES["DOCK-8.4.3"] = (st) => {
              const app = findSvc(st, 'app');
              const web = findSvc(st, 'web');
              if (!app || !app.running || app.health !== 'healthy') return fail('app debe estar en ejecución y healthy.');
              if (!findNet(st, 'appnet') || !onlyNets(app, ['appnet']) || !web || !onlyNets(web, ['appnet'])) {
                return fail('web y app deben compartir una única red appnet (sin frontend ni backend).');
              }
              if (hasAnyHostPort(app)) return fail('Quita ports de app: es un servicio interno, solo web publica.');
              if (!hasVolumeMount(app, 'grocerylist-data', '/data')) return fail('Monta el volumen donde escribe la aplicación: - grocerylist-data:/data');
              if (!hasBindMount(app, '/app/app', false) || app.envMap?.FLASK_CONFIG !== 'app.config.DevelopmentConfig') {
                return fail('Conserva lo que estaba bien: el bind mount ./app:/app/app y env_file: .env.');
              }
              if (app.restartPolicy !== 'unless-stopped' || web.restartPolicy !== 'unless-stopped') return fail('Mantén restart: unless-stopped en app y en web.');
              if (!hasSnapshotFile(st, 'grocerylist-data', 'lista.txt', 'arroz')) {
                return fail('Demuestra la persistencia: guarda arroz en /data/lista.txt y recrea con docker compose down (sin -v) y docker compose up -d.');
              }
              const vol = findVolume(st, 'grocerylist-data');
              if (!String(vol?.files?.['lista.txt'] || '').includes('arroz')) return fail('El dato no está en el volumen. ¿Usaste down -v? Guárdalo de nuevo y recrea sin -v.');
              if (!web.running || !hasPublishedPort(web, 8150, 80) || !hasHit(web, '/health', 'ok')) return fail('Comprueba curl http://localhost:8150/health.');
              return ok('¡Curso de Docker completado! Red justa, servicio interno sin exponer y datos que sobreviven: ya puedes pasar a hardening y Kubernetes.');
            };
  })();

  function validar(id, estado) {
    var fn = VALIDADORES[id];
    if (!fn) return { ok: false, msg: 'Falta el validador del reto ' + id + '.' };
    return fn(estado);
  }

  var api = {
    validar: validar,
    contar: function () { return Object.keys(VALIDADORES).length; }
  };

  if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
  if (root) root.DockerComprobar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
