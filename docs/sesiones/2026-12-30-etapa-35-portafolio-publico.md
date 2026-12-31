# Sesión 2026-12-30 · Etapa 35 · Perfil público y portafolio del estudiante (maquetas aprobadas)

## Objetivo
Incorporar las maquetas aprobadas por el dueño (`DEUXMO`) para **Etapa 35 · Perfil público y portafolio del estudiante (`/u/<alias>`)**. Solo se añaden documentos y propuestas visuales en `docs/diseno/` y `docs/sesiones/`.

## Decisiones clave
- **Privacidad por defecto y bandera `FLAGS=portafolio-publico`:** toda cuenta nace privada. El enlace solo se publica si la persona activa el interruptor en `/cuenta` y elige un alias único válido (`3–30` caracteres, `[a-z0-9-]`), rechazando alias reservados (`admin`, `soporte`, `api`, `cuenta`, `rutas`, `u`) y ofreciendo sugerencias libres en conflicto.
- **Respuesta neutral anti-enumeración:** si la bandera está apagada, el portafolio es privado, fue ocultado por moderación o el alias no existe, `/u/<alias>` devuelve siempre la misma tarjeta neutral con candado (HTTP `404` sin confirmar si la cuenta existe).
- **Cero exposición de datos sensibles:** ni `/u/<alias>` ni `/admin/portafolios` muestran correo electrónico, contraseña, intentos fallidos ni fecha exacta de último acceso.
- **Reutilización sin duplicar datos:** reutiliza el radar heptagonal de las 7 rutas (`90` niveles, Etapa 20) y únicamente las constancias verificables con enlace activo (Etapa 28). Incluye estilos `@media print`.
- **Moderación reversible en `/admin/portafolios`:** las acciones `Ocultar enlace` y `Restaurar` se registran en `admin_activity` sin borrar cuentas ni progreso.
- **Accesibilidad y móvil:** `<dialog>` nativo sin `role="dialog"` ni `aria-modal` con `autofocus` en `Cancelar`, interruptores nativos con respaldo visual, botones de copia con `command="--copy"` y hermano `[role="status"]`, validación accesible en el campo de alias, tabla en `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, y controles táctiles `≥ 44×44 px` en `390 px` / `360 px`.

## Archivos añadidos y actualizados
- `docs/diseno/35-portafolio-publico/` (16 capturas PNG en modo oscuro y claro).
- `docs/diseno/35-portafolio-publico/fuente/` (`1-portafolio-publico-pc.html`, `2-portafolio-cuenta-y-admin-pc.html`, `3-portafolio-movil.html`, con `@font-face` apuntando a `../../../../internal/web/static/fonts/*.woff2`).
- `docs/diseno/README.md` (tablas, conteo verificado `547 PNG` / `123 HTML` y sección 35 con notas para Claude Code).
- `docs/sesiones/2026-12-30-etapa-35-portafolio-publico.md` (esta nota).

## Verificación realizada
- Ajustes previos aplicados tras inspección visual local:
  1. En `2-portafolio-cuenta-y-admin-pc.html` y `3-portafolio-movil.html` se cambió `.switch-txt span` a `.switch-txt > span` para mantener `/u/camila-r` en línea dentro del subtítulo del interruptor.
  2. En `2-portafolio-cuenta-y-admin-pc.html` se actualizó la insignia de cabecera de `/admin/portafolios` de `Solo lectura` a `Moderación` para coincidir con las acciones reversibles.
  3. En la captura local de los estados con `<dialog>` modal abierto (capturas 9 y 10) se usó el tamaño de ventana (`1440×900`) para evitar el corte horizontal de `::backdrop`.
- Smoke check Playwright sobre los 3 HTML de `fuente/`: fuentes locales cargadas (`JetBrains Mono` y `Plus Jakarta Sans`), `0` errores de consola/página y `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil).
- Enlaces de `docs/diseno/README.md`, conteo exacto `547 PNG` / `123 HTML`, ausencia de `.woff2` en `docs/diseno/`, glosario estricto y `.github/credenciales/revisar.sh`.

## Sin tocar
- Ningún archivo de código Go, plantillas, JS de producción, `.github/`, `scripts/`, `AGENTS.md` ni `CLAUDE.md`.
