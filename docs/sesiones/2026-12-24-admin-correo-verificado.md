# Sesión 2026-12-24 — El rol de administrador exige demostrar el correo

- **Rama:** `seguridad/admin-correo-verificado` (desde `develop`)
- **Tipo:** **Alto riesgo** (cuentas y permisos). Sin migraciones ni cambios de pantalla.

## Qué cambió

1. **`ADMIN_EMAILS`:** registrarse o entrar ya no da el rol. Se recibe al usar el enlace de «¿Olvidaste tu contraseña?» (`Restablecer`), que demuestra que el correo es de quien lo abre, cambia la contraseña y cierra las demás sesiones.
2. **Último administrador:** `CambiarRol` en PostgreSQL usa un candado (`pg_advisory_xact_lock`) para que dos cambios simultáneos no dejen la academia sin administradores.
3. **Aviso al arrancar** si hay `ADMIN_EMAILS` pero la recuperación por correo no está disponible.
4. `docs/DESPLIEGUE.md` explica cómo ser administrador.

## Qué se probó

- Go completo; cuentas, base y progreso también con `-race` contra PostgreSQL 16 temporal.
- Las pruebas nuevas fallan si se quita cada arreglo.
- Servidor real con PostgreSQL: registro con el correo de la lista (`/admin` 403), enlace del correo (`/admin` 200), sesión y contraseña anteriores rechazadas.
- 9 suites de entornos y prueba de pantalla en Chromium (316 comprobaciones).

## Sin probar

- Firefox, WebKit, métricas, correo real por Brevo y despliegue en Render.

## Antes de publicar

- Quien ya tenga el rol lo conserva: revisar en `/admin` que cada administrador sea conocido.
- Sin Brevo y `recuperar-clave`, nadie nuevo puede ser administrador por `ADMIN_EMAILS`.

## Cómo deshacerlo

- Revertir el commit; no hay cambios de base de datos.
