# 2026-12-25 · Acceso en el teléfono (Etapa 18)

Programa las maquetas de `docs/diseno/18-flujo-acceso-movil/`. Casi todo son estilos para pantallas de hasta 640 px (el aula, 760 px): en PC no cambia nada.

- **Portada:** lenguajes y rutas en listas compactas. Mide casi la mitad.
- **Elegir lenguaje:** dos grupos y acordeón: solo el marcado enseña su código. Crece sin alargarse con cada lenguaje nuevo.
- **Aula:** «Parte 1 de 4» bajo la barra, Guía rápida, y Terminal, Resultado y Variables también en el teléfono.
- **Crear cuenta y Entrar:** con avance de la prueba, el resumen va antes del formulario.
- **Fallo corregido:** el botón «Crear cuenta y guardar mi avance» ensanchaba el formulario y los campos se salían de la tarjeta.

## Diferencias con la maqueta, a propósito

- Se conservan los textos ya publicados y los bloques «Sin cuenta» y «Con tu cuenta gratis».
- Los botones del aula siguen fijos abajo, al alcance del pulgar.
- El grupo de lenguajes dice «Con sus propios niveles», sin número de retos, porque cada uno puede tener más.
- Los botones miden al menos 44 px de alto; la maqueta usa algunos más pequeños.

**Cómo deshacerlo:** revertir el PR. No hay cambios en la base de datos.
