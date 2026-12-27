// Retos de la terminal Linux real: cada uno mira el resultado dentro de la máquina, no el texto del comando.
// ctx.orden(cmd) corre «cmd» como root en /home/alumno por el canal oculto y devuelve { rc, out }.
(function (root) {
  'use strict';

  // Historial del alumno: ash lo guarda tras cada comando.
  async function historial(ctx) {
    var r = await ctx.orden('cat /home/alumno/.ash_history 2>/dev/null');
    return r.out.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  }
  function usa(lineas, re) { return lineas.some(function (l) { return l.split(/\s*(?:;|&&|\|\|)\s*/).some(function (p) { return re.test(p); }); }); }
  async function prueba(ctx, cmd) { return (await ctx.orden(cmd)).rc === 0; }

  // [se cumple (async), mensaje si aprueba, mensaje si falta algo]
  var RETOS = {
    'LIN-1.1.1': [async function (c) { return usa(await historial(c), /^pwd(\s|$)/); },
      'Bien: consultaste la ruta actual con pwd (/home/alumno).',
      'Ejecuta pwd para mostrar en qué carpeta estás.'],
    'LIN-1.2.1': [async function (c) { return usa(await historial(c), /^ls(\s+[^-]\S*)*\s*$/); },
      'Correcto: listaste los archivos y carpetas visibles con ls.',
      'Usa ls sin opciones para listar el contenido visible.'],
    'LIN-1.3.1': [async function (c) { return usa(await historial(c), /^ls\s+(.*\s)?-(?=[a-zA-Z]*l)(?=[a-zA-Z]*[aA])[a-zA-Z]+(\s|$)/); },
      'Excelente: con ls -la ves archivos ocultos y permisos.',
      'Ejecuta ls -la para mostrar detalles y archivos ocultos.'],
    'LIN-1.4.1': [async function (c) { return prueba(c, '[ "$(readlink /proc/$(pgrep -n -u alumno sh)/cwd)" = /home/alumno/proyectos ]'); },
      'Bien: entraste en la carpeta proyectos.',
      'Usa cd proyectos para moverte a esa carpeta.'],
    'LIN-2.1.1': [async function (c) { return prueba(c, 'test -d /home/alumno/backups'); },
      'Perfecto: creaste el directorio backups.',
      'Crea el directorio backups con mkdir backups.'],
    'LIN-2.2.1': [async function (c) { return prueba(c, 'test -d /home/alumno/app/src/utils'); },
      'Bien: creaste toda la ruta app/src/utils con mkdir -p.',
      'Usa mkdir -p app/src/utils para crear carpetas anidadas.'],
    'LIN-2.3.1': [async function (c) { return prueba(c, 'test -f /home/alumno/tareas.txt'); },
      'Correcto: creaste el archivo vacío tareas.txt.',
      'Usa touch tareas.txt para crear el archivo.'],
    'LIN-2.4.1': [async function (c) { return prueba(c, 'test -s /home/alumno/notas.txt && cmp -s /home/alumno/notas.txt /home/alumno/notas.bak'); },
      'Excelente: copiaste notas.txt a notas.bak conservando su contenido.',
      'Usa cp notas.txt notas.bak para copiar el archivo.']
  };

  // Soluciones de referencia y comandos iniciales para las pruebas automáticas.
  var SOLUCIONES = {
    'LIN-1.1.1': 'pwd', 'LIN-1.2.1': 'ls', 'LIN-1.3.1': 'ls -la', 'LIN-1.4.1': 'cd proyectos',
    'LIN-2.1.1': 'mkdir backups', 'LIN-2.2.1': 'mkdir -p app/src/utils', 'LIN-2.3.1': 'touch tareas.txt',
    'LIN-2.4.1': 'cp notas.txt notas.bak'
  };

  async function validar(id, ctx) {
    var reto = RETOS[id];
    if (!reto) return { ok: false, msg: 'Este reto todavía no se revisa en la terminal real. Puedes practicar aquí y comprobarlo en la terminal de siempre.' };
    var ok = await reto[0](ctx);
    return { ok: !!ok, msg: ok ? reto[1] : reto[2] };
  }

  root.LinuxVMComprobar = { validar: validar, retos: Object.keys(RETOS), soluciones: SOLUCIONES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
