# 2026-12-31 · Etapa 26: entrar con Google

- **Interruptor:** `oauth-google`, apagado. Además hacen falta `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`, que solo puede crear el dueño (pasos en `docs/DESPLIEGUE.md`).
- **Sin bibliotecas nuevas:** `internal/google` usa la biblioteca de Go. El `id_token` llega de Google al servidor por HTTPS; se comprueba emisor, destinatario, caducidad y `nonce`. La firma no se comprueba, como permite OpenID Connect en ese caso.
- **Un correo que ya tiene cuenta** pide su contraseña una vez. Al registrarse con correo no se comprueba de quién es, así que unirlas solas dejaría entrar a quien lo registró antes.
- **Solo el mismo correo:** así, quien recupera su cuenta por correo no hereda un Google ajeno.
- **Administrador:** Google nunca da ese rol, aunque el correo esté en `ADMIN_EMAILS`. Sigue saliendo solo de «¿Olvidaste tu contraseña?».
- **Cuenta sin contraseña:** su `password_hash` está vacío y ninguna contraseña entra. Puede crear una en Mi cuenta, y hasta entonces no puede desvincular Google.
- **Google de prueba:** fuera de producción, `/pruebas/google` contesta por Google. En producción se ignora aunque se configure mal.

**Sin probar:** con Google de verdad, porque faltan las credenciales.
