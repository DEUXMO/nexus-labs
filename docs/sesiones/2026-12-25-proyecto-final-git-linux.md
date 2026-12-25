# Sesión 2026-12-25 — Proyecto final de Git y de Linux

- **Rama:** `feat/proyecto-final-git-linux` (desde `develop`). El dueño pidió que cada módulo termine con un reto real, aprobó la propuesta («Aprobar y empezar») y aprobó abrir el PR.
- **Problema:** Git y Linux terminaban con retos sueltos de un comando. Nada juntaba lo aprendido en un trabajo real.
- **Qué cambia:**
  - `GIT-10` «Proyecto final: sacar la versión 3.0 con tu equipo» (Parte 4, 12 retos en 4 pasos): traer lo del equipo con stash y pull, commits claros, conflicto en la misma línea, push sin `-f`, merge, etiqueta `v3.0.0` y push de la etiqueta. Es `v3.0.0` porque `GIT-9` ya usa `v2.0.0`.
  - `LIN-11` «Proyecto final: la aplicación se cayó de madrugada» (Parte 4, 12 retos en 4 pasos): copiar la evidencia, contar errores con tuberías y `-i`, encontrar la primera línea de error, `chmod 600`, `rm tmp/*.tmp`, arrancar con el script, comprobar en el puerto 3000 e informe.
  - El mensaje final de `GIT-9.4.1` y `LIN-10.4.1` invita al proyecto.
- **Simuladores:**
  - `git-sim.js`: escenario con `commits` (rama, desde, mensaje y archivos, 12 como máximo) y `remoteCommit` (el commit que un compañero ya subió; `tras: n` lo hace partir de main tras los n primeros commits, para que choque).
  - `linux-sim.js`: `create(escenario)` con `archivos` (solo dentro de `/home/alumno`, modo válido o 644), `borrar` y `servidorCaido`; la orden `nexus-server --port 3000`, que arranca solo si puede leer `config/app.conf`; `curl` al puerto 3000 rehúsa si nadie escucha; `escucha()` y `listar()` para los validadores. `entorno.js` pasa el escenario.
  - Los validadores de los dos pueden devolver un texto con lo que falta. Los retos anteriores no cambian.
- **Pruebas:** `soluciones.json` admite `trampas` (varias por reto): 35 nuevas en Git y 38 en Linux. Pruebas de prototipos y límites para los escenarios nuevos. `marco.cjs` cubre los niveles nuevos. `contenido_test.go` y `ruta_test.go` con 4 Partes, 10 y 11 niveles.
- **Probado:** `make check` en verde. Cada reto aprueba con su solución y con otras formas correctas, y no aprueba con lo inicial ni con sus trampas.
- **Sin probar:** `make ui` (no había navegador en el entorno de trabajo). La marca visual de «Proyecto final» y la pantalla de cierre esperan la aprobación de su maqueta; por ahora el proyecto se ve como una Parte más.
- **Cómo deshacerlo:** revertir el PR. No hay migraciones ni interruptores nuevos.
