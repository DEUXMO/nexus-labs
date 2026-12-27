# 2026-12-27 · La terminal Linux real, visible para administradores con el interruptor apagado

Pedido por el dueño: probar en su teléfono la terminal Linux real (`entornos/linux-vm`, PR #170) sin encenderla para los alumnos.

- **Qué cambia:** con `entorno-linux-vm` apagado, una cuenta de administrador que abre un reto LIN-1 o LIN-2 ve la terminal real; los alumnos siguen viendo la simulada. Encendido, la ven todos, como antes.
- **Dónde:** `entornoPrototipo` en `aula.go` gana `SoloAdmin` (solo `linux`, no `sql`), `entornoSustituto` recibe si quien abre es administrador (`u.EsAdmin()`), y `entornoURLSinInterruptor` arma la URL sin mirar el interruptor. La prueba sin cuenta nunca cuenta como administrador.
- **Render:** no hace falta tocar `FLAGS`. Basta con desplegar.

**Probado:** `make check` y `TestEntornoSustitutoLinuxVM` (admin con el interruptor apagado ve LIN-1 y LIN-2 y no LIN-3; alumno no) y `TestEntornoSustitutoSQLNoEsSoloAdmin`. **Sin probar:** en un teléfono.

**Cómo deshacerlo:** revertir el PR.
