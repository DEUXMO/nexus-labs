# Sesión 2027-01-01 · QA se puede probar antes de encenderla

## Qué se hizo
- La ruta QA lleva ahora `previa_admin`, como Redes, Nube e IA. Con `entorno-qa` apagado, quien administra abre sus retos desde `/admin` («Motores reales en el navegador» → «Probarlo en un reto»). Los estudiantes siguen sin verla.

## Por qué
- QA se programó antes de que existiera esa opción. Apagada daba 404 también al administrador, así que la única forma de probarla en un teléfono era encenderla para todos.
- Decisión del dueño: esperar a este cambio y publicar las cuatro rutas juntas.

## Probado
- En la CI del PR: `TestEntornoQA` (estudiante, administradora y encendida) y `TestMotoresRealesEnElPanel`.

## Sin probar
- Un teléfono real: la primera descarga (8,4 MB), la memoria y escribir con su teclado.

## Pendiente, fuera de este PR
- Publicar `develop` en `main` y probar las cuatro rutas en un teléfono. Después, encender `entorno-qa`, `entorno-redes-vm`, `entorno-nube-vm` y `entorno-ia`.
