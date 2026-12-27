# 2026-12-27 · Linux LIN-12: cambiar y resumir texto con sed y awk (PR #175)

Pedido por el dueño: construir los niveles nuevos de Linux que aprobó en la propuesta (bash, tar, sudo/apt/systemctl, cron/ssh y sed/awk). Este es el primero de cinco, uno por PR.

- **Qué cambia:** nivel `LIN-12` con 4 retos (sustituir con sed, guardar con `sed -i`, sacar una columna con awk y filtrar un CSV con `awk -F,` saltando el encabezado). Va en la Parte 2, después de `LIN-6`: el id es nuevo y el orden lo da `indice.json`, como pasó con `WEB-9`. El proyecto final `LIN-11` no cambia.
- **Simulador:** `linux-sim.js` gana `sed` (`s///` con `g`, `i` y `p`, `p`, `d`, direcciones por número, `$`, `/patrón/` y rangos, `-n`, `-i`, `-E`, `-e`) y un `awk` acotado (`-F` de un carácter, `BEGIN`/`END`, condiciones con `&&`, `||`, `!`, `~`, comparaciones como awk —número o texto—, `print`, `$N`, `$NF`, `NR`, `NF`, variables con `=`, `+=`, `++`, aritmética). Sin bucles ni `printf`. Los patrones pasan por los mismos límites que `grep`.
- **Retos:** cada reto trae su escenario (`logs/acceso.log` y `datos/pedidos.csv`). `comprobar.js` gana `sale()` para comparar la salida exacta.
- **Guía rápida:** dos filas nuevas (sed y awk).

**Probado:** `make check`; `node tests/entornos/linux/probar.cjs` (56 retos, 90 trampas, sed/awk contra salidas de Linux y bordes); `node tests/entornos/marco.cjs`. **Sin probar:** `make ui` (aquí no hay navegador) y en un teléfono.

**Cómo deshacerlo:** revertir el PR.
