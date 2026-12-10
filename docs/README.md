# Estado del proyecto

**Fase actual:** 2 (aula de Programación) en la rama `feat/fase-2-aula`, apagada tras los interruptores `aula` y `entorno-programacion`. Fases 0 y 1 ya en `main`.

## Qué hay

- Servidor Go con portada (siete rutas en orden recomendado), página 404, `/healthz` y `/readyz`.
- Sistema visual v2: tokens de color con contraste medido, tema claro y oscuro, fuentes propias
  (Plus Jakarta Sans y JetBrains Mono, licencia OFL) servidas desde el propio sitio.
- PostgreSQL: migraciones `0001_base.sql` (usuarios, sesiones, progreso) y `0002_intentos_entrada.sql`
  (freno de intentos), aplicadas solas al arrancar.
- Cuentas: Crear cuenta, Entrar, Salir e Inicio personal (racha y XP). Contraseñas con argon2id, sesión en
  cookie `HttpOnly` (`__Host-` y `Secure` en producción), protección contra formularios de otras webs (CSRF)
  y bloqueo de 15 minutos tras 5 fallos seguidos para un mismo correo.
- Aula de Programación (interruptores `aula` y `entorno-programacion`): nivel 1 (`LOG-1`, 12 retos) en Python y
  JavaScript, editor en una caja aislada (iframe sin `allow-same-origin` + trabajador con tiempo máximo), errores
  explicados en lenguaje sencillo, +10 XP por reto y racha. Contenido como datos en `internal/contenido`.
- Cabeceras de seguridad con CSP estricta (sin código en línea); los entornos tienen la suya, solo dentro de su caja.
- Interruptores de funciones (`FLAGS`).
- CI: formato, vet, pruebas con PostgreSQL real, govulncheck, prueba de pantalla y construcción de la imagen.
- Despliegue a Cloud Run preparado; se activa al seguir [DESPLIEGUE.md](DESPLIEGUE.md).
- Skills completas: mapa de funciones ([FEATURE_MAP.md](FEATURE_MAP.md)), interruptores con dueño y fecha,
  clasificación de cada PR, escalera de confianza en `AGENTS.md` y enrutador `nexus-mode`.
- Métricas por PR, verificación tras publicar con vuelta atrás automática, vigilancia de `main` e informe semanal: [METRICAS.md](METRICAS.md).

## Pendiente

- Activar facturación (Blaze), crear la base en Neon y ejecutar `scripts/gcp-setup.sh`.
- Fase 1b: recuperar la contraseña (necesita enviar correos) y, quizá, entrar con Google.
- Fase 2: el dueño revisa los textos del nivel 1; después, los niveles 2 a 18 (los textos de 1 a 8 se reescriben
  en lenguaje sencillo) y se encienden `aula` y `entorno-programacion`.
- Propuesta pendiente de decidir: traer del editor anterior «Traza» (paso a paso) y «Variables» dentro de la caja.
- Después: entorno de Docker (piloto siguiente) y el resto de entornos (docs/ENTORNOS.md).

## Estructura

```
cmd/server/            arranque, señales, apagado ordenado
internal/config/       variables de entorno
internal/cuentas/      contraseñas, sesiones, freno de intentos (PostgreSQL o memoria)
internal/db/           conexión y migraciones (migrations/*.sql)
internal/flags/        interruptores de funciones
internal/web/          rutas HTTP, plantillas, estáticos, seguridad
internal/guardrails/   reglas del proyecto comprobadas en cada cambio
tests/ui/              prueba de pantalla con Playwright
scripts/gcp-setup.sh   configuración única de Google Cloud
```
