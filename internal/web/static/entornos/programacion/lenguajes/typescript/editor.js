// TypeScript en el editor de Programación: su nombre, sus colores y su sangría. Su motor lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).ts = {
    nombre: 'TypeScript',
    carpeta: 'typescript',
    sangria: '  ',
    tiempoMaximo: 5000,
    revisa: true,   // avisa de los tipos mientras se escribe
    preparar: true, // el compilador pesa cerca de 1 MB: se descarga antes de empezar a contar el tiempo
    abre: /[{([]\s*$/,
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabra de TypeScript.
    colores: /(\/\/.*$|\/\*[\s\S]*?(?:\*\/|$(?![\s\S])))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\.)*`?)|\b(\d+(?:\.\d+)?)\b|\b(const|let|var|if|else|for|while|do|function|return|of|in|true|false|null|undefined|console|log|new|class|constructor|extends|implements|private|protected|public|super|this|instanceof|break|continue|typeof|interface|type|enum|readonly|string|number|boolean|void|unknown|never|any|as|switch|case|default|try|catch|finally|throw|Number|String|Boolean|Math|Record|Error|Infinity|NaN)\b|\w+/gm
  };
})();
