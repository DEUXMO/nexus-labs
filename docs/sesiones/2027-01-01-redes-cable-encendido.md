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

## El mapa que no quedaba a la vista (teléfono)
- El bloque `redes-movil` falló dos veces en Chrome ese día: tras tocar la pestaña Mapa, el mapa no estaba a la vista. Aquí no hay navegador para repetirlo, así que la causa no está confirmada.
- Leyendo el código apareció un camino que da justo ese resultado: si el ancho pasa un momento de 720 px y vuelve, la página cambiaba a Terminal y olvidaba que se había elegido el Mapa. Le pasaría a quien gira el teléfono. En Nube ocurría lo mismo con el Tablero.
- Ahora se recuerda la pestaña elegida, en Redes y en Nube. `smoke.mjs` gira el teléfono y comprueba que el mapa sigue ahí (solo en Redes).
- Si el mapa vuelve a faltar, la prueba falla igual, pero dice qué toques y cambios de tamaño llegaron a la página.
