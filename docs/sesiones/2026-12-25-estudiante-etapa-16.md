# Sesión 2026-12-25 — Estudiante (Etapa 16)

- **Rama:** `feat/etapa-16-estudiante`, sobre `feat/etapa-14-acceso` (PR #111). Maquetas: `docs/diseno/16-estudiante/`. La mayoría ya estaba programada; aquí va lo que faltaba.
- **Error 500 (`errores.go`, `fallo.html`):** antes salía texto suelto. Ahora hay página con «Reintentar», que vuelve a la misma dirección o al formulario que falló. No consulta la sesión, porque el fallo suele ser de la base. Las peticiones del aula siguen recibiendo texto.
- **Reto que falla:** enseña «Tu programa mostró / Se esperaba» si lo que falla es la salida. No sale si el reto oculta la respuesta o si su mensaje no la dice.
- **404 y 403:** centradas, con el mismo marco que la 500.
- **Mi cuenta:** la regla de la contraseña se marca al escribir.
- **Estilo:** cabecera, estados en pastilla, mantenimiento del aula y el marcador en móvil.
- **Diferencias con la maqueta, a propósito:**
  - Se saluda con el nombre completo que la persona escribió.
  - La letra de la explicación sigue más grande que en la maqueta, para leer mejor.
  - Al aprobar se ve «Siguiente reto» en lugar de «Comprobar», no los dos.
- **Cómo deshacerlo:** revertir el PR. No cambia la base de datos.
