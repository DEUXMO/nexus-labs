# 2026-12-31 · Etapa 29 programada: Linux y PostgreSQL reales

Maquetas: `docs/diseno/29-entornos-reales-navegador/`. Las dos banderas, `entorno-linux-vm` y `entorno-sql-pg`, siguen **apagadas**.

## Qué hay ahora

- **Carga:** tarjeta con el avance real de la descarga, lo que pesa y la memoria que pide. Con todo en la caché no llega a verse.
- **Si no arranca:** «Reintentar» o «Usar el simulador ligero», con las causas plegadas. No se pierde lo escrito.
- **Cambiar de motor:** `?motor=ligero` y `?motor=real`. Se recuerda en ese navegador, por motor. En el teléfono está en «Tu tarea».
- **Administrador:** aviso ámbar en la vista previa de Linux y sección «Motores reales en el navegador» en `/admin`, de solo lectura.
- **PostgreSQL:** tabla con título y cabeceras para lectores de pantalla, números a la derecha, y el error en español con el mensaje original plegado.

## Arreglado de paso

- «Comprobar» se encendía antes de que el motor respondiera. Ahora espera a `listo {preparado: true}`.
- Si PostgreSQL no arrancaba, el aula no se enteraba.
- xterm.js dejaba unos 20 avisos de estilos bloqueados en la consola.
- Al terminar de cargar, Linux intentaba llevarse el foco aunque se estuviera leyendo la explicación.
- Las teclas del teléfono medían 40 px; ahora 44.

## Diferencias a propósito con la maqueta

- **Los tiempos que se enseñan son rangos medidos en esta máquina**, no promesas: PostgreSQL tardó de 3 a 5 s en Chromium, Firefox y WebKit, y Linux de 1 a 3 s.
- **PostgreSQL no tiene vista previa de administrador:** solo se ve al encender su bandera, como hasta ahora.
- **`/admin` no enciende nada:** las banderas viven en `FLAGS`, en el servidor.

## Sin probar

- Un teléfono de verdad. El criterio de las dos banderas pide menos de 10 s en un Android de gama baja, y falta medirlo antes de encenderlas.
