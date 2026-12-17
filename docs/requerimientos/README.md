# Requerimientos y plan maestro — NEXUS LABS

Esta carpeta reúne la especificación completa y verificada tras la auditoría e ingeniería inversa de la app actual en producción (`DEUXMO/operacion-fortaleza`, versión v189) y la nueva plataforma (`DEUXMO/nexus-labs`, servidor Go + PostgreSQL).

Todo el contenido está redactado en **español sencillo**, pensado para que el dueño del proyecto y cualquier colaborador pueda revisar qué se construye, cómo se protege el sistema y en qué orden se entrega.

## Documentos de esta carpeta

| Documento | Qué contiene | Cuándo consultarlo |
|---|---|---|
| [funcionales.md](funcionales.md) | Requerimientos funcionales por pantalla, inventario real de los 7 cursos, lo que se conserva de `operacion-fortaleza` y los 7 criterios binarios de aceptación | Antes de diseñar o programar cualquier pantalla o curso |
| [arquitectura-y-seguridad.md](arquitectura-y-seguridad.md) | Ingeniería inversa comparativa, por qué Go + cajas aisladas en vez de SPA pesada, cómo corre el código/Docker/Red Team sin brechas, perfiles de seguridad y contrato `postMessage` v2 | Antes de tocar rutas, entornos aislados o reglas de seguridad |
| [hoja-de-ruta.md](hoja-de-ruta.md) | Priorización `P0` → `P5` en ramas seguras, estrategia **Web escritorio primero → Móvil después**, reparto del equipo sin choques y pausas de aprobación | Para saber qué toca hacer ahora y qué espera confirmación |

## Estado de avance

- **P0 — Blindaje de seguridad y guardrails (`#31`, unido en `main`):** filtro de rutas delicadas corregido, origen público fijo en producción, validación `e.origin === 'null'` en `postMessage`, 6 pruebas dobles y documentos sincronizados.
- **Notificaciones GitHub Mobile (`#32`, en revisión):** apertura de Pull Requests vía robot con revisor `DEUXMO`, mención `@DEUXMO` en avisos pendientes y protección de `docs/diseno/`.
- **P1 — Requerimientos y maquetas Web escritorio v2.5 (este paquete):** carpeta `docs/requerimientos/` + 6 maquetas en [../diseno/7-reestructura-visual/](../diseno/README.md#7-v25--reestructura-visual-web-escritorio-primero) esperando tu aprobación visual antes de editar CSS y plantillas en **P2**.
- **P2 en adelante:** aplicación Web v2.5 en código + núcleo multi-entorno → migración de cursos por olas (empezando por **Docker**, seguido de **Web**, **Bases de datos**, **Git**, **Linux** y **Ciberseguridad**) → pasada dedicada de **Móvil (`390 px`)** → migración de alumnos y corte de producción.
