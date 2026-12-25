// COBOL en el editor de Programación: su nombre, sus colores y su sangría.
// Su motor (motor.js y comprobar.js) lo carga el trabajador la primera vez que alguien lo usa.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).cob = {
    nombre: 'COBOL',
    carpeta: 'cobol',
    sangria: '    ',
    tiempoMaximo: 5000,
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabra del lenguaje. El guion forma parte de las palabras de
    // COBOL: la última opción se salta enteras las que no son del lenguaje.
    colores: /(\*>.*$)|("(?:[^"\n]|"")*"?|'(?:[^'\n]|'')*'?)|(\d+(?:\.\d+)?(?![\w-]))|((?:IDENTIFICATION|DIVISION|PROGRAM-ID|DATA|WORKING-STORAGE|SECTION|PROCEDURE|PIC|PICTURE|VALUE|IS|DISPLAY|MOVE|TO|ADD|SUBTRACT|FROM|MULTIPLY|BY|DIVIDE|INTO|GIVING|COMPUTE|ROUNDED|PERFORM|END-PERFORM|TIMES|UNTIL|VARYING|TEST|BEFORE|AFTER|IF|THEN|ELSE|END-IF|AND|OR|NOT|EQUAL|GREATER|LESS|THAN|ON|SIZE|ERROR|WITH|NO|ADVANCING|ZEROS?|SPACES?|CONTINUE|STOP|RUN|GOBACK|END-ADD|END-SUBTRACT|END-MULTIPLY|END-DIVIDE|END-COMPUTE|END-DISPLAY|EVALUATE|END-EVALUATE|WHEN|OTHER|THRU|THROUGH|ALSO|SET|TRUE|OF|IN|FILLER|INITIALIZE|OCCURS|REDEFINES|NUMERIC|ENVIRONMENT|INPUT-OUTPUT|FILE-CONTROL|FILE|SELECT|ASSIGN|ORGANIZATION|LINE|SEQUENTIAL|FD|OPEN|INPUT|OUTPUT|EXTEND|READ|END-READ|AT|END|WRITE|END-WRITE|CLOSE)(?![\w-]))|[\w-]+/gim
  };
})();
