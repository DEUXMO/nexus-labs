# 2026-12-31 · Etapa 28: constancias de ruta

- **Interruptor:** `constancias`, apagado. Con él aparecen «Mis constancias» en `/cuenta`, `/constancias/<ruta>` y `/verificar/<folio>`.
- **Cuándo se consigue:** al completar todos los niveles de una ruta. Se emite la primera vez que el alumno mira su cuenta o su constancia, así que también la tiene quien terminó antes. La fecha es la de emisión.
- **Una por lo que se aprende:** los niveles comunes de Python y JavaScript dan una; COBOL, C, Neo4j y los demás con niveles propios, la suya. PostgreSQL y MySQL comparten niveles y dan una sola, «SQL».
- **No caduca:** guarda cuántos niveles y retos había ese día. Si la ruta crece, sigue valiendo.
- **Privacidad:** empieza en «Solo para mí». Con el enlace activo se ven el nombre, la ruta y la fecha; nunca el correo. Un folio privado responde igual que uno que no existe, y la página pide a los buscadores que no la guarden.
- **Imprimir:** solo sale el diploma, con los colores claros aunque se use el tema oscuro.
- **Migración `0011_constancias.sql`:** dos tablas nuevas (`certificates`, `certificate_sharing`). No toca las existentes.

Distinto de la maqueta:

- Allí el enlace empieza activo. Aquí lo activa el alumno, porque enseña su nombre.
- El folio de la maqueta termina en un número seguido (`0482`): cambiándolo se verían los nombres de otros. Aquí termina en ocho letras al azar.
- No dice «demostrando dominio»: los retos se comprueban en el navegador del alumno, sin vigilancia. Dice lo que es cierto: que completó los niveles y retos.
- La privacidad es una para todas, como en la maqueta.
