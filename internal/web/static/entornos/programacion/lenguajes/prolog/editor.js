// Prolog en el editor de Programación: su nombre, sus colores y su sangría. Su motor lo carga el trabajador.
(function () {
  'use strict';
  (window.NexusLenguajes = window.NexusLenguajes || {}).pro = {
    nombre: 'Prolog',
    carpeta: 'prolog',
    sangria: '    ',
    tiempoMaximo: 8000,
    abre: /:-\s*$/, // tras «:-», las condiciones llevan una sangría
    // Grupos: 1 nota, 2 texto, 3 número, 4 signos y palabras de Prolog. Las variables se quedan lisas.
    colores: /(%.*$|\/\*[\s\S]*?(?:\*\/|$(?![\s\S])))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|\b(\d+(?:\.\d+)?)\b|(\?-|:-|->|\\\+|\\=|=\\=|=:=|!|\b(?:is|true|false|fail|mod|write|writeln|nl|format|member|append|findall|forall|aggregate_all|between|length|msort|sort|select|permutation|maplist|include|exclude|sum_list|max_list|min_list|reverse|nth1|once|dynamic|assertz|retract|retractall)\b)|[\wÀ-ÿ]+/gm
  };
})();
