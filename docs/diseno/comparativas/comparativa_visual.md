# Comparativa visual: cómo ven los usuarios las tres academias

> **Referencia histórica (2026-12-23):** análisis tomado antes de los PRs #46–#73 (que ya incorporaron Bases de Datos SQL/NoSQL, el marco unificado de aula y la Etapa 12). Consulta [../README.md](../README.md) para ver qué diseño está vigente y qué sigue pendiente hoy.

> **Base de esta evaluación:** las tres aplicaciones se clonaron en local sin modificar ningún repositorio y se renderizaron en Chrome real en **escritorio (`1440×900`)** y **móvil (`390×844`)**. Todas las observaciones salen directamente de las capturas incrustadas abajo.

## Veredicto rápido

- **Mejor experiencia real de estudio y móvil:** **`DEUXMO/nexus-labs`** *(ganador global para quien entra a aprender)*.
- **Mejor primera impresión comercial (portada y catálogo):** **`DEUXMO/cyberlab-academy`**.
- **Mayor sensación de «plataforma llena de funciones», pero más recargada:** **`DEUXMO/operacion-fortaleza`**.

> [!IMPORTANT]
> **Si tu prioridad es que el usuario entienda qué hacer, no se abrume y pueda estudiar cómodo en escritorio y móvil, `nexus-labs` gana con claridad.** Su único punto flojo visual hoy es que su portada es demasiado sobria y que su nuevo *Laboratorio de Seguridad* tiene controles duplicados que hay que limpiar.

---

## 1. Portadas y entrada en escritorio (`1440×900`)

![Portada oscura de nexus-labs](capturas/nexus_home_desktop_dark.png)

![Portada clara de nexus-labs](capturas/nexus_home_desktop_light.png)

![Portada de cyberlab-academy](capturas/cyberlab_home_desktop.png)

![Catálogo de cursos de cyberlab-academy](capturas/cyberlab_cursos_desktop.png)

![Lobby de entrada de operacion-fortaleza](capturas/fortaleza_lobby_desktop.png)

![Inicio personal de nexus-labs](capturas/nexus_inicio_desktop_dark.png)

### Lectura clínica de primera impresión (prueba de 5 segundos)
- **`nexus-labs`:** el ojo va en orden limpio: **1.º** titular (*«Aprende a programar desde cero»*) → **2.º** botón único (*«Ver las rutas»*) → **3.º** diagrama vertical de 7 nodos (el mismo símbolo del logotipo). Tiene **tema claro y oscuro reales** con buen contraste y tipografía `Plus Jakarta Sans` servida desde el propio sitio. *Debilidad:* se siente algo sobria/académica; le falta mostrar un adelanto visual del aula o del editor en la portada para emocionar más.
- **`cyberlab-academy`:** es la que más **«vende» a primera vista**. Gran escala tipográfica en el titular, acento cian brillante, aire generoso y una tarjeta tipo terminal en perspectiva que crea profundidad. El catálogo (`01`, `02` con etiquetas limpias) se lee de maravilla. *Debilidades:* el terminal decorativo está en **inglés** (`lab status`, `View: visual simulation`) pese a prometer formación en español, usa los 3 puntos rojo/amarillo/verde (cliché gastado) y solo tiene tema oscuro. *(Nota: el círculo negro `N` abajo a la izquierda es únicamente el indicador de desarrollo de Next.js local, no aparece en producción).*
- **`operacion-fortaleza`:** al entrar, el visitante cae directamente dentro del **Lobby** como invitado *(las capturas de aterrizaje y lobby salieron idénticas)*. Visualmente parece un *panel de control SOC/gaming* impresionante por volumen de cosas (Radar Live, cuenta regresiva semanal, energía `⚡⚡⚡`, buscador, filtros, metas). *Debilidad:* **saturación cognitiva grave.** Más de 25 controles compiten al mismo tiempo; el usuario principiante no sabe dónde mirar primero y palabras como `CISA · GHSA · NVD · Kaspersky` o `Fondo SOC` intimidan.

---

## 2. Aulas en escritorio (`1440×900`): donde el alumno pasa el 90 % del tiempo

![Aula de Programación en nexus-labs](capturas/nexus_aula_prog_desktop_dark.png)

![Aula de Seguridad en nexus-labs](capturas/nexus_aula_seg_desktop_dark.png)

![Aula de Programación en operacion-fortaleza](capturas/fortaleza_aula_desktop.png)

![Aula CUR-001 en cyberlab-academy](capturas/cyberlab_aula_desktop.png)

### Lectura clínica de las aulas
- **`nexus-labs` · Programación:** **la mejor aula de todas.** El método pedagógico en tres bloques numerados (`1 Aprende`, `2 Mira el ejemplo` con nota `Fíjate:`, `3 Tu tarea` + `Ver una pista`) guía sin distraer. El editor comparte la misma paleta azul noche que el resto del sitio (unidad visual total) y el explorador `main.py` se siente como una herramienta real calmada.
- **`nexus-labs` · Seguridad *(defecto detectado en la captura)*:** el simulador incrustado duplica controles con el marco exterior del aula: se ven **dos botones `Ejecutar`** (`Ejecutar` arriba junto a `Comprobar` y otro `Ejecutar` junto a `lab$`), **dos botones `Reiniciar`**, **dos accesos a pistas** (`Ver una pista` y `Pista (0/2)`) y **dos indicadores de progreso** (`1 Identificar archivos…` arriba y `KILL CHAIN 0/4 PASOS` dentro). Además tiene 4 niveles de bordes anidados que aprietan el espacio.
- **`operacion-fortaleza`:** potente en funciones (`Traza`, `Variables (RAM)`, `Code Review`, `PY / JS / TS`), pero **rompe la armonía visual** al pegar un editor gris carbón estilo VS Code sobre un marco azul marino. También obliga al estudiante a elegir entre demasiadas pestañas y botones antes de escribir la primera línea.
- **`cyberlab-academy`:** sobresaliente como **lector editorial** (columna izquierda de unidades limpia, excelente ancho de lectura, recuadro `Idea clave`, objetivos claros y pregunta de comprobación). Pero no ofrece la sensación de práctica interactiva en pantalla dividida que sí tiene `nexus-labs`.

---

## 3. Experiencia móvil (`390×844`)

![Portada móvil de nexus-labs](capturas/nexus_home_mobile_dark.png)

![Aula móvil de nexus-labs](capturas/nexus_aula_mobile_dark.png)

![Portada móvil de cyberlab-academy](capturas/cyberlab_home_mobile.png)

![Aula móvil de cyberlab-academy](capturas/cyberlab_aula_mobile.png)

![Lobby móvil de operacion-fortaleza](capturas/fortaleza_lobby_mobile.png)

![Aula móvil de operacion-fortaleza](capturas/fortaleza_aula_mobile.png)

### Lectura clínica en teléfono
- **`nexus-labs`:** **gana por goleada en móvil.** La portada entra completa con el botón principal `Ir a tu inicio` y la lista de rutas. En el aula, usa pestañas limpias (`Reto | Código`), pasos con nodos compactos, tipografía cómoda y un botón inferior fijo claro (`Escribir el código`). Cero recortes.
- **`cyberlab-academy`:** la portada móvil se ve muy bien y legible, pero **el aula móvil tiene un fallo serio de usabilidad**: el índice completo de las 8 unidades ocupa toda la primera pantalla en 2 columnas y empuja el título de la lección (`Qué es la ciberseguridad`) al fondo, fuera de vista.
- **`operacion-fortaleza`:** en el Lobby móvil, el aviso de invitado y las 3 tarjetas de métricas empujan el botón principal (`Continuar Academia`) fuera de pantalla. En el aula móvil **apenas asoman 2 líneas del editor**, la etiqueta superior se corta (`12 RET..`) y el botón verde muestra `(Ctrl+↵)` (un atajo de teclado que no tiene sentido en un teléfono).

---

## 4. Tabla de puntuación visual

| Dimensión (peso real para el alumno) | `nexus-labs` | `cyberlab-academy` | `operacion-fortaleza` |
| :--- | :---: | :---: | :---: |
| **Primera impresión / impacto de portada** | 7.5 / 10 | **9.0 / 10** | 6.5 / 10 |
| **Claridad en 5 segundos (sin abrumar)** | **9.5 / 10** | 8.5 / 10 | 4.5 / 10 |
| **Identidad de marca (logotipo y lenguaje propio)** | **9.5 / 10** | 7.0 / 10 | 7.5 / 10 |
| **Calidad del aula de práctica (escritorio)** | **9.0 / 10** *(salvo Seguridad)* | 7.0 / 10 *(más lectura)* | 7.0 / 10 |
| **Experiencia en móvil (`390×844`)** | **9.5 / 10** | 5.5 / 10 *(fallo en aula)* | 4.5 / 10 |
| **Tema claro + oscuro y contraste** | **9.5 / 10** | 5.5 / 10 *(solo oscuro)* | 7.5 / 10 |
| **Fiabilidad tipográfica (offline / sin bloqueos)** | **10 / 10** *(locales)* | 5.5 / 10 *(Google Fonts)* | **10 / 10** *(locales)* |
| **Valoración visual global** | **9.2 / 10** | **7.1 / 10** | **6.4 / 10** |

> [!NOTE]
> **Nota técnica de medición (fuentes y consola):**  
> - `nexus-labs` cargó con **0 errores de consola** y `Plus Jakarta Sans` local al 100 % (`JetBrains Mono` solo se descarga cuando el aula muestra código).  
> - `operacion-fortaleza` cargó con **0 errores de consola** y ambas fuentes locales (`Plus Jakarta Sans` y `JetBrains Mono`) cargadas.  
> - `cyberlab-academy` depende de **Google Fonts externas** (`Manrope` y `DM Mono`), que en este entorno fueron bloqueadas (`net::ERR_BLOCKED_BY_ORB`) y cayeron a la fuente del sistema; además registró un `404` menor de recurso estático. En la vida real eso también es un riesgo visual para usuarios con redes restrictivas o bloqueadores.

---

## 5. Qué tomar de cada una para el repositorio unificado

1. **Mantener como base visual el sistema de `nexus-labs` (`v2.5 · Taller Sereno`):** isotipo `N` de nodos (único y escalable a 16 px), tema claro y oscuro, fuentes locales offline, flujo `Aprende → Mira el ejemplo → Tu tarea` y el diseño móvil con pestañas `Reto | Código`.
2. **Importar de `cyberlab-academy`:**
   - La **fuerza editorial** de su portada y su catálogo (`01`, `02`, fichas claras con duración y nivel) para que la portada pública de `nexus-labs` gane impacto visual sin perder sencillez (por ejemplo, añadiendo una vista previa real del aula en español en vez del terminal en inglés).
   - El formato editorial **`Idea clave` + `Al finalizar, podrás:`** para las lecciones teóricas largas de Ciberseguridad.
3. **Rescatar de `operacion-fortaleza` (con filtro estricto):**
   - Solo las herramientas de valor real dentro del taller (`Traza`, `Variables` y `Guía Rápida` ocultas detrás de botones limpios bajo demanda), **sin** traer el exceso de KPIs, el contador semanal invasivo ni el gris mezclado en el editor.
4. **Corregir ya mismo en `nexus-labs`:**
   - **Desduplicar el Laboratorio de Seguridad** (`SEG-1.1.1`): dejar un único botón `Ejecutar`, un solo `Reiniciar`, una sola barra de pasos y una sola pista, y reducir los bordes anidados.
