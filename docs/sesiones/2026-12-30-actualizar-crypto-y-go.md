# 2026-12-30 · `golang.org/x/crypto` y Go al día

El dueño vio 13 avisos de seguridad de `golang.org/x/crypto` en GitHub.

- **No afectaban a la aplicación:** son del paquete `ssh` y sus derivados. Aquí solo se compila `argon2`, para las contraseñas.
- **Los que se veían en la captura ya estaban corregidos** en la 0.52.0, publicada el 2026-12-25. GitHub seguía enseñándolos abiertos.
- Se sube a la 0.62.0, que cubre además los fallos de SSH corregidos después (0.55.0 y 0.56.0).
- **Go pasa de 1.25 a 1.26:** la librería lo exige y la 1.25 ya no recibe correcciones.
- **Las contraseñas guardadas siguen valiendo:** `argon2.IDKey` da la misma huella con las dos versiones.

**Cómo deshacerlo:** revertir el PR.
