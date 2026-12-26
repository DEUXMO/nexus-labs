// Fortran en el editor de Programación: su nombre, sus colores y su sangría. Su motor lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).ftn = {
    nombre: 'Fortran',
    carpeta: 'fortran',
    sangria: '  ',
    tiempoMaximo: 5000,
    // Tras abrir un bloque, una sangría más.
    abre: /^\s*(program\b.*|module\b.*|type\s*(::|\w).*|do\b.*|else\b.*|(else\s*)?if\b.*\bthen|select\s*case\b.*|case\b.*|where\s*\(([^()]|\([^()]*\))*\)|elsewhere\b.*|((recursive|elemental|pure|integer|real|logical|character)\b[^!:]*)?\b(function|subroutine)\b.*)\s*$/i,
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabra de Fortran.
    colores: /(!.*$)|("[^"\n]*"?|'[^'\n]*'?)|\b(\d+(?:\.\d+)?(?:[ed][+-]?\d+)?)\b|(\b(?:program|module|use|contains|function|subroutine|call|result|return|recursive|elemental|pure|intent|type|allocatable|allocate|deallocate|select|case|default|where|elsewhere|read|end|implicit|none|integer|real|double|precision|logical|character|parameter|dimension|print|write|if|then|else|do|while|exit|cycle|stop|enddo|endif|elseif)\b|\.(?:and|or|not|true|false)\.)|\w+/gim
  };
})();
