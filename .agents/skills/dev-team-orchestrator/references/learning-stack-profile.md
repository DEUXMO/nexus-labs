# Stack Recomendado y Modo Aprendizaje

## Regla 0 — Agnóstico en repositorios existentes

Cuando trabajes en un proyecto ya creado, **respeta siempre el lenguaje,
framework, gestor de paquetes, linter y CI existentes** (inspecciónalos en
Fase 2 con `tech-architect` antes de proponer herramientas nuevas).

---

## Perfil Base Recomendado (proyectos nuevos y aprendizaje)

Elegido por tres razones: **un solo lenguaje de punta a punta**, **feedback
determinista en segundos** (tipado estricto + linter rápido) y **alta demanda
en producción**:

| Capa | Recomendación principal | Por qué conviene para aprender y trabajar con agentes |
| :--- | :--- | :--- |
| **Lenguaje** | **TypeScript** (`strict: true`) | Un solo lenguaje en backend, frontend, contratos compartidos y tests. |
| **Frontend** | **React + Vite** (o **Next.js** para SSR) + **Tailwind CSS** | Ecosistema estándar; componentes tipados y ciclo de build instantáneo. |
| **Backend** | **Node.js + Fastify** (o **Hono**) + **Zod** | Esquemas Zod validan entradas en runtime y generan contratos claros en el borde. |
| **Alternativa IA/Datos** | **Python 3.12+ / FastAPI / Pydantic / Ruff / mypy / pytest** | Ideal si el backend integra ciencia de datos, ML o SDKs en Python. |
| **Base de datos** | **PostgreSQL + Prisma o Drizzle ORM** | Migraciones explícitas y consultas tipadas en compilación. |
| **Pruebas (QA)** | **Vitest** (unitarias/integración) + **Playwright** (E2E) | Sintaxis rápida y consistente para probar API, componentes y navegador real. |
| **Calidad** | **Biome** + `tsc --noEmit` | Reemplaza ESLint + Prettier en un solo binario ultrarrápido. |
| **CI/CD e Infra** | **GitHub Actions** + **Docker / Docker Compose** | Pipelines YAML estándar en cada PR + entornos locales reproducibles. |
| **Deploy inicial** | **Firebase Hosting / App Hosting** o **Cloud Run / Vercel** | Despliegue simple cuando el usuario apruebe publicar. |

---

## Protocolo "Modo Aprendizaje"

Cuando el usuario quiera aprender mientras el equipo construye (o en proyectos
piloto), al cerrar la ejecución o cada fase incluye un bloque breve **"Qué
aprendimos aquí"** con **3–5 puntos prácticos**:

1. **Concepto o patrón aplicado** (ej. validación en el borde con Zod o
   separación cliente API vs componente UI).
2. **Archivo exacto para leer** (enlace `file://` al código clave recién creado).
3. **Comando que el usuario puede ejecutar por su cuenta** para comprobarlo en
   vivo (ej. `npm run lint`, `npm run typecheck`, `npm test`).
4. **Por qué importa en producción** (1 frase concreta sin teoría larga).
