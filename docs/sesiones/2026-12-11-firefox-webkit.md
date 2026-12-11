# Sesión 2026-12-11 — Pruebas en Firefox y Safari (WebKit)

## Qué se pidió

Preparar el aula para encenderla: probar la ruta del alumno en Firefox y en el motor de Safari.

## Qué se hizo

- `tests/ui/smoke.mjs` acepta `NAVEGADOR=chromium|firefox|webkit` (por defecto Chromium). Las capturas
  de otros motores van a `tests/ui/capturas/<navegador>/`.
- CI tiene un trabajo nuevo, «Pantallas en firefox / webkit», con la misma prueba.
- **Fallo real encontrado y arreglado (Safari):** el editor no ejecutaba nada. Su trabajador nace de un
  blob y WebKit trata `'self'` dentro de él como origen «null», así que la CSP bloqueaba `trabajador.js`
  y la descarga de Python. La CSP del entorno nombra ahora también el origen real (`https://<host>`),
  sacado del Host de la petición y validado con una expresión estricta. Prueba:
  `TestCSPEntornoNombraElOrigen` (incluye Hosts maliciosos).

## Rarezas del robot de pruebas (no son fallos de la app)

- Firefox sin pantalla ignora la preferencia de color simulada: se salta «tema aplicado» allí y la
  prueba del botón de tema compara con el tema inicial.
- En Firefox, el primer clic dentro del recuadro del editor tras pulsar un botón de fuera no le da el
  foco (se reproduce con una página mínima de dos líneas). `escribir()` reintenta y comprueba el texto.
- Pyodide prueba `importScripts("data:…")` para saber qué tipo de trabajador es; la CSP lo bloquea (bien)
  y Firefox/WebKit lo anotan en la consola. Se filtra ese aviso concreto.
- WebKit anota un estilo bloqueado que inyecta su herramienta de capturas (`web-inspector://`). Se filtra
  solo en WebKit.
- A veces el robot de Firefox se pierde el aviso «página cargada» aunque la página cargó del todo
  (`readyState: complete`, nada pendiente; 1 de cada ~40 aperturas, visto también en CI). La prueba
  navega con `ir()`/`esperarURL()`/`recargar()`, que preguntan a la página si terminó de cargar:
  0 cuelgues en 90 aperturas seguidas y 5 pasadas completas seguidas en Firefox.

## Pendiente

- Que el dueño revise los textos de los niveles.
- Encender `aula` y `entorno-programacion` en Render (variable `FLAGS`).
