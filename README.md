# NEXUS LABS

Academia para aprender programación desde cero: siete rutas, de la primera línea de código
hasta desplegar y proteger una aplicación.

- **Servidor:** Go (biblioteca estándar) con plantillas HTML generadas en el servidor.
- **Base de datos:** PostgreSQL (Neon en producción).
- **Despliegue:** Render (plan gratis), automático al hacer Merge a `main`. Guía: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

## Arrancar en local

```bash
make run          # http://localhost:3000
make check        # pruebas antes de subir cambios
```

Más detalle: [docs/README.md](docs/README.md) · Requerimientos: [docs/requerimientos/README.md](docs/requerimientos/README.md) · Diseño visual: [docs/diseno/README.md](docs/diseno/README.md) · Despliegue: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)
