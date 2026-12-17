# Mapa de funciones

Qué hace cada parte, dónde vive, cómo se prueba y qué es delicado.
Skill `autonomous-feedback-loop`: antes de tocar algo, ubícalo aquí y revisa sus vecinos (*blast radius*).
Al añadir una función, añade su fila.

## Funciones

| Función | Archivos | Cómo se prueba | Vecinos afectados |
|---|---|---|---|
| Portada (7 rutas en orden) | `internal/web/handlers.go`, `routes.go`, `templates/home.html` | `web_test.go`, `make ui`, `make metricas` | estilos compartidos, métricas de la portada |
| Página 404 | `handlers.go`, `templates/notfound.html` | `TestNotFound`, `make ui` | plantilla base |
| Plantilla base, marca y tema | `templates/layout.html`, `brand.html`, `static/js/tema.js` | `make ui` (tema, teclado) | **todas las páginas** |
| Sistema visual v2 | `static/css/app.css`, `static/fonts/` | `make ui` + axe en `make metricas` (contraste) | **todas las páginas** |
| Estáticos con huella | `server.go` (`asset`, `hashFS`, `staticHandler`) | `TestAssetsResolveAndAreCachedByVersion` | caché del navegador |
| Cabeceras de seguridad y CSP | `internal/web/security.go` | `TestSecurityHeaders`, verificación tras publicar | cualquier script o estilo nuevo |
| Salud del servicio | `handlers.go` (`/healthz` con la versión en `X-Version`, `/readyz`) | `TestReadiness`, `TestVersion` | Render, despliegue, informe semanal |
| Configuración | `internal/config` | `config_test.go` | arranque, despliegue |
| Base de datos y migraciones | `internal/db`, `migrations/*.sql` | `TestMigrateTwice` (con PostgreSQL), guardrail de migraciones | **datos de alumnos** |
| Interruptores | `internal/flags` | `flags_test.go`, guardrail de fechas | funciones nuevas, variable `FLAGS` |
| Cuentas: contraseñas, sesiones, freno de intentos | `internal/cuentas` (argon2id, `Postgres` y `Memoria`), migración `0002_intentos_entrada.sql` | `cuentas_test.go` (memoria y PostgreSQL real con `TEST_DATABASE_URL`) | **datos de alumnos**, inicio de sesión de todos |
| Envío de correos | `internal/correo` (`Brevo` por su conexión por internet HTTPS, porque Render gratis bloquea el envío clásico; `Buzon` de prueba en memoria fuera de producción; plantilla `recuperacion.go`) | `correo_test.go` (servidor falso, error sin filtrar la clave, escape) | recuperar la contraseña; variables `BREVO_API_KEY`, `CORREO_REMITENTE`, `SITIO_URL` |
| Recuperar la contraseña, interruptor `recuperar-clave` | `internal/cuentas/recuperar.go` (enlace de un solo uso, 30 min, guardado como huella, máx. 3 por hora), migración `0003_recuperar_clave.sql`, `internal/web/recuperar.go`, `templates/recuperar.html`, `nueva-clave.html`, enlace en `entrar.html` | `cuentas_test.go` (`probarRecuperacion`, memoria y PostgreSQL), `recuperar_test.go`, `make ui` (recorrido completo con el buzón `/pruebas/ultimo-correo`, que en producción da 404) | Entrar, sesiones (usar el enlace cierra las demás), **datos de alumnos** |
| Mi cuenta (`/cuenta`): datos, lenguaje escogido, cambiar la contraseña (pide la actual, mismo freno que Entrar, cierra las demás sesiones) y Salir. Se llega pulsando el nombre de la cabecera | `internal/web/cuenta.go`, `templates/cuenta.html`, `Servicio.CambiarClave` en `internal/cuentas` | `cuenta_test.go`, `cuentas_test.go` (`probarCambiarClave`, memoria y PostgreSQL), `make ui` | cabecera (el nombre lleva aquí; Salir vive aquí), sesiones, **datos de alumnos** |
| Pantallas Crear cuenta, Entrar e Inicio personal (Empezar / Continuar / Repasar según el avance) | `internal/web/cuentas.go`, `inicio.go` (`calcularInicio`), `templates/crear-cuenta.html`, `entrar.html`, `inicio.html`, `partes.html`, `static/js/clave.js` | `internal/web/cuentas_test.go` (recorrido, CSRF, bloqueo, cookie), `inicio_test.go` (sin avance, en curso, terminado), `make ui`, `make metricas` | cabecera (nombre → Mi cuenta), estilos compartidos |
| Contenido de los cursos (niveles y retos como datos) | `internal/contenido` (`contenido.go`, `programacion/indice.json`, `programacion/LOG-n.json`) | `contenido_test.go` (18 niveles, orden, 4 pasos de 3 retos base/trampa/caso por nivel publicado, formato seguro), `tests/entornos/programacion/probar.cjs` | aula, inicio (nombres de nivel) |
| Progreso: retos completados, XP y racha | `internal/progreso` (`Postgres` y `Memoria`; única dueña de las tablas `progress` y `course_languages`) | `progreso_test.go` (memoria y PostgreSQL real) | inicio, aula, **datos de alumnos** |
| Lenguaje del curso: el alumno escoge Python o JavaScript en la página del curso y el aula solo muestra ese; el otro se abre al terminar los 18 niveles (o mientras no haya hecho ningún reto) | `internal/web/lenguaje.go` (`POST /rutas/{ruta}/lenguaje`), `ruta.html` (`#lenguaje`), migración `0004_lenguaje_curso.sql` (tabla `course_languages`) | `lenguaje_test.go`, `progreso_test.go`, `aula_test.go`, `make ui` | aula (sin lenguaje manda a escogerlo), Mi cuenta, **datos de alumnos** |
| Página de cada ruta (`/rutas/{ruta}`): niveles libres con su avance; las rutas sin curso dicen «Próximamente». Estado de las rutas calculado (`Server.rutas`), logo al inicio con sesión | `internal/web/ruta.go`, `routes.go`, `templates/ruta.html`, `brand.html`, `home.html`, `inicio.html` | `ruta_test.go`, `make ui`, `make metricas` | portada, inicio, aula (enlaces a retos) |
| Aula (pantalla del reto), interruptor `aula`: ventana tipo Visual Studio Code a todo el ancho («NEXUS Code»: franja de pasos, guía 1 Aprende · 2 Mira el ejemplo que se puede ocultar y se recuerda, 3 Tu tarea siempre visible, explorador, terminal y barra de estado); en móvil, pestañas Reto/Código, botones fijos abajo y, en «Código», la tarea plegada en una barra que se abre al tocarla (con pista y «Código inicial») para dejar sitio al editor | `internal/web/aula.go`, `templates/aula.html`, `static/js/aula.js`, `static/css/aula.css`, cabecera en `layout.html` | `aula_test.go`, `make ui`, `make metricas` | inicio (enlace «Empezar» o «Continuar» al reto pendiente), cabecera |
| Entorno de Programación (editor Python y JavaScript), interruptor `entorno-programacion` | `internal/web/static/entornos/programacion/` (`entorno.html/js/css`, `trabajador.js`, `correr.js`, `comprobar.js`, `pyodide-314.0.8/`), cabeceras en `internal/web/entornos.go` | `make entornos` (cada reto aprueba con su solución y no con el código inicial ni con las respuestas con errores típicos del campo `mal`, en los dos lenguajes; errores de Python y JavaScript explicados; pruebas de `llamadas` a funciones, de `salida` exacta y conteo de llamadas recursivas con código «antes»), `TestCabecerasDelEntorno`, guardrail `TestEntornosAislados` | solo el aula, por mensajes (`docs/ENTORNOS.md`) |
| Arranque y apagado | `cmd/server/main.go` | imagen Docker en CI | despliegue |

## Zonas delicadas

| Zona | Por qué | Regla |
|---|---|---|
| `internal/db/migrations/` | Cambia datos reales de alumnos | Nunca editar ni borrar una publicada; solo añadir. Cambio de **alto riesgo** |
| `internal/web/security.go` | Abrir la CSP expone a ataques | Solo con prueba y motivo en el PR. **Alto riesgo** |
| `internal/cuentas` y `internal/web/cuentas.go` | Contraseñas y sesiones de alumnos | Nunca guardar contraseñas ni tokens en claro, ni registrarlos en logs. Cookie `HttpOnly`, `__Host-` y `Secure` en producción. **Alto riesgo** |
| `internal/web/recuperar.go` y `internal/correo` | Un enlace robado da acceso a la cuenta | Responder igual exista o no la cuenta; el enlace se arma con `SITIO_URL`, nunca con la cabecera `Host`; no registrar enlaces ni correos en logs; la clave de Brevo solo en Render. **Alto riesgo** |
| IDs `LOG-n` / `DOCK-n` | El progreso de la app anterior se migra con ellos | Nunca renombrar (guardrail) |
| `static/css/app.css` (tokens) | Afecta a todas las pantallas y al contraste medido | Medir contraste de cualquier color nuevo; propuesta visual primero |
| `.github/workflows/deploy.yml` | Pide a Render que publique tras CI en `main` (o cuando `unir-solo.yml` lo pide), verifica producción y avisa al dueño en el PR: «Publicado» | **Alto riesgo**; probar con `workflow_dispatch` |
| `.github/workflows/unir-solo.yml` + `scripts/unir-solo.sh` | Une solo un PR con todas sus revisiones en verde y pide publicar; los de «Alto riesgo» o que tocan zonas delicadas (`DELICADAS`, verificado por `TestAutoMergeDelicatePathsCoverSecurity`) esperan al dueño | **Alto riesgo**: decide qué llega a producción sin revisión humana. Probar con `SOLO_REVISAR=1` |
| `internal/web/entornos.go` (CSP de los entornos) | Permite `eval` y WebAssembly dentro de la caja aislada; nombra el origen real para Safari | Solo para `/static/entornos/`; el iframe sin `allow-same-origin` y `e.origin === 'null'` en `aula.js` (guardrail); en producción prioriza `SITIO_URL` y fuera de ella valida `Host` con `Vary: Host` (`TestCSPEntornoNombraElOrigen`). **Alto riesgo** |
| `internal/contenido/programacion/*.json` | Lo que lee el alumno y cómo se comprueba | Las soluciones viven en `tests/entornos/`, nunca en el contenido servido; `make entornos` tras cualquier cambio |
| `render.yaml` | Servicio en Render (plan, región, revisión de salud) | Render lo lee solo al crear el servicio; `autoDeployTrigger` debe seguir en `off` |

## Flujos de verificación

| Comando | Qué cubre | Cuándo |
|---|---|---|
| `make check` | formato, vet, pruebas, guardrails | siempre |
| `TEST_DATABASE_URL=… make test-db` | además, migraciones reales | al tocar `internal/db` |
| `make entornos` | los retos de Programación con el mismo comprobador del navegador (Node + Pyodide) | al tocar contenido o un entorno |
| `make ui` | ruta real del alumno en escritorio y móvil (`NAVEGADOR=firefox` o `webkit` para otros motores; CI prueba los tres) | al tocar pantallas o estilos |
| `make metricas` | LCP, CLS, peso, axe y p95 contra el presupuesto | al tocar pantallas, estáticos o el servidor |
