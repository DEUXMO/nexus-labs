# Sesión 2026-12-25 — Mockups aprobados de Etapas 13 y 14

- **Rama:** `docs/mockups-etapas-13-y-14` (desde `develop`, ya con el PR #77 unido). Solo documentación y maquetas en `docs/diseno/`; no cambia código de la aplicación ni `AGENTS.md`/`CLAUDE.md`.
- **Qué se sube:**
  - **Etapa 13 — `docs/diseno/13-pendientes-etapa-12/` (`8 PNG` + `4 HTML` en `fuente/`):** las 4 vistas pendientes de Etapa 12 en claro y oscuro (aula multi-archivo, encender/apagar rutas + registro de actividad en `/admin`, revisión de fuentes oficiales en `/admin` y vista móvil `390 px`).
  - **Etapa 14 — `docs/diseno/14-flujo-acceso-desde-portada/` (`13 PNG` + `4 HTML` en `fuente/`):** 4 vistas renovadas y aprobadas del flujo de acceso: Portada (`/`), Elegir lenguaje (`/empezar`), Iniciar sesión (`/entrar`) y Recuperar contraseña (`/recuperar`).
  - **Índice actualizado:** `docs/diseno/README.md` (tabla «Vistas vigentes y relevo entre agentes», índice global a **98 PNG** y **53 HTML**, y secciones 13 y 14 con notas de implementación para Claude).
- **Qué queda listo para que Claude programe (con estas notas):**
  - La barra superior `.maqueta-bar` de los HTML de `fuente/` de Etapa 14 solo sirve para alternar estados en la maqueta (`Prueba sin cuenta | Registro directo`, `Normal | Error de acceso | Bloqueo 15 min`, vistas de recuperación) y **no** se renderiza en producción.
  - Las 2 vistas intermedias del flujo de acceso (`Prueba sin cuenta` y `Crear cuenta`) siguen pendientes de rediseño por Gemini; mientras tanto continúan vigentes `3-prueba-sin-cuenta.png` y `4-guardar-avance.png` de Etapa 12.
  - Mantener glosario estricto (`Ruta`, `Parte`, `Nivel`, `Reto`; cero `área`, `curso`, `módulo`, `taller`, `NEXUS Code`, `paso`), tokens exactos de `internal/web/static/css/app.css`, un único botón `--senal` por pantalla, compatibilidad con el interruptor `prueba-sin-cuenta`, botón `Mostrar/Ocultar` en contraseñas y recuperación en una sola tarjeta por pantalla (incluyendo estado `Enlace vencido`).
- **Aprobación del dueño:** 2026-12-25 (Etapa 13 y partes 1, 2 y 5 del flujo de acceso aprobadas para subir y pasar a programación en Claude).
- **Probado:** enlaces relativos de `docs/diseno/README.md` y esta nota (`0` rotos, `0` rutas absolutas locales ni sintaxis de carrusel), conteo real en disco (`98 PNG` y `53 HTML` en etapas 1 a 14), `.github/credenciales/revisar.sh` y `make fmt && go test -count=1 ./...`.
- **Sin probar:** pruebas de pantalla (`Pantallas`) porque no se modifica código Go, plantillas ni CSS/JS de la aplicación.
- **Cómo deshacerlo:** revertir el PR.
