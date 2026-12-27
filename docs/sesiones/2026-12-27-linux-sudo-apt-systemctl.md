# 2026-12-27 · Linux LIN-15: administrar el servidor con sudo, apt y systemctl (PR #179)

Cuarto de los cinco niveles nuevos de Linux que aprobó el dueño, en la Parte 4 «Automatizar y administrar», después de `LIN-14`.

- **Qué cambia:** nivel `LIN-15` con 4 retos: ver la diferencia entre `whoami` y `sudo whoami`; instalar `tree` con `sudo apt update` y `sudo apt install`; revisar y reiniciar la aplicación con `systemctl status` y `sudo systemctl restart`; y levantar la aplicación caída leyendo `journalctl -u nexus`, arreglando el permiso, arrancándola y dejándola activada con `enable`.
- **Simulador:** `sudo` deja de responder «no hace falta» y corre la orden como root (sin contraseña, `sudo -l` dice qué puede). `apt`/`apt-get` instala de un catálogo fijo (tree, htop, jq, cowsay) sin internet. `systemctl` maneja tres servicios (nexus, nginx, postgresql): status, is-active, is-enabled, start, stop, restart, enable, disable y list-units. El servicio nexus va de la mano del proceso y del puerto 3000, y no arranca si no puede leer `config/app.conf`. `journalctl -u` con `-n` muestra su diario. `tree` existe solo después de instalarlo.
- **Escenarios:** `servidorCaido` también deja nexus caído en systemctl, con la causa en el diario; `nexusDeshabilitado` es nuevo. El proyecto final `LIN-11` sigue igual: arrancar con `nexus-server` marca el servicio como activo.
- **Por qué simulado:** la terminal real de administrador usa Alpine (apk, sin systemd), así que no serviría para estas órdenes.

**Probado:** `make check`; `node tests/entornos/linux/probar.cjs` (68 retos, 126 trampas, sudo, apt, servicios y el diario del proyecto final); `node tests/entornos/marco.cjs`. **Sin probar:** `make ui` (aquí no hay navegador) y en un teléfono.

**Cómo deshacerlo:** revertir el PR.
