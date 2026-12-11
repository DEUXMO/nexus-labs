# Sesión 2026-12-11 — Recuperar la contraseña

## Qué se pidió

El dueño eligió, de la lista de siguientes pasos, «recuperar contraseña» y aprobó el plan.

## Qué se hizo

- **Enlace «¿Olvidaste tu contraseña?»** en Entrar → `/recuperar` pide el correo → llega un correo con un
  enlace → `/nueva-clave` pide la contraseña nueva → entra a su inicio con el aviso «Guardamos tu contraseña nueva.».
- **Correos con Brevo** (`internal/correo`) por su conexión por internet HTTPS: Render gratis bloquea los puertos
  de correo clásicos desde septiembre de 2025. Fuera de producción, los correos van a un buzón en memoria
  (`/pruebas/ultimo-correo`, que en producción da 404).
- **Seguridad:**
  - La respuesta es la misma exista o no la cuenta, y el correo se manda en segundo plano para que el tiempo
    de respuesta tampoco lo delate.
  - El enlace sirve una vez, caduca en 30 minutos y se guarda solo su huella (SHA-256), como las sesiones.
  - Máximo 3 enlaces por hora por cuenta. Al usar uno, los demás dejan de servir.
  - Abrir el enlace no lo gasta (los revisores de correo abren los enlaces solos); se gasta al guardar,
    dentro de una transacción.
  - Antes de calcular la contraseña cara (argon2) se comprueba que el enlace exista, para que códigos
    inventados no gasten procesador.
  - El enlace se arma con `SITIO_URL`, nunca con la cabecera `Host` (evita enlaces envenenados).
  - Usar el enlace cierra todas las sesiones abiertas y borra el bloqueo por intentos fallidos.
  - Ni el enlace ni el correo se escriben en los registros del servidor.
- Interruptor nuevo `recuperar-clave`; migración `0003_recuperar_clave.sql` (tabla `password_resets`).

## Probado

- Pruebas de Go: `correo_test.go`, `cuentas_test.go` (memoria y PostgreSQL real), `recuperar_test.go`
  (también con detector de carreras), `config_test.go`, `make check`.
- Prueba de pantalla en Chromium, Firefox y WebKit: recorrido completo con clics reales en escritorio y móvil,
  enlace usado que ya no sirve, sin scroll horizontal; capturas revisadas.

## Sin probar

- El envío real con Brevo: necesita que el dueño cree la cuenta y ponga la clave en Render.
