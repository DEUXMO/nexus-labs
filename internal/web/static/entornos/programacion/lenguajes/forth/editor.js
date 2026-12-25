// Forth en el editor de Programación: su nombre, sus colores y la columna que enseña la pila. Su motor lo carga
// el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).for = {
    nombre: 'Forth',
    carpeta: 'forth',
    sangria: '  ',
    tiempoMaximo: 5000,
    abre: /(^|\s)(:\s+\S+|if|else)\s*$/i, // dentro de una palabra o de un «if», una sangría más
    lateral: true, // a la derecha, cómo queda la pila después de cada línea
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabras de Forth. Todo va separado por espacios, y «\S+» se lleva entero
    // lo que no se colorea: así ninguna palabra se reconoce a medias.
    colores: /(\\(?=\s|$).*$|\((?=\s)[^)\n]*\)?)|(\."(?=\s)[^"\n]*"?)|(-?\d+)(?=\s|$)|(:|;|if|else|then|dup|drop|swap|over|rot|2dup|2drop|cr|mod|<=|>=|<>|0[<>=]|[-+*\/<>=.])(?=\s|$)|\S+/gim
  };
})();
