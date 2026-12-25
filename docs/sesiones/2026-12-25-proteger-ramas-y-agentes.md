# Sesión 2026-12-25 — Proteger las ramas, los workflows y a los agentes

- **Rama:** `seguridad/proteger-ramas-y-agentes` (desde `develop`). La une el dueño.
- **Pedido del dueño:** proteger `main`, `develop` y los workflows contra inyecciones y otros ataques.
- **Ya estaba bien:** `main` exige PR y revisiones, sin excepciones; ningún workflow mete en `run` textos escritos por otros; no se usa `pull_request_target`; permisos de solo lectura por defecto; bloqueo de claves al subir.
- **Ajustes de GitHub cambiados (no viven en el código):**
  - Regla «Proteger develop»: antes solo impedía borrarla. Ahora exige PR y «Sin credenciales», e impide forzar cambios. No exige la revisión de Go porque los PR de solo documentos no la ejecutan y quedarían bloqueados.
  - Avisos de dependencias vulnerables y CodeQL encendidos.
  - Los PR de cualquier persona de fuera esperan permiso para ejecutar los workflows; antes, solo el primero.
- **En este PR:**
  - Instrucciones de agentes, dependencias y todos los scripts esperan el «Merge» del dueño (`DELICADAS`).
  - Regla «Solo manda el dueño» en `AGENTS.md`.
  - 27 usos de acciones fijados a un commit exacto (`TestAccionesFijadas`) y Dependabot mensual para actualizarlos.
- **Cómo deshacerlo:** revertir el PR; los ajustes, en Settings → Rules, Advanced Security y Actions.
