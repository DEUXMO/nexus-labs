# COBOL, nivel 2: dinero y formato (2026-12-25)

Los ocho lenguajes que eligió el dueño ya tienen su nivel 1 escrito. Ahora se completan los demás niveles, en el mismo orden, y COBOL es el primero.

## Qué hay

- Nivel `COB-2`, «Dinero y formato»: 12 retos en 4 pasos (guardar decimales, redondear, dar formato, mostrar el signo).
- El motor de COBOL aprende los datos para mostrar: `ZZ9.99`, `$$$,$$9.99`, `--9`, `ZZ9.99-`, `CR`, `DB`, `*` y fechas con `/`.
- La guía rápida suma decimales, signo, `ROUNDED` y formato.
- Sin migración, sin interruptor y sin pantalla nueva. COBOL ya estaba activo, así que el nivel se ve al publicar.

## Decisiones

- **Los errores son los de verdad del oficio:** los centavos que se pierden, el redondeo a mitad de la cuenta, sumar en el dato que se muestra y la deuda que sale en positivo.
- **Más estricto que GnuCOBOL en un punto:** un dato para mostrar no lleva `VALUE`, no se compara y no se copia de vuelta a un número. GnuCOBOL lo acepta y el resultado confunde.
- El signo y el `$` juntos delante (`-$ZZ9.99`) se rechazan, porque GnuCOBOL 3.1.2 los escribe mal. Se enseña el signo al final.

## Probado

- `make entornos`: los 24 retos de COBOL aprueban con su solución y no con lo inicial; 92 errores típicos se explican; 155 programas muestran lo mismo que GnuCOBOL 3.1.2 (siete son más estrictos a propósito).
- Aparte, 588 imágenes de formato al azar, con tres números cada una: sin diferencias con GnuCOBOL.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- `docs/README.md`, `docs/ENTORNOS.md` y `docs/FEATURE_MAP.md` todavía cuentan un nivel de COBOL. Esas líneas las cambia también el pull request 128 (TypeScript); se actualizan después de unirlo, para no crear un conflicto.
- COBOL 3 a 8: repetir, párrafos, elegir entre varios casos, agrupar datos, tablas y archivos.
