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
      // Alguna orden terminada en «cmd» muestra exactamente este texto.
      // Alguna orden que terminó bien cumple «prueba» (recibe sus palabras y su salida).
      corrio: function (prueba) { return ordenes.some(function (o) { return prueba(ultima(o), o.out); }); },
      sale: function (texto, cmd) { return ordenes.some(function (o) { return ultima(o)[0] === cmd && o.out === texto; }); },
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

  // ---------- Ayudas del proyecto final (LIN-11) ----------
  var CAUSA = '2026-12-22 03:12:07 ERROR No se pudo leer config/app.conf: Permiso denegado';
  // Alguna orden que funcionó y mostró exactamente este número (wc -l o grep -c).
  function cuenta(o, n) {
    return o.r.estado.ordenes.some(function (x) {
      var ult = x.etapas[x.etapas.length - 1] || [];
      return x.ok && (ult[0] === 'wc' || ult[0] === 'grep') && String(x.out).trim() === String(n);
    });
  }
  // Dueño lee; grupo y otros no leen nada.
  function permisoJusto(m) { return /^[4-7]00$/.test(m || '') && (Number(m[0]) & 4) === 4; }
  function sinTmp(o) { return (o.sim.listar(CASA + 'tmp') || []).filter(function (n) { return /\.tmp$/.test(n); }); }
  function respondio(o) {
    return o.r.estado.ordenes.some(function (x) {
      var ult = x.etapas[x.etapas.length - 1] || [];
      return x.ok && ult[0] === 'curl' && ult.some(function (a) { return /:3000\/salud/.test(a); }) && /"ok":true/.test(x.out);
    });
  }


  // ---------- Ayudas de Seguridad (SEG-19, leer registros como analista) ----------
  // Lo esperado se calcula con los registros del propio escenario; los números fijos evitan que
  // un registro cambiado a mano dé por buena otra respuesta.
  var ATACANTE = '203.0.113.50';
  var IPRE = /\d{1,3}(?:\.\d{1,3}){3}/;
  function lineasDe(o, f) { return o.texto(f).split('\n').filter(function (l) { return l; }); }
  function salidaFinal(o, cmds, texto) {
    return o.r.estado.ordenes.some(function (x) {
      var ult = x.etapas[x.etapas.length - 1] || [];
      return x.ok && cmds.indexOf(ult[0]) >= 0 && x.out === texto;
    });
  }
  function deLin(l) { return l.length ? l.join('\n') + '\n' : ''; }
  function ipsDeFallos(o) {
    return lineasDe(o, 'logs/auth.log').filter(function (l) { return /Failed password/.test(l); }).map(function (l) { return l.match(IPRE)[0]; });
  }
  function conteoIPs(o) {
    var c = Object.create(null);
    ipsDeFallos(o).forEach(function (ip) { c[ip] = (c[ip] || 0) + 1; });
    return Object.keys(c).sort().map(function (ip) { return String(c[ip]).padStart(7) + ' ' + ip; });
  }
  function evidenciaCompleta(o) {
    var esperado = lineasDe(o, 'logs/auth.log').concat(lineasDe(o, 'logs/web.log')).filter(function (l) { return l.indexOf(ATACANTE) >= 0; });
    var guardado = lineasDe(o, 'evidencia/atacante.txt').map(function (l) { return l.replace(/^logs\/(auth|web)\.log:/, ''); });
    if (!guardado.length) return 'Guarda las líneas en evidencia/atacante.txt (primero mkdir evidencia).';
    if (o.sim.existe(CASA + 'logs/auth.log') !== 'file' || o.sim.existe(CASA + 'logs/web.log') !== 'file') return 'Los registros originales tienen que quedarse donde estaban: copia las líneas con grep, no muevas los archivos.';
    if (esperado.length !== 17) return 'Los registros cambiaron: vuelve a empezar con Reiniciar.';
    var faltan = esperado.filter(function (l) { return guardado.indexOf(l) < 0; });
    if (faltan.length) return 'Faltan ' + faltan.length + ' líneas de ' + ATACANTE + '. Busca en los dos registros: logs/auth.log y logs/web.log.';
    if (guardado.length !== esperado.length) return 'En evidencia/atacante.txt hay líneas de más: guarda solo las de ' + ATACANTE + '.';
    return true;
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
      '¡Parte 3 terminada! Revisaste los puertos abiertos con ss -tuln. Sigue la Parte 4: automatizar y administrar.',
      'Usa ss -tuln para listar los puertos escuchando.'],

    // ---------- LIN-12 · sed y awk ----------
    'LIN-12.1.1': [function (o) {
      if (o.texto('logs/app.log').indexOf('ERROR') < 0) return 'logs/app.log cambió: sin -i, sed solo muestra el resultado. Aquí no hacía falta guardar.';
      return o.da("sed 's/ERROR/FALLO/g' logs/app.log", 'sed');
    }, 'Bien: viste el cambio en pantalla y logs/app.log sigue como estaba.', "Usa sed 's/ERROR/FALLO/g' logs/app.log."],
    'LIN-12.2.1': [function (o) {
      var t = o.texto('config/app.conf');
      if (t === 'APP_NAME=nexus-labs\nPORT=8080\nLOG_LEVEL=info\n') return o.usa('sed') || 'El archivo quedó bien, pero el reto es hacerlo con sed -i.';
      if (/PORT=3000/.test(t)) return 'config/app.conf sigue diciendo PORT=3000: sin -i, sed no guarda el cambio.';
      return 'config/app.conf no quedó como debía: solo cambia PORT=3000 por PORT=8080 y deja las demás líneas.';
    }, 'Excelente: config/app.conf ahora dice PORT=8080 y el resto quedó igual.', "Usa sed -i 's/PORT=3000/PORT=8080/' config/app.conf."],
    'LIN-12.3.1': [function (o) {
      return o.sale('192.168.1.10\n10.0.0.7\n192.168.1.10\n10.0.0.7\n172.16.0.3\n', 'awk');
    }, 'Correcto: sacaste la primera columna de cada línea con $1.', "Usa awk '{print $1}' logs/acceso.log."],
    'LIN-12.4.1': [function (o) {
      if (o.sale('Luis\nMarta\nSofía\n', 'awk')) return true;
      if (o.sale('cliente\nLuis\nMarta\nSofía\n', 'awk')) return 'Casi: se coló el encabezado «cliente». Añade NR > 1 && antes de la condición.';
      return false;
    }, '¡Nivel LIN-12 completado! Ya cambias y resumes archivos de texto sin abrirlos.', "Usa awk -F, 'NR > 1 && $3 > 100 {print $2}' datos/pedidos.csv."],

    // ---------- LIN-13 · Tu primer script de bash ----------
    'LIN-13.1.1': [function (o) {
      if (o.sim.existe(CASA + 'hola.sh') !== 'file') return 'Todavía no existe hola.sh: créalo con echo \'#!/bin/bash\' > hola.sh.';
      if (!/^#!\/bin\/bash\n/.test(o.texto('hola.sh'))) return 'La primera línea de hola.sh debe ser #!/bin/bash.';
      if (o.texto('hola.sh').indexOf('Hola desde mi script') < 0) return 'Falta añadir a hola.sh la línea echo "Hola desde mi script" con >>.';
      if (!(Number((o.sim.leerModo(CASA + 'hola.sh') || '0')[0]) & 1)) return 'hola.sh aún no tiene permiso de ejecución: usa chmod +x hola.sh.';
      if (o.corrio(function (a, out) { return /^\.\/hola\.sh$/.test(a[0]) && /Hola desde mi script/.test(out); })) return true;
      if (o.corrio(function (a, out) { return /^(bash|sh)$/.test(a[0]) && /Hola desde mi script/.test(out); })) return 'Funciona, pero el reto es ejecutarlo directo, como un programa: ./hola.sh.';
      return 'Ya está listo: ahora ejecútalo con ./hola.sh.';
    }, 'Bien: escribiste tu primer script y lo ejecutaste como un programa.', 'Crea hola.sh, dale chmod +x y ejecútalo con ./hola.sh.'],
    'LIN-13.2.1': [function (o) {
      if (o.texto('saludo.sh').indexOf('$1') < 0) {
        return o.sim.existe(CASA + 'saludo.sh') === 'file' ? 'saludo.sh no tiene $1. Escríbelo con comillas simples por fuera para que $1 quede tal cual en el archivo.' : 'Crea saludo.sh con echo \'echo "Hola, $1"\' > saludo.sh.';
      }
      return o.corrio(function (a, out) { return a.indexOf('Ana') > 0 && /saludo\.sh$/.test(a[0] === 'bash' || a[0] === 'sh' ? a[1] : a[0]) && out === 'Hola, Ana\n'; }) ||
        'saludo.sh está listo: ejecútalo con bash saludo.sh Ana.';
    }, 'Correcto: el script recibió Ana en $1 y te saludó con ese dato.', "Usa echo 'echo \"Hola, $1\"' > saludo.sh y luego bash saludo.sh Ana."],
    'LIN-13.3.1': [function (o) {
      if (!o.usa('if')) return 'Usa una línea con if: if [ -f config/app.conf ]; then ...; else ...; fi.';
      if (!o.r.estado.comandos.some(function (c) { return /^if\b.*;\s*else\b/.test(c); })) return 'Falta el plan B: añade else echo "No hay configuración" antes de fi.';
      return o.texto('respaldo/app.conf') === o.texto('config/app.conf') && o.texto('respaldo/app.conf') !== '' ||
        'respaldo/ aún no tiene la copia de config/app.conf. Revisa el nombre del archivo en el if y en el cp.';
    }, 'Bien: el if comprobó que el archivo existía antes de copiarlo, y tenía plan B.', 'Usa if [ -f config/app.conf ]; then cp config/app.conf respaldo/; else echo "No hay configuración"; fi.'],
    'LIN-13.4.1': [function (o) {
      if (!o.usa('for')) return 'Hazlo con un for: for f in logs/*.log; do ...; done.';
      return o.sale('5 logs/acceso.log\n5 logs/app.log\n3 logs/errores.log\n', 'for') || 'El for corrió, pero no contó las líneas de cada .log. Dentro usa wc -l $f.';
    }, '¡Nivel LIN-13 completado! Ya escribes scripts que reciben datos, deciden y repiten.', 'Usa for f in logs/*.log; do wc -l $f; done.'],

    // ---------- LIN-14 · Respaldar con tar y gzip ----------
    'LIN-14.1.1': [function (o) {
      var p = o.sim.paquete(CASA + 'respaldo.tar.gz');
      if (!p || !Array.isArray(p)) return o.sim.existe(CASA + 'respaldo.tar.gz') ? 'respaldo.tar.gz no es un paquete de tar. Créalo con tar -czf.' : 'Todavía no existe respaldo.tar.gz.';
      return p.indexOf('config/app.conf') >= 0 || 'respaldo.tar.gz no tiene config/app.conf dentro: empaqueta la carpeta config.';
    }, 'Bien: la carpeta config quedó guardada en un solo archivo.', 'Usa tar -czf respaldo.tar.gz config/.'],
    'LIN-14.2.1': [function (o) {
      return o.corrio(function (a, out) { return a[0] === 'tar' && a.some(function (x) { return /^-?[cxtvzf]*t[cxtvzf]*$/.test(x); }) && /config\/app\.conf/.test(out); });
    }, 'Correcto: revisaste el respaldo sin abrirlo.', 'Usa tar -tzf respaldo.tar.gz para ver la lista.'],
    'LIN-14.3.1': [function (o) {
      if (o.sim.existe(CASA + 'restaurado') !== 'dir') return 'Primero crea la carpeta restaurado con mkdir.';
      if (o.texto('restaurado/config/app.conf') !== o.texto('config/app.conf') || !o.texto('config/app.conf')) return 'restaurado/ aún no tiene config/app.conf. Saca el respaldo allí con tar -xzf respaldo.tar.gz -C restaurado.';
      return o.corrio(function (a) { return a[0] === 'tar' && a.some(function (x) { return /^-?[cxtvzf]*x[cxtvzf]*$/.test(x); }); }) || 'Lo copiaste, pero el reto es sacarlo del respaldo con tar -x.';
    }, 'Excelente: el respaldo quedó en restaurado/config, al lado del original.', 'Usa mkdir restaurado y tar -xzf respaldo.tar.gz -C restaurado.'],
    'LIN-14.4.1': [function (o) {
      if (typeof o.sim.paquete(CASA + 'logs/grande.log.gz') !== 'string') return 'Todavía no existe logs/grande.log.gz: comprímelo con gzip logs/grande.log.';
      return o.muestra(/grande\.log\.gz/, 'du') || 'Ya está comprimido. Ahora mira cuánto pesa: du -sh logs/grande.log.gz.';
    }, '¡Nivel LIN-14 completado! Ya sabes hacer respaldos, revisarlos, recuperarlos y ahorrar espacio.', 'Usa gzip logs/grande.log y luego du -sh logs/grande.log.gz.'],

    // ---------- LIN-15 · sudo, apt y systemctl ----------
    'LIN-15.1.1': [function (o) {
      return o.corrio(function (a, out) { return a[0] === 'sudo' && a[1] === 'whoami' && out === 'root\n'; }) || 'Ejecuta sudo whoami: verás que esa orden corre como root.';
    }, 'Bien: whoami dijo alumno y sudo whoami dijo root.', 'Escribe whoami y luego sudo whoami.'],
    'LIN-15.2.1': [function (o) {
      if (!o.sim.instalado('tree')) return 'tree todavía no está instalado: usa sudo apt install tree (con sudo).';
      return o.corrio(function (a, out) { return a[0] === 'tree' && /app\.log/.test(out); }) || 'tree ya está instalado. Ahora úsalo: tree logs.';
    }, 'Correcto: instalaste tree y ya dibuja tus carpetas.', 'Usa sudo apt update, sudo apt install tree y tree logs.'],
    'LIN-15.3.1': [function (o) {
      var s = o.sim.servicio('nexus');
      if (!o.corrio(function (a) { return a[0] === 'systemctl' && a[1] === 'status' && /^nexus(\.service)?$/.test(a[2] || ''); })) return 'Primero revisa su estado con systemctl status nexus.';
      return s.reinicios > 0 && s.activo || 'Ahora reinícialo con sudo systemctl restart nexus.';
    }, 'Excelente: revisaste nexus y lo reiniciaste; ahora tiene un PID nuevo.', 'Usa systemctl status nexus y sudo systemctl restart nexus.'],
    'LIN-15.4.1': [function (o) {
      if (!o.usa('journalctl') && !o.muestra(/./, 'journalctl')) return 'Empieza por el diario: journalctl -u nexus te dice por qué falló.';
      var s = o.sim.servicio('nexus');
      if (!(Number((o.sim.leerModo(CASA + 'config/app.conf') || '0')[0]) & 4)) return 'nexus no puede leer config/app.conf. Dale permiso de lectura con chmod 600 config/app.conf.';
      if (!s.activo) return 'nexus sigue apagado: arráncalo con sudo systemctl start nexus.';
      if (!s.habilitado) return 'nexus ya está arriba, pero no arrancará solo al reiniciar el servidor: usa sudo systemctl enable nexus.';
      return true;
    }, '¡Nivel LIN-15 completado! Instalas programas y cuidas servicios como en un servidor de verdad.', 'Lee journalctl -u nexus, arregla el permiso, arranca y activa nexus.'],

    // ---------- LIN-16 · cron y ssh ----------
    'LIN-16.1.1': [function (o) {
      return o.corrio(function (a, out) { return a[0] === 'crontab' && a[1] === '-l' && /curl/.test(out); });
    }, 'Bien: hay una tarea que revisa la aplicación cada 5 minutos.', 'Usa crontab -l para ver las tareas.'],
    'LIN-16.2.1': [function (o) {
      var c = o.sim.crontab() || '';
      var nueva = /^0\s+3\s+\*\s+\*\s+\*\s+\S.*scripts\/backup\.sh\s*$/m.test(c);
      var vieja = /^\*\/5 \* \* \* \* curl -s http:\/\/localhost:3000\/salud$/m.test(c);
      if (nueva && vieja) return true;
      if (nueva) return 'Se perdió la revisión de cada 5 minutos: crontab archivo reemplaza la lista entera. Empieza con crontab -l > tareas.cron.';
      if (/scripts\/backup\.sh/.test(c)) return 'La tarea está, pero no a las 3:00. Los dos primeros campos son minuto y hora: 0 3.';
      if (/scripts\/backup\.sh/.test(o.texto('tareas.cron'))) return 'tareas.cron está listo, pero falta instalarlo con crontab tareas.cron.';
      return false;
    }, 'Excelente: el respaldo corre cada noche a las 3:00 y la revisión de cada 5 minutos sigue ahí.', "Usa crontab -l > tareas.cron, echo '0 3 * * * bash scripts/backup.sh' >> tareas.cron y crontab tareas.cron."],
    'LIN-16.3.1': [function (o) {
      if (o.corrio(function (a, out) { return /LLAVE PRIVADA DE PRÁCTICA/.test(out); })) return 'Mostraste la llave privada. Esa nunca se enseña ni se copia: la que se comparte es la que termina en .pub.';
      if (o.sim.existe(CASA + '.ssh/id_ed25519.pub') !== 'file') return 'Todavía no tienes llaves: créalas con ssh-keygen -t ed25519.';
      return o.corrio(function (a, out) { return a[0] === 'cat' && /^ssh-ed25519 /.test(out); }) || 'Ya tienes tus llaves. Ahora muestra la pública con cat ~/.ssh/id_ed25519.pub.';
    }, 'Correcto: ya tienes tus llaves, y mostraste solo la pública.', 'Usa ssh-keygen -t ed25519 y cat ~/.ssh/id_ed25519.pub.'],
    'LIN-16.4.1': [function (o) {
      if (o.sim.remoto('/home/alumno/respaldos/app.conf') !== o.texto('config/app.conf')) return 'config/app.conf todavía no está en respaldos/ del servidor respaldo. Primero ssh-copy-id alumno@respaldo, luego scp.';
      return o.corrio(function (a, out) { return a[0] === 'ssh' && a.indexOf('ls') > 0 && /app\.conf/.test(out); }) || 'El archivo llegó. Compruébalo desde allá con ssh alumno@respaldo ls respaldos.';
    }, '¡Nivel LIN-16 completado! Programas tareas y trabajas con otros servidores de forma segura.', 'Usa ssh-copy-id alumno@respaldo, scp config/app.conf alumno@respaldo:respaldos/ y ssh alumno@respaldo ls respaldos.'],

    // ---------- LIN-11 · Proyecto final: la aplicación se cayó de madrugada ----------
    'LIN-11.1.1': [function (o) {
      if (o.sim.existe(CASA + 'incidente') === 'file') return 'incidente quedó como un archivo, no como carpeta. Bórralo con rm incidente y crea la carpeta con mkdir incidente.';
      if (o.sim.existe(CASA + 'logs/app.log') !== 'file') return 'El registro original ya no está en logs/. Usa cp para copiar: mv lo quita de su sitio.';
      if (o.sim.existe(CASA + 'incidente') !== 'dir') return 'Crea la carpeta incidente con mkdir incidente.';
      if (o.texto('incidente/app.log') !== o.texto('logs/app.log')) return 'Copia logs/app.log dentro de incidente/.';
      return true;
    }, 'Bien: la evidencia quedó a salvo antes de tocar nada.', 'Crea incidente y copia logs/app.log dentro.'],

    'LIN-11.1.2': [function (o) {
      if (o.sim.existe(CASA + 'incidente/logs') !== 'dir') return 'Copia la carpeta logs entera dentro de incidente: cp necesita -r para las carpetas.';
      if (o.texto('incidente/logs/app.log') !== o.texto('logs/app.log') || o.texto('incidente/logs/app.log.1') !== o.texto('logs/app.log.1')) return 'En incidente/logs deben quedar los dos registros: app.log y app.log.1.';
      return true;
    }, 'Correcto: con cp -r copiaste la carpeta con todo lo de dentro.', 'Usa cp -r logs incidente/.'],

    'LIN-11.1.3': [function (o) {
      var t = o.texto('incidente/estado.txt');
      if (!t) return 'Guarda lo que muestran ps aux y ss -tuln en incidente/estado.txt.';
      if (!/postgres: main cluster/.test(t)) return 'En estado.txt falta la lista de procesos de ps aux. ¿Usaste > en la segunda orden? Eso borra lo anterior: usa >>.';
      if (!/LISTEN\s+127\.0\.0\.1:5432/.test(t)) return 'En estado.txt faltan los puertos de ss -tuln.';
      return true;
    }, 'Bien hecho: guardaste cómo estaba el servidor en el momento de la caída.', 'Usa ps aux > incidente/estado.txt y ss -tuln >> incidente/estado.txt.'],

    'LIN-11.2.1': [function (o) {
      return cuenta(o, 3) || 'Cuenta las líneas que dicen ERROR con grep ERROR logs/app.log | wc -l.';
    }, 'Correcto: hubo 3 líneas con ERROR. Una tubería convierte una búsqueda en un número.', 'Cuenta las líneas con ERROR.'],

    'LIN-11.2.2': [function (o) {
      if (cuenta(o, 5)) return true;
      return cuenta(o, 3) ? 'Contaste 3, pero algunas líneas dicen Error o error. grep distingue mayúsculas: usa -i.'
        : 'Cuenta todas las líneas de error, se escriban como se escriban: grep -i error logs/app.log | wc -l.';
    }, 'Exacto: son 5. Con -i no se te escapa ninguna.', 'Usa grep -i error logs/app.log | wc -l.'],

    'LIN-11.2.3': [function (o) {
      var t = o.texto('incidente/causa.txt').trim().replace(/^\d+:/, '');
      if (!t) return 'Guarda la primera línea de error en incidente/causa.txt.';
      if (t !== CAUSA) return t.split('\n').length > 1 ? 'causa.txt tiene varias líneas: quédate solo con la primera usando head -n 1.' : 'Esa no es la primera línea de error. Busca con grep -i error y quédate con la primera.';
      return true;
    }, '¡Pista encontrada! El servidor no pudo leer su configuración: permiso denegado.', 'Usa grep -i error logs/app.log | head -n 1 > incidente/causa.txt.'],

    'LIN-11.3.1': [function (o) {
      var m = o.sim.leerModo(CASA + 'config/app.conf');
      if (/^[0-7][4-7][0-7]$|^[0-7][0-7][4-7]$/.test(m) && (Number(m[0]) & 4)) return 'Ahora el servidor puede leerlo, pero también otras personas, y tiene DB_PASSWORD. Deja permisos solo para ti: chmod 600.';
      return permisoJusto(m) || 'Dale permiso de lectura solo al dueño: chmod 600 config/app.conf.';
    }, 'Bien: el dueño lee el archivo y nadie más ve la contraseña.', 'Usa chmod 600 config/app.conf.'],

    'LIN-11.3.2': [function (o) {
      if (o.sim.existe(CASA + 'tmp/notas-de-guardia.txt') !== 'file') return 'Borraste notas-de-guardia.txt. Con rm tmp/* se va todo: borra solo lo que termina en .tmp.';
      var quedan = sinTmp(o);
      return !quedan.length || 'Todavía quedan archivos temporales: ' + quedan.join(', ') + '.';
    }, 'Limpio y sin perder nada: el comodín *.tmp elige solo los temporales.', 'Usa rm tmp/*.tmp.'],

    'LIN-11.3.3': [function (o) {
      var m = o.sim.leerModo(CASA + 'config/app.conf');
      if (!(Number((m || '0')[0]) & 4)) return 'El servidor no puede leer config/app.conf: primero devuélvele el permiso.';
      if (!permisoJusto(m)) return 'config/app.conf quedó visible para otros. Deja chmod 600.';
      return o.sim.escucha(3000) || 'La aplicación sigue apagada: arráncala con sh scripts/arrancar.sh.';
    }, '¡La aplicación volvió a arrancar!', 'Arregla el permiso y arranca con sh scripts/arrancar.sh.'],

    'LIN-11.4.1': [function (o) {
      var ok200 = o.r.estado.ordenes.some(function (x) {
        var ult = x.etapas[x.etapas.length - 1] || [];
        return x.ok && ult[0] === 'curl' && /HTTP\/1\.1 200 OK/.test(x.out) && /"ok":true/.test(x.out);
      });
      return ok200 || 'Pide la salud con curl -i http://localhost:3000/salud: -i muestra el código 200.';
    }, 'Confirmado: 200 OK y la aplicación dice que está activa.', 'Usa curl -i http://localhost:3000/salud.'],

    'LIN-11.4.2': [function (o) {
      if (!o.sim.escucha(3000)) return 'La aplicación no está escuchando en el puerto 3000. Lo que respondió fue nginx, en el puerto 80. Arráncala con sh scripts/arrancar.sh.';
      return respondio(o) || 'Ahora compruébala en su puerto: curl http://localhost:3000/salud.';
    }, 'Bien visto: nginx respondía, pero tu aplicación estaba caída. Ahora sí está arriba.', 'Arranca la aplicación y compruébala en el puerto 3000.'],

    'SEG-19.1.1': [function (o) {
      if (cuenta(o, 12)) return true;
      return cuenta(o, 13) ? 'Contaste 13: password también aparece en el inicio de sesión que funcionó. Busca "Failed password".'
        : 'Cuenta las líneas con Failed password: grep -c "Failed password" logs/auth.log.';
    }, 'Exacto: 12 intentos fallidos en pocos minutos.', 'Usa grep -c "Failed password" logs/auth.log.'],

    'SEG-19.1.2': [function (o) {
      var esperado = lineasDe(o, 'logs/auth.log').filter(function (l) { return /invalid user/.test(l); });
      if (esperado.length === 7 && salidaFinal(o, ['grep'], deLin(esperado))) return true;
      return o.usa('grep') ? 'Esas no son exactamente las líneas de usuarios que no existen. Busca el texto invalid user.' : '';
    }, 'Bien: siete intentos con usuarios inventados.', 'Usa grep "invalid user" logs/auth.log.'],

    'SEG-19.1.3': [function (o) {
      var esperado = lineasDe(o, 'logs/auth.log').filter(function (l) { return /Accepted/.test(l); });
      if (esperado.length === 2 && salidaFinal(o, ['grep'], deLin(esperado))) return true;
      return o.muestra(/Accepted password/, 'grep') ? 'Ahí falta el que entró con publickey. Busca solo Accepted, sin decir cómo entró.' : '';
    }, 'Lo encontraste: deploy entró desde la IP que estaba fallando.', 'Usa grep Accepted logs/auth.log.'],

    'SEG-19.2.1': [function (o) {
      var ips = ipsDeFallos(o);
      if (ips.length === 12 && salidaFinal(o, ['grep'], deLin(ips))) return true;
      return o.muestra(IPRE, 'grep') ? 'Muestra solo las IPs de las líneas Failed: primero grep Failed, después grep -oE con el patrón de la IP.' : '';
    }, 'Bien: doce IPs, una por cada intento fallido.', 'Usa grep Failed logs/auth.log | grep -oE con el patrón de una IP.'],

    'SEG-19.2.2': [function (o) {
      var c = conteoIPs(o);
      if (c.length === 3 && salidaFinal(o, ['uniq'], deLin(c))) return true;
      return o.usa('uniq') ? 'El conteo no cuadra. Si una IP aparece varias veces, te faltó sort antes de uniq -c. Y cuenta solo las líneas Failed.' : '';
    }, 'Bien: cada IP con su número de intentos.', 'Usa ... | sort | uniq -c sobre las IPs de los fallos.'],

    'SEG-19.2.3': [function (o) {
      var c = conteoIPs(o).sort(function (a, b) { return parseFloat(b) - parseFloat(a); });
      if (c.length === 3 && salidaFinal(o, ['head', 'sort'], c[0] + '\n')) return true;
      if (salidaFinal(o, ['sort'], deLin(c))) return 'Está ordenado. Ahora quédate solo con la primera línea: head -n 1.';
      return o.usa('head') ? 'La primera línea no es la IP con más intentos. Ordena por número y de mayor a menor: sort -rn.' : '';
    }, 'La encontraste: 203.0.113.50, con 7 intentos.', 'Añade | sort -rn | head -n 1 al conteo.'],

    'SEG-19.3.1': [function (o) {
      return cuenta(o, 6);
    }, 'Bien: seis respuestas 404, casi todas de la misma IP.', 'Usa grep -c " 404 " logs/web.log.'],

    'SEG-19.3.2': [function (o) {
      var esperado = lineasDe(o, 'logs/web.log').filter(function (l) { return /union/i.test(l); });
      if (esperado.length === 2 && salidaFinal(o, ['grep'], deLin(esperado))) return true;
      return o.muestra(/UNION/, 'grep') ? 'Te falta el que está en minúsculas. Usa -i para que grep no distinga mayúsculas.' : '';
    }, 'Bien: dos intentos de inyección, en mayúsculas y en minúsculas.', 'Usa grep -i union logs/web.log.'],

    'SEG-19.3.3': [function (o) {
      var esperado = lineasDe(o, 'logs/web.log').filter(function (l) { return l.indexOf(ATACANTE) >= 0 && / 200 /.test(l); });
      if (esperado.length === 1 && salidaFinal(o, ['grep'], deLin(esperado))) return true;
      return o.usa('grep') ? 'Muestra solo las peticiones de ' + ATACANTE + ' con respuesta 200: dos grep seguidos.' : '';
    }, 'Entró al panel: ya tienes todo el recorrido del atacante.', 'Usa grep 203.0.113.50 logs/web.log | grep " 200 ".'],

    'SEG-19.4.1': [function (o) { return evidenciaCompleta(o); },
      'Evidencia guardada sin tocar los originales.', 'Crea evidencia y guarda ahí las líneas de 203.0.113.50 de los dos registros.'],

    'SEG-19.4.2': [function (o) {
      var ev = evidenciaCompleta(o);
      if (ev !== true) return ev;
      var m = o.sim.leerModo(CASA + 'evidencia/atacante.txt');
      if (m === '400') return true;
      if (/^[67]/.test(m)) return 'Todavía puedes modificarla (' + m + '). Déjala en solo lectura: chmod 400.';
      return 'Con ' + m + ' otros también pueden leerla. Solo para ti y solo lectura: chmod 400.';
    }, 'Evidencia en solo lectura, solo para ti.', 'Usa chmod 400 evidencia/atacante.txt.'],

    'SEG-19.4.3': [function (o) {
      var ev = evidenciaCompleta(o);
      if (ev !== true) return ev;
      if (o.sim.leerModo(CASA + 'evidencia/atacante.txt') !== '400') return 'La evidencia tiene que seguir en solo lectura: chmod 400 evidencia/atacante.txt.';
      var inf = o.texto('evidencia/informe.txt');
      if (!inf.trim()) return 'Escribe el informe en evidencia/informe.txt.';
      if (inf.indexOf(ATACANTE) < 0) return 'Falta la IP atacante en el informe.';
      if (!/(^|\D)7(\D|$)/.test(inf)) return /(^|\D)12(\D|$)/.test(inf) ? '12 son todos los fallos. De esta IP fueron 7.' : 'Falta cuántos intentos fallidos hizo esa IP.';
      if (!/deploy/.test(inf)) return 'Falta el usuario con el que entró.';
      return true;
    }, '¡Caso documentado! Leíste los registros como un analista del equipo azul.', 'Escribe la IP, los 7 fallos y el usuario deploy en evidencia/informe.txt.'],

    'LIN-11.4.3': [function (o) {
      if (o.sim.existe(CASA + 'logs/app.log') !== 'file' || o.texto('incidente/app.log') !== o.texto('logs/app.log')) return 'Guarda una copia de logs/app.log en incidente/ (con cp, sin mover el original).';
      var m = o.sim.leerModo(CASA + 'config/app.conf');
      if (!permisoJusto(m)) return (Number((m || '0')[0]) & 4) ? 'config/app.conf quedó visible para otros: deja chmod 600.' : 'config/app.conf sigue sin permiso de lectura.';
      if (o.sim.existe(CASA + 'tmp/notas-de-guardia.txt') !== 'file') return 'Se borraron las notas de guardia. Borra solo los .tmp.';
      if (sinTmp(o).length) return 'Quedan temporales en tmp/: ' + sinTmp(o).join(', ') + '.';
      if (!o.sim.escucha(3000)) return 'La aplicación sigue apagada.';
      var inf = o.texto('incidente/informe.txt');
      if (inf.indexOf(CAUSA) < 0) return 'En incidente/informe.txt falta la causa: la primera línea de error del registro.';
      if (!/"ok":true/.test(inf)) return 'En incidente/informe.txt falta la prueba de que volvió: agrega lo que responde curl http://localhost:3000/salud con >>.';
      return true;
    }, '¡Servidor recuperado y caso documentado! Proyecto final de Linux completado: hiciste una guardia de verdad.', 'Termina la guardia: evidencia, permiso justo, limpieza, aplicación arriba e informe.']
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
      // Un reto puede devolver un texto para explicar qué falta exactamente.
      var v = reto[0](mirar(sim, r));
      return typeof v !== 'string' && v ? { ok: true, msg: reto[1] } : { ok: false, msg: typeof v === 'string' && v ? v : reto[2] };
    } catch (err) {
      return { ok: false, msg: 'No se pudo validar tu comando en este momento.' };
    }
  }

  root.LinuxComprobar = { validar: validar, ids: Object.keys(RETOS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
