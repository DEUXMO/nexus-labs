// Lua en el editor de Programación: su nombre, sus colores y su sangría. Su motor lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).lua = {
    nombre: 'Lua',
    carpeta: 'lua',
    sangria: '    ',
    tiempoMaximo: 10000, // la primera vez incluye descargar el motor
    abre: /\b(then|else|do|repeat)\s*$|\bfunction\b[^)]*\)\s*$/, // la siguiente línea lleva una sangría más
    // Grupos: 1 nota, 2 texto, 3 número, 4 palabra de Lua.
    colores: /(--.*$)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|\b(\d+(?:\.\d+)?)\b|\b(and|break|do|else|elseif|end|false|for|function|if|in|local|nil|not|or|repeat|return|then|true|until|while|print|tostring|tonumber|string|math|table|self|ipairs|pairs|pcall|error|setmetatable)\b|\w+/gm
  };
})();
