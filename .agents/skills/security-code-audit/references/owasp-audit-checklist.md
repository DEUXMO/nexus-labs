# Checklist Defensivo de Auditoría de Código (OWASP / AppSec)

Usa esta guía durante la lectura de código fuente y configuración para no
omitir superficies críticas.

## 1. Control de acceso y autorización (Broken Access Control)
- [ ] Todo endpoint privado valida autenticación **y** autorización en el
  servidor (nunca solo en frontend).
- [ ] Los accesos por ID comprueban pertenencia al usuario/tenant actual
  (prevención de IDOR / acceso horizontal y vertical).
- [ ] Políticas por defecto cerradas (*deny by default*): rutas nuevas no
  quedan expuestas accidentalmente.

## 2. Autenticación y gestión de sesiones
- [ ] Contraseñas almacenadas con algoritmo moderno de hashing adaptativo
  (Argon2id, bcrypt o scrypt) — nunca texto plano ni MD5/SHA1.
- [ ] Tokens/cookies con expiración acotada y banderas seguras (`HttpOnly`,
  `Secure`, `SameSite`).
- [ ] Protección contra fuerza bruta (rate limiting / bloqueo progresivo) en
  login, recuperación y OTP.

## 3. Validación de entradas e inyecciones
- [ ] Esquemas estrictos de validación en todos los bordes (body, query,
  headers, archivos).
- [ ] Consultas a DB 100% parametrizadas / ORM seguro (sin concatenación de
  strings).
- [ ] Sin paso directo de input de usuario a shells, evaluadores dinámicos o
  rutas de sistema de archivos sin normalizar y acotar.
- [ ] Salidas HTML/DOM escapadas o sanitizadas; URLs externas validadas contra
  SSRF (lista blanca de destinos / bloqueo de rangos internos).

## 4. Datos sensibles, secretos y configuración
- [ ] Cero secretos, API keys o credenciales en el repositorio, historial Git o
  bundles de cliente.
- [ ] Logs y mensajes de error sin contraseñas, tokens, PII innecesaria ni
  stack traces internos expuestos al cliente.
- [ ] CORS restringido a orígenes explícitos (sin `*` con credenciales), modo
  debug desactivado en producción y cabeceras de seguridad configuradas.

## 5. Dependencias y CI defensivo
- [ ] Lockfiles presentes y auditoría de dependencias vulnerables ejecutada.
- [ ] Escaneo SAST + *secret scanning* integrado en CI para bloquear regresiones
  automáticamente.
