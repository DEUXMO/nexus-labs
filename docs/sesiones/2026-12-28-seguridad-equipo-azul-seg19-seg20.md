# 2026-12-28 · Seguridad: SEG-19 y SEG-20, los primeros niveles del equipo azul

Pedido por el dueño (PR #181): empezar la ruta de Seguridad por equipos con los dos niveles azules que funcionan con entornos que ya existen.

- **SEG-19 · Leer registros como analista (12 retos):** se hace en la terminal Linux (`entorno: "linux"`), con un escenario propio (`logs/auth.log` y `logs/web.log`). Fuerza bruta por SSH, conteo por IP con `grep -oE | sort | uniq -c | sort -rn`, 404 de escaneo, inyección SQL con `-i`, evidencia en solo lectura e informe. Validadores en `entornos/linux/comprobar.js`.
- **SEG-20 · Tu primer script de detección (12 retos):** se hace en el editor de Programación (`entorno: "programacion"`), solo en Python. El alumno arma por piezas el script que lee el registro, cuenta fallos por IP, avisa si alguien entró después de fallar, guarda las alertas y respeta IPs de confianza.
- **Simulador Linux:** `grep` gana `-o` (solo el trozo que coincide; `-c` sigue contando líneas).
- **Ruta:** parte 2 de Seguridad queda `SEG-3, SEG-19, SEG-20, SEG-4`. Los 64 retos y los IDs de `SEG-1…16` no cambian, así nadie pierde progreso. Solo IPs de ejemplo (RFC 5737).
- **Interruptores:** además de `entorno-seguridad`, estos dos niveles necesitan `entorno-linux` y `entorno-programacion` encendidos.

**Probado:** `make check` (Linux 80/80 con SEG-19, Programación con SEG-20 en Pyodide, Seguridad 64/64), `TestCargarSeguridad` (18 niveles, 88 retos), `TestRutaSeguridadInterruptor` y `TestSeguridadEquipoAzulUsaOtrosEntornos`. **Sin probar:** en un navegador y en un teléfono.

**Cómo deshacerlo:** revertir el PR.
