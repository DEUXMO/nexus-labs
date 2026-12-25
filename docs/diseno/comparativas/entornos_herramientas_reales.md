# Entornos estilo herramienta real (v2.5)

> **Referencia histórica (2026-12-23):** análisis tomado antes de los PRs #46–#73 (que ya incorporaron Bases de Datos SQL/NoSQL, el marco unificado de aula y la Etapa 12). Consulta [../README.md](../README.md) para ver qué diseño está vigente y qué sigue pendiente hoy.

Estas son las **6 maquetas de escritorio (`1440×900`)** que ya existen guardadas en `DEUXMO/nexus-labs/docs/diseno/8-entornos-herramientas-v2-5/`. Todas comparten tu paleta oficial (`v2.5 · Taller Sereno`), bordes accesibles y un único botón principal por vista — sin usar marcas comerciales ni colores ajenos.

---

## Galería de las 6 maquetas

![1 · Aula de Programación — IDE v2.5](../8-entornos-herramientas-v2-5/1-Aula-Programacion-IDE-v2-5.png)

![2 · Cliente de API — Web Backend v2.5](../8-entornos-herramientas-v2-5/2-Entorno-API-Cliente-v2-5.png)

![3 · Consola SQL — Bases de Datos v2.5](../8-entornos-herramientas-v2-5/3-Entorno-Datos-SQL-v2-5.png)

![4 · Taller Docker — Contenedores v2.5](../8-entornos-herramientas-v2-5/4-Entorno-Docker-v2-5.png)

![5 · Taller Git y Terminal Linux v2.5](../8-entornos-herramientas-v2-5/5-Entorno-Git-y-Linux-v2-5.png)

![6 · Laboratorio de Seguridad v2.5](../8-entornos-herramientas-v2-5/6-Entorno-Ciberseguridad-v2-5.png)

---

## Estado real en código vs. cada maqueta

| Maqueta | Herramienta real de referencia | Qué ya está en `nexus-labs` | Qué falta para igualar la maqueta |
| :--- | :--- | :--- | :--- |
| **1 · IDE de Programación** | Editor tipo Visual Studio Code | Ya implementado (`programacion`: Python y JS, 18 niveles / 216 retos, explorador plegable). | Añadir la pestaña opcional **Variables** rescatada de `operacion-fortaleza` y uniformar barra con el marco nuevo. |
| **2 · Cliente de API** | Cliente HTTP tipo Postman / Insomnia | Ya implementado (`api`: colección de rutas, JSON y códigos de respuesta, junto al Taller Web). | Revisar que no queden controles repetidos entre el marco del aula y el panel interno. |
| **3 · Consola SQL** | Gestor relacional tipo pgAdmin / DBeaver | **Solo la maqueta** (en `nexus-labs` todavía aparece *Próximamente*). | Migrar el motor SQLite WASM (`pgadmin-studio.js`) y el taller NoSQL desde `operacion-fortaleza` dentro de cajas aisladas. |
| **4 · Taller Docker** | Docker Desktop + editor `Dockerfile` / `Compose` | Ya implementado (`docker`: 8 niveles / 96 retos, simulador en RAM). | Verificar alineación fina con la barra superior única y el estado de recursos. |
| **5 · Taller Git y Terminal Linux** | Grafo tipo GitKraken + consola Bash / árbol POSIX | Simuladores ya existen en `nexus-labs` (`git`: 9 niveles, `linux`: 10 niveles). | Elevar la interfaz al nivel de la maqueta: **grafo SVG de ramas + archivos preparados** en Git y **explorador de árbol POSIX con permisos** en Linux. |
| **6 · Laboratorio de Seguridad** | Consola aislada con mapa de red | Ya existe en `nexus-labs` (`seguridad`: 16 niveles / 64 retos). | Eliminar los botones/marcos duplicados detectados en las capturas reales, llevarlo al diseño limpio con **mapa de red aislada** de la maqueta 6 y sumar la base editorial *Idea clave* de `cyberlab-academy`. |

---

## Un solo molde para crecer con más lenguajes

La **maqueta 1 (IDE de Programación)** funciona como plantilla única para cualquier lenguaje que quieras agregar después (**Go**, **Java**, **C#**, **C++**, **TypeScript**…): el estudiante siempre ve el mismo entorno limpio (explorador, pestañas, terminal y `Variables`), y por debajo solo cambia el nombre del archivo, el coloreado de sintaxis y el motor que ejecuta el código.

*(Nota: Python y JavaScript corren gratis en el navegador mediante WebAssembly y Web Workers; los lenguajes compilados que añadas más adelante podrán conectarse a un pequeño ejecutor aislado aparte sin tocar el diseño.)*
