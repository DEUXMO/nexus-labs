# 2026-12-25 · Etapa 15: Panel administrador completo

## Qué se entregó

El dueño aprobó el paquete visual completo de la **Etapa 15 · Panel administrador** y se publicó en `docs/diseno/15-panel-administrador/` (`4` fuentes HTML interactivas + `26` capturas PNG en tema oscuro y claro).

- **`fuente/1-admin-resumen-rutas.html` (`/admin`, `6 PNG`):** resumen con 4 KPIs, las 7 rutas reales (Programación con **19 niveles**), confirmación en línea antes de ocultar una ruta, tabla de solo lectura de los **13 `FLAGS`** reales y alerta operativa de PostgreSQL con botón `Reintentar conexión` alineado a la derecha.
- **`fuente/2-admin-fuentes.html` (`/admin/fuentes`, `8 PNG`):** bandeja de fuentes oficiales con pestañas `Pendientes`, `Integradas` y `Descartadas`, comparativa lado a lado y resolución del estado pendiente («qué se ve cuando una fuente oficial no responde») mediante alerta superior con `Reintentar Linux` y tarjeta de `05 · Linux` con reintento interactivo.
- **`fuente/3-admin-cuentas-actividad.html` (`/admin/cuentas`, `8 PNG`):** buscador y filtros por rol, truncado limpio de correos largos con elipsis, confirmación en línea antes de cambiar rol, protección `Último admin` con mensaje de error, confirmación de rol actualizado y registro de actividad con filtros.
- **`fuente/4-admin-403-movil.html` (`403` + móvil, `4 PNG`):** pantalla `403 Sin permiso` fiel a `prohibido.html` con cabecera de estudiante (sin botón `Panel admin`) y versión móvil vertical (`390 px`) sin desbordamiento.

## Verificaciones realizadas

- **Rutas de fuentes locales:** las reglas `@font-face` de los 4 HTML del repositorio apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`), sin CDN externos.
- **Resolución y sin desbordamiento:** las 24 capturas de escritorio son `1440 px` de ancho y las 2 móviles son `390 px`; `0 px` de scroll horizontal en `1440`, `1366`, `1024` y `390 px`.
- **Contraste WCAG AA en claro:** `.pill-ok` `6.77:1`, `.pill-aviso` `6.37:1`, `.pill-apagado` `6.13:1`, `.pill-admin` `4.90:1`, `.pill-err` `7.60:1`.
- **Glosario y consola:** sin términos retirados en ningún estado y `0` errores de consola o página.
- **Pruebas interactivas:** ocultar ruta con confirmación (`7 de 7` → `6 de 7`), `Reintentar Linux`, confirmar cambio de rol con entrada nueva en actividad y `Limpiar búsqueda`.

## Decisión del dueño

Aprobado el **2026-12-25** («Me gustó sigue»). Solo documentación y maquetas; no modifica código de la aplicación, plantillas, `AGENTS.md` ni `CLAUDE.md`. El siguiente bloque visual es la **Etapa 16 · Estudiante**.
