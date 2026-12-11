# Sesión 2026-12-11 — Inicio: «Continuar» donde quedó el alumno

## Qué se pidió

Que el inicio deje de invitar siempre a «Empezar nivel 1» y reconozca el avance. El dueño aprobó el plan
con tres estados y sus textos.

## Qué se hizo

- `internal/web/inicio.go`: `calcularInicio` resume el avance en Programación a partir de los retos
  completados (los de otras rutas no cuentan). Estados:
  - **nuevo**: igual que antes («Empieza con tu primer programa», «Empezar nivel 1»).
  - **en curso**: «Sigue donde lo dejaste», «Programación, nivel N · «nombre»: reto X de 12» y el botón
    «Continuar nivel N», que lleva directo al primer reto sin hacer. En la lista de rutas:
    «En curso · H de 18 niveles».
  - **terminado**: «Terminaste Programación», botón «Repasar niveles» (al primer reto) y la ruta «Completada».
- La fila muestra 5 niveles alrededor del actual (el actual al centro, sin salirse de la lista). Los niveles
  completos tienen el nodo relleno y la línea de color; los lectores de pantalla oyen «(completado)».
  En móvil: «Nivel N de 18: nombre» (antes decía «de 5»).
- Con el aula apagada, el botón se ve desactivado con el texto que corresponde y no enlaza al aula.
- Se quitó `primerosNiveles`, que ya no se usaba.

## Probado

- `make check` completo con PostgreSQL 16. Pruebas nuevas en `inicio_test.go`: sin avance (y que el avance de
  otra ruta no cuenta), en curso (reto pendiente, ventana de niveles al inicio, al centro y al final, reto
  suelto adelantado), terminado, y la página completa antes y después de completar un reto, con el aula
  encendida y apagada.
- Prueba de pantalla con `AULA=1`.
- En Chromium, con cuatro cuentas (sin avance, nivel 3 reto 5, nivel 12 y curso completo): textos, fila de
  niveles y destino del botón correctos; móvil (Pixel 7) sin desborde; consola sin errores.

## Sin probar

- Firefox y Safari.
- El tema oscuro de la fila de niveles completados (usa las mismas variables de color que el aula).
