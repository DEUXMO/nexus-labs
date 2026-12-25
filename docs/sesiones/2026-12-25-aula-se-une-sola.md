# Sesión 2026-12-25 — El aula se une sola a develop

- **Rama:** `ci/aula-se-une-sola` (desde `develop`). Decisión del dueño: menos «Merge» a mano por cambio.
- **Qué cambia:** hacia `develop`, un PR que toca `aula.go`, `aula.html` o `aula.js` se une solo si todo está en verde. Hacia `main` sigue esperando.
- **Qué no cambia:** cuentas, base de datos, seguridad, publicación y automatizaciones esperan al dueño. `entornos.go` y `entornos_registro.go` también: fijan las reglas de seguridad (CSP) del marco de los retos. Los archivos de cada entorno (`static/entornos/`) ya se unían solos.
- **Cuándo empieza:** `unir-solo.yml` corre con el código de `main`, así que vale desde que este cambio llegue allí.
- **Pruebas:** `TestUnirSoloDecide` ejecuta el script real con un GitHub simulado.
- **Cómo deshacerlo:** revertir el PR.
