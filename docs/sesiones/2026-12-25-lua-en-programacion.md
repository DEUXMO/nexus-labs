# Lua dentro de Programación (2026-12-25)

Cuarto submódulo de lenguaje y último de la primera vuelta que aprobó el dueño (nivel 1 de cada uno).

## Qué hay

- Nivel `LUA-1`, «Tu primer programa en Lua»: 12 retos en 4 pasos, con ejemplos de videojuegos.
- El motor es el Lua 5.4 de verdad, compilado a WebAssembly por Wasmoon 1.16.0 (licencia MIT, copiado sin cambios en `lenguajes/lua/wasmoon-1.16.0/`). Son unos 155 KB comprimidos y se descargan la primera vez que alguien ejecuta Lua.
- Va con `entorno-programacion`, sin interruptor aparte y sin migración nueva.

## Decisiones

- **Una caja alrededor de Lua.** El programa del alumno no ve archivos, sistema, `debug`, `load` ni nada de la página. Tiene tope de pasos, memoria y texto, y cada ejecución estrena un Lua nuevo.
- Los errores de Lua se explican en español; el mensaje original se puede desplegar, como en Python.
- `trabajador.js` acepta ahora que un motor conteste con una promesa. Los demás siguen igual.
- El reto `LUA-1.4.2` enseña que en Lua el 0 cuenta como un «sí».

## Probado

- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 60 errores típicos se explican; 92 programas muestran lo mismo que el `lua5.4` de la terminal. También los ciclos sin fin, la memoria sin límite y la salida enorme, y que la caja no deja ver nada de fuera.
- Pruebas de Go con PostgreSQL real y prueba de pantalla completa en Chromium, escritorio y móvil simulado.
- En WebKitGTK 2.52.6 (el motor de Safari en Linux), el primer reto se aprueba.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit completos se prueban en la CI.
