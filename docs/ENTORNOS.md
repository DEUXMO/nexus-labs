# Entornos de práctica aislados

Un **entorno** es la zona de práctica del aula: el editor de Programación, el simulador de Docker,
SQL en el navegador, el repositorio de Git, la terminal de Linux... Vienen de la app anterior
(`operacion-fortaleza`, que no se toca: solo se copia y se adapta) y se traen **uno por módulo**.

## La regla de oro

El aula y los entornos **no se tocan por dentro**. Solo se hablan con mensajes fijos (**protocolo v2**):

```
Aula (código principal)                      Entorno (caja aislada)
  ── cargar {reto, entorno, lenguaje?, codigo?, archivos?, escenario?, comprobar, desdeCero?, tema} ─▶
  ── ejecutar {pasos?} ────────────────────▶
  ◀──────── salida {texto, error, pasos?, registros?} ─
  ── comprobar ────────────────────────────▶
  ◀── resultado {aprobado, mensaje, detalle, salida, linea, original, registros?} ─
  ◀──────────────── cambio {codigo} ───────   (para guardar el borrador del alumno)
  ◀──────────────── cursor {linea, columna}   (barra de estado del aula)
  ◀──────────────── correr ─────────────────   (F5 dentro del editor: equivale a pulsar «Ejecutar»)
  ◀──────────────── barra {texto} ─────────   (barra de estado: rama, tablas, archivo activo…; 120 letras como máximo)
  ◀──────────────── listo {lenguaje?, capacidades?, preparado?} / estado {fase, mensaje, progreso?} / error ─
  ── tema {tema} ──────────────────────────▶   (claro u oscuro: la caja no puede leer el del aula)
  ── enfocar {linea?} ─────────────────────▶   (pasa el foco al editor y, si hay línea, la selecciona)
```

`capacidades` (por ejemplo `{ejecutar, comprobar, consola}`) permite que cada entorno muestre u oculte controles del aula, y `estado` (`cargando`, `listo`, `error`) alimenta los avisos de carga y recuperación sin saltos visuales ni perder el código escrito. Los cursos de herramienta única (`lenguajes: []`) no obligan a escoger lenguaje y pueden incluir `escenario` y múltiples `archivos` en `inicial`.

**Motores reales** (`linux-vm`, `git-vm` y `sql-pg`, el programa de verdad en lugar del simulador): su `ficha.json` lleva `motor_real` (descarga, memoria, arranque, alcance y límites), que se enseña mientras carga y en `/admin`. Mandan `estado {fase: 'cargando', progreso}` (de 0 a 100; sin número, está arrancando), `estado {fase: 'error', mensaje}` si no arrancan y `listo {preparado: true}` cuando ya responden: hasta entonces la tarjeta de carga sigue puesta. El alumno cambia al simulador ligero con `?motor=ligero` y vuelve con `?motor=real`; la elección se recuerda en ese navegador, por motor.

**Retos que se escriben desde cero:** si `inicial` de un lenguaje es exactamente `""`, el editor abre vacío y el aula envía `desdeCero`. Que falte la clave sigue siendo un error al arrancar. En esos retos el botón dice «Vaciar editor» (con «Recuperar mi código»), el ejemplo se tapa al empezar a escribir y se vuelve a ver con un clic. En Python, el entorno subraya nombres que no existen y errores de escritura, y al aprobar añade a `resultado` los campos `pasos` (variables después de cada línea, 200 como máximo) y `revision` (reglas fijas; no cambian la nota). Hoy lo usan los retos Base y Caso de `LOG-1` en Python. El enunciado debe nombrar todas las variables que usa la comprobación.

**Teclas de un editor de verdad** (`static/js/editor-teclas.js`, compartido por todos los editores de código): Tab sangra, Mayús + Tab quita sangría, Enter salta de línea conservando la sangría y F5 ejecuta. La sangría que pone Enter es una sugerencia: si el estudiante escribe sus propios espacios (o Tab) al empezar la línea, como cuando copia el ejemplo de la guía, los suyos la reemplazan y desde ahí Enter solo salta de línea. En Python, `else`, `elif`, `except` y `finally` vuelven a la altura de su bloque, y tras `return`, `break`, `continue`, `pass` o `raise` la línea siguiente baja un nivel. Retroceso dentro de la sangría quita un nivel entero. Escape y después Tab sacan el foco, para quien solo usa el teclado. En Programación, F5 manda `correr` y el aula pulsa su botón «Ejecutar». En un computador no hay barra de teclas: el estudiante lo escribe todo. En el teléfono sí (`barra`), y empieza por Tab y F5, que su teclado no trae. Un editor nuevo solo llama a `NexusTeclas.poner(...)`.

**Tabla de pruebas** (Programación): `detalle` lleva una fila por prueba, `{ok, caso, esperado, obtenido}`, con `ok` en `null` si quedó sin probar. El aula la pinta si hay dos o más. Tras el primer fallo se siguen probando las demás durante un segundo como máximo. `esperado` va vacío cuando el reto prefiere no decir la respuesta (`ocultar_esperado`, o un `mensaje` propio que no la nombra) y la tabla dice «Mira la tarea». La mandan Python, JavaScript, TypeScript y ensamblador; los demás lenguajes dejan `detalle` vacío. Ensamblador manda además `registros` (`[{nombre, valor}]`), y un lenguaje con `revisa: true` en su `editor.js` (hoy TypeScript) avisa de sus errores mientras se escribe.

**Acciones del código** (solo Programación): «Ordenar sangría» manda `ordenar` y el entorno contesta `ordenado {cambios}` o `ordenado {linea}` si esa línea de Python no casa con ningún bloque. Python manda además `estado {fase: 'cargando', avance: true, progreso}` mientras baja: con `avance`, la tarjeta enseña el porcentaje y va debajo del código.

**Botón propio en el teléfono:** si el entorno manda `accion {texto}`, el aula enseña ese botón en la barra de abajo (solo en el teléfono) y, al tocarlo, le devuelve `accion`. El entorno esconde entonces el suyo. Puede cambiar el texto cuando quiera (`▶ Vista previa` / `Ver el código`).

**Marco común:** el aula pone la guía rápida, «Reiniciar» (se puede deshacer), «Comprobar» y la barra de estado. Un entorno con `panel_propio` no repite título, pie ni esos botones: lo que tenga que contar va en `barra`.

**Terminal de una línea** (`static/js/terminal-entorno.js` y `static/css/terminal-entorno.css`, compartidos por Git, Linux y Seguridad): Enter ejecuta y las flechas recuperan lo escrito. El borrador es la lista de comandos y se repite entera sobre el estado inicial, con 40 comandos como máximo. `tests/entornos/marco.cjs` comprueba que una errata no impide aprobar y que la guía rápida (el `guia.json` de cada ruta, en `internal/contenido/`) solo enseña órdenes que funcionan.

## Requisitos de cada entorno

1. **Caja aislada:** se carga en un `<iframe sandbox="allow-scripts">` sin `allow-same-origin`.
   Desde dentro no se puede leer la cookie de sesión, la página del aula ni llamar a la API como el alumno.
2. **Registro y ficha (`ficha.json`):** vive en `internal/web/static/entornos/<nombre>/` con `ficha.json` (`nombre`, `titulo`, `version`, `interruptor`, `pagina`, `perfil_csp`, `protocolo`, `panel_propio` opcional para talleres con explorador y terminal propios dentro de la caja, tamaño aproximado y comprobaciones). `internal/web/entornos_registro.go` descubre los entornos al arrancar y rechaza fichas incompletas o inválidas.
3. **Tres perfiles mínimos de CSP (fail-closed a `estricto`):**
   - `estricto`: solo scripts y estilos propios del entorno (`connect-src 'none'`, `frame-src 'none'`, `worker-src 'none'`). Ideal para simuladores puros (Docker, Git, Linux, NoSQL, Ciberseguridad).
   - `worker-wasm`: permite `Web Worker` desde `blob:` y `'unsafe-eval'` / `'wasm-unsafe-eval'` dentro de la caja opaca, nombrando el origen real para Safari (`SITIO_URL` en producción). Uso: Programación y SQL WASM.
   - `preview-web`: permite mostrar la vista previa del alumno en una segunda caja `blob:` (`frame-src blob:`, `child-src blob:`) sin `unsafe-eval`, sin `unsafe-inline` y sin `connect-src`.
4. **Su interruptor:** `entorno-<nombre>` en `internal/flags`, con dueño, criterio y fecha. Apagado, el aula
   muestra «Este entorno está en mantenimiento» y el resto de la app sigue igual.
5. **Sus pruebas:** cada reto aprueba con su solución de referencia y no aprueba con el código inicial (`make entornos`; los de máquina real, con `make maquinas`).
6. **Se descarga solo al usarlo.** Nada del entorno se carga en la portada ni en otras rutas.
7. **Código del alumno en un trabajador (Web Worker) o simulador puro en RAM:** si tarda demasiado (bucle infinito), se corta
   sin congelar la pestaña; si es simulador puro (como Docker), evalúa localmente en memoria sin red ni `eval`.
8. **Diseño propio:** usa el sistema visual **v2.5** de NEXUS LABS y nombres genéricos («Taller Docker», «Cliente de API», no la marca
   de un producto real). Mockup aprobado antes de programarlo.

## Lo que comprueba la CI

- Ningún archivo fuera de `static/entornos/<nombre>/` usa su código interno.
- Cada entorno tiene `ficha.json` (con `perfil_csp` válido), interruptor y pruebas.
- Las métricas de las páginas que no usan el entorno no cambian.

## Orden de llegada

| Entorno | Curso | Estado |
|---|---|---|
| Editor (Python, JavaScript y los submódulos de `lenguajes/`: COBOL, ensamblador, C, Lua, Prolog, Forth, Fortran y TypeScript) | Programación | Fase 2 · `entorno-programacion` (228 retos `LOG`, 96 `COB`, 72 `ASM`, 96 `C`, 96 `LUA`, 96 `PRO`, 96 `FOR`, 96 `FTN` y 96 `TS`) |
| Taller Docker (`docker-sim.js` + `js-yaml` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Docker | P3 Ola 1 · `entorno-docker` (96 retos `DOCK-1…8`, `tests/entornos/docker/probar.cjs`) |
| Taller Web (HTML/CSS/JS en doble caja `srcdoc` + `data:`, CSP `preview-web`, `panel_propio: true`) | Web (frontend, `WEB-9` primer servidor y `WEB-10` proyecto final con `servidor.js`) | P3 Ola 2 · `entorno-web` (28 retos `WEB-1…3`, `WEB-9` y `WEB-10`, `tests/entornos/web/probar.cjs`). También el módulo SEO y GEO: 36 retos `SEO-1…3`, que `seo.js` corrige leyendo el HTML con `DOMParser`, sin ejecutarlo (`tests/entornos/seo/probar.cjs`) |
| Cliente de API (`api-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Web (backend) | P3 Ola 2 · `entorno-api` (20 retos `WEB-4…8`, `tests/entornos/api/probar.cjs`) |
| Consola SQL, con varias bases y `EXPLAIN` (`sql-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Bases de datos (SQL) | P3 Ola 3 · `entorno-sql` (32 retos `SQL-1…8`, `tests/entornos/sql/probar.cjs`) |
| Explorador NoSQL, con varias bases de MongoDB (`nosql-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Bases de datos (NoSQL) | P3 Ola 3 · `entorno-nosql` (32 retos `NOSQL-1…8`, `tests/entornos/nosql/probar.cjs`) |
| Consola Redis (`redis-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Bases de datos (Redis) | Etapa 23 · `entorno-redis` (24 retos `REDIS-1…6`, `tests/entornos/redis/probar.cjs`) |
| Explorador de grafos (`neo4j-sim.js` + `grafo.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Bases de datos (Neo4j) | Etapa 23 · `entorno-neo4j` (24 retos `NEO-1…6`, `tests/entornos/neo4j/probar.cjs`) |
| Repositorio de Git (`git-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Git | P3 Ola 4 · `entorno-git` (48 retos `GIT-1…10`; `GIT-10` es el proyecto final, `tests/entornos/git/probar.cjs`) |
| Git real (`git-vm/`: Git 2.47 en la máquina de `linux-vm`, CSP `worker-wasm`; mismos escenarios y validadores que el simulador) | Git | Etapa 31 · `entorno-git-vm`, apagado: solo administradores (48 retos, `tests/entornos/git-vm/probar.mjs`; receta en `scripts/entorno-git-vm/`) |
| Terminal Linux (`linux-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Linux | P3 Ola 4 · `entorno-linux` (72 retos `LIN-1…16`; `LIN-12`, sed y awk, se aprende tras `LIN-6`, y `LIN-13` a `LIN-16`, scripts, respaldos, administración, cron y ssh, tras `LIN-10`; `LIN-11` es el proyecto final, `tests/entornos/linux/probar.cjs`) |
| Laboratorio de Seguridad (`seguridad-sim.js` + `comprobar.js`, CSP `estricto`, `panel_propio: true`) | Ciberseguridad | P3 Ola 5 · `entorno-seguridad` (64 retos `SEG-1…16`, `tests/entornos/seguridad/probar.cjs`; `SEG-19` usa la terminal Linux y `SEG-20` el editor de Python) |
| Aula de pruebas (`motor.py` con pytest 9.2.0 y coverage 7.18.1 sobre el Pyodide de `programacion`, `comprobar.js`, CSP `worker-wasm`, `panel_propio: true`) | Pruebas y Calidad (QA) | Etapa 37 · `entorno-qa` (40 retos `QA-1…10`, `tests/entornos/qa/probar.cjs`; primera descarga 8,4 MB; 10 s como máximo cada vez que corre pytest). Apagado, las cuentas de administrador pueden abrir sus retos (`previa_admin` en `indice.json`) |
| Laboratorio de Redes (`redes-vm`: cuatro equipos en `ip netns` dentro del Linux 6.8 de `linux-vm`, `escenas.js`, `comprobar.js`, `mapa.js`, `captura.js`, CSP `worker-wasm`, `panel_propio: true`) | Redes y Protocolos | Etapa 38 · `entorno-redes-vm` (40 retos `RED-1…10`, `tests/entornos/redes-vm/probar.mjs`; primera descarga unos 8 MB; cada orden se corta a los 15 s). Apagado, las cuentas de administrador pueden abrir sus retos (`previa_admin` en `indice.json`) |
| Laboratorio de Nube (`nube-vm`: Git, curl, jq y un programa propio en Go sobre el Linux 6.8 de `linux-vm`, `escenas.js`, `comprobar.js`, `tablero.js`, `avisos.js`, CSP `worker-wasm`, `panel_propio: true`) | Nube y CI/CD | Etapa 39 · `entorno-nube-vm` (40 retos `NUBE-1…10`, `tests/entornos/nube-vm/probar.mjs`; primera descarga unos 11 MB; cada etapa del pipeline tiene 25 s y cada orden 30 s). Apagado, las cuentas de administrador pueden abrir sus retos (`previa_admin` en `indice.json`) |
| Laboratorio de IA (`nexus_ia.py`: tokens, BM25, coseno, JSON Schema, modelo simulado y transporte MCP; `motor.py`, `comprobar.js`, `paneles.js`, sobre el Pyodide de `programacion`, CSP `worker-wasm`, `panel_propio: true`) | Inteligencia Artificial y Agentes | Etapa 40 · `entorno-ia` (40 retos `IA-1…10`, `tests/entornos/ia/probar.cjs`; sin descargas aparte de Python; 10 s como máximo cada ejecución). Las respuestas del modelo están escritas en `respuestas.py`, a la vista en cada reto. Apagado, las cuentas de administrador pueden abrir sus retos (`previa_admin` en `indice.json`) |

## Añadir un lenguaje a Programación

Todos los lenguajes de Programación comparten el entorno `programacion`: la misma pantalla y el mismo editor. Python y JavaScript comparten además los 19 niveles. Cada lenguaje nuevo es un **submódulo independiente** dentro del entorno, con su motor y sus propios niveles, y sale en la misma pantalla de elección. No lleva `FLAGS` propio: va con `entorno-programacion`. Llega **desactivado** y el dueño lo activa en `/admin`, donde aparece solo.

**Retos de varios archivos** (parte 7, `LOG-20`, interruptor `programacion-archivos`). El reto lleva en `archivos`, por lenguaje, los que acompañan al principal: `{nombre, codigo, fijo?}`; con `fijo` son de solo lectura. El aula manda `cargar {codigo, archivos: [...]}`, `abrir {archivo}` al cambiar de pestaña, y el editor contesta `cambio {codigo, archivo}`. Python los escribe en una carpeta suya y los importa como siempre; en JavaScript `correr.js` cambia `import` y `export` por su equivalente sin mover líneas. Un caso puede traer su propio `archivos`, para comprobar que el programa lee el archivo y no copió los datos.

1. **Submódulo:** `static/entornos/programacion/lenguajes/<nombre>/`, con `editor.js` (nombre, colores, sangría y, si hace falta, la columna `lateral` junto a cada línea), `motor.js` (ejecuta el código) y `comprobar.js` (revisa los retos); sus funciones pueden devolver una promesa, como en Lua. Si el motor pesa, `preparar: true` en `editor.js` lo descarga antes de contar el tiempo del programa, como en TypeScript. Se añade `editor.js` a `entorno.html`. El motor lo carga el trabajador solo cuando alguien lo usa, así que un fallo suyo no toca a los demás.
2. **Niveles:** `internal/contenido/programacion/<PREFIJO>-1.json` y su entrada en `variantes` de `indice.json`.
3. **Nombre y pantallas:** una línea en `lenguajesConNiveles` (`internal/contenido/contenido.go`), su ficha en `opcionesLenguaje` (`internal/web/lenguaje.go`), su guía rápida en `internal/contenido/programacion/guia.json` y la línea del botón «Empezar con…» en `app.css`. `TestCadaLenguajeTieneTodoLoSuyo` avisa si falta algo. No lo añadas a `lenguajesDeSiempre` (`visibles.go`).
4. **Pruebas:** `tests/entornos/programacion/<nombre>/`. `comparar.cjs` contrasta el motor con la herramienta de verdad (GnuCOBOL en COBOL; GNU as y qemu en ensamblador; gcc y clang con vigilancia de memoria en C; lua5.4 en Lua; SWI-Prolog en Prolog; gforth en Forth; gfortran en Fortran; el TypeScript de npm en TypeScript) y guarda `referencia.json`, que `probar.cjs` usa en la CI.

No hace falta otra migración. El avance de cada lenguaje va aparte: el lenguaje activo se guarda en `course_languages` con la clave `programacion:ahora`, y la elección entre Python y JavaScript queda intacta en `programacion`.

## Límite conocido

Como la comprobación ocurre en el navegador del alumno, alguien con conocimientos podría marcarse un reto
sin resolverlo. En una academia solo se engaña a sí mismo. Si algún día hay certificados, la comprobación
de esos retos pasará al servidor.
