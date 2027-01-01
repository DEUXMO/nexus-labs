# Sesión 2027-01-01 · Etapa 40 programada: ruta Inteligencia Artificial y Agentes

## Qué se hizo
- Ruta 12 `ia` con 10 niveles y 40 retos (`internal/contenido/ia/`), en su propia carpeta. Con ella se completan las 12 rutas.
- Laboratorio nuevo (`internal/web/static/entornos/ia/`) sobre el Python que ya usa Programación.
- El alumno escribe de verdad el presupuesto de tokens, BM25, el coseno, la búsqueda con citas, los esquemas, el bucle de un agente, un servidor y un cliente MCP, los permisos y las evaluaciones.
- El modelo de lenguaje es simulado. Lo que contesta está en `respuestas.py`, que se puede abrir en cada reto, y cada respuesta dice que estaba escrita de antemano.
- Cada reto se corrige con datos que el alumno no ve, para que no valga escribir la respuesta a mano.
- Color, icono, portada, inicio, radar de 12 ejes, guía rápida y tarjeta en el panel.
- Interruptor `entorno-ia`, apagado. Mientras tanto, quien administra puede abrir sus retos desde `/admin`.

## Diferencias con la maqueta, y por qué
- **MCP cambió.** La maqueta dibuja `initialize` y la versión `2026-03`. La versión vigente es la `2026-07-28`: quitó ese saludo, cada petición lleva su versión en `_meta` y existe `server/discover`. Se enseña la vigente y se cuenta que las anteriores usaban `initialize`.
- **El error `-32602` es para otra cosa.** La maqueta lo usa cuando `id` no es un número. La especificación lo reserva para una herramienta que no existe o una petición mal formada; un argumento que no cumple va en el resultado con `isError`, para que el modelo lo corrija. IA-7.3 enseña esa diferencia.
- **La inyección no queda «bloqueada» por marcar los datos.** La maqueta lo da por resuelto con delimitadores. Ayudan, pero un modelo real puede obedecer igual: la barrera que cuenta es la lista de herramientas permitidas. El nivel 8 lo dice y añade confirmar y revisar la salida.
- **Sin descarga extra:** la maqueta calculaba 1 o 2 MB. Todo cabe en dos archivos pequeños y SQLite ya viene con Python. Si ya se usó Programación, no se baja nada más.
- **Los números salen de la fórmula.** Los de la maqueta eran de ejemplo. En IA-3.2.1 pasa lo mismo que dibuja: con solo BM25 gana `DOC-01` y con la mitad de cada uno gana `DOC-04`.
- **Los vectores son una tabla de seis números hecha a mano.** El reto lo dice. Sirven para entender el coseno, no para buscar en textos cualquiera.
- **Distribución:** el recorrido va dentro de «Salida» y no en un panel fijo, para dejar sitio al editor. Fragmentos, tokens, mensajes, permisos y evaluaciones son pestañas.
- **Errores:** los cinco de la maqueta aparecen cuando pasan de verdad; no hay una página con el catálogo.
- **Marco del aula:** guía, botones y XP (10 por reto) son los del aula de siempre, no los dibujados. La página de la ruta no lleva la línea «Requisito previo», que el molde común no tiene.

## Probado
- `node tests/entornos/ia/probar.cjs`: 40 retos, 524 comprobaciones. Cada uno aprueba con su solución, y no con el código inicial ni con los errores típicos.
- `go vet ./...` y `go test ./...`.
- Pantallas en Chrome, Firefox y WebKit: en la CI del PR (bloque `ia-` de `tests/ui/smoke.mjs`).

## Sin probar
- Un teléfono real: escribir, ejecutar y leer el resultado en un Android de gama baja.
- Un lector de pantalla real.

## Pendiente, fuera de este PR
- Encender `entorno-ia` en el servidor, después de probarla en un teléfono.

## Fuentes
- Cambios de MCP 2026-07-28: https://modelcontextprotocol.io/specification/2026-07-28/changelog
- Herramientas y sus dos clases de error: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
