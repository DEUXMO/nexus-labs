# Mapa de funciones

Qué hace cada parte, dónde vive, cómo se prueba y qué es delicado.
Skill `autonomous-feedback-loop`: antes de tocar algo, ubícalo aquí y revisa sus vecinos (*blast radius*).
Al añadir una función, añade su fila.

## Funciones

| Función | Archivos | Cómo se prueba | Vecinos afectados |
|---|---|---|---|
| Portada: cómo funciona un reto, lenguajes, las 7 rutas en orden con las 6 partes de la primera, y preguntas | `internal/web/handlers.go`, `routes.go`, `templates/home.html` | `web_test.go`, `make ui`, `make metricas` | estilos compartidos, métricas de la portada |
| Páginas 404 y 403 | `handlers.go`, `admin.go`, `templates/notfound.html`, `prohibido.html` | `TestNotFound`, `TestPaginasDeError`, `make ui` | plantilla base |
| Plantilla base, marca y tema | `templates/layout.html`, `brand.html`, `static/js/tema.js` | `make ui` (tema, teclado) | **todas las páginas** |
| Sistema visual v2.5 | `static/css/app.css`, `static/fonts/`, `templates/partes.html` | `make ui` + axe en `make metricas` (contraste y bordes `--borde-control`) | **todas las páginas** |
| Estáticos con huella | `server.go` (`asset`, `hashFS`, `staticHandler`) | `TestAssetsResolveAndAreCachedByVersion` | caché del navegador |
| Cabeceras de seguridad y CSP | `internal/web/security.go` | `TestSecurityHeaders`, verificación tras publicar | cualquier script o estilo nuevo |
| Salud del servicio | `handlers.go` (`/healthz` con la versión en `X-Version`, `/readyz`) | `TestReadiness`, `TestVersion` | Render, despliegue, informe semanal |
| Configuración | `internal/config` | `config_test.go` | arranque, despliegue |
| Base de datos y migraciones | `internal/db`, `migrations/*.sql` | `TestMigrateTwice` (con PostgreSQL), guardrail de migraciones | **datos de alumnos** |
| Interruptores | `internal/flags` | `flags_test.go`, guardrail de fechas | funciones nuevas, variable `FLAGS` |
| Cuentas: contraseñas, sesiones, freno de intentos | `internal/cuentas` (argon2id, `Postgres` y `Memoria`), migración `0002_intentos_entrada.sql` | `cuentas_test.go` (memoria y PostgreSQL real con `TEST_DATABASE_URL`) | **datos de alumnos**, inicio de sesión de todos |
| Envío de correos | `internal/correo` (`Brevo` por su conexión por internet HTTPS, porque Render gratis bloquea el envío clásico; `Buzon` de prueba en memoria fuera de producción; plantilla `recuperacion.go`) | `correo_test.go` (servidor falso, error sin filtrar la clave, escape) | recuperar la contraseña; variables `BREVO_API_KEY`, `CORREO_REMITENTE`, `SITIO_URL` |
| Recuperar la contraseña, interruptor `recuperar-clave` | `internal/cuentas/recuperar.go` (enlace de un solo uso, 30 min, guardado como huella, máx. 3 por hora), migración `0003_recuperar_clave.sql`, `internal/web/recuperar.go`, `templates/recuperar.html`, `nueva-clave.html`, enlace en `entrar.html` | `cuentas_test.go` (`probarRecuperacion`, memoria y PostgreSQL), `recuperar_test.go`, `make ui` (recorrido completo con el buzón `/pruebas/ultimo-correo`, que en producción da 404) | Entrar, sesiones (usar el enlace cierra las demás), **datos de alumnos** |
| Mi cuenta (`/cuenta`): datos, rol (`Estudiante` / `Administrador`), cambiar el nombre, lenguaje escogido, cambiar la contraseña (pide la actual, mismo freno que Entrar, cierra las demás sesiones) y Cerrar sesión. Se llega pulsando el nombre de la cabecera | `internal/web/cuenta.go`, `templates/cuenta.html`, `Servicio.CambiarNombre` y `CambiarClave` en `internal/cuentas` | `cuenta_test.go`, `cuentas_test.go` (`probarCambiarClave`, `probarCambiarNombre`, memoria y PostgreSQL), `make ui` | cabecera (el nombre lleva aquí; Cerrar sesión vive solo aquí), sesiones, **datos de alumnos** |
| Roles (`estudiante` / `administrador`) y `ADMIN_EMAILS` (el rol se da al usar el enlace del correo, en `recuperar.go`) | `internal/db/migrations/0005_roles.sql`, `internal/config/config.go`, `internal/cuentas/` (`RolEstudiante`, `RolAdministrador`, `ConAdmins`, `ListarUsuarios`, `CambiarRol`) | `config_test.go`, `cuentas_test.go` (`probarRoles`, memoria y PostgreSQL real), guardrail `TestMigrationsAreAppendOnly` | cuentas, sesiones, `/admin`, `/cuenta`, **datos de alumnos** |
| Panel de administración (`/admin`): KPIs de salud, módulos e interruptores `FLAGS`, gestión de roles (protegiendo el último admin) y bandeja base multi-fuente | `internal/web/admin.go`, `templates/admin.html`, `templates/prohibido.html`, `server.go`, estilos `.admin-*` en `static/css/app.css` | `admin_test.go` (303, 403, último admin, CSRF), `make ui` (`ADMIN=1`) | cabecera (`Panel admin` solo para admins), `scripts/unir-solo.sh` (`DELICADAS`), **alto riesgo** |
| Pantallas Crear cuenta, Entrar e Inicio personal (Empezar / Continuar / Repasar, niveles de la parte actual, rutas empezadas con su avance y las demás como enlaces) | `internal/web/cuentas.go`, `inicio.go` (`calcularInicio`, `ponerRutas`), `templates/crear-cuenta.html`, `entrar.html`, `inicio.html`, `partes.html`, `static/js/clave.js` | `internal/web/cuentas_test.go` (recorrido, CSRF, bloqueo, cookie), `inicio_test.go` (sin avance, en curso, terminado), `make ui`, `make metricas` | cabecera (nombre → Mi cuenta), estilos compartidos |
| Prueba sin cuenta (nivel 1 de Programación), interruptor `prueba-sin-cuenta`: el avance vive en una cookie del navegador (30 días, sin base de datos) y pasa a la cuenta al crearla o al entrar | `internal/web/prueba.go`, `aula.go`, `lenguaje.go`, `ruta.go`, `cuentas.go` (`pasarPrueba`), plantillas `home`, `entrar`, `crear-cuenta`, `ruta`, `aula`, `inicio` | `prueba_test.go` (apagada, recorrido, cookie manipulada, cuenta con avance, base caída), `make ui` (`PRUEBA=1`) | portada, cuentas, aula, **datos de alumnos** |
| Contenido de los cursos (multi-curso, Partes, resúmenes de nivel y escenario opcional) | `internal/contenido` (`contenido.go`, `programacion/`, `docker/indice.json` y `DOCK-1..8.json`) | `contenido_test.go` (18 niveles Programación, 8 niveles Docker en 3 partes, formato seguro), `make entornos` | aula, rutas, inicio |
| Progreso: retos completados, XP y racha | `internal/progreso` (`Postgres` y `Memoria`; única dueña de las tablas `progress` y `course_languages`) | `progreso_test.go` (memoria y PostgreSQL real) | inicio, aula, **datos de alumnos** |
| Lenguaje del curso: solo se pide cuando el curso tiene varios lenguajes (`RequiereLenguaje`); solo se cambia antes del primer reto y desde Mi cuenta | `internal/web/lenguaje.go` (`POST /rutas/{ruta}/lenguaje`), `ruta.html` y `cuenta.html` (`#lenguaje`), migración `0004_lenguaje_curso.sql` | `lenguaje_test.go`, `progreso_test.go`, `aula_test.go`, `make ui` | aula (multi-lenguaje vs herramienta única), Mi cuenta, **datos de alumnos** |
| Página de cada ruta (`/rutas/{ruta}`): partes plegables (solo la actual abierta) con sus niveles; rutas sin curso activo dicen «Próximamente» | `internal/web/ruta.go`, `routes.go`, `templates/ruta.html`, `brand.html`, `home.html`, `inicio.html` | `ruta_test.go` (`TestRutaDockerInterruptor`), `make ui`, `make metricas` | portada, inicio, aula (enlaces a retos) |
| Aula: en escritorio, lección ocultable y editor en dos tarjetas (la del editor cabe entera en la pantalla), un punto por reto, soporte `panel_propio` (sin `Ejecutar` duplicado), 4 estados obligatorios y `postMessage` v2 | `internal/web/aula.go`, `templates/aula.html`, `static/js/aula.js`, `static/css/aula.css`, cabecera en `layout.html` | `aula_test.go` (`TestEntornoDockerAulaYPanelPropio`), `make ui`, `make metricas` | inicio, rutas, cabecera |
| Registro declarativo de entornos (`panel_propio` incluido) y perfiles CSP (`estricto`, `worker-wasm`, `preview-web`) | `internal/web/entornos_registro.go`, `internal/web/entornos.go`, `internal/web/server.go`, `ficha.json` | `TestPerfilesCSPEntornoYRegistro`, `TestEntornoURL`, `TestCabecerasDelEntorno`, `TestEntornosAislados` | todos los entornos del aula |
| Entorno de Programación (editor Python y JavaScript en paleta v2.5), interruptor `entorno-programacion` | `internal/web/static/entornos/programacion/` (`entorno.html/js/css`, `trabajador.js`, `correr.js`, `comprobar.js`, `pyodide-314.0.8/`), cabeceras en `internal/web/entornos.go` | `make entornos` (retos, errores típicos y ayudas de los retos desde cero), `TestCabecerasDelEntorno`, guardrail `TestEntornosAislados`, `TestSinColoresVSCodeHeredados` | solo el aula, por mensajes (`docs/ENTORNOS.md`) |
| Taller Docker (`DOCK-1…8`, 96 retos, `panel_propio: true`, CSP `estricto`), interruptor `entorno-docker` | `internal/web/static/entornos/docker/` (`ficha.json`, `entorno.html/css/js`, `docker-sim.js`, `comprobar.js`, `vendor/js-yaml.min.js`) | `make entornos` (96 retos + 135 trampas + Compose), `TestEntornoDockerAulaYPanelPropio`, `make ui` (`DOCKER=1`), `TestSinColoresVSCodeHeredados` | solo el aula de Docker, por mensajes (`docs/ENTORNOS.md`) |
| Laboratorio de Seguridad (`SEG-1…16`, 64 retos incl. Red Team CTF `T17…T27`, `panel_propio: true`, CSP `estricto`), interruptor `entorno-seguridad` | `internal/contenido/seguridad/`, `internal/web/static/entornos/seguridad/` (`ficha.json`, `entorno.html/css/js`, `seguridad-sim.js`, `comprobar.js`) | `make entornos` (64 retos + RoE RFC 5737 + cuotas), `TestCargarSeguridad`, `TestRutaSeguridadInterruptor`, `TestEntornoSeguridad`, `make ui` (`SEGURIDAD=1`) | solo el aula de Ciberseguridad, por mensajes (`docs/ENTORNOS.md`) |
| Arranque y apagado | `cmd/server/main.go` | imagen Docker en CI | despliegue |

## Zonas delicadas

| Zona | Por qué | Regla |
|---|---|---|
| `internal/db/migrations/` | Cambia datos reales de alumnos | Nunca editar ni borrar una publicada; solo añadir. Cambio de **alto riesgo** |
| `internal/web/security.go` | Abrir la CSP expone a ataques | Solo con prueba y motivo en el PR. **Alto riesgo** |
| `internal/cuentas` y `internal/web/cuentas.go` | Contraseñas, roles y sesiones de alumnos | Nunca guardar contraseñas ni tokens en claro, ni registrarlos en logs. Cookie `HttpOnly`, `__Host-` y `Secure` en producción. **Alto riesgo** |
| `internal/web/admin.go` | Permite consultar cuentas y cambiar roles | Protegido con `requerirAdmin` (`403` a estudiantes, `303 /entrar` sin sesión), CSRF y bloqueo al degradar al último administrador. **Alto riesgo** |
| `internal/web/recuperar.go` y `internal/correo` | Un enlace robado da acceso a la cuenta | Responder igual exista o no la cuenta; el enlace se arma con `SITIO_URL`, nunca con la cabecera `Host`; no registrar enlaces ni correos en logs; la clave de Brevo solo en Render. **Alto riesgo** |
| IDs `LOG-n` / `DOCK-n` | El progreso de la app anterior se migra con ellos | Nunca renombrar (guardrail) |
| `static/css/app.css` (tokens) | Afecta a todas las pantallas y al contraste medido | Medir contraste de cualquier color nuevo; propuesta visual primero |
| `.github/workflows/deploy.yml` | Pide a Render que publique tras CI en `main` (o cuando `unir-solo.yml` lo pide), verifica producción y avisa al dueño en el PR: «Publicado» | **Alto riesgo**; probar con `workflow_dispatch` |
| `.github/workflows/unir-solo.yml` + `scripts/unir-solo.sh` | Une solo un PR con todas sus revisiones en verde y pide publicar; los de «Alto riesgo» o que tocan zonas delicadas (`DELICADAS`, verificado por `TestAutoMergeDelicatePathsCoverSecurity`) esperan al dueño | **Alto riesgo**: decide qué llega a producción sin revisión humana. Probar con `SOLO_REVISAR=1` |
| `.github/credenciales/` + `credenciales.yml` | Revisión «Sin credenciales»: impide unir un PR con claves en cualquiera de sus commits | Excepciones solo por valor exacto en `reglas.toml`, nunca por carpeta. Tras cambiarla, `probar.sh`. **Alto riesgo** |
| `internal/web/entornos_registro.go` y `internal/web/entornos.go` (perfiles CSP de entornos) | Controlan qué capacidades tienen las cajas aisladas (`estricto`, `worker-wasm`, `preview-web`) y el origen permitido en Safari | Fail-closed a `estricto`; iframe sin `allow-same-origin` y `e.origin === 'null'` en `aula.js` (guardrail); en producción prioriza `SITIO_URL` y fuera de ella valida `Host` con `Vary: Host`. **Alto riesgo** |
| `internal/contenido/{programacion,docker}/*.json` | Lo que lee el alumno y cómo se comprueba | Las soluciones viven en `tests/entornos/`, nunca en el contenido servido; `make entornos` tras cualquier cambio |
| `render.yaml` | Servicio en Render (plan, región, revisión de salud) | Render lo lee solo al crear el servicio; `autoDeployTrigger` debe seguir en `off` |

## Flujos de verificación

| Comando | Qué cubre | Cuándo |
|---|---|---|
| `make check` | formato, vet, pruebas, guardrails | siempre |
| `TEST_DATABASE_URL=… make test-db` | además, migraciones reales | al tocar `internal/db` |
| `make entornos` | los retos de Programación (Node + Pyodide) y Docker (`DOCK-1…8`) con los comprobadores del navegador | al tocar contenido o un entorno |
| `make ui` | ruta real del alumno en escritorio y móvil (`NAVEGADOR=firefox` o `webkit` para otros motores; CI prueba los tres) | al tocar pantallas o estilos |
| `make metricas` | LCP, CLS, peso, axe y p95 contra el presupuesto | al tocar pantallas, estáticos o el servidor |
