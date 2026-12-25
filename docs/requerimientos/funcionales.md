# Requerimientos funcionales y brecha de migración

## 1. Principios docentes y de producto (no negociables)

1. **Enfoque desde cero:** cada ruta técnica (Programación, Web, Bases de datos, Git, Linux y Docker) se explica a una persona que nunca ha visto el tema, avanzando paso a paso desde lo cotidiano hasta lo avanzado.
2. **Ciberseguridad en su propio carril:** los conceptos de seguridad ofensiva y defensiva (**Blue Team**, **Red Team** y **Purple Team**) viven en la ruta 7 (**Ciberseguridad**), sin mezclar terminología de ataques en los primeros niveles de Programación.
3. **Continuidad total de Programación (`LOG-1…LOG-18`):** los **18 niveles y 216 retos** ya migrados en Python y JavaScript se mantienen al 100 % intactos, conservando sus identificadores originales (`LOG-n` y `DOCK-n`) para poder migrar el progreso histórico de la app anterior.
4. **Un solo botón principal por pantalla:** el alumno siempre sabe cuál es el siguiente paso (*«Continuar nivel N»*, *«Comprobar»*, *«Siguiente reto»*), evitando menús recargados.
5. **Cuatro estados obligatorios en cada flujo:** toda pantalla y entorno debe mostrar claramente qué ocurre cuando está **cargando**, **vacío**, con **error recuperable** (botón «Reintentar» sin perder el trabajo del alumno) o en **éxito**.

---

## 2. Qué ya existe en `nexus-labs` vs. qué viene de `operacion-fortaleza`

| Área o curso | Estado real en `operacion-fortaleza` (v189) | Estado real en `nexus-labs` (`main`) | Trabajo pendiente |
|---|---|---|---|
| **Cuentas y sesiones** | Firebase Auth (correo + Google), modo invitado en 1 clic, Firestore | Cuentas propias en PostgreSQL (argon2id, cookie `__Host-`, CSRF, bloqueo tras 5 fallos, `/cuenta`, recuperar contraseña vía Brevo) | Valorar en fase posterior modo invitado y entrada con Google; crear migrador de progreso desde Firebase (Fase 5) |
| **1. Programación** | 19 niveles (`LOG-1…19`, 228 retos JS/Python), Traza y Variables, candado secuencial | **18/18 niveles migrados y uno nuevo, `LOG-19`** (`internal/contenido/programacion/`, Pyodide + JS en caja aislada, `677/677` pruebas en verde), tras interruptores `aula` y `entorno-programacion` | Revisión de textos, encender interruptores y decidir más adelante Traza/Variables o candado |
| **2. Web (Frontend y Backend)** | 3 módulos Frontend (`FRONT-1…3` con HTML/CSS/JS y vista previa) + 5 Backend API (`BACK-1,3,5,6,7`) | Solo ficha `/rutas/web` («Próximamente») | Contenido JSON y 2 entornos aislados: Editor Web con visor en doble caja y Cliente de API genérico |
| **3. Bases de datos** | 8 niveles SQL (`SQL-1…8`, SQLite WASM) + 8 niveles NoSQL (`NOSQL-1…8`) | Solo ficha `/rutas/datos` («Próximamente») | Contenido JSON, entorno SQL (WASM en trabajador) y simulador NoSQL |
| **4. Git** | 9 módulos (`GIT-1,8,9,2`, `SCRAP-1,2`, `GIT-5,6,7`) con grafo SVG | Solo ficha `/rutas/git` («Próximamente») | Contenido JSON y simulador Git en memoria dentro de caja aislada |
| **5. Linux** | 5 módulos (`LINUX-0…4`) con terminal POSIX en memoria | Solo ficha `/rutas/linux` («Próximamente») | Contenido JSON y terminal Linux aislada |
| **6. Docker** | **8 niveles (`DOCK-1…8`, 96 retos + 48 preguntas)** con simulador puro (`docker-sim.js`) y pruebas automáticas | Solo ficha `/rutas/docker` («Próximamente», piloto siguiente en `docs/ENTORNOS.md`) | Portar `docker-sim.js` a caja aislada v2.5, portar `DOCK-1…8` y sus 96 soluciones/negativos |
| **7. Ciberseguridad (Blue/Red/Purple)** | 42 módulos + Red Team CTF (`T17…T27`) sobre red ficticia `192.0.2.0/24` + Radar 3D | Solo ficha `/rutas/seguridad` e interruptor `radar` vacío | Definir alcance por etapas, entorno aislado y vista `/radar` ligada a esta ruta |
| **Ayudas al alumno** | Guía Rápida (34 fichas copiables) + Recomendador de ruta + constancia | No implementado aún | Guía Rápida dentro del Aula (`<dialog>`) y ruta `/guia`, más `/progreso` sereno por nodos |

---

## 3. Requerimientos funcionales por pantalla (Web escritorio v2.5 primero)

### A. Portada (`/`) y Cuentas (`/crear-cuenta`, `/entrar`, `/recuperar`, `/cuenta`)
- Portada sobria con explicación en 2 líneas, **un único botón principal**, camino visual de los 7 nodos y lista de las 7 rutas con su estado real.
- Ayudas de formato colocadas **arriba** de los campos de contraseña (para no quedar tapadas por autocompletado o teclados en móvil).
- Botón de tema claro/oscuro accesible y selector de 3 opciones (*Automático*, *Oscuro*, *Claro*) en `/cuenta`.

### B. Inicio personal (`/inicio`)
- Navegación superior compacta de 4 destinos: **Inicio · Rutas · Guía rápida · Progreso**.
- Tarjeta principal de foco que muestra la **Parte actual** (2 a 5 nodos adaptables, no fija a 5) y lleva en **un clic** al reto pendiente (*«Continuar nivel N»*).
- Marcadores de racha y XP con dígitos de ancho fijo (`tabular-nums`).

### C. Página de Ruta y Niveles (`/rutas/{ruta}`)
- Vista maestra-detalle (como la maqueta `Niveles-v2` aprobada): **Partes** a la izquierda y **Niveles** de la parte seleccionada a la derecha, cada uno con **descripción de 1 línea** y avance («X de 12 retos»).
- Selector de lenguaje (Python / JavaScript) en rutas multi-lenguaje, sin exigir elección en rutas de herramienta única (como Docker, Git o Linux).

### D. Aula — Molde Universal «Taller NEXUS» y entornos estilo herramienta real (`/aula/{curso}/{reto}`)
- El marco docente exterior usa el sistema visual propio de NEXUS LABS (tokens v2.5) y los **nodos circulares de la marca** agrupados por paso.
- Dentro de la caja aislada, cada curso adopta la **anatomía real de su herramienta profesional**, adaptada al 100 % a la paleta oficial v2.5 (sin gris `#1E1E1E` ni azul `#007ACC` ajenos, sin marcas registradas en pantalla y con exploradores plegables en 1 clic):
  - **Programación:** estilo Visual Studio Code adaptado (explorador plegable + pestañas `main.py`/`main.js` + terminal y barra de estado en paleta v2.5).
  - **Web Backend:** Cliente de API genérico estilo Postman + Editor HTML/CSS/JS en doble caja.
  - **Bases de datos:** Consola SQL genérica estilo pgAdmin + Explorador documental NoSQL.
  - **Git y Linux:** Taller Git con grafo SVG de ramas/commits + Terminal POSIX con árbol de archivos.
  - **Docker:** Estilo Docker Desktop + Terminal sobre `docker-sim.js`.
  - **Ciberseguridad:** Laboratorio aislado Blue / Red / Purple sobre red ficticia `192.0.2.0/24`.
- Conserva intactos: barra de pasos, guía en 3 bloques (**1 Aprende · 2 Mira el ejemplo · 3 Tu tarea + Pista**), botón **«Ocultar la explicación»** con memoria de preferencia, salida clara y botones **Ejecutar** / **Comprobar** (que cambia a **Siguiente reto →** al aprobar).
- Panel o diálogo nativo (`<dialog>`) de **Guía rápida** consultable sin perder el código escrito.

---

## 4. Criterios de aceptación binarios (cómo sabemos que cada entrega está bien)

1. **Alineación visual previa:** toda pantalla o entorno nuevo tiene su maqueta revisada en `docs/diseno/` antes de modificar código HTML/CSS.
2. **Documentación sincronizada:** `README.md`, `docs/README.md`, `docs/ESPECIFICACION.md` y `docs/FEATURE_MAP.md` reflejan el estado real de `main` y pasan `TestFeatureMapMentionsEveryPackage`.
3. **IDs inmutables:** `LOG-n`, `DOCK-n` y los nuevos prefijos de ruta no cambian de identificador; `TestLegacyPrefixesKept` en verde.
4. **Cero código en línea y cero ruptura de caja:** `TestTemplatesHaveNoInlineCode` y `TestEntornosAislados` pasan al 100 % (sin `<script>` inline, sin `style=`, sin `onclick=`, sin `allow-same-origin` y con `e.origin === 'null'` verificado).
5. **Comprobación determinista por reto:** cada reto migrado aprueba con su solución de referencia y falla tanto con el código inicial como con errores típicos (`make check` y `make entornos`).
6. **Rendimiento, accesibilidad y multi-navegador:** `make ui` en Chromium, Firefox y WebKit con 0 errores de consola y 0 desbordamientos; `make metricas` dentro del presupuesto (`≤ 200 KB` fuera del entorno, `LCP ≤ 1,5 s` escritorio / `≤ 2,5 s` móvil, `CLS ≤ 0,1`, `0` fallos graves/críticos en axe-core).
7. **Ramas seguras e interruptores:** cero commits directos en `main`; toda función nueva nace detrás de un interruptor en `internal/flags` con dueño, criterio y fecha de revisión vigente.
