# 2026-12-27 · El administrador entra directo a su panel

**PR:** #173

**Síntoma:** al entrar con una cuenta de administrador, la app llevaba al inicio de alumno (racha, XP, rutas), igual que a cualquier estudiante. Solo aparecía el botón «Panel admin» y no había ninguna etiqueta, así que parecía una cuenta de estudiante con permisos mezclados.

**Causa:** no era un problema de permisos. Cada cuenta tiene un solo rol en `users.role` y se lee de la base en cada página. El destino tras `/entrar` era `/inicio` para todos, y la cabecera solo ponía la etiqueta «Estudiante» a los alumnos (y la escondía por debajo de 1100 px).

**Qué cambia:** al entrar, un administrador va a `/admin`. Si trae progreso del modo prueba, sigue yendo a `/inicio?prueba=…`. En la cabecera, el administrador lleva la etiqueta «Administrador», también en el teléfono. «Ver como estudiante» sigue llevando a `/inicio`.

**Probado:** `make check` en verde, con la prueba nueva `TestAdminEntraAlPanel`. No se probó con `make ui` ni en un teléfono real.

**Cómo deshacerlo:** revertir el PR.
