# Sesión 2026-12-25 — Las ramas unidas se borran solas

- **Rama:** `ci/limpiar-ramas` (desde `develop`).
- **Qué hace:** al unir un PR, y una vez al día, borra las ramas cuyo último commit ya se unió. Quedan `main`, `develop` y las que tengan trabajo.
- **Decisión:** se compara el commit exacto, no solo el nombre: si alguien sube algo después de unir, la rama se queda.
- **Cómo deshacerlo:** quitar `limpiar-ramas.yml`. Una rama borrada vuelve con «Restore branch» en su PR.
