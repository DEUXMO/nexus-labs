# 2026-12-31 · Respuesta a la investigación «4 rutas nuevas»

Responde a `2026-12-31-investigacion-4-rutas-vm-reales.md` (PR #252).

**Decisión del dueño:** Propuesta A, en este orden: **QA, Redes, Nube e IA**. Las maquetas las hace Antigravity y empieza por QA. No se programa ninguna ruta hasta que su maqueta esté aprobada y unida en `develop`.

| Etapa | Ruta | Condición antes de dibujar |
|---|---|---|
| 37 | `qa` | Ninguna: puede empezar ya con el encargo de abajo |
| 38 | `redes` | Que su Linux funcione en un teléfono real |
| 39 | `nube` | QA y Redes definidas: usa piezas de las dos |
| 40 | `ia` | Resolver cómo se practica MCP (punto 5) |

## Las seis preguntas

| Pregunta | Respuesta |
|---|---|
| 1. ¿A o B? | **A**, las cuatro rutas. La B queda para después, solo si `ia` la necesita |
| 2. ¿Gzip o aligerar `/inicio`? | **Gzip para CSS y JS**, en un PR propio y antes de programar la ruta 9. Sirve con A o con B |
| 3. ¿Caben `redes-vm` y `ci-vm`? | **Redes: sí en memoria, justo en descarga** (probado abajo). `ci-vm`: sin probar. Permisos: `alumno` con `sudo`, no una consola de administrador |
| 4. ¿Motor de `qa`? | **Sí, Pyodide**, con `pytest` y cobertura de verdad: 2 MB más, no 0. La máquina v86 para contratos de API no hace falta |
| 5. ¿Techo de `ia`? | Cerrar primero sin ONNX. Ojo: **MCP por `stdio` no funciona dentro de Pyodide** |
| 6. ¿Orden? | QA (37), Redes (38), Nube (39), IA (40) |

### 2. Peso de `/inicio`

- `app.css` pasa de 83.374 a 15.337 bytes con gzip: unos **66 KB** menos. Las fuentes `woff2` ya vienen comprimidas y no ganan nada. La cifra de «~100 KB» del documento no sale solo del CSS.
- El `gzip` de hoy solo cubre `static/entornos/`. No se ha comprobado si Render ya comprime por su cuenta en producción; la prueba de métricas mide el servidor sin Render delante.

### 3. Redes: lo que se probó

Se compiló el núcleo 6.8 de la receta actual con espacios de red, `veth`, puente, `iptables`, NAT, IPv6 y captura de paquetes, y se arrancó en v86 0.5.530 (Node, no un navegador) con los 96 MiB de siempre.

| Prueba | Resultado |
|---|---|
| Cuatro equipos en línea (casa, router, internet, web) con `ip netns` | Funciona; armarlos tarda 1,4 s |
| `ping` sin NAT y con NAT | Falla sin NAT y responde con NAT, como debe |
| `traceroute`, regla `iptables DROP` y sus contadores | Funciona |
| `tcpdump` | Captura paquetes reales |
| Memoria libre con la red armada | Unos 49 de 74 MB |
| Núcleo | 1,8 MB (el actual, 1,3 MB) |
| `estado.zst` | **9,0 MB, todavía sin `nginx`, `openssl` ni `dnsmasq`** |

- El peso se midió con programas de Ubuntu, más pesados que los de Alpine. Aun así, «6 a 8 MiB» con todo dentro es optimista: el tope será **10 MB** y lo que no quepa se queda fuera.
- **Permisos:** `alumno` no puede crear redes y con un `sudo` sencillo sí. Se conserva así el indicador `$ ` que espera `maquina.js` y se practica como en un equipo real. Si el alumno entra en una consola de `root`, el indicador pasa a `#` y `maquina.js` espera 8 s de más: habrá que ajustarlo.
- IPv6 llena la captura de mensajes propios. La maqueta de `tcpdump` debe enseñar un filtro (`tcp port 80`), no la captura entera.
- **Imagen común:** se comparten emulador, terminal, `maquina.js` y, si se puede, el núcleo nuevo. Cada ruta tiene su propio `estado.zst`, para no bajar lo que no usa.
- **Falta:** un teléfono real. Sin eso no se dibuja la Etapa 38.

### 4. QA: lo que se probó

Con el mismo Pyodide 314.0.8 del repositorio, en Node: `pytest` 9.2 con parámetros, preparación compartida, excepciones y dobles de prueba, y `coverage` 7.18 con líneas y ramas.

- Son 2,07 MB de paquetes que se bajan solo al abrir QA. La primera ejecución tardó 2 s y las siguientes 0,13 s; en un teléfono tardará más.
- **Pruebas de mutación:** tres cambios al código probados en 0,35 s con un generador propio de pocas líneas. `mutmut` arrastra demasiadas dependencias.
- **Pruebas por propiedades:** `hypothesis` ya no publica una versión en Python puro y no viene en este Pyodide. Se hará con un generador propio de semilla fija; la maqueta no debe nombrar `hypothesis`.
- **Cobertura solo en Python.** En JavaScript no hay medidor y no se debe dibujar.
- Los contratos de API usan el simulador que ya existe en Web. Pyodide no abre puertos: no se debe decir «HTTP real».

### 5. IA

- Pyodide no puede abrir procesos (comprobado: `emscripten does not support processes`), y la máquina Linux no trae Python. El «MCP real por `stdio` con 1 o 2 MiB» no sale tal como está escrito.
- Dos salidas para decidir en la Etapa 40: cliente y servidor dentro del mismo Python, con mensajes JSON-RPC de verdad y transporte en memoria; o dos programas pequeños dentro de la máquina Linux.
- Sin modelo generativo, las respuestas «del modelo» van escritas de antemano. La pantalla debe decirlo.

## Los cinco hallazgos previos

| Hallazgo | Comprobado | Qué se hace |
|---|---|---|
| 1. Slugs y siglas | Cierto | Quedan `qa`/`QA`, `redes`/`RED`, `nube`/`NUBE`, `ia`/`IA` |
| 2. `010` en la portada | Cierto (`home.html:77`) | Se arregla antes de la ruta 10; QA es la 09 y no lo sufre |
| 3. Caché de `imagen-git-1.0.0` | Cierto | Se amplía la regla en un PR pequeño; las imágenes nuevas se llaman `imagen-1.0.0` |
| 4. Pruebas y diseño para 8 rutas | Cierto, y falta un caso | Con QA son **9**, no 12: la portada queda 4 + 4 + 1. Hay que dibujarla con 9 |
| 5. Permisos en `ttyS0` | Cierto | `sudo` para `alumno` (punto 3) |

**Cifras del documento que siguen siendo estimaciones:** 183 KB de `/inicio`, memoria en el navegador, peso y viabilidad de `ci-vm` y todo lo de ONNX. El binario sí se midió: 67,4 MiB, dentro de lo que decía.

## Encargo para Antigravity: Etapa 37, ruta QA

Solo contenido. El diseño visual, el color de la ruta y la composición son de Antigravity y del dueño.

**Qué enseña:** a demostrar que un programa funciona y a encontrar dónde falla, desde cero. Supone Programación hasta `LOG-7`, y varios archivos (`LOG-20`). Se practica en Python; solo `QA-9` toca una página web.

**Niveles propuestos (10 niveles, 4 retos cada uno). El dueño los aprueba con la maqueta.**

| Parte | Nivel | Qué aprende |
|---|---|---|
| 1. Empezar a probar | `QA-1` Qué es probar | Caso, resultado esperado y resultado obtenido; escribir un aviso de fallo que otro pueda repetir |
| | `QA-2` Tu primera prueba con `pytest` | Preparar, actuar y comprobar; leer un fallo |
| | `QA-3` Elegir buenos casos | Grupos, límites y tablas de casos (`parametrize`) |
| 2. Probar con orden | `QA-4` Errores esperados y preparación compartida | `pytest.raises` y `fixture` |
| | `QA-5` La prueba primero (TDD) | Rojo, verde y ordenar |
| | `QA-6` Dobles y pruebas inestables | Sustituir reloj, azar y servicios; por qué una prueba falla a veces |
| 3. ¿Tus pruebas sirven? | `QA-7` Cobertura | Líneas y ramas; por qué 100 % no significa «sin errores» |
| | `QA-8` Mutación y propiedades | Cambiar el código a propósito y ver si las pruebas lo notan |
| 4. El sistema entero | `QA-9` Contrato y pantalla | Respuesta de una API, y botones, textos y accesibilidad de una página |
| | `QA-10` Proyecto final | Plan, pruebas y aviso de fallo de una tienda pequeña |

**No repetir `LOG-7`:** allí el alumno ya escribe a mano una función que devuelve verdadero o falso (`LOG-7.4.1` a `7.4.3`: sumar, año bisiesto y ordenar). QA empieza en `pytest` y no usa esos tres ejemplos.

**Pantallas y qué debe mostrar cada una**

1. **Aula de QA:** el programa que se prueba (solo lectura cuando toca), el archivo de pruebas del alumno, la tarea y «Ejecutar» / «Comprobar».
2. **Resultado de las pruebas:** una fila por prueba con su nombre y si pasa o falla; al abrir un fallo, la línea, lo esperado y lo obtenido.
3. **Cobertura (`QA-7`):** porcentaje, y qué líneas y ramas quedaron sin probar, marcadas en el programa.
4. **Mutación (`QA-8`):** lista de cambios hechos al código, cada uno «detectado» o «se escapó», con la línea.
5. **Mapa `/rutas/qa`:** 4 partes y 10 niveles.
6. **Portada, radar, `/inicio` y `/admin` con 9 rutas,** más una comprobación de que portada y radar aguantan 12.

**Estados:** primera carga con avance (Python y paquetes de prueba); sin ejecutar; todas pasan; alguna falla; la prueba tiene un error de escritura; no se encontró ninguna prueba; bucle sin fin cortado a los 10 s; paquetes que no bajaron, con «Reintentar»; reto aprobado. Y uno propio de esta ruta: **las pruebas pasan, pero no detectan el programa defectuoso**, así que el reto no aprueba. Es el más importante y tiene que entenderse sin ayuda.

**Datos de ejemplo:** `envio.py` con `costo_envio(total, socio)`: envío gratis desde 100.000 o si es socio, 12.000 en los demás casos y error si el total es negativo. Sale de ejecutarlo de verdad: `assert 12000 == 5`, 5 pasan y 1 falla.

**Formatos:** los de siempre, PC (`1440 px`) y teléfono (`390 px`), tema claro y oscuro. En el teléfono, el resultado se lee sin perder el código.

**No dibujar:** navegadores automáticos (Playwright, Selenium), pruebas de carga, cobertura de JavaScript, `hypothesis`, un servidor real ni un número fijo de niveles de toda la academia.

## Sin tocar

Solo se añade este archivo. Las pruebas de Redes y de QA se hicieron fuera del repositorio y no dejan código.
