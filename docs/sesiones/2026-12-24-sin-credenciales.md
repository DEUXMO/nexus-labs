# Sesión 2026-12-24 — Revisión «Sin credenciales»

- **Rama:** `ci/sin-credenciales` (desde `develop`). **Alto riesgo** por tocar automatizaciones; la app no cambia.
- **Qué se hizo:** cada PR revisa todos sus commits con gitleaks 8.28.0 (versión y huella fijas) y reglas propias para Render, Groq, OpenRouter y bases de datos. «Unir solo» la exige y la promoción a `main` la lanza si falta.
- **Historial:** sin claves reales. Los 4 avisos eran datos de ejemplo del curso de Docker y quedan como excepciones por valor exacto.
- **Límites:** no revisa imágenes, archivos comprimidos ni los textos de commits y PR. Ningún detector encuentra todo.
- **Pendiente del dueño:** regla de protección de `main` y «Push protection» en los ajustes de GitHub.
- **Cómo deshacerlo:** revertir el PR. Si la regla de `main` ya exige «Sin credenciales», quitarla antes de esa regla.
