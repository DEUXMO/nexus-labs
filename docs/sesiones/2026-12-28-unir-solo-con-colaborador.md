# 2026-12-28 · Unir solo, con un colaborador en su propia rama

Pedido por el dueño (PR #182): que Mario trabaje en la rama `Mario` con permiso Write, sin que nada suyo entre solo y sin
abrirle el resto del repositorio.

- **Qué cambia:** `scripts/unir-solo.sh` nunca une un PR de la rama `Mario` (o `mario/...`): avisa al dueño.
  La llamada que une usa `UNIR_TOKEN` si existe (token del dueño en el entorno `unir`, solo para `main`);
  si no existe, se usa `GITHUB_TOKEN` como antes. `unir-solo.yml` pide ese entorno.
- **Por qué no se pone GitHub Actions en la lista de excepciones de «solo-mario»:** un workflow escrito en la
  rama de Mario recibe el mismo `GITHUB_TOKEN` y puede pedir permiso de escritura en su propio archivo; con la
  excepción, podría escribir en develop. Sin ella, «solo-mario» lo frena.
- **Pasos del dueño:** en `docs/DESPLIEGUE.md`, sección «Un colaborador con rama propia (Mario)».

**Probado:** `TestUnirSoloDecide` con tres casos nuevos (rama `Mario`, `mario/x` y `Mario` con zonas
delicadas) y `make check`. **Sin probar:** la unión real con `UNIR_TOKEN`, que necesita que el dueño cree el
token y el entorno.

**Cómo deshacerlo:** revertir el PR. Sin `UNIR_TOKEN`, todo funciona como antes.
