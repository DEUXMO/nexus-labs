(function (root) {
  'use strict';

  var MAX_INPUT = 65536;

  var CASA = '/home/alumno/';

  // Lo que miran los retos: cómo quedaron los archivos y qué mostró cada orden que funcionó.
  // Así vale cualquier forma correcta de escribir el comando, no una sola.
  function mirar(sim, r) {
    var ordenes = r.estado.ordenes.filter(function (o) { return o.ok; });
    function ultima(o) { return o.etapas[o.etapas.length - 1]; }
    return {
      sim: sim,
      r: r,
      texto: function (f) { return (sim.leerArchivo(CASA + f) || {}).contenido || ''; },
      usa: function (cmd) { return ordenes.some(function (o) { return ultima(o)[0] === cmd; }); },
      muestra: function (re, cmd) { return ordenes.some(function (o) { return ultima(o)[0] === cmd && re.test(o.out); }); },
      // Alguna orden terminada en «cmd» muestra lo mismo que la de referencia.
      da: function (referencia, cmd, opcion, etapas) {
        var ref = root.LinuxSim.create().ejecutar(referencia).estado.ordenes[0].out;
        return ordenes.some(function (o) {
          return ultima(o)[0] === cmd && o.out === ref && o.etapas.length >= (etapas || 1) &&
            (!opcion || ultima(o).some(function (x) { return opcion.test(x); }));
        });
      }
    };
  }

  // [se cumple, mensaje si aprueba, mensaje si falta algo]
  var RETOS = {
    'LIN-1.1.1': [function (o) { return o.usa('pwd'); },
      'Bien: consultaste la ruta actual con pwd (/home/alumno).',
      'Ejecuta pwd para mostrar en qué carpeta estás.'],
    'LIN-1.2.1': [function (o) { return o.da('ls', 'ls'); },
      'Correcto: listaste los archivos y carpetas visibles con ls.',
      'Usa ls sin opciones para listar el contenido visible.'],
    'LIN-1.3.1': [function (o) { return o.da('ls -la', 'ls') || o.da('ls -lA', 'ls'); },
      'Excelente: con ls -la ves archivos ocultos y permisos.',
      'Ejecuta ls -la para mostrar detalles y archivos ocultos.'],
    'LIN-1.4.1': [function (o) { return o.r.estado.cwd === CASA + 'proyectos'; },
      'Bien: entraste en la carpeta proyectos.',
      'Usa cd proyectos para moverte a esa carpeta.'],
    'LIN-2.1.1': [function (o) { return o.sim.existe(CASA + 'backups') === 'dir'; },
      'Perfecto: creaste el directorio backups.',
      'Crea el directorio backups con mkdir backups.'],
    'LIN-2.2.1': [function (o) { return o.sim.existe(CASA + 'app/src/utils') === 'dir'; },
      'Bien: creaste toda la ruta app/src/utils con mkdir -p.',
      'Usa mkdir -p app/src/utils para crear carpetas anidadas.'],
    'LIN-2.3.1': [function (o) { return o.sim.existe(CASA + 'tareas.txt') === 'file'; },
      'Correcto: creaste el archivo vacío tareas.txt.',
      'Usa touch tareas.txt para crear el archivo.'],
    'LIN-2.4.1': [function (o) { return !!o.texto('notas.txt') && o.texto('notas.txt') === o.texto('notas.bak'); },
      'Excelente: copiaste notas.txt a notas.bak conservando su contenido.',
      'Usa cp notas.txt notas.bak para copiar el archivo.'],
    'LIN-3.1.1': [function (o) { return o.sim.existe(CASA + 'notas.txt') === null && /Apuntes iniciales/.test(o.texto('apuntes.txt')); },
      'Bien: renombraste notas.txt a apuntes.txt.',
      'Usa mv notas.txt apuntes.txt para renombrar el archivo.'],
    'LIN-3.2.1': [function (o) { return o.sim.existe(CASA + 'notas.txt') === null && /Apuntes iniciales/.test(o.texto('proyectos/notas.txt')); },
      'Perfecto: moviste notas.txt dentro de proyectos/.',
      'Usa mv notas.txt proyectos/ para mover el archivo.'],
    'LIN-3.3.1': [function (o) { return o.sim.existe(CASA + 'tmp.log') === null && o.sim.existe(CASA + 'notas.txt') === 'file'; },
      'Correcto: eliminaste el archivo temporal tmp.log.',
      'Usa rm tmp.log para borrar el archivo.'],
    'LIN-3.4.1': [function (o) { return o.sim.existe(CASA + 'vieja') === null && o.sim.existe(CASA + 'proyectos') === 'dir'; },
      'Bien: eliminaste el directorio vieja y su contenido con rm -r.',
      'Usa rm -r vieja para borrar un directorio con archivos.'],
    'LIN-4.1.1': [function (o) { return o.da('cat config/app.conf', 'cat'); },
      'Excelente: leíste config/app.conf con cat.',
      'Ejecuta cat config/app.conf para ver su contenido.'],
    'LIN-4.2.1': [function (o) { return o.da('head -n 3 logs/app.log', 'head'); },
      'Bien: mostraste solo las 3 primeras líneas con head -n 3.',
      'Usa head -n 3 logs/app.log para leer el inicio del registro.'],
    'LIN-4.3.1': [function (o) { return o.da('tail -n 2 logs/app.log', 'tail'); },
      'Correcto: mostraste las 2 últimas líneas con tail -n 2.',
      'Usa tail -n 2 logs/app.log para ver las líneas finales.'],
    'LIN-4.4.1': [function (o) { return o.da('wc -l logs/app.log', 'wc') || o.da('cat logs/app.log | wc -l', 'wc'); },
      'Bien: contaste las 5 líneas de logs/app.log con wc -l.',
      'Usa wc -l logs/app.log para contar sus líneas.'],
    'LIN-5.1.1': [function (o) { return o.da('grep ERROR logs/app.log', 'grep'); },
      'Perfecto: filtraste las líneas con ERROR usando grep.',
      'Usa grep ERROR logs/app.log para buscar errores.'],
    'LIN-5.2.1': [function (o) { return o.da('grep ERROR logs/app.log', 'grep', /^-[a-zA-Z]*i/); },
      'Bien: con -i ignoraste mayúsculas y minúsculas.',
      'Usa grep -i error logs/app.log.'],
    'LIN-5.3.1': [function (o) { return o.da('grep -n ERROR logs/app.log', 'grep'); },
      'Excelente: con -n ves el número exacto de línea.',
      'Usa grep -n ERROR logs/app.log.'],
    'LIN-5.4.1': [function (o) { return o.usa('find') && o.muestra(/(^|\/)scripts\/backup\.sh$/m, 'find'); },
      'Correcto: encontraste ./scripts/backup.sh con find.',
      'Usa find . -name backup.sh.'],
    'LIN-6.1.1': [function (o) { return /^Servidor OK\n$/.test(o.texto('estado.txt')); },
      'Bien: redirigiste la salida a estado.txt con >.',
      'Usa echo "Servidor OK" > estado.txt.'],
    'LIN-6.2.1': [function (o) { return /^Apuntes iniciales de Linux\n[^]*Listo\n$/.test(o.texto('notas.txt')); },
      'Excelente: agregaste una línea sin borrar lo anterior usando >>.',
      'Usa echo "Listo" >> notas.txt para conservar el contenido previo.'],
    'LIN-6.3.1': [function (o) { return o.da('grep ERROR logs/app.log', 'grep', null, 2); },
      'Perfecto: conectaste cat y grep mediante una tubería (|).',
      'Usa cat logs/app.log | grep ERROR.'],
    'LIN-6.4.1': [function (o) { return o.da('cat logs/app.log | grep ERROR | wc -l', 'wc', null, 3); },
      'Genial: encadenaste tres comandos y contaste 2 errores.',
      'Usa cat logs/app.log | grep ERROR | wc -l.'],
    'LIN-7.1.1': [function (o) { return o.muestra(/^-[rwx-]{9} .*backup\.sh$/m, 'ls'); },
      'Bien: inspeccionaste los permisos de scripts/ con ls -l.',
      'Usa ls -l scripts/ para ver los permisos.'],
    'LIN-7.2.1': [function (o) { return (Number((o.sim.leerModo(CASA + 'scripts/backup.sh') || '0')[0]) & 1) === 1; },
      'Excelente: le diste permiso de ejecución a scripts/backup.sh.',
      'Usa chmod +x scripts/backup.sh.'],
    'LIN-7.3.1': [function (o) { return o.sim.leerModo(CASA + 'config/app.conf') === '644'; },
      'Correcto: asignaste permisos seguros 644 a config/app.conf.',
      'Usa chmod 644 config/app.conf.'],
    'LIN-7.4.1': [function (o) { return o.sim.leerModo(CASA + 'scripts/backup.sh') === '755'; },
      'Bien: asignaste 755 a scripts/backup.sh.',
      'Usa chmod 755 scripts/backup.sh.'],
    'LIN-8.1.1': [function (o) { return o.usa('whoami'); },
      'Bien: identificaste el usuario actual (alumno).',
      'Ejecuta whoami para consultar tu usuario.'],
    'LIN-8.2.1': [function (o) { return o.usa('id'); },
      'Correcto: viste tu UID, GID y grupos con id.',
      'Ejecuta id para ver los identificadores y grupos.'],
    'LIN-8.3.1': [function (o) { return o.usa('env') || o.usa('printenv'); },
      'Bien: listaste las variables de entorno con env.',
      'Ejecuta env para listar las variables de entorno.'],
    'LIN-8.4.1': [function (o) { return o.r.estado.env.APP_ENV === 'produccion'; },
      'Excelente: actualizaste APP_ENV a produccion.',
      'Usa export APP_ENV=produccion.'],
    'LIN-9.1.1': [function (o) { return o.da('ps', 'ps'); },
      'Bien: consultaste los procesos activos con ps.',
      'Ejecuta ps para listar los procesos.'],
    'LIN-9.2.1': [function (o) { return o.muestra(/nexus-server/, 'ps'); },
      'Correcto: inspeccionaste el detalle de procesos con ps aux.',
      'Ejecuta ps aux.'],
    'LIN-9.3.1': [function (o) { return o.da('df -h', 'df'); },
      'Bien: revisaste el espacio libre del disco con df -h.',
      'Ejecuta df -h.'],
    'LIN-9.4.1': [function (o) { return o.muestra(/K\tlogs\/?\n$/, 'du') && !o.muestra(/\n./, 'du'); },
      'Excelente: mediste el peso de logs con du -sh logs.',
      'Ejecuta du -sh logs.'],
    'LIN-10.1.1': [function (o) { return o.usa('hostname'); },
      'Bien: consultaste el nombre del equipo (nexus-srv).',
      'Ejecuta hostname.'],
    'LIN-10.2.1': [function (o) { return o.usa('ping'); },
      'Correcto: localhost respondió a tus paquetes de prueba.',
      'Usa ping -c 2 localhost.'],
    'LIN-10.3.1': [function (o) { return o.muestra(/"ok":true,"servicio"/, 'curl'); },
      'Excelente: consultaste el endpoint local de salud con curl.',
      'Usa curl http://localhost:3000/salud.'],
    'LIN-10.4.1': [function (o) { return o.muestra(/:3000/, 'ss'); },
      '¡Completaste la ruta de Linux! Revisaste los puertos abiertos con ss -tuln.',
      'Usa ss -tuln para listar los puertos escuchando.']
  };

  function validar(id, codigo, simOpt, resOpt) {
    if (String(codigo || '').length > MAX_INPUT) {
      return { ok: false, msg: 'Entrada demasiado larga.' };
    }
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) {
      return { ok: false, msg: 'Validador Linux desconocido.' };
    }
    try {
      var sim = simOpt || root.LinuxSim.create();
      var r = resOpt || sim.ejecutar(codigo);
      var reto = RETOS[id];
      return reto[0](mirar(sim, r)) ? { ok: true, msg: reto[1] } : { ok: false, msg: reto[2] };
    } catch (err) {
      return { ok: false, msg: 'No se pudo validar tu comando en este momento.' };
    }
  }

  root.LinuxComprobar = { validar: validar, ids: Object.keys(RETOS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
