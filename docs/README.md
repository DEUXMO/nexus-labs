# Estado del proyecto

**Fase actual:** Sincronización de `develop` con `main` (`ci/sincronizar-develop-con-main`): reúne los **7 módulos completos** (Programación, Docker #36, Web/API #38/#39, Bases de datos SQL/NoSQL #40, Git/Linux #41 y Ciberseguridad #44), el flujo `rama → develop → main` (#42) y la **Entrega 0** (#45: **2 roles**, `/inicio`, `/admin` y limpieza del marco común `panel_propio`).

## Qué hay

- Servidor Go con portada (doce rutas en orden recomendado), página 404, `/healthz` y `/readyz`.
- Sistema visual **v2.5 · Taller Sereno** aplicado al código ([Etapa 7 base](diseno/README.md#7-v25--reestructura-visual-web-escritorio-primero), [Etapa 8](diseno/README.md#8-v25--entornos-estilo-herramienta-real-adaptados-a-tu-paleta) y [Etapa 10](diseno/README.md#10-v25--academia-general-2-roles-lobbies-y-marco-unificado)): tokens de color con contraste medido, borde de control accesible (`--borde-control`), tema claro y oscuro, fuentes propias (Plus Jakarta Sans y JetBrains Mono, licencia OFL) servidas desde el propio sitio y soporte para modo de colores forzados.
- Requerimientos funcionales, arquitectura, aislamiento de código y hoja de ruta organizados en [docs/requerimientos/](requerimientos/README.md).
- PostgreSQL: migraciones `0001_base.sql` (usuarios, sesiones, progreso), `0002_intentos_entrada.sql`
  (freno de intentos), `0003_recuperar_clave.sql` (recuperar contraseña), `0004_lenguaje_curso.sql`
  (lenguaje por curso), `0005_roles.sql` (roles `estudiante` y `administrador`) y `0006_mas_lenguajes.sql` (admite lenguajes nuevos), aplicadas solas al arrancar.
- Cuentas y roles: Crear cuenta, Entrar, Salir, Inicio personal (`/inicio` con progreso real en las 12 rutas y contador de retos) y Panel de Administración (`/admin`, solo para `administrador`, con `ADMIN_EMAILS`). Contraseñas con argon2id, sesión en
  cookie `HttpOnly` (`__Host-` y `Secure` en producción), protección contra formularios de otras webs (CSRF)
  y bloqueo de 15 minutos tras 5 fallos seguidos para un mismo correo.
- Núcleo multi-entorno y rutas por Partes (`internal/contenido`, `internal/web/entornos_registro.go`, `ruta.go`, `aula.go`): registro declarativo con 3 perfiles CSP mínimos (`estricto`, `worker-wasm`, `preview-web`), soporte para cursos de herramienta única (`lenguajes: []`), paneles propios (`panel_propio`) y protocolo `postMessage` v2 con los 4 estados obligatorios.
- Aula de Programación v2.5 (interruptores `aula` y `entorno-programacion`): los 19 niveles del curso (`LOG-1`…`LOG-19`; 228 retos) organizados en **6 Partes** con descripción de 1 línea, editor estilo IDE con explorador plegable en la paleta v2.5 (sin colores heredados de VS Code), nodos circulares por paso y errores explicados en lenguaje sencillo.
- COBOL, ensamblador, C, Lua, Prolog, Forth, Fortran y TypeScript como lenguajes de Programación, dentro de `entorno-programacion`: niveles `COB-1`…`COB-8`, `ASM-1`…`ASM-6`, `C-1`…`C-8`, `LUA-1`…`LUA-8`, `PRO-1`…`PRO-8`, `FOR-1`…`FOR-8`, `FTN-1`…`FTN-8` y `TS-1`…`TS-8` (12 retos cada uno). Cada uno es un **submódulo** (`lenguajes/cobol/`, `lenguajes/ensamblador/`, `lenguajes/c/`, `lenguajes/lua/`, `lenguajes/prolog/`, `lenguajes/forth/`, `lenguajes/fortran/`, `lenguajes/typescript/`), con motor y niveles propios; los eligió el dueño. Todos están completos: 8 niveles cada uno y ensamblador 6.
- Curso Web v2.5 (interruptores `entorno-web` y `entorno-api`): 10 niveles (`WEB-1…10`, 48 retos en 3 Partes; `WEB-9` «Tu primer servidor» va después de `WEB-4`; la Parte 3 es el proyecto final `WEB-10`, «La tienda completa», 12 retos en 4 pasos donde la página del alumno habla con su propio `servidor.js`), Taller Web en doble caja aislada (`srcdoc` + `data:`, CSP `preview-web`) para HTML/CSS/JS y Cliente de API simulado en memoria (CSP `estricto`) para HTTP/JSON, autenticación, límites 429, idempotencia, webhooks y métricas RED.
- Curso Bases de datos v2.5 (interruptores `entorno-sql` y `entorno-nosql`): 16 niveles (`SQL-1…8` y `NOSQL-1…8`, 64 retos en 2 Partes), Consola SQL pura en memoria (tablas, `JOIN`, `GROUP BY`, DDL y transacciones) y Explorador NoSQL documental (JSON, operadores, pipelines y protección recursiva de prototipos), ambos bajo CSP `estricto`. Con `entorno-redis` se añade la Parte 3: 6 niveles (`REDIS-1…6`, 24 retos) y su Consola Redis; con `entorno-neo4j`, la Parte 4: 6 niveles (`NEO-1…6`, 24 retos) y su Explorador de grafos. Apagados, esas partes no se ven.
- Curso y Taller Docker v2.5 (interruptor `entorno-docker`): los 8 niveles completos (`DOCK-1`…`DOCK-8`; 96 retos en 3 Partes `3+2+3`), simulador en RAM (`docker-sim.js` + `js-yaml`), analizador de `Dockerfile` y `compose.yml`, inspector de recursos, modal nativo «Docker real», CSP `estricto` y 96 validadores deterministas verificados sin tocar el DOM ni la red.
- Cursos Git y Linux v2.5 (interruptores `entorno-git` y `entorno-linux`): 10 niveles de Git (`GIT-1…10`, 48 retos en 4 Partes) y 16 niveles de Linux (`LIN-1…16`, 72 retos en 5 Partes; `LIN-12`, sed y awk, va en la Parte 2 tras `LIN-6`, y la Parte 4 «Automatizar y administrar» trae `LIN-13`, scripts de bash, `LIN-14`, tar y gzip, `LIN-15`, sudo, apt y systemctl, y `LIN-16`, cron y ssh), simuladores puros en memoria con CSP `estricto` y 120 validadores deterministas. La última Parte de cada uno es el proyecto final (`GIT-10` en la 4 y `LIN-11` en la 5, 12 retos en 4 pasos).
- Curso y Laboratorio de Ciberseguridad v2.5 (interruptor `entorno-seguridad`, **P3 — Ola 5**): 18 niveles (`SEG-1…16` con 64 retos, más `SEG-19` y `SEG-20` del equipo azul con 12 cada uno, en 4 Partes: Fundamentos, Blue Team, Red Team CTF `T17…T27` y Purple Team), diseño Etapa 9 unificado con guía plegable, pestañas móviles Consola/Kill Chain, guardia RoE RFC 5737 (`192.0.2.0/24`), CSP `estricto` y 64 validadores deterministas.
- Curso SEO y GEO (ruta `seo`, va tras Web y usa el interruptor `entorno-web`): `SEO-1` «Cómo te encuentra un buscador» (texto en HTML, enlaces `<a href>`, texto de enlace claro y `alt`), `SEO-2` «Título y descripción» (`<title>`, marca del sitio, meta descripción, sin `meta keywords`), `SEO-3` «Estructura que se entiende» (títulos en orden, `nav`/`main`/`article`/`footer`, listas y tablas, `width`/`height` y `loading="lazy"` solo abajo), `SEO-4` «robots.txt y sitemap.xml» (cada uno en su pestaña), `SEO-5` «Duplicados y páginas privadas» (`canonical`, `noindex`, `ugc`, `nofollow` y `sponsored`), `SEO-6` «Datos estructurados» (JSON-LD de `Organization`, `Course` e `ItemList`, comparado con lo que se ve en la página), `SEO-7` «GEO: que la IA te cite» (respuesta directa, datos con fuente, citas, autor, fecha y contenido propio), `SEO-8` «Robots de IA y llms.txt» (los que buscan frente a los que entrenan, `data-nosnippet` y `llms.txt`), `SEO-9` «Lo que castiga Google» (texto oculto, relleno, encubrimiento, redirecciones, páginas en masa y enlaces comprados) y `SEO-10` «Proyecto final» (auditar y arreglar una página, y un revisor en Python en el editor de Programación), 12 retos cada uno en el Taller Web. `seo.js` corrige leyendo el HTML con `DOMParser`, como un buscador, sin ejecutar el código.
- Cabeceras de seguridad con CSP estricta (sin código en línea); cada entorno tiene su perfil mínimo aislado.
- Interruptores de funciones (`FLAGS`).
- CI: formato, vet, pruebas con PostgreSQL real, govulncheck, prueba de pantalla en Chromium/Firefox/WebKit y construcción de la imagen.
- Despliegue a Render (plan gratis) preparado; se activa al seguir [DESPLIEGUE.md](DESPLIEGUE.md).
- Skills y agentes documentados: 17 skills en `.agents/skills/`, guía completa de los 8 subagentes en [AGENTES_Y_SKILLS.md](AGENTES_Y_SKILLS.md), mapa de funciones ([FEATURE_MAP.md](FEATURE_MAP.md)), interruptores con dueño y fecha, clasificación de cada PR, escalera de confianza en `AGENTS.md` y enrutador `nexus-mode`.
- Métricas por PR, verificación tras publicar con vuelta atrás automática, vigilancia de `main` e informe semanal: [METRICAS.md](METRICAS.md).

## Pendiente

- Crear la base en Neon y el servicio en Render (gratis, sin tarjeta) siguiendo [DESPLIEGUE.md](DESPLIEGUE.md).
- Fase 1b: recuperar la contraseña ya está hecho (interruptor `recuperar-clave`); falta que el dueño cree la cuenta de
  Brevo y ponga las variables en Render ([DESPLIEGUE.md](DESPLIEGUE.md)). Quizá después: entrar con Google y un dominio propio
  (con dominio propio los correos casi no caen en «correo no deseado»).
- Al publicar este cambio, los alumnos que ya practicaban Programación tendrán que escoger su lenguaje una vez (el aula los
  lleva a la página del curso).
- Fase 2, P3 Ola 1 (Docker) y P3 Ola 2 (Web y API): pasan las pruebas automáticas y de pantalla en Chromium, Firefox y WebKit. Falta que el dueño revise textos y encienda `aula`, `entorno-programacion`, `entorno-docker`, `entorno-web` y `entorno-api` en Render cuando quiera abrirlos.
- Propuesta pendiente de decidir: traer del editor anterior «Traza» (paso a paso) y «Variables» dentro de la caja.
- Niveles **en orden** con candado (Etapa 27): hechos, con el interruptor `progresion-guiada` apagado. Al añadirlo a `FLAGS` sale
  en `/admin` la sección «Niveles en orden»; mientras no se ponga allí el candado, los niveles siguen **libres**.
- **Constancias** de ruta (Etapa 28): hechas, con el interruptor `constancias` apagado.
- **Traer el progreso anterior** (Etapa 25): hecho, con el interruptor `migracion-v1` apagado.
- **Entrar con Google** (Etapa 26): hecho, con el interruptor `oauth-google` apagado y sin credenciales todavía ([cómo ponerlas](DESPLIEGUE.md#entrar-con-google)).
- **Portafolio público** (Etapa 35): hecho, con el interruptor `portafolio-publico` apagado.
- **Inspector de SEO y GEO y portada de 8 rutas** (Etapa 36): hechos, con `entorno-web`. El curso está completo: SEO-1 a SEO-10. Los retos de Python de SEO-10 piden también `entorno-programacion`.
- **Ruta Pruebas y Calidad (QA)** (Etapa 37): programada y apagada (`entorno-qa`). 10 niveles y 40 retos con pytest y coverage de verdad en el navegador. Las cuentas de administrador ya pueden abrir sus retos desde `/admin`; falta probarla en un teléfono real y encenderla.
- **Ruta Redes y Protocolos** (Etapa 38): programada y apagada (`entorno-redes-vm`). 10 niveles y 40 retos con cuatro equipos Linux de verdad en el navegador. Las cuentas de administrador ya pueden abrir sus retos desde `/admin`; falta probarla en un teléfono real y encenderla.
- **Ruta Nube y CI/CD** (Etapa 39): programada y apagada (`entorno-nube-vm`). 10 niveles y 40 retos con un pipeline, infraestructura como código y un proxy que corren de verdad en el navegador. Las cuentas de administrador ya pueden abrir sus retos desde `/admin`; falta probarla en un teléfono real y encenderla.
- **Ruta Inteligencia Artificial y Agentes** (Etapa 40): programada y apagada (`entorno-ia`). 10 niveles y 40 retos en Python, con un modelo de lenguaje simulado y a la vista. Las cuentas de administrador ya pueden abrir sus retos desde `/admin`; falta probarla en un teléfono real y encenderla. Con ella están programadas las 12 rutas.
- Después: **Guía Rápida + Radar**, motor semanal multi-fuente y **P4** (pasada fina móvil) en [docs/requerimientos/hoja-de-ruta.md](requerimientos/hoja-de-ruta.md).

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
