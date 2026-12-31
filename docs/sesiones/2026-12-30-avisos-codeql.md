# 2026-12-30 · Avisos de CodeQL

- **Dos en `docker-sim.js`, corregidos.** `docker ps` no escapaba la barra invertida, y `grep` sin `-E` confundía dos barras con un operador. No había riesgo: el simulador corre en el navegador del alumno, en una caja aislada y sin `innerHTML`.
- **Uno en una maqueta** (`docs/diseno/13-pendientes-etapa-12/fuente/1-aula-multiarchivo.html`), sin cambiar. Es un archivo de diseño con datos fijos que la aplicación no sirve. Se descarta en GitHub.
