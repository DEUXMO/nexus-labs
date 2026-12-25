// COBOL en memoria: lee el programa del alumno, avisa de los errores en español y lo ejecuta.
// Es un intérprete propio, sin red ni eval. Solo entiende la parte de COBOL que se enseña; lo demás lo
// dice con claridad en vez de dar un resultado equivocado. Lo que sí entiende se compara con GnuCOBOL
// (formato libre: cobc -x -free) en tests/entornos/programacion/cobol/comparar.cjs.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_DIGITOS = 18;
  var MAX_TEXTO = 200;
  // Un ciclo que no termina se corta aquí, antes de que el trabajador pare el programa por tiempo.
  var MAX_MEMORIA = 100000;
  var MAX_PASOS = 200000;
  var MAX_LINEAS = 1000;

  // Palabras que COBOL se guarda para él (lista de GnuCOBOL 3.1.2): no sirven como nombre de un dato.
  var RESERVADAS = {};
  (
    'ABSENT ACCEPT ACCESS ADD ADDRESS ADVANCING AFTER ALL ALLOCATE ALPHABET ALPHABETIC ALPHABETIC-LOWER ' +
    'ALPHABETIC-UPPER ALPHANUMERIC ALPHANUMERIC-EDITED ALSO ALTER ALTERNATE AND ANY ARE AREA AREAS ' +
    'ARGUMENT-NUMBER ARGUMENT-VALUE AS ASCENDING ASSIGN AT AUTO-SKIP AUTOMATIC AUTOTERMINATE BACKGROUND-COLOUR ' +
    'BACKGROUND-HIGH BACKGROUND-LOW BACKGROUND-STANDARD BASED BEEP BEFORE BINARY BINARY-C-LONG BINARY-CHAR ' +
    'BINARY-DOUBLE BINARY-INT BINARY-LONG BINARY-LONG-LONG BINARY-SHORT BIT BLANK BLOCK BOTTOM BY CALL CANCEL ' +
    'CD CELLS CF CH CHAINING CHARACTER CHARACTERS CLASS CLOSE CODE CODE-SET COL COLLATING COLOR COLOURS COLS ' +
    'COLUMN COLUMNS COMMA COMMAND-LINE COMMIT COMMON COMMUNICATION COMP COMP-0 COMP-1 COMP-2 COMP-3 COMP-4 ' +
    'COMP-5 COMP-6 COMP-N COMP-X COMPUTATIONAL COMPUTATIONAL-0 COMPUTATIONAL-1 COMPUTATIONAL-2 COMPUTATIONAL-3 ' +
    'COMPUTATIONAL-4 COMPUTATIONAL-5 COMPUTATIONAL-6 COMPUTATIONAL-N COMPUTATIONAL-X COMPUTE CONDITION ' +
    'CONFIGURATION CONSTANT CONTAINS CONTENT CONTINUE CONTROL CONTROLS CONVERTING COPY CORR CORRESPONDING ' +
    'COUNT CRT CRT-UNDER CURRENCY CURSOR DATA DATE DAY DAY-OF-WEEK DE DEBUGGING DECIMAL-POINT DECLARATIVES ' +
    'DEFAULT DEFAULT-FONT DELETE DELIMITED DELIMITER DEPENDING DESCENDING DESTINATION DESTROY DETAIL DISABLE ' +
    'DISPLAY DIVIDE DIVISION DOUBLE DOWN DUPLICATES DYNAMIC EC ECHO EGI ELSE EMI EMPTY-CHECK ENABLE END ' +
    'END-ACCEPT END-ADD END-CALL END-COMPUTE END-DELETE END-DISPLAY END-DIVIDE END-EVALUATE END-IF END-JSON ' +
    'END-MULTIPLY END-OF-PAGE END-PERFORM END-READ END-RECEIVE END-RETURN END-REWRITE END-SEARCH END-START ' +
    'END-STRING END-SUBTRACT END-UNSTRING END-WRITE END-XML ENTRY ENVIRONMENT ENVIRONMENT-NAME ' +
    'ENVIRONMENT-VALUE EOP EQUAL EQUALS ERROR ESCAPE ESI EVALUATE EVENT EXCEPTION EXCLUSIVE EXHIBIT EXIT ' +
    'EXTEND EXTERNAL EXTERNAL-FORM FALSE FD FILE FILE-CONTROL FILE-ID FILLER FINAL FIRST FIXED FIXED-FONT ' +
    'FLOAT FLOAT-DECIMAL-16 FLOAT-DECIMAL-34 FLOAT-LONG FLOAT-SHORT FLOATING FONT FOOTING FOR ' +
    'FOREGROUND-COLOUR FREE FROM FUNCTION FUNCTION-ID GENERATE GIVING GLOBAL GO GOBACK GREATER GROUP HANDLE ' +
    'HEADING HIGH-VALUE HIGH-VALUES I-O I-O-CONTROL ID IDENTIFICATION IDENTIFIED IF IGNORE IN INDEX INDEXED ' +
    'INDICATE INITIAL INITIALISE INITIALISED INITIALIZE INITIATE INPUT INPUT-OUTPUT INQUIRE INSPECT INTO ' +
    'INVALID IS JSON JUST JUSTIFIED KEPT KEY LABEL LARGE-FONT LAST LAYOUT-MANAGER LEADING LEFT LEFTLINE LENGTH ' +
    'LENGTH-CHECK LESS LIKE LIMIT LIMITS LINAGE LINAGE-COUNTER LINE LINE-COUNTER LINES LINKAGE LM-RESIZE ' +
    'LOCAL-STORAGE LOCALE LOCK LOW-VALUE LOW-VALUES MANUAL MEDIUM-FONT MENU MERGE MESSAGE MINUS MODE MODIFY ' +
    'MOVE MULTIPLE MULTIPLY NATIONAL NATIONAL-EDITED NATIVE NEGATIVE NESTED NEW NEXT NO NO-ECHO NOT NOTHING ' +
    'NULL NULLS NUMBER NUMBERS NUMERIC NUMERIC-EDITED OBJECT OBJECT-COMPUTER OCCURS OF OFF OMITTED ON ONLY ' +
    'OPEN OPTIONAL OPTIONS OR ORDER ORGANISATION ORGANIZATION OTHER OUTPUT OVERFLOW OVERLINE PACKED-DECIMAL ' +
    'PADDING PAGE PAGE-COUNTER PERFORM PF PH PHYSICAL PIC PICTURE PIXELS PLUS POINTER POS POSITION POSITIVE ' +
    'PRESENT PRINTING PRIORITY PROCEDURE PROCEDURE-POINTER PROCEDURES PROCEED PROGRAM PROGRAM-ID ' +
    'PROGRAM-POINTER PROMPT PROPERTY PURGE QUEUE QUOTE QUOTES RAISE RANDOM RD READ RECEIVE RECORD RECORDING ' +
    'RECORDS REDEFINES REEL REFERENCE REFERENCES RELATIVE RELEASE REMAINDER REMOVAL RENAMES REPLACE REPLACING ' +
    'REPORT REPORTING REPORTS REPOSITORY RESERVE RESET RETRY RETURN RETURNING REVERSE REVERSED REWIND REWRITE ' +
    'RF RH RIGHT ROLLBACK ROUNDED RUN SAME SCREEN SD SEARCH SECTION SEGMENT SEGMENT-LIMIT SELECT SEND SENTENCE ' +
    'SEPARATE SEQUENCE SEQUENTIAL SET SHARING SIGN SIGNED SIGNED-INT SIGNED-LONG SIGNED-SHORT SIZE SMALL-FONT ' +
    'SORT SORT-MERGE SOURCE SOURCE-COMPUTER SPACE SPACES SPECIAL-NAMES STANDARD STANDARD-1 STANDARD-2 START ' +
    'STATUS STOP STRING SUB-QUEUE-1 SUB-QUEUE-2 SUB-QUEUE-3 SUBTRACT SUBWINDOW SUM SUPPRESS SYMBOLIC SYNC ' +
    'SYNCHRONISED SYNCHRONIZED SYSTEM-DEFAULT SYSTEM-OFFSET TABLE TALLYING TERMINATE TEST TEXT THAN THEN ' +
    'THREAD THREADS THROUGH THRU TIME TIMEOUT TIMES TO TOP TRADITIONAL-FONT TRAILING TRANSFORM TRUE TYPE ' +
    'TYPEDEF UNIT UNLOCK UNSIGNED UNSIGNED-INT UNSIGNED-LONG UNSIGNED-SHORT UNSTRING UNTIL UP UPDATE UPON ' +
    'USAGE USE USER-DEFAULT USING VALIDATE VALUE VALUES VARIANT VARYING VOLATILE WAIT WHEN WINDOW WITH WORDS ' +
    'WORKING-STORAGE WRITE XML ZERO ZEROES ZEROS COB-CRT-STATUS DEBUG-ITEM NUMBER-OF-CALL-PARAMETERS ' +
    'RETURN-CODE SORT-RETURN TALLY WHEN-COMPILED XML-CODE JSON-CODE '
  ).trim().split(/\s+/).forEach(function (p) { RESERVADAS[p] = true; });

  var VERBOS = ['DISPLAY', 'MOVE', 'ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'COMPUTE', 'IF', 'EVALUATE', 'PERFORM', 'SET', 'INITIALIZE', 'OPEN', 'READ', 'WRITE', 'CLOSE', 'CONTINUE', 'STOP', 'GOBACK'];
  var DESPUES = ['ACCEPT', 'CALL', 'DELETE', 'EXIT', 'GO', 'INSPECT', 'MERGE',
    'RELEASE', 'RETURN', 'REWRITE', 'SEARCH', 'SORT', 'START', 'STRING', 'UNSTRING'];

  function Fallo(linea, mensaje) { this.linea = linea; this.mensaje = mensaje; }
  function fallar(linea, mensaje) { throw new Fallo(linea, mensaje); }

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------- Texto en bytes: PIC X(4) reserva 4 bytes, como en COBOL ----------

  function aBytes(s) { return Array.from(new TextEncoder().encode(s)); }
  function deBytes(b) { return new TextDecoder().decode(new Uint8Array(b)); }

  // ---------- Palabras parecidas, para sugerir la corrección ----------

  function distancia(a, b) {
    var fila = [];
    for (var j = 0; j <= b.length; j++) fila[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var diagonal = fila[0];
      fila[0] = i;
      for (j = 1; j <= b.length; j++) {
        var arriba = fila[j];
        fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
        diagonal = arriba;
      }
    }
    return fila[b.length];
  }
  function parecida(palabra, lista) {
    var mejor = '';
    var minimo = palabra.length > 5 ? 3 : 2;
    if (palabra.length > 40) return '';
    lista.forEach(function (p) {
      var d = distancia(palabra, p);
      if (d < minimo) { minimo = d; mejor = p; }
    });
    return mejor;
  }

  // ---------- Leer las palabras del programa ----------
  // Ficha: { t: 'palabra' | 'numero' | 'texto' | 'signo' | 'fin', v, l (línea), pic }

  function leer(codigo) {
    var fichas = [];
    var lineas = codigo.split('\n');
    lineas.forEach(function (linea, n) {
      var l = n + 1;
      var i = 0;
      while (i < linea.length) {
        var c = linea[i];
        if (/\s/.test(c)) { i++; continue; }
        if (linea.substr(i, 2) === '*>') return;
        if (c === '#' || linea.substr(i, 2) === '//') {
          fallar(l, 'En COBOL las notas empiezan por `*>`, no por `' + (c === '#' ? '#' : '//') + '`.');
        }
        if ('“”‘’«»'.indexOf(c) >= 0) {
          fallar(l, 'Estas comillas (' + c + ') no valen en COBOL. Usa las comillas rectas: ".');
        }
        if (c === '"' || c === "'") {
          var texto = '';
          var j = i + 1;
          for (;;) {
            if (j >= linea.length) fallar(l, 'Falta cerrar las comillas de este texto. Se abre y se cierra con ' + c + ' en la misma línea.');
            if (linea[j] === c) {
              if (linea[j + 1] === c) { texto += c; j += 2; continue; }
              break;
            }
            texto += linea[j++];
          }
          fichas.push({ t: 'texto', v: texto, l: l });
          i = j + 1;
          continue;
        }
        var resto = linea.slice(i);
        // La imagen de PIC es una sola palabra con sus paréntesis: 9(3)V99, X(10)…
        var previa = fichas[fichas.length - 1];
        var ante = fichas[fichas.length - 2];
        var trasPic = previa && previa.t === 'palabra' && (/^(PIC|PICTURE)$/.test(previa.v) ||
          (previa.v === 'IS' && ante && ante.t === 'palabra' && /^(PIC|PICTURE)$/.test(ante.v)));
        if (trasPic && !/^IS\s/i.test(resto)) {
          var imagen = resto.match(/^\S+/)[0];
          var limpia = imagen.replace(/[.,;]$/, '');
          fichas.push({ t: 'palabra', v: limpia.toUpperCase(), l: l, pic: true });
          i += limpia.length;
          continue;
        }
        var m = resto.match(/^(\d+\.\d+|\.\d+|\d+)(?![\p{L}\p{N}_-])/u);
        if (m) { fichas.push({ t: 'numero', v: m[1], l: l }); i += m[1].length; continue; }
        m = resto.match(/^[\p{L}\p{N}][\p{L}\p{N}_-]*/u);
        if (m) {
          var palabra = m[0];
          var rara = palabra.match(/[^A-Za-z0-9_-]/);
          if (rara) {
            fallar(l, 'El nombre `' + palabra + '` lleva «' + rara[0] + '». En COBOL los nombres solo usan letras sin tilde ni eñe, números y guiones.');
          }
          if (/-$/.test(palabra)) fallar(l, 'El nombre `' + palabra + '` no puede terminar en guion.');
          fichas.push({ t: 'palabra', v: palabra.toUpperCase(), l: l, original: palabra });
          i += palabra.length;
          continue;
        }
        if ((c === ',' || c === ';')) {
          if (c === ',' && /\d/.test(linea[i - 1] || '') && /\d/.test(linea[i + 1] || '')) {
            fallar(l, 'En COBOL los decimales van con punto (`12.50`), y los miles se escriben sin separar (`1500`).');
          }
          if (i + 1 < linea.length && !/\s/.test(linea[i + 1])) fallar(l, 'Deja un espacio después de `' + c + '`.');
          i++; // la coma y el punto y coma solo separan
          continue;
        }
        m = resto.match(/^(\*\*|>=|<=|<>|[.()+\-*/=<>])/);
        if (c === '%') fallar(l, 'COBOL no usa el signo `%`. Un porcentaje se calcula multiplicando y dividiendo entre 100: `PRECIO * 19 / 100`.');
        if (!m) fallar(l, 'COBOL no entiende el signo `' + c + '` aquí.');
        fichas.push({ t: 'signo', v: m[1], l: l, pegado: i + m[1].length < linea.length && !/\s/.test(linea[i + m[1].length]) });
        i += m[1].length;
      }
    });
    // El fin queda en la última línea con algo escrito.
    fichas.push({ t: 'fin', v: '', l: fichas.length ? fichas[fichas.length - 1].l : 1 });
    return fichas;
  }

  // ---------- Imágenes (PIC) ----------

  function leerPic(f) {
    var v = f.v;
    var sinVeces = v.replace(/\(\d+\)/g, '');
    if (/[Z.,$*+\-B/]/.test(sinVeces) && !/[^9ZVSXA.,$*+\-B/CRD0]/.test(sinVeces)) return leerFormato(f);
    if (/[^9XAVS]/.test(sinVeces)) {
      fallar(f.l, 'No entiendo la imagen `' + v + '`. Usa `9(3)` para un número de 3 cifras o `X(10)` para un texto de 10 letras.');
    }
    var larga = '';
    var re = /([9XAVS])(?:\((\d+)\))?/g;
    var m;
    var usado = 0;
    while ((m = re.exec(v))) {
      if (m.index !== usado) fallar(f.l, 'No entiendo la imagen `' + v + '`. Los paréntesis van detrás de la letra, como en `9(3)`.');
      usado = re.lastIndex;
      var veces = m[2] === undefined ? 1 : parseInt(m[2], 10);
      if (veces < 1 || veces > MAX_TEXTO) fallar(f.l, 'El tamaño de `' + v + '` tiene que estar entre 1 y ' + MAX_TEXTO + '.');
      larga += m[1].repeat(veces);
    }
    if (usado !== v.length || !larga) fallar(f.l, 'No entiendo la imagen `' + v + '`. Los paréntesis van detrás de la letra, como en `9(3)`.');
    if (/^[XA]+$/.test(larga)) {
      if (larga.length > MAX_TEXTO) fallar(f.l, 'Aquí un texto puede tener como máximo ' + MAX_TEXTO + ' letras.');
      return { tipo: 'texto', largo: larga.length };
    }
    m = larga.match(/^(S?)(9*)(?:V(9*))?$/);
    var cifras = m ? m[2].length + (m[3] || '').length : 0;
    if (!m || !cifras) fallar(f.l, 'La imagen `' + v + '` mezcla cosas que no van juntas. Para números usa `9`; para texto, `X`.');
    if (cifras > MAX_DIGITOS) fallar(f.l, 'Aquí un número puede tener como máximo ' + MAX_DIGITOS + ' cifras.');
    return { tipo: 'numero', signo: !!m[1], enteros: m[2].length, decimales: (m[3] || '').length };
  }

  // La imagen de un dato para mostrar: ZZ9.99, $$$,$$9.99, ZZ9.99-, 99/99/9999…
  // Se guarda ya abierta, signo a signo, y cada uno dice qué hace: ver editar().
  function leerFormato(f) {
    var v = f.v;
    function no(porque) { fallar(f.l, 'No entiendo la imagen `' + v + '`. ' + porque); }
    if (/[XA]/.test(v)) no('Mezcla letras (`X`) con formato de números. Deja una de las dos cosas.');
    if (/S/.test(v)) no('Para enseñar el signo no se usa `S`: pon un `-` delante o al final, como en `ZZ9.99-`.');
    if (/V/.test(v)) no('En un dato para mostrar, los decimales van con un punto: `ZZ9.99`. La `V` es para los datos con los que se hacen cuentas.');
    if (/0/.test(v.replace(/\(\d+\)/g, ''))) no('Usa `Z` o `9` para cada cifra.');
    var larga = v.replace(/([9Z*$+\-B])\((\d+)\)/g, function (_, c, n) {
      if (+n < 1 || +n > MAX_DIGITOS) fallar(f.l, 'El tamaño de `' + v + '` tiene que estar entre 1 y ' + MAX_DIGITOS + '.');
      return c.repeat(+n);
    });
    if (/[()]/.test(larga)) no('Los paréntesis van detrás de `9` o de `Z`, como en `Z(4)9`.');
    if ((larga.match(/\./g) || []).length > 1) no('Solo puede llevar un punto, el de los decimales. Los miles se separan con coma.');
    var delante = (larga.match(/^([+-](?![+\-])|\$(?!\$))/) || [''])[0];
    var detras = (larga.match(/(CR|DB|[+-])$/) || [''])[0];
    if (/^(\+[+,.]+|-[-,.]+)$/.test(larga)) detras = ''; // «----»: es un solo signo que se mueve
    var cuerpo = larga.slice(delante.length, larga.length - detras.length);
    if (/^\$[+-]|^[+-]\$/.test(larga)) no('El signo y el `$` no van juntos delante. Pon el signo al final: `$ZZ9.99-`.');
    var partes = cuerpo.split('.');
    // Antes del punto: cifras que se borran si son ceros (Z, * o un $, + o - que se mueve) y luego nueves.
    var ent = partes[0].match(/^(Z[Z,B]*|\*[*,]*|\$[$,]+|\+[+,]+|-[-,]+)?((?:9[9,B/]*)?)$/);
    if (!ent || !(ent[1] || ent[2])) no('Las `Z` van delante y los `9` detrás, como en `ZZ9.99`.');
    var tapa = ent[1] ? ent[1][0] : '';
    var movil = /[$+\-]/.test(tapa);
    if ((/[+-]/.test(delante) && detras) || (movil && (delante || (tapa !== '$' && detras)))) no('Lleva dos signos que hacen lo mismo. Deja uno.');
    if (/[,B/]$/.test(partes[0]) || /[,B/]{2}/.test(partes[0])) no('La coma, el espacio (`B`) y la barra van entre dos cifras.');
    if (partes.length > 1) {
      if (!partes[1]) no('Detrás del punto faltan los decimales: `ZZ9.99`.');
      var iguales = tapa && !movil && !ent[2] && partes[1].split('').every(function (c) { return c === tapa; });
      if (!/^9+$/.test(partes[1]) && !iguales) no('Los decimales se escriben con `9`: `ZZ9.99`.');
    }
    if (movil && detras && cuerpo.indexOf('9') < 0) no('Termina la imagen con un `9`: `$$9-`.');
    var signos = (delante + cuerpo).split('');
    if (detras) signos.push(detras);
    var enteros = partes[0].replace(/[,B/]/g, '').length - (movil ? 1 : 0);
    var decimales = (partes[1] || '').length;
    if (enteros + decimales > MAX_DIGITOS) fallar(f.l, 'Aquí un número puede tener como máximo ' + MAX_DIGITOS + ' cifras.');
    return { tipo: 'formato', signos: signos, tapa: tapa, movil: movil, fijo: delante, detras: detras, enteros: enteros, decimales: decimales };
  }

  // Escribe unas cifras con su formato: 0001234 en ZZ,ZZ9.99 es « 12.34».
  // Igual que GnuCOBOL: el signo o el $ de delante ocupa el sitio de una cifra, y si ahí caía una que no
  // cabe («antes»), los ceros que siguen sí se ven. El + o - del final mira la cifra que va detrás («luego»).
  function editar(pic, cifras, negativo, antes, luego) {
    var sobra = (pic.fijo || pic.movil) && antes;
    var cero = !sobra && /^0*$/.test(cifras) && !(/[+-]/.test(pic.detras) && luego);
    var relleno = pic.tapa === '*' ? '*' : ' ';
    function signo(c) {
      if (c === 'CR' || c === 'DB') return menos ? c : '  ';
      return menos ? '-' : c === '+' ? '+' : ' ';
    }
    // Sin ningún 9, el cero no se escribe.
    if (cero && pic.signos.indexOf('9') < 0) {
      return pic.signos.map(function (c) { return c === '.' && relleno === '*' ? c : relleno.repeat(c.length); }).join('');
    }
    var menos = negativo && !cero;
    var tapando = !sobra;
    var usadas = 0;
    var primera = -1; // dónde empieza a verse el número: ahí se pega el signo que se mueve
    var sale = pic.signos.map(function (c, i) {
      var t;
      if (i === 0 && pic.fijo) return c === '$' ? c : signo(c);
      if (i === pic.signos.length - 1 && pic.detras) return signo(c);
      if (i === 0 && pic.movil) return relleno;
      if (c === '.') { tapando = false; t = c; } else if (c === ',') t = tapando ? relleno : c;
      else if (c === 'B') return ' ';
      else if (c === '/') t = c;
      else {
        t = cifras[usadas++];
        if (c === '9' || t !== '0') tapando = false;
        if (tapando) t = relleno;
      }
      if (!tapando && primera < 0) primera = i;
      return t;
    });
    if (pic.movil) sale[primera - 1] = pic.tapa === '$' ? '$' : signo(pic.tapa);
    return sale.join('');
  }

  // ---------- Números exactos: { v: BigInt, e: decimales } ----------

  var DIEZ = BigInt(10);
  function pot10(n) { return DIEZ ** BigInt(n); }
  function deTexto(s) {
    var neg = s[0] === '-';
    var p = s.replace(/^[+-]/, '').split('.');
    var v = BigInt((p[0] || '0') + (p[1] || ''));
    return { v: neg ? -v : v, e: (p[1] || '').length };
  }
  function alinear(a, b) {
    var e = Math.max(a.e, b.e);
    return [a.v * pot10(e - a.e), b.v * pot10(e - b.e), e];
  }
  function sumar(a, b) { var x = alinear(a, b); return { v: x[0] + x[1], e: x[2] }; }
  function restar(a, b) { var x = alinear(a, b); return { v: x[0] - x[1], e: x[2] }; }
  function multiplicar(a, b) { return { v: a.v * b.v, e: a.e + b.e }; }
  // Igual que GnuCOBOL: la división se corta tras muchas cifras, no se guarda como fracción.
  function dividir(a, b) {
    if (b.v === BigInt(0)) return null;
    if (a.v === BigInt(0)) return { v: BigInt(0), e: 0 };
    var e = a.e - b.e;
    var mas = 38 + (e < 0 ? -e : 0);
    return { v: a.v * pot10(mas) / b.v, e: e + mas };
  }
  function comparar(a, b) { var x = alinear(a, b); return x[0] < x[1] ? -1 : x[0] > x[1] ? 1 : 0; }
  function recortar(n, e, redondear) {
    if (n.e <= e) return n.v * pot10(e - n.e);
    var corte = pot10(n.e - e);
    var v = n.v;
    if (redondear) v += (v < 0 ? -corte : corte) / BigInt(2);
    return v / corte;
  }

  // ---------- Preparar el programa ----------

  function preparar(codigo) {
    if (codigo.length > MAX_CODIGO) fallar(1, 'El programa es demasiado largo para este editor.');
    var fichas = leer(codigo);
    var pos = 0;
    var datos = {};
    var orden = [];
    var condiciones = {}; // nombres de nivel 88: { de, valores, l }
    var archivos = {};    // NOMBRE: { nombre, externo, registro, l }
    var raices = [];      // los datos 01 y 77, en orden
    var ultimo = null;    // el último dato leído, para los niveles 88
    var tamano = 0;
    var pila = [];        // los grupos abiertos mientras se leen los datos
    var parrafos = {};   // NOMBRE: { nombre, l, lista }
    var llamadas = [];   // los PERFORM NOMBRE, para comprobar al final que el párrafo existe

    function ver(k) { return fichas[Math.min(pos + (k || 0), fichas.length - 1)]; }
    function tomar() { var f = ver(); if (pos < fichas.length - 1) pos++; return f; }
    function es(v, k) { var f = ver(k); return (f.t === 'palabra' || f.t === 'signo') && f.v === v && !f.pic; }
    function si(v) { if (es(v)) { tomar(); return true; } return false; }
    function anterior() { return fichas[Math.max(0, pos - 1)]; }
    function nombrar(f) {
      if (f.t === 'fin') return 'el final del programa';
      if (f.t === 'texto') return '"' + f.v + '"';
      return '`' + (f.original || f.v) + '`';
    }
    function punto(detras) {
      if (si('.')) return;
      fallar(anterior().l, 'Falta un punto (.) al final de `' + detras + '`.');
    }

    // --- IDENTIFICATION DIVISION ---
    if (ver().t === 'fin') fallar(1, 'El editor está vacío. Un programa COBOL empieza por `IDENTIFICATION DIVISION.`');
    if (!es('IDENTIFICATION') && !es('ID')) {
      var primera = ver();
      if (primera.t === 'palabra' && parecida(primera.v, ['IDENTIFICATION'])) {
        fallar(primera.l, 'Revisa cómo está escrito `' + primera.original + '`: la primera línea es `IDENTIFICATION DIVISION.`');
      }
      fallar(primera.l, 'Un programa COBOL empieza por `IDENTIFICATION DIVISION.`');
    }
    var cab = tomar();
    if (!si('DIVISION')) fallar(cab.l, 'Después de `' + cab.v + '` va la palabra `DIVISION` y un punto.');
    punto('IDENTIFICATION DIVISION');
    if (!si('PROGRAM-ID')) fallar(ver().l, 'Después de `IDENTIFICATION DIVISION.` va el nombre del programa: `PROGRAM-ID. SALUDO.`');
    punto('PROGRAM-ID');
    var nombre = tomar();
    if (nombre.t !== 'palabra' || (tiene(RESERVADAS, nombre.v) && !es('.'))) {
      fallar(anterior().l, 'Falta el nombre del programa después de `PROGRAM-ID.` Por ejemplo: `PROGRAM-ID. SALUDO.`');
    }
    if (tiene(RESERVADAS, nombre.v)) fallar(nombre.l, '`' + nombre.v + '` es una palabra que COBOL se guarda para él. Ponle otro nombre al programa.');
    punto(nombre.original);

    if (es('ENVIRONMENT')) leerEntorno();
    else if (es('INPUT-OUTPUT') || es('FILE-CONTROL') || es('SELECT')) fallar(ver().l, 'Los archivos se anuncian en `ENVIRONMENT DIVISION.`, dentro de `INPUT-OUTPUT SECTION.` y `FILE-CONTROL.`');

    function leerEntorno() {
      var l = tomar().l;
      if (!si('DIVISION')) fallar(l, 'Después de `ENVIRONMENT` va la palabra `DIVISION` y un punto.');
      punto('ENVIRONMENT DIVISION');
      if (es('CONFIGURATION')) fallar(ver().l, '`CONFIGURATION SECTION` no hace falta aquí. Quítala.');
      if (!es('INPUT-OUTPUT')) {
        if (es('FILE-CONTROL') || es('SELECT')) fallar(ver().l, 'Antes de `' + ver().v + '` va `INPUT-OUTPUT SECTION.`');
        return;
      }
      l = tomar().l;
      if (!si('SECTION')) fallar(l, 'Después de `INPUT-OUTPUT` va la palabra `SECTION` y un punto.');
      punto('INPUT-OUTPUT SECTION');
      if (!si('FILE-CONTROL')) fallar(ver().l, 'Después de `INPUT-OUTPUT SECTION.` va `FILE-CONTROL.`');
      punto('FILE-CONTROL');
      while (es('SELECT')) {
        l = tomar().l;
        var n = tomar();
        var ejemplo = 'SELECT VENTAS ASSIGN TO "ventas.txt" ORGANIZATION IS LINE SEQUENTIAL.';
        if (n.t !== 'palabra' || tiene(RESERVADAS, n.v)) fallar(l, 'Detrás de `SELECT` va el nombre que le das al archivo. Se escribe así: `' + ejemplo + '`');
        if (tiene(archivos, n.v)) fallar(n.l, 'Ya hay un archivo llamado `' + n.original + '`.');
        if (!si('ASSIGN')) fallar(anterior().l, 'Falta decir qué archivo es, con `ASSIGN TO` y su nombre entre comillas: `' + ejemplo + '`');
        si('TO');
        var ext = tomar();
        if (ext.t !== 'texto' || !ext.v) fallar(ext.l, 'El nombre del archivo va entre comillas: `ASSIGN TO "ventas.txt"`.');
        var linea = false;
        while (!es('.')) {
          if (si('ORGANIZATION')) { si('IS'); }
          if (es('LINE') && es('SEQUENTIAL', 1)) { tomar(); tomar(); linea = true; continue; }
          if (es('FILE') || es('STATUS')) fallar(ver().l, '`FILE STATUS` no se usa en este curso. Quítalo.');
          if (ver().t === 'fin' || es('DATA') || es('SELECT')) fallar(anterior().l, 'Falta un punto (.) al final del `SELECT` de `' + n.original + '`.');
          fallar(ver().l, 'No entiendo ' + nombrar(ver()) + ' en el `SELECT`. Se escribe así: `' + ejemplo + '`');
        }
        if (!linea) fallar(n.l, 'Falta `ORGANIZATION IS LINE SEQUENTIAL`: dice que el archivo tiene un registro en cada línea.');
        tomar();
        archivos[n.v] = { nombre: n.v, externo: ext.v, registro: null, l: n.l };
      }
      if (!Object.keys(archivos).length) fallar(anterior().l, 'Detrás de `FILE-CONTROL.` va un `SELECT` por cada archivo.');
    }

    // --- DATA DIVISION ---
    if (es('DATA')) {
      var dl = tomar().l;
      if (!si('DIVISION')) fallar(dl, 'Después de `DATA` va la palabra `DIVISION` y un punto.');
      punto('DATA DIVISION');
      if (es('FILE')) leerArchivos();
      else if (es('FD')) fallar(ver().l, 'Antes de `FD` va `FILE SECTION.`');
      if (es('WORKING-STORAGE')) {
        tomar();
        if (!si('SECTION')) fallar(anterior().l, 'Después de `WORKING-STORAGE` va la palabra `SECTION` y un punto.');
        punto('WORKING-STORAGE SECTION');
        while (ver().t === 'numero') leerDato();
        cerrarGrupos(0);
        if (es('FILE') || es('FD')) fallar(ver().l, '`FILE SECTION.` va antes de `WORKING-STORAGE SECTION.`');
      } else if (ver().t === 'numero') {
        fallar(ver().l, 'Antes de crear datos escribe `WORKING-STORAGE SECTION.`');
      }
    } else if (es('WORKING-STORAGE')) {
      fallar(ver().l, 'Antes de `WORKING-STORAGE SECTION.` va `DATA DIVISION.`');
    }

    Object.keys(archivos).forEach(function (n) {
      if (!archivos[n].registro) fallar(archivos[n].l, 'Al archivo `' + n + '` le falta su `FD ' + n + '.` en `FILE SECTION`, con un `01` debajo que diga cómo es cada línea.');
    });
    colocar();

    function leerArchivos() {
      var l = tomar().l;
      if (!si('SECTION')) fallar(l, 'Después de `FILE` va la palabra `SECTION` y un punto.');
      punto('FILE SECTION');
      while (es('FD')) {
        l = tomar().l;
        var n = tomar();
        if (n.t !== 'palabra' || !tiene(archivos, n.v)) fallar(n.l, 'El nombre que va detrás de `FD` tiene que ser el mismo del `SELECT`' + (Object.keys(archivos).length ? ': `' + Object.keys(archivos).join('` o `') + '`.' : ', en `FILE-CONTROL`.'));
        punto('FD ' + n.original);
        if (archivos[n.v].registro) fallar(l, 'El archivo `' + n.original + '` ya tiene su `FD`.');
        var antes = raices.length;
        while (ver().t === 'numero') leerDato();
        cerrarGrupos(0);
        if (raices.length === antes) fallar(l, 'Debajo de `FD ' + n.original + '.` va un `01` que dice cómo es cada línea del archivo.');
        if (raices.length > antes + 1) fallar(raices[antes + 1].l, 'Aquí cada archivo tiene un solo `01` debajo de su `FD`. ¿Es un dato del programa? Va en `WORKING-STORAGE SECTION`.');
        var raiz = raices[antes];
        raiz.archivo = n.v;
        archivos[n.v].registro = raiz.clave;
      }
    }

    // Al pasar a un nivel igual o menor, los grupos abiertos se cierran y se comprueba que estén completos.
    function cerrarGrupos(nivel) {
      while (pila.length && pila[pila.length - 1].nivel >= nivel) {
        var d = pila.pop();
        if (!d.pic && !d.hijos.length) {
          fallar(d.l, 'Al dato `' + d.nombre + '` le falta decir qué guarda, con `PIC`: `PIC 9(3)` para números o `PIC X(10)` para texto. Si es un grupo, le faltan sus datos debajo, con `05`.');
        }
      }
    }

    function leerDato() {
      var nivel = tomar();
      var numero = parseInt(nivel.v, 10);
      if (!/^\d\d?$/.test(nivel.v) || !((numero >= 1 && numero <= 49) || numero === 77 || numero === 88)) {
        fallar(nivel.l, 'Un dato no puede empezar por `' + nivel.v + '`. Empieza por `01`; los de dentro de un grupo, por `05`.');
      }
      var n = ver();
      var ejemplo = numero === 88 ? '88 ES-MAYOR VALUE 18 THRU 99.' : nivel.v + ' EDAD PIC 9(3).';
      if (n.t !== 'palabra' || n.pic) fallar(nivel.l, 'Después de `' + nivel.v + '` va el nombre del dato. Por ejemplo: `' + ejemplo + '`');
      var relleno = n.v === 'FILLER' || ((n.v === 'PIC' || n.v === 'PICTURE') && numero > 1 && numero < 50);
      if (!relleno && (n.v === 'PIC' || n.v === 'PICTURE')) fallar(nivel.l, 'Falta el nombre del dato entre `' + nivel.v + '` y `' + n.v + '`.');
      if (n.v !== 'PIC' && n.v !== 'PICTURE') tomar();
      if (!relleno && tiene(RESERVADAS, n.v)) fallar(n.l, '`' + n.original + '` es una palabra que COBOL se guarda para él. Elige otro nombre para el dato, por ejemplo `MI-' + n.v + '`.');
      if (numero === 88) return leerCondicion(n);
      cerrarGrupos(numero === 77 ? 0 : numero);
      var padre = pila.length ? pila[pila.length - 1] : null;
      if (numero > 1 && numero < 50) {
        if (!padre) fallar(nivel.l, 'El nivel `' + nivel.v + '` va dentro de un grupo. Antes hace falta un `01` sin `PIC`: `01 CLIENTE.`');
        if (padre.pic) fallar(padre.l, '`' + padre.nombre + '` tiene `PIC` y también datos dentro. Si es un grupo, quítale el `PIC`: su tamaño es la suma de lo de dentro.');
        if (padre.hijos.length && padre.hijos[0].nivel !== numero) {
          fallar(nivel.l, 'Los datos que están a la misma altura llevan el mismo número: aquí `' + (padre.hijos[0].nivel < 10 ? '0' : '') + padre.hijos[0].nivel + '`, y no `' + nivel.v + '`.');
        }
      }
      var d = { nombre: n.v, l: n.l, nivel: numero, padre: padre, hijos: [], pic: null, valor: null, veces: 0, redefine: null, condiciones: [] };
      if (relleno) d.nombre = 'FILLER';
      d.clave = d.nombre;
      if (relleno) d.clave = 'FILLER ' + n.l + '-' + pos;
      else if (tiene(condiciones, n.v)) fallar(n.l, 'Ya hay una condición llamada `' + n.original + '`. Cada una necesita un nombre distinto.');
      else if (tiene(datos, n.v)) {
        var otro = datos[n.v];
        if (padre && otro.padre === padre) fallar(n.l, 'Este grupo ya tiene un dato llamado `' + n.original + '`. Ponle otro nombre o, si solo es relleno y no lo vas a usar, llámalo `FILLER`.');
        if (!padre || !otro.padre) fallar(n.l, 'Ya hay un dato llamado `' + n.original + '`. Cada dato necesita un nombre distinto.');
        d.clave = n.v + ' OF ' + padre.nombre;
        if (tiene(datos, d.clave)) fallar(n.l, 'Ya hay un dato llamado `' + d.clave + '`. Cada dato necesita un nombre distinto.');
      }
      if (tiene(archivos, n.v)) fallar(n.l, '`' + n.original + '` ya es el nombre de un archivo. Ponle otro nombre al dato.');
      while (!es('.')) {
        var f = ver();
        if (f.t === 'palabra' && (f.v === 'PIC' || f.v === 'PICTURE') && !f.pic) {
          tomar(); si('IS');
          var p = tomar();
          if (!p.pic) fallar(f.l, 'Falta la imagen después de `PIC`. Por ejemplo: `PIC 9(3)` o `PIC X(10)`.');
          if (d.pic) fallar(f.l, 'El dato `' + n.original + '` tiene dos `PIC`. Deja uno.');
          d.pic = leerPic(p);
          d.imagen = p.v;
        } else if (es('VALUE') || es('VALUES')) {
          tomar(); si('IS');
          var v = literal();
          if (!v) fallar(f.l, 'Después de `VALUE` va el valor inicial: un número, o un texto entre comillas.');
          if (d.valor) fallar(f.l, 'El dato `' + n.original + '` tiene dos `VALUE`. Deja uno.');
          d.valor = v;
        } else if (es('OCCURS')) {
          tomar();
          var c = tomar();
          if (c.t !== 'numero' || !/^\d+$/.test(c.v) || +c.v < 1) fallar(f.l, 'Detrás de `OCCURS` va cuántas casillas tiene la tabla, y `TIMES`: `OCCURS 5 TIMES`.');
          if (+c.v > 5000) fallar(f.l, 'Aquí una tabla puede tener como máximo 5000 casillas.');
          si('TIMES');
          if (es('INDEXED') || es('DEPENDING') || es('ASCENDING') || es('DESCENDING')) fallar(ver().l, '`' + ver().v + '` no hace falta aquí. Para recorrer la tabla usa un dato normal, `PIC 99`.');
          if (numero === 1 || numero === 77) fallar(f.l, '`OCCURS` no puede ir en el nivel `' + nivel.v + '`. Crea un grupo `01` y pon la tabla dentro, con `05`.');
          d.veces = +c.v;
        } else if (es('REDEFINES')) {
          tomar();
          var r = tomar();
          var hermanos = padre ? padre.hijos : raices;
          var tapado = hermanos.length ? hermanos[hermanos.length - 1] : null;
          while (tapado && tapado.redefine) tapado = tapado.redefine;
          if (r.t !== 'palabra' || !tapado || tapado.nombre !== r.v) fallar(f.l, '`REDEFINES` mira de otra forma el dato que está **justo encima**, con el mismo número de nivel' + (tapado ? ': aquí, `' + tapado.nombre + '`.' : '.'));
          d.redefine = tapado;
        } else if (f.t === 'fin' || f.t === 'numero' || es('PROCEDURE')) {
          fallar(anterior().l, 'Falta un punto (.) al final de la línea del dato `' + d.nombre + '`.');
        } else if (es('=')) {
          fallar(f.l, 'Aquí no va `=`. El valor inicial se escribe con `VALUE`: `' + nivel.v + ' ' + n.v + ' PIC 9(3) VALUE 5.`');
        } else {
          var idea = f.t === 'palabra' ? parecida(f.v, ['PIC', 'VALUE', 'PICTURE', 'OCCURS', 'REDEFINES']) : '';
          fallar(f.l, 'No entiendo ' + nombrar(f) + ' en la línea del dato `' + d.nombre + '`.' + (idea ? ' ¿Querías escribir `' + idea + '`?' : ' Se escribe así: `' + nivel.v + ' ' + d.nombre + ' PIC 9(3) VALUE 5.`'));
        }
      }
      tomar();
      if (!d.pic && (numero === 77 || d.valor)) {
        fallar(n.l, 'Al dato `' + d.nombre + '` le falta decir qué guarda, con `PIC`: `PIC 9(3)` para números o `PIC X(10)` para texto.');
      }
      if (d.valor) {
        for (var q = d; q; q = q.padre) if (q.redefine) fallar(n.l, 'Aquí no va `VALUE`: estos datos miran los mismos sitios que `' + q.redefine.nombre + '`, y el valor ya está allí.');
        if (d.pic.tipo === 'formato') {
          fallar(n.l, '`' + n.original + '` es un dato para mostrar (`PIC ' + d.imagen + '`), así que aquí no lleva `VALUE`. Su valor se le copia después con `MOVE`. Si es para hacer cuentas, el punto se escribe con `V`: `9(3)V99`.');
        }
        if (d.pic.tipo === 'numero' && !d.pic.signo && d.valor.t === 'numero' && d.valor.v[0] === '-') {
          fallar(n.l, '`' + n.original + '` no guarda el signo (`PIC ' + d.imagen + '`), y su valor es negativo. Pon una `S` delante: `PIC S' + d.imagen + '`.');
        }
        if (d.pic.tipo === 'texto' && d.valor.t === 'numero') {
          fallar(n.l, '`' + d.nombre + '` guarda texto (`PIC ' + d.imagen + '`), así que su valor va entre comillas: `VALUE "' + d.valor.v + '"`.');
        }
        if (d.pic.tipo === 'numero' && (d.valor.t === 'texto' || d.valor.v === 'SPACE')) {
          fallar(n.l, '`' + d.nombre + '` guarda números (`PIC ' + d.imagen + '`), y le estás dando un texto. Para guardar texto usa `PIC X`; si es un número, quítale las comillas.');
        }
      }
      datos[d.clave] = d;
      if (!relleno) orden.push(d.clave);
      if (padre) padre.hijos.push(d); else raices.push(d);
      if (numero !== 77) pila.push(d);
      ultimo = d;
    }

    // 88 ES-ADULTO VALUE 18 THRU 99.
    function leerCondicion(n) {
      if (!ultimo) fallar(n.l, 'Un nivel `88` va justo debajo del dato al que se refiere.');
      if (ultimo.nombre === 'FILLER' || !ultimo.pic) fallar(n.l, 'Un nivel `88` va justo debajo de un dato con `PIC`, y `' + ultimo.nombre + '` no lo tiene.');
      if (tiene(datos, n.v) || tiene(condiciones, n.v)) fallar(n.l, 'Ya hay algo llamado `' + n.original + '`. Cada nombre se usa una sola vez.');
      if (es('PIC') || es('PICTURE')) fallar(n.l, 'Un nivel `88` no lleva `PIC`: no guarda nada, solo le pone nombre a un valor de `' + ultimo.nombre + '`.');
      if (!si('VALUE') && !si('VALUES')) fallar(n.l, 'Detrás de `88 ' + n.original + '` va `VALUE` y el valor: `88 ' + n.v + ' VALUE ' + (ultimo.pic.tipo === 'texto' ? '"S"' : '1') + '.`');
      si('IS'); si('ARE');
      var valores = [];
      while (!es('.')) {
        var f = ver();
        var a = literal();
        if (!a) {
          if (f.t === 'fin' || f.t === 'numero' || es('PROCEDURE')) fallar(anterior().l, 'Falta un punto (.) al final de la condición `' + n.original + '`.');
          fallar(f.l, 'No entiendo ' + nombrar(f) + ' en la condición `' + n.original + '`. Los valores se escriben seguidos: `VALUE 1 2 3`, o con `THRU`: `VALUE 1 THRU 5`.');
        }
        var b = null;
        if (es('THRU') || es('THROUGH')) {
          tomar();
          b = literal();
          if (!b) fallar(f.l, 'Detrás de `THRU` va el último valor: `VALUE 1 THRU 5`.');
        }
        [a, b].forEach(function (x) { if (x) mismoTipo(x, ultimo, n.l); });
        valores.push({ a: a, b: b });
      }
      if (!valores.length) fallar(n.l, 'A la condición `' + n.original + '` le falta su valor, detrás de `VALUE`.');
      tomar();
      condiciones[n.v] = { nombre: n.v, de: ultimo.clave, valores: valores, l: n.l };
    }
    function mismoTipo(x, d, l) {
      if (d.pic.tipo === 'texto' && x.t === 'numero') fallar(l, '`' + d.nombre + '` guarda texto, así que el valor va entre comillas: `"' + x.v + '"`.');
      if (d.pic.tipo === 'numero' && (x.t === 'texto' || x.v === 'SPACE')) fallar(l, '`' + d.nombre + '` guarda números, así que el valor va sin comillas.');
      if (d.pic.tipo === 'formato') fallar(l, '`' + d.nombre + '` es un dato para mostrar. Compara con el dato `PIC 9` de donde salió.');
    }

    // Reparte la memoria: cada dato empieza en un sitio (o) y ocupa «largo» bytes. En las tablas, «pasos» dice
    // cuánto hay que avanzar por cada casilla, y «topes» cuántas hay.
    function medir(d) {
      if (d.pic) {
        d.largo = d.pic.tipo === 'texto' ? d.pic.largo : d.pic.tipo === 'formato' ? d.pic.signos.join('').length : d.pic.enteros + d.pic.decimales;
      } else {
        d.largo = 0;
        d.hijos.forEach(function (h) { medir(h); if (!h.redefine) d.largo += h.largo * (h.veces || 1); });
        d.grupo = true;
        d.pic = { tipo: 'texto', largo: d.largo };
      }
      if (d.redefine && d.largo * (d.veces || 1) > d.redefine.largo * (d.redefine.veces || 1)) {
        fallar(d.l, '`' + d.nombre + '` ocupa ' + d.largo * (d.veces || 1) + ' letras y no cabe sobre `' + d.redefine.nombre + '`, que tiene ' + d.redefine.largo * (d.redefine.veces || 1) + '.');
      }
    }
    function colocar() {
      var total = 0;
      function poner(d, o, pasos, topes) {
        d.o = o;
        d.pasos = d.veces ? pasos.concat(d.largo) : pasos;
        d.topes = d.veces ? topes.concat(d.veces) : topes;
        var sitio = o;
        d.hijos.forEach(function (h) {
          poner(h, h.redefine ? h.redefine.o : sitio, d.pasos, d.topes);
          if (!h.redefine) sitio += h.largo * (h.veces || 1);
        });
      }
      raices.forEach(function (d) {
        medir(d);
        poner(d, d.redefine ? d.redefine.o : total, [], []);
        if (!d.redefine) total += d.largo;
        if (total > MAX_MEMORIA) fallar(d.l, 'Los datos ocupan demasiado para este editor.');
      });
      tamano = total;
    }

    // Un valor escrito tal cual: número (con signo), texto, o las palabras ZERO y SPACE.
    function literal() {
      var f = ver();
      if (f.t === 'numero' || f.t === 'texto') return tomar();
      if (f.t === 'signo' && (f.v === '-' || f.v === '+') && f.pegado && ver(1).t === 'numero') {
        tomar();
        var n = tomar();
        return { t: 'numero', v: f.v + n.v, l: f.l };
      }
      if (f.t === 'palabra' && !f.pic) {
        if (/^ZERO(E?S)?$/.test(f.v)) { tomar(); return { t: 'figura', v: 'ZERO', l: f.l }; }
        if (/^SPACES?$/.test(f.v)) { tomar(); return { t: 'figura', v: 'SPACE', l: f.l }; }
      }
      return null;
    }

    // Instrucciones hasta el punto.
    function frase() {
      if (es('.')) { tomar(); return []; }
      var lista = instrucciones();
      if (si('.')) return lista;
      var f = ver();
      if (f.t === 'fin') fallar(anterior().l, 'Falta un punto (.) al final de la última instrucción.');
      if (es('END-PERFORM')) fallar(f.l, 'Este `END-PERFORM` no cierra ningún ciclo. Suele pasar cuando hay un punto dentro del ciclo: el punto lo termina antes de tiempo. Déjalo solo detrás de `END-PERFORM`.');
      if (f.t === 'palabra' && /^END-/.test(f.v)) {
        fallar(f.l, 'Este `' + f.v + '` no cierra nada. Suele pasar cuando hay un punto antes: el punto ya terminó la instrucción.');
      }
      if (es('ELSE')) fallar(f.l, 'Este `ELSE` se quedó sin su `IF`. Revisa que no haya un punto antes: el punto termina el `IF` entero.');
      fallar(f.l, 'No esperaba ' + nombrar(f) + ' aquí.');
    }

    function instrucciones() {
      var lista = [];
      for (;;) {
        var f = ver();
        if (f.t === 'fin' || es('.') || es('ELSE') || es('NOT') || es('ON') || es('SIZE') || es('WHEN') || es('AT') || (f.t === 'palabra' && /^END-/.test(f.v))) return lista;
        lista.push(instruccion());
      }
    }

    function instruccion() {
      var f = tomar();
      if (f.t !== 'palabra') {
        var previa = fichas[pos - 2];
        if (f.t === 'texto' || f.t === 'numero') fallar(f.l, 'Aquí falta una instrucción antes de ' + nombrar(f) + '. Para mostrarlo se escribe `DISPLAY`.');
        fallar(f.l, 'No esperaba ' + nombrar(f) + ' después de ' + nombrar(previa) + '.');
      }
      var hacer = INSTRUCCION[f.v];
      if (hacer) return hacer(f);
      if (DESPUES.indexOf(f.v) >= 0) fallar(f.l, '`' + f.v + '` existe en COBOL, pero este editor todavía no la sabe ejecutar. En este nivel no te hace falta.');
      if (tiene(datos, f.v)) {
        if (es('=')) fallar(f.l, 'Para guardar un resultado en `' + f.original + '` se escribe `COMPUTE ' + f.v + ' = …`, o `MOVE` para copiar un valor.');
        fallar(f.l, '`' + f.original + '` es un dato, no una instrucción. ¿Qué quieres hacer con él: `DISPLAY`, `MOVE`, `ADD`…?');
      }
      if (f.v === 'ROUNDED') fallar(f.l, '`ROUNDED` va detrás del dato que recibe el resultado: `COMPUTE TOTAL ROUNDED = …`.');
      if (f.v === 'FOR' || f.v === 'WHILE' || f.v === 'LOOP') fallar(f.l, '`' + f.v + '` es de otros lenguajes. En COBOL los ciclos se escriben con `PERFORM`: `PERFORM 3 TIMES` o `PERFORM UNTIL …`.');
      if (f.v === 'PRINT') fallar(f.l, '`PRINT` es de otros lenguajes. En COBOL se escribe `DISPLAY`.');
      if (esParrafo(f.v)) fallar(f.l, '`' + f.original + '` es un párrafo. Para hacer lo que dice se escribe `PERFORM ' + f.v + '`.');
      var idea = parecida(f.v, VERBOS);
      fallar(f.l, 'No conozco la instrucción `' + (f.original || f.v) + '`.' + (idea ? ' ¿Querías escribir `' + idea + '`?' : ' Si es un texto, va entre comillas.'));
    }

    // ¿Hay más abajo una línea «NOMBRE.»? Sirve para reconocer un párrafo antes de llegar a él.
    function esParrafo(v) {
      return fichas.some(function (g, i) {
        return i > pos && g.t === 'palabra' && g.v === v && fichas[i - 1].v === '.' && fichas[i - 1].t === 'signo' && fichas[i + 1].v === '.' && fichas[i + 1].t === 'signo';
      });
    }
    function dato(f) {
      if (f.t === 'palabra' && tiene(datos, f.v)) {
        var d = datos[f.v];
        // NOMBRE OF CLIENTE: el mismo nombre en dos grupos.
        var iguales = orden.filter(function (k) { return datos[k].nombre === f.v; });
        if (es('OF') || es('IN')) {
          tomar();
          var g = tomar();
          iguales = iguales.filter(function (k) {
            for (var q = datos[k].padre; q; q = q.padre) if (q.nombre === g.v) return true;
            return false;
          });
          if (!iguales.length) fallar(f.l, 'No hay ningún `' + f.original + '` dentro de ' + nombrar(g) + '.');
        }
        if (iguales.length > 1) {
          fallar(f.l, 'Hay ' + iguales.length + ' datos llamados `' + f.original + '`. Di de qué grupo es: `' + f.v + ' OF ' + datos[iguales[0]].padre.nombre + '`.');
        }
        d = datos[iguales[0]];
        var x = { t: 'dato', v: d.clave, l: f.l };
        if (d.topes.length) x.sub = casillas(d, f);
        else if (es('(')) fallar(f.l, '`' + f.original + '` no es una tabla, así que no lleva paréntesis. Las tablas se crean con `OCCURS`.');
        return x;
      }
      if (f.t === 'palabra' && tiene(condiciones, f.v)) {
        fallar(f.l, '`' + f.original + '` es el nombre de una condición (nivel 88), no un dato. Se usa en un `IF` o en un `WHEN`; su dato es `' + datos[condiciones[f.v].de].nombre + '`.');
      }
      if (f.t === 'palabra' && tiene(archivos, f.v)) fallar(f.l, '`' + f.original + '` es un archivo. Los datos de cada línea están en `' + datos[archivos[f.v].registro].nombre + '`.');
      if (f.t === 'palabra' && !tiene(RESERVADAS, f.v)) {
        var idea = parecida(f.v, orden);
        fallar(f.l, 'No existe ningún dato llamado `' + f.original + '`.' + (idea ? ' ¿Querías escribir `' + idea + '`?' : ' Créalo en `WORKING-STORAGE SECTION`, o ponle comillas si es un texto.'));
      }
      return null;
    }
    // Las casillas de una tabla: NOTA(3), NOTA(I), NOTA(I + 1), CELDA(I, J).
    function casillas(d, f) {
      if (!si('(')) fallar(f.l, '`' + f.original + '` es una tabla con ' + d.topes[d.topes.length - 1] + ' casillas. Di cuál quieres entre paréntesis: `' + f.v + '(1)` o `' + f.v + '(I)`.');
      var sub = [];
      while (!es(')')) {
        var a = valorNumero('( )');
        if (a.t === 'dato' && datos[a.v].pic.decimales) fallar(a.l, 'El número de casilla no puede tener decimales, y `' + a.v + '` los tiene.');
        if (es('+') || es('-')) {
          var o = tomar();
          a = { t: 'cuenta', o: o.v, a: a, b: valorNumero('( )') };
        }
        if (es('*') || es('/')) fallar(ver().l, 'Entre los paréntesis de una tabla solo se puede sumar o restar. Haz antes la cuenta con `COMPUTE`.');
        sub.push(a);
        if (ver().t === 'fin' || es('.')) fallar(f.l, 'Falta cerrar el paréntesis de `' + f.original + '`.');
      }
      tomar();
      if (sub.length !== d.topes.length) {
        fallar(f.l, '`' + f.original + '` necesita ' + d.topes.length + (d.topes.length === 1 ? ' número' : ' números') + ' entre los paréntesis, y tiene ' + sub.length + '.');
      }
      return sub;
    }
    // Un valor: literal o dato. Devuelve null si lo que viene no es un valor.
    function valor() {
      var l = literal();
      if (l) return l;
      var f = ver();
      if (f.t !== 'palabra' || f.pic || tiene(RESERVADAS, f.v)) return null;
      return dato(tomar());
    }
    function valorNumero(verbo) {
      var v = valor();
      if (!v) fallar(anterior().l, 'Falta un número o un dato en la instrucción `' + verbo + '`, detrás de ' + nombrar(anterior()) + '.');
      exigirNumero(v, verbo);
      return v;
    }
    function exigirNumero(v, verbo, seGuarda) {
      if (v.t === 'dato' && datos[v.v].pic.tipo === 'formato') {
        if (seGuarda) return;
        fallar(v.l, '`' + v.v + '` es un dato para mostrar (`PIC ' + datos[v.v].imagen + '`), y con él no se hacen cuentas. Haz la cuenta con un dato `PIC 9` y copia el resultado con `MOVE`.');
      }
      if (v.t === 'texto') fallar(v.l, '`' + verbo + '` trabaja con números, y "' + v.v + '" es un texto. Escribe el número sin comillas.');
      if (v.t === 'figura' && v.v === 'SPACE') fallar(v.l, '`' + verbo + '` trabaja con números, y `SPACE` es un texto.');
      if (v.t === 'dato' && datos[v.v].grupo) fallar(v.l, '`' + v.v + '` es un grupo, y con un grupo no se hacen cuentas. Usa uno de los datos de dentro.');
      if (v.t === 'dato' && datos[v.v].pic.tipo === 'texto') {
        fallar(v.l, '`' + v.v + '` guarda texto (`PIC ' + datos[v.v].imagen + '`), y `' + verbo + '` necesita un número (`PIC 9`).');
      }
    }
    function destinoNumero(verbo) {
      var f = ver();
      var v = valor();
      if (!v && es('ROUNDED')) fallar(f.l, '`ROUNDED` va detrás del dato que recibe el resultado: `COMPUTE TOTAL ROUNDED = …`.');
      if (!v) fallar(anterior().l, 'Falta decir en qué dato se guarda el resultado de `' + verbo + '`, detrás de ' + nombrar(anterior()) + '.');
      if (v.t !== 'dato') fallar(f.l, 'El resultado de `' + verbo + '` se guarda en un dato, no en ' + nombrar(f) + '.');
      exigirNumero(v, verbo, true);
      v.redondear = si('ROUNDED');
      return v;
    }
    function destinos(verbo) {
      var lista = [destinoNumero(verbo)];
      while (hayValor()) lista.push(destinoNumero(verbo));
      return lista;
    }
    function hayValor() {
      var f = ver();
      if (f.t === 'numero' || f.t === 'texto') return true;
      if (f.t === 'signo') return (f.v === '-' || f.v === '+') && f.pegado && ver(1).t === 'numero';
      if (f.t !== 'palabra' || f.pic) return false;
      if (/^(ZERO(E?S)?|SPACES?)$/.test(f.v)) return true;
      // Una palabra desconocida seguida de un punto o de otro valor se trata como dato mal escrito.
      return !tiene(RESERVADAS, f.v);
    }
    // [ON SIZE ERROR …] [NOT ON SIZE ERROR …] [END-ADD]
    function final(o, verbo) {
      if ((es('ON') && es('SIZE', 1)) || es('SIZE')) {
        si('ON'); tomar();
        if (!si('ERROR')) fallar(anterior().l, 'Se escribe completo: `ON SIZE ERROR`.');
        o.noCabe = instrucciones();
        if (!o.noCabe.length) fallar(anterior().l, 'Detrás de `ON SIZE ERROR` va qué hacer si el resultado no cabe.');
      }
      if (es('NOT') && (es('SIZE', 1) || (es('ON', 1) && es('SIZE', 2)))) {
        tomar(); si('ON'); tomar();
        if (!si('ERROR')) fallar(anterior().l, 'Se escribe completo: `NOT ON SIZE ERROR`.');
        o.siCabe = instrucciones();
        if (!o.siCabe.length) fallar(anterior().l, 'Detrás de `NOT ON SIZE ERROR` va qué hacer si el resultado cabe.');
      }
      si('END-' + verbo);
      return o;
    }
    function falta(f, verbo, palabra, ejemplo) {
      fallar(anterior().l, 'En `' + verbo + '` falta la palabra `' + palabra + '`. Se escribe así: `' + ejemplo + '`.');
    }

    // --- Cuentas ---
    function expresion() {
      var a = termino();
      while (es('+') || es('-')) { var o = tomar().v; a = { t: 'cuenta', o: o, a: a, b: termino() }; }
      return a;
    }
    function termino() {
      var a = potencia();
      while (es('*') || es('/')) { var o = tomar().v; a = { t: 'cuenta', o: o, a: a, b: potencia() }; }
      return a;
    }
    function potencia() {
      var a = factor();
      if (es('**')) fallar(ver().l, 'Las potencias (`**`) se aprenden más adelante. Para multiplicar usa un solo `*`.');
      return a;
    }
    function factor() {
      var f = ver();
      if (es('-')) { tomar(); return { t: 'cuenta', o: '-', a: { t: 'numero', v: '0' }, b: factor() }; }
      if (es('+')) { tomar(); return factor(); }
      if (es('(')) {
        tomar();
        var e = expresion();
        if (!si(')')) fallar(anterior().l, 'Falta cerrar un paréntesis: `)`.');
        return e;
      }
      var v = valor();
      if (!v) {
        if (f.t === 'signo' && f.v !== '.') fallar(f.l, 'No esperaba `' + f.v + '` aquí. Revisa la cuenta.');
        fallar(anterior().l, 'A la cuenta le falta un número o un dato detrás de ' + nombrar(anterior()) + '.');
      }
      return v;
    }
    function revisarCuenta(x, verbo) {
      if (x.t === 'cuenta') { revisarCuenta(x.a, verbo); revisarCuenta(x.b, verbo); } else exigirNumero(x, verbo);
      return x;
    }

    // Un WHEN de EVALUATE dato: WHEN 1, WHEN 1 THRU 5, WHEN "A".
    function caso(sujeto, l) {
      var f = ver();
      var ts = tipoDe(sujeto);
      function uno() {
        if (f.t === 'signo' && /^(=|<|>|<=|>=|<>)$/.test(f.v)) fallar(f.l, 'En este `WHEN` va solo el valor, sin `' + f.v + '`. Para escribir condiciones, empieza con `EVALUATE TRUE`.');
        if (f.t === 'palabra' && tiene(condiciones, f.v)) fallar(f.l, 'Las condiciones con nombre van con `EVALUATE TRUE`.');
        if (es('.') || es('WHEN') || ver().t === 'fin') fallar(l, 'Detrás de `WHEN` va el valor de ese caso.');
        var x = expresion();
        var t = tipoDe(x);
        if (t !== ts && t !== 'cero' && ts !== 'cero') fallar(l, 'El `WHEN` compara un texto con un número. Los números van sin comillas y los textos con comillas.');
        if (t === 'numero') revisarCuenta(x, 'WHEN');
        if (ver().t === 'signo' && /^(=|<|>|<=|>=|<>)$/.test(ver().v)) fallar(ver().l, 'En este `WHEN` va solo el valor, porque el dato ya está detrás de `EVALUATE`. Para escribir condiciones, empieza con `EVALUATE TRUE`.');
        return x;
      }
      var a = uno();
      function una(r, b) { return { t: 'compara', l: l, a: sujeto, r: r, b: b, no: false, texto: ts === 'texto' }; }
      if (es('THRU') || es('THROUGH')) { tomar(); f = ver(); return { t: 'y', a: una('>=', a), b: una('<=', uno()) }; }
      if (es('OR')) fallar(ver().l, 'Para que dos valores hagan lo mismo, escribe dos `WHEN` seguidos.');
      return una('=', a);
    }

    // --- Condiciones ---
    function condicion() {
      var a = condicionY();
      while (es('OR')) { tomar(); a = { t: 'o', a: a, b: condicionY() }; }
      return a;
    }
    function condicionY() {
      var a = condicionNo();
      while (es('AND')) { tomar(); a = { t: 'y', a: a, b: condicionNo() }; }
      return a;
    }
    function condicionNo() {
      if (es('NOT')) {
        var ln = tomar().l;
        var c0 = condicionNo();
        if (c0.no || c0.t === 'no') fallar(ln, 'Hay dos `NOT` en la misma comparación. Deja uno, o dale la vuelta al signo.');
        return { t: 'no', a: c0 };
      }
      if (es('(')) {
        // Puede abrir una condición o una cuenta: se prueba primero como condición.
        var antes = pos;
        try {
          tomar();
          var c = condicion();
          if (si(')') && !/^(=|<|>|<=|>=|<>|\+|-|\*|\/)$/.test(ver().v)) return c;
        } catch (e) { if (!(e instanceof Fallo)) throw e; }
        pos = antes;
      }
      return comparacion();
    }
    // Un nombre de nivel 88 se cambia por sus comparaciones.
    function conNombre(f) {
      var c = condiciones[f.v];
      var d = datos[c.de];
      var x = { t: 'dato', v: c.de, l: f.l };
      if (d.topes.length) x.sub = casillas(d, f);
      var texto = d.pic.tipo === 'texto';
      function una(r, b) { return { t: 'compara', l: f.l, a: x, r: r, b: b, no: false, texto: texto }; }
      return c.valores.map(function (v) {
        return v.b ? { t: 'y', a: una('>=', v.a), b: una('<=', v.b) } : una('=', v.a);
      }).reduce(function (a, b) { return { t: 'o', a: a, b: b }; });
    }
    function comparacion() {
      var l = ver().l;
      if (ver().t === 'palabra' && tiene(condiciones, ver().v)) {
        var nombrada = conNombre(tomar());
        if (es('=') || es('IS')) fallar(l, 'Una condición con nombre ya es una pregunta completa: se escribe sola, sin `=`.');
        return nombrada;
      }
      var a = expresion();
      si('IS');
      var no = si('NOT');
      var r = null;
      var f = ver();
      if (es('NUMERIC')) {
        tomar();
        if (a.t !== 'dato') fallar(l, '`IS NUMERIC` pregunta por un dato: `IF CODIGO IS NUMERIC`.');
        return { t: 'clase', l: l, a: a, no: no };
      }
      if (es('POSITIVE') || es('NEGATIVE') || es('ALPHABETIC')) {
        fallar(f.l, 'La pregunta `' + f.v + '` no se usa en este curso. Compara con `=`, `<`, `>`, `<=` o `>=`.');
      }
      if (si('=')) {
        if (es('=')) fallar(f.l, 'En COBOL se compara con un solo `=`.');
        if (es('>') || es('<')) fallar(f.l, 'Ese signo se escribe al revés: `' + ver().v + '=`.');
        r = '=';
      } else if (es('>') || es('<') || es('>=') || es('<=') || es('<>')) {
        r = tomar().v;
      } else if (si('EQUAL') || si('EQUALS')) {
        si('TO'); r = '=';
      } else if (es('GREATER') || es('LESS')) {
        r = tomar().v === 'GREATER' ? '>' : '<';
        si('THAN');
        if (es('OR') && es('EQUAL', 1)) { tomar(); tomar(); si('TO'); r += '='; }
      }
      if (!r) {
        var parte = a.t === 'dato' || a.t === 'numero' || a.t === 'texto' ? ' ' + nombrar(a) : '';
        fallar(l, 'La condición está incompleta: di con qué se compara' + parte + '. Por ejemplo: `IF EDAD >= 18`. Si hay `AND` u `OR`, escribe la comparación entera en cada lado.');
      }
      var b = expresion();
      var ta = tipoDe(a), tb = tipoDe(b);
      [a, b].forEach(function (x) {
        if (tipoDe(x) === 'formato') fallar(l, '`' + x.v + '` es un dato para mostrar (`PIC ' + datos[x.v].imagen + '`). Para comparar usa el dato `PIC 9` de donde salió.');
      });
      if (ta !== tb && ta !== 'cero' && tb !== 'cero') {
        fallar(l, 'Estás comparando un texto con un número. Los números van sin comillas y los textos con comillas.');
      }
      if (ta === 'numero') revisarCuenta(a, 'IF');
      if (tb === 'numero') revisarCuenta(b, 'IF');
      return { t: 'compara', l: l, a: a, r: r, b: b, no: no, texto: ta === 'texto' || tb === 'texto' };
    }
    function tipoDe(x) {
      if (x.t === 'dato') return datos[x.v].pic.tipo;
      if (x.t === 'figura') return x.v === 'ZERO' ? 'cero' : 'texto';
      return x.t === 'texto' ? 'texto' : 'numero';
    }

    // --- PERFORM ---
    // Lo que manda en la repetición: n TIMES | UNTIL condición | VARYING dato FROM a BY b UNTIL condición.
    function repeticion(f) {
      var o = {};
      if (es('WITH') || es('TEST')) {
        si('WITH');
        if (!si('TEST') || !(es('BEFORE') || es('AFTER'))) fallar(f.l, 'Se escribe completo: `PERFORM WITH TEST AFTER UNTIL …`.');
        o.despues = tomar().v === 'AFTER';
        if (!es('UNTIL') && !es('VARYING')) fallar(f.l, 'Después de `WITH TEST` va `UNTIL` con la condición para parar.');
      }
      if (es('VARYING')) {
        var lv = tomar().l;
        var c = ver();
        var d = valor();
        if (!d || d.t !== 'dato') fallar(lv, 'Detrás de `VARYING` va el dato que cuenta. Por ejemplo: `VARYING I FROM 1 BY 1 UNTIL I > 5`.');
        if (datos[d.v].pic.tipo !== 'numero') fallar(c.l, '`' + d.v + '` no puede contar: hace falta un dato numérico, con `PIC 9`.');
        o.cuenta = d;
        if (!si('FROM')) falta(f, 'PERFORM', 'FROM', 'VARYING I FROM 1 BY 1 UNTIL I > 5');
        o.desde = valorNumero('FROM');
        o.paso = si('BY') ? valorNumero('BY') : { t: 'numero', v: '1' };
        if (o.paso.t === 'numero' && !/[1-9]/.test(o.paso.v)) fallar(o.paso.l, 'Con `BY 0` el contador no avanza y el ciclo no termina nunca.');
        if (es('AFTER')) fallar(ver().l, '`AFTER` mete un ciclo dentro de otro. Aquí escribe un `PERFORM` dentro del otro.');
        if (!es('UNTIL')) falta(f, 'PERFORM', 'UNTIL', 'VARYING I FROM 1 BY 1 UNTIL I > 5');
      }
      if (es('UNTIL')) {
        var lu = tomar().l;
        if (es('.') || ver().t === 'fin') fallar(lu, 'Detrás de `UNTIL` va la condición para parar. Por ejemplo: `UNTIL TOTAL > 100`.');
        o.hasta = condicion();
        return o;
      }
      if (es('WHILE')) fallar(ver().l, 'COBOL no tiene `WHILE`. Se escribe al revés, diciendo cuándo parar: `PERFORM UNTIL …`.');
      if (hayValor() && es('TIMES', ver().t === 'signo' ? 2 : 1)) {
        o.veces = valorNumero('TIMES');
        if (o.veces.t === 'numero' && /[.-]/.test(o.veces.v)) fallar(f.l, 'Las veces que se repite tienen que ser un número entero y positivo.');
        if (o.veces.t === 'dato' && datos[o.veces.v].pic.decimales) fallar(f.l, '`' + o.veces.v + '` tiene decimales, y no se puede repetir algo un número de veces con decimales.');
        tomar();
        return o;
      }
      return null;
    }
    function repetir(f) {
      var o = { t: 'repetir', l: f.l };
      var g = ver();
      var r = repeticion(f);
      // PERFORM NOMBRE [cuántas veces]: hace un párrafo.
      if (!r && g.t === 'palabra' && !g.pic && !tiene(RESERVADAS, g.v) && !/^END-/.test(g.v)) {
        tomar();
        o.parrafo = g.v;
        llamadas.push(g);
        if (es('THRU') || es('THROUGH')) fallar(ver().l, '`' + ver().v + '` une varios párrafos y confunde a quien lee. Haz un `PERFORM` por cada párrafo.');
        r = repeticion(f);
        if (hayValor() && !r) fallar(ver().l, 'No esperaba ' + nombrar(ver()) + ' detrás del párrafo `' + g.original + '`. Para repetirlo se escribe `PERFORM ' + g.v + ' 3 TIMES`.');
        o.como = r || {};
        o.unaVez = !r;
        return o;
      }
      if (!r) {
        if (es('.') || g.t === 'fin') fallar(f.l, 'Falta decir qué hace `PERFORM`: repetir algo (`PERFORM 3 TIMES … END-PERFORM`) o hacer un párrafo (`PERFORM SALUDAR`).');
        if (hayValor()) fallar(f.l, 'Detrás del número va la palabra `TIMES`: `PERFORM 3 TIMES`.');
        r = {};
        o.unaVez = true;
      }
      o.como = r;
      o.lista = instrucciones();
      if (!si('END-PERFORM')) {
        if (es('.')) fallar(ver().l, 'Al ciclo que empieza en la línea ' + f.l + ' le falta su `END-PERFORM`. Si lo tiene más abajo, quita los puntos de dentro: este punto lo corta antes de tiempo.');
        fallar(anterior().l, 'Al ciclo que empieza en la línea ' + f.l + ' le falta su `END-PERFORM`.');
      }
      if (!o.lista.length) fallar(f.l, 'El ciclo está vacío. Escribe qué se repite entre `PERFORM` y `END-PERFORM`.');
      return o;
    }

    // --- Instrucciones ---
    function archivo(f, verbo) {
      var n = tomar();
      if (n.t === 'palabra' && tiene(archivos, n.v)) return archivos[n.v];
      var lista = Object.keys(archivos);
      if (!lista.length) fallar(f.l, 'Este programa no tiene archivos. Se anuncian con `SELECT` en `ENVIRONMENT DIVISION`.');
      if (n.t === 'palabra' && tiene(datos, n.v)) fallar(f.l, '`' + verbo + '` usa el nombre del archivo, no el de un dato. Aquí el archivo se llama `' + lista[0] + '`.');
      fallar(f.l, 'Detrás de `' + verbo + '` va el nombre de un archivo: `' + lista.join('` o `') + '`.');
    }
    var INSTRUCCION = {
      PERFORM: repetir,
      EVALUATE: function (f) {
        var o = { t: 'evaluar', l: f.l, ramas: [], otro: null };
        var sujeto = null;
        if (!si('TRUE')) {
          if (es('FALSE')) fallar(f.l, 'Aquí se usa `EVALUATE TRUE`: se hace la primera línea `WHEN` que se cumple.');
          if (es('WHEN') || es('.')) fallar(f.l, 'Falta decir qué se mira: `EVALUATE OPCION`, o `EVALUATE TRUE` para escribir una condición en cada `WHEN`.');
          sujeto = expresion();
          if (tipoDe(sujeto) === 'numero') revisarCuenta(sujeto, 'EVALUATE');
          if (tipoDe(sujeto) === 'formato') fallar(f.l, '`' + sujeto.v + '` es un dato para mostrar. Usa el dato `PIC 9` de donde salió.');
          if (/^(=|<|>|<=|>=)$/.test(ver().v) && ver().t === 'signo') fallar(f.l, 'Detrás de `EVALUATE` va solo el dato. La comparación la hace cada `WHEN`. Para escribir condiciones usa `EVALUATE TRUE`.');
        }
        if (es('ALSO')) fallar(ver().l, '`ALSO` mira dos cosas a la vez. Aquí usa `EVALUATE TRUE` y condiciones con `AND`.');
        if (es('.')) fallar(ver().l, 'Detrás de `EVALUATE ' + (sujeto ? sujeto.v || '…' : 'TRUE') + '` no va punto. El punto va al final, detrás de `END-EVALUATE`.');
        if (!es('WHEN')) fallar(ver().l, 'Detrás de `EVALUATE` van los casos, cada uno con su `WHEN`.');
        while (es('WHEN')) {
          var lw = ver().l;
          var pregunta = null;
          var otro = false;
          // Varios WHEN seguidos comparten lo que hay debajo.
          while (si('WHEN')) {
            if (si('OTHER')) { otro = true; continue; }
            var c = sujeto ? caso(sujeto, lw) : condicion();
            pregunta = pregunta ? { t: 'o', a: pregunta, b: c } : c;
          }
          if (o.otro) fallar(lw, '`WHEN OTHER` recoge todo lo que queda, así que va el último.');
          var lista = instrucciones();
          if (!lista.length) fallar(lw, 'Falta decir qué se hace en este `WHEN`. Si no hay que hacer nada, escribe `CONTINUE`.');
          if (otro) o.otro = lista; else o.ramas.push({ c: pregunta, lista: lista });
        }
        if (!si('END-EVALUATE') && !es('.')) fallar(anterior().l, 'Al `EVALUATE` de la línea ' + f.l + ' le falta su `END-EVALUATE`.');
        return o;
      },
      SET: function (f) {
        var n = tomar();
        if (n.t !== 'palabra' || !tiene(condiciones, n.v)) fallar(f.l, '`SET` enciende una condición de nivel 88: `SET ACTIVO TO TRUE`. Para guardar un valor en un dato usa `MOVE`.');
        var c = condiciones[n.v];
        var d = { t: 'dato', v: c.de, l: n.l };
        if (datos[c.de].topes.length) d.sub = casillas(datos[c.de], n);
        if (!si('TO') || !si('TRUE')) fallar(f.l, 'Se escribe completo: `SET ' + n.v + ' TO TRUE`.');
        return { t: 'mover', de: c.valores[0].a, a: [d], l: f.l };
      },
      INITIALIZE: function (f) {
        var a = [];
        while (hayValor()) {
          var d = valor();
          if (d.t !== 'dato') fallar(f.l, 'Detrás de `INITIALIZE` va el nombre de un dato o de un grupo.');
          a.push(d);
        }
        if (!a.length) fallar(f.l, 'Falta decir qué se pone a cero: `INITIALIZE CLIENTE`.');
        if (es('REPLACING')) fallar(ver().l, '`REPLACING` no se usa en este curso. Usa `INITIALIZE` y después `MOVE`.');
        return { t: 'limpiar', a: a, l: f.l };
      },
      OPEN: function (f) {
        var o = { t: 'abrir', l: f.l, lista: [] };
        if (!es('INPUT') && !es('OUTPUT') && !es('EXTEND')) fallar(f.l, 'Di para qué se abre: `OPEN INPUT` para leer, `OPEN OUTPUT` para escribir uno nuevo.');
        while (es('INPUT') || es('OUTPUT') || es('EXTEND')) {
          var modo = tomar().v;
          var antes = o.lista.length;
          while (ver().t === 'palabra' && (tiene(archivos, ver().v) || (!tiene(RESERVADAS, ver().v) && antes === o.lista.length))) o.lista.push({ modo: modo, a: archivo(f, 'OPEN ' + modo) });
          if (o.lista.length === antes) fallar(f.l, 'Detrás de `OPEN ' + modo + '` va el nombre del archivo.');
        }
        return o;
      },
      CLOSE: function (f) {
        var o = { t: 'cerrar', l: f.l, lista: [archivo(f, 'CLOSE')] };
        while (ver().t === 'palabra' && tiene(archivos, ver().v)) o.lista.push(archivo(f, 'CLOSE'));
        return o;
      },
      READ: function (f) {
        var o = { t: 'leer', l: f.l, a: archivo(f, 'READ') };
        si('NEXT'); si('RECORD');
        if (si('INTO')) {
          o.en = valor();
          if (!o.en || o.en.t !== 'dato') fallar(f.l, 'Detrás de `INTO` va el dato donde se copia la línea leída.');
        }
        if (es('AT') || es('END')) {
          si('AT');
          if (!si('END')) fallar(anterior().l, 'Se escribe completo: `AT END`.');
          o.fin = instrucciones();
          if (!o.fin.length) fallar(anterior().l, 'Detrás de `AT END` va qué hacer cuando ya no quedan líneas.');
        }
        if (es('NOT')) {
          tomar(); si('AT');
          if (!si('END')) fallar(anterior().l, 'Se escribe completo: `NOT AT END`.');
          o.hay = instrucciones();
          if (!o.hay.length) fallar(anterior().l, 'Detrás de `NOT AT END` va qué hacer con la línea leída.');
        }
        if (!o.fin) fallar(f.l, 'Al `READ` le falta `AT END`: qué hacer cuando el archivo se acaba. Por ejemplo: `READ ' + o.a.nombre + ' AT END MOVE "S" TO FIN END-READ`.');
        if (!si('END-READ') && !es('.')) fallar(anterior().l, 'Al `READ` de la línea ' + f.l + ' le falta su `END-READ`.');
        return o;
      },
      WRITE: function (f) {
        var n = ver();
        if (n.t === 'palabra' && tiene(archivos, n.v)) fallar(f.l, '`READ` usa el nombre del archivo, pero `WRITE` usa el de su línea: `WRITE ' + datos[archivos[n.v].registro].nombre + '`.');
        var d = valor();
        if (!d || d.t !== 'dato' || !datos[d.v].archivo) fallar(f.l, 'Detrás de `WRITE` va el `01` que está debajo del `FD` del archivo.');
        var o = { t: 'escribir', l: f.l, a: archivos[datos[d.v].archivo], d: d };
        if (si('FROM')) {
          o.de = valor();
          if (!o.de) fallar(f.l, 'Detrás de `FROM` va el dato o el texto que se escribe.');
        }
        if (es('AFTER') || es('BEFORE')) fallar(ver().l, '`' + ver().v + ' ADVANCING` era para mover el papel de la impresora. Aquí cada `WRITE` escribe una línea.');
        si('END-WRITE');
        return o;
      },
      DISPLAY: function (f) {
        var partes = [];
        while (hayValor()) partes.push(valor());
        if (!partes.length) fallar(f.l, 'Falta decir qué muestra `DISPLAY`: un texto entre comillas o el nombre de un dato.');
        var sigue = ver();
        if (es('+') || es('(') || es('=')) fallar(sigue.l, 'En `DISPLAY` no van cuentas ni `' + sigue.v + '`. Para mostrar varias cosas, sepáralas con un espacio.');
        var o = { t: 'mostrar', partes: partes, l: f.l, seguido: false };
        if (es('UPON')) fallar(sigue.l, '`UPON` no hace falta aquí: `DISPLAY` ya escribe en la pantalla.');
        if ((es('WITH') && es('NO', 1)) || es('NO')) {
          si('WITH'); tomar();
          if (!si('ADVANCING')) fallar(anterior().l, 'Se escribe completo: `WITH NO ADVANCING`.');
          o.seguido = true;
        }
        si('END-DISPLAY');
        return o;
      },
      MOVE: function (f) {
        var de = valor();
        if (!de) fallar(f.l, 'Falta decir qué se copia. Se escribe así: `MOVE 5 TO EDAD`.');
        if (!si('TO')) falta(f, 'MOVE', 'TO', 'MOVE 5 TO EDAD');
        var a = [];
        do {
          var g = ver();
          var d = valor();
          if (!d) fallar(anterior().l, 'Falta decir a qué dato se copia, detrás de `TO`.');
          if (d.t !== 'dato') fallar(g.l, '`MOVE` copia hacia un dato, y ' + nombrar(g) + ' no lo es. El orden es: `MOVE valor TO dato`.');
          revisarMove(de, d);
          a.push(d);
        } while (hayValor());
        return { t: 'mover', de: de, a: a, l: f.l };
      },
      ADD: function (f) {
        var de = [valorNumero('ADD')];
        while (hayValor()) de.push(valorNumero('ADD'));
        var o = { t: 'sumar', de: de, l: f.l };
        if (si('TO')) {
          o.a = destinosO('ADD');
        } else if (!es('GIVING')) falta(f, 'ADD', 'TO', 'ADD 5 TO TOTAL');
        if (si('GIVING')) { if (o.a) { o.de = o.de.concat(o.a); } o.a = destinos('ADD'); o.dando = true; } else soloDatos(o.a, 'ADD');
        return final(o, 'ADD');
      },
      SUBTRACT: function (f) {
        var de = [valorNumero('SUBTRACT')];
        while (hayValor()) de.push(valorNumero('SUBTRACT'));
        if (!si('FROM')) falta(f, 'SUBTRACT', 'FROM', 'SUBTRACT 5 FROM TOTAL');
        var o = { t: 'restar', de: de, a: destinosO('SUBTRACT'), l: f.l };
        if (si('GIVING')) { o.desde = o.a[0]; if (o.a.length > 1) fallar(f.l, 'Con `GIVING` solo se resta de un valor.'); o.a = destinos('SUBTRACT'); } else soloDatos(o.a, 'SUBTRACT');
        return final(o, 'SUBTRACT');
      },
      MULTIPLY: function (f) {
        var x = valorNumero('MULTIPLY');
        if (!si('BY')) falta(f, 'MULTIPLY', 'BY', 'MULTIPLY 2 BY TOTAL');
        var o = { t: 'multiplicar', x: x, a: destinosO('MULTIPLY'), l: f.l };
        if (si('GIVING')) { o.y = o.a[0]; if (o.a.length > 1) fallar(f.l, 'Con `GIVING` solo se multiplica por un valor.'); o.a = destinos('MULTIPLY'); } else soloDatos(o.a, 'MULTIPLY');
        return final(o, 'MULTIPLY');
      },
      DIVIDE: function (f) {
        var x = valorNumero('DIVIDE');
        var o = { t: 'dividir', l: f.l };
        if (si('INTO')) {
          o.entre = x;
          o.a = destinosO('DIVIDE');
          if (si('GIVING')) { o.que = o.a[0]; if (o.a.length > 1) fallar(f.l, 'Con `GIVING` solo se divide un valor.'); o.a = destinos('DIVIDE'); } else soloDatos(o.a, 'DIVIDE');
        } else if (si('BY')) {
          o.que = x;
          o.entre = valorNumero('DIVIDE');
          if (!si('GIVING')) falta(f, 'DIVIDE', 'GIVING', 'DIVIDE 10 BY 3 GIVING PARTE');
          o.a = destinos('DIVIDE');
        } else falta(f, 'DIVIDE', 'BY', 'DIVIDE 10 BY 3 GIVING PARTE');
        if (es('REMAINDER')) fallar(ver().l, '`REMAINDER` (el resto de una división) se aprende más adelante.');
        return final(o, 'DIVIDE');
      },
      COMPUTE: function (f) {
        var a = destinos('COMPUTE');
        if (!si('=') && !si('EQUAL')) falta(f, 'COMPUTE', '=', 'COMPUTE TOTAL = PRECIO * 2');
        return final({ t: 'calcular', a: a, cuenta: revisarCuenta(expresion(), 'COMPUTE'), l: f.l }, 'COMPUTE');
      },
      IF: function (f) {
        if (es('.') || ver().t === 'fin') fallar(f.l, 'Falta la condición del `IF`. Por ejemplo: `IF EDAD >= 18`.');
        var o = { t: 'si', c: condicion(), l: f.l };
        si('THEN');
        if (si('NEXT')) fallar(f.l, '`NEXT SENTENCE` es una forma antigua. Usa `CONTINUE`.');
        o.entonces = instrucciones();
        if (!o.entonces.length) fallar(anterior().l, 'Falta decir qué se hace cuando la condición del `IF` se cumple.');
        if (si('ELSE')) {
          o.sino = instrucciones();
          if (!o.sino.length) fallar(anterior().l, 'Falta decir qué se hace en el `ELSE`.');
        }
        si('END-IF');
        return o;
      },
      CONTINUE: function (f) { return { t: 'nada', l: f.l }; },
      GOBACK: function (f) { return { t: 'parar', l: f.l }; },
      STOP: function (f) {
        if (!si('RUN')) fallar(f.l, 'Para terminar el programa se escribe `STOP RUN.`');
        return { t: 'parar', l: f.l };
      }
    };
    // Destinos que, si luego viene GIVING, pueden ser también un número escrito.
    function destinosO(verbo) {
      var lista = [];
      do {
        var v = valorNumero(verbo);
        if (v.t === 'dato') v.redondear = si('ROUNDED');
        lista.push(v);
      } while (hayValor());
      return lista;
    }
    function soloDatos(lista, verbo) {
      lista.forEach(function (v) {
        if (v.t !== 'dato') {
          fallar(v.l, 'El resultado de `' + verbo + '` se guarda en un dato, no en el número `' + v.v + '`. ' +
            (verbo === 'MULTIPLY' ? 'El dato que cambia va detrás de `BY`.' : 'Revisa el orden.'));
        }
      });
    }
    function revisarMove(de, d) {
      var p = datos[d.v].pic;
      var q = de.t === 'dato' ? datos[de.v].pic : null;
      if (q && q.tipo === 'formato' && p.tipo !== 'texto') {
        fallar(de.l, '`' + de.v + '` es un dato para mostrar (`PIC ' + datos[de.v].imagen + '`). Copia el número desde el dato `PIC 9` de donde salió.');
      }
      var deTextoV = de.t === 'texto' || (de.t === 'figura' && de.v === 'SPACE') || (q && q.tipo === 'texto');
      if (p.tipo !== 'texto' && deTextoV) {
        fallar(de.l, '`' + d.v + '` guarda números (`PIC ' + datos[d.v].imagen + '`), y ' + (de.t === 'dato' ? '`' + de.v + '` es un texto' : 'le estás dando un texto') + '. Los números van sin comillas.');
      }
      if (p.tipo === 'texto' && ((q && q.tipo === 'numero' && q.decimales) || (de.t === 'numero' && /\./.test(de.v)))) {
        fallar(de.l, 'COBOL no copia un número con decimales a un texto. Muéstralo con `DISPLAY`.');
      }
    }

    // --- PROCEDURE DIVISION ---
    if (!es('PROCEDURE')) {
      var g = ver();
      if (g.t === 'fin') fallar(g.l, 'Falta `PROCEDURE DIVISION.`, la parte donde van las instrucciones.');
      if (g.t === 'palabra' && VERBOS.indexOf(g.v) >= 0) fallar(g.l, 'Antes de la primera instrucción escribe `PROCEDURE DIVISION.`');
      if (g.t === 'palabra' && parecida(g.v, ['PROCEDURE'])) fallar(g.l, 'Revisa cómo está escrito `' + g.original + '`: es `PROCEDURE DIVISION.`');
      if (g.t === 'palabra' && parecida(g.v, ['WORKING-STORAGE'])) fallar(g.l, 'Revisa cómo está escrito `' + g.original + '`: es `WORKING-STORAGE SECTION.`');
      if (g.t === 'palabra' && g.v !== 'DATA' && parecida(g.v, ['DATA'])) fallar(g.l, 'Revisa cómo está escrito `' + g.original + '`: es `DATA DIVISION.`');
      fallar(g.l, 'No esperaba ' + nombrar(g) + ' aquí. Las instrucciones van después de `PROCEDURE DIVISION.`, y cada dato empieza por `01`.');
    }
    var pl = tomar().l;
    if (!si('DIVISION')) fallar(pl, 'Después de `PROCEDURE` va la palabra `DIVISION` y un punto.');
    punto('PROCEDURE DIVISION');

    var programa = [{ nombre: '', l: pl, lista: [] }];
    var dudosos = [];
    while (ver().t !== 'fin') {
      var e = ver();
      if (es('END') && es('PROGRAM', 1)) {
        tomar(); tomar();
        if (tomar().v !== nombre.v) fallar(e.l, 'El nombre después de `END PROGRAM` tiene que ser el mismo de `PROGRAM-ID`: `' + nombre.original + '`.');
        punto('END PROGRAM');
        if (ver().t !== 'fin') fallar(ver().l, 'Después de `END PROGRAM` no puede haber nada más.');
        break;
      }
      // El nombre de un párrafo: una palabra propia y un punto.
      if (e.t === 'palabra' && es('.', 1) && !tiene(RESERVADAS, e.v)) {
        if (tiene(datos, e.v)) {
          if (llamadas.some(function (c) { return c.v === e.v; })) fallar(e.l, 'Ya hay un dato llamado `' + e.original + '`. Ponle otro nombre al párrafo.');
        } else {
          if (tiene(parrafos, e.v)) fallar(e.l, 'Ya hay un párrafo llamado `' + e.original + '`, en la línea ' + parrafos[e.v].l + '. Cada párrafo necesita un nombre distinto. Si querías hacerlo, se escribe `PERFORM ' + e.v + '.`');
          var posible = parecida(e.v, VERBOS);
          if (posible) dudosos.push({ f: e, verbo: posible });
          tomar(); tomar();
          var nuevo = { nombre: e.v, l: e.l, lista: [] };
          parrafos[e.v] = nuevo;
          programa.push(nuevo);
          continue;
        }
      }
      if (e.t === 'palabra' && es('SECTION', 1)) fallar(e.l, 'Las secciones de instrucciones no hacen falta aquí. Escribe solo el nombre del párrafo y un punto: `' + e.v + '.`');
      var actual = programa[programa.length - 1];
      actual.lista = actual.lista.concat(frase());
    }
    llamadas.forEach(function (c) {
      if (tiene(parrafos, c.v)) return;
      if (tiene(datos, c.v)) fallar(c.l, '`' + c.original + '` es un dato, no un párrafo. Para repetir ese número de veces se escribe `PERFORM ' + c.v + ' TIMES`.');
      var idea = parecida(c.v, Object.keys(parrafos));
      fallar(c.l, 'No existe ningún párrafo llamado `' + c.original + '`.' + (idea ? ' ¿Querías escribir `' + idea + '`?' : ' Créalo más abajo: su nombre en una línea, con un punto, y debajo sus instrucciones.'));
    });
    // «DISPLEY.» parece un párrafo; si nadie lo llama, es una instrucción mal escrita.
    dudosos.forEach(function (d) {
      if (!llamadas.some(function (c) { return c.v === d.f.v; })) fallar(d.f.l, 'No conozco la instrucción `' + d.f.original + '`. ¿Querías escribir `' + d.verbo + '`?');
    });

    return { datos: datos, orden: orden, programa: programa, raices: raices, tamano: tamano, archivos: archivos, parrafos: parrafos, llamados: llamadas.map(function (c) { return c.v; }) };
  }

  // ---------- Ejecutar ----------

  // valores: { NOMBRE: valor } cambia el VALUE de esos datos, para comprobar el programa con otros números.
  // externos: { 'ventas.txt': [línea, …] } son los archivos que el programa puede abrir.
  function correr(codigo, valores, externos) {
    var r = { salida: [], archivos: {}, datos: {}, error: null, preparado: false, cayo: '' };
    var p;
    try {
      p = preparar(String(codigo).replace(/\r\n?/g, '\n'));
    } catch (e) {
      if (!(e instanceof Fallo)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje };
      return r;
    }
    r.preparado = true;
    var CERO = BigInt(0);
    var UNO = BigInt(1);
    // La memoria es una fila de bytes, como en COBOL: así un grupo y sus datos son los mismos bytes.
    var memoria = new Uint8Array(p.tamano).fill(32);

    // Dónde está un dato. En una tabla, según sus casillas.
    function lugar(x) {
      var d = p.datos[x.v];
      var o = d.o;
      (x.sub || []).forEach(function (s, k) {
        var i = Number(numero(s).v);
        if (i < 1 || i > d.topes[k]) {
          throw new Fallo(x.l, '`' + d.nombre + '(' + i + ')` no existe: la tabla tiene casillas de la 1 a la ' + d.topes[k] + '.');
        }
        o += (i - 1) * d.pasos[k];
      });
      return { d: d, o: o };
    }
    function trozo(q) { return Array.prototype.slice.call(memoria, q.o, q.o + q.d.largo); }
    function escribir(q, b) { for (var i = 0; i < q.d.largo; i++) memoria[q.o + i] = i < b.length ? b[i] : 32; }

    // Cada dato empieza con su VALUE, o con espacios o ceros. Los que redefinen a otro no tocan nada.
    function limpiar(d, o, conValor) {
      // En una tabla se prepara la primera casilla y se copia en las demás, igual que GnuCOBOL.
      for (var i = 0; i < (d.veces || 1); i++) {
        var base = o + i * d.largo;
        if (i) { memoria.copyWithin(base, o, o + d.largo); continue; }
        if (d.grupo) {
          d.hijos.forEach(function (h) { if (!h.redefine && (conValor || h.nombre !== 'FILLER')) limpiar(h, base + h.o - d.o, conValor); });
          continue;
        }
        var v = conValor ? d.valor : null;
        if (conValor && valores && tiene(valores, d.clave) && !Array.isArray(valores[d.clave])) {
          v = typeof valores[d.clave] === 'number' ? { t: 'numero', v: String(valores[d.clave]) } : { t: 'texto', v: String(valores[d.clave]) };
          if ((v.t === 'texto') !== (d.pic.tipo === 'texto')) v = d.valor;
        }
        guardar({ d: d, o: base }, v || { t: 'figura', v: d.pic.tipo === 'texto' ? 'SPACE' : 'ZERO' });
      }
    }

    function maximo(pic) { return pot10(pic.enteros + pic.decimales); }
    // Lee las cifras de un dato PIC 9. El signo va en la última, como en COBOL: -12 se guarda «1r».
    function leerNumero(q, l) {
      var b = trozo(q);
      var ult = b.length - 1;
      var neg = q.d.pic.signo && b[ult] >= 112 && b[ult] <= 121;
      if (neg) b[ult] -= 64;
      if (!b.every(function (c) { return c >= 48 && c <= 57; })) {
        throw new Fallo(l, '`' + q.d.nombre + '` tendría que tener un número, y guarda «' + deBytes(trozo(q)) + '». Suele pasar al copiar un texto encima de un grupo, o cuando una línea del archivo no tiene la forma esperada.');
      }
      return { cifras: deBytes(b), neg: neg };
    }
    function numero(x) {
      if (x.t === 'numero') return deTexto(x.v);
      if (x.t === 'figura') return { v: CERO, e: 0 };
      if (x.t === 'dato') {
        var q = lugar(x);
        var g = leerNumero(q, x.l);
        var v = BigInt(g.cifras);
        return { v: g.neg ? -v : v, e: q.d.pic.decimales };
      }
      var a = numero(x.a), b = numero(x.b);
      if (!a || !b) return null;
      if (x.o === '+') return sumar(a, b);
      if (x.o === '-') return restar(a, b);
      if (x.o === '*') return multiplicar(a, b);
      return dividir(a, b);
    }
    // Las cifras que no caben por la izquierda se pierden, igual que en COBOL.
    function poner(q, v) {
      var pic = q.d.pic;
      var abs = (v < CERO ? -v : v) % maximo(pic);
      var cifras = abs.toString().padStart(pic.enteros + pic.decimales, '0');
      if (pic.tipo === 'formato') { escribir(q, aBytes(editar(pic, cifras, v < CERO, false, false))); return; }
      var b = aBytes(cifras);
      if (pic.signo && v < CERO && abs > CERO) b[b.length - 1] += 64;
      escribir(q, b);
    }
    function bytesDe(x, largo) {
      if (x.t === 'texto') return aBytes(x.v);
      if (x.t === 'figura') return aBytes((x.v === 'ZERO' ? '0' : ' ').repeat(largo));
      if (x.t === 'numero') return aBytes(x.v.replace(/^[+-]/, ''));
      var q = lugar(x);
      return q.d.pic.tipo === 'numero' ? aBytes(leerNumero(q, x.l).cifras) : trozo(q);
    }
    function guardar(q, x) {
      var pic = q.d.pic;
      if (pic.tipo === 'texto') { escribir(q, bytesDe(x, pic.largo).slice(0, pic.largo)); return; }
      var entra = numero(x);
      if (pic.tipo === 'numero') { poner(q, recortar(entra, pic.decimales, false)); return; }
      var neg = entra.v < CERO;
      var todo = recortar({ v: neg ? -entra.v : entra.v, e: entra.e }, pic.decimales + 1, false);
      var cifras = (todo / DIEZ % maximo(pic)).toString().padStart(pic.enteros + pic.decimales, '0');
      escribir(q, aBytes(editar(pic, cifras, neg, todo / DIEZ / maximo(pic) % DIEZ > CERO, todo % DIEZ > CERO)));
    }
    function mostrar(x) {
      if (x.t === 'texto') return aBytes(x.v);
      if (x.t === 'numero') return aBytes(x.v);
      if (x.t === 'figura') return aBytes(x.v === 'ZERO' ? '0' : ' ');
      var q = lugar(x);
      var pic = q.d.pic;
      if (pic.tipo !== 'numero') return trozo(q);
      var g = leerNumero(q, x.l);
      var t = pic.decimales ? g.cifras.slice(0, pic.enteros) + '.' + g.cifras.slice(pic.enteros) : g.cifras;
      return aBytes((pic.signo ? (g.neg ? '-' : '+') : '') + t);
    }
    p.raices.forEach(function (d) { if (!d.redefine) limpiar(d, d.o, true); });

    // ---------- Archivos: viven en memoria, una línea por registro ----------

    var disco = {};
    Object.keys(externos || {}).forEach(function (n) { disco[n] = externos[n].slice(); });
    var abiertos = {};
    var reabre = 0;   // veces que se abre un archivo para leer
    function enUso(o, modos, para) {
      var a = abiertos[o.a.nombre];
      if (!a) throw new Fallo(o.l, 'El archivo `' + o.a.nombre + '` no está abierto. Antes va `OPEN ' + para + ' ' + o.a.nombre + '`.');
      if (modos.indexOf(a.modo) < 0) throw new Fallo(o.l, 'El archivo `' + o.a.nombre + '` está abierto con `OPEN ' + a.modo + '`, y aquí hace falta `OPEN ' + para + '`.');
      return a;
    }
    function registro(a) { var d = p.datos[a.registro]; return { d: d, o: d.o }; }

    // Guarda resultados de una cuenta y sigue por ON SIZE ERROR si alguno no cabe.
    function resultado(o, valorPara) {
      var mal = false;
      o.a.forEach(function (d) {
        var v = valorPara(d);
        var q = lugar(d);
        var pic = q.d.pic;
        if (!v) { mal = true; return; }
        var x = recortar(v, pic.decimales, d.redondear);
        var abs = x < CERO ? -x : x;
        if (abs >= maximo(pic)) {
          mal = true;
          if (o.noCabe || o.siCabe) return; // con ON SIZE ERROR el dato no cambia
        }
        poner(q, x);
      });
      if (mal && o.noCabe) return hacer(o.noCabe);
      if (!mal && o.siCabe) return hacer(o.siCabe);
      return false;
    }
    function cumple(c) {
      if (c.t === 'o') return cumple(c.a) || cumple(c.b);
      if (c.t === 'y') return cumple(c.a) && cumple(c.b);
      if (c.t === 'no') return !cumple(c.a);
      if (c.t === 'clase') {
        var q = lugar(c.a);
        var b0 = trozo(q);
        if (q.d.pic.signo && b0[b0.length - 1] >= 112 && b0[b0.length - 1] <= 121) b0[b0.length - 1] -= 64;
        return b0.every(function (z) { return z >= 48 && z <= 57; }) !== c.no;
      }
      var d;
      if (c.texto) {
        var a = bytesDe(c.a, MAX_TEXTO), b = bytesDe(c.b, MAX_TEXTO);
        d = 0;
        for (var i = 0; i < Math.max(a.length, b.length) && !d; i++) {
          // Con ZERO o SPACE se compara el largo del otro lado.
          if ((c.a.t === 'figura' && i >= b.length) || (c.b.t === 'figura' && i >= a.length)) break;
          d = (i < a.length ? a[i] : 32) - (i < b.length ? b[i] : 32);
        }
      } else {
        var x = numero(c.a), y = numero(c.b);
        if (!x || !y) throw new Fallo(c.l, 'La condición divide entre cero, y eso no tiene resultado. Comprueba antes que el divisor no sea 0.');
        d = comparar(x, y);
      }
      var ok = c.r === '=' ? d === 0 : c.r === '<>' ? d !== 0 : c.r === '<' ? d < 0 : c.r === '>' ? d > 0 : c.r === '<=' ? d <= 0 : d >= 0;
      return c.no ? !ok : ok;
    }

    var pantalla = [];
    var lineas = 0;
    var pasos = 0;
    var ciclos = [];   // los ciclos que están en marcha: { o, vueltas, vuelve }
    var activos = {};  // los párrafos que están en marcha
    function sinFinal() {
      var c = ciclos.reduce(function (a, b) { return b.vueltas > a.vueltas ? b : a; }, ciclos[0]);
      if (c.vuelve) {
        var pic = p.datos[c.o.como.cuenta.v].pic;
        throw new Fallo(c.o.l, 'Este ciclo no termina: `' + c.o.como.cuenta.v + '` ' + (c.vuelve === 'signo' ? 'no guarda el signo, así que nunca baja de cero. Para contar por debajo de cero necesita una `S` en su `PIC`.'
          : 'solo tiene ' + (pic.enteros === 1 ? '1 cifra' : pic.enteros + ' cifras') + ', y al pasarse vuelve a cero: nunca llega al número que lo para. Dale una cifra más en su `PIC`.'));
      }
      if (reabre > 100) throw new Fallo(c.o.l, 'Este ciclo no termina: en cada vuelta abre otra vez el archivo y vuelve a leer la primera línea. `OPEN` va antes del ciclo, y `CLOSE` después.');
      throw new Fallo(c.o.l, 'Este ciclo no termina: la condición de `UNTIL` no llega a cumplirse. Mira qué valores toma el dato que comparas en cada vuelta.');
    }
    function paso() { if (++pasos > MAX_PASOS && ciclos.length) sinFinal(); }
    function cuerpo(o) {
      if (!o.parrafo) return hacer(o.lista);
      if (activos[o.parrafo]) throw new Fallo(o.l, 'El párrafo `' + o.parrafo + '` se llama a sí mismo antes de terminar. Para repetirlo usa `PERFORM ' + o.parrafo + ' UNTIL …` desde fuera.');
      activos[o.parrafo] = true;
      var fin = hacer(p.parrafos[o.parrafo].lista);
      activos[o.parrafo] = false;
      return fin;
    }
    function repetirCiclo(o) {
      var c = o.como;
      if (o.unaVez) return cuerpo(o);
      var marcha = { o: o, vueltas: 0, vuelve: '' };
      ciclos.push(marcha);
      var fin = false;
      if (c.veces) {
        var n = numero(c.veces).v;
        for (var i = CERO; i < n && !fin; i += BigInt(1)) { marcha.vueltas++; paso(); fin = cuerpo(o); }
      } else {
        if (c.cuenta) guardar(lugar(c.cuenta), c.desde);
        var primera = c.despues;
        while (!fin && (primera || !cumple(c.hasta))) {
          primera = false;
          marcha.vueltas++;
          paso();
          fin = cuerpo(o);
          if (fin) break;
          if (c.despues && cumple(c.hasta)) break;
          if (c.cuenta) {
            var pic = p.datos[c.cuenta.v].pic;
            var x = recortar(sumar(numero(c.cuenta), numero(c.paso)), pic.decimales, false);
            if (x < CERO && !pic.signo) marcha.vuelve = 'signo'; else if ((x < CERO ? -x : x) >= maximo(pic)) marcha.vuelve = 'cifras';
            poner(lugar(c.cuenta), x);
          }
          if (c.despues) primera = true;
        }
      }
      ciclos.pop();
      return fin;
    }
    // Devuelve true cuando el programa tiene que parar.
    function hacer(lista) {
      return lista.some(function (o) {
        paso();
        switch (o.t) {
          case 'mostrar':
            o.partes.forEach(function (x) { pantalla.push.apply(pantalla, mostrar(x)); });
            if (!o.seguido) { pantalla.push(10); lineas++; }
            if (lineas > MAX_LINEAS || pantalla.length > 200 * MAX_LINEAS) {
              if (ciclos.length) sinFinal();
              throw new Fallo(o.l, 'El programa muestra demasiadas líneas para esta pantalla.');
            }
            return false;
          case 'mover': {
            var de = o.de;
            // Un dato puede copiarse sobre sí mismo o sobre otro que comparte sus bytes: primero se lee.
            o.a.forEach(function (d) { guardar(lugar(d), de); });
            return false;
          }
          case 'sumar': {
            var s = o.de.map(numero).reduce(sumar);
            return resultado(o, function (d) { return o.dando ? s : sumar(numero(d), s); });
          }
          case 'restar': {
            var q = o.de.map(numero).reduce(sumar);
            var desde = o.desde ? numero(o.desde) : null;
            return resultado(o, function (d) { return restar(desde || numero(d), q); });
          }
          case 'multiplicar': {
            var x = numero(o.x), y = o.y ? numero(o.y) : null;
            return resultado(o, function (d) { return multiplicar(y || numero(d), x); });
          }
          case 'dividir': {
            var entre = numero(o.entre), que = o.que ? numero(o.que) : null;
            return resultado(o, function (d) { return dividir(que || numero(d), entre); });
          }
          case 'calcular': {
            var v = numero(o.cuenta);
            return resultado(o, function () { return v; });
          }
          case 'si':
            if (cumple(o.c)) return hacer(o.entonces);
            return o.sino ? hacer(o.sino) : false;
          case 'repetir': return repetirCiclo(o);
          case 'evaluar':
            for (var i = 0; i < o.ramas.length; i++) if (cumple(o.ramas[i].c)) return hacer(o.ramas[i].lista);
            return o.otro ? hacer(o.otro) : false;
          case 'limpiar':
            o.a.forEach(function (d) { var q = lugar(d); limpiar(Object.create(q.d, { veces: { value: 0 } }), q.o, false); });
            return false;
          case 'abrir':
            o.lista.forEach(function (z) {
              var n = z.a.nombre;
              if (abiertos[n]) throw new Fallo(o.l, 'El archivo `' + n + '` ya está abierto. Ciérralo antes con `CLOSE ' + n + '`.');
              if (z.modo === 'INPUT' && !tiene(disco, z.a.externo)) {
                var hay = Object.keys(disco);
                throw new Fallo(o.l, 'No existe el archivo `' + z.a.externo + '`.' + (hay.length ? ' Aquí puedes leer `' + hay.join('`, `') + '`.' : ''));
              }
              if (z.modo === 'OUTPUT' || !tiene(disco, z.a.externo)) disco[z.a.externo] = [];
              abiertos[n] = { modo: z.modo, pos: 0, fin: false };
              if (z.modo === 'INPUT') reabre++;
              if (z.modo !== 'INPUT') r.archivos[z.a.externo] = disco[z.a.externo];
            });
            return false;
          case 'cerrar':
            o.lista.forEach(function (a) {
              if (!abiertos[a.nombre]) throw new Fallo(o.l, 'El archivo `' + a.nombre + '` no está abierto, así que no se puede cerrar.');
              delete abiertos[a.nombre];
            });
            return false;
          case 'leer': {
            var ab = enUso(o, ['INPUT'], 'INPUT');
            var filas = disco[o.a.externo];
            if (ab.pos >= filas.length) {
              if (ab.fin) throw new Fallo(o.l, 'El archivo `' + o.a.nombre + '` ya se había acabado, y el programa intenta leer otra línea. Revisa la condición que para el ciclo.');
              ab.fin = true;
              return hacer(o.fin);
            }
            escribir(registro(o.a), aBytes(filas[ab.pos++]));
            if (o.en) guardar(lugar(o.en), { t: 'dato', v: o.a.registro, l: o.l });
            return o.hay ? hacer(o.hay) : false;
          }
          case 'escribir': {
            enUso(o, ['OUTPUT', 'EXTEND'], 'OUTPUT');
            if (o.de) guardar(registro(o.a), o.de);
            var destino = disco[o.a.externo];
            if (destino.length >= MAX_LINEAS) { if (ciclos.length) sinFinal(); throw new Fallo(o.l, 'El archivo tiene demasiadas líneas.'); }
            destino.push(deBytes(trozo(registro(o.a))).replace(/ +$/, ''));
            return false;
          }
          case 'parar': return true;
          default: return false;
        }
      });
    }
    try {
      p.programa.some(function (q) {
        // Sin STOP RUN, el programa sigue bajando y vuelve a hacer un párrafo que ya se llamó.
        if (!r.cayo && q.lista.length && p.llamados.indexOf(q.nombre) >= 0) r.cayo = q.nombre;
        return hacer(q.lista);
      });
    } catch (e) {
      if (!(e instanceof Fallo)) throw e;
      r.error = { linea: e.linea, mensaje: e.mensaje };
    }

    var todo = deBytes(pantalla);
    r.salida = todo.split('\n');
    if (r.error && r.salida.length > 30) r.salida = r.salida.slice(0, 30).concat('…');
    if (r.salida[r.salida.length - 1] === '') r.salida.pop();
    // Lo que quedó en cada dato. Las tablas salen como lista.
    p.orden.forEach(function (n) {
      var d = p.datos[n];
      function valorEn(o) {
        var q = { d: d, o: o };
        if (d.pic.tipo === 'formato') return deBytes(trozo(q));
        if (d.pic.tipo === 'texto') return deBytes(trozo(q)).replace(/ +$/, '');
        try {
          var g = leerNumero(q, 0);
          return Number((g.neg ? '-' : '') + (g.cifras.slice(0, d.pic.enteros) || '0') + '.' + (g.cifras.slice(d.pic.enteros) || '0'));
        } catch (e) { return NaN; }
      }
      function todas(o, k) {
        if (k === d.topes.length) return valorEn(o);
        var lista = [];
        for (var i = 0; i < Math.min(d.topes[k], 200); i++) lista.push(todas(o + i * d.pasos[k], k + 1));
        return lista;
      }
      r.datos[n] = { tipo: d.pic.tipo, valor: todas(d.o, 0), imagen: d.imagen, grupo: !!d.grupo, veces: d.topes.slice(), conValor: !!d.valor };
    });
    return r;
  }

  var api = { correr: correr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusCobol = api;
})(typeof self !== 'undefined' ? self : this);
