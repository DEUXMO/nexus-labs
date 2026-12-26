# 2026-12-26 · El aula repite sola una petición colgada

**Síntoma:** en el motor de Safari de la CI (WebKit para Linux), «Comprobar» siguió apagado 15 o 30 s. Dos veces: en local (reto de Fortran) y en el PR #152 (editor vacío).

**Qué se sabe**
- Con la máquina muy cargada, unas 9.000 cargas del aula dieron seis cuelgues: dos veces no llegó el editor y cuatro no llegó ni la página.
- En los dos cuelgues capturados con detalle, el navegador seguía en blanco y, en el que se miró el registro, el servidor había contestado las páginas en 4 ms o menos.
- Una página mínima, sin nada nuestro, no se colgó en 2.222 cargas.
- **Sin confirmar:** la causa dentro del motor, y si le pasa a un Safari de verdad. Tampoco se capturó el momento exacto de los dos fallos de «Comprobar»; se atribuyen a lo mismo por el parecido.

**Qué cambia:** antes, si una petición no llegaba ni fallaba, el alumno esperaba sin fin.
- Los datos del reto se vuelven a pedir a los 8 s; si tampoco llegan en 20 s más, sale el aviso con «Reintentar».
- El editor se vuelve a pedir una vez a los 12 s.
- En las pruebas, abrir una página en WebKit se reintenta una vez y queda anotado, como ya se hacía en Firefox.

**Cómo deshacerlo:** revertir el PR.
