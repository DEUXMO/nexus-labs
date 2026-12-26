// Forth en el editor de Programación: su nombre, sus colores y la columna que enseña la pila. Su motor lo carga
// el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).for = {
    nombre: 'Forth',
    carpeta: 'forth',
    sangria: '  ',
    tiempoMaximo: 5000,
    abre: /(^|\s)(:\s+\S+|if|else|\??do|begin|while|case|of|does>)\s*$/i, // dentro de una palabra, un «if» o un ciclo, una sangría más
    lateral: true, // a la derecha, cómo queda la pila después de cada línea
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabras de Forth. Todo va separado por espacios, y «\S+» se lleva entero
    // lo que no se colorea: así ninguna palabra se reconoce a medias.
    colores: /(\\(?=\s|$).*$|\((?=\s)[^)\n]*\)?)|([.s]"(?=\s)[^"\n]*"?)|(-?\d+)(?=\s|$)|(:|;|if|else|then|\??do|\+?loop|i|j|leave|unloop|exit|recurse|begin|until|while|repeat|again|case|of|endof|endcase|variable|constant|value|to|create|does>|defer|is|execute|cells|allot|erase|type|emit|char|\[char\]|'|\['\]|>r|r>|r@|c?[@!,]|\+!|\??dup|drop|swap|over|nip|tuck|-?rot|2dup|2drop|2swap|cr|space|spaces|min|max|negate|abs|\*\/|\/?mod|\.[rs]|<=|>=|<>|0[<>=]|[-+*\/<>=.])(?=\s|$)|\S+/gim
  };
})();
