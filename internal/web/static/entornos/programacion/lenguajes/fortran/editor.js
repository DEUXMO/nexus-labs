// Fortran en el editor de Programación: su nombre, sus colores y su sangría. Su motor lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).ftn = {
    nombre: 'Fortran',
    carpeta: 'fortran',
    sangria: '  ',
    tiempoMaximo: 5000,
    abre: /^\s*(program\b.*|do\b.*|else\b.*|(else\s*)?if\b.*\bthen)\s*$/i, // tras abrir un bloque, una sangría más
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabra de Fortran.
    colores: /(!.*$)|("[^"\n]*"?|'[^'\n]*'?)|\b(\d+(?:\.\d+)?(?:[ed][+-]?\d+)?)\b|(\b(?:program|end|implicit|none|integer|real|double|precision|logical|character|parameter|dimension|print|write|if|then|else|do|while|exit|cycle|stop|enddo|endif|elseif)\b|\.(?:and|or|not|true|false)\.)|\w+/gim
  };
})();
