# Sesión 2027-01-01 · Más tiempo para las pruebas de pantalla

## Qué pasaba
- El #262 se unió a `main`, pero no se publicó: «Pantallas en Chrome (2/2)» se cortó dos veces a los 10 minutos. Lo que alcanzó a correr pasó.
- Ese día, los trabajos de Chrome tardaron entre 7 y 10 minutos según la máquina que tocó. «Retos en la máquina Linux» llegó a 9 min 54 s y se cortó una vez. Firefox y WebKit llegaron a 11 min 30 s de 12.

## Qué se hizo
- **Límite de 15 minutos** en los trabajos `chrome`, `maquinas` y `navegador` de `ci.yml`. Lo aprobó el dueño. No cambian permisos, pasos ni comprobaciones.
- **La prueba de Nube (NUBE-8.3.1)** exigía dos errores exactos. El proxy reparte 90/10, pero si verde tarda más de un segundo en decir que está lista, le quita su parte un momento, y el número cambia. Falló una vez en `main` con un error. Ahora comprueba que falle solo verde, que el aviso diga lo mismo que contó la orden y que el presupuesto salga agotado.

## Probado
- Frenando verde a propósito, en Chromium: salieron 1, 2 y 3 errores, y la prueba nueva pasó. Sin frenarla, 2 errores.
- Que en GitHub fuera por la máquina lenta se deduce: no quedó registro del reparto.

## Para el alumno
- En un teléfono lento, NUBE-8.3.1 puede mostrar otra cantidad de errores. El reto aprueba igual.
