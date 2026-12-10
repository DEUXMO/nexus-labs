# Guía de `Feature Map` y Mantenimiento de Verificación

El **`Feature Map`** es la **"memoria materializada"** de tu aplicación para
que cualquier agente (local o en la nube) pueda navegar, reproducir reportes
vagos de usuarios y verificar cambios sin dar vueltas a ciegas.

## 1. Estructura recomendada en el repositorio

```text
.agents/skills/verify-<app>/
├── SKILL.md                  # Arranque, señal de readiness, doctor, captura de evidencia y cleanup
├── scripts/                  # CLI o helpers deterministas (CDP, simulador, API smoke, profiler)
└── feature-map/
    ├── README.md             # Índice corto de todas las funcionalidades
    ├── <feature-1>.md        # 1 archivo por funcionalidad orientada al usuario
    └── <feature-2>.md
```

## 2. Qué debe incluir `verify-<app>/SKILL.md`

1. **Comando exacto de arranque** para modo verificación.
2. **Señal exacta de *readiness*** que indica que la app ya es usable (línea de
   log específica, endpoint `/health` con HTTP 200 o prompt concreto).
3. **Comando `doctor`:** comprueba dependencias, puertos, variables requeridas
   y herramientas de control (p.ej. navegador/CDP, emulador, CLI).
4. **Cómo recolectar evidencia:** rutas donde guardar capturas, videos, logs,
   trazas CPU/memoria y verificación de efectos secundarios (DB/archivos).
5. **Cleanup seguro:** cómo detener procesos y limpiar estado temporal **sin
   borrar la evidencia recolectada** (verificar que la evidencia sigue ahí tras
   el cleanup).

> Regla: **Una skill de verificación que no se ha ejecutado de punta a punta al
> menos una vez es solo un borrador.**

## 3. Plantilla de cada archivo `feature-map/<feature>.md`

Redáctalo siempre **desde el punto de vista del usuario final**:

```markdown
# Feature: <Nombre visible para el usuario>

## Qué hace
Descripción breve del valor funcional para el usuario.

## Código fuente principal
- Rutas/archivos clave que implementan esta funcionalidad.

## Cómo llega un usuario real
1. Ruta / pantalla / comando inicial.
2. Pasos de navegación o atajos de teclado exactos.

## Cómo operarla con la herramienta de verificación
- Selectores reales (DOM / `data-testid` / atributos CDP), comandos CLI o
  llamadas HTTP reales (nunca setters internos ni backdoors de test).
- Prerrequisitos exactos (usuario de prueba, datos semilla, flags).

## Evidencia de que funciona
- **Estado durante la acción:** qué debe verse o registrarse al ejecutarla.
- **Resultado observable:** cambio visible en UI, salida CLI o respuesta API.
- **Efectos secundarios esperados:** registro en DB, archivo creado, evento o
  notificación emitida.
- **Errores que indican fallo:** consola, stderr, códigos HTTP, trazas lentas.
```

## 4. Protocolo de mantenimiento (`maintain-verification`)

Un `Feature Map` empieza a pudrirse en cuanto cambia el código de la app.
Ejecuta este mantenimiento periódicamente (por ejemplo, en una rutina diaria o
tras releases):

1. **Auditoría de código en solo lectura:** para cada archivo en
   `feature-map/`, lanza un subagente de **solo lectura** que compare lo
   documentado contra el código fuente actual y detecte divergencias.
2. **Pase en vivo:** levanta la app y ejecuta cada funcionalidad en vivo con la
   herramienta de verificación.
3. **Regla crítica — Separar documentación obsoleta de bugs reales:**
   - Este flujo **solo puede modificar archivos dentro de `verify-<app>/`**,
     **nunca** el código de producto.
   - Si la app ya no coincide con el mapa, determina primero:
     - **¿Cambió intencionalmente el producto y el mapa quedó viejo?** →
       Actualiza el `feature-map` (abre como máximo un PR limpio con
       correcciones verificadas).
     - **¿El producto está roto (bug real)?** → **Repórtalo como bug. JAMÁS
       edites el `feature-map` para ocultar o normalizar un fallo del
       producto.**
