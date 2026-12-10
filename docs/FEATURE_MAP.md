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
| Salud del servicio | `handlers.go` (`/healthz`, `/readyz`) | `TestReadiness` | Cloud Run, despliegue, informe semanal |
| Configuración | `internal/config` | `config_test.go` | arranque, despliegue |
| Base de datos y migraciones | `internal/db`, `migrations/*.sql` | `TestMigrateTwice` (con PostgreSQL), guardrail de migraciones | **datos de alumnos** |
| Interruptores | `internal/flags` | `flags_test.go`, guardrail de fechas | funciones nuevas, variable `FLAGS` |
| Cuentas: contraseñas, sesiones, freno de intentos | `internal/cuentas` (argon2id, `Postgres` y `Memoria`), migración `0002_intentos_entrada.sql` | `cuentas_test.go` (memoria y PostgreSQL real con `TEST_DATABASE_URL`) | **datos de alumnos**, inicio de sesión de todos |
| Pantallas Crear cuenta, Entrar e Inicio personal | `internal/web/cuentas.go`, `templates/crear-cuenta.html`, `entrar.html`, `inicio.html`, `partes.html`, `static/js/clave.js` | `internal/web/cuentas_test.go` (recorrido, CSRF, bloqueo, cookie), `make ui`, `make metricas` | cabecera (nombre y Salir), estilos compartidos |
| Arranque y apagado | `cmd/server/main.go` | imagen Docker en CI | despliegue |

## Zonas delicadas

| Zona | Por qué | Regla |
|---|---|---|
| `internal/db/migrations/` | Cambia datos reales de alumnos | Nunca editar ni borrar una publicada; solo añadir. Cambio de **alto riesgo** |
| `internal/web/security.go` | Abrir la CSP expone a ataques | Solo con prueba y motivo en el PR. **Alto riesgo** |
| `internal/cuentas` y `internal/web/cuentas.go` | Contraseñas y sesiones de alumnos | Nunca guardar contraseñas ni tokens en claro, ni registrarlos en logs. Cookie `HttpOnly`, `__Host-` y `Secure` en producción. **Alto riesgo** |
| IDs `LOG-n` / `DOCK-n` | El progreso de la app anterior se migra con ellos | Nunca renombrar (guardrail) |
| `static/css/app.css` (tokens) | Afecta a todas las pantallas y al contraste medido | Medir contraste de cualquier color nuevo; propuesta visual primero |
| `.github/workflows/deploy.yml` | Publica y vuelve atrás en producción | **Alto riesgo**; probar con `workflow_dispatch` |
| `scripts/gcp-setup.sh` | Permisos de Google Cloud | Mínimo privilegio; solo desde `main` del repo |

## Flujos de verificación

| Comando | Qué cubre | Cuándo |
|---|---|---|
| `make check` | formato, vet, pruebas, guardrails | siempre |
| `TEST_DATABASE_URL=… make test-db` | además, migraciones reales | al tocar `internal/db` |
| `make ui` | ruta real del alumno en escritorio y móvil | al tocar pantallas o estilos |
| `make metricas` | LCP, CLS, peso, axe y p95 contra el presupuesto | al tocar pantallas, estáticos o el servidor |
