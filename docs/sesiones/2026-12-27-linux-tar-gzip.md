# 2026-12-27 · Linux LIN-14: respaldar con tar y gzip (PR #178)

Tercero de los cinco niveles nuevos de Linux que aprobó el dueño, en la Parte 4 «Automatizar y administrar», después de `LIN-13`.

- **Qué cambia:** nivel `LIN-14` con 4 retos: empaquetar una carpeta con `tar -czf`, ver la lista con `tar -tzf`, recuperar en otra carpeta con `tar -xzf ... -C` y comprimir un registro con `gzip` para ver con `du -sh` cuánto ocupa.
- **Simulador:** `linux-sim.js` gana `tar` (`c`, `x`, `t`, `v`, `z`, `f`, `-C`, con o sin guion), `gzip`, `gunzip` y `zcat` (`-d`, `-k`, `-v`). No se comprime de verdad: el archivo guarda lo que tiene dentro y ocupa en disco un 30% de lo original, para que `du` y `ls -l` muestren la diferencia. Conserva permisos y respeta los límites de 64 KB y 200 archivos. Escribir encima de un paquete lo convierte en texto normal.
- **Otros:** la guía rápida suma una fila (`tar -czf`).

**Probado:** `make check`; `node tests/entornos/linux/probar.cjs` (64 retos, 114 trampas, tar y gzip de ida y vuelta, permisos y bordes); `node tests/entornos/marco.cjs`. **Sin probar:** `make ui` (aquí no hay navegador) y en un teléfono.

**Cómo deshacerlo:** revertir el PR.
