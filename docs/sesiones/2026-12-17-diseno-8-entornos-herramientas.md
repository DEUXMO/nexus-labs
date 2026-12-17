# Sesión 2026-12-17 — Etapa 8: Maquetas v2.5 estilo herramienta real para los 7 cursos

## Qué se pidió

El dueño propuso evaluar técnicamente y diseñar cómo se ven todos los entornos de práctica (Programación estilo Visual Studio Code, Cliente de API estilo Postman, Consola SQL estilo pgAdmin, Docker Desktop, Taller Git, Terminal Linux y Laboratorio de Ciberseguridad Blue/Red/Purple) conservando la ergonomía real de cada herramienta, pero adaptadas al 100 % a la paleta oficial NEXUS LABS v2.5 y sin marcas comerciales en pantalla.

## Qué se hizo

- **Rama segura:** `docs/diseno-8-entornos-herramientas` creada desde `main` actualizado (`b83d47e`), sin tocar etapas previas (`docs/diseno/7-reestructura-visual/` intacta como historial).
- **Seis maquetas Web escritorio (`1440×900`) en `docs/diseno/8-entornos-herramientas-v2-5/`:**
  1. `1-Aula-Programacion-IDE-v2-5.png`: estilo editor de código profesional (barra lateral con explorador plegable en 1 clic `‹`, pestaña `main.py`, selector Python/JS, terminal `Salida`/`Resultado` integrada y barra de estado), 100 % en paleta v2.5.
  2. `2-Entorno-API-Cliente-v2-5.png`: **Cliente de API** (colección de rutas, método `POST`, barra de dirección con `--borde-control`, pestañas de petición y respuesta `201 Created`).
  3. `3-Entorno-Datos-SQL-v2-5.png`: **Consola SQL** (explorador plegable de esquema `tienda_db`, editor SQL, tabla de resultados con `tabular-nums` en SQLite WASM local).
  4. `4-Entorno-Docker-v2-5.png`: **Taller Docker** (panel de contenedores/imágenes/volúmenes/redes, editor `Dockerfile`/`Compose`, terminal Docker y tabla viva en memoria sobre `docker-sim.js`).
  5. `5-Entorno-Git-y-Linux-v2-5.png`: **Taller Git** (grafo SVG de commits y ramas + panel de cambios + terminal) y **Terminal Linux** (árbol POSIX de permisos + terminal bash en RAM).
  6. `6-Entorno-Ciberseguridad-v2-5.png`: **Laboratorio de Seguridad** (flujo en 4 fases, mapa de red ficticia `192.0.2.0/24` RFC 5737, remediación Blue Team y terminal simulada con `nmap` sin tráfico externo).
- **Evaluación de viabilidad y documentación:** actualizados `docs/diseno/README.md` (sección 8), `docs/requerimientos/funcionales.md` (sección 3D) y `docs/README.md`.
- **Apertura vía robot (`auto-pr.yml`):** PR #34 abierto por `app/github-actions` con revisión solicitada a `DEUXMO` y vistas previas cargables en repositorios privados.

## Probado

- **Renderizado y control visual automático (Playwright + Chrome):** las 6 páginas cargaron las 2 fuentes locales oficiales (`Plus Jakarta Sans` y `JetBrains Mono` sin ligaduras), midieron `1440×900` sin recortes ni desbordamientos, y pasaron revisión visual del Diseñador y del Coordinador.
- **`make check`:** formato, `go vet ./...`, los 9 paquetes de Go en verde y `677/677` comprobaciones de retos (Python + JavaScript).

## Sin probar

- La implementación en CSS/HTML y código de los nuevos entornos en la app real (empezando por **P2**: implementación Web v2.5 + núcleo multi-entorno, una vez aprobadas estas maquetas).
