# Sesión 2026-12-24 — Prueba sin cuenta (entrega 3 de 3)

- **Rama:** `feat/prueba-sin-cuenta` (desde `develop`). Maquetas 3 y 4 de `docs/diseno/12-academia-clara-pc/`.
- **Qué hace:** quien visita elige lenguaje y hace los 12 retos del nivel 1 sin registrarse. Al crear la cuenta o entrar, los retos pasan a ella.
- **Interruptor:** `prueba-sin-cuenta`, apagado. Lo enciende el dueño (pasos en `docs/DESPLIEGUE.md`).
- **Decisión:** el avance va en una cookie (`py.7`: lenguaje y un bit por reto), sin tablas ni migración. No va firmada porque alterarla solo permite marcarse retos del nivel 1, lo mismo que ya puede hacer cualquier cuenta. Se lee con desconfianza.
- **Al entrar en una cuenta con avance:** se suman los retos que falten, sin XP doble; su lenguaje no cambia si ya hizo algún reto.
- **Si la base falla al pasar el avance:** la cuenta se crea igual, la cookie se conserva y el inicio lo avisa.
- **A tener en cuenta:** en un computador compartido, lo hecho en la prueba pasa a la primera cuenta que se cree o entre allí.
- **Cómo deshacerlo:** quitar el interruptor; no hace falta desplegar.
