# 2026-12-27 · Python se vuelve a cargar solo tras cortar un bucle infinito

**Síntoma:** cuando un programa de Python tarda más de 10 s (casi siempre, un bucle que nunca termina), el entorno de Programación termina el trabajador y crea otro vacío. Al volver a pulsar «Ejecutar», el alumno esperaba de nuevo a que Python arrancara, con el aviso de «Cargando el motor…». En un teléfono de gama baja son varios segundos.

**Qué cambia:** en cuanto se corta el programa, el trabajador nuevo empieza a cargar Python en silencio (`recargarPython` en `entorno.js`), mientras el alumno lee el mensaje y corrige su código. No sale el aviso de carga. Si esa carga falla, la siguiente ejecución lo intenta otra vez y avisa como siempre.

**Medido:** Pyodide 314.0.8 tarda unos 1,4 s en arrancar en un servidor de 4 núcleos y usa unos 175 MB; en un Android de gama baja se estima varias veces más. La descarga (unos 6,3 MB comprimidos) ya quedaba en la caché del navegador, así que no se repite.

**Probado:** `make check` en verde. Prueba aparte con un trabajador simulado: antes, tras el corte no se cargaba nada y salía un aviso de carga; ahora el trabajador nuevo recibe «preparar» enseguida y no sale ningún aviso. No se probó en un teléfono real ni con `make ui`.

**Cómo deshacerlo:** revertir el PR.
