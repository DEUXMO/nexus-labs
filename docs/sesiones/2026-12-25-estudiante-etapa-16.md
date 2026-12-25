# 2026-12-25 · Etapa 16: Flujo completo de Estudiante

## Qué se entregó

El dueño aprobó el paquete visual completo de la **Etapa 16 · Estudiante** y se publicó en `docs/diseno/16-estudiante/` (`5` fuentes HTML interactivas + `34` capturas PNG en tema oscuro y claro).

- **`fuente/1-estudiante-inicio.html` (`/inicio`, `6 PNG`):** cabecera real de estudiante sin bloques ficticios (`Inicio` y `Rutas`), 4 métricas, tarjeta foco de la Parte 1, las 7 rutas reales (Programación con `6 partes · 19 niveles`), filtros y buscador con estado vacío, `Meta semanal` interactiva y `Actividad y seguimiento`. Cubre `En curso (Nivel 4)`, `Día 1 (cuenta lista)` y `Ruta terminada + búsqueda vacía`.
- **`fuente/2-estudiante-ruta.html` (`/rutas/programacion`, `6 PNG`):** las 6 partes y **19 niveles / 228 retos** reales de `indice.json`, destacando `Nivel 10 · Listas y diccionarios a fondo` (`LOG-19`) en la Parte 3 y el estado `Próximamente` fiel a `ruta.html`.
- **`fuente/3-estudiante-aula.html` (`/aula/programacion` con cuenta, `8 PNG`):** reto real `LOG-2.1.1` («Repetir sin copiar y pegar») con la barra de avance deslizante de Etapa 14 y los 4 nombres reales de `LOG-2`, `Variables` vacía antes de ejecutar, aviso recuperable de guardado, `Paso a paso` y `Revisión de tu código` completos sin recortes (`368 px` en el panel inferior), `range(1, 6)` en una sola línea, riela y explorador plegable, `Guía rápida` y estado de mantenimiento.
- **`fuente/4-estudiante-cuenta.html` (`/cuenta`, `6 PNG`):** 4 bloques fieles a `cuenta.html` con `Mostrar/Ocultar` y regla de 10 caracteres en vivo, cambio de nombre desplegable, lenguaje fijo o cambiable antes del primer reto y estados de éxito/error de contraseña.
- **`fuente/5-estudiante-errores-movil.html` (`404`/`500` + móvil, `8 PNG`):** pantallas serenas `404` y `500` en `1440×900`, más Inicio móvil (círculos `34×34 px` en `Meta semanal`) y Aula móvil (`Reto | Código`, `Tu tarea` plegable y símbolos rápidos) en `390 px`.

## Verificaciones realizadas

- **Rutas de fuentes locales:** `@font-face` en los 5 HTML apunta a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`), sin CDN externos.
- **Resolución y sin desbordamiento:** las 30 capturas de escritorio miden `1440 px` de ancho y las 4 móviles miden `390 px`; `0 px` de scroll horizontal en `1440`, `1366`, `1024` y `390 px`.
- **Contraste WCAG AA en claro:** `.pill-rol`, `.pill-curso`, `.pill-aqui` y `.meta-pct` `5.13:1`; `.pill-ok`, `.banner-ok` y `.aviso-listo` `6.77:1`; `.ico-py` `5.82:1`; `.aviso-err` `7.60:1`.
- **Glosario y consola:** sin términos prohibidos en ningún estado y `0` errores de consola o página.
- **Pruebas interactivas:** ritmo y filtros en `/inicio`, cambio de parte en `/rutas`, `Variables` vacía + riela + plegar + `Guía rápida` en `/aula`, `Mostrar/Ocultar` + validación de 10 caracteres en `/cuenta` y pestañas `Reto | Código` en móvil.

## Decisión del dueño

Aprobado el **2026-12-25** («Sigue»). Solo documentación y maquetas; no modifica código de la aplicación, plantillas, `AGENTS.md` ni `CLAUDE.md`. Con esto quedan cerrados los tres bloques principales (Acceso PC en Etapa 14, Panel administrador PC+móvil en Etapa 15 y Estudiante PC+móvil en Etapa 16). El único pendiente visual abierto en `docs/diseno/README.md` es la versión móvil (`390 px`) del flujo de acceso (Etapa 14).
