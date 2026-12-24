# Sesión 2026-12-24 — Aula de Python: escribir desde cero en el nivel 1

- **Rama:** `feat/aula-editor-vacio-nivel-1` (desde `develop`)
- **Tipo:** Cambio visible para el alumno, con maqueta aprobada (`docs/diseno/11-aula-editor-vacio/`). Sin migraciones.

## Qué cambió

1. **Editor vacío** en los 8 retos Base y Caso de `LOG-1` en Python, con el enunciado reescrito paso a paso. Los 4 Trampa y todo JavaScript siguen igual.
2. **Ejemplo:** se tapa al empezar a escribir y se vuelve a ver con un clic.
3. **Avisos al escribir:** nombres que no existen y errores de escritura. No corrige la palabra que se está escribiendo. Sin sugerencias de palabras.
4. **Al aprobar:** variables paso a paso y revisión con reglas fijas, que no cambia la nota.
5. **«Vaciar editor»** se puede deshacer con «Recuperar mi código».
6. **Servidor:** un `inicial` igual a `""` es un editor vacío a propósito; si falta la clave, sigue sin arrancar.
7. `LOG-1.2.3` y `LOG-1.3.3` ahora comprueban también que se muestre el resultado (en los dos lenguajes).
8. **Botones del aula:** no se encienden antes de que llegue el reto.
9. **Prueba de pantalla:** el fallo intermitente de los talleres era del robot, que pulsaba antes de que el taller estuviera dibujado y el clic caía fuera. Ahora espera.

## Qué se probó

- Go completo con PostgreSQL 16 temporal, `make vet` y las 9 suites de entornos (Programación: 712 comprobaciones).
- Pantalla en Chromium: 340 comprobaciones, 4 veces en verde tras el arreglo del punto 9.
- Métricas: nada fuera de presupuesto; aula sin fallos de accesibilidad.

## Sin probar

- Firefox y WebKit (los prueba la CI), un teléfono real y alumnos reales.

## Pendiente

- «Usar mi Python» (segunda etapa) y los niveles 2 a 18.
- Quien ya tenía un borrador guardado en su navegador lo sigue viendo; con «Vaciar editor» empieza desde cero.

## Cómo deshacerlo

- Revertir el commit; no hay cambios de base de datos ni interruptor propio.
