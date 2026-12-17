# Estado del proyecto

**Fase actual:** Fases 0, 1, 1b (recuperar contraseña), 2 (aula de Programación, apagada tras `aula`, `entorno-programacion` y `recuperar-clave`), el blindaje **P0** (#31), las alertas a GitHub Mobile (#32) y los diseños Web v2.5 de **Etapas 7 y 8** (#33 y #34) ya están en `main`. Listo para revisión **P2** (`feat/fase-3-nucleo-y-ui-web`): núcleo multi-entorno (`entornos_registro.go`), vista de rutas en 6 Partes e interfaz **v2.5 · Taller NEXUS** para el Aula y el Editor de Programación.

## Qué hay

- Servidor Go con portada (siete rutas en orden recomendado), página 404, `/healthz` y `/readyz`.
- Sistema visual **v2.5 · Taller Sereno** aplicado al código ([Etapa 7 base](diseno/README.md#7-v25--reestructura-visual-web-escritorio-primero) y [Etapa 8](diseno/README.md#8-v25--entornos-estilo-herramienta-real-adaptados-a-tu-paleta)): tokens de color con contraste medido, borde de control accesible (`--borde-control`), tema claro y oscuro, fuentes propias (Plus Jakarta Sans y JetBrains Mono, licencia OFL) servidas desde el propio sitio y soporte para modo de colores forzados.
- Requerimientos funcionales, arquitectura, aislamiento de código y hoja de ruta organizados en [docs/requerimientos/](requerimientos/README.md).
- PostgreSQL: migraciones `0001_base.sql` (usuarios, sesiones, progreso), `0002_intentos_entrada.sql`
  (freno de intentos), `0003_recuperar_clave.sql` (recuperar contraseña) y `0004_lenguaje_curso.sql`
  (lenguaje por curso), aplicadas solas al arrancar.
- Cuentas: Crear cuenta, Entrar, Salir e Inicio personal (racha y XP). Contraseñas con argon2id, sesión en
  cookie `HttpOnly` (`__Host-` y `Secure` en producción), protección contra formularios de otras webs (CSRF)
  y bloqueo de 15 minutos tras 5 fallos seguidos para un mismo correo.
- Núcleo multi-entorno y rutas por Partes (`internal/contenido`, `internal/web/entornos_registro.go`, `ruta.go`, `aula.go`): registro declarativo con 3 perfiles CSP mínimos (`estricto`, `worker-wasm`, `preview-web`), soporte para cursos de herramienta única sin elección obligatoria de lenguaje y protocolo `postMessage` v2 con los 4 estados obligatorios (cargando, vacío recuperable, error con reintento en 1 clic sin perder código, éxito).
- Aula de Programación v2.5 (interruptores `aula` y `entorno-programacion`): los 18 niveles del curso (`LOG-1`…`LOG-8`; 216 retos) organizados en **6 Partes** con descripción de 1 línea, editor estilo IDE con explorador plegable en la paleta v2.5 (sin colores heredados de VS Code), nodos circulares por paso y errores explicados en lenguaje sencillo.
- Cabeceras de seguridad con CSP estricta (sin código en línea); cada entorno tiene su perfil mínimo aislado.
- Interruptores de funciones (`FLAGS`).
- CI: formato, vet, pruebas con PostgreSQL real, govulncheck, prueba de pantalla y construcción de la imagen.
- Despliegue a Render (plan gratis) preparado; se activa al seguir [DESPLIEGUE.md](DESPLIEGUE.md).
- Skills completas: mapa de funciones ([FEATURE_MAP.md](FEATURE_MAP.md)), interruptores con dueño y fecha,
  clasificación de cada PR, escalera de confianza en `AGENTS.md` y enrutador `nexus-mode`.
- Métricas por PR, verificación tras publicar con vuelta atrás automática, vigilancia de `main` e informe semanal: [METRICAS.md](METRICAS.md).

## Pendiente

- Crear la base en Neon y el servicio en Render (gratis, sin tarjeta) siguiendo [DESPLIEGUE.md](DESPLIEGUE.md).
- Fase 1b: recuperar la contraseña ya está hecho (interruptor `recuperar-clave`); falta que el dueño cree la cuenta de
  Brevo y ponga las variables en Render ([DESPLIEGUE.md](DESPLIEGUE.md)). Quizá después: entrar con Google y un dominio propio
  (con dominio propio los correos casi no caen en «correo no deseado»).
- Al publicar este cambio, los alumnos que ya practicaban tendrán que escoger su lenguaje una vez (el aula los
  lleva a la página del curso).
- Fase 2: el curso de Programación ya tiene sus 18 niveles y el aula pasa la prueba de pantalla en
  Chromium, Firefox y WebKit (Safari). Falta que el dueño revise los textos y encender `aula` y
  `entorno-programacion` en Render.
- Propuesta pendiente de decidir: traer del editor anterior «Traza» (paso a paso) y «Variables» dentro de la caja.
- Propuesta pendiente de decidir (dueño, 2026-12-11): niveles **en orden** con candado (los hechos y el actual se
  abren; los siguientes se ven bloqueados hasta terminar el anterior). Hoy están **libres** a propósito, para
  poder probar cualquier nivel. Se cambiaría en `calcularRuta` (`ruta.go`) y en `handleAulaReto`.
- Después: entorno de Docker (piloto siguiente) y el resto de entornos (docs/ENTORNOS.md).

## Estructura

```
cmd/server/            arranque, señales, apagado ordenado
internal/config/       variables de entorno
internal/contenido/    cursos, niveles y retos en JSON embebidos
internal/cuentas/      contraseñas, sesiones, freno de intentos, recuperar la contraseña (PostgreSQL o memoria)
internal/correo/       envío de correos (Brevo) y buzón de prueba
internal/db/           conexión y migraciones (migrations/*.sql)
internal/flags/        interruptores de funciones
internal/progreso/     retos completados, XP, racha y lenguaje por curso (PostgreSQL o memoria)
internal/web/          rutas HTTP, plantillas, estáticos, entornos, seguridad
internal/guardrails/   reglas del proyecto comprobadas en cada cambio
tests/ui/              prueba de pantalla con Playwright
```
