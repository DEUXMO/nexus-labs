// Ensamblador (RISC-V) en el editor de Programación: su nombre, sus colores y la columna de lenguaje máquina.
// Su motor (motor.js y comprobar.js) lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).asm = {
    nombre: 'ensamblador',
    carpeta: 'ensamblador',
    sangria: '    ',
    tiempoMaximo: 5000,
    lateral: true, // a la derecha, el número de cada instrucción
    // Grupos: 1 nota, 2 texto (aquí, los registros), 3 número, 4 instrucción.
    colores: /(#.*$)|\b(zero|a[0-7]|t[0-6]|s\d|s1[01]|x[12]?\d|x3[01])\b|(-?\b(?:0x[\da-f]+|0b[01]+|\d+)\b)|(\.word|\b(?:li|mv|add|sub|addi|neg|not|nop|and|andi|or|ori|xor|xori|sll|slli|srl|srli|sra|srai|slt|slti|sltu|sltiu)\b)|[\w.]+/gim
  };
})();
