# Sesión 2026-12-25 — Publicar solo con el Merge del dueño

- **Rama:** `seguridad/publicar-solo-con-merge` (desde `develop`). Pedido del dueño: tres arreglos de seguridad.
- **`unir-solo.sh`:** solo une hacia `develop`. Antes, un PR no delicado con base `main` se unía y se publicaba sin su Merge. Se quitó la parte que pedía publicar, porque ya no hace falta.
- **`deploy.yml`, clave de Render:** el trabajo usa el entorno `produccion`. Mientras el dueño no mueva `RENDER_DEPLOY_HOOK`, GitHub sigue usando el del repositorio, así que no se corta nada. Pasos en `docs/DESPLIEGUE.md`.
- **`deploy.yml`, `GH_TOKEN`:** solo lo reciben los tres pasos que llaman a GitHub, no el que ejecuta `npm ci`.
- **Pruebas:** `TestUnirSoloDecide` (casos hacia `main` y otra base) y `TestDeployProtegeSecretos`.
- **Cómo deshacerlo:** revertir el PR. Si ya se borró el secreto del repositorio, hay que volver a crearlo antes.
