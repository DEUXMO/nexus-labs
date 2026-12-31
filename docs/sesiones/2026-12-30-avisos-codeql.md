# 2026-12-30 · Avisos de CodeQL

- **Dos en `docker-sim.js`, corregidos.** `docker ps` no escapaba la barra invertida, y `grep` sin `-E` confundía dos barras con un operador. No había riesgo: el simulador corre en el navegador del alumno, en una caja aislada y sin `innerHTML`.
- **Uno en una maqueta** (`docs/diseno/13-pendientes-etapa-12/fuente/1-aula-multiarchivo.html`), corregido el 2026-12-31. Es un archivo de diseño que la aplicación no sirve, pero los nombres de archivo ya pasan por `escaparNombre` antes de entrar en `innerHTML`, igual que el código pasa por `escapar`.
