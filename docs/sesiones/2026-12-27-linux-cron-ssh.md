# 2026-12-27 · Linux LIN-16: tareas programadas y acceso remoto con cron y ssh (PR #180)

Último de los cinco niveles nuevos de Linux que aprobó el dueño, en la Parte 4 «Automatizar y administrar». Con este, la ruta queda en 16 niveles, 72 retos y 5 Partes.

- **Qué cambia:** nivel `LIN-16` con 4 retos: ver las tareas con `crontab -l`; añadir el respaldo de las 3:00 sin borrar lo que había (`crontab -l > archivo`, `>>`, `crontab archivo`); crear las llaves con `ssh-keygen -t ed25519` y mostrar solo la pública; y copiar `config/app.conf` al servidor respaldo con `ssh-copy-id`, `scp` y comprobarlo con `ssh alumno@respaldo ls respaldos`.
- **Simulador:** `crontab` (`-l`, `-r`, `archivo` o `-`) revisa los 5 campos (`*`, `*/n`, rangos y listas) y, solo en la práctica, dice cuándo toca cada tarea desde la hora del simulador. `crontab -e` explica que no hay editor. `ssh-keygen` crea `~/.ssh/id_ed25519` (600) y su `.pub`. Hay un segundo equipo, `respaldo` (también `10.0.0.20`), con su propio disco: `ssh-copy-id` autoriza la llave, `ssh alumno@respaldo` entra hasta `exit`, `ssh alumno@respaldo orden` corre una orden allá y `scp` copia en los dos sentidos. Sin la llave autorizada, ssh responde `Permission denied (publickey)`.
- **Escenarios:** `crontab` (texto) es nuevo. Sin él, no hay tareas.

**Probado:** `make check`; `node tests/entornos/linux/probar.cjs` (72 retos, 138 trampas, campos de cron, próxima fecha, llaves, ssh de ida y vuelta, discos separados); `node tests/entornos/marco.cjs`. **Sin probar:** `make ui` (aquí no hay navegador) y en un teléfono.

**Cómo deshacerlo:** revertir el PR.
