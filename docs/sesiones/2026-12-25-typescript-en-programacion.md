# TypeScript dentro de Programación (2026-12-25)

Octavo submódulo de lenguaje, y el último de los cuatro que siguieron a Lua: Prolog, Forth, Fortran y TypeScript.

## Qué hay

- Nivel `TS-1`, «Avisos antes de fallar»: 12 retos en 4 pasos (datos con tipo, funciones claras, listas y objetos, lo que puede pasar).
- El compilador oficial de Microsoft, versión 6.0.3 (Apache-2.0), en `lenguajes/typescript/typescript-6.0.3/`. Corre en el navegador: revisa los tipos, explica el primer aviso en español y, si todo está bien, ejecuta.
- Va con `entorno-programacion`, sin migración nueva. **Llega desactivado:** los estudiantes lo ven cuando el dueño lo activa en `/admin`.

## Decisiones

- **La versión 6 y no la 7:** desde la 7 el compilador es un programa nativo, que no corre en el navegador.
- **Un programa con avisos no se ejecuta.** El `tsc` de verdad avisa y genera el archivo igual; aquí se enseña a arreglar antes de seguir.
- **Los retos comprueban los tipos, no solo la pantalla:** el comprobador añade líneas que TypeScript tiene que rechazar (`rechaza`) o aceptar (`acepta`). Con `any` no se aprueba.
- **Peso:** el compilador son 3,4 MB, cerca de 1 MB comprimido. Solo lo descarga quien elige TypeScript, y al empezar a escribir. Por eso hay dos cambios comunes:
  - `preparar: true` en `editor.js`: el motor se descarga antes de contar el tiempo del programa, con el mismo aviso que Python.
  - `entornos.go`: las carpetas con versión en el nombre se guardan en el navegador para siempre, como ya se hacía con Pyodide. Antes, el Lua de Wasmoon se volvía a descargar a los 5 minutos.

## Probado

- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 83 errores típicos se explican; 111 programas contestan lo mismo que el TypeScript de npm, con sus declaraciones completas.
- Pruebas de Go con PostgreSQL y prueba de pantalla completa en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales; en uno lento, la primera carga tardará unos segundos. Firefox y WebKit se prueban en la CI.
