# 2026-12-31 · Etapa 30: tabla de pruebas, registros y tipos

- **Tabla de pruebas** en «Resultado», con lo esperado y lo que dio el programa en cada una. Está en Python, JavaScript, TypeScript y ensamblador, si el reto tiene dos pruebas o más. En el teléfono son tarjetas.
- **No regala respuestas:** si el reto prefiere no decir lo esperado, la tabla pone «Mira la tarea».
- **Registros** (ensamblador): pestaña con los usados y `sp`, en hexadecimal y en decimal.
- **Tipos** (TypeScript): el aviso sale bajo el código mientras se escribe, sin pulsar nada.

Un fallo que apareció al hacerlo: antes la comprobación paraba en la primera prueba que fallaba. Al seguir con las demás, algún programa no terminaba nunca. Ahora el resto tiene un segundo; lo que no llega queda «Sin probar» y el aviso sigue siendo el de la primera que falló.

Distinto de la maqueta:

- La tabla va dentro de «Resultado», junto al aviso, y no en una pestaña más.
- Los registros van en una pestaña abajo: a la derecha del código ya está el lenguaje máquina.
- Los tipos no tienen pestaña propia: el aviso sale junto a la línea.

Queda de la Etapa 30: varios archivos, que necesita retos pensados para eso. La tabla tampoco está en COBOL, C, Lua, Prolog, Forth y Fortran.
