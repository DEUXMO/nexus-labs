# 2026-12-31 · Página de guía rápida (Etapa 28, primera parte)

- **Qué hay:** `/guia` reúne las fichas de la guía rápida de todas las rutas abiertas. Se busca, se filtra por ruta o lenguaje y se copia.
- **Interruptor:** `guia`, apagado. Es distinto de `guia-y-constancias` (el de la maqueta) para encenderla sin esperar a las constancias.
- **Qué se ve:** solo lo que el alumno puede practicar. Redis y Neo4j no salen mientras estén apagados, ni los lenguajes desactivados en el panel.
- **Búsqueda:** la hace el servidor, sin tildes ni mayúsculas y en todas las rutas; primero salen las fichas del tema elegido. `guia.js` la hace mientras se escribe.
- **Estilos:** en `guia.css`, que solo carga esta página, porque el inicio está cerca de su límite de peso.
- **Peso del inicio:** había llegado a 200 KB, el límite. Los estilos del panel de administración pasan de `app.css` a `admin.css`, que solo cargan sus páginas: el inicio baja a 183 KB. Ninguna pantalla cambia de aspecto. Los estilos nuevos del panel van en `admin.css`.
- **Falta de la Etapa 28:** las constancias.
- **Cómo deshacerlo:** quitar `guia` de `FLAGS` o revertir el PR.
