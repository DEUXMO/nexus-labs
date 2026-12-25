# 2026-12-25 · Cuentas, roles y actividad en el panel (Etapa 15)

El dueño eligió el PR #117 para encender y apagar rutas y lenguajes. Este trabajo va encima y añade solo lo que le falta.

- **`/admin/cuentas`:** buscador por nombre o correo, filtro por rol y confirmación antes de cambiarlo. El último administrador no se puede quitar. Se ven hasta 100 cuentas a la vez; el buscador llega a todas.
- **Registro:** ahora también dice quién dio o quitó el rol de administrador y a quién. Se filtra por rutas, lenguajes y cuentas.
- **`/admin`:** la lista de cuentas pasa a su página; queda un botón que lleva a ella.
- **Base de datos:** la migración `0008` añade una columna (`subject`) a `admin_activity`. No cambia datos.
- **Si el registro falla al cambiar un rol,** el rol cambia igual y el error queda en el log del servidor.
- **Falta:** `/admin/fuentes`, porque aún no existe la revisión de fuentes oficiales.
- **Cómo deshacerlo:** revertir el PR. La columna puede quedarse.
