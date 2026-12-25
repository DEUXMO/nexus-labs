# Sesión 2026-12-25 — La página cuenta los niveles sola

- **Rama:** `mejoras/contar-niveles` (desde `develop`). Pedido del dueño: que un nivel nuevo solo necesite su Merge a `main`.
- **Qué cambia:** el número de niveles de las siete rutas sale del curso cargado (`Server.rutas`), no de `routes.go`. Los números en pantalla son los mismos.
- **Efecto:** añadir un nivel ya no toca `routes.go`, que siempre espera al dueño. La lista de zonas delicadas no cambia.
- **Al añadir un nivel** siguen cambiando su JSON, `indice.json`, las pruebas con el total y los documentos: ninguno espera al dueño.
- **Prueba:** `TestNivelesSeCuentanSolos` añade un nivel a cada curso y mira las páginas.
- **Cómo deshacerlo:** revertir el PR.
