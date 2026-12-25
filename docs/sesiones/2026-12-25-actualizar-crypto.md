# Sesión 2026-12-25 — Actualizar golang.org/x/crypto

- **Rama:** `seguridad/actualizar-crypto` (desde `develop`). La une el dueño.
- **Qué cambia:** `golang.org/x/crypto` de 0.45.0 a 0.52.0 y, con ella, `golang.org/x/sys` de 0.38.0 a 0.45.0. Cierra las 13 alertas de Dependabot.
- **Riesgo real antes del cambio:** ninguno conocido. Las alertas son de SSH, que la aplicación no usa; solo usa `argon2` (contraseñas).
- **Contraseñas guardadas:** siguen sirviendo. Se comparó el código de `argon2` y `blake2b` entre las dos versiones.
- **Probado:** compila, `go vet`, `go mod verify` y pruebas de progreso, base de datos y configuración.
- **Sin probar en local:** pruebas de `internal/cuentas` (Windows bloqueó el programa); las ejecuta la CI.
- **Cómo deshacerlo:** revertir el PR.
