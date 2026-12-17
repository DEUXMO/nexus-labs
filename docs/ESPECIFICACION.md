# Especificación: NEXUS LABS en Go

Escrita con la skill `intent-first-spec`: primero el propósito y los límites, después el cómo.

## Para quién y para qué

- **Alumno:** alguien que nunca ha programado. Quiere saber en cada momento qué hacer después y
  comprobar por sí mismo que lo hizo bien.
- **Trabajo principal de cada pantalla:**
  - **Inicio:** devolverte a tu siguiente reto en un clic.
  - **Aula:** entender, ver un ejemplo, intentarlo y saber si lo lograste.

## Qué se conserva de la app anterior

- Los siete cursos y sus contenidos, en el orden pedagógico.
- Los IDs de retos (`LOG-1…18`, `DOCK-1…8`, etc.) para migrar el progreso.
- La forma de validar los retos (comparar la salida del programa del alumno con la esperada).

## Qué cambia

| Antes | Ahora | Por qué |
|---|---|---|
| Archivos JS gigantes con todo el contenido | Contenido en archivos de texto por nivel, servidor Go | Más fácil de editar y de probar |
| Firebase Auth + Firestore | Cuentas propias + PostgreSQL | Datos relacionales (progreso, rachas) y sin depender de un proveedor |
| Tailwind + muchos componentes | CSS propio con tokens v2 | Una sola fuente de colores medidos (WCAG) |
| Muchos botones iguales por pantalla | Un solo botón principal por pantalla | Saber siempre qué tocar |
| Versiones `?v=` a mano | Huella automática del contenido | Imposible olvidarse de subirla |

## Límites (lo que NO se hace)

- No se ejecuta código del alumno en el servidor hasta tener un ejecutor aislado (fase posterior).
  Mientras tanto se ejecuta en el navegador, como hoy.
- No se toca la app anterior en producción mientras esta no la sustituya.
- No se guardan contraseñas: solo su hash argon2id. No se guardan tokens de sesión: solo su SHA-256.

## Criterios de terminado por fase

Cada fase termina con: `make check` en verde, prueba de pantalla en escritorio y móvil con los dos temas,
capturas revisadas y una nota en `docs/sesiones/`.

## Fases

0. **Base:** esqueleto Go, sistema visual v2, PostgreSQL con migraciones, CI, despliegue preparado. *(en `main`)*
1. **Cuentas:** registro, entrada, recuperación de clave, Mi cuenta e Inicio personal («Sigue con…»). *(en `main`)*
2. **Aula + Programación:** editor, validación, Curso 1 (`LOG-1…18`, 216 retos). Interruptores `aula` y `entorno-programacion`. *(en `main`)*
3. **Resto de rutas y entornos aislados**, una por PR (precedido por blindaje P0 y reestructura visual v2.5). ← esta
4. **Progreso:** XP, rachas, niveles y Radar. Interruptor `radar`.
5. **Cambio de producción:** dominio, migración opcional de alumnos de Firebase, retirar la app anterior.
