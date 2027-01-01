# Sesión 2027-01-01 · Redes: un cable recién encendido ya cuenta como encendido

## Qué pasaba
- En RED-10.1.1, si el alumno pulsaba «Comprobar» justo después de encender los cables, a veces salía «falta encender una de sus puntas» aunque estaba bien. Falló una vez en la CI de `develop` y se repitió aquí: 1 de 69.
- En RED-2.2.1, el mapa dibujaba como apagado el cable que el alumno acababa de encender, y así se quedaba hasta la siguiente orden o hasta comprobar.

## Por qué
- Las dos cosas miraban `operstate`, el estado que Linux anota después. Aquí tardó unos 0,3 s, y hasta 1 s.

## Qué se hizo
- **RED-10.1.1** mira si la interfaz está encendida (la marca `UP` de `flags`), que cambia al instante. Ya no depende del reloj.
- **El mapa** se vuelve a leer una sola vez, 1,2 s después, si algún cable sale apagado.
- Se repasaron los 40 validadores: ningún otro mira `operstate`.

## Probado
- RED-10.1.1: 94 veces seguidas comprobando al instante, sin fallos.
- Los 40 retos de Redes con su solución, 82 comprobaciones al instante, sin fallos, y `tests/entornos/redes-vm/probar.mjs` completo.
- Caso nuevo: con una sola punta sin encender, RED-10.1.1 no aprueba.
- En la CI: el mapa de RED-2.2.1 en Chrome, Firefox y WebKit (bloque `redes-` de `tests/ui/smoke.mjs`).

## Sin probar
- Un teléfono real.

## La pestaña que no cambiaba (solo en la CI, Chrome en tamaño de teléfono)
- Falló cuatro veces ese día: dos en la pestaña Mapa de Redes y dos en la pestaña Código de QA. Siempre en el toque de después de una foto de la página entera.
- Se añadió un rastro a la prueba, y dijo «no llegó ningún toque»: el taller no recibió nada, y cinco segundos después tampoco. El robot toca, pero Chrome no lo entrega al taller, que vive en otro proceso.
- Esperar a que el taller se dibujara no lo arregló (se probó y se quitó). Ahora, en Chrome con tamaño de teléfono y con el taller abierto, la foto es de lo que cabe en la pantalla y no de la página entera. Las comprobaciones son las mismas.
- Que la foto sea la causa se deduce de que las cuatro veces fue justo después de una; en local no se pudo repetir.
- Si vuelve a pasar, la prueba falla y dice qué llegó a la página.

## Otros dos fallos pequeños, vistos al buscar ese
- **Al girar el teléfono** con el Mapa de Redes o el Tablero de Nube abierto y volver, la página se quedaba en Terminal. Ahora recuerda la pestaña elegida.
- **El aviso «Todavía no has escrito nada»**, que dice cómo empezar, se borraba medio segundo después de abrir el reto, en Redes y en Nube. Ahora se queda hasta la primera orden.
- Probado aquí en Chromium con las pruebas de pantalla de QA, Redes, Nube e IA, en escritorio y en tamaño de teléfono.
