# Requerimientos y plan maestro — NEXUS LABS

Esta carpeta reúne la especificación completa y verificada tras la auditoría e ingeniería inversa de la app actual en producción (`DEUXMO/operacion-fortaleza`, versión v189) y la nueva plataforma (`DEUXMO/nexus-labs`, servidor Go + PostgreSQL).

Todo el contenido está redactado en **español sencillo**, pensado para que el dueño del proyecto y cualquier colaborador pueda revisar qué se construye, cómo se protege el sistema y en qué orden se entrega.

## Documentos de esta carpeta

| Documento | Qué contiene | Cuándo consultarlo |
|---|---|---|
| [funcionales.md](funcionales.md) | Requerimientos funcionales por pantalla, inventario real de los 7 cursos, lo que se conserva de `operacion-fortaleza` y los 7 criterios binarios de aceptación | Antes de diseñar o programar cualquier pantalla o curso |
| [arquitectura-y-seguridad.md](arquitectura-y-seguridad.md) | Ingeniería inversa comparativa, por qué Go + cajas aisladas en vez de SPA pesada, cómo corre el código/Docker/Red Team sin brechas, perfiles de seguridad y contrato `postMessage` v2 | Antes de tocar rutas, entornos aislados o reglas de seguridad |
| [hoja-de-ruta.md](hoja-de-ruta.md) | Priorización `P0` → `P5` en ramas seguras, estrategia **Web escritorio primero → Móvil después**, reparto del equipo sin choques y pausas de aprobación | Para saber qué toca hacer ahora y qué espera confirmación |
| [panel-modulos-y-lenguajes.md](panel-modulos-y-lenguajes.md) | Panel de administrador: activar o desactivar cada lenguaje de Programación y el módulo completo | Antes de actualizar la maqueta de la Etapa 15 o de programar esos interruptores |

## Estado de avance

- **P0 — Blindaje de seguridad y guardrails (`#31`, unido en `main`):** filtro de rutas delicadas corregido, origen público fijo en producción, validación `e.origin === 'null'` en `postMessage`, 6 pruebas dobles y documentos sincronizados.
- **Notificaciones GitHub Mobile (`#32`, unido en `main`):** apertura de Pull Requests vía robot con revisor `DEUXMO`, mención `@DEUXMO` en avisos pendientes y protección de `docs/diseno/`.
- **P1 — Requerimientos y maquetas Web + Entornos v2.5 (`#33` y `#34`, unidos en `main`):** carpeta `docs/requerimientos/`, 6 maquetas Web en [../diseno/7-reestructura-visual/](../diseno/README.md#7-v25--reestructura-visual-web-escritorio-primero) y 6 maquetas de Entornos en [../diseno/8-entornos-herramientas-v2-5/](../diseno/README.md#8-v25--entornos-estilo-herramienta-real-adaptados-a-tu-paleta).
- **P2 — Núcleo multi-entorno y UI Web v2.5 (`#35`, unido en `main`):** CSS y plantillas Web v2.5 aplicados, descubrimiento automático de entornos por `ficha.json`, 3 perfiles CSP y contrato `postMessage` v2.
- **P3 — Ola 1 (rama actual `feat/fase-3-entorno-docker`):** primer entorno migrado detrás de `entorno-docker`: Taller Docker v2.5 (`panel_propio: true`, CSP `estricto`) + curso completo `DOCK-1…8` (96 retos, 3 partes) + pruebas deterministas y de pantalla en 3 navegadores. Después siguen **Olas 2–5** (**Web**, **Bases de datos**, **Git**, **Linux**, **Ciberseguridad**) → pasada dedicada de **Móvil (`390 px`)** → migración de alumnos y corte de producción.
