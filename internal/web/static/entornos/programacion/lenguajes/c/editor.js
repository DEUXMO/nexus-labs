// C en el editor de Programación: su nombre, sus colores y su sangría. Su motor lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).c = {
    nombre: 'C',
    carpeta: 'c',
    sangria: '    ',
    tiempoMaximo: 5000,
    abre: /\{\s*$/, // tras una llave, la siguiente línea lleva una sangría más
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabra de C.
    colores: /(\/\/.*$|\/\*[\s\S]*?(?:\*\/|$(?![\s\S])))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|<[\w.]+\.h>)|\b(\d+(?:\.\d+)?)\b|(#(?:include|define)|\b(?:int|double|float|char|bool|long|short|signed|unsigned|size_t|const|static|void|if|else|return|for|while|do|switch|case|default|break|continue|struct|enum|typedef|sizeof|NULL|true|false|main|printf|puts|putchar)\b)|\w+/gm
  };
})();
