(function (root) {
  'use strict';

  var MAX_INPUT = 65536;

  function norm(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function tieneCmd(st, re) {
    return (st.comandos || []).some(function (c) { return re.test(norm(c)); });
  }

  var VALIDADORES = Object.create(null);

  VALIDADORES['LIN-1.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^pwd\b/) && r.salida.indexOf('/home/alumno') !== -1
      ? { ok: true, msg: 'Bien: consultaste la ruta actual con pwd (/home/alumno).' }
      : { ok: false, msg: 'Ejecuta pwd para mostrar en qué carpeta estás.' };
  };
  VALIDADORES['LIN-1.2.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ls$/) && r.salida.indexOf('notas.txt') !== -1
      ? { ok: true, msg: 'Correcto: listaste los archivos y carpetas visibles con ls.' }
      : { ok: false, msg: 'Usa ls sin opciones para listar el contenido visible.' };
  };
  VALIDADORES['LIN-1.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ls\s+-(la|al)\b/) && r.salida.indexOf('.bashrc') !== -1
      ? { ok: true, msg: 'Excelente: con ls -la ves archivos ocultos y permisos.' }
      : { ok: false, msg: 'Ejecuta ls -la para mostrar detalles y archivos ocultos.' };
  };
  VALIDADORES['LIN-1.4.1'] = function (sim, r) {
    return r.estado.cwd === '/home/alumno/proyectos'
      ? { ok: true, msg: 'Bien: entraste en la carpeta proyectos.' }
      : { ok: false, msg: 'Usa cd proyectos para moverte a esa carpeta.' };
  };

  VALIDADORES['LIN-2.1.1'] = function (sim) {
    return sim.existe('/home/alumno/backups') === 'dir'
      ? { ok: true, msg: 'Perfecto: creaste el directorio backups.' }
      : { ok: false, msg: 'Crea el directorio backups con mkdir backups.' };
  };
  VALIDADORES['LIN-2.2.1'] = function (sim) {
    return sim.existe('/home/alumno/app/src/utils') === 'dir'
      ? { ok: true, msg: 'Bien: creaste toda la ruta app/src/utils con mkdir -p.' }
      : { ok: false, msg: 'Usa mkdir -p app/src/utils para crear carpetas anidadas.' };
  };
  VALIDADORES['LIN-2.3.1'] = function (sim) {
    return sim.existe('/home/alumno/tareas.txt') === 'file'
      ? { ok: true, msg: 'Correcto: creaste el archivo vacío tareas.txt.' }
      : { ok: false, msg: 'Usa touch tareas.txt para crear el archivo.' };
  };
  VALIDADORES['LIN-2.4.1'] = function (sim) {
    var orig = sim.leerArchivo('/home/alumno/notas.txt');
    var bak = sim.leerArchivo('/home/alumno/notas.bak');
    return orig && bak && orig.contenido === bak.contenido
      ? { ok: true, msg: 'Excelente: copiaste notas.txt a notas.bak conservando su contenido.' }
      : { ok: false, msg: 'Usa cp notas.txt notas.bak para copiar el archivo.' };
  };

  VALIDADORES['LIN-3.1.1'] = function (sim) {
    return sim.existe('/home/alumno/notas.txt') === null && sim.existe('/home/alumno/apuntes.txt') === 'file'
      ? { ok: true, msg: 'Bien: renombraste notas.txt a apuntes.txt.' }
      : { ok: false, msg: 'Usa mv notas.txt apuntes.txt para renombrar el archivo.' };
  };
  VALIDADORES['LIN-3.2.1'] = function (sim) {
    return sim.existe('/home/alumno/notas.txt') === null && sim.existe('/home/alumno/proyectos/notas.txt') === 'file'
      ? { ok: true, msg: 'Perfecto: moviste notas.txt dentro de proyectos/.' }
      : { ok: false, msg: 'Usa mv notas.txt proyectos/ para mover el archivo.' };
  };
  VALIDADORES['LIN-3.3.1'] = function (sim) {
    return sim.existe('/home/alumno/tmp.log') === null
      ? { ok: true, msg: 'Correcto: eliminaste el archivo temporal tmp.log.' }
      : { ok: false, msg: 'Usa rm tmp.log para borrar el archivo.' };
  };
  VALIDADORES['LIN-3.4.1'] = function (sim) {
    return sim.existe('/home/alumno/vieja') === null
      ? { ok: true, msg: 'Bien: eliminaste el directorio vieja y su contenido con rm -r.' }
      : { ok: false, msg: 'Usa rm -r vieja para borrar un directorio con archivos.' };
  };

  VALIDADORES['LIN-4.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^cat\s+config\/app\.conf\b/) && r.salida.indexOf('PORT=3000') !== -1
      ? { ok: true, msg: 'Excelente: leíste config/app.conf con cat.' }
      : { ok: false, msg: 'Ejecuta cat config/app.conf para ver su contenido.' };
  };
  VALIDADORES['LIN-4.2.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^head\s+-n\s+3\s+logs\/app\.log\b/)
      ? { ok: true, msg: 'Bien: mostraste solo las 3 primeras líneas con head -n 3.' }
      : { ok: false, msg: 'Usa head -n 3 logs/app.log para leer el inicio del registro.' };
  };
  VALIDADORES['LIN-4.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^tail\s+-n\s+2\s+logs\/app\.log\b/)
      ? { ok: true, msg: 'Correcto: mostraste las 2 últimas líneas con tail -n 2.' }
      : { ok: false, msg: 'Usa tail -n 2 logs/app.log para ver las líneas finales.' };
  };
  VALIDADORES['LIN-4.4.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^wc\s+-l\s+logs\/app\.log\b/) && r.salida.indexOf('5 logs/app.log') !== -1
      ? { ok: true, msg: 'Bien: contaste las 5 líneas de logs/app.log con wc -l.' }
      : { ok: false, msg: 'Usa wc -l logs/app.log para contar sus líneas.' };
  };

  VALIDADORES['LIN-5.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^grep\s+ERROR\s+logs\/app\.log\b/) && r.salida.indexOf('ERROR') !== -1
      ? { ok: true, msg: 'Perfecto: filtraste las líneas con ERROR usando grep.' }
      : { ok: false, msg: 'Usa grep ERROR logs/app.log para buscar errores.' };
  };
  VALIDADORES['LIN-5.2.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^grep\s+-i\s+error\s+logs\/app\.log\b/) && r.salida.indexOf('ERROR') !== -1
      ? { ok: true, msg: 'Bien: con -i ignoraste mayúsculas y minúsculas.' }
      : { ok: false, msg: 'Usa grep -i error logs/app.log.' };
  };
  VALIDADORES['LIN-5.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^grep\s+-n\s+ERROR\s+logs\/app\.log\b/) && r.salida.indexOf('3:') !== -1
      ? { ok: true, msg: 'Excelente: con -n ves el número exacto de línea.' }
      : { ok: false, msg: 'Usa grep -n ERROR logs/app.log.' };
  };
  VALIDADORES['LIN-5.4.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^find\s+\.\s+-name\s+backup\.sh\b/) && r.salida.indexOf('backup.sh') !== -1
      ? { ok: true, msg: 'Correcto: encontraste ./scripts/backup.sh con find.' }
      : { ok: false, msg: 'Usa find . -name backup.sh.' };
  };

  VALIDADORES['LIN-6.1.1'] = function (sim) {
    var f = sim.leerArchivo('/home/alumno/estado.txt');
    return f && f.contenido.indexOf('Servidor OK') !== -1
      ? { ok: true, msg: 'Bien: redirigiste la salida a estado.txt con >.' }
      : { ok: false, msg: 'Usa echo "Servidor OK" > estado.txt.' };
  };
  VALIDADORES['LIN-6.2.1'] = function (sim) {
    var f = sim.leerArchivo('/home/alumno/notas.txt');
    return f && f.contenido.indexOf('Apuntes iniciales') !== -1 && f.contenido.indexOf('Listo') !== -1
      ? { ok: true, msg: 'Excelente: agregaste una línea sin borrar lo anterior usando >>.' }
      : { ok: false, msg: 'Usa echo "Listo" >> notas.txt para conservar el contenido previo.' };
  };
  VALIDADORES['LIN-6.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^cat\s+logs\/app\.log\s*\|\s*grep\s+ERROR\b/) && r.salida.indexOf('ERROR') !== -1
      ? { ok: true, msg: 'Perfecto: conectaste cat y grep mediante una tubería (|).' }
      : { ok: false, msg: 'Usa cat logs/app.log | grep ERROR.' };
  };
  VALIDADORES['LIN-6.4.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^cat\s+logs\/app\.log\s*\|\s*grep\s+ERROR\s*\|\s*wc\s+-l\b/) && /\n2$/.test(r.salida.trim())
      ? { ok: true, msg: 'Genial: encadenaste tres comandos y contaste 2 errores.' }
      : { ok: false, msg: 'Usa cat logs/app.log | grep ERROR | wc -l.' };
  };

  VALIDADORES['LIN-7.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ls\s+-l\s+scripts\/?\b/) && r.salida.indexOf('backup.sh') !== -1
      ? { ok: true, msg: 'Bien: inspeccionaste los permisos de scripts/ con ls -l.' }
      : { ok: false, msg: 'Usa ls -l scripts/ para ver los permisos.' };
  };
  VALIDADORES['LIN-7.2.1'] = function (sim) {
    var m = sim.leerModo('/home/alumno/scripts/backup.sh');
    return m && m !== '644' && (parseInt(m.charAt(0), 10) & 1) === 1
      ? { ok: true, msg: 'Excelente: le diste permiso de ejecución a scripts/backup.sh.' }
      : { ok: false, msg: 'Usa chmod +x scripts/backup.sh.' };
  };
  VALIDADORES['LIN-7.3.1'] = function (sim) {
    return sim.leerModo('/home/alumno/config/app.conf') === '644'
      ? { ok: true, msg: 'Correcto: asignaste permisos seguros 644 a config/app.conf.' }
      : { ok: false, msg: 'Usa chmod 644 config/app.conf.' };
  };
  VALIDADORES['LIN-7.4.1'] = function (sim) {
    return sim.leerModo('/home/alumno/scripts/backup.sh') === '755'
      ? { ok: true, msg: 'Bien: asignaste 755 a scripts/backup.sh.' }
      : { ok: false, msg: 'Usa chmod 755 scripts/backup.sh.' };
  };

  VALIDADORES['LIN-8.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^whoami\b/) && r.salida.indexOf('alumno') !== -1
      ? { ok: true, msg: 'Bien: identificaste el usuario actual (alumno).' }
      : { ok: false, msg: 'Ejecuta whoami para consultar tu usuario.' };
  };
  VALIDADORES['LIN-8.2.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^id\b/) && r.salida.indexOf('uid=1000') !== -1
      ? { ok: true, msg: 'Correcto: viste tu UID, GID y grupos con id.' }
      : { ok: false, msg: 'Ejecuta id para ver los identificadores y grupos.' };
  };
  VALIDADORES['LIN-8.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^env\b/) && r.salida.indexOf('PATH=') !== -1
      ? { ok: true, msg: 'Bien: listaste las variables de entorno con env.' }
      : { ok: false, msg: 'Ejecuta env para listar las variables de entorno.' };
  };
  VALIDADORES['LIN-8.4.1'] = function (sim, r) {
    return r.estado.env && r.estado.env.APP_ENV === 'produccion'
      ? { ok: true, msg: 'Excelente: actualizaste APP_ENV a produccion.' }
      : { ok: false, msg: 'Usa export APP_ENV=produccion.' };
  };

  VALIDADORES['LIN-9.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ps$/) && r.salida.indexOf('PID') !== -1
      ? { ok: true, msg: 'Bien: consultaste los procesos activos con ps.' }
      : { ok: false, msg: 'Ejecuta ps para listar los procesos.' };
  };
  VALIDADORES['LIN-9.2.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ps\s+aux\b/) && r.salida.indexOf('nexus-server') !== -1
      ? { ok: true, msg: 'Correcto: inspeccionaste el detalle de procesos con ps aux.' }
      : { ok: false, msg: 'Ejecuta ps aux.' };
  };
  VALIDADORES['LIN-9.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^df\s+-h\b/) && r.salida.indexOf('/dev/sda1') !== -1
      ? { ok: true, msg: 'Bien: revisaste el espacio libre del disco con df -h.' }
      : { ok: false, msg: 'Ejecuta df -h.' };
  };
  VALIDADORES['LIN-9.4.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^du\s+-sh\s+logs\/?\b/) && r.salida.indexOf('logs') !== -1
      ? { ok: true, msg: 'Excelente: mediste el peso de logs con du -sh logs.' }
      : { ok: false, msg: 'Ejecuta du -sh logs.' };
  };

  VALIDADORES['LIN-10.1.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^hostname\b/) && r.salida.indexOf('nexus-srv') !== -1
      ? { ok: true, msg: 'Bien: consultaste el nombre del equipo (nexus-srv).' }
      : { ok: false, msg: 'Ejecuta hostname.' };
  };
  VALIDADORES['LIN-10.2.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ping\s+-c\s+2\s+localhost\b/) && r.salida.indexOf('0% packet loss') !== -1
      ? { ok: true, msg: 'Correcto: enviaste 2 paquetes de prueba a localhost.' }
      : { ok: false, msg: 'Usa ping -c 2 localhost.' };
  };
  VALIDADORES['LIN-10.3.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^curl\s+http:\/\/localhost:3000\/salud\b/) && r.salida.indexOf('"ok":true') !== -1
      ? { ok: true, msg: 'Excelente: consultaste el endpoint local de salud con curl.' }
      : { ok: false, msg: 'Usa curl http://localhost:3000/salud.' };
  };
  VALIDADORES['LIN-10.4.1'] = function (sim, r) {
    return tieneCmd(r.estado, /^ss\s+-tuln\b/) && r.salida.indexOf('3000') !== -1
      ? { ok: true, msg: '¡Completaste el curso de Linux! Revisaste los puertos abiertos con ss -tuln.' }
      : { ok: false, msg: 'Usa ss -tuln para listar los puertos escuchando.' };
  };

  function validar(id, codigo, simOpt, resOpt) {
    if (String(codigo || '').length > MAX_INPUT) {
      return { ok: false, msg: 'Entrada demasiado larga.' };
    }
    if (!Object.prototype.hasOwnProperty.call(VALIDADORES, id)) {
      return { ok: false, msg: 'Validador Linux desconocido.' };
    }
    try {
      var sim = simOpt || root.LinuxSim.create();
      var r = resOpt || sim.ejecutar(codigo);
      return VALIDADORES[id](sim, r);
    } catch (err) {
      return { ok: false, msg: 'No se pudo validar tu comando en este momento.' };
    }
  }

  root.LinuxComprobar = { validar: validar, ids: Object.keys(VALIDADORES) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
