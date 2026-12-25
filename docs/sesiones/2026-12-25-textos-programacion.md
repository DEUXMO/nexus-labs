# Sesión 2026-12-25 — Textos corregidos de Programación

- **Rama:** `fix/textos-programacion` (desde `develop`). El dueño pidió corregir los textos y aprobó abrir el PR.
- **Problema:** al comparar los 18 niveles con la documentación oficial (Python y MDN) aparecieron ocho puntos equivocados o confusos.
- **Qué cambia:**
  - `LOG-4.3.2`, `LOG-4.3.3` y `LOG-5.3.3` (JavaScript): una clave se busca con `Object.hasOwn`. Con `in`, contar un voto llamado «constructor» daba un resultado sin sentido.
  - `LOG-1.1.2` y `LOG-4.1.2` (JavaScript): `const` impide guardar otro valor en la variable, pero una lista sí puede crecer.
  - `LOG-5.2.3`: la cuenta revisa los cambios que pasan por sus métodos; el lenguaje no impide cambiar `saldo` desde fuera.
  - `LOG-10.2.1`: el área del círculo usa 3.1416 y no 3.
  - `LOG-18.1.3`: «tardarían años» pasa a «unos 8 billones de llamadas».
  - `LOG-1.4.2`: se explica `not` y `!` antes de usarlos en el ejemplo.
  - `LOG-15.1.1` y `LOG-17.1.3` (JavaScript): los emojis en `length`, y que `sort` cambia la lista original.
  - `LOG-12.3.3`: la frase sobre `if` ya no lo presenta como nuevo.
- **Qué no cambia:** ningún id ni lo que pide ningún reto. Quien responda con `in` sigue aprobando.
- **Cómo deshacerlo:** revertir el PR. No hay migraciones.
