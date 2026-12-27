# 2026-12-27 · Linux LIN-13: tu primer script de bash (PR #177)

Segundo de los cinco niveles nuevos de Linux que aprobó el dueño. Abre la Parte 4 «Automatizar y administrar»; el proyecto final `LIN-11` pasa a la Parte 5 sin cambiar sus retos.

- **Qué cambia:** nivel `LIN-13` con 4 retos: crear y ejecutar un script con `#!/bin/bash`, `chmod +x` y `./`; recibir datos con `$1` (y por qué van comillas simples al escribirlo con `echo`); decidir con `if [ -f ... ]; then ...; else ...; fi`; repetir con `for f in logs/*.log; do ...; done`.
- **Simulador:** los scripts ya no se leen línea por línea a secas. `linux-sim.js` gana `if`/`then`/`else`/`fi`, `for ... in ... do ... done` (también escritos en una sola línea de la terminal), `$1`…`$9`, `$#`, `$@`, `exit`, y las órdenes `[ ... ]` y `test` (`-f`, `-d`, `-e`, `-s`, `-r`, `-w`, `-x`, `-z`, `-n`, `=`, `!=`, `-eq`…`-ge`, `!`). Sin `while`, `until` ni `case`: con 400 pasos y 100 vueltas como máximo, ningún script cuelga la página.
- **Otros:** el mensaje final de `LIN-10` ya no dice que sigue el proyecto final; la guía rápida suma dos filas.

**Probado:** `make check`; `node tests/entornos/linux/probar.cjs` (60 retos, 102 trampas, scripts y bordes); `node tests/entornos/marco.cjs`. **Sin probar:** `make ui` (aquí no hay navegador) y en un teléfono.

**Cómo deshacerlo:** revertir el PR.
