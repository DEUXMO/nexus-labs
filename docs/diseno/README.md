# Historial de diseño

Todas las propuestas visuales de NEXUS LABS, en el orden en que se hicieron, con la decisión que tomó el dueño.
Cada carpeta tiene las imágenes (`.png`) y, en `fuente/`, el archivo original del lienzo (`.dc.html`) para poder editarlo.
El lienzo completo está en Claude: «NEXUS LABS · Mockups de rediseño» (`canvas.json` guarda sus páginas y notas).

**Regla:** cada fase con cambios visuales añade aquí su carpeta numerada antes de programar,
y el PR del código enlaza a ella. Nunca se borran etapas anteriores: son el historial.

## Vistas vigentes y relevo entre agentes

| Estado | Dónde mirar | Notas |
|---|---|---|
| **Vigente en código** | Etapa 12: [12-academia-clara-pc/](12-academia-clara-pc/) | 14 vistas aprobadas (portada, lenguaje, prueba sin cuenta, guardar avance, entrar, recuperar, inicio, ruta en tarjetas, aula con cuenta, aula de Git en marco común, mi cuenta, errores, glosario y panel `13-admin.png`). |
| **Programada** | Etapa 14: [14-flujo-acceso-desde-portada/](14-flujo-acceso-desde-portada/) | Las 6 vistas de acceso en PC. Versión móvil (`390 px`) resuelta en Etapa 18. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-25-acceso-etapa-14.md). |
| **Programada** | Etapa 16: [16-estudiante/](16-estudiante/) | Las 5 vistas de Estudiante, en PC y móvil. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-25-estudiante-etapa-16.md). |
| **Programada** | Etapa 17: [17-panel-modulos-y-lenguajes/](17-panel-modulos-y-lenguajes/) y, de la Etapa 15, cuentas, roles y actividad: [15-panel-administrador/](15-panel-administrador/) | Las fuentes oficiales solo avisan, sin redactar propuestas. Notas: [rutas y lenguajes](../sesiones/2026-12-25-panel-activar-lenguajes.md), [cuentas](../sesiones/2026-12-25-panel-cuentas-y-actividad.md) y [fuentes](../sesiones/2026-12-25-fuentes-oficiales.md). |
| **Programada** | Etapa 18: [18-flujo-acceso-movil/](18-flujo-acceso-movil/) | Acceso en el teléfono. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-25-acceso-movil-etapa-18.md). |
| **Programada** | Etapa 19: [19-escala-lenguajes-pc/](19-escala-lenguajes-pc/) | Lenguajes en PC: portada, elegir y Mi cuenta. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-25-lenguajes-en-pc-etapa-19.md). |
| **Aprobado y pendiente de programar** | Etapa 13: [13-pendientes-etapa-12/](13-pendientes-etapa-12/) | **Etapa 13:** solo queda el aula con varios archivos; ningún reto la usa todavía. Lo demás ya está en el panel y en la Etapa 18. |
| **Programada** | Etapa 20: [20-radar-progreso/](20-radar-progreso/) | Radar de progreso en el inicio, detrás del interruptor `radar`. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-26-radar-etapa-20.md). |
| **Programada** | Etapa 21: [21-estudiante-movil/](21-estudiante-movil/) | Ruta, Mi cuenta y errores en el teléfono. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-26-estudiante-movil-etapa-21.md). |
| **Programada** | Etapa 22: [22-aulas-movil/](22-aulas-movil/) | Las 8 aulas con entorno propio en el teléfono: marco común e interior de cada una. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-26-aulas-movil-etapa-22.md). |
| **Programada** | Etapa 23: [23-bases-de-datos-entornos/](23-bases-de-datos-entornos/) | Varias bases, selector PostgreSQL y MySQL, estructura y plan `EXPLAIN`, en PC y teléfono; varias bases de MongoDB; y Redis con su aula y sus 6 niveles (interruptor `entorno-redis`); y Neo4j con el grafo dibujado y sus 6 niveles (interruptor `entorno-neo4j`). Diferencias a propósito: notas de [SQL](../sesiones/2026-12-26-sql-varias-bases-etapa-23.md), [MongoDB](../sesiones/2026-12-26-mongodb-varias-bases-etapa-23.md), [Redis](../sesiones/2026-12-26-redis-etapa-23.md) y [Neo4j](../sesiones/2026-12-26-neo4j-etapa-23.md). |
| **Programada** | Etapa 24: [24-bases-de-datos-catalogo/](24-bases-de-datos-catalogo/) | Bases de datos se elige por motor (PostgreSQL, MySQL, MongoDB, Redis o Neo4j), con su ruta, su aula, `/cuenta` y `/admin`, detrás de `catalogo-datos` (apagada). Diferencias a propósito: [nota de sesión](../sesiones/2026-12-31-etapa-24-programada.md). |
| **Programada** | Etapa 27: [27-niveles-con-candado/](27-niveles-con-candado/) | Niveles en orden con candado en la ruta, el aula y `/admin`, en PC y teléfono, detrás de `progresion-guiada` (apagado). Diferencias a propósito: [nota de sesión](../sesiones/2026-12-31-niveles-con-candado.md). |
| **Programada** | Etapa 29: [29-entornos-reales-navegador/](29-entornos-reales-navegador/) | Linux y PostgreSQL de verdad en el navegador, detrás de `entorno-linux-vm` y `entorno-sql-pg` (apagadas): carga con avance, error recuperable, cambio al simulador ligero y ficha en `/admin`. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-31-etapa-29-programada.md). |
| **Programada** | Etapa 32: [32-desarrollo-web-y-api/](32-desarrollo-web-y-api/) | Práctica web con números de línea, vista de 390 px, fondo independiente, y **Consola y Red**; Cliente de API con colección de rutas, accesos por rol, cabeceras y cURL. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-31-etapa-32-programada.md). |
| **Programada** | Etapa 33: [33-docker-y-contenedores/](33-docker-y-contenedores/) | Docker con topología, logs con diagnóstico, capas de cada imagen y registro, en PC y teléfono. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-31-etapa-33-programada.md). |
| **Programada** | Etapa 34: [34-ciberseguridad/](34-ciberseguridad/) | Mapa de la red del laboratorio, visor de evidencias y calculadora CVSS 3.1, en PC y teléfono. `SEG-3` y `SEG-11` siguen en su simulador. Diferencias a propósito: [nota de sesión](../sesiones/2026-12-31-etapa-34-programada.md). |
| **Programado, apagado** (interruptor `migracion-v1`) | Etapa 25: [25-migracion-progreso/](25-migracion-progreso/) | **Etapa 25 (Fase 5, interruptor `migracion-v1`):** importación opcional y aditiva de progreso JSON (`LOG-n` y `DOCK-n`) desde `/cuenta` sin pedir contraseña antigua, franja discreta ocultable en `/inicio`, tablero de corte/retiro en `/admin` y pasada móvil `390 px`. |
| **Programado, apagado** (interruptor `oauth-google`) | Etapa 26: [26-entrar-con-google/](26-entrar-con-google/) | **Etapa 26 (interruptor `oauth-google`):** acceso y registro opcional con Google (`/entrar`, `/crear-cuenta` conservando el avance de prueba), vinculación segura confirmando la contraseña local una vez, `Métodos de acceso` en `/cuenta` con protección anti-bloqueo y `<dialog>`, panel `/admin` y pasada móvil `390 px`. |
| **Programado, apagado** (interruptores `guia` y `constancias`) | Etapa 28: [28-guia-y-constancias/](28-guia-y-constancias/) | **Etapa 28 (interruptor `guia-y-constancias`):** página `/guia` con buscador, 7 rutas, 10 lenguajes y botón copiar accesible; constancia verificable imprimible `/constancias/<ruta>`, sección `Mis constancias` con control de privacidad en `/cuenta`, estado pendiente y versión móvil `390 px`. |
| **Programado** (falta: crear archivos nuevos, que ningún reto pide) | Etapa 30: [30-entorno-programacion-ide/](30-entorno-programacion-ide/) | **Etapa 30 (interruptor `entorno-programacion`; los varios archivos, `programacion-archivos`):** IDE moderno multi-archivo para los 10 lenguajes (`4` motores reales + `6` intérpretes propios), barra de acciones, errores en línea con traza desplegable, primera carga Pyodide `314.0.8` con `<progress>`, inspector de registros y pila RISC-V `RV32IM`, tipos en vivo TypeScript `6.0.3` (`TS2322`), diálogo nativo `<dialog>` para restaurar plantilla y versión móvil `390 px` con 7 teclas táctiles `≥ 44 px`. |
| **Programado, apagado** (interruptor `entorno-git-vm`: solo administradores) | Etapa 31: [31-git-real-vm-y-github/](31-git-real-vm-y-github/) | **Etapa 31 (interruptor propuesto `entorno-git-vm`, inicialmente solo admin):** Git 2.47 real dentro de Alpine 3.21 sobre v86 sin internet, remoto *bare* local `/srv/remotos/equipo/tienda.git`, sincronización vía `ttyS1`, vista remota interna tipo GitHub para PRs y diffs, resolución de conflictos `GIT-10.3.2`, `<dialog>` nativo de fusión y versión móvil `390 px` con 8 teclas táctiles `≥ 44 px`. |
| **Programado, apagado** (interruptor `portafolio-publico`) | Etapa 35: [35-portafolio-publico/](35-portafolio-publico/) | **Etapa 35 (bandera `FLAGS=portafolio-publico`, PC y móvil):** perfil público y portafolio del estudiante `/u/<alias>` (privado por defecto, cero correo expuesto, respuesta neutral anti-enumeración, radar heptagonal de 7 rutas / 90 niveles, constancias verificables de Etapa 28 e impresión `@media print`), gestión de alias/bloques con `<dialog>` en `/cuenta` y moderación reversible en `/admin/portafolios` (anotada en `admin_activity`). |
| **Aprobado; programados el inspector, la portada, el radar y los niveles SEO-1 a SEO-10** | Etapa 36: [36-seo-y-geo/](36-seo-y-geo/) | **Etapa 36 (ruta `seo`, PC y móvil):** diseño visual del aula **SEO y GEO** (editor multiarchivo `index.html` / `schema.json` / `robots.txt` / `sitemap.xml` / `llms.txt` e inspector **Buscador SERP / IA GEO / JSON-LD / Rastreo**), color oficial `--ruta-seo` ámbar dorado (`#facc15` / `#854d0e`), mapa `/rutas/seo` (3 partes · 10 niveles), portada equilibrada `4×2` sin huérfanas, radar octagonal de 8 rutas (`100` niveles) y control en `/admin`. Complementa los niveles iniciales `SEO-1..3` ya unidos en `develop`. |
| **Aprobado; programado y apagado (interruptor `entorno-qa`)** | Etapa 37: [37-qa-pruebas-y-calidad/](37-qa-pruebas-y-calidad/) | **Etapa 37 (ruta `qa`, PC y móvil):** aula **Pruebas y Calidad (QA)** con `pytest 9.2`, `coverage 7.18` (solo Python, `5/6` = `83 %`), mutación y propiedades con semilla fija `42`, estado clave **falso verde** en dos pasos, 5 estados de error y color esmeralda `--ruta-qa` (`#34d399` / `#065f46`). Incluye `/rutas/qa` (4 partes · 10 niveles `QA-1` a `QA-10`, molde oficial), `/inicio` compartido por rol (`Estudiante` / `Administrador` + radar 9), portada `4+4+1` + comprobación neutra `4×3` / radar 12, `/admin` dedicado en 2 columnas (`entorno-qa`) y móvil `390 px` completo. |
| **Historial y comparativas (solo referencia)** | Etapas 1 a 11 y [comparativas/](comparativas/) | Conservan la evolución del diseño y los estudios de 2026-12-23 frente a `operacion-fortaleza` y `cyberlab-academy`. No sustituir la Etapa 12 con estas vistas sin aprobación del dueño. |

**Relevo entre agentes:** toda vista nueva aprobada (hecha en Antigravity o en Claude) entra en la siguiente carpeta numerada (`13-...`, `14-...`, `15-...`, `16-...`, `17-...`, `18-...`, `19-...`, `20-...`, `21-...`, `22-...`, `23-...`, `24-...`, `25-...`, `26-...`, `27-...`, `28-...`, `29-...`, `30-...`, `31-...`, `32-...`, `33-...`, `34-...`, `35-...`, `36-...`, `37-...` y así) con `.png` + `.html` en `fuente/`, actualiza esta tabla y deja nota en `docs/sesiones/` mediante PR hacia **`develop`**.

## Índice completo de mockups (etapas 1 a 37)

Inventario verificado en `docs/diseno/`: **601 imágenes PNG** y **132 fuentes HTML** (las etapas 1 a 12 suman `77 PNG` y `45 HTML`; las etapas 13 a 37 añaden `524 PNG` y `87 HTML` cubriendo todos los estados, modos y temas).

| Etapa | Carpeta | PNG | HTML | Enfoque |
|---|---|---:|---:|---|
| 1 | [1-primera-propuesta](1-primera-propuesta/) | 4 | 4 | Primera propuesta sobre la app v189 |
| 2 | [2-propuestas-visuales](2-propuestas-visuales/) | 4 | 4 | Primer sistema, tema claro, niveles y radar |
| 3 | [3-identidad](3-identidad/) | 4 | 4 | Propuestas de isotipo y logotipo (ganó A) |
| 4 | [4-v2-direccion-de-arte](4-v2-direccion-de-arte/) | 6 | 6 | Dirección de arte v2 aplicada en el código |
| 5 | [5-fase-1-cuentas](5-fase-1-cuentas/) | 4 | 4 | Cuentas, acceso e inicio personal |
| 6 | [6-fase-2-aula](6-fase-2-aula/) | 4 | 4 | Aula de Programación y estados en móvil/escritorio |
| 7 | [7-reestructura-visual](7-reestructura-visual/) | 6 | 6 | Molde Universal «Taller NEXUS» v2.5 |
| 8 | [8-entornos-herramientas-v2-5](8-entornos-herramientas-v2-5/) | 6 | 6 | Entornos estilo herramienta real en paleta v2.5 |
| 9 | [9-seguridad-redteam-v2-5](9-seguridad-redteam-v2-5/) | 4 | 4 | Ciberseguridad y Red Team v2.5 |
| 10 | [10-academia-roles-y-lobbies-v2-5](10-academia-roles-y-lobbies-v2-5/) | 16 | 3 | 2 roles, lobbies, vistas de módulo y capturas PR #48 |
| 11 | [11-aula-editor-vacio](11-aula-editor-vacio/) | 5 | 0 | Aula de Python con editor vacío |
| 12 | [12-academia-clara-pc](12-academia-clara-pc/) | 14 | 0 | Academia clara en PC (3 entregas, ruta, aula y panel) |
| 13 | [13-pendientes-etapa-12](13-pendientes-etapa-12/) | 13 | 4 | Pendientes de Etapa 12: aula multi-archivo, panel y móvil `390 px` (con estados) |
| 14 | [14-flujo-acceso-desde-portada](14-flujo-acceso-desde-portada/) | 43 | 6 | Flujo de acceso completo: portada, lenguaje, prueba sin cuenta, crear cuenta, entrar y recuperar |
| 15 | [15-panel-administrador](15-panel-administrador/) | 26 | 4 | Panel administrador completo en PC y móvil: resumen/rutas/FLAGS, fuentes oficiales (con error y reintento), cuentas/actividad y `403 Sin permiso` |
| 16 | [16-estudiante](16-estudiante/) | 34 | 5 | Flujo completo de Estudiante en PC y móvil: `/inicio`, `/rutas` (19 niveles y `LOG-19`), `/aula` con cuenta, `/cuenta`, `404`/`500` y móvil `390 px` |
| 17 | [17-panel-modulos-y-lenguajes](17-panel-modulos-y-lenguajes/) | 28 | 2 | Actualización de «Resumen y rutas» en `/admin` (PC y móvil): módulo `01 Programación` desplegable con sus lenguajes, pausa, último activo, confirmación inline y BD sin respuesta |
| 18 | [18-flujo-acceso-movil](18-flujo-acceso-movil/) | 32 | 4 | Flujo de acceso móvil `390 px`: portada y `/empezar` con los 7 lenguajes (2 grupos + acordeón de radio), `/prueba`, `/crear-cuenta`, `/entrar` y `/recuperar` |
| 19 | [19-escala-lenguajes-pc](19-escala-lenguajes-pc/) | 22 | 3 | Escala de lenguajes en PC `1440 px` (7 y 10+ lenguajes): Portada `/` en 2 niveles sin huérfanos, `/empezar` Maestro–Detalle en `900 px` y `/cuenta` agrupada con estado pausado |
| 20 | [20-radar-progreso](20-radar-progreso/) | 12 | 2 | Radar de progreso (Fase 4, interruptor `radar`) en PC y móvil: gráfica heptagonal SVG inline de las 7 rutas (90 niveles), estados `En curso`, `Día 1` y `Completo`, y tabla accesible |
| 21 | [21-estudiante-movil](21-estudiante-movil/) | 18 | 3 | Pasada móvil `390 px` de Estudiante: `/rutas/<slug>` (`LOG-4..9`, `WEB-10` y `Próximamente`), `/cuenta` con los 10 lenguajes y estado pausado, y páginas `404`/`500` |
| 22 | [22-aulas-movil](22-aulas-movil/) | 20 | 4 | Pasada móvil `390 px` de las otras 6 aulas (`panel_propio: true`): `Práctica web`, `Cliente de API`, `Consola SQL`, `Explorador NoSQL`, `Práctica de Git`, `Terminal Linux`, `Práctica de Docker` y `Laboratorio de Seguridad` |
| 23 | [23-bases-de-datos-entornos](23-bases-de-datos-entornos/) | 24 | 4 | Entornos completos de Bases de Datos en PC y móvil: SQL multi-BD (`PostgreSQL` `pgAdmin 4` ↔ `MySQL` `Workbench`, `EXPLAIN` y `+ Nueva BD`) y NoSQL multi-BD (`MongoDB Compass`, `RedisInsight` y `Neo4j Browser` con grafo SVG académico) |
| 24 | [24-bases-de-datos-catalogo](24-bases-de-datos-catalogo/) | 22 | 4 | Catálogo de Bases de datos en PC y móvil separado en Relacionales · SQL (`PostgreSQL`, `MySQL`) y No relacionales · NoSQL (`MongoDB`, `Redis`, `Neo4j`), aulas dedicadas sin pestañas cruzadas, `/admin` desplegable y `/cuenta` |
| 25 | [25-migracion-progreso](25-migracion-progreso/) | 16 | 3 | Migración opcional de progreso (Fase 5, interruptor `migracion-v1`) en PC y móvil: importación JSON aditiva (`LOG-n` y `DOCK-n`) en `/cuenta`, aviso discreto ocultable en `/inicio` y control de corte/retiro en `/admin` |
| 26 | [26-entrar-con-google](26-entrar-con-google/) | 16 | 3 | Entrar con Google (interruptor `oauth-google`) en PC y móvil: acceso y registro conservando el avance de prueba, vinculación segura con contraseña actual, `Métodos de acceso` en `/cuenta` y control en `/admin` |
| 27 | [27-niveles-con-candado](27-niveles-con-candado/) | 16 | 3 | Niveles en orden con candado (interruptor `progresion-guiada`) en PC y móvil: mapa de ruta, parte futura bloqueada, acceso directo protegido, desbloqueo, panel `/admin` por ruta y supervisión `Ver como estudiante` |
| 28 | [28-guia-y-constancias](28-guia-y-constancias/) | 16 | 3 | Guía rápida `/guia` y Constancia de ruta (interruptor `guia-y-constancias`) en PC y móvil: buscador, 7 rutas, 10 lenguajes, botón copiar accesible, constancia imprimible con folio, privacidad en `/cuenta` y estado pendiente |
| 29 | [29-entornos-reales-navegador](29-entornos-reales-navegador/) | 16 | 3 | Entornos reales en el navegador (`entorno-linux-vm` Alpine 3.21 v86 y `entorno-sql-pg` PostgreSQL 17 PGlite) en PC y móvil: vista previa admin, tarjeta de carga con `<progress>`, error recuperable, cambio a simulador ligero, detalle técnico SQL y `/admin` Motores reales |
| 30 | [30-entorno-programacion-ide](30-entorno-programacion-ide/) | 16 | 3 | Entorno de Programación: IDE moderno multi-archivo en PC y móvil (10 lenguajes, `4` motores reales, carga Pyodide `314.0.8`, registros RISC-V, tipos TypeScript `6.0.3`, diálogo nativo de restaurar y 7 teclas táctiles `≥ 44 px`) |
| 31 | [31-git-real-vm-y-github](31-git-real-vm-y-github/) | 16 | 3 | Git real en VM Alpine + vista tipo GitHub interna (`entorno-git-vm`) en PC y móvil: *bare repo* local `/srv/remotos/equipo/tienda.git`, `ttyS1`, carga/error VM, PR #14 y conflicto `GIT-10.3.2`, `<dialog>` de fusión y 8 teclas táctiles `≥ 44 px` |
| 32 | [32-desarrollo-web-y-api](32-desarrollo-web-y-api/) | 16 | 3 | Práctica web full-stack (`entorno-web`) y Cliente de API moderno (`entorno-api`) en PC y móvil: editor multiarchivo de 4 archivos (`WEB-10`), vista previa `Escritorio`/`Móvil 390 px` con tema independiente, bandeja `Consola y Red`, colección de 14 operaciones, presets de rol (`401`/`403`/`200`), RFC 9457 (`422`), cuota `429` y controles táctiles `≥ 44 px` |
| 33 | [33-docker-y-contenedores](33-docker-y-contenedores/) | 16 | 3 | `06 · Docker y Contenedores` (`entorno-docker`, 96 retos) en PC y móvil: topología SVG en `app-net`, fallo de red `bridge` + logs, modal `Hazlo con Docker real`, inspector de capas `layers[]` + `lintDockerfile()`, multi-stage + registro local y controles táctiles `≥ 44 px` |
| 34 | [34-ciberseguridad](34-ciberseguridad/) | 16 | 3 | `07 · Ciberseguridad` híbrido en PC y móvil: VM Alpine real (`SEG-3`, `11`, `19`), Python defensivo (`SEG-20`), consola SOC RFC 5737 con mapa SVG, bloqueo RoE, visor de evidencias, UFW, calculadora CVSS 3.1 y reporte Purple Team |
| 35 | [35-portafolio-publico](35-portafolio-publico/) | 16 | 3 | Perfil público y portafolio del estudiante (`/u/<alias>`, bandera `portafolio-publico`) en PC y móvil: vista pública activa e inicio sereno con radar de 7 rutas y constancias verificables, tarjeta neutral privado/inexistente, control en `/cuenta` con alias único y `<dialog>`, moderación reversible en `/admin/portafolios` y controles táctiles `≥ 44 px` |
| 36 | [36-seo-y-geo](36-seo-y-geo/) | 16 | 3 | Ruta `SEO y GEO` (buscadores e IA generativa) en PC y móvil: editor multiarchivo, inspector SERP/Open Graph, `llms.txt`/citabilidad IA (GEO), JSON-LD, rastreo/error `robots.txt`, color `--ruta-seo`, mapa `/rutas/seo`, portada `4×2`, radar octagonal (`100` niveles), `/admin` y controles táctiles `≥ 44 px` |
| 37 | [37-qa-pruebas-y-calidad](37-qa-pruebas-y-calidad/) | 38 | 6 | Ruta `09 · Pruebas y Calidad (QA)` (`entorno-qa`, `10` niveles `QA-1` a `QA-10`, `40` retos) en PC y móvil: aula con `pytest 9.2`, `coverage 7.18` (solo Python), mutación y propiedades con semilla fija `42`, estado falso verde en dos pasos, 5 estados de error, `/rutas/qa` con molde oficial, `/inicio` por rol + portada `4+4+1` y escala neutra `4×3` / radar 12, `/admin` dedicado en 2 columnas y móvil `390 px` |
| **Total** | | **601** | **132** | |

## 1. Primera propuesta (sobre la app v189)

Rediseño del lobby y del aula de la app anterior, en escritorio y móvil.

| Pantalla | Qué proponía |
|---|---|
| [Main](1-primera-propuesta/Main.png) | Lobby con menos elementos compitiendo y un solo botón principal |
| [Aula-Escritorio](1-primera-propuesta/Aula-Escritorio.png) | Aula con el objetivo legible y menos controles a la vez |
| [Movil-Lobby](1-primera-propuesta/Movil-Lobby.png) | Lobby en 390 px |
| [Movil-Aula](1-primera-propuesta/Movil-Aula.png) | Aula en 390 px: misión arriba, editor y un botón verde «Ejecutar y comprobar» |

**Decisión:** se pidió verlo en versión web (escritorio). De aquí salió el arreglo del objetivo aplastado en móvil (v189).

## 2. Propuestas visuales

| Pantalla | Qué proponía |
|---|---|
| [Sistema-Visual](2-propuestas-visuales/Sistema-Visual.png) | Primer sistema: colores, tipografía y componentes |
| [Lobby-Ruta](2-propuestas-visuales/Lobby-Ruta.png) | Lobby centrado en la ruta, con tema claro |
| [Niveles](2-propuestas-visuales/Niveles.png) | Pantalla de niveles sin el registro de cambios en bruto |
| [Radar-Simple](2-propuestas-visuales/Radar-Simple.png) | Radar sin «Probar»/«Iniciar sesión» para quien ya entró |

**Decisión:** seguir hacia una identidad visual propia antes de cerrar pantallas.

## 3. Identidad visual (isotipo y logotipo)

| Pantalla | Qué proponía |
|---|---|
| [Identidad-Actual](3-identidad/Identidad-Actual.png) | El logo de la app anterior, como punto de partida |
| [Identidad-A](3-identidad/Identidad-A.png) | **A · La ruta desde cero:** la N como camino de un nodo vacío a uno encendido |
| [Identidad-B](3-identidad/Identidad-B.png) | **B · El laboratorio** |
| [Identidad-C](3-identidad/Identidad-C.png) | **C · Siete rutas, un centro** |

**Decisión:** se eligió la **A**, recomendada porque el nodo vacío del inicio la distingue y sirve para mostrar el progreso.

## 4. v2 · Dirección de arte aplicada (la que se usa en el código)

| Pantalla | Qué decide |
|---|---|
| [Marca-v2](4-v2-direccion-de-arte/Marca-v2.png) | Isotipo A refinado, logotipo y tamaños mínimos |
| [Sistema-v2](4-v2-direccion-de-arte/Sistema-v2.png) | Colores con contraste medido (WCAG), escala tipográfica 1,25, radios y colores por ruta |
| [Lobby-v2](4-v2-direccion-de-arte/Lobby-v2.png) | Inicio: «Sigue con…» como título, camino de nodos y un solo botón principal |
| [Aula-v2](4-v2-direccion-de-arte/Aula-v2.png) | Aula: entender, ver un ejemplo, probar y saber si lo lograste |
| [Niveles-v2](4-v2-direccion-de-arte/Niveles-v2.png) | Niveles con el mismo lenguaje de nodos |
| [Movil-v2](4-v2-direccion-de-arte/Movil-v2.png) | Todo lo anterior en 390 px |

**Decisión:** aprobada como base de `nexus-labs`. Sus tokens están en `internal/web/static/css/app.css`.
Estados de progreso: nodo vacío = sin empezar, anillo con punto = en curso, lleno = completado.

## 5. Fase 1 · Cuentas e inicio personal

| Pantalla | Qué propone |
|---|---|
| [Crear cuenta](5-fase-1-cuentas/Fase1-Crear-cuenta.png) | Tres campos y un botón; a la izquierda, el camino de rutas explica qué guarda la cuenta |
| [Entrar](5-fase-1-cuentas/Fase1-Entrar.png) | Con el error de contraseña dibujado: claro, sin revelar si el correo existe; y el texto tras 5 intentos |
| [Inicio personal](5-fase-1-cuentas/Fase1-Inicio-personal.png) | Recién registrado: «Empieza con tu primer programa», nivel 1 con anillo, racha y XP en 0 |
| [Móvil](5-fase-1-cuentas/Fase1-Movil.png) | Las tres pantallas en 390 px |

Fuera de esta fase: recuperar la contraseña (necesita enviar correos, fase 1b) y entrar con Google.

**Decisión:** aprobadas las cuatro vistas por el dueño el 2026-12-10 («Procedamos con todas las vistas»).
Programadas en la rama `feat/fase-1-cuentas`. Diferencias con el mockup, a propósito:

- La cabecera conserva el botón de tema claro/oscuro, que ya existía.
- «Empezar nivel 1» se ve desactivado con la nota «El aula abre muy pronto (fase 2)» hasta que se encienda
  el interruptor `aula`; un botón activo que lleva a una página vacía confundiría al alumno.
- En móvil, la cabecera de Crear cuenta y Entrar mantiene el enlace a la otra pantalla.

## Cómo se generaron las imágenes

Se dibujó cada tablero del lienzo a 1440 px (390 px los de móvil) con Playwright, a partir de su archivo en `fuente/`.
Son fieles al contenido, pero el lienzo de Claude es la referencia si hay diferencias de detalle.

## 6. Fase 2 · Aula de Programación

El molde común de todos los cursos: a la izquierda la explicación y la tarea; a la derecha la **zona de práctica**
(aquí, el editor de Programación); abajo, «Comprobar», con XP y racha. Los textos del nivel 1 ya están
reescritos en lenguaje sencillo, sin jerga ni ciberseguridad.

| Pantalla | Qué muestra |
|---|---|
| [Escribir y ejecutar](6-fase-2-aula/Aula-Escribir.png) | Explicación con ejemplo, «Tu tarea», editor con Python/JavaScript y «Lo que muestra tu programa» |
| [Comprobar con error](6-fase-2-aula/Aula-Error.png) | El error de Python traducido a una explicación clara; la pista, solo si se pide |
| [Reto superado](6-fase-2-aula/Aula-Acierto.png) | +10 XP, la racha empieza y el botón principal pasa a «Siguiente reto» |
| [Móvil](6-fase-2-aula/Aula-Movil.png) | Pestañas «Reto» y «Código», botones abajo y fila de símbolos difíciles de teclear |

**Decisión:** aprobado por el dueño el 2026-12-10, junto con el plan de entornos aislados
([ENTORNOS.md](../ENTORNOS.md)) y la arquitectura ([ARQUITECTURA.md](../ARQUITECTURA.md)).
Se mantienen Python y JavaScript, y los textos de los niveles 1 a 8 se reescriben (el dueño revisa cada nivel).

## 7. v2.5 · Reestructura visual Web (escritorio primero)

Rediseño completo para escritorio (`1440×900`) bajo el **Molde Universal «Taller NEXUS»**: el aula deja atrás el
clon gris de Visual Studio Code y la barra lateral decorativa, adopta la paleta oficial de NEXUS LABS con bordes
accesibles para controles (`--borde-control`, contraste ≥ 3:1) y una paleta de sintaxis propia sobre `#090F1B`,
conservando al 100 % los 18 niveles y 216 retos de Programación (`LOG-1…18`), la guía en 3 pasos y el botón
«Ocultar la explicación».

| Pantalla o tablero | Qué propone |
|---|---|
| [Sistema v2.5](7-reestructura-visual/1-Sistema-v2-5.png) | Paleta oscura con WCAG medido, `--borde-control`, comparativa Tema Claro, sintaxis propia, escala 1,25, nodos y 7 rutas |
| [Inicio v2.5](7-reestructura-visual/2-Inicio-v2-5.png) | Cabecera serena con 4 enlaces, racha/XP con cifras alineadas, tarjeta Foco «Parte 1 de 6», 2 accesos y las 7 rutas |
| [Ruta y Partes v2.5](7-reestructura-visual/3-Ruta-Partes-v2-5.png) | Vista maestra-detalle de `/rutas/programacion`: 6 Partes a la izquierda, niveles de la Parte 1 a la derecha y selector Python/JavaScript |
| [Aula · Taller NEXUS](7-reestructura-visual/4-Aula-Taller-NEXUS.png) | Nuevo molde único del Aula (`LOG-1.1.1`): pasos con nodos circulares, etiqueta «Base», guía en 3 bloques, editor `#090F1B` y salida clara |
| [Aula · 4 Estados](7-reestructura-visual/5-Aula-Estados-v2-5.png) | Tablero con los 4 estados obligatorios: cargando Python, editor vacío recuperable, error pedagógico + fallo de guardado con «Reintentar» y éxito (+10 XP) |
| [Guía rápida y Docker](7-reestructura-visual/6-Guia-Rapida-y-Docker.png) | Ventana de Guía rápida (`<dialog>`) abierta sin perder el código del alumno y el mismo Molde Universal alojando Docker (`DOCK-1`) |

**Decisión:** aprobada por el dueño el 2026-12-17 («Todo está aprobado / procede con lo que tengas que programar») e implementada en Web v2.5 dentro de la rama `feat/fase-3-nucleo-y-ui-web` (`app.css`, `ruta.html`, `aula.html`, `aula.css`, `partes.html`).

## 8. v2.5 · Entornos estilo herramienta real adaptados a tu paleta

Seis maquetas de escritorio (`1440×900`) que llevan el Molde Universal «Taller NEXUS» a todas las rutas del
plan formativo. Cada entorno reproduce la ergonomía de una herramienta profesional real (sin usar marcas comerciales
en los títulos ni colores ajenos al sistema): 100 % vestido con la paleta oficial NEXUS LABS v2.5, bordes accesibles
`--borde-control`, sintaxis propia sobre `#090F1B`, un solo botón principal (`--senal`) por vista y acentos de ruta
discretos.

| Pantalla o entorno | Qué propone |
|---|---|
| [Aula · Editor de código](8-entornos-herramientas-v2-5/1-Aula-Programacion-IDE-v2-5.png) | Evolución del Aula de Programación (`LOG-1.1.1`) con barra lateral funcional, Explorador plegable (`‹`), pestaña `main.py`, selector Python/JavaScript, terminal integrada (`Salida` / `Resultado`) y barra de estado en `#182438` |
| [Cliente de API](8-entornos-herramientas-v2-5/2-Entorno-API-Cliente-v2-5.png) | Entorno de Web · Backend (`#C084FC`) con colección de rutas (`GET`, `POST`, `DELETE`), selector de método + URL, cuerpo JSON y respuesta `201 Created` con latencia y tamaño |
| [Consola SQL](8-entornos-herramientas-v2-5/3-Entorno-Datos-SQL-v2-5.png) | Entorno de Bases de datos (`#2DD4BF`) con explorador de esquema plegable (`tienda_db`), editor de consulta `JOIN` y tabla de resultados alineada sobre SQLite WASM local |
| [Taller Docker](8-entornos-herramientas-v2-5/4-Entorno-Docker-v2-5.png) | Entorno Docker (`DOCK-1`, `#818CF8`) con navegación de recursos, editor `Dockerfile` / `docker-compose.yml`, Terminal Docker y tabla viva de contenedores en el simulador en RAM |
| [Taller Git y Terminal Linux](8-entornos-herramientas-v2-5/5-Entorno-Git-y-Linux-v2-5.png) | Tablero partido: a la izquierda Taller Git (`GIT-3`, `#FB923C`) con grafo SVG de ramas y archivos preparados; a la derecha Terminal Linux (`LINUX-2`, `#A3E635`) con árbol POSIX y bash en RAM |
| [Laboratorio de Seguridad](8-entornos-herramientas-v2-5/6-Entorno-Ciberseguridad-v2-5.png) | Laboratorio Blue / Red / Purple Team (`T18`, `#FB7185`) sereno, sin neón ni clichés: fases, mapa SVG de red aislada (`192.0.2.0/24 · RFC 5737`), remediación Blue Team y terminal simulada |

**Decisión:** aprobada por el dueño el 2026-12-17. El núcleo multi-entorno y el primer entorno real adaptado (**Aula · Editor de código** en paleta v2.5 con explorador plegable) se implementaron en la rama `feat/fase-3-nucleo-y-ui-web`; el resto de entornos llegarán uno a uno en sus ramas desde P3 en adelante.

## 9. v2.5 · Ciberseguridad y Red Team (P3 — Ola 5)

Cuatro maquetas (escritorio `1440×900`, móvil `390×844` doble, 4 estados obligatorios y tema claro) que combinan la
ergonomía preferida por el dueño del laboratorio Red Team de `operacion-fortaleza` —contenedor único, barra
compacta con `Pista (0/2)`, `Ocultar Guía` y `Reiniciar`, guía plegable en 3 bloques, pestañas `Consola` /
`Kill Chain` y barra inferior móvil— con los tokens oficiales **NEXUS LABS v2.5** (`--ruta-seguridad: #FB7185` /
`#BE123C`), bordes accesibles `--borde-control`, nombres genéricos sin marcas comerciales (`Consola de Laboratorio`,
prompt `lab$`) y red aislada RFC 5737 (`192.0.2.0/24`).

| Pantalla o tablero | Qué propone |
|---|---|
| [Ruta Ciberseguridad](9-seguridad-redteam-v2-5/1-Ruta-Ciberseguridad-v2-5.png) | Vista maestra-detalle `/rutas/seguridad`: 4 Partes progresivas (Fundamentos, Blue Team, Red Team CTF `T17–T24`, Purple Team y Reporte), nodos de estado y un único botón principal `--senal` |
| [Laboratorio Red Team · Escritorio](9-seguridad-redteam-v2-5/2-Laboratorio-RedTeam-Escritorio-v2-5.png) | Contenedor unificado (`T17`): cabecera compacta, guía plegable en 3 columnas, grilla 4+8 con Objetivo / Acceso / Kill Chain / Remediación Blue Team y consola amplia `#090F1B` |
| [Laboratorio Red Team · Móvil 390 px](9-seguridad-redteam-v2-5/3-Laboratorio-RedTeam-Movil-v2-5.png) | Doble vista `390×844`: pestaña **Consola** al 100 % del ancho y pestaña **Kill Chain (1/4)**, ambas con barra inferior móvil fija (`Inicio · Rutas · Aula · Guía`) y `0px` desborde |
| [4 Estados y Tema Claro](9-seguridad-redteam-v2-5/4-Estados-y-Tema-Claro-Seguridad-v2-5.png) | Estado cargando/vacío sin saltos visuales, error fuera de alcance recuperable con pista `1/2`, éxito con reporte `.md` y vista completa en **Tema Claro v2.5** (`#F5F7FA` / `#FFFFFF` / `#BE123C`) |

**Estado:** propuesta pendiente de aprobación del dueño antes de programar la rama `feat/fase-3-entorno-seguridad`.

## 10. v2.5 · Academia general: 2 roles, Lobbies y marco unificado

Maquetas interactivas de escritorio aprobadas por el dueño para consolidar la academia general desde cero con **dos roles reales** (`Estudiante` y `Administrador`, sin rol de docente porque los retos se validan solos y las actualizaciones llegan por bandeja multi-fuente) y un marco único de aula sin controles duplicados.

| Pantalla o vista | Qué propone |
|---|---|
| [Lobby Estudiante · Oscuro](10-academia-roles-y-lobbies-v2-5/1-Lobby-Estudiante-Oscuro-v2-5.png) | Inicio del estudiante con saludo, tarjeta «Continúa donde lo dejaste», racha/XP/retos y catálogo de las 7 rutas en orden pedagógico (Programación como puerta de entrada) |
| [Lobby Estudiante · Claro (Día 1)](10-academia-roles-y-lobbies-v2-5/2-Lobby-Estudiante-Claro-Dia1-v2-5.png) | Estado inicial sin avance en tema claro oficial v2.5 |
| [Lobby Administrador · Oscuro](10-academia-roles-y-lobbies-v2-5/3-Lobby-Administrador-Oscuro-v2-5.png) | Panel `/admin` con KPIs de salud, estado de módulos e interruptores (`FLAGS`), gestión de cuentas y roles, y bandeja de actualizaciones por módulo |
| [Lobby Administrador · Claro (Al día)](10-academia-roles-y-lobbies-v2-5/4-Lobby-Administrador-Claro-v2-5.png) | Estado limpio sin revisiones pendientes en tema claro |
| [Módulo Git · Ruta](10-academia-roles-y-lobbies-v2-5/5-Modulo-Git-Ruta-v2-5.png) | Interior del módulo con acceso limpio a partes y niveles |
| [Módulo Git · Aula unificada](10-academia-roles-y-lobbies-v2-5/6-Modulo-Git-Aula-v2-5.png) | Marco unificado sin botones ni barras inferiores repetidas |
| [Módulo Git · Tema claro](10-academia-roles-y-lobbies-v2-5/7-Modulo-Git-Claro-v2-5.png) | Vista del módulo Git en tema claro oficial v2.5 |
| [Módulo Programación · Aula](10-academia-roles-y-lobbies-v2-5/8-Modulo-Programacion-Aula-v2-5.png) | Interior del módulo de Programación bajo el mismo marco unificado |
| [Módulo Ciberseguridad · Aula](10-academia-roles-y-lobbies-v2-5/9-Modulo-Ciberseguridad-Aula-v2-5.png) | Interior del módulo de Ciberseguridad bajo el mismo marco unificado |

**Fuentes HTML interactivas:** [1-Lobby-Estudiante-v2-5.html](10-academia-roles-y-lobbies-v2-5/fuente/1-Lobby-Estudiante-v2-5.html) · [2-Lobby-Administrador-v2-5.html](10-academia-roles-y-lobbies-v2-5/fuente/2-Lobby-Administrador-v2-5.html) · [3-Modulo-Interior-v2-5.html](10-academia-roles-y-lobbies-v2-5/fuente/3-Modulo-Interior-v2-5.html).

### Capturas de verificación de la implementación (Etapa 10)

Capturas reales obtenidas con Playwright tras implementar el rediseño y el botón directo **Cerrar sesión** en cabecera (PR #48):

| Captura | Resolución y tema |
|---|---|
| [Portada · Oscuro](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/1-Portada-Oscuro.png) | `1440×1604` · Escritorio oscuro (3 columnas) |
| [Inicio Estudiante · Oscuro](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/2-Inicio-Estudiante-Oscuro.png) | `1440×1793` · Escritorio oscuro |
| [Inicio Estudiante · Claro](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/3-Inicio-Estudiante-Claro.png) | `1440×1793` · Escritorio claro |
| [Inicio Estudiante · Móvil](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/4-Inicio-Estudiante-Movil.png) | `390×3323` · Móvil oscuro (`0px` desborde) |
| [Panel Admin · Oscuro](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/5-Panel-Admin-Oscuro.png) | `1440×2532` · Escritorio oscuro |
| [Panel Admin · Claro](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/6-Panel-Admin-Claro.png) | `1440×2532` · Escritorio claro |
| [Panel Admin · Móvil](10-academia-roles-y-lobbies-v2-5/capturas-implementacion/7-Panel-Admin-Movil.png) | `390×5323` · Móvil oscuro (`0px` desborde) |

**Decisión:** aprobadas por el dueño el 2026-12-23 e implementadas en la rama `feat/fase-4-base-roles-y-lobbies` (Entrega 0: base común de roles, lobbies y limpieza del marco `panel_propio`).

## 11. Aula de Python con el editor vacío

Maqueta de escritorio aprobada por el dueño el 2026-12-24: el estudiante ve solo su lenguaje, con la explicación al lado, y escribe el programa desde cero.

| Pantalla | Qué propone |
|---|---|
| [Editor vacío](11-aula-editor-vacio/1-editor-vacio.png) | `main.py` sin nada escrito y «Vaciar editor» |
| [Escribiendo](11-aula-editor-vacio/2-escribiendo.png) | El ejemplo se tapa; sugerencias de palabras (**no** se usan en el nivel 1) |
| [Error subrayado](11-aula-editor-vacio/3-error-subrayado.png) | Aviso mientras se escribe |
| [Reto aprobado](11-aula-editor-vacio/4-aprobado.png) | Variables paso a paso y revisión del código |
| [Usar mi Python](11-aula-editor-vacio/5-mi-python.png) | Escribir en VS Code o IDLE (**segunda etapa**, sin programar) |

**Decisión:** aprobada con dos ajustes: sin sugerencias de palabras en el nivel 1 y el ejemplo tapado se vuelve a ver con un clic. Se empieza por los retos Base y Caso del nivel 1 en Python; los Trampa conservan su código. Rama `feat/aula-editor-vacio-nivel-1`.

## 12. Academia clara en PC

Doce maquetas de escritorio aprobadas por el dueño el 2026-12-24. Se programan en tres entregas, solo para PC.

| Entrega | Pantallas |
|---|---|
| 1. Portada, ruta y textos | [Portada](12-academia-clara-pc/1-portada.png) · [Lenguaje](12-academia-clara-pc/2-lenguaje.png) · [Ruta](12-academia-clara-pc/8-ruta.png) · [Errores](12-academia-clara-pc/11-errores.png) · [Glosario](12-academia-clara-pc/12-glosario.png) |
| 2. Inicio, aula y cuenta | [Inicio](12-academia-clara-pc/7-inicio.png) · [Aula](12-academia-clara-pc/9-aula.png) · [Mi cuenta](12-academia-clara-pc/10-mi-cuenta.png) · [Entrar](12-academia-clara-pc/5-entrar.png) · [Recuperar](12-academia-clara-pc/6-recuperar.png) |
| 3. Prueba sin cuenta (interruptor apagado) | [Prueba](12-academia-clara-pc/3-prueba-sin-cuenta.png) · [Guardar avance](12-academia-clara-pc/4-guardar-avance.png) |

**Palabras:** Ruta, Parte, Nivel y Reto. No se usan área, curso, módulo ni taller en lo que ve el estudiante.

**Prueba sin cuenta:** con el interruptor `prueba-sin-cuenta` apagado, la portada y Entrar invitan a crear cuenta; al encenderlo ofrecen «Prueba el primer reto», como en las maquetas.

**Decisiones de la entrega 2:** recuperar la contraseña muestra un paso por pantalla (en la maqueta los tres salen juntos para verlos de una vez); el paso 2 dice «te enviamos el enlace» en vez de «ya te llegó»; y el lenguaje queda fijo «en toda la ruta».

**Segunda versión (2026-12-24):** el dueño aprobó de nuevo las maquetas 0 a 7. Cambiaron la [prueba](12-academia-clara-pc/3-prueba-sin-cuenta.png) (marco tipo Visual Studio Code) y el [inicio](12-academia-clara-pc/7-inicio.png) (rutas en tarjetas y semana). La ruta (8), el aula con cuenta (9) y el panel se aprobaron después (abajo).

**Ruta, aula y panel (2026-12-25):** el dueño aprobó también la [ruta en tarjetas](12-academia-clara-pc/8-ruta.png), el [aula con cuenta](12-academia-clara-pc/9-aula.png), el [aula de Git](12-academia-clara-pc/9c-aula-git.png) con el marco común de las 7 rutas y el [panel de administración](12-academia-clara-pc/13-admin.png). Estas cuatro imágenes son capturas de lo programado. Rama `feat/ruta-aula-panel`.

**Aprobado y sin programar:** el aula con varios archivos (ningún reto de Programación los usa todavía), la revisión automática de fuentes oficiales, encender y apagar rutas desde el panel y el registro de actividad. El panel los anuncia «En preparación», sin cifras inventadas.

**Lo que el inicio no muestra porque aún no existe:** Mi progreso, avisos, revisión y comentarios, guía para empezar, apuntes y constancias. Los nombres de las rutas son los de la portada y los XP se conservan, como pide el glosario.

## 13. Pendientes de Etapa 12 (aula multi-archivo, panel y móvil)

Cuatro vistas aprobadas por el dueño el **2026-12-25** para cerrar los pendientes anunciados como «En preparación» en la Etapa 12, verificadas en tema claro, tema oscuro y estados interactivos clave (`0` errores y `0 px` de desborde horizontal).

| Vista | Capturas (claro / oscuro / estados) | Qué propone |
|---|---|---|
| Aula multi-archivo | [Claro](13-pendientes-etapa-12/1-aula-multiarchivo-claro.png) · [Oscuro](13-pendientes-etapa-12/2-aula-multiarchivo-oscuro.png) · [Nuevo archivo y aprobado](13-pendientes-etapa-12/9-aula-multiarchivo-nuevo-y-comprobado.png) · [Solo lectura y variables](13-pendientes-etapa-12/10-aula-multiarchivo-solo-lectura.png) · [Todavía no y explorador plegado](13-pendientes-etapa-12/13-aula-multiarchivo-todavia-no.png) | Explorador lateral (`244 px`), pestañas de archivos, formulario para crear archivo nuevo, reto aprobado (`+10 XP`), modo `Solo lectura` con tabla de variables y ejecución coherente con el marco común |
| Panel `/admin`: rutas y actividad | [Claro](13-pendientes-etapa-12/3-admin-rutas-actividad-claro.png) · [Oscuro](13-pendientes-etapa-12/4-admin-rutas-actividad-oscuro.png) · [Confirmar ocultar](13-pendientes-etapa-12/11-admin-rutas-confirmar-ocultar.png) | Interruptores para encender/apagar cada una de las 7 rutas, confirmación inline antes de ocultar y registro cronológico de actividad administrativa |
| Panel `/admin`: fuentes oficiales | [Claro](13-pendientes-etapa-12/5-admin-fuentes-claro.png) · [Oscuro](13-pendientes-etapa-12/6-admin-fuentes-oscuro.png) · [Revisado e integradas](13-pendientes-etapa-12/12-admin-fuentes-revisado-integradas.png) | Bandeja de revisión automática de fuentes oficiales por ruta, aviso de sincronización completada, pestaña `Integradas` y acciones de aprobar o descartar cambios |
| Vista móvil Etapa 12 (`390 px`) | [Claro](13-pendientes-etapa-12/7-movil-etapa12-claro.png) · [Oscuro](13-pendientes-etapa-12/8-movil-etapa12-oscuro.png) | Adaptación móvil sin desborde horizontal del flujo vigente de Etapa 12 (etiqueta `Estás aquí` sin usar términos retirados) |

**Fuentes HTML interactivas:** [1-aula-multiarchivo.html](13-pendientes-etapa-12/fuente/1-aula-multiarchivo.html) · [2-admin-rutas-actividad.html](13-pendientes-etapa-12/fuente/2-admin-rutas-actividad.html) · [3-admin-fuentes.html](13-pendientes-etapa-12/fuente/3-admin-fuentes.html) · [4-movil-etapa12.html](13-pendientes-etapa-12/fuente/4-movil-etapa12.html).

**Notas para Claude Code:** mantener los tokens exactos de `internal/web/static/css/app.css`, respetar el glosario (`Ruta`, `Parte`, `Nivel`, `Reto`; cero `área`, `curso`, `módulo`, `taller`, `NEXUS Code`, `paso`) y el contenedor `hidden` con `[hidden] { display: none; }` donde haya formularios desplegables. El aula multi-archivo se activa solo en retos que definan varios archivos; hoy no hay ninguno, y el reto de la maqueta es un ejemplo situado en el nivel 18 (Proyecto final).

**Corregido en la revisión del 2026-12-25:** el aula ya no trae el reto resuelto y añade el resultado «Todavía no», «Siguiente reto» y plegar el explorador; los 12 puntos pasan a ser una barra con las 4 partes del nivel, y el marcador se desliza al superar cada reto; los niveles usan sus nombres reales; el panel recupera «Fuentes» y la lista de interruptores.

**Resuelto en Etapa 15:** el estado de fuente oficial sin respuesta con reintento manual quedó diseñado y aprobado en [15-panel-administrador/](15-panel-administrador/).

## 14. Flujo de acceso desde la portada (flujo completo)

Evolución visual aprobada por el dueño el **2026-12-25** para las 6 pantallas del recorrido de acceso (`1440×900`, con **todos** sus estados, modos y temas en claro y oscuro): Portada (`/`), Elegir lenguaje (`/empezar`), Prueba sin cuenta (`/prueba`), Crear cuenta (`/crear-cuenta`), Iniciar sesión (`/entrar`) y Recuperar contraseña (`/recuperar`).

| Pantalla | Capturas | Qué propone |
|---|---|---|
| Portada (`/`) | [Oscuro arriba](14-flujo-acceso-desde-portada/1-portada-oscuro-arriba.png) · [Claro arriba](14-flujo-acceso-desde-portada/2-portada-claro-arriba.png) · [Oscuro completa](14-flujo-acceso-desde-portada/3-portada-oscuro-completa.png) · [Claro completa](14-flujo-acceso-desde-portada/14-portada-claro-completa.png) · [Registro directo oscuro](14-flujo-acceso-desde-portada/15-portada-oscuro-registro-directo.png) · [Registro directo claro](14-flujo-acceso-desde-portada/16-portada-claro-registro-directo.png) | Mini-aula interactiva en español (`Python | JavaScript`, barra corta de 3 posiciones que se desliza al pulsar `▶ Probar aquí` con `✓ ¡Reto superado! +10 XP`), un solo botón `--senal` arriba del pliegue, las 7 rutas reales como `Disponible` y ambos modos (`Prueba sin cuenta | Registro directo`) |
| Elegir lenguaje (`/empezar`) | [Oscuro Python](14-flujo-acceso-desde-portada/4-lenguaje-oscuro-python.png) · [Oscuro JS](14-flujo-acceso-desde-portada/5-lenguaje-oscuro-js.png) · [Claro Python](14-flujo-acceso-desde-portada/6-lenguaje-claro-python.png) · [Claro JS](14-flujo-acceso-desde-portada/17-lenguaje-claro-js.png) · [Registro oscuro](14-flujo-acceso-desde-portada/18-lenguaje-oscuro-registro.png) | Tarjetas seleccionables tipo radio con el mismo programa real de 2 líneas (`main.py` vs `app.js`), píldora `Recomendado desde cero` en Python y un único botón principal `--senal` dinámico en ambos modos |
| Prueba sin cuenta (`/prueba`) | [Oscuro vacío](14-flujo-acceso-desde-portada/26-prueba-oscuro-vacio.png) · [Claro vacío](14-flujo-acceso-desde-portada/27-prueba-claro-vacio.png) · [Escribiendo](14-flujo-acceso-desde-portada/28-prueba-oscuro-escribiendo.png) · [Error + pista oscuro](14-flujo-acceso-desde-portada/29-prueba-oscuro-error-pista.png) · [Error + pista claro](14-flujo-acceso-desde-portada/30-prueba-claro-error-pista.png) · [Aprobado](14-flujo-acceso-desde-portada/31-prueba-oscuro-aprobado.png) · [Variables claro](14-flujo-acceso-desde-portada/32-prueba-claro-variables.png) · [Nivel 1 completo oscuro](14-flujo-acceso-desde-portada/33-prueba-oscuro-nivel1-completo.png) · [Nivel 1 completo claro](14-flujo-acceso-desde-portada/34-prueba-claro-nivel1-completo.png) · [Guía rápida](14-flujo-acceso-desde-portada/35-prueba-oscuro-guia-rapida.png) | Barra de avance completa con los 4 nombres reales de `LOG-1`, `Crear cuenta` secundario y un único botón `--senal` (`Comprobar` → `Siguiente reto →` → `Guardar mis 12 retos →`), riela y plegar explorador (`‹`) funcionales, `py` en `#9a3412` en claro (`6,02:1`), `Variables` vacía antes de ejecutar, `¡Reto superado! +10 XP`, ejemplo tapado a 1 clic, error pedagógico + pista, diálogo `Guía rápida` y `Nivel 1 completo` mostrando el reto 12 («Calificaciones del colegio») |
| Crear cuenta (`/crear-cuenta`) | [Oscuro con avance](14-flujo-acceso-desde-portada/36-crear-cuenta-oscuro-prueba.png) · [Claro con avance](14-flujo-acceso-desde-portada/37-crear-cuenta-claro-prueba.png) · [Nivel 1 completo oscuro](14-flujo-acceso-desde-portada/38-crear-cuenta-oscuro-nivel1-completo.png) · [Nivel 1 completo claro](14-flujo-acceso-desde-portada/39-crear-cuenta-claro-nivel1-completo.png) · [Registro directo oscuro](14-flujo-acceso-desde-portada/40-crear-cuenta-oscuro-directo.png) · [Registro directo claro](14-flujo-acceso-desde-portada/41-crear-cuenta-claro-directo.png) · [Correo ya usado oscuro](14-flujo-acceso-desde-portada/42-crear-cuenta-oscuro-error.png) · [Correo ya usado claro](14-flujo-acceso-desde-portada/43-crear-cuenta-claro-error.png) | 4 escenarios (`Con avance 3/12`, `Nivel 1 completo 12/12`, `Registro directo` sin cifras inventadas y `Correo ya usado` con enlace directo a `/entrar`), barra de avance compacta sin nombres ni enlaces, botón `Mostrar / Ocultar` y regla de 10 caracteres en vivo, un único botón principal `--senal` por estado y solo el lenguaje elegido al venir de prueba |
| Iniciar sesión (`/entrar`) | [Oscuro normal](14-flujo-acceso-desde-portada/7-entrar-oscuro-normal.png) · [Oscuro error + prueba](14-flujo-acceso-desde-portada/8-entrar-oscuro-error.png) · [Oscuro bloqueo 15 min](14-flujo-acceso-desde-portada/9-entrar-oscuro-bloqueo.png) · [Claro normal](14-flujo-acceso-desde-portada/10-entrar-claro-normal.png) · [Claro error + prueba](14-flujo-acceso-desde-portada/19-entrar-claro-error.png) · [Claro bloqueo 15 min](14-flujo-acceso-desde-portada/20-entrar-claro-bloqueo.png) | Estados normal, error de acceso y bloqueo temporal de 15 min en oscuro y claro; botón `Mostrar / Ocultar`, `¿Olvidaste tu contraseña?` junto a la etiqueta y tarjeta de avance de prueba con barra de avance compacta (`data-avance="3"`, sin nombres ni enlaces) y solo el lenguaje elegido |
| Recuperar contraseña (`/recuperar`) | [1 · Pedir (oscuro)](14-flujo-acceso-desde-portada/11-recuperar-oscuro-pedir.png) · [1 · Pedir (claro)](14-flujo-acceso-desde-portada/21-recuperar-claro-pedir.png) · [2 · Enviado (oscuro)](14-flujo-acceso-desde-portada/12-recuperar-oscuro-enviado.png) · [2 · Enviado (claro)](14-flujo-acceso-desde-portada/22-recuperar-claro-enviado.png) · [3 · Nueva (oscuro)](14-flujo-acceso-desde-portada/23-recuperar-oscuro-nueva.png) · [3 · Nueva (claro)](14-flujo-acceso-desde-portada/13-recuperar-claro-nueva.png) · [Vencido (oscuro)](14-flujo-acceso-desde-portada/24-recuperar-oscuro-expirado.png) · [Vencido (claro)](14-flujo-acceso-desde-portada/25-recuperar-claro-expirado.png) | Una sola tarjeta enfocada por pantalla con progreso de 3 tramos sin términos retirados, correo enmascarado (`a•••@ejemplo.com`), validación en vivo de contraseña y vista `Enlace vencido` en oscuro y claro |

**Fuentes HTML interactivas:** [1-portada.html](14-flujo-acceso-desde-portada/fuente/1-portada.html) · [2-lenguaje.html](14-flujo-acceso-desde-portada/fuente/2-lenguaje.html) · [3-entrar.html](14-flujo-acceso-desde-portada/fuente/3-entrar.html) · [4-recuperar.html](14-flujo-acceso-desde-portada/fuente/4-recuperar.html) · [5-prueba.html](14-flujo-acceso-desde-portada/fuente/5-prueba.html) · [6-crear-cuenta.html](14-flujo-acceso-desde-portada/fuente/6-crear-cuenta.html).

**Corregido en la revisión del 2026-12-25:** Recuperar no afirma que la cuenta exista y Elegir lenguaje no manda a «Mi cuenta» a quien no tiene cuenta. Además, en respuesta al encargo del PR #87 (`docs/sesiones/2026-12-25-barra-de-avance-etapa-14.md`), se reemplazaron los puntos por la barra de avance deslizante en `1-portada.html`, `3-entrar.html`, `5-prueba.html` y `6-crear-cuenta.html`, se aplicaron las 6 correcciones en `5-prueba.html` (reto 12 «Calificaciones del colegio» en `Nivel 1 completo`, riela y plegar explorador interactivos, `Variables` vacía antes de ejecutar, `¡Reto superado! +10 XP`, contraste `#9a3412` en `py` claro y `@font-face` locales en los cuatro archivos) y se regeneraron las `30` capturas PNG.

**Versión móvil (`390 px`):** resuelta y aprobada en [Etapa 18 (`18-flujo-acceso-movil/`)](18-flujo-acceso-movil/).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** la barrita superior de los HTML de `fuente/` existe solo para alternar estados dentro de la maqueta (`Prueba sin cuenta | Registro directo`, `Normal | Error de acceso | Bloqueo 15 min`, vistas de recuperación, estados de `/prueba`, estados de `/crear-cuenta`) y **no** forma parte de la interfaz de producción.
- **Reglas obligatorias:** mantener glosario estricto (`Ruta`, `Parte`, `Nivel`, `Reto`; cero `área`, `curso`, `módulo`, `taller`, `NEXUS Code`, `paso`), tokens exactos de `internal/web/static/css/app.css`, un único botón `--senal` por pantalla, compatibilidad con el interruptor `prueba-sin-cuenta`, botón `Mostrar/Ocultar` en contraseñas, y recuperación en una sola tarjeta por pantalla (incluyendo estado `Enlace vencido`).

## 15. Panel administrador (flujo completo en PC y móvil)

Paquete visual completo aprobado por el dueño el **2026-12-25** (`1440 px` en escritorio y `390 px` en móvil, en tema oscuro y claro, con `0` errores y `0 px` de desborde horizontal). Cierra el pendiente de Etapa 13 («qué se ve cuando una fuente oficial no responde») y alinea el panel con las 7 rutas reales (Programación con **19 niveles**) y los **13 `FLAGS`** de `internal/flags/flags.go`.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Resumen, rutas y salud (`/admin`) | [Normal oscuro](15-panel-administrador/1-admin-resumen-oscuro.png) · [Normal claro](15-panel-administrador/2-admin-resumen-claro.png) · [Ocultar + FLAGS oscuro](15-panel-administrador/3-admin-ocultar-flags-oscuro.png) · [Ocultar + FLAGS claro](15-panel-administrador/4-admin-ocultar-flags-claro.png) · [Alerta operativa oscuro](15-panel-administrador/5-admin-alerta-operativa-oscuro.png) · [Alerta operativa claro](15-panel-administrador/6-admin-alerta-operativa-claro.png) | 4 KPIs, las 7 rutas reales con interruptores y confirmación en línea antes de ocultar (`7 de 7` → `6 de 7`), acordeón de solo lectura con los 13 `FLAGS` reales (`radar` apagado) y alerta operativa de PostgreSQL con `Reintentar conexión` alineado a la derecha |
| Fuentes oficiales (`/admin/fuentes`) | [Pendientes oscuro](15-panel-administrador/7-admin-fuentes-pendientes-oscuro.png) · [Pendientes claro](15-panel-administrador/8-admin-fuentes-pendientes-claro.png) · [Sin respuesta oscuro](15-panel-administrador/9-admin-fuentes-sin-respuesta-oscuro.png) · [Sin respuesta claro](15-panel-administrador/10-admin-fuentes-sin-respuesta-claro.png) · [Al día oscuro](15-panel-administrador/11-admin-fuentes-al-dia-oscuro.png) · [Al día claro](15-panel-administrador/12-admin-fuentes-al-dia-claro.png) · [Integradas oscuro](15-panel-administrador/13-admin-fuentes-integradas-oscuro.png) · [Integradas claro](15-panel-administrador/14-admin-fuentes-integradas-claro.png) | Pestañas `Pendientes`, `Integradas` y `Descartadas`, comparativa lado a lado, aviso de revisión completada y resolución del estado de fuente sin respuesta (`man7.org/linux/man-pages`) con banner superior `Reintentar Linux` y tarjeta de ruta con `Reintentar` interactivo |
| Cuentas, roles y actividad (`/admin/cuentas`) | [Confirmar rol oscuro](15-panel-administrador/15-admin-cuentas-confirmar-oscuro.png) · [Confirmar rol claro](15-panel-administrador/16-admin-cuentas-confirmar-claro.png) · [Último admin oscuro](15-panel-administrador/17-admin-cuentas-ultimo-admin-oscuro.png) · [Último admin claro](15-panel-administrador/18-admin-cuentas-ultimo-admin-claro.png) · [Actualizado oscuro](15-panel-administrador/19-admin-cuentas-actualizado-oscuro.png) · [Actualizado claro](15-panel-administrador/20-admin-cuentas-actualizado-claro.png) · [Búsqueda vacía oscuro](15-panel-administrador/21-admin-cuentas-vacio-oscuro.png) · [Búsqueda vacía claro](15-panel-administrador/22-admin-cuentas-vacio-claro.png) | Buscador y filtros por rol, truncado limpio con elipsis para correos largos, confirmación en línea antes de cambiar rol, protección `Último admin` con mensaje de error, aviso de éxito y registro de actividad filtrable |
| `403 Sin permiso` y móvil (`390 px`) | [403 oscuro](15-panel-administrador/23-admin-403-oscuro.png) · [403 claro](15-panel-administrador/24-admin-403-claro.png) · [Móvil oscuro](15-panel-administrador/25-admin-movil-oscuro.png) · [Móvil claro](15-panel-administrador/26-admin-movil-claro.png) | Vista `403` fiel a `prohibido.html` con cabecera de estudiante (sin botón `Panel admin`) y versión móvil vertical (`390 px`) sin desbordamiento |

**Fuentes HTML interactivas:** [1-admin-resumen-rutas.html](15-panel-administrador/fuente/1-admin-resumen-rutas.html) · [2-admin-fuentes.html](15-panel-administrador/fuente/2-admin-fuentes.html) · [3-admin-cuentas-actividad.html](15-panel-administrador/fuente/3-admin-cuentas-actividad.html) · [4-admin-403-movil.html](15-panel-administrador/fuente/4-admin-403-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo sirve para alternar estados dentro de la maqueta.
- **Fuentes y tokens:** las fuentes locales apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`) y las píldoras en tema claro cumplen WCAG AA (`≥ 4.90:1`).
- **Reglas obligatorias:** Programación con **19 niveles**, los **13 `FLAGS`** en solo lectura, botón `Reintentar` tanto en la alerta de PostgreSQL como en la fuente oficial sin respuesta, truncado con elipsis en correos largos, protección `Último admin`, vista `403` con cabecera Estudiante, móvil `390 px` sin desborde y glosario estricto (`Ruta`, `Parte`, `Nivel`, `Reto`; cero `área`, `curso`, `módulo`, `taller`, `NEXUS Code`, `docente`).

## 16. Estudiante (flujo completo en PC y móvil)

Paquete visual completo aprobado por el dueño el **2026-12-25** (`1440 px` en escritorio y `390 px` en móvil, en tema oscuro y claro, con `0` errores y `0 px` de desborde horizontal). Alinea todo el recorrido del estudiante con `origin/develop` (`3902e16`): **19 niveles / 6 partes / 228 retos** en Programación (incluyendo `LOG-19`), cabecera real de `layout.html` sin bloques ficticios y barra de avance deslizante en el aula con cuenta.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Inicio (`/inicio`) | [En curso oscuro](16-estudiante/1-inicio-en-curso-oscuro.png) · [En curso claro](16-estudiante/2-inicio-en-curso-claro.png) · [Día 1 oscuro](16-estudiante/3-inicio-dia1-oscuro.png) · [Día 1 claro](16-estudiante/4-inicio-dia1-claro.png) · [Terminada y vacía oscuro](16-estudiante/5-inicio-terminado-vacio-oscuro.png) · [Terminada y vacía claro](16-estudiante/6-inicio-terminado-vacio-claro.png) | Cabecera real (`Inicio` y `Rutas`, sin `Mi progreso` ni avisos), marcador de 4 métricas, foco de Parte 1, las 7 rutas reales con filtros y buscador, `Meta semanal` interactiva y `Actividad y seguimiento` |
| Ruta en tarjetas (`/rutas/programacion`) | [Parte 1 oscuro](16-estudiante/7-ruta-parte1-oscuro.png) · [Parte 1 claro](16-estudiante/8-ruta-parte1-claro.png) · [Parte 3 LOG-19 oscuro](16-estudiante/9-ruta-parte3-log19-oscuro.png) · [Parte 3 LOG-19 claro](16-estudiante/10-ruta-parte3-log19-claro.png) · [Próximamente oscuro](16-estudiante/11-ruta-proximamente-oscuro.png) · [Próximamente claro](16-estudiante/12-ruta-proximamente-claro.png) | Selector interactivo de las 6 partes reales, los **19 niveles / 228 retos**, destacado de `Nivel 10 · Listas y diccionarios a fondo` (`LOG-19`) y estado `Próximamente` fiel a `ruta.html` |
| Aula con cuenta (`/aula/programacion`) | [Escribiendo oscuro](16-estudiante/13-aula-escribiendo-oscuro.png) · [Escribiendo claro](16-estudiante/14-aula-escribiendo-claro.png) · [Error + guardado oscuro](16-estudiante/15-aula-error-guardado-oscuro.png) · [Error + guardado claro](16-estudiante/16-aula-error-guardado-claro.png) · [Aprobado oscuro](16-estudiante/17-aula-aprobado-oscuro.png) · [Aprobado claro](16-estudiante/18-aula-aprobado-claro.png) · [Mantenimiento oscuro](16-estudiante/19-aula-mantenimiento-oscuro.png) · [Mantenimiento claro](16-estudiante/20-aula-mantenimiento-claro.png) | Reto real `LOG-2.1.1` («Repetir sin copiar y pegar») con barra de avance deslizante de Etapa 14, `range(1, 6)` en una línea, `Variables` vacía antes de ejecutar, aviso recuperable de guardado, `Paso a paso` y `Revisión de tu código` completos sin recortes (`368 px`), riela y explorador plegable, `Guía rápida` y estado de mantenimiento |
| Mi cuenta (`/cuenta`) | [Lenguaje fijo oscuro](16-estudiante/21-cuenta-activa-oscuro.png) · [Lenguaje fijo claro](16-estudiante/22-cuenta-activa-claro.png) · [Cambiar lenguaje oscuro](16-estudiante/23-cuenta-cambiar-lenguaje-oscuro.png) · [Cambiar lenguaje claro](16-estudiante/24-cuenta-cambiar-lenguaje-claro.png) · [Clave estado oscuro](16-estudiante/25-cuenta-clave-estado-oscuro.png) · [Clave estado claro](16-estudiante/26-cuenta-clave-estado-claro.png) | 4 bloques fieles a `cuenta.html`, `Mostrar/Ocultar` y regla de 10 caracteres en vivo, cambio de nombre desplegable, lenguaje fijo o cambiable antes del primer reto y cierre de sesión |
| `404`/`500` y móvil (`390 px`) | [404 oscuro](16-estudiante/27-error-404-oscuro.png) · [404 claro](16-estudiante/28-error-404-claro.png) · [500 oscuro](16-estudiante/29-error-500-oscuro.png) · [500 claro](16-estudiante/30-error-500-claro.png) · [Inicio móvil oscuro](16-estudiante/31-estudiante-inicio-movil-oscuro.png) · [Inicio móvil claro](16-estudiante/32-estudiante-inicio-movil-claro.png) · [Aula móvil oscuro](16-estudiante/33-estudiante-aula-movil-oscuro.png) · [Aula móvil claro](16-estudiante/34-estudiante-aula-movil-claro.png) | Pantallas serenas `404` y `500` en `1440×900`, Inicio móvil (círculos `34×34 px` en `Meta semanal`) y Aula móvil (`Reto | Código`, `Tu tarea` plegable y símbolos rápidos) en `390 px` |

**Fuentes HTML interactivas:** [1-estudiante-inicio.html](16-estudiante/fuente/1-estudiante-inicio.html) · [2-estudiante-ruta.html](16-estudiante/fuente/2-estudiante-ruta.html) · [3-estudiante-aula.html](16-estudiante/fuente/3-estudiante-aula.html) · [4-estudiante-cuenta.html](16-estudiante/fuente/4-estudiante-cuenta.html) · [5-estudiante-errores-movil.html](16-estudiante/fuente/5-estudiante-errores-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo sirve para alternar estados dentro de la maqueta.
- **Fuentes y contraste:** las fuentes locales apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`) y en tema claro todas las píldoras y `.ico-py` cumplen WCAG AA (`≥ 5.13:1`).
- **Reglas obligatorias:** sin bloques ficticios en `/inicio` (ni `Mi progreso` ni campana de avisos), currículo real de **19 niveles / 6 partes / 228 retos** con `LOG-19`, barra de avance deslizante en `/aula` con cuenta, `Paso a paso` y `Revisión de tu código` sin recortes, `Mostrar/Ocultar` + regla de 10 caracteres en `/cuenta`, error `500` sereno, móvil `390 px` con círculos `34×34 px` y pestañas `Reto | Código`, y glosario estricto (`Ruta`, `Parte`, `Nivel`, `Reto`; cero `área`, `curso`, `módulo`, `taller`, `NEXUS Code`, `docente`).

## 17. Panel administrador: módulos y sus lenguajes (PC y móvil)

Actualización de la vista «Resumen y rutas» de la Etapa 15 aprobada por el dueño el **2026-12-25** (`1440 px` en PC y `390 px` en móvil, en tema oscuro y claro, con `0` errores y `0 px` de desborde horizontal). Implementa los 7 puntos de [panel-modulos-y-lenguajes.md](../requerimientos/panel-modulos-y-lenguajes.md) usando una lista vertical dinámica que ya soporta los **6 lenguajes vigentes en `develop`** (`py`, `js`, `cob`, `asm`, `c` y `lua` tras el PR #109) y escala sin rediseñar si se añaden más.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| PC `1440 px` (`/admin`) | [Cerrado 5/5 oscuro](17-panel-modulos-y-lenguajes/1-pc-cerrado-5-oscuro.png) · [Cerrado 5/5 claro](17-panel-modulos-y-lenguajes/2-pc-cerrado-5-claro.png) · [Abierto 5 oscuro](17-panel-modulos-y-lenguajes/3-pc-abierto-5-oscuro.png) · [Abierto 5 claro](17-panel-modulos-y-lenguajes/4-pc-abierto-5-claro.png) · [Abierto 6 con Lua oscuro](17-panel-modulos-y-lenguajes/5-pc-abierto-6-oscuro.png) · [Abierto 6 con Lua claro](17-panel-modulos-y-lenguajes/6-pc-abierto-6-claro.png) · [Confirmar COBOL oscuro](17-panel-modulos-y-lenguajes/7-pc-confirmar-lenguaje-oscuro.png) · [Confirmar COBOL claro](17-panel-modulos-y-lenguajes/8-pc-confirmar-lenguaje-claro.png) · [Confirmar módulo oscuro](17-panel-modulos-y-lenguajes/9-pc-confirmar-modulo-oscuro.png) · [Confirmar módulo claro](17-panel-modulos-y-lenguajes/10-pc-confirmar-modulo-claro.png) · [Módulo en pausa oscuro](17-panel-modulos-y-lenguajes/11-pc-modulo-pausa-oscuro.png) · [Módulo en pausa claro](17-panel-modulos-y-lenguajes/12-pc-modulo-pausa-claro.png) · [Último activo oscuro](17-panel-modulos-y-lenguajes/13-pc-ultimo-activo-oscuro.png) · [Último activo claro](17-panel-modulos-y-lenguajes/14-pc-ultimo-activo-claro.png) · [BD sin respuesta oscuro](17-panel-modulos-y-lenguajes/15-pc-db-sin-respuesta-oscuro.png) · [BD sin respuesta claro](17-panel-modulos-y-lenguajes/16-pc-db-sin-respuesta-claro.png) | Fila `01 Programación` sin interruptor en la cabecera cerrada (solo `Ver lenguajes ▾`), interruptor superior `Módulo completo`, lista dinámica de lenguajes (`Python`, `JavaScript`, `COBOL`, `Ensamblador con lenguaje máquina`, `C` y `Lua` recién agregado y desactivado por defecto), confirmación inline, pausa que conserva estados previos, bloqueo del último lenguaje activo, bloqueo total con `Reintentar conexión` cuando cae PostgreSQL y registro de actividad en vivo |
| Móvil `390 px` (`/admin`) | [Cerrado 5/5 oscuro](17-panel-modulos-y-lenguajes/17-movil-cerrado-5-oscuro.png) · [Cerrado 5/5 claro](17-panel-modulos-y-lenguajes/18-movil-cerrado-5-claro.png) · [Abierto 6 con Lua oscuro](17-panel-modulos-y-lenguajes/19-movil-abierto-6-oscuro.png) · [Abierto 6 con Lua claro](17-panel-modulos-y-lenguajes/20-movil-abierto-6-claro.png) · [Confirmar COBOL oscuro](17-panel-modulos-y-lenguajes/21-movil-confirmar-lenguaje-oscuro.png) · [Confirmar COBOL claro](17-panel-modulos-y-lenguajes/22-movil-confirmar-lenguaje-claro.png) · [Módulo en pausa oscuro](17-panel-modulos-y-lenguajes/23-movil-modulo-pausa-oscuro.png) · [Módulo en pausa claro](17-panel-modulos-y-lenguajes/24-movil-modulo-pausa-claro.png) · [Último activo oscuro](17-panel-modulos-y-lenguajes/25-movil-ultimo-activo-oscuro.png) · [Último activo claro](17-panel-modulos-y-lenguajes/26-movil-ultimo-activo-claro.png) · [BD sin respuesta oscuro](17-panel-modulos-y-lenguajes/27-movil-db-sin-respuesta-oscuro.png) · [BD sin respuesta claro](17-panel-modulos-y-lenguajes/28-movil-db-sin-respuesta-claro.png) | Adaptación táctil a `390 px` (verificada también en `360 px` sin desborde): KPIs 2×2, nombres largos como «Ensamblador con lenguaje máquina» con salto de línea limpio, píldoras bajo el nombre, interruptores siempre alineados a la derecha, confirmaciones inline a ancho completo y `Actividad reciente` |

**Fuentes HTML interactivas:** [1-admin-modulos-lenguajes-pc.html](17-panel-modulos-y-lenguajes/fuente/1-admin-modulos-lenguajes-pc.html) · [2-admin-modulos-lenguajes-movil.html](17-panel-modulos-y-lenguajes/fuente/2-admin-modulos-lenguajes-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo sirve para alternar estados dentro de la maqueta.
- **Fuentes y contraste:** las fuentes locales apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`) y todos los componentes cumplen WCAG AA (`≥ 5.05:1` en claro y `≥ 6.59:1` en oscuro; distintivos `.lang-cod` en `15.24:1` claro y `13.21:1` oscuro).
- **7 requisitos cubiertos:** (1) módulo cerrado con conteo de activos sin apagarse de golpe; (2) módulo abierto con interruptor global y fila por lenguaje; (3) confirmación inline antes de desactivar lenguaje, módulo o ruta; (4) módulo desactivado con lenguajes en pausa conservando su estado individual al reactivarse; (5) último lenguaje activo bloqueado explicando el uso de `Módulo completo`; (6) bloqueo total con alerta y botón `Reintentar conexión` si PostgreSQL no responde; (7) PC `1440 px` y móvil `390 px` en claro y oscuro. Las rutas `02`–`07` mantienen un solo interruptor.
- **Datos actuales en `develop`:** la captura de 6 lenguajes ya incluye `Lua` (`lua`, ahora con su nivel real `LUA-1` tras el PR #109). En la implementación real la lista debe leerse dinámicamente del catálogo para que aparezca cualquier lenguaje nuevo sin rediseñar la pantalla.
- **4 reglas de comportamiento confirmadas por el dueño (2026-12-25):**
  1. Desactivar un lenguaje lo oculta de la portada, «¿Con qué lenguaje quieres aprender?» (`/empezar`) y Mi cuenta (`/cuenta`).
  2. **Nadie pierde su avance:** quien estaba aprendiendo ese lenguaje escoge otro mientras tanto y retoma donde iba si se vuelve a activar.
  3. Todo lenguaje recién agregado llega **desactivado** hasta que el administrador lo active.
  4. Cada cambio en módulos, lenguajes o rutas queda guardado en el registro de actividad (**quién, qué y cuándo**).

## 18. Flujo de acceso móvil (`390 px`)

Paquete visual móvil completo aprobado por el dueño el **2026-12-25** (`390 px`, verificado también en `360 px` sin desbordamiento horizontal, en tema oscuro y claro, con `0` errores). Cierra la versión móvil pendiente de la Etapa 14, alinea los textos con el PR #111 (sin prometer «30 segundos») e incorpora los **7 lenguajes vigentes en `develop`** (`Python`, `JavaScript`, `COBOL`, `Ensamblador`, `C`, `Lua` y `Prolog`).

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Portada (`/`) y Elegir lenguaje (`/empezar`) | [Portada prueba oscuro](18-flujo-acceso-movil/1-portada-prueba-movil-oscuro.png) · [Portada prueba claro](18-flujo-acceso-movil/2-portada-prueba-movil-claro.png) · [Portada registro oscuro](18-flujo-acceso-movil/3-portada-registro-movil-oscuro.png) · [Portada registro claro](18-flujo-acceso-movil/4-portada-registro-movil-claro.png) · [Lenguaje Py 7 langs oscuro](18-flujo-acceso-movil/5-lenguaje-py-7langs-movil-oscuro.png) · [Lenguaje Py 7 langs claro](18-flujo-acceso-movil/6-lenguaje-py-7langs-movil-claro.png) · [Lenguaje Prolog reg. oscuro](18-flujo-acceso-movil/7-lenguaje-prolog-reg-movil-oscuro.png) · [Lenguaje Prolog reg. claro](18-flujo-acceso-movil/8-lenguaje-prolog-reg-movil-claro.png) | Portada con mini-aula deslizante (`#ma-avance` + `▶ Probar aquí`), lista vertical compacta de los 7 lenguajes, las 7 rutas y preguntas frecuentes; `/empezar` en **2 grupos** con **acordeón de radio** escalable a 10+ lenguajes |
| Prueba sin cuenta (`/prueba`) | [Reto oscuro](18-flujo-acceso-movil/9-prueba-reto-movil-oscuro.png) · [Reto claro](18-flujo-acceso-movil/10-prueba-reto-movil-claro.png) · [Editor vacío oscuro](18-flujo-acceso-movil/11-prueba-vacio-movil-oscuro.png) · [Editor vacío claro](18-flujo-acceso-movil/12-prueba-vacio-movil-claro.png) · [Error + pista oscuro](18-flujo-acceso-movil/13-prueba-error-pista-movil-oscuro.png) · [Error + pista claro](18-flujo-acceso-movil/14-prueba-error-pista-movil-claro.png) · [Nivel 1 completo oscuro](18-flujo-acceso-movil/15-prueba-nivel1-completo-movil-oscuro.png) · [Nivel 1 completo claro](18-flujo-acceso-movil/16-prueba-nivel1-completo-movil-claro.png) | Barra de avance deslizante de 12 puntos con etiqueta de la parte activa debajo, pestañas `Reto | Código`, `Guía rápida` en `<dialog>`, `Variables` vacía antes de ejecutar, símbolos rápidos y cierre real con `LOG-1.4.3` («Calificaciones del colegio») |
| Crear cuenta (`/crear-cuenta`) y Entrar (`/entrar`) | [Crear 3/12 oscuro](18-flujo-acceso-movil/17-crear-cuenta-avance-movil-oscuro.png) · [Crear 3/12 claro](18-flujo-acceso-movil/18-crear-cuenta-avance-movil-claro.png) · [Correo usado oscuro](18-flujo-acceso-movil/19-crear-cuenta-correo-usado-movil-oscuro.png) · [Correo usado claro](18-flujo-acceso-movil/20-crear-cuenta-correo-usado-movil-claro.png) · [Entrar prueba oscuro](18-flujo-acceso-movil/21-entrar-prueba-movil-oscuro.png) · [Entrar prueba claro](18-flujo-acceso-movil/22-entrar-prueba-movil-claro.png) · [Bloqueo 15 min oscuro](18-flujo-acceso-movil/23-entrar-bloqueo-movil-oscuro.png) · [Bloqueo 15 min claro](18-flujo-acceso-movil/24-entrar-bloqueo-movil-claro.png) | Tarjeta única con resumen compacto `.avance-mini` al llegar desde `/prueba`, `Mostrar/Ocultar` y regla de 10 caracteres en vivo, aviso de correo ya usado con `Entrar con este correo →`, enlace `¿Olvidaste tu contraseña?` y bloqueo temporal (`15 min`) |
| Recuperar contraseña (`/recuperar`) | [Pedir oscuro](18-flujo-acceso-movil/25-recuperar-pedir-movil-oscuro.png) · [Pedir claro](18-flujo-acceso-movil/26-recuperar-pedir-movil-claro.png) · [Enviado oscuro](18-flujo-acceso-movil/27-recuperar-enviado-movil-oscuro.png) · [Enviado claro](18-flujo-acceso-movil/28-recuperar-enviado-movil-claro.png) · [Nueva clave oscuro](18-flujo-acceso-movil/29-recuperar-nueva-movil-oscuro.png) · [Nueva clave claro](18-flujo-acceso-movil/30-recuperar-nueva-movil-claro.png) · [Vencido oscuro](18-flujo-acceso-movil/31-recuperar-vencido-movil-oscuro.png) · [Vencido claro](18-flujo-acceso-movil/32-recuperar-vencido-movil-claro.png) | Indicador visual de 3 tramos sin menciones a «paso» o «pasos», correo enmascarado (`a•••@ejemplo.com`), `Mostrar/Ocultar` + regla de 10 caracteres en nueva clave y estado de enlace vencido |

**Fuentes HTML interactivas:** [1-portada-lenguaje-movil.html](18-flujo-acceso-movil/fuente/1-portada-lenguaje-movil.html) · [2-prueba-movil.html](18-flujo-acceso-movil/fuente/2-prueba-movil.html) · [3-crear-entrar-movil.html](18-flujo-acceso-movil/fuente/3-crear-entrar-movil.html) · [4-recuperar-movil.html](18-flujo-acceso-movil/fuente/4-recuperar-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo sirve para alternar estados dentro de la maqueta.
- **Fuentes y contraste:** las fuentes locales apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`) y en tema claro todos los componentes cumplen WCAG AA (`≥ 5.13:1`; distintivos `.lang-ico` en `15.24:1` claro y `13.21:1` oscuro).
- **Portada móvil:** kicker `Academia desde cero · Gratis` sin prometer «30 segundos» (alineado al PR #111), y lista vertical compacta con los 7 lenguajes (escalable a 10+ sin filas cojas).
- **`/empezar` móvil:** **2 grupos** (*19 niveles compartidos* vs *lenguajes con niveles propios*) con **acordeón de radio** (solo la tarjeta seleccionada despliega código y salida; las demás quedan compactas para evitar un muro infinito al crecer a Forth, Fortran y TypeScript).
- **`/prueba` móvil:** barra de avance deslizante de 12 puntos con parte activa debajo, `Reto | Código`, `Variables` vacía antes de ejecutar, `Guía rápida` en `<dialog>` y cierre real con `LOG-1.4.3`.
- **`/crear-cuenta`, `/entrar` y `/recuperar` móvil:** resumen `.avance-mini`, `Mostrar/Ocultar` + regla de 10 caracteres en vivo, correo ya usado, bloqueo `15 min` y recuperación en 3 tramos con **cero menciones** a «paso» o «pasos».

## 19. Escala de lenguajes en PC (`1440 px`)

Paquete visual de PC aprobado por el dueño el **2026-12-25** (`1440 px`, verificado también en `1280 px` sin desbordamiento horizontal, en tema oscuro y claro, con `0` errores). Adapta las 3 vistas afectadas por el paso de 2 → **7** → **10+ lenguajes** (`Python`, `JavaScript`, `COBOL`, `Ensamblador`, `C`, `Lua` y `Prolog`, más proyección futura con `Forth`, `Fortran` y `TypeScript`), alineadas con `develop` (`lenguaje.go`, `home.html`, `ruta.html`, `cuenta.html`, `routes.go`, `programacion/indice.json`, PR #111, PR #116 y las 4 reglas de Etapa 17).

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Portada (`/`) | [7 langs arriba oscuro](19-escala-lenguajes-pc/1-portada-7langs-oscuro-arriba.png) · [7 langs arriba claro](19-escala-lenguajes-pc/2-portada-7langs-claro-arriba.png) · [7 langs completa oscuro](19-escala-lenguajes-pc/3-portada-7langs-oscuro-completa.png) · [7 langs completa claro](19-escala-lenguajes-pc/4-portada-7langs-claro-completa.png) · [10 langs completa oscuro](19-escala-lenguajes-pc/5-portada-10langs-oscuro-completa.png) · [10 langs completa claro](19-escala-lenguajes-pc/6-portada-10langs-claro-completa.png) | Jerarquía en **2 niveles** (*Base compartida · 19 niveles* y *Niveles propios · 12 retos*) con rejilla `:has()` sin huérfanos (`5` en 1 fila, `8` en `4×2`), Programación con `19 niveles / 6 partes` reales (`indice.json`), Web con `9 niveles` (PR #116), mini-aula deslizante y cero «30 segundos» |
| Elegir lenguaje (`/empezar`) | [Python 7 oscuro](19-escala-lenguajes-pc/7-empezar-py-7langs-oscuro.png) · [Python 7 claro](19-escala-lenguajes-pc/8-empezar-py-7langs-claro.png) · [Prolog 7 oscuro](19-escala-lenguajes-pc/9-empezar-prolog-7langs-oscuro.png) · [Prolog 7 claro](19-escala-lenguajes-pc/10-empezar-prolog-7langs-claro.png) · [Ensamblador reg. oscuro](19-escala-lenguajes-pc/11-empezar-asm-reg-7langs-oscuro.png) · [Ensamblador reg. claro](19-escala-lenguajes-pc/12-empezar-asm-reg-7langs-claro.png) · [TypeScript 10 oscuro](19-escala-lenguajes-pc/13-empezar-ts-10langs-oscuro.png) · [TypeScript 10 claro](19-escala-lenguajes-pc/14-empezar-ts-10langs-claro.png) | Diseño **Maestro–Detalle** que cabe entero en `900 px` tanto con 7 como con 10 lenguajes (`0 px` de scroll vertical), radio nativo oculto solo visualmente, selección por `box-shadow: inset` sin salto de tamaño y vista previa viva con un solo botón principal |
| Mi cuenta (`/cuenta`) | [Base fija 7 oscuro](19-escala-lenguajes-pc/15-cuenta-base-fija-7langs-oscuro.png) · [Base fija 7 claro](19-escala-lenguajes-pc/16-cuenta-base-fija-7langs-claro.png) · [En propio Prolog oscuro](19-escala-lenguajes-pc/17-cuenta-propio-prolog-7langs-oscuro.png) · [En propio Prolog claro](19-escala-lenguajes-pc/18-cuenta-propio-prolog-7langs-claro.png) · [Libre 10 oscuro](19-escala-lenguajes-pc/19-cuenta-libre-10langs-oscuro.png) · [Libre 10 claro](19-escala-lenguajes-pc/20-cuenta-libre-10langs-claro.png) · [COBOL pausado oscuro](19-escala-lenguajes-pc/21-cuenta-pausado-cobol-oscuro.png) · [COBOL pausado claro](19-escala-lenguajes-pc/22-cuenta-pausado-cobol-claro.png) | 4 bloques reales de `cuenta.html` (`main` a `740 px`), selector agrupado (*Base compartida* + *Niveles propios* con `2×2` vía `:has()` cuando quedan 4 activos), aviso ámbar de lenguaje pausado ocultando el desactivado (reglas de Etapa 17) y retorno rápido a `Python` |

**Fuentes HTML interactivas:** [1-portada-pc.html](19-escala-lenguajes-pc/fuente/1-portada-pc.html) · [2-empezar-pc.html](19-escala-lenguajes-pc/fuente/2-empezar-pc.html) · [3-cuenta-pc.html](19-escala-lenguajes-pc/fuente/3-cuenta-pc.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo sirve para alternar estados dentro de la maqueta.
- **Fuentes y contraste:** las fuentes locales apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`) y cumplen WCAG AA (`≥ 5.53:1` en claro y `≥ 7.72:1` en oscuro).
- **Portada (`/`):** 2 niveles (*Base compartida · 19 niveles* y *Niveles propios · 12 retos*) con rejilla `:has()` sin tarjetas huérfanas (`5` en 1 fila; `6` o `9` en `3` columnas; `7`, `8` o `10+` en `4` columnas, `8` = `4×2`), Programación con `19 niveles / 6 partes` reales (`indice.json`), Web con `9 niveles` (PR #116) y cero «30 segundos».
- **`/empezar`:** Maestro–Detalle que cabe en `≤ 900 px` con 7 y 10 lenguajes, radio nativo oculto solo visualmente (enfocable con teclado), selección por `box-shadow: inset` sin salto de tamaño; implementable **sin JavaScript** con CSS `:has()`.
- **`/cuenta`:** bloque «Tu lenguaje en Programación» agrupado (*Base compartida* + *Niveles propios* con rejilla `2×2` mediante `:has(> :nth-child(4):last-child)` cuando quedan 4 activos), `<span class="solo-lectores">Cambiar a </span>` / `Volver a ` en botones activos, y respeto estricto a las 4 reglas de Etapa 17 (aviso ámbar de lenguaje pausado sin pérdida de avance y ocultamiento del lenguaje desactivado).

## 20. Radar de progreso (Fase 4, interruptor `radar`)

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado también en `1280 px`) y móvil (`390 px`, verificado también en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y áreas táctiles `≥ 44 px`. Representa el progreso real sobre las **7 rutas (90 niveles)** de `origin/develop`.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Radar en PC (`1440 px`) | [En curso oscuro](20-radar-progreso/1-radar-en-curso-pc-oscuro.png) · [En curso claro](20-radar-progreso/2-radar-en-curso-pc-claro.png) · [Día 1 oscuro](20-radar-progreso/3-radar-dia1-pc-oscuro.png) · [Día 1 claro](20-radar-progreso/4-radar-dia1-pc-claro.png) · [Completo oscuro](20-radar-progreso/5-radar-completo-pc-oscuro.png) · [Completo claro](20-radar-progreso/6-radar-completo-pc-claro.png) | 4 KPIs reales, gráfica heptagonal SVG inline (`< 4 KB`, sin librerías externas) con vértices enfocables por teclado, anillos de `25 %`–`100 %` despejados del aro de foco, y pestañas `Resumen` / `Tabla accesible` |
| Radar en móvil (`390 px`) | [En curso oscuro](20-radar-progreso/7-radar-en-curso-movil-oscuro.png) · [En curso claro](20-radar-progreso/8-radar-en-curso-movil-claro.png) · [Día 1 oscuro](20-radar-progreso/9-radar-dia1-movil-oscuro.png) · [Día 1 claro](20-radar-progreso/10-radar-dia1-movil-claro.png) · [Completo oscuro](20-radar-progreso/11-radar-completo-movil-oscuro.png) · [Completo claro](20-radar-progreso/12-radar-completo-movil-claro.png) | KPIs en `2×2`, radar centrado (`max-width: 340px`), tarjeta de ruta enfocada con CTA de `44 px`, y pestañas `Resumen` / `Tabla` desplazable (`role="region" tabindex="0"`) |

**Fuentes HTML interactivas:** [1-radar-progreso-pc.html](20-radar-progreso/fuente/1-radar-progreso-pc.html) · [2-radar-progreso-movil.html](20-radar-progreso/fuente/2-radar-progreso-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados en la maqueta.
- **Interruptor:** mantener detrás de `radar` (`internal/flags/flags.go`) hasta validar que el LCP del inicio no suba más de `200 ms` (SVG inline evita descargas extra).
- **Fuentes y contraste:** apuntan a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`). En `Completo`, las etiquetas de anillo (`25 %`–`100 %`) van desplazadas `+15 px` del eje superior para no chocar con el aro de foco.

## 21. Pasada móvil (`390 px`) de Estudiante

Paquete visual móvil (`390 px`, verificado también en `360 px` sin desbordamiento) aprobado por el dueño el **2026-12-26** para las vistas de Estudiante pendientes de pasada móvil tras la Etapa 16.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Ruta (`/rutas/<slug>`) | [Prog. P3 oscuro](21-estudiante-movil/1-ruta-prog-parte3-movil-oscuro.png) · [Prog. P3 claro](21-estudiante-movil/2-ruta-prog-parte3-movil-claro.png) · [Web final oscuro](21-estudiante-movil/3-ruta-web-final-movil-oscuro.png) · [Web final claro](21-estudiante-movil/4-ruta-web-final-movil-claro.png) · [Próximamente oscuro](21-estudiante-movil/5-ruta-proximamente-movil-oscuro.png) · [Próximamente claro](21-estudiante-movil/6-ruta-proximamente-movil-claro.png) | Fila horizontal de Partes con `scroll-snap-type` y `min-width: 0` en el grid padre, tarjetas de nivel reales (`LOG-4`, `LOG-19`, `LOG-16`, `LOG-9`, `WEB-10 «Proyecto final: la tienda completa»`), y vista `Próximamente` |
| Mi cuenta (`/cuenta`) | [Base fija 10 oscuro](21-estudiante-movil/7-cuenta-base-fija-10-movil-oscuro.png) · [Base fija 10 claro](21-estudiante-movil/8-cuenta-base-fija-10-movil-claro.png) · [Prolog oscuro](21-estudiante-movil/9-cuenta-propio-prolog-movil-oscuro.png) · [Prolog claro](21-estudiante-movil/10-cuenta-propio-prolog-movil-claro.png) · [COBOL pausado oscuro](21-estudiante-movil/11-cuenta-pausado-cobol-movil-oscuro.png) · [COBOL pausado claro](21-estudiante-movil/12-cuenta-pausado-cobol-movil-claro.png) · [Nombre y clave oscuro](21-estudiante-movil/13-cuenta-nombre-clave-movil-oscuro.png) · [Nombre y clave claro](21-estudiante-movil/14-cuenta-nombre-clave-movil-claro.png) | Copy exacto de `cuenta.html`, los **10 lenguajes reales** de `lenguaje.go` (`PY`, `JS`, `CB`, `AS`, `C`, `LU`, `PL`, `FO`, `FT`, `TS`), rejilla simétrica `2×4` para los 8 propios, estado `COBOL` pausado con aviso ámbar, edición de nombre y `Mostrar/Ocultar` contraseña (`≥ 44 px`) |
| Errores `404` y `500` | [404 oscuro](21-estudiante-movil/15-error-404-movil-oscuro.png) · [404 claro](21-estudiante-movil/16-error-404-movil-claro.png) · [500 oscuro](21-estudiante-movil/17-error-500-movil-oscuro.png) · [500 claro](21-estudiante-movil/18-error-500-movil-claro.png) | Fieles a `notfound.html` y `fallo.html`, centrados verticalmente en `100dvh` con botones primarios y secundarios a ancho completo (`44 px`) |

**Fuentes HTML interactivas:** [1-ruta-movil.html](21-estudiante-movil/fuente/1-ruta-movil.html) · [2-cuenta-movil.html](21-estudiante-movil/fuente/2-cuenta-movil.html) · [3-errores-movil.html](21-estudiante-movil/fuente/3-errores-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados en la maqueta.
- **CSS Grid y scroll horizontal:** en `/rutas/<slug>`, asegurar `min-width: 0` en el contenedor padre de `.partes-scroll` para evitar desbordamientos a `360 px`–`390 px`.
- **Códigos de lenguaje:** usar los reales de `internal/web/lenguaje.go` (`FO` para Forth, `FT` para Fortran). `21/3` (`404`/`500`) solo necesita cargar `Plus Jakarta Sans`.

## 22. Pasada móvil (`390 px`) de las otras 6 aulas (`panel_propio: true`)

Paquete visual móvil (`390 px`, verificado en `360 px`) aprobado por el dueño el **2026-12-26** usando el marco unificado de `aula.html`: cabecera compacta con `‹ Ruta`, `Nivel X · Reto Y de Z`, XP y botón visible de tema (`44 px`), barra de avance, pestañas `Reto | Práctica` (`44 px`), y barra inferior fija (`↺` `44×44 px`, botón propio del entorno y `Comprobar`) con `env(safe-area-inset-bottom)` y `scroll-padding-bottom`.

| Entornos | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| `Práctica web` y `Cliente de API` | [Web oscuro](22-aulas-movil/1-aula-web-practica-movil-oscuro.png) · [Web claro](22-aulas-movil/2-aula-web-practica-movil-claro.png) · [API oscuro](22-aulas-movil/3-aula-api-practica-movil-oscuro.png) · [API claro](22-aulas-movil/4-aula-api-practica-movil-claro.png) · [Reto oscuro](22-aulas-movil/5-aula-web-reto-movil-oscuro.png) · [Reto claro](22-aulas-movil/6-aula-web-reto-movil-claro.png) | `WEB-10` (`HTML | CSS | JS | Vista previa` con carrito aislado), `WEB-5` (`POST /api/v1/pedidos`, `Auth | Cuerpo JSON | Historial`, `201 Created · 12 ms` y JSON multilínea legible sin recorte), y pestaña `Reto` con `<dialog>` de `Guía rápida` |
| `Consola SQL` y `Explorador NoSQL` | [SQL oscuro](22-aulas-movil/7-aula-sql-movil-oscuro.png) · [SQL claro](22-aulas-movil/8-aula-sql-movil-claro.png) · [NoSQL oscuro](22-aulas-movil/9-aula-nosql-movil-oscuro.png) · [NoSQL claro](22-aulas-movil/10-aula-nosql-movil-claro.png) | `SQL-4` (`Tablas: alumnos, notas` plegable, atajos `SELECT/WHERE/JOIN/UPDATE` y tabla `role="region" tabindex="0"` con cabecera fija) y `NOSQL-3` (`Colecciones: productos`, `updateMany`/`find` y salida JSON formateada) |
| `Práctica de Git` y `Terminal Linux` | [Git oscuro](22-aulas-movil/11-aula-git-movil-oscuro.png) · [Git claro](22-aulas-movil/12-aula-git-movil-claro.png) · [Linux oscuro](22-aulas-movil/13-aula-linux-movil-oscuro.png) · [Linux claro](22-aulas-movil/14-aula-linux-movil-claro.png) | `GIT-10` (rama `feat/pago`, `Terminal | Cambios (2) | Historial (4)`, prompt con `↵` `44×44 px` y atajos) y `LIN-11` (`Terminal | Carpeta y permisos`, `/home/alumno/proyecto` y atajos) |
| `Práctica de Docker` y `Laboratorio de Seguridad` | [Docker oscuro](22-aulas-movil/15-aula-docker-movil-oscuro.png) · [Docker claro](22-aulas-movil/16-aula-docker-movil-claro.png) · [Seg. consola oscuro](22-aulas-movil/17-aula-seg-consola-movil-oscuro.png) · [Seg. consola claro](22-aulas-movil/18-aula-seg-consola-movil-claro.png) · [Kill Chain oscuro](22-aulas-movil/19-aula-seg-killchain-movil-oscuro.png) · [Kill Chain claro](22-aulas-movil/20-aula-seg-killchain-movil-claro.png) | `DOCK-6` (`Terminal | Archivos (2) | Inspector (3)` y botón `Docker real` con `<dialog>`) y `SEG-12` (`Red aislada RFC 5737`, `Guía del paso` plegable, `Consola | Kill Chain (2/4)`, `fortaleza.local · 192.0.2.15` y fases `1..4`) |

**Fuentes HTML interactivas:** [1-aula-web-api-movil.html](22-aulas-movil/fuente/1-aula-web-api-movil.html) · [2-aula-datos-movil.html](22-aulas-movil/fuente/2-aula-datos-movil.html) · [3-aula-git-linux-movil.html](22-aulas-movil/fuente/3-aula-git-linux-movil.html) · [4-aula-docker-seguridad-movil.html](22-aulas-movil/fuente/4-aula-docker-seguridad-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados en la maqueta.
- **Nombres oficiales (`ficha.json`):** respetar exactamente `Práctica web`, `Cliente de API`, `Consola SQL`, `Explorador NoSQL`, `Práctica de Git`, `Terminal Linux`, `Práctica de Docker` y `Laboratorio de Seguridad`.
- **Barra inferior fija:** aplicar `padding-bottom: max(10px, env(safe-area-inset-bottom))` y `scroll-padding-bottom` en `html` para que el teclado virtual o el borde inferior del teléfono no oculten el contenido activo.

## 23. Entornos completos de Bases de Datos (SQL multi-BD y NoSQL)

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA (incluidos nodos del grafo SVG y diálogos `<dialog>` modales) y áreas táctiles `≥ 44 px`. Recupera la potencia de herramientas reales de `operacion-fortaleza` con la limpieza visual Taller Sereno v2.5 y enfoque académico general desde cero.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| SQL multi-BD en PC (`1440 px`) | [pgAdmin oscuro](23-bases-de-datos-entornos/1-sql-pgadmin-multibd-pc-oscuro.png) · [pgAdmin claro](23-bases-de-datos-entornos/2-sql-pgadmin-multibd-pc-claro.png) · [MySQL oscuro](23-bases-de-datos-entornos/3-sql-mysql-workbench-pc-oscuro.png) · [MySQL claro](23-bases-de-datos-entornos/4-sql-mysql-workbench-pc-claro.png) · [EXPLAIN oscuro](23-bases-de-datos-entornos/5-sql-explain-plan-pc-oscuro.png) · [EXPLAIN claro](23-bases-de-datos-entornos/6-sql-explain-plan-pc-claro.png) · [Diálogo oscuro](23-bases-de-datos-entornos/7-sql-nueva-bd-dialogo-pc-oscuro.png) · [Diálogo claro](23-bases-de-datos-entornos/8-sql-nueva-bd-dialogo-pc-claro.png) | Selector en 1 clic `PostgreSQL · pgAdmin 4` (`:5432`) ↔ `MySQL · Workbench` (`:3306`), explorador `252 px` con `academia_db` (`Protegida`) y `mi_tienda` (`Propia`) sin columnas recortadas, `<dialog>` `+ Nueva BD` con comando SQL equivalente en vivo, pestañas `Consulta`, `Estructura (DDL)` y `Plan EXPLAIN` (`Seq Scan` vs `Index Scan` B-Tree) |
| NoSQL multi-BD en PC (`1440 px`) | [MongoDB oscuro](23-bases-de-datos-entornos/9-nosql-mongodb-multibd-pc-oscuro.png) · [MongoDB claro](23-bases-de-datos-entornos/10-nosql-mongodb-multibd-pc-claro.png) · [Diálogo oscuro](23-bases-de-datos-entornos/11-nosql-nueva-bd-dialogo-pc-oscuro.png) · [Diálogo claro](23-bases-de-datos-entornos/12-nosql-nueva-bd-dialogo-pc-claro.png) · [Redis oscuro](23-bases-de-datos-entornos/13-nosql-redis-clave-valor-pc-oscuro.png) · [Redis claro](23-bases-de-datos-entornos/14-nosql-redis-clave-valor-pc-claro.png) · [Neo4j oscuro](23-bases-de-datos-entornos/15-nosql-neo4j-grafos-pc-oscuro.png) · [Neo4j claro](23-bases-de-datos-entornos/16-nosql-neo4j-grafos-pc-claro.png) | Selector `MongoDB Compass` (`use`, `show dbs`, `db.createCollection`, `+ Nueva BD`), `RedisInsight` (`db0`/`db1`, `STRING`/`HASH`/`ZSET`/`LIST`, `TTL`) y `Neo4j Browser` (grafo SVG académico `:Estudiante`/`:Ruta`/`:Proyecto` + `Filas Cypher devueltas`) |
| SQL multi-BD en móvil (`390 px`) | [Consulta PG oscuro](23-bases-de-datos-entornos/17-sql-pgadmin-movil-oscuro.png) · [Consulta PG claro](23-bases-de-datos-entornos/18-sql-pgadmin-movil-claro.png) · [Bases MySQL oscuro](23-bases-de-datos-entornos/19-sql-explorador-bases-movil-oscuro.png) · [Bases MySQL claro](23-bases-de-datos-entornos/20-sql-explorador-bases-movil-claro.png) | Selector `PostgreSQL | MySQL`, barra `BD activa` + `+ Nueva BD` (`<dialog>`), sub-pestañas `Consulta | Bases (2) | EXPLAIN`, chips rápidos (`44 px`) y tabla desplazable sin recorte |
| NoSQL multi-BD en móvil (`390 px`) | [MongoDB oscuro](23-bases-de-datos-entornos/21-nosql-mongodb-movil-oscuro.png) · [MongoDB claro](23-bases-de-datos-entornos/22-nosql-mongodb-movil-claro.png) · [Neo4j oscuro](23-bases-de-datos-entornos/23-nosql-neo4j-grafos-movil-oscuro.png) · [Neo4j claro](23-bases-de-datos-entornos/24-nosql-neo4j-grafos-movil-claro.png) | Selector `MongoDB | Redis | Neo4j`, barra `+ Nueva BD` en MongoDB, grafo SVG legible (`max-width: 348px`) con etiquetas `CURSA` y `DOMINA` simétricas y tabla Cypher desplazable |

**Fuentes HTML interactivas:** [1-sql-entorno-pc.html](23-bases-de-datos-entornos/fuente/1-sql-entorno-pc.html) · [2-nosql-entorno-pc.html](23-bases-de-datos-entornos/fuente/2-nosql-entorno-pc.html) · [3-sql-entorno-movil.html](23-bases-de-datos-entornos/fuente/3-sql-entorno-movil.html) · [4-nosql-entorno-movil.html](23-bases-de-datos-entornos/fuente/4-nosql-entorno-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Seguridad y CSP estricto:** no copiar `Function(...)` ni handlers inline de `operacion-fortaleza`. Implementar los comandos multi-BD en los simuladores seguros de `internal/web/static/entornos/sql/sql-sim.js` y `nosql/nosql-sim.js` (manteniendo el perfil CSP `estricto`):
  - **SQL:** añadir `CREATE DATABASE [IF NOT EXISTS]`, `USE` / `\c`, `SHOW DATABASES` / `\l`, `DROP DATABASE` (protegiendo la BD base del reto) y `EXPLAIN` (sin romper `SQL-1..8`).
  - **NoSQL:** añadir `use <bd>`, `show dbs`, `db.createCollection()`, `drop()` y selector de motores para **Redis** (`SET`/`GET`/`TTL`/`HGETALL`) y **Neo4j** (subconjunto seguro de `MATCH ... RETURN` con grafo SVG).
- **Separación pedagógica:** mantener ejemplos académicos generales (`alumnos`, `asignaturas`, `inscripciones`, `notas`, `tienda_db`, `mi_catalogo`, `:Estudiante`/`:Ruta`/`:Proyecto`) en la ruta de Bases de datos; dejar ataques/defensa en Ciberseguridad.
- **Fuentes y accesibilidad:** usar `<dialog>` nativo (`showModal()`, `overscroll-behavior: contain`), `role="toolbar"` con `aria-pressed` solo en selectores excluyentes, y `min-width: 0` en hijos de grid con scroll horizontal.

## 24. Catálogo de Bases de datos (Relacionales y No relacionales)

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y áreas táctiles `≥ 44 px`. Lleva a `03 · Bases de datos` el mismo modelo por catálogo que `01 · Programación`, manteniendo **1 sola ruta principal** con **2 familias separadas** y **5 motores**.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Selector de motor en PC (`1440 px`) | [PG oscuro](24-bases-de-datos-catalogo/1-ruta-bd-pg-pc-oscuro.png) · [PG claro](24-bases-de-datos-catalogo/2-ruta-bd-pg-pc-claro.png) · [MySQL oscuro](24-bases-de-datos-catalogo/3-ruta-bd-mysql-pc-oscuro.png) · [Redis oscuro](24-bases-de-datos-catalogo/4-ruta-bd-redis-pc-oscuro.png) · [Neo4j oscuro](24-bases-de-datos-catalogo/5-ruta-bd-neo4j-pc-oscuro.png) · [Neo4j claro](24-bases-de-datos-catalogo/6-ruta-bd-neo4j-pc-claro.png) | Maestro–Detalle con dos `<fieldset>` separados (`Relacionales · SQL`: `PostgreSQL` recomendado y `MySQL`, compartiendo `SQL-1..8`; `No relacionales · NoSQL`: `MongoDB` `8` niv., `Redis` `6` niv. y `Neo4j` `6` niv.), ejemplo real por motor y botón explícito de envío |
| Ruta activa y aulas dedicadas en PC (`1440 px`) | [Ruta PG oscuro](24-bases-de-datos-catalogo/7-ruta-activa-pg-pc-oscuro.png) · [Ruta PG claro](24-bases-de-datos-catalogo/8-ruta-activa-pg-pc-claro.png) · [Ruta Redis oscuro](24-bases-de-datos-catalogo/9-ruta-activa-redis-pc-oscuro.png) · [Aula pgAdmin oscuro](24-bases-de-datos-catalogo/10-aula-dedicada-pg-pc-oscuro.png) · [Aula Redis oscuro](24-bases-de-datos-catalogo/11-aula-dedicada-redis-pc-oscuro.png) · [Aula Redis claro](24-bases-de-datos-catalogo/12-aula-dedicada-redis-pc-claro.png) | Progreso por motor y aula dedicada **sin mezclar pestañas cruzadas**: `PostgreSQL · pgAdmin 4` (`+ Nueva BD` con `<dialog>` nativo, `academia_db` protegida y `mi_tienda` propia) y `Redis · RedisInsight` (`Keyspace db0`, `STRING`/`HASH`/`LIST`/`ZSET` y `TTL`) |
| Panel `/admin` y `Mi cuenta` en PC (`1440 px`) | [Admin oscuro](24-bases-de-datos-catalogo/13-admin-bd-desplegado-pc-oscuro.png) · [Admin claro](24-bases-de-datos-catalogo/14-admin-bd-desplegado-pc-claro.png) · [Confirmar pausa](24-bases-de-datos-catalogo/15-admin-bd-confirmar-pc-oscuro.png) · [Cuenta oscuro](24-bases-de-datos-catalogo/16-cuenta-bd-catalogo-pc-oscuro.png) · [Cuenta claro](24-bases-de-datos-catalogo/17-cuenta-bd-catalogo-pc-claro.png) | `/admin` desplegable estilo Etapa 17 con subgrupos `Relacionales · SQL` y `No relacionales · NoSQL`, confirmación inline de pausa y regla de mínimo 1 activo; `/cuenta` estilo Etapa 19 con cambio de motor activo y estado `En pausa` |
| Versión móvil (`390 px`) | [Elegir oscuro](24-bases-de-datos-catalogo/18-ruta-bd-elegir-movil-oscuro.png) · [Elegir claro](24-bases-de-datos-catalogo/19-ruta-bd-elegir-movil-claro.png) · [Admin oscuro](24-bases-de-datos-catalogo/20-admin-bd-movil-oscuro.png) · [Cuenta oscuro](24-bases-de-datos-catalogo/21-cuenta-bd-movil-oscuro.png) · [Cuenta claro](24-bases-de-datos-catalogo/22-cuenta-bd-movil-claro.png) | Selector agrupado con `<details>` de ejemplo y barra inferior `sticky` (`padding-bottom: max(12px, env(safe-area-inset-bottom))`), `/admin` y `/cuenta` en `390 px` (`0 px` de desbordamiento en `360 px` y controles `≥ 44 px`) |

**Fuentes HTML interactivas:** [1-ruta-bases-datos-pc.html](24-bases-de-datos-catalogo/fuente/1-ruta-bases-datos-pc.html) · [2-ruta-niveles-y-aula-dedicada-pc.html](24-bases-de-datos-catalogo/fuente/2-ruta-niveles-y-aula-dedicada-pc.html) · [3-admin-y-cuenta-pc.html](24-bases-de-datos-catalogo/fuente/3-admin-y-cuenta-pc.html) · [4-catalogo-bases-datos-movil.html](24-bases-de-datos-catalogo/fuente/4-catalogo-bases-datos-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Arquitectura de 1 ruta y 2 familias (como `01 · Programación`):** mantener `03 · Bases de datos` en las 7 rutas de la portada y del radar; en **Relacionales · SQL** (`PostgreSQL` y `MySQL`), compartir los `8` niveles base (`SQL-1` a `SQL-8` + comandos multi-BD y `EXPLAIN` de la Etapa 23); en **No relacionales · NoSQL** (`MongoDB`, `Redis`, `Neo4j`), cada motor conserva su propia ruta de niveles (`NOSQL-1..8`, `REDIS-1..6`, `NEO-1..6`) y abre su aula dedicada sin pestañas de otros motores.
- **Seguridad y CSP estricto:** no usar `Function(...)`, `eval` ni handlers inline al construir los simuladores o las vistas en Go; mantener los datos de ejemplo 100 % académicos generales.
- **Accesibilidad y patrones web:** conservar `<fieldset>`/`<legend>` con radios ocultos mediante `clip-path`, `<button type="submit">` explícito sin auto-envío al cambiar de motor, `<details>` no exclusivos con marcador `::before` a la izquierda y `<dialog>` nativo (`showModal()`).

## 25. Migración opcional de progreso (Fase 5)

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Cubre la migración opcional y aditiva de avances (`LOG-n` y `DOCK-n`) desde un respaldo JSON sin pedir la contraseña anterior.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Mi cuenta (`/cuenta`, PC `1440 px`) | [Inicial oscuro](25-migracion-progreso/1-migracion-inicial-pc-oscuro.png) · [Inicial claro](25-migracion-progreso/2-migracion-inicial-pc-claro.png) · [Previa oscuro](25-migracion-progreso/3-migracion-previa-pc-oscuro.png) · [Previa claro](25-migracion-progreso/4-migracion-previa-pc-claro.png) · [Error oscuro](25-migracion-progreso/5-migracion-error-pc-oscuro.png) · [Error claro](25-migracion-progreso/6-migracion-error-pc-claro.png) · [Éxito oscuro](25-migracion-progreso/7-migracion-exito-pc-oscuro.png) · [Éxito claro](25-migracion-progreso/8-migracion-exito-pc-claro.png) | Selector de archivo JSON en español (`Elegir archivo JSON` / `Ningún archivo seleccionado`) o pegado manual, ayuda desplegable `<details>`, vista previa aditiva (`+22 retos`, `3 conservados`, `+220 XP`) antes de confirmar, error accesible en JSON inválido y reimportación segura sin duplicar XP |
| Inicio (`/inicio`) y Admin (`/admin`, PC `1440 px`) | [Inicio oscuro](25-migracion-progreso/9-inicio-aviso-migracion-pc-oscuro.png) · [Inicio claro](25-migracion-progreso/10-inicio-aviso-migracion-pc-claro.png) · [Admin oscuro](25-migracion-progreso/11-admin-corte-fase5-pc-oscuro.png) · [Admin claro](25-migracion-progreso/12-admin-corte-fase5-pc-claro.png) | Franja discreta `< 64 px` no bloqueante y ocultable en `/inicio` junto a «Sigue donde lo dejaste» (`LOG-14`) y las 7 rutas; tablero de corte Fase 5 en `/admin` con interruptor `migracion-v1`, 3 KPIs (`18`, `342`, `0`), tabla anónima por iniciales (`AR`, `LV`, `SP`, `DM`), lista de verificación y retiro protegido por casilla |
| Versión móvil (`390 px`) | [Previa oscuro](25-migracion-progreso/13-migracion-previa-movil-oscuro.png) · [Previa claro](25-migracion-progreso/14-migracion-previa-movil-claro.png) · [Éxito oscuro](25-migracion-progreso/15-migracion-exito-movil-oscuro.png) · [Éxito claro](25-migracion-progreso/16-migracion-exito-movil-claro.png) | Vista previa y confirmación en una columna con `<details>` de ayuda y botones táctiles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Programado (2026-12-31).** Cambia respecto a la maqueta, porque se miró cómo es el archivo de verdad: se saca con el botón «Respaldo» (no «Exportar avance») y trae niveles aprobados en Programación y retos sueltos en Docker, no una lista `completados`. No está «Cargar ejemplo válido», que sumaría retos no hechos. En `/admin` no hay «Retirar versión anterior» (esta web no puede apagar la otra) ni la cuenta de errores.

**Fuentes HTML interactivas:** [1-migracion-cuenta-pc.html](25-migracion-progreso/fuente/1-migracion-cuenta-pc.html) · [2-aviso-inicio-y-admin-corte-pc.html](25-migracion-progreso/fuente/2-aviso-inicio-y-admin-corte-pc.html) · [3-migracion-movil.html](25-migracion-progreso/fuente/3-migracion-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Importación aditiva e idempotente (`migracion-v1`):** aceptar JSON de `LOG-n` y `DOCK-n` sin pedir contraseña antigua, validar y mostrar vista previa antes de escribir en base de datos, y omitir retos ya completados para no duplicar XP ni sobrescribir progreso previo.
- **Accesibilidad y claridad:** usar selector de archivo en español, `<details>` cerrado por defecto para la ayuda de exportación, `aria-invalid` inicial `"false"` sincronizado a `"true"` + `aria-describedby` dinámico y foco al campo inválido en error, y una sola región `role="status" aria-live="polite"`.
- **Aviso y control de corte:** mantener la franja de `/inicio` compacta (`< 64 px`), no modal y ocultable; en `/admin`, mostrar solo iniciales en las migraciones recientes y bloquear `Retirar versión anterior` hasta que exista confirmación explícita.

## 26. Entrar con Google (acceso opcional)

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Añade el acceso y registro opcional con Google manteniendo siempre operativo el acceso con correo y contraseña.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Acceso, registro y vinculación (PC `1440 px`) | [Entrar oscuro](26-entrar-con-google/1-entrar-google-pc-oscuro.png) · [Entrar claro](26-entrar-con-google/2-entrar-google-pc-claro.png) · [Crear oscuro](26-entrar-con-google/3-crear-cuenta-google-pc-oscuro.png) · [Crear claro](26-entrar-con-google/4-crear-cuenta-google-pc-claro.png) · [Vincular oscuro](26-entrar-con-google/5-vincular-google-pc-oscuro.png) · [Vincular claro](26-entrar-con-google/6-vincular-google-pc-claro.png) · [Error oscuro](26-entrar-con-google/7-error-google-pc-oscuro.png) · [Error claro](26-entrar-con-google/8-error-google-pc-claro.png) | Botón neutro **`Continuar con Google`** / **`Crear cuenta con Google`** con icono SVG inline (sin scripts externos) conservando el botón `--senal` del formulario; avance de prueba (`3 de 12 retos`) al registrarse; verificación única con contraseña actual al vincular una cuenta existente; alerta recuperable `role="alert"` |
| `Mi cuenta` y Panel `/admin` (PC `1440 px`) | [Cuenta oscuro](26-entrar-con-google/9-cuenta-metodos-google-pc-oscuro.png) · [Cuenta claro](26-entrar-con-google/10-cuenta-metodos-google-pc-claro.png) · [Admin oscuro](26-entrar-con-google/11-admin-oauth-google-pc-oscuro.png) · [Admin claro](26-entrar-con-google/12-admin-oauth-google-pc-claro.png) | Bloque centrado **`Métodos de acceso`** en `/cuenta` con protección anti-bloqueo y `<dialog>` nativo al desvincular Google; vista `/admin` con interruptor `oauth-google`, 3 KPIs (`24`, `41`, `0`), tabla anónima por iniciales (`AR`, `LV`, `SP`, `DM`) y lista de variables en Render (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `/auth/google/callback`, PKCE + `state`) |
| Versión móvil (`390 px`) | [Entrar oscuro](26-entrar-con-google/13-entrar-google-movil-oscuro.png) · [Entrar claro](26-entrar-con-google/14-entrar-google-movil-claro.png) · [Cuenta oscuro](26-entrar-con-google/15-cuenta-google-movil-oscuro.png) · [Cuenta claro](26-entrar-con-google/16-cuenta-google-movil-claro.png) | Acceso arriba para evitar que el teclado virtual tape el botón principal; cuenta solo Google con desvinculación protegida hasta crear contraseña de respaldo; controles táctiles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Programado (2026-12-31).** Cambia respecto a la maqueta: solo se conecta la cuenta de Google con el mismo correo (si valiera otra, quien registrara el correo de otra persona conservaría una puerta trasera). En `/admin` no hay botón de encender (los interruptores están en Render) ni cuenta de errores, y se añade la dirección de retorno que pide Google.

**Fuentes HTML interactivas:** [1-acceso-google-pc.html](26-entrar-con-google/fuente/1-acceso-google-pc.html) · [2-cuenta-y-admin-google-pc.html](26-entrar-con-google/fuente/2-cuenta-y-admin-google-pc.html) · [3-acceso-google-movil.html](26-entrar-con-google/fuente/3-acceso-google-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Interruptor `oauth-google` y respaldo local:** leer `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` desde variables cifradas en Render, implementar OpenID Connect con PKCE y `state`, y mantener siempre activo el acceso con correo y contraseña (apagar `oauth-google` solo oculta el botón sin cerrar sesiones abiertas).
- **Seguridad anti-secuestro y anti-bloqueo:** exigir la contraseña local actual una sola vez al vincular un correo existente; en `/cuenta`, bloquear la desvinculación de Google si no hay contraseña local activa y confirmar mediante `<dialog>` nativo (`showModal()`, `overscroll-behavior: contain`).
- **Accesibilidad y móvil:** usar `<form>` nativo con `<label for>`, `autocomplete` semántico (`username`, `name`, `current-password`, `new-password`), `inputmode="email"`, `spellcheck="false"`, `enterkeyhint`, toggle `Mostrar`/`Ocultar`, errores dinámicos con `aria-invalid`/`aria-describedby`/`role="alert"`, acceso arriba en móvil y controles táctiles `≥ 44 px`.

## 27. Niveles en orden con candado (progresión guiada)

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Define la progresión guiada nivel por nivel detrás del interruptor `progresion-guiada`, con apagado instantáneo y preservación total del avance previo.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Ruta y desbloqueo (PC `1440 px`) | [Parte 1 oscuro](27-niveles-con-candado/1-ruta-candado-parte1-pc-oscuro.png) · [Parte 1 claro](27-niveles-con-candado/2-ruta-candado-parte1-pc-claro.png) · [Parte futura oscuro](27-niveles-con-candado/3-ruta-parte-bloqueada-pc-oscuro.png) · [Parte futura claro](27-niveles-con-candado/4-ruta-parte-bloqueada-pc-claro.png) · [Acceso directo oscuro](27-niveles-con-candado/5-acceso-directo-bloqueado-pc-oscuro.png) · [Acceso directo claro](27-niveles-con-candado/6-acceso-directo-bloqueado-pc-claro.png) · [Desbloqueo oscuro](27-niveles-con-candado/7-nivel-desbloqueado-pc-oscuro.png) · [Desbloqueo claro](27-niveles-con-candado/8-nivel-desbloqueado-pc-claro.png) | Mapa de `Ruta` con candado en niveles futuros (`Ver requisito` enfocable que abre un cuadro nativo `<dialog>`), `Parte 2` futura bloqueada con retorno directo al `Nivel 2`, pantalla de protección ante enlace directo (`/aula/programacion/LOG-3`) indicando cuántos retos faltan y confirmación de `Candado abierto` (`+120 XP`) |
| Panel `/admin` y vista admin en ruta (PC `1440 px`) | [Admin oscuro](27-niveles-con-candado/9-admin-progresion-candado-pc-oscuro.png) · [Admin claro](27-niveles-con-candado/10-admin-progresion-candado-pc-claro.png) · [Vista en ruta oscuro](27-niveles-con-candado/11-admin-vista-ruta-candado-pc-oscuro.png) · [Vista en ruta claro](27-niveles-con-candado/12-admin-vista-ruta-candado-pc-claro.png) | Interruptor global `progresion-guiada` con ajuste fino por ruta (`5 de 7` rutas con candado), reglas garantizadas (`Nivel 1` siempre abierto, niveles completados nunca bloqueados y administradores con paso libre) y supervisión en ruta con `Ver como estudiante` / `Abrir como admin →` |
| Versión móvil (`390 px`) | [Ruta oscuro](27-niveles-con-candado/13-ruta-candado-movil-oscuro.png) · [Ruta claro](27-niveles-con-candado/14-ruta-candado-movil-claro.png) · [Bloqueado oscuro](27-niveles-con-candado/15-bloqueado-movil-oscuro.png) · [Bloqueado claro](27-niveles-con-candado/16-bloqueado-movil-claro.png) | Tarjetas apiladas con barra de avance, pestañas `Parte 1 · Actual` y `Parte 2 · Bloqueada`, diálogo de requisito y pantalla de enlace directo protegido con controles táctiles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-ruta-niveles-candado-pc.html](27-niveles-con-candado/fuente/1-ruta-niveles-candado-pc.html) · [2-admin-progresion-pc.html](27-niveles-con-candado/fuente/2-admin-progresion-pc.html) · [3-niveles-candado-movil.html](27-niveles-con-candado/fuente/3-niveles-candado-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Interruptor `progresion-guiada` y reglas garantizadas:** aplicar el candado de forma global o por ruta manteniendo siempre abierto el `Nivel 1` (prueba sin cuenta), sin bloquear jamás niveles ya completados y permitiendo a administradores abrir cualquier nivel para revisión. Apagar el interruptor es instantáneo y no altera avances guardados.
- **Protección en servidor:** validar el requisito tanto en `calcularRuta` (`ruta.go`) como en `handleAulaReto` (`aula.go`) para que un enlace directo a un nivel bloqueado (`/aula/programacion/LOG-3`) redirija o muestre la vista informativa con el progreso pendiente.
- **Accesibilidad y móvil:** usar `aria-disabled="true"` con `aria-describedby` en botones bloqueados para que sigan siendo enfocables por teclado y abran el `<dialog>` nativo de requisito, `<progress>` para el avance, `role="list"` donde se requiera, una sola región `role="status"` y controles táctiles `≥ 44 px`.

## 28. Guía rápida (`/guia`) y Constancia de ruta

Paquete visual aprobado por el dueño el **2026-12-26** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Define la página dedicada `/guia` reutilizando `guiasRapidas` (`internal/web/guias.go`) y el sistema de constancias verificables detrás del interruptor `guia-y-constancias`.

**Programado (2026-12-31):** la página `/guia`, con el interruptor `guia` aparte del de las constancias para poder encenderla antes. Cambia respecto a la maqueta: el buscador busca en toda la guía y no solo en la ruta elegida, y al pulsar «Copiar» es el propio botón el que dice «Copiado».

**Programado (2026-12-31):** las constancias, con el interruptor `constancias`. Cambia respecto a la maqueta: empiezan privadas y el alumno activa el enlace; el folio termina en letras al azar (`NL-2026-PROG-DW2V-8SGJ`) y no en un número seguido, para que no se pueda llegar a las de otros probando folios; y hay una por cada lenguaje o motor con niveles propios.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Guía rápida dedicada `/guia` (PC `1440 px`) | [Programación oscuro](28-guia-y-constancias/1-guia-programacion-pc-oscuro.png) · [Programación claro](28-guia-y-constancias/2-guia-programacion-pc-claro.png) · [Git copiado oscuro](28-guia-y-constancias/3-guia-git-copiado-pc-oscuro.png) · [Git copiado claro](28-guia-y-constancias/4-guia-git-copiado-pc-claro.png) · [Vacío oscuro](28-guia-y-constancias/5-guia-vacio-pc-oscuro.png) · [Vacío claro](28-guia-y-constancias/6-guia-vacio-pc-claro.png) | Buscador en vivo, filtros por las 7 rutas y 10 lenguajes de `Programación`, fichas reales de `guias.go`, botón copiar accesible con confirmación `Copiado` fuera del botón, `<details>` nativo para abrir la guía desde el aula y estado vacío con sugerencias clicables |
| Constancia y `Mis constancias` (PC `1440 px`) | [Constancia oscuro](28-guia-y-constancias/7-constancia-obtenida-pc-oscuro.png) · [Constancia claro](28-guia-y-constancias/8-constancia-obtenida-pc-claro.png) · [Mi cuenta oscuro](28-guia-y-constancias/9-cuenta-constancias-pc-oscuro.png) · [Mi cuenta claro](28-guia-y-constancias/10-cuenta-constancias-pc-claro.png) · [Pendiente oscuro](28-guia-y-constancias/11-constancia-pendiente-pc-oscuro.png) · [Pendiente claro](28-guia-y-constancias/12-constancia-pendiente-pc-claro.png) | Constancia imprimible (`@media print`) con folio único `NL-2026-PROG-0482` y enlace verificable copiable; sección `Mis constancias` en `/cuenta` con selector `Enlace verificable` / `Solo para mí` sin exponer correo; pantalla serena para rutas aún incompletas (`06 · Docker`) |
| Versión móvil (`390 px`) | [Guía oscuro](28-guia-y-constancias/13-guia-movil-oscuro.png) · [Guía claro](28-guia-y-constancias/14-guia-movil-claro.png) · [Constancia oscuro](28-guia-y-constancias/15-constancia-movil-oscuro.png) · [Constancia claro](28-guia-y-constancias/16-constancia-movil-claro.png) | Buscador y selector de ruta/lenguaje apilados, botón `Copiar` en flujo sin tapar el código, constancia con grilla `2×2` y enlace verificable completo con controles táctiles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-guia-rapida-pc.html](28-guia-y-constancias/fuente/1-guia-rapida-pc.html) · [2-constancia-ruta-pc.html](28-guia-y-constancias/fuente/2-constancia-ruta-pc.html) · [3-guia-y-constancia-movil.html](28-guia-y-constancias/fuente/3-guia-y-constancia-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Reutilizar `guiasRapidas` y `guia-y-constancias`:** servir `/guia` directamente desde `internal/web/guias.go` sin duplicar listas de comandos; mantener la página y las constancias detrás del interruptor `guia-y-constancias`.
- **Botón copiar y contenido desplegable accesibles:** usar Invoker Commands (`command="--copy"` + `commandfor`) con fallback `click`, región `role="status"` vacía fuera del botón (sin deshabilitarlo durante el mensaje y con `\u00A0` en repeticiones), y `<details>` nativo para la ayuda desplegable.
- **Constancias imprimibles y privadas:** aplicar `@media print` ocultando cabecera y controles, permitir alternar entre `Enlace verificable` y `Solo para mí` desde `/cuenta` sin exponer jamás el correo en el enlace público, y respetar controles táctiles `≥ 44 px` en móvil.

## 29. Entornos reales en el navegador (Linux Alpine v86 y PostgreSQL 17 PGlite)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Propone mejoras visuales sobre los prototipos reales ya integrados en `develop` (`entorno-linux-vm` en PR #170 y PR #172; `entorno-sql-pg` en PR #168).

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Terminal Linux real en PC (`1440 px`) | [Lista oscuro](29-entornos-reales-navegador/1-linux-vm-listo-pc-oscuro.png) · [Lista claro](29-entornos-reales-navegador/2-linux-vm-listo-pc-claro.png) · [Carga oscuro](29-entornos-reales-navegador/3-linux-vm-cargando-pc-oscuro.png) · [Carga claro](29-entornos-reales-navegador/4-linux-vm-cargando-pc-claro.png) · [Error oscuro](29-entornos-reales-navegador/5-linux-vm-error-pc-oscuro.png) · [Error claro](29-entornos-reales-navegador/6-linux-vm-error-pc-claro.png) | Aviso superior de vista previa de administrador con salto al simulador ligero, guía de 3 bloques siempre legible, tarjeta de primera carga con `<progress>` nativo y desglose de descarga/caché/RAM, y pantalla de error recuperable con `Reintentar arranque` y `Usar simulador ligero` |
| PostgreSQL 17 real y `/admin Motores reales` en PC (`1440 px`) | [SQL listo oscuro](29-entornos-reales-navegador/7-sql-pg-listo-pc-oscuro.png) · [SQL listo claro](29-entornos-reales-navegador/8-sql-pg-listo-pc-claro.png) · [Carga oscuro](29-entornos-reales-navegador/9-sql-pg-cargando-pc-oscuro.png) · [Carga claro](29-entornos-reales-navegador/10-sql-pg-cargando-pc-claro.png) · [Admin oscuro](29-entornos-reales-navegador/11-admin-motores-reales-pc-oscuro.png) · [Admin claro](29-entornos-reales-navegador/12-admin-motores-reales-pc-claro.png) | Consola SQL con pestañas `Consulta` / `Tablas` / `Plan EXPLAIN`, 6 atajos SQL, error en español con detalle técnico de PostgreSQL en `<details>`, tabla desplazable accesible, tarjeta de primera carga PGlite y vista `/admin` con indicadores y ficha técnica de `entorno-linux-vm` y `entorno-sql-pg` |
| Versión móvil (`390 px`) | [Linux oscuro](29-entornos-reales-navegador/13-linux-vm-movil-oscuro.png) · [Linux claro](29-entornos-reales-navegador/14-linux-vm-movil-claro.png) · [SQL oscuro](29-entornos-reales-navegador/15-sql-pg-movil-oscuro.png) · [SQL claro](29-entornos-reales-navegador/16-sql-pg-movil-claro.png) | Pestañas `Reto` / `Práctica`, barra desplazable con las 10 teclas táctiles (`Tab`, `Ctrl+C`, `↑`, `↓`, `←`, `→`, `|`, `~`, `/`, `-`), consola PostgreSQL 17 con `Consulta` / `Tablas` / `Plan EXPLAIN` y controles táctiles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-linux-vm-real-pc.html](29-entornos-reales-navegador/fuente/1-linux-vm-real-pc.html) · [2-sql-pg-y-admin-pc.html](29-entornos-reales-navegador/fuente/2-sql-pg-y-admin-pc.html) · [3-entornos-reales-movil.html](29-entornos-reales-navegador/fuente/3-entornos-reales-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Linux real (`linux-vm`, PR #170 y PR #172):** mantener la escritura directa dentro de `xterm.js` sin añadir barra de texto inferior separada (solo usada en el HTML estático de maqueta); agregar el aviso de vista previa de administrador con botón al simulador ligero, la tarjeta de primera carga con `<progress>` nativo manteniendo visible la guía de la izquierda, la pantalla de error recuperable con `Reintentar arranque` y `Usar simulador ligero`, y subir las teclas táctiles de `40 px` a `≥ 44 px` en `linux-vm/entorno.css`.
- **PostgreSQL 17 real (`sql-pg`, PR #168):** conservar la semilla real de las 5 tablas de `academia_db` definida en `internal/web/static/entornos/sql-pg/motor-pg.js` y los estilos base de `bases-entorno.css`; agregar la tarjeta de primera carga con `<progress>` nativo y opción al simulador ligero, el botón rápido al simulador ligero desde la barra del aula, la tabla de resultados accesible dentro de `.table-wrapper` (`role="region" tabindex="0"` con `<caption>` y `<th scope="col">`) y el error en español con detalle técnico de PostgreSQL en un `<details>` desplegable.
- **Panel `/admin` (`Motores reales en el navegador`):** mostrar los indicadores y ficha técnica de `entorno-linux-vm` (`SoloAdmin: true`, `LIN-1` y `LIN-2`) y `entorno-sql-pg` (`SQL-1` a `SQL-8`, sin vista previa exclusiva de admin). Si `FLAGS` sigue gestionándose solo en variables de entorno del servidor, mostrar esta sección en solo lectura coherente con `admin.html`; si se habilita persistencia en base, activar los selectores de visibilidad de la maqueta.

## 30. Entorno de Programación (IDE moderno del estudiante)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Unifica el entorno de `internal/web/static/entornos/programacion/` (10 lenguajes: `4` motores reales en el navegador y `6` intérpretes propios verificados).

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| IDE Python multi-archivo, error y carga Pyodide en PC (`1440 px`) | [Pruebas 4/4 oscuro](30-entorno-programacion-ide/1-ide-pruebas-pc-oscuro.png) · [Pruebas 4/4 claro](30-entorno-programacion-ide/2-ide-pruebas-pc-claro.png) · [Error línea 7 oscuro](30-entorno-programacion-ide/3-ide-error-linea-pc-oscuro.png) · [Error línea 7 claro](30-entorno-programacion-ide/4-ide-error-linea-pc-claro.png) · [Carga Pyodide oscuro](30-entorno-programacion-ide/5-ide-pyodide-carga-pc-oscuro.png) · [Carga Pyodide claro](30-entorno-programacion-ide/6-ide-pyodide-carga-pc-claro.png) | Árbol `main.py` / `utilidades.py` / `datos.json`, barra de acciones (`Copiar código`, `Ordenar sangría`, `Restaurar inicio`), pestañas `Pruebas del reto` / `Salida` / `Variables`, error en línea 7 (`NameError`) con traza desplegable en `<details>` y progreso nativo `<progress>` para Pyodide `314.0.8` (`72 %`, `4,5 de 6,3 MB`) |
| Ensamblador RISC-V, TypeScript 6.0.3 y diálogo nativo en PC (`1440 px`) | [RISC-V oscuro](30-entorno-programacion-ide/7-ide-asm-registros-pc-oscuro.png) · [RISC-V claro](30-entorno-programacion-ide/8-ide-asm-registros-pc-claro.png) · [TypeScript oscuro](30-entorno-programacion-ide/9-ide-ts-tipos-pc-oscuro.png) · [TypeScript claro](30-entorno-programacion-ide/10-ide-ts-tipos-pc-claro.png) · [Diálogo restaurar oscuro](30-entorno-programacion-ide/11-ide-dialogo-restaurar-pc-oscuro.png) · [Diálogo restaurar claro](30-entorno-programacion-ide/12-ide-dialogo-restaurar-pc-claro.png) | Inspector `Registros y pila` para RISC-V `RV32IM`, diagnóstico `TS2322` en línea con pestañas `Pruebas` / `Salida` / `Tipos` en TypeScript `6.0.3`, barras de símbolos por lenguaje y diálogo modal nativo `<dialog>` que muestra el archivo activo (`programa.s` o `pedido.ts`) |
| Versión móvil (`390 px`) | [Editor oscuro](30-entorno-programacion-ide/13-ide-editor-movil-oscuro.png) · [Editor claro](30-entorno-programacion-ide/14-ide-editor-movil-claro.png) · [Pruebas oscuro](30-entorno-programacion-ide/15-ide-pruebas-movil-oscuro.png) · [Pruebas claro](30-entorno-programacion-ide/16-ide-pruebas-movil-claro.png) | Pestañas `Reto` / `Código`, archivos desplazables, 7 teclas táctiles de Python (`(`, `)`, `"`, `:`, `=`, `#`, `⇥`) y tarjetas apiladas para el error en línea 7 y los resultados de `Pruebas` / `Salida` / `Variables`, con controles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-ide-programacion-pc.html](30-entorno-programacion-ide/fuente/1-ide-programacion-pc.html) · [2-ide-motores-y-dialogo-pc.html](30-entorno-programacion-ide/fuente/2-ide-motores-y-dialogo-pc.html) · [3-ide-programacion-movil.html](30-entorno-programacion-ide/fuente/3-ide-programacion-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Conservar los 10 lenguajes y sus motores actuales:** respetar `internal/web/static/entornos/programacion/` (`4` motores reales: Python 3.14 Pyodide `314.0.8`, JavaScript, TypeScript `6.0.3` y Lua 5.4 Wasmoon; `6` intérpretes/compiladores propios verificados). Activar el explorador multi-archivo solo cuando el reto defina varios archivos.
- **Accesibilidad y patrones web:** usar barra `role="toolbar"` con `role="group"` y aviso externo `role="status"`, pestañas `role="tablist"` en una sola fila sin `aria-controls`, `<progress>` nativo sin texto interno ni `tabindex` para la carga de Pyodide, `<details>` para trazas técnicas, tablas dentro de `.table-wrapper` (`role="region" tabindex="0"` con `<caption>` y `<th scope="col">`), y `<dialog>` nativo con `showModal()`, `autofocus` en `Cancelar`, sin `role="dialog"` ni `aria-modal`.
- **Inspectores por lenguaje y móvil:** mostrar `Registros y pila` para `asm` RISC-V `RV32IM`, pestaña `Tipos` con errores en línea para `ts` `6.0.3`, barras de símbolos adaptadas al lenguaje y mantener las teclas táctiles `≥ 44 px` en móvil preservando la sangría real de Python.

## 31. Git real en VM Alpine + vista tipo GitHub interna (`git-vm`)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Propone la evolución real de `04 · Git y GitHub` (`entorno-git-vm`, inicialmente solo para cuentas de administrador) reutilizando la base **Alpine 3.21 + v86 0.5.530 + xterm.js 6.0.0** de `internal/web/static/entornos/linux-vm/`.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Terminal Git real en VM, carga y error en PC (`1440 px`) | [Terminal oscuro](31-git-real-vm-y-github/1-git-vm-terminal-pc-oscuro.png) · [Terminal claro](31-git-real-vm-y-github/2-git-vm-terminal-pc-claro.png) · [Carga oscuro](31-git-real-vm-y-github/3-git-vm-carga-pc-oscuro.png) · [Carga claro](31-git-real-vm-y-github/4-git-vm-carga-pc-claro.png) · [Error oscuro](31-git-real-vm-y-github/5-git-vm-error-pc-oscuro.png) · [Error claro](31-git-real-vm-y-github/6-git-vm-error-pc-claro.png) | Guía de `GIT-9.1.1` con botón `Copiar`, terminal Linux + Git 2.47 conectada al remoto *bare* `/srv/remotos/equipo/tienda.git` sin internet, grafo SVG sincronizado vía `ttyS1`, tarjeta de primera carga (`69 %`, `5,4 de 7,8 MB`) con `<progress>` nativo y pantalla de error recuperable con salto al simulador ligero (`60 KB`) |
| Vista remota interna: PR #14, conflicto y fusión en PC (`1440 px`) | [PR #14 oscuro](31-git-real-vm-y-github/7-github-pr-diff-pc-oscuro.png) · [PR #14 claro](31-git-real-vm-y-github/8-github-pr-diff-pc-claro.png) · [Conflicto oscuro](31-git-real-vm-y-github/9-github-pr-conflicto-pc-oscuro.png) · [Conflicto claro](31-git-real-vm-y-github/10-github-pr-conflicto-pc-claro.png) · [Diálogo oscuro](31-git-real-vm-y-github/11-github-pr-merge-dialogo-pc-oscuro.png) · [Diálogo claro](31-git-real-vm-y-github/12-github-pr-merge-dialogo-pc-claro.png) | Interfaz tipo GitHub sin cuentas externas con pestañas `Archivos cambiados (2)` / `Conversación (2)` / `Commits (2)`, diffs unificados desplegables en `<details>`, escenario real de conflicto `GIT-10.3.2` (`precios.js` y `README.md`) con botón bloqueado `aria-disabled="true"` y `<dialog>` modal nativo para elegir `git merge --no-ff` o `Squash` |
| Versión móvil (`390 px`) | [Terminal oscuro](31-git-real-vm-y-github/13-git-vm-terminal-movil-oscuro.png) · [Terminal claro](31-git-real-vm-y-github/14-git-vm-terminal-movil-claro.png) · [PR y diff oscuro](31-git-real-vm-y-github/15-github-pr-movil-oscuro.png) · [PR y diff claro](31-git-real-vm-y-github/16-github-pr-movil-claro.png) | Pestañas `Reto` / `Terminal` / `Remoto PR`, fila táctil con 8 teclas rápidas (`Tab`, `Ctrl+C`, `↑`, `git status`, `git add .`, `git commit`, `git push`, `git log`), diff desplazable accesible y diálogo nativo de fusión con controles `≥ 44 px` (`0 px` de desborde en `390` y `360 px`) |

**Programado (2026-12-31).** Cambia respecto a la maqueta: vale para los 48 retos, no solo `GIT-9` y `GIT-10`; no aparecen las «4/4 pruebas» ni el revisor inventado, porque ahí no corre ninguna prueba: la revisión dice lo que Git sabe (si choca o no); y el botón `Copiar` del aula no se añade, porque se practica escribiendo.

**Fuentes HTML interactivas:** [1-git-vm-terminal-y-remoto-pc.html](31-git-real-vm-y-github/fuente/1-git-vm-terminal-y-remoto-pc.html) · [2-git-github-interno-pr-pc.html](31-git-real-vm-y-github/fuente/2-git-github-interno-pr-pc.html) · [3-git-vm-y-github-movil.html](31-git-real-vm-y-github/fuente/3-git-vm-y-github-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Interruptor y vuelta atrás:** proponer `entorno-git-vm` inicialmente solo para cuentas de administrador (igual que `entorno-linux-vm`), conservando siempre el botón de 1 clic hacia el simulador ligero `git-sim.js` (`~60 KB`) sin perder avance.
- **VM y remoto *bare* 100 % locales:** reutilizar `v86 0.5.530`, Alpine 3.21 y `xterm.js 6.0.0` en una instantánea dedicada `imagen-git-1.0.0/estado.zst` (`~7,8 MB` primera carga, `~0,18 s` desde caché, VM fija de `96 MB`) con Git 2.47 y un repositorio *bare* en `/srv/remotos/equipo/tienda.git` configurado como `origin`. Leer ramas, commits, diffs y conflictos por `ttyS1` (`nexus-agente`), sin red externa ni cuentas de terceros.
- **Accesibilidad y patrones web:** usar pestañas `role="tablist"` en una sola fila sin `aria-controls`, `<progress>` nativo sin texto interno ni `tabindex`, `<details>` para diffs sin encabezados dentro de `<summary>`, botón copiar con `command="--copy"` + `commandfor` y aviso `role="status"` externo (con fallback `click` y `\u00A0`), tablas dentro de `.table-wrapper` (`role="region" tabindex="0"` con `<caption>` y `<th scope="col">`), `<dialog>` nativo con `showModal()`, `autofocus` en `Cancelar`, sin `role="dialog"` ni `aria-modal`, y las 8 teclas táctiles `≥ 44 px` en móvil.
- **Consumo de memoria en móvil (ajuste 2026-12-30):** la maqueta móvil avisa de `~185 MB` de uso y mantiene a mano el botón **`Ligero (60 KB)`**; probar en teléfonos sencillos antes de ofrecer `entorno-git-vm` en móvil.

## 32. Desarrollo Web y APIs (Práctica web + Cliente de API)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Renueva la ergonomía de `02 · Web: frontend y backend` (`entorno-web` y `entorno-api`, `48` retos en `WEB-1`..`WEB-10`) conservando los motores ligeros ya existentes en el navegador.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Práctica web full-stack en PC (`1440 px`) | [Full-stack oscuro](32-desarrollo-web-y-api/1-web-fullstack-red-pc-oscuro.png) · [Full-stack claro](32-desarrollo-web-y-api/2-web-fullstack-red-pc-claro.png) · [Vista 390 px oscuro](32-desarrollo-web-y-api/3-web-preview-movil-pc-oscuro.png) · [Vista 390 px claro](32-desarrollo-web-y-api/4-web-preview-movil-pc-claro.png) · [Error oscuro](32-desarrollo-web-y-api/5-web-error-consola-pc-oscuro.png) · [Error claro](32-desarrollo-web-y-api/6-web-error-consola-pc-claro.png) | Editor multiarchivo con numeración de líneas (`index.html`, `styles.css`, `servidor.js`, `app.js`), barra de vista previa con conmutador `Escritorio`/`Móvil 390 px` (`WEB-10.1.3`) y fondo claro/oscuro independiente (`color-scheme` + fondo explícito), bandeja **Consola y Red** separando errores del DOM y listando llamadas `fetch()` hacia `servidor.js`, y error resaltado en línea 14 (`WEB-10.3.3`) |
| Cliente de API moderno en PC (`1440 px`) | [POST 201 oscuro](32-desarrollo-web-y-api/7-api-post-201-pc-oscuro.png) · [POST 201 claro](32-desarrollo-web-y-api/8-api-post-201-pc-claro.png) · [RFC 9457 oscuro](32-desarrollo-web-y-api/9-api-rfc9457-422-pc-oscuro.png) · [RFC 9457 claro](32-desarrollo-web-y-api/10-api-rfc9457-422-pc-claro.png) · [Límite 429 oscuro](32-desarrollo-web-y-api/11-api-limite-429-pc-oscuro.png) · [Límite 429 claro](32-desarrollo-web-y-api/12-api-limite-429-pc-claro.png) | Columna colapsable **Colección de rutas** (14 operaciones reales de `api-sim.js`), presets `Sin token`/`Usuario`/`Admin` (`401`/`403`/`200`), selector de método HTTP moderno (`appearance: base-select` con respaldo nativo), pestañas `Cuerpo JSON`/`Cabeceras`/`cURL` copiable, ficha explicativa de `201`, `422 RFC 9457` y recuperación destacada de `429` |
| Versión móvil (`390 px`) | [Práctica web oscuro](32-desarrollo-web-y-api/13-web-practica-movil-oscuro.png) · [Práctica web claro](32-desarrollo-web-y-api/14-web-practica-movil-claro.png) · [Cliente API oscuro](32-desarrollo-web-y-api/15-api-cliente-movil-oscuro.png) · [Cliente API claro](32-desarrollo-web-y-api/16-api-cliente-movil-claro.png) | Pestañas de 1 fila (`Reto` / `Código` / `Vista previa`), cuadrícula **2×2 de archivos** (los 4 visibles sin recorte), barra táctil de símbolos web (`<`, `>`, `/`, `{`, `}`, `;`), cliente REST apilado con presets, cuota y controles `≥ 44×44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-web-practica-fullstack-pc.html](32-desarrollo-web-y-api/fuente/1-web-practica-fullstack-pc.html) · [2-api-cliente-rest-pc.html](32-desarrollo-web-y-api/fuente/2-api-cliente-rest-pc.html) · [3-web-y-api-movil.html](32-desarrollo-web-y-api/fuente/3-web-y-api-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Conservar motores ligeros (`entorno-web` y `entorno-api`):** en `entornos/web/` (`25 KB`, CSP `preview-web`) mantener `<iframe sandbox="allow-scripts" srcdoc="...">`, `WebBucles.proteger` y la intercepción de `window.fetch` hacia `servidor.js` (no añadir WebContainers ni VM Node pesada). En `entornos/api/` (`22 KB`, CSP `estricto`) mantener `ApiSim`.
- **Nuevas capacidades de interfaz:** añadir numeración de líneas y barra de vista previa (`Escritorio` / `Móvil 390 px` + fondo claro/oscuro propagado explícitamente al `srcdoc` vía `postMessage` o clase), bandeja **Consola y Red**, colección colapsable de rutas, presets `Sin token`/`Usuario`/`Admin`, selector `<select>` con `@supports (appearance: base-select)` y respaldo nativo, y pestañas `Cuerpo JSON`/`Cabeceras`/`cURL`.
- **Accesibilidad y patrones web:** usar pestañas `role="tablist"` sin `aria-controls`, `<summary>` sin encabezados internos, botones de copia con `command="--copy"` y hermano `role="status"`, tablas dentro de `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, `font-variant-ligatures: none` en monoespaciado, cuadrícula 2×2 de archivos y controles táctiles `≥ 44×44 px` en móvil.
- **Sin tiempos inventados (ajuste 2026-12-30):** no mostrar latencias en `ms` si no se miden de verdad; enseñar solo el estado HTTP, el peso real en bytes y la etiqueta `Motor local` (o `Local` en móvil).

## 33. Docker y Contenedores (Terminal, Topología e Inspector de Capas)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Renueva la ergonomía de `06 · Docker y Contenedores` (`entorno-docker`, `140 KB`, CSP estricto, `96` retos en `DOCK-1`..`DOCK-8`) conservando el motor en RAM y aprovechando los datos que ya expone `sim.state()`.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Terminal, topología Compose y modal real en PC (`1440 px`) | [Compose oscuro](33-docker-y-contenedores/1-docker-compose-topologia-pc-oscuro.png) · [Compose claro](33-docker-y-contenedores/2-docker-compose-topologia-pc-claro.png) · [Fallo red oscuro](33-docker-y-contenedores/3-docker-fallo-red-logs-pc-oscuro.png) · [Fallo red claro](33-docker-y-contenedores/4-docker-fallo-red-logs-pc-claro.png) · [Docker real oscuro](33-docker-y-contenedores/5-docker-real-dialogo-pc-oscuro.png) · [Docker real claro](33-docker-y-contenedores/6-docker-real-dialogo-pc-claro.png) | Barra lateral de recursos, editor YAML (`compose.yml`, `.env`, `Dockerfile`) con validación `parseCompose`, topología SVG `Host → web → cache → db → pg_datos` en `app-net`, alerta de fallo en red `bridge` sin DNS interno + `Restarting (1)`, logs separados y modal nativo `Hazlo con Docker real` |
| Dockerfile, inspector de capas y multi-stage en PC (`1440 px`) | [Slim oscuro](33-docker-y-contenedores/7-docker-imagen-slim-capas-pc-oscuro.png) · [Slim claro](33-docker-y-contenedores/8-docker-imagen-slim-capas-pc-claro.png) · [Pesada oscuro](33-docker-y-contenedores/9-docker-lint-pesada-pc-oscuro.png) · [Pesada claro](33-docker-y-contenedores/10-docker-lint-pesada-pc-claro.png) · [Multi-stage oscuro](33-docker-y-contenedores/11-docker-multistage-registry-pc-oscuro.png) · [Multi-stage claro](33-docker-y-contenedores/12-docker-multistage-registry-pc-claro.png) | Editor `Dockerfile` + lint en vivo (`lintDockerfile`), barra `<progress>` nativa frente a `1.04 GB`, barra apilada proporcional de capas, desglose real de `images[].layers[]` (estado pesada corregido a `4 capas · 0 en caché`), comparativa `builder → final` (`412 MB → 118 MB`) y tabla de `registry.local` |
| Versión móvil (`390 px`) | [Terminal oscuro](33-docker-y-contenedores/13-docker-terminal-movil-oscuro.png) · [Terminal claro](33-docker-y-contenedores/14-docker-terminal-movil-claro.png) · [Inspector oscuro](33-docker-y-contenedores/15-docker-inspector-capas-movil-oscuro.png) · [Inspector claro](33-docker-y-contenedores/16-docker-inspector-capas-movil-claro.png) | Pestañas de 1 fila (`Terminal` / `Archivos` / `Inspector`), atajos táctiles (`ps -a`, `images`, `logs db`, `compose`, `networks`, `build`), subpestañas (`Servicios` / `Capas` / `Red`), tarjetas adaptables con Container Queries y controles `≥ 44×44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-docker-terminal-y-topologia-pc.html](33-docker-y-contenedores/fuente/1-docker-terminal-y-topologia-pc.html) · [2-docker-dockerfile-y-capas-pc.html](33-docker-y-contenedores/fuente/2-docker-dockerfile-y-capas-pc.html) · [3-docker-movil.html](33-docker-y-contenedores/fuente/3-docker-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Conservar `docker-sim.js` (`140 KB`, CSP `estricto`, 96 retos):** no introducir `v86` ni `container2wasm` para `dockerd`; mantener la ejecución en RAM y el modal nativo `Hazlo con Docker real` con comandos copiables.
- **Conectar datos ya existentes de `sim.state()`:** alimentar topología SVG y tarjetas desde `containers[]`, `networks[]` (`driver`, `dns`) y `volumes[]` (`usedBy[]`); el inspector desde `images[].layers[]`, `sizeHuman`, `healthcheck` y `registry{}`; el lint en vivo desde `DockerSim.lintDockerfile()`; y el diagnóstico desde `containers[].logs[]` y `DockerSim.parseCompose()`.
- **Accesibilidad y móvil:** usar `<dialog>` y `<progress>` nativos, pestañas `role="tablist"` sin `aria-controls`, botones de copia con `command="--copy"` y hermano `role="status"`, tablas dentro de `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, `font-variant-ligatures: none`, tarjetas con Container Queries y controles táctiles `≥ 44×44 px` en móvil.
- **Validez en Docker real (ajuste 2026-12-30):** `compose.yml` declara `POSTGRES_DB`, `POSTGRES_USER` y `POSTGRES_PASSWORD` vía variables de entorno (`${DB_PASSWORD}`) y añade `healthcheck` real en `cache` (`redis-cli ping`) y `db` (`pg_isready`) para que `healthy` sea reproducible fuera del simulador.

## 34. Ciberseguridad (Enfoque híbrido: VM Alpine + Python + Consola SOC RFC 5737)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Cierra la modernización visual de las 7 rutas de NEXUS LABS reutilizando los motores reales donde aportan valor (`linux-vm` y `programacion`) y fortaleciendo `entorno-seguridad` para los 64 retos de red aislada RFC 5737.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Consola SOC, mapa RFC 5737 y evidencias en PC (`1440 px`) | [Red aislada oscuro](34-ciberseguridad/1-seg-soc-red-aislada-pc-oscuro.png) · [Red aislada claro](34-ciberseguridad/2-seg-soc-red-aislada-pc-claro.png) · [Bloqueo RoE oscuro](34-ciberseguridad/3-seg-bloqueo-roe-pc-oscuro.png) · [Bloqueo RoE claro](34-ciberseguridad/4-seg-bloqueo-roe-pc-claro.png) · [Evidencias oscuro](34-ciberseguridad/5-seg-evidencias-logs-pc-oscuro.png) · [Evidencias claro](34-ciberseguridad/6-seg-evidencias-logs-pc-claro.png) | Mapa SVG RFC 5737 (`192.0.2.0/24` → `198.51.100.0/24`) con frontera RoE, bloqueo inmediato ante destino externo (`8.8.8.8`), Kill Chain (4 pasos), cortafuegos UFW Blue Team sincronizado con el mapa y visor de evidencias (`auth.log`, `scope.txt`, `notas_roe.md`, `defensa.txt`) |
| VM Alpine real, Python defensivo y CVSS 3.1 en PC (`1440 px`) | [VM Alpine oscuro](34-ciberseguridad/7-seg-vm-alpine-forense-pc-oscuro.png) · [VM Alpine claro](34-ciberseguridad/8-seg-vm-alpine-forense-pc-claro.png) · [Python oscuro](34-ciberseguridad/9-seg-python-detector-pc-oscuro.png) · [Python claro](34-ciberseguridad/10-seg-python-detector-pc-claro.png) · [CVSS oscuro](34-ciberseguridad/11-seg-cvss-reporte-pc-oscuro.png) · [CVSS claro](34-ciberseguridad/12-seg-cvss-reporte-pc-claro.png) | Reutilización de `linux-vm` (`SEG-19`, forense real en Alpine 3.21 con `chmod 444` y `sha256sum`), reutilización de `programacion` (`SEG-20`, script de detección en Python real Pyodide) y calculadora visual CVSS 3.1 (`8.2 · Alta`) + Reporte Purple Team (`SEG-16`) conectados a `calcCvssSimple()` |
| Versión móvil (`390 px`) | [Consola oscuro](34-ciberseguridad/13-seg-consola-movil-oscuro.png) · [Consola claro](34-ciberseguridad/14-seg-consola-movil-claro.png) · [Kill Chain oscuro](34-ciberseguridad/15-seg-killchain-cvss-movil-oscuro.png) · [Kill Chain claro](34-ciberseguridad/16-seg-killchain-cvss-movil-claro.png) | Pestañas de 1 fila (`Consola` / `Kill Chain` / `CVSS / VM`), atajos táctiles (`ls`, `scope`, `grep`, `ss`, `ufw`, `cvss`), tarjeta CVSS `8.2`, resumen de motores integrados y controles `≥ 44×44 px` (`0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-seguridad-consola-soc-pc.html](34-ciberseguridad/fuente/1-seguridad-consola-soc-pc.html) · [2-seguridad-vm-y-reporte-pc.html](34-ciberseguridad/fuente/2-seguridad-vm-y-reporte-pc.html) · [3-seguridad-movil.html](34-ciberseguridad/fuente/3-seguridad-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Enrutamiento híbrido por reto (sin duplicar motores):** `SEG-3`, `SEG-11` y `SEG-19` → `entorno: "linux-vm"` (con respaldo opcional a `linux` si `entorno-linux-vm` está apagado); `SEG-20` → `entorno: "programacion"` (solo Python, alineado con PR **#181**); retos de red `SEG-1`..`SEG-16` → conservar `entornos/seguridad/` (`seguridad-sim.js`, CSP `estricto`, 64 retos RFC 5737).
- **Complementos visuales en `entornos/seguridad/`:** cabecera de motor activo unificada, mapa SVG RFC 5737 sincronizado con `blockedOutOfScope` y `port8080Closed`, visor de evidencias en pestaña sin perder la consola, calculadora visual CVSS 3.1 y Reporte Purple Team conectados a `calcCvssSimple()` y `reporte`.
- **Accesibilidad y móvil:** pestañas `role="tablist"` sin `aria-controls` con subrayado por borde (`::after`), `<details>` sin encabezados dentro de `<summary>`, `<progress>` nativo, botones de copia con `command="--copy"` y hermano `role="status"`, tablas dentro de `.table-wrapper[role="region"][tabindex="0"]`, `font-variant-ligatures: none` y controles táctiles `≥ 44×44 px`.

## 35. Perfil público y portafolio del estudiante (`/u/<alias>`)

Paquete visual aprobado por el dueño el **2026-12-30** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Reúne el **radar heptagonal de las 7 rutas** (`90` niveles, Etapa 20) y las **constancias verificables activas** (Etapa 28) en un enlace compartible, privado por defecto y sin exponer correos.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Vista pública `/u/<alias>` en PC (`1440 px`) | [Activo oscuro](35-portafolio-publico/1-portafolio-activo-pc-oscuro.png) · [Activo claro](35-portafolio-publico/2-portafolio-activo-pc-claro.png) · [Inicio oscuro](35-portafolio-publico/3-portafolio-inicio-pc-oscuro.png) · [Inicio claro](35-portafolio-publico/4-portafolio-inicio-pc-claro.png) · [Privado oscuro](35-portafolio-publico/5-portafolio-privado-pc-oscuro.png) · [Privado claro](35-portafolio-publico/6-portafolio-privado-pc-claro.png) | Portafolio activo `/u/camila-r` (`68/90 · 76 %`, radar SVG con los 7 colores de ruta, 3 constancias verificables, evidencias y `@media print`), inicio sereno `/u/diego-m` (`3/90 · 3 %` con `<progress>`) y tarjeta neutral con candado para perfil privado, ocultado o inexistente |
| Mi cuenta (`/cuenta`), diálogo y `/admin/portafolios` en PC (`1440 px`) | [Mi cuenta oscuro](35-portafolio-publico/7-cuenta-portafolio-pc-oscuro.png) · [Mi cuenta claro](35-portafolio-publico/8-cuenta-portafolio-pc-claro.png) · [Error + diálogo oscuro](35-portafolio-publico/9-cuenta-error-dialogo-pc-oscuro.png) · [Error + diálogo claro](35-portafolio-publico/10-cuenta-error-dialogo-pc-claro.png) · [Admin oscuro](35-portafolio-publico/11-admin-portafolios-pc-oscuro.png) · [Admin claro](35-portafolio-publico/12-admin-portafolios-pc-claro.png) | Interruptores por bloque visible, alias único con error accesible y sugerencias clicables (`camila-dev`, `camila-2026`), `<dialog>` nativo para volver a privado y tabla `/admin/portafolios` sin correos con filtros (`Todos`, `Públicos`, `Ocultados`) y moderación reversible (`admin_activity`) |
| Versión móvil (`390 px`) | [Portafolio oscuro](35-portafolio-publico/13-portafolio-movil-oscuro.png) · [Portafolio claro](35-portafolio-publico/14-portafolio-movil-claro.png) · [Mi cuenta oscuro](35-portafolio-publico/15-cuenta-portafolio-movil-oscuro.png) · [Mi cuenta claro](35-portafolio-publico/16-cuenta-portafolio-movil-claro.png) | Vista pública compacta con radar, constancia destacada, copia/impresión y panel táctil de `/cuenta` con interruptores y confirmación modal (`≥ 44×44 px` y `0 px` de desborde en `390` y `360 px`) |

**Programado (2026-12-31).** Cambia respecto a la maqueta: en Mi cuenta se marca qué se ve y se pulsa «Publicar» o «Guardar» (sin interruptores que cambian solos); no dice «Portafolio verificado», porque los retos se comprueban en el navegador del alumno; el panel enseña la frase de cada uno en vez de cuántas constancias tiene, que es lo que hay que revisar. El radar tiene ya las 8 rutas.

**Fuentes HTML interactivas:** [1-portafolio-publico-pc.html](35-portafolio-publico/fuente/1-portafolio-publico-pc.html) · [2-portafolio-cuenta-y-admin-pc.html](35-portafolio-publico/fuente/2-portafolio-cuenta-y-admin-pc.html) · [3-portafolio-movil.html](35-portafolio-publico/fuente/3-portafolio-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Bandera `FLAGS=portafolio-publico` y privacidad por defecto:** toda cuenta nace con `public_enabled = false`. Alias único de `3` a `30` caracteres (`[a-z0-9-]`), rechazando reservados (`admin`, `soporte`, `api`, `cuenta`, `rutas`, `u`) y devolviendo sugerencias libres en conflicto.
- **Anti-enumeración y cero datos sensibles:** `GET /u/{alias}` devuelve la misma tarjeta neutral con candado (HTTP `404`) si la bandera está apagada, la cuenta es privada, fue ocultada por moderación o el alias no existe. Nunca exponer correo, hash de contraseña, intentos fallidos ni fecha exacta de último acceso en `/u/{alias}` ni en `/admin/portafolios`.
- **Reutilización y moderación reversible:** reutilizar el radar heptagonal de las 7 rutas (`90` niveles, Etapa 20) y las constancias verificables activas (Etapa 28). En `/admin/portafolios`, `Ocultar enlace` y `Restaurar` dejan registro en `admin_activity` sin borrar cuentas ni progreso.
- **Accesibilidad, impresión y móvil:** incluir `@media print` en `/u/{alias}`, `<dialog>` nativo sin `role="dialog"` ni `aria-modal` con `autofocus` en `Cancelar`, interruptores nativos con respaldo visual, botones de copia con `command="--copy"` y hermano `role="status"`, tabla dentro de `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, y controles táctiles `≥ 44×44 px` en móvil.

## 36. Ruta SEO y GEO (Buscadores e IA generativa)

Paquete visual aprobado por el dueño el **2026-12-31** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Complementa los niveles iniciales `SEO-1..3` ya unidos en `develop` (PRs `#210`, `#220` y `#224`) añadiendo identidad cromática propia, el aula con inspector especializado y la adaptación global a `8` rutas.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Aula `SEO y GEO` en PC (`1440 px`) | [SERP y JSON-LD oscuro](36-seo-y-geo/1-seo-serp-jsonld-pc-oscuro.png) · [SERP y JSON-LD claro](36-seo-y-geo/2-seo-serp-jsonld-pc-claro.png) · [llms.txt e IA oscuro](36-seo-y-geo/3-seo-geo-ia-pc-oscuro.png) · [llms.txt e IA claro](36-seo-y-geo/4-seo-geo-ia-pc-claro.png) · [Error rastreo oscuro](36-seo-y-geo/5-seo-error-rastreo-pc-oscuro.png) · [Error rastreo claro](36-seo-y-geo/6-seo-error-rastreo-pc-claro.png) | Editor multiarchivo (`index.html`, `schema.json`, `robots.txt`, `sitemap.xml`, `llms.txt`) e inspector en 4 pestañas (`Buscador (SERP)` + Open Graph `1200×630`, `IA (GEO)` con índice `92/100` y rastreadores, `JSON-LD` y `Rastreo` con alerta `Disallow: /` y corrección guiada en vivo) |
| Mapa `/rutas/seo`, Portada `4×2`, Radar octagonal y `/admin` en PC (`1440 px`) | [Mapa ruta oscuro](36-seo-y-geo/7-ruta-seo-geo-pc-oscuro.png) · [Mapa ruta claro](36-seo-y-geo/8-ruta-seo-geo-pc-claro.png) · [Portada y radar oscuro](36-seo-y-geo/9-portada-radar-8-rutas-pc-oscuro.png) · [Portada y radar claro](36-seo-y-geo/10-portada-radar-8-rutas-pc-claro.png) · [Admin oscuro](36-seo-y-geo/11-admin-ruta-08-pc-oscuro.png) · [Admin claro](36-seo-y-geo/12-admin-ruta-08-pc-claro.png) | Mapa completo de `3` partes / `10` niveles (`6/10` en curso), portada equilibrada `4×2` sin tarjetas huérfanas con `--ruta-seo` ámbar dorado, radar octagonal de `8` ejes y `100` niveles exactos (`74/100`) y fila de activación/pausa en `/admin` |
| Versión móvil (`390 px`) | [Aula móvil oscuro](36-seo-y-geo/13-seo-aula-movil-oscuro.png) · [Aula móvil claro](36-seo-y-geo/14-seo-aula-movil-claro.png) · [Ruta y radar oscuro](36-seo-y-geo/15-seo-ruta-radar-movil-oscuro.png) · [Ruta y radar claro](36-seo-y-geo/16-seo-ruta-radar-movil-claro.png) | Aula táctil con pestañas de 1 fila (`IA (GEO)` / `Código` / `SERP` / `Rastreo`), selector rápido de archivos, barra inferior de copiado/comprobación y radar octagonal adaptado (`≥ 44×44 px` y `0 px` de desborde en `390` y `360 px`) |

**Fuentes HTML interactivas:** [1-aula-seo-geo-pc.html](36-seo-y-geo/fuente/1-aula-seo-geo-pc.html) · [2-ruta-radar-admin-pc.html](36-seo-y-geo/fuente/2-ruta-radar-admin-pc.html) · [3-seo-geo-movil.html](36-seo-y-geo/fuente/3-seo-geo-movil.html).

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Alineación con lo ya unido en `develop` (PRs `#210`, `#220` y `#224`):** conservar el `Slug: "seo"`, la posición pedagógica en `internal/web/routes.go` (tras `web`) y los niveles `SEO-1..3` existentes.
- **Tokens y diseño global para `8` rutas:** añadir `--ruta-seo` (`#facc15` en oscuro con tinta `#1a1202`; `#854d0e` en claro con tinta `#ffffff`) y `[data-ruta="seo"]` en `internal/web/static/css/app.css`; adaptar la portada a cuadrícula `4×2` sin tarjetas huérfanas; añadir `nombresCortos["seo"] = "SEO/GEO"` en `internal/web/radar.go` (el octógono de `8` ejes ya se calcula dinámicamente).
- **Inspector SEO y GEO en el aula:** incorporar las `4` vistas (**Buscador SERP + Open Graph `1200×630`**, **IA (GEO) con `llms.txt` y citabilidad**, **JSON-LD** y **Rastreo con `robots.txt`/`noindex`**), bien extendiendo `entorno-web` para los retos de `seo` o detrás de `FLAGS=entorno-seo` (`seo-sim.js`, CSP `estricto`, `panel_propio: true`, 100 % en memoria sin red) conforme crezca la ruta hasta `10` niveles.
- **Accesibilidad y móvil:** pestañas `role="tablist"` en 1 fila sin `aria-controls` con subrayado por borde (`::after`), `<details>`/`<summary>` sin encabezados internos, `<progress>` nativo, botones de copia con `command="--copy"` y hermano `role="status"`, tablas dentro de `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, `font-variant-ligatures: none` y controles táctiles `≥ 44×44 px` en móvil.

## 37. Ruta Pruebas y Calidad (QA)

Paquete visual aprobado por el dueño el **2026-12-31** a partir del encargo de `docs/sesiones/2026-12-31-respuesta-4-rutas.md`, en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro, con `0` errores, contraste WCAG AA y controles táctiles `≥ 44 px`. Mantiene intactos los moldes oficiales (`ruta.html`, `inicio.html`, `home.html`, `admin.html`) y el isotipo oficial `N` de NEXUS LABS.

| Vista | Capturas (oscuro / claro / estados) | Qué propone |
|---|---|---|
| Aula QA pruebas en PC (`1440 px`) | [Fallo oscuro](37-qa-pruebas-y-calidad/1-qa-fallo-pc-oscuro.png) · [Fallo claro](37-qa-pruebas-y-calidad/2-qa-fallo-pc-claro.png) · [Falso verde oscuro](37-qa-pruebas-y-calidad/3-qa-falso-verde-pc-oscuro.png) · [Falso verde claro](37-qa-pruebas-y-calidad/4-qa-falso-verde-pc-claro.png) · [Aprobado oscuro](37-qa-pruebas-y-calidad/5-qa-aprobado-pc-oscuro.png) · [Aprobado claro](37-qa-pruebas-y-calidad/6-qa-aprobado-pc-claro.png) · [Carga oscuro](37-qa-pruebas-y-calidad/7-qa-carga-pc-oscuro.png) · [Carga claro](37-qa-pruebas-y-calidad/8-qa-carga-pc-claro.png) | Fallo `QA-2` con línea, esperado y obtenido; estado clave **falso verde** en dos pasos (`QA-3`); reto aprobado (`QA-3`); y primera descarga de paquetes Python (`2,07 MB`) con `<progress>` |
| Cobertura, mutación y errores en PC (`1440 px`) | [Cobertura oscuro](37-qa-pruebas-y-calidad/9-qa-cobertura-pc-oscuro.png) · [Cobertura claro](37-qa-pruebas-y-calidad/10-qa-cobertura-pc-claro.png) · [Mutación oscuro](37-qa-pruebas-y-calidad/11-qa-mutacion-pc-oscuro.png) · [Mutación claro](37-qa-pruebas-y-calidad/12-qa-mutacion-pc-claro.png) · [Errores oscuro](37-qa-pruebas-y-calidad/13-qa-errores-pc-oscuro.png) · [Errores claro](37-qa-pruebas-y-calidad/14-qa-errores-pc-claro.png) | Cobertura solo Python (`5/6` líneas = `83 %`, `3/4` ramas = `75 %`), mutación y generador de propiedades con semilla fija `42`, y `5` estados de error incluido corte a los `10 s` |
| Mapa oficial `/rutas/qa` en PC (`1440 px`) | [Estudiante oscuro](37-qa-pruebas-y-calidad/15-ruta-qa-estudiante-pc-oscuro.png) · [Estudiante claro](37-qa-pruebas-y-calidad/16-ruta-qa-estudiante-pc-claro.png) · [Admin oscuro](37-qa-pruebas-y-calidad/17-ruta-qa-admin-pc-oscuro.png) · [Admin claro](37-qa-pruebas-y-calidad/18-ruta-qa-admin-pc-claro.png) | Molde oficial `ruta.html` con selector superior horizontal de `4` partes, candados para `Estudiante`, y franja `Modo administrador` con acceso directo a cada nivel |
| `/inicio` por rol, Portada `/` y escala neutra 12 en PC (`1440 px`) | [Inicio est. oscuro](37-qa-pruebas-y-calidad/19-inicio-estudiante-9-pc-oscuro.png) · [Inicio est. claro](37-qa-pruebas-y-calidad/20-inicio-estudiante-9-pc-claro.png) · [Inicio admin oscuro](37-qa-pruebas-y-calidad/21-inicio-admin-9-pc-oscuro.png) · [Inicio admin claro](37-qa-pruebas-y-calidad/22-inicio-admin-9-pc-claro.png) · [Portada oscuro](37-qa-pruebas-y-calidad/23-portada-9-rutas-pc-oscuro.png) · [Portada claro](37-qa-pruebas-y-calidad/24-portada-9-rutas-pc-claro.png) · [Escala 12 oscuro](37-qa-pruebas-y-calidad/25-escala-12-rutas-pc-oscuro.png) · [Escala 12 claro](37-qa-pruebas-y-calidad/26-escala-12-rutas-pc-claro.png) | `/inicio` idéntico diferenciado por rol (`Estudiante` / `Administrador` + botón `Panel admin` y radar de `9` ejes), Portada `/` independiente `4+4+1` y comprobación neutra de escala `4×3` con radar de `12` ejes y numeración `09` a `12` |
| Panel `/admin` dedicado en PC (`1440 px`) | [Apagada oscuro](37-qa-pruebas-y-calidad/27-admin-9-rutas-apagada-pc-oscuro.png) · [Apagada claro](37-qa-pruebas-y-calidad/28-admin-9-rutas-apagada-pc-claro.png) · [Activa oscuro](37-qa-pruebas-y-calidad/29-admin-9-rutas-activa-pc-oscuro.png) · [Activa claro](37-qa-pruebas-y-calidad/30-admin-9-rutas-activa-pc-claro.png) | Molde oficial `admin.html` en `2` columnas con los `4` KPIs: estado `8 de 9` sin publicar (`entorno-qa` apagado) y `9 de 9` publicada con tabla `FLAGS` abierta |
| Versión móvil (`390 px`) | [Aula móvil oscuro](37-qa-pruebas-y-calidad/31-qa-aula-movil-oscuro.png) · [Aula móvil claro](37-qa-pruebas-y-calidad/32-qa-aula-movil-claro.png) · [Cob./mut. oscuro](37-qa-pruebas-y-calidad/33-qa-cob-mut-movil-oscuro.png) · [Cob./mut. claro](37-qa-pruebas-y-calidad/34-qa-cob-mut-movil-claro.png) · [Ruta/radar oscuro](37-qa-pruebas-y-calidad/35-qa-ruta-radar-movil-oscuro.png) · [Ruta/radar claro](37-qa-pruebas-y-calidad/36-qa-ruta-radar-movil-claro.png) · [Admin móvil oscuro](37-qa-pruebas-y-calidad/37-admin-9-movil-oscuro.png) · [Admin móvil claro](37-qa-pruebas-y-calidad/38-admin-9-movil-claro.png) | Aula QA completa sin recorte de código, cobertura `83 %` y mutación, `/rutas/qa` con radar de `9` ejes y `/admin` móvil con interruptores táctiles `≥ 44×44 px` |

**Fuentes HTML interactivas:** [1-aula-qa-pruebas-pc.html](37-qa-pruebas-y-calidad/fuente/1-aula-qa-pruebas-pc.html) · [2-aula-qa-cobertura-mutacion-pc.html](37-qa-pruebas-y-calidad/fuente/2-aula-qa-cobertura-mutacion-pc.html) · [3-ruta-qa-pc.html](37-qa-pruebas-y-calidad/fuente/3-ruta-qa-pc.html) · [4-portada-e-inicio-pc.html](37-qa-pruebas-y-calidad/fuente/4-portada-e-inicio-pc.html) · [5-panel-admin-pc.html](37-qa-pruebas-y-calidad/fuente/5-panel-admin-pc.html) · [6-qa-movil.html](37-qa-pruebas-y-calidad/fuente/6-qa-movil.html).

### Propuesta de 10 niveles (`QA-1` a `QA-10`)

**4 partes · 10 niveles · 40 retos** (requisito previo: `LOG-7` y `LOG-20`). Todos los ejemplos usan `envio.py` (`costo_envio(total, socio)`).

| Parte | Nivel | Título | Enfoque principal | Retos |
| :--- | :--- | :--- | :--- | :---: |
| Parte 1 · Empezar a probar | `QA-1` | Qué es probar | Caso, resultado esperado y obtenido; redactar un aviso de fallo reproducible | 4 |
| Parte 1 · Empezar a probar | `QA-2` | Tu primera prueba con pytest | Preparar, actuar y comprobar; leer un fallo con línea, esperado y obtenido | 4 |
| Parte 1 · Empezar a probar | `QA-3` | Elegir buenos casos | Grupos, límites y tablas con `parametrize` para atrapar errores de borde | 4 |
| Parte 2 · Probar con orden | `QA-4` | Errores esperados y preparación compartida | Comprobar excepciones con `pytest.raises` y reutilizar datos con `fixture` | 4 |
| Parte 2 · Probar con orden | `QA-5` | La prueba primero (TDD) | Ciclo rojo, verde y ordenar escribiendo el comportamiento antes del código | 4 |
| Parte 2 · Probar con orden | `QA-6` | Dobles y pruebas inestables | Sustituir reloj, azar y servicios; entender por qué una prueba falla a veces | 4 |
| Parte 3 · ¿Tus pruebas sirven? | `QA-7` | Cobertura | Líneas y ramas en Python (`83 %`, `5 / 6` líneas); por qué 100 % no significa sin errores | 4 |
| Parte 3 · ¿Tus pruebas sirven? | `QA-8` | Mutación y propiedades | Cambiar el código a propósito y comprobar con semilla fija si tus pruebas lo notan | 4 |
| Parte 4 · El sistema entero | `QA-9` | Contrato y pantalla | Respuesta de una API simulada, y botones, textos y accesibilidad de una página web | 4 |
| Parte 4 · El sistema entero | `QA-10` | Proyecto final | Plan, batería de pruebas y aviso de fallo reproducible de una tienda pequeña | 4 |

**Notas clave para Claude Code:**
- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Color oficial y radar:** añadir `--ruta-qa` esmeralda (`#34d399` en oscuro con tinta `#032217`; `#065f46` en claro con tinta `#ffffff`) y `nombresCortos["qa"] = "QA"` en `internal/web/radar.go`.
- **Motor y bandera `FLAGS=entorno-qa`:** interruptor apagado por defecto hasta completar revisión. Reutiliza Pyodide `314.0.8` y descarga una sola vez ruedas puras Python de `pytest 9.2` + `coverage 7.18` (`2,07 MB`, cobertura solo de Python). Corte por ejecución a los `10 s`. Mutación y generador con semilla fija `42` propios en memoria, sin dependencias pesadas.
- **Falso verde y errores:** evaluación en dos pasos (comprobar contra la versión correcta y contra la versión con fallo plantado) y `5` estados de error explícitos.
- **Moldes oficiales y escala neutra:** respetar `ruta.html`, `inicio.html`, `home.html`, `admin.html` y el isotipo oficial `N`. No adelantar rutas futuras (`10`, `11`, `12` neutros) ni fijar un total estático de niveles de la academia.
- **Accesibilidad y móvil:** pestañas `role="tablist"` en `1` fila, `<progress>` nativo, `<details>`/`<summary>` sin encabezados internos, tablas dentro de `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, `font-variant-ligatures: none` y controles táctiles `≥ 44×44 px` en móvil.

## Comparativas de referencia (2026-12-23)

Estudios visuales y funcionales tomados como **contexto histórico** antes de los PRs #46–#73 (cuando aún faltaban Bases de Datos SQL/NoSQL, el marco unificado de aula y la Etapa 12). Sus 36 capturas viven en `comparativas/capturas/` (las 6 de entornos v2.5 apuntan directamente a `8-entornos-herramientas-v2-5/` para no duplicarlas):

| Documento | Qué compara |
|---|---|
| [comparativa_visual.md](comparativas/comparativa_visual.md) | Experiencia visual de escritorio y móvil en `nexus-labs`, `cyberlab-academy` y `operacion-fortaleza` |
| [comparativa_base_datos.md](comparativas/comparativa_base_datos.md) | Las 2 caras y 5 herramientas de Bases de Datos de `operacion-fortaleza` frente a la maqueta SQL v2.5 |
| [comparativa_todos_los_modulos.md](comparativas/comparativa_todos_los_modulos.md) | Comparativa en vivo de los 7 módulos entre `operacion-fortaleza` y `nexus-labs` |
| [entornos_herramientas_reales.md](comparativas/entornos_herramientas_reales.md) | Estado de las 6 maquetas de entornos estilo herramienta real frente al código de ese momento |

