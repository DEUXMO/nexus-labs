# Comparativa completa de los 7 módulos: `operacion-fortaleza` vs. `DEUXMO/nexus-labs` (en vivo)

> **Referencia histórica (2026-12-23):** análisis tomado antes de los PRs #46–#73 (que ya incorporaron Bases de Datos SQL/NoSQL, el marco unificado de aula y la Etapa 12). Consulta [../README.md](../README.md) para ver qué diseño está vigente y qué sigue pendiente hoy.

Revisé en escritorio (`1440×900`, **0 errores de consola** en ambos servidores) los **7 entornos restantes** de `operacion-fortaleza` frente a las **7 aulas reales que ya corren hoy en `DEUXMO/nexus-labs`**. *(Nota: `nexus-labs` abrió en su tema claro por defecto, así que también sirve para detectar dónde un panel oscuro se cuela sobre fondo blanco. Para `03 · Bases de Datos` ya tienes el detalle aparte en [comparativa_base_datos.md](comparativa_base_datos.md).)*

---

## Hallazgo general más importante

En `DEUXMO/nexus-labs`, **`01 · Programación` ya está limpio y sin controles repetidos**. En cambio, los otros 5 entornos construidos (`Web`, `API`, `Git`, `Linux`, `Docker` y `Seguridad`) comparten el mismo defecto visual: la **barra exterior del aula** repite botones (`Ejecutar`, `Reiniciar`, `Pista`) y una **barra de pie doble** que ya existen dentro de la herramienta incrustada. Corregir ese marco común eleva todos los módulos de golpe.

---

## Resumen de los 7 módulos

| Módulo | `operacion-fortaleza` (en vivo) | `DEUXMO/nexus-labs` (en vivo) | Qué rescatar o corregir | Trabajo estimado |
| :--- | :--- | :--- | :--- | :---: |
| **01 · Programación** | Editor tipo VS Code (`main.py`, `tests.spec`), `Traza`, pestañas `Terminal & Tests`, `Variables (RAM)` y `Code Review`, selector de 3 retos. | **El más limpio de todos.** Explorador plegable, un solo `Ejecutar` / `Comprobar`, guía clara `Aprende / Ejemplo / Tu tarea` y autoguardado. | Sumar la pestaña opcional **`Variables (RAM)`** y la vista `Traza` si la quieres en retos de lógica. | **Bajo** |
| **02 · Web y APIs (Frontend)** | Pestañas `HTML / CSS / JS-TS`, código a la izquierda, vista previa aislada a la derecha y un único `Ejecutar Vista`. | Igual de funcional (caja doble aislada con `index.html`, `styles.css`, `app.js`). | Quitar el botón repetido (`Ejecutar` vs. `Actualizar vista`), la doble barra inferior y hacer que la vista previa respete el tema claro/oscuro. | **Bajo–Medio** |
| **02 · Web y APIs (Backend / API)** | Cliente tipo Postman con **lista de colecciones a la izquierda**, cambio en 1 clic **`Python (FastAPI) / Node.js`** y **`Postman / Servidor`**, `Rate: 0/5`, JWT y JSON lado a lado. | Formulario HTTP limpio (`Authorization`, `Cuerpo JSON`, `Historial`, `Cupo: 5/5`). **Sin lista de colecciones** ni vista del código del servidor. | Traer la **lista de colecciones** y el conmutador **`Cliente / Código del servidor`**, y dejar un único botón de envío/comprobación. | **Medio** |
| **03 · Bases de Datos** | **2 caras y 5 herramientas reales:** `pgAdmin 4` (PostgreSQL), `MySQL Workbench` (MySQL sobre SQLite WASM), `MongoDB Compass`, `RedisInsight` y `Neo4j Browser` (grafo SVG). | **No existe aún** (*«Próximamente»*). Solo hay 1 maqueta estática de SQL. | **Mayor hueco de la academia.** Migrar ambas caras y las 5 herramientas al estilo limpio v2.5 (ver [comparativa_base_datos.md](comparativa_base_datos.md)). | **Alto** |
| **04 · Git** | Panel tipo GitKraken con **`BRANCHES`**, lista **`MODIFIED` con botón `+ Stage`**, **`STAGED`** y **grafo SVG vivo** de commits/ramas arriba de la terminal. | Editor de texto plano (`# Escribe tu comando aquí`) con columna izquierda vacía (`sin .git`). **No muestra grafo ni botones `+ Stage`.** | **Gran salto visual.** Conectar el simulador Git que ya existe en `nexus-labs` a un **grafo SVG + archivos modificados/preparados** y quitar botones duplicados. | **Medio** |
| **05 · Linux** | **3 paneles en barra lateral** (archivos con permisos `644`, **procesos activos `ps aux`**, **puertos/firewall `UFW`**), 3 pestañas (`Terminal`, `Logs`, `Firewall`) y prompt real de una línea. | Árbol de carpeta simple (`/home/alumno`) y área de texto multilínea. **Sin pestañas de procesos, logs ni firewall.** | Cambiar a prompt de terminal real, quitar botones duplicados y añadir pestañas progresivas (`Procesos`, `Logs`, `Firewall`) para niveles intermedios. | **Medio** |
| **06 · Docker** | `Containers / Images / Networks / Volumes / Files`, terminal con prompt `$`, botón `Docker real`, selector de retos. | **Muy parejo y completo.** Tiene `Contenedores / Imágenes / Volúmenes / Redes`, `+ Archivo`, prompt `$`, tabla de estado inferior y `Docker real`. | Solo pulir la claridad del botón principal (`Ejecutar` vs. `Ir`) y quitar la doble barra inferior. | **Bajo** |
| **07 · Seguridad** | Consola oscura con objetivo (`192.0.2.15`), nivel de acceso, hallazgos, caja verde `Defensa / Remediación` y prompt `kali$`. | Mismo simulador, pero con la **mayor duplicación visual**: 2 `Ejecutar`, 2 `Reiniciar`, 2 `Pista`, doble contador de pasos y doble borde redondeado. Sin mapa de red SVG. | Limpiar toda la duplicación del marco, incorporar el **mapa de red aislada SVG** de la maqueta v2.5 y el bloque editorial *Idea clave*. | **Medio** |

---

## Comparativa visual módulo por módulo

### 01 · Programación (`LOG-1`)

![operacion-fortaleza · NEXUS Code (Python 3)](capturas/fortaleza_prog_coddy.png)

![DEUXMO/nexus-labs (en vivo) · NEXUS Code (Python 3)](capturas/nexus_live_prog.png)

- **`nexus-labs` ya gana en claridad:** es la única aula sin controles repetidos, con lectura cómoda y perfecta para alguien que empieza desde cero.
- **Qué rescatar de `operacion-fortaleza`:** la pestaña **`Variables (RAM)`** (muy útil para entender memoria en los primeros niveles) y la opción de `Traza` paso a paso.

---

### 02 · Web y APIs — Cara 1: Frontend (`FRONT-1` vs. `WEB-1.1.1`)

![operacion-fortaleza · Frontend Studio](capturas/fortaleza_web_frontend.png)

![DEUXMO/nexus-labs (en vivo) · Taller Web](capturas/nexus_live_web.png)

- **Equivalentes en motor:** ambos ofrecen HTML/CSS/JS con vista previa aislada.
- **Qué corregir en `nexus-labs`:** la vista previa aparece **negra aunque el resto de la página esté en tema claro**, y sobran el botón `Ejecutar` exterior y la doble barra de pie.

---

### 02 · Web y APIs — Cara 2: Backend & APIs (`BACK-1` vs. `WEB-4.1.1`)

![operacion-fortaleza · Postman API Workspace](capturas/fortaleza_api_postman.png)

![DEUXMO/nexus-labs (en vivo) · Cliente de API](capturas/nexus_live_api.png)

- **Qué rescatar de `operacion-fortaleza`:** la **barra izquierda de colecciones** (`GET /productos`, `POST /productos`, `DEL /productos/1`, `GET /admin/audit`, `GET /health`) y el conmutador **`Postman / Servidor`** + **`Python / Node.js`** para conectar el código del servidor con las pruebas HTTP.
- **Qué corregir en `nexus-labs`:** evitar mostrar a la vez `Ejecutar` + `Comprobar` + `Enviar` y `Reiniciar` + `Reiniciar ventana`.

---

### 04 · Git (`GIT-1` vs. `GIT-1.1.1`)

![operacion-fortaleza · GitKraken Source Control & CI/CD](capturas/fortaleza_git_studio.png)

![DEUXMO/nexus-labs (en vivo) · Taller Git](capturas/nexus_live_git.png)

- **Aquí `operacion-fortaleza` lleva mucha ventaja visual:** el estudiante *ve* las ramas, los archivos modificados con botón `+ Stage`, el área `STAGED` y el **grafo SVG en vivo** de cada commit.
- **Qué corregir en `nexus-labs`:** vestir su simulador `git-sim.js` con ese panel visual y eliminar el doble botón `Ejecutar` / `Reiniciar repo`.

---

### 05 · Linux (`LINUX-0` vs. `LIN-1.1.1`)

![operacion-fortaleza · Linux Server Studio](capturas/fortaleza_linux_studio.png)

![DEUXMO/nexus-labs (en vivo) · Terminal Linux](capturas/nexus_live_linux.png)

- **Qué rescatar de `operacion-fortaleza`:** el prompt real de una línea (`ops@nexus-prod /srv/api $`), las pestañas **`Logs (/var/log/auth.log)`** y **`Firewall (UFW)`**, y la vista de procesos activos (`ps aux`).
- **Qué conservar de `nexus-labs`:** para niveles iniciales (como `LIN-1`), el árbol simple de `/home/alumno` es menos abrumador; los paneles de procesos/firewall pueden aparecer conforme el estudiante avanza.

---

### 06 · Docker (`DOCK-1` vs. `DOCK-1.1.1`)

![operacion-fortaleza · Docker Desktop & Kubernetes](capturas/fortaleza_docker_studio.png)

![DEUXMO/nexus-labs (en vivo) · Taller Docker](capturas/nexus_live_docker.png)

- **Muy parejos:** `nexus-labs` ya trae `Contenedores`, `Imágenes`, `Volúmenes`, `Redes`, `+ Archivo`, tabla inferior de contenedores y el botón `Docker real`.
- **Qué pulir:** únicamente quitar la duplicación `Ejecutar` vs. `Ir` y la doble barra inferior.

---

### 07 · Seguridad Informática (`T17` vs. `SEG-1.1.1`)

![operacion-fortaleza · Red Team CTF Studio](capturas/fortaleza_seguridad_redteam.png)

![DEUXMO/nexus-labs (en vivo) · Laboratorio de Seguridad](capturas/nexus_live_seguridad.png)

- **El mayor contraste de limpieza:** `nexus-labs` envuelve casi la misma caja de `operacion-fortaleza` dentro de otra caja, lo que duplica **`Ejecutar` ×2**, **`Reiniciar` ×2**, **`Pista` ×2**, **2 barras de pasos** y **2 bordes redondeados**.
- **Qué conviene hacer:** quitar todo lo repetido del marco, unificar el aspecto con `v2.5 · Taller Sereno` y agregar el **mapa SVG de red aislada** junto con la caja editorial *Idea clave* de `cyberlab-academy`.

---

## Tres caminos claros para decidir por qué módulo iniciar

*(En todos los casos conviene primero dejar lista la **Entrega 0**: los 2 roles `Estudiante / Administrador` y las pantallas de inicio aprobadas, más limpiar el marco común sin botones repetidos.)*

1. **Opción A — Empezar por la puerta de entrada (`01 · Programación`)**
   - *Por qué:* es el primer módulo que ve alguien que llega desde cero; hoy ya está casi listo, así que avanzas rápido (solo falta `Variables (RAM)` y afinar los 2 roles alrededor) y tienes la base de la academia funcionando de principio a fin.
2. **Opción B — Cerrar primero el hueco más grande (`03 · Bases de Datos`)**
   - *Por qué:* es el **único módulo que todavía no existe** en `DEUXMO/nexus-labs` (*«Próximamente»*) y además el que más valor tiene en `operacion-fortaleza` (5 entornos reales: PostgreSQL, MySQL, MongoDB, Redis y Neo4j). Al terminarlo, los 7 módulos ya existen de verdad.
3. **Opción C — Victoria visual rápida (`04 · Git` o `07 · Seguridad`)**
   - *Por qué:* los simuladores ya están programados en `nexus-labs`; con esfuerzo medio se nota un cambio gigante al instante (grafo SVG + `+ Stage` en Git, o eliminar toda la duplicación + mapa de red en Seguridad).
