# 2026-12-30 · Métricas en los PR que llegan desde un fork

Un colaborador puede trabajar desde su propio fork, sin permiso de escritura en este repositorio. Así, GitHub da siempre a sus workflows un permiso de solo lectura y ningún secreto, aunque pidan más.

- **Fallaba un paso:** «Métricas» intentaba comentar la tabla en el PR, y con solo lectura no puede. Ahora, si el PR viene de un fork, la tabla queda en el resumen de la ejecución y no se comenta.
- **Ya estaba listo:** `unir-solo.sh` nunca une un PR de otro repositorio; las demás revisiones solo leen.

**Cómo deshacerlo:** revertir el PR.
