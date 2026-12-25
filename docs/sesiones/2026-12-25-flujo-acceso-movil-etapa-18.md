# Sesión 2026-12-25 — Flujo de acceso móvil de Etapa 18 (`390 px`)

- **Rama:** `docs/flujo-acceso-movil-etapa-18` (desde `develop`). El dueño aprobó subir las maquetas de la Etapa 18 para que Claude Code implemente la vista móvil.
- **PR:** #120 hacia `develop`.
- **Qué cambia:**
  - Se añaden **4 maquetas HTML interactivas** y **32 capturas PNG (`390 px`, claro y oscuro)** en `docs/diseno/18-flujo-acceso-movil/`:
    - `1-portada-lenguaje-movil.html` (`1`–`8`): portada alineada al PR #111 (kicker `Academia desde cero · Gratis`, sin prometer «30 segundos», mini-aula con barra `#ma-avance` y `▶ Probar aquí`, lista vertical compacta de los 7 lenguajes, las 7 rutas y preguntas frecuentes) y `/empezar` en **2 grupos** (*19 niveles compartidos* vs *lenguajes con niveles propios*) con **acordeón de radio** para `Python`, `JavaScript`, `COBOL`, `Ensamblador`, `C`, `Lua` y `Prolog`.
    - `2-prueba-movil.html` (`9`–`16`): barra de avance deslizante de 12 puntos, pestañas `Reto | Código`, `Variables` vacía antes de ejecutar, `Guía rápida` en `<dialog>`, símbolos rápidos y cierre real con `LOG-1.4.3`.
    - `3-crear-entrar-movil.html` (`17`–`24`): resumen `.avance-mini` al llegar desde `/prueba`, `Mostrar/Ocultar` y regla de 10 caracteres en vivo, correo ya usado y bloqueo temporal de `15 min`.
    - `4-recuperar-movil.html` (`25`–`32`): recuperación en 3 tramos visuales sin menciones a «paso» o «pasos», correo enmascarado (`a•••@ejemplo.com`), nueva clave y enlace vencido.
  - Se actualiza `docs/diseno/README.md`: cierra la brecha móvil de la Etapa 14, añade la Etapa 18 en la tabla de relevo e índice (`253` PNG de etapas `+ 36` en `comparativas/` = `289` PNG, `70` HTML) y documenta la sección `## 18. Flujo de acceso móvil (390 px)` con notas para Claude Code.
- **Qué no cambia:** ningún archivo de código Go, plantillas, `AGENTS.md` ni `CLAUDE.md`.
- **Verificaciones:**
  - Sin desbordamiento horizontal (`0 px`) en `390 px` y `360 px` en todas las vistas, estados y lenguajes.
  - Fuentes locales (`../../../../internal/web/static/fonts/`) cargadas sin errores de consola ni de página.
  - Contraste WCAG AA en tema claro (`≥ 5.13:1`; `.lang-ico` `15.24:1` claro / `13.21:1` oscuro) y glosario limpio (`0` «30 segundos» en los 4 archivos; `0` «paso»/«pasos» en `4-recuperar-movil.html`).
  - `321` enlaces verificados en `docs/diseno/README.md` (`0` rotos, `0` huérfanos en etapas 13–18).
  - `make check` completo en verde (código `0`, incluyendo `761/761` retos de Programación y los entornos Docker, Web, API, SQL, NoSQL, Git, Linux, Seguridad, COBOL, Ensamblador, C, Lua, Prolog y Marco).
- **Cómo deshacerlo:** revertir el PR #120. No hay migraciones ni cambios de código en ejecución.
