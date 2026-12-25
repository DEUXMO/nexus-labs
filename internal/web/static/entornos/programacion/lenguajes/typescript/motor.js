// Motor de TypeScript: el compilador oficial (typescript-6.0.3/, licencia Apache-2.0) revisa los tipos aquí mismo, en
// el navegador. Si están bien, el programa se convierte a JavaScript y se ejecuta; si no, se explica en español.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------- Los avisos del compilador, en español ----------

  var TIPOS = { string: 'un texto', number: 'un número', boolean: 'un sí o no', undefined: 'nada', null: 'nada', void: 'nada', object: 'un objeto', any: 'cualquier cosa', unknown: 'algo sin tipo conocido', never: 'algo que no puede pasar' };
  function tipo(t) {
    if (tiene(TIPOS, t)) return TIPOS[t] + ' (`' + t + '`)';
    if (/^"[^"]*"$/.test(t)) return 'el texto `' + t + '`';
    if (/^-?\d+(\.\d+)?$/.test(t)) return 'el número `' + t + '`';
    if (t === 'true' || t === 'false') return 'un sí o no (`' + t + '`)';
    if (/^(string|number|boolean)\[\]$/.test(t)) return 'una lista de ' + { string: 'textos', number: 'números', boolean: 'sí o no' }[t.slice(0, -2)] + ' (`' + t + '`)';
    if (/^"[^"]*"( \| "[^"]*")+$/.test(t)) return 'uno de estos textos: ' + t.split(' | ').map(function (x) { return '`' + x + '`'; }).join(', ');
    return '`' + (t.length > 90 ? t.slice(0, 90) + '…' : t) + '`';
  }
  var DE_OTRO = {
    print: 'En TypeScript, para mostrar algo se usa `console.log(...)`.', printf: 'En TypeScript, para mostrar algo se usa `console.log(...)`.', echo: 'En TypeScript, para mostrar algo se usa `console.log(...)`.',
    Console: 'Se escribe `console`, todo en minúsculas.', consola: 'Se escribe `console`, en inglés.', consol: 'Se escribe `console`, con e al final.',
    int: 'En TypeScript no hay `int`: todos los números son `number`.', float: 'En TypeScript no hay `float`: todos los números son `number`.', double: 'En TypeScript no hay `double`: todos los números son `number`.',
    str: 'El tipo de los textos se escribe `string`.', text: 'El tipo de los textos se escribe `string`.', texto: 'El tipo de los textos se escribe `string`.', numero: 'El tipo de los números se escribe `number`.', num: 'El tipo de los números se escribe `number`.', bool: 'El tipo de los sí o no se escribe `boolean`.',
    True: 'Se escribe `true`, en minúsculas.', False: 'Se escribe `false`, en minúsculas.', None: 'Aquí «nada» se escribe `undefined`.', nil: 'Aquí «nada» se escribe `undefined`.', elif: 'En TypeScript se escribe `else if`, en dos palabras.',
    def: 'En TypeScript, una función se crea con `function`.', func: 'En TypeScript, una función se crea con `function`.',
    document: '`document` es de las páginas web, y este editor no tiene una.', window: '`window` es de las páginas web, y este editor no tiene una.', alert: 'Para mostrar algo se usa `console.log(...)`.',
    prompt: 'Este editor no pide datos con el teclado. Guarda el dato en una variable.', require: 'En este editor el programa es un solo archivo.', setTimeout: '`setTimeout` no está en este editor.', fetch: 'Este editor no tiene acceso a internet.'
  };
  var OPERA = { '+': 'sumar', '-': 'restar', '*': 'multiplicar', '/': 'dividir', '%': 'calcular el resto de', '<': 'comparar', '>': 'comparar', '<=': 'comparar', '>=': 'comparar' };
  var SIGNO = { ')': 'un paréntesis `)`', '(': 'un paréntesis `(`', '}': 'una llave `}`', '{': 'una llave `{`', ']': 'un corchete `]`', ',': 'una coma', ':': 'dos puntos `:`', ';': 'algo entre las dos partes de esta línea', '=>': 'la flecha `=>`', '=': 'un `=`' };

  // codigo: el número del aviso; m: su texto en inglés; donde: { palabra, padre } en el programa.
  function explicar(codigo, m, donde, linea, ts) {
    var x, p = donde.palabra, m1 = m.split('\n')[0]; // debajo de la primera línea, el compilador da más detalles
    if (tiene(DE_OTRO, p) && [2304, 2552, 2584, 2580, 2581, 2582, 2503, 2749, 2693].indexOf(codigo) >= 0) return DE_OTRO[p];
    switch (codigo) {
      case 2322: case 2820:
        x = /^Type '([\s\S]+)' is not assignable to type '([\s\S]+?)'\.(?: Did you mean '([\s\S]+)'\?)?$/.exec(m1);
        if (!x) break;
        var pide = x[2].replace(/ \| undefined$/, ''), quiso = x[3] ? ' ¿Querías escribir `' + x[3] + '`?' : '';
        if (donde.vuelve) return 'La función dice que devuelve ' + tipo(pide) + ', y aquí devuelve ' + tipo(x[1]) + '.' + quiso;
        return (donde.nombre ? '`' + donde.nombre + '` guarda ' : donde.lista ? 'En esta lista va ' : 'Aquí va ') + tipo(pide) + ', y ' + (donde.lista ? 'aquí hay ' : 'recibe ') + tipo(x[1]) + '.' + (quiso || comillas(x[1], pide, donde) || opciones(pide));
      case 2345:
        x = /^Argument of type '([\s\S]+)' is not assignable to parameter of type '([\s\S]+)'\./.exec(m1);
        if (!x) break;
        return (donde.llama ? 'Al llamar a `' + donde.llama + '`' : 'Aquí') + ' hace falta ' + tipo(x[2]) + ', y le das ' + tipo(x[1]) + '.' + falta(m) + (comillas(x[1], x[2], donde) || opciones(x[2]));
      case 2304: case 2552: case 2584: case 2580: case 2581: case 2582: case 2503:
        x = /Did you mean '([^']+)'/.exec(m);
        return 'No existe nada llamado `' + p + '`.' + (codigo === 2552 && x ? ' ¿Querías escribir `' + (donde.esTipo && /^(String|Number|Boolean)$/.test(x[1]) ? x[1].toLowerCase() : x[1]) + '`?' : ' Si es un texto, va entre comillas; si es una variable, créala antes.');
      case 2339: case 2551: case 2550: case 2568:
        x = /^Property '([^']+)' does not exist on type '([\s\S]+?)'\.(?: Did you mean '([^']+)')?/.exec(m);
        if (!x) break;
        if (donde.antes === 'console') return 'Se escribe `console.log`.';
        return (tiene(TIPOS, x[2]) || /^["\d]/.test(x[2]) ? primera(tipo(x[2])) : /\| /.test(x[2]) ? 'Ese dato' : tipo(x[2])) + ' no tiene `' + x[1] + '`.' + (x[3] ? ' ¿Querías escribir `' + x[3] + '`?' : ' Revisa cómo está escrito.');
      case 2554: case 2555:
        x = /^Expected (.+) arguments?, but got (\d+)/.exec(m);
        if (!x) break;
        var n = x[1].replace('at least ', 'al menos ').replace('-', ' a ');
        return '`' + (donde.llama || 'Esta función') + '` necesita ' + n + (n === '1' ? ' dato' : ' datos') + ' entre los paréntesis, y ' + (x[2] === '0' ? 'no le das ninguno' : 'le das ' + x[2]) + '.';
      case 2741:
        x = /^Property '([^']+)' is missing in type '[\s\S]+' but required in type '([\s\S]+)'\./.exec(m);
        if (x) return 'A este objeto le falta `' + x[1] + '`, que en ' + tipo(x[2]) + ' es obligatorio.';
        break;
      case 2739: case 2740:
        x = /from type '([\s\S]+)': (.+)$/m.exec(m);
        if (x) return 'A este objeto le faltan datos de `' + x[1] + '`: ' + x[2].replace(/, and \d+ more\.?/, ' y otros').split(', ').map(function (y) { return '`' + y.replace(/\.$/, '') + '`'; }).join(', ') + '.';
        break;
      case 2353: case 2561:
        x = /'([^']+)' does not exist in type '([\s\S]+?)'\.(?: Did you mean to write '([^']+)')?/.exec(m);
        if (x) return tipo(x[2]) + ' no tiene ningún dato llamado `' + x[1] + '`.' + (x[3] ? ' ¿Querías escribir `' + x[3] + '`?' : ' Quítalo, o añádelo a la descripción.');
        break;
      case 18047: case 18048: case 18049: case 2531: case 2532: case 2533:
        x = /^'([\s\S]+)' is possibly/.exec(m);
        return (x ? '`' + x[1] + '`' : 'Este dato') + ' puede faltar. Antes de usarlo, comprueba con un `if` que esté.';
      case 7006: case 7031: case 7019: return 'A `' + p + '` le falta decir su tipo: `' + p + ': number`, `' + p + ': string`…';
      case 7005: case 7034: return 'TypeScript no sabe qué va a guardar `' + p + '`. Dile su tipo al crearla: `let ' + p + ': number`.';
      case 7053: case 7017: return 'No se puede buscar ese dato aquí. Revisa cómo está escrito.';
      case 2588: return '`' + p + '` se creó con `const`, así que no puede cambiar. Si tiene que cambiar, créala con `let`.';
      case 2540: return '`' + p + '` es de solo lectura (`readonly`): no puede cambiar.';
      case 2362: case 2363: return 'Con ' + (donde.tipoDe ? tipo(donde.tipoDe) : 'eso') + ' no se puede hacer esa cuenta. Hace falta un número (`number`).';
      case 2365:
        x = /^Operator '([^']+)' cannot be applied to types '([\s\S]+)' and '([\s\S]+)'\./.exec(m);
        if (x) return 'No se puede ' + (OPERA[x[1]] || 'usar `' + x[1] + '` con') + ' ' + tipo(x[2]) + ' y ' + tipo(x[3]) + '.';
        break;
      case 2367:
        x = /types '([\s\S]+)' and '([\s\S]+)' have no overlap/.exec(m);
        if (x) return 'Esta comparación nunca se cumple: compara ' + tipo(x[1]) + ' con ' + tipo(x[2]) + '.' + opciones(x[1]);
        break;
      case 2355: case 2366: case 2847: return 'Esta función promete devolver un dato, y ' + (codigo === 2366 ? 'hay un camino que termina sin `return`.' : 'no tiene ningún `return`.');
      case 7030: return 'En esta función hay un camino que termina sin `return`.';
      case 7027: return 'A esta línea no se llega nunca.';
      case 2300: case 2451: case 2393: return 'Ya hay otra cosa llamada `' + p + '`. Usa otro nombre.';
      case 2448: case 2449: case 2450: return '`' + p + '` se usa antes de crearla. Súbela.';
      case 2454: return '`' + p + '` todavía no tiene ningún valor.';
      case 2349: return 'Eso no es una función, así que no lleva paréntesis de llamada.';
      case 2693: return '`' + p + '` es un tipo, no un dato. Los tipos van después de los dos puntos.';
      case 2749: return '`' + p + '` es un dato, no un tipo.';
      case 2872: case 2873: case 2774: return 'Esta condición siempre da lo mismo. Revisa qué quieres preguntar.';
      case 1155: return 'Una variable creada con `const` necesita su valor en la misma línea, con `=`.';
      case 1002: return 'A este texto le falta la comilla del final.';
      case 1160: return 'A este texto le falta la comilla invertida del final: `` ` ``.';
      case 1127: return /[“”‘’«»]/.test(linea) ? 'Esas comillas son de un procesador de textos. Usa las comillas rectas: `\'`.' : 'Hay un signo que TypeScript no conoce.';
      case 1351: return 'Un nombre no puede empezar por un número.';
      case 1134: case 1123: return 'Aquí falta el nombre de la variable.';
      case 1003: return 'Aquí falta un nombre.';
      case 1109: return 'Aquí falta un valor.';
      case 1110: return 'Después de los dos puntos falta el tipo.';
      case 1128: return p === '}' ? 'Sobra una llave `}`: no hay nada abierto que cerrar.' : 'Esta línea no se entiende. Revisa si sobra o falta algún signo.';
      case 1005:
        x = /^'([\s\S]+)' expected\./.exec(m);
        if (!x) break;
        if (x[1] === '}' || (x[1] === ')' && !p)) return 'Falta ' + SIGNO[x[1]] + ' que cierre.';
        if (x[1] === '(' && /^\s*(\}\s*else\s+)?(if|while)\b/.test(linea)) return 'La condición va entre paréntesis: `if (edad >= 18) {`.';
        if (/^\s*(const|let|var)\s+[\w$]+\s+[\w$[\]]+\s*=/.test(linea)) return 'Entre el nombre y su tipo van dos puntos: `const nombre: string = …`.';
        if (x[1] === ';' || x[1] === ',') {
          var otra = /^\s*([A-Za-z]+)/.exec(linea);
          if (otra && tiene(DE_OTRO, otra[1])) return DE_OTRO[otra[1]];
        }
        return 'Aquí falta ' + (SIGNO[x[1]] || '`' + x[1] + '`') + '.' + (p ? ' TypeScript se encontró `' + p + '`.' : '');
      case 1434: case 1435: case 1436:
        x = /Did you mean '([^']+)'/.exec(m);
        return 'No conozco `' + p + '`.' + (x ? ' ¿Querías escribir `' + x[1] + '`?' : tiene(DE_OTRO, p) ? ' ' + DE_OTRO[p] : ' Revisa cómo está escrito.');
      case 1308: case 1375: case 1378: return '`await` no está en este editor.';
      case 2307: case 2792: case 2882: return 'En este editor el programa es un solo archivo: no se usa `import`.';
      case 1108: return '`return` solo va dentro de una función.';
      case 2769: return 'Los datos que le das a ' + (donde.llama ? '`' + donde.llama + '`' : 'esta función') + ' no son los que espera.';
      case 2556: return 'TypeScript no sabe cuántos datos hay en esa lista. Pásalos uno a uno.';
      case 2550: return 'Eso no está en este editor.';
    }
    return codigo < 2000 ? 'Esta línea no está bien escrita. Revisa los signos: comillas, paréntesis, llaves y comas.' : 'TypeScript encontró un problema de tipos en esta línea.';

    function comillas(da, quiere, d) {
      if (da === 'string' && quiere === 'number') return d.literal ? ' Quítale las comillas.' : ' Para convertirlo se usa `Number(...)`.';
      if (da === 'string' && quiere === 'boolean' && /['"](true|false)['"]/.test(linea)) return ' `true` y `false` van sin comillas.';
      if (da === 'number' && quiere === 'string') return d.literal ? ' Ponlo entre comillas.' : ' Para convertirlo se usa `String(...)`.';
      if (/undefined/.test(da) && !/undefined/.test(quiere)) return ' Puede faltar: compruébalo antes con un `if`.';
      return '';
    }
    function opciones(t) { return donde.opciones(t) ? ' Las opciones son: ' + donde.opciones(t).map(function (o) { return '`' + o + '`'; }).join(', ') + '.' : ''; }
    function falta(texto) { var y = /Property '([^']+)' is missing/.exec(texto); return y ? ' Le falta `' + y[1] + '`.' : ''; }
    function primera(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  }

  // ---------- Mostrar datos ----------

  function formatear(v, dentro, hondo) {
    if (typeof v === 'string') return dentro ? "'" + v + "'" : v;
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? '[Function' + (v.name ? ': ' + v.name : ' (anonymous)') + ']' : typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' : String(v);
    if (hondo > 4) return '[…]';
    if (Array.isArray(v)) return v.length ? '[ ' + v.slice(0, 100).map(function (x) { return formatear(x, true, hondo + 1); }).join(', ') + (v.length > 100 ? ', …' : '') + ' ]' : '[]';
    if (v instanceof Error) return String(v);
    if (typeof Map === 'function' && v instanceof Map) return 'Map(' + v.size + ') { ' + Array.from(v).map(function (x) { return formatear(x[0], true, hondo + 1) + ' => ' + formatear(x[1], true, hondo + 1); }).join(', ') + ' }';
    if (typeof Set === 'function' && v instanceof Set) return 'Set(' + v.size + ') { ' + Array.from(v).map(function (x) { return formatear(x, true, hondo + 1); }).join(', ') + ' }';
    var nombre = v.constructor && v.constructor !== Object ? v.constructor.name + ' ' : '';
    var c = Object.keys(v);
    return nombre + (c.length ? '{ ' + c.map(function (k) { return (/^[A-Za-z_$][\w$]*$/.test(k) ? k : "'" + k + "'") + ': ' + formatear(v[k], true, hondo + 1); }).join(', ') + ' }' : '{}');
  }

  // ---------- Revisar y ejecutar ----------

  // ts: el compilador; declaraciones: el texto que guarda lib.js.
  function fabrica(ts, declaraciones) {
    var OPCIONES = {
      noLib: true, strict: true, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleDetection: ts.ModuleDetectionKind.Force,
      types: [], skipLibCheck: true, sourceMap: true, newLine: ts.NewLineKind.LineFeed
    };
    var lib = ts.createSourceFile('lib.d.ts', declaraciones, OPCIONES.target);

    function compilar(codigo) {
      var fuente = ts.createSourceFile('main.ts', codigo, { languageVersion: OPCIONES.target, impliedNodeFormat: undefined }, true), sale = { fuente: fuente };
      var casa = {
        getSourceFile: function (n) { return n === 'main.ts' ? fuente : n === 'lib.d.ts' ? lib : undefined; },
        getDefaultLibFileName: function () { return 'lib.d.ts'; },
        writeFile: function (n, t) { if (/\.map$/.test(n)) sale.mapa = t; else sale.js = t; },
        getCurrentDirectory: function () { return ''; }, getCanonicalFileName: function (n) { return n; }, useCaseSensitiveFileNames: function () { return true; },
        getNewLine: function () { return '\n'; }, fileExists: function (n) { return n === 'main.ts' || n === 'lib.d.ts'; }, readFile: function () { return undefined; }
      };
      sale.programa = ts.createProgram({ rootNames: ['lib.d.ts', 'main.ts'], options: OPCIONES, host: casa });
      var d = sale.programa.getSyntacticDiagnostics(fuente);
      if (!d.length) d = sale.programa.getSemanticDiagnostics(fuente);
      sale.avisos = d.slice().sort(function (a, b) { return a.start - b.start; });
      return sale;
    }

    function donde(c, aviso) {
      var nodo = ts.getTokenAtPosition(c.fuente, aviso.start), r = { palabra: nodo.kind === ts.SyntaxKind.EndOfFileToken ? '' : nodo.getText(c.fuente) };
      if (r.palabra.length > 40) r.palabra = r.palabra.slice(0, 40) + '…';
      r.literal = nodo.kind === ts.SyntaxKind.StringLiteral || nodo.kind === ts.SyntaxKind.NumericLiteral;
      r.esTipo = !!nodo.parent && ts.isTypeReferenceNode(nodo.parent);
      r.opciones = function (t) { // las de un «type» hecho de textos: type Estado = 'activo' | 'pausado'
        var a = c.fuente.statements.filter(function (s) { return ts.isTypeAliasDeclaration(s) && s.name.text === t && ts.isUnionTypeNode(s.type) && s.type.types.every(ts.isLiteralTypeNode); })[0];
        return a && a.type.types.map(function (x) { return x.getText(c.fuente); });
      };
      var n = nodo;
      if (n.parent && ts.isPropertyAccessExpression(n.parent)) r.antes = n.parent.expression.getText(c.fuente);
      for (; n && !ts.isSourceFile(n); n = n.parent) {
        if (!r.llama && ts.isCallExpression(n) && n.expression.getEnd() <= aviso.start + (n.expression === nodo || n.expression.getStart(c.fuente) <= aviso.start ? 1e9 : 0)) r.llama = n.expression.getText(c.fuente);
        if (!r.nombre && !r.vuelve && ts.isArrayLiteralExpression(n) && n.getStart(c.fuente) < aviso.start) r.lista = true;
        if (r.lista) continue;
        if (!r.nombre && !r.vuelve && ts.isReturnStatement(n)) r.vuelve = true;
        if (!r.nombre && !r.vuelve && (ts.isVariableDeclaration(n) || ts.isPropertyAssignment(n)) && n.name) {
          r.nombre = n.name.getText(c.fuente);
          var v = n.initializer; r.literal = !!v && (ts.isStringLiteral(v) || ts.isNumericLiteral(v));
        }
        if (!r.nombre && !r.vuelve && ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) { r.nombre = n.left.getText(c.fuente); r.literal = ts.isStringLiteral(n.right) || ts.isNumericLiteral(n.right); }
        if (ts.isFunctionLike(n) || ts.isBlock(n)) break;
      }
      if (aviso.code === 2362 || aviso.code === 2363) {
        var e = nodo; while (e.parent && e.parent.getStart(c.fuente) === aviso.start && e.parent.getEnd() <= aviso.start + aviso.length) e = e.parent;
        try { r.tipoDe = c.programa.getTypeChecker().typeToString(c.programa.getTypeChecker().getTypeAtLocation(e)); } catch (x) { /* sin ese detalle */ }
      }
      return r;
    }

    function enEspanol(c, aviso, codigo) {
      var l = c.fuente.getLineAndCharacterOfPosition(aviso.start).line + 1, lineas = codigo.split('\n');
      while (l > 1 && !(lineas[l - 1] || '').trim()) l--; // un aviso al final señala la última línea escrita
      var m = ts.flattenDiagnosticMessageText(aviso.messageText, '\n');
      return { linea: l, mensaje: explicar(aviso.code, m, donde(c, aviso), lineas[l - 1] || '', ts), original: 'TS' + aviso.code + ': ' + m.split('\n')[0] };
    }

    // De la línea del JavaScript a la que escribió el alumno. Un mapa de origen guarda diferencias en base 64.
    function lineasDeOrigen(mapa) {
      var B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', linea = 0;
      return JSON.parse(mapa).mappings.split(';').map(function (fila) {
        var primera = null;
        fila.split(',').forEach(function (trozo) {
          var campos = [], v = 0, s = 0;
          for (var i = 0; i < trozo.length; i++) {
            var d = B.indexOf(trozo[i]); v += (d & 31) << s; s += 5;
            if (!(d & 32)) { campos.push(v & 1 ? -(v >> 1) : v >> 1); v = 0; s = 0; }
          }
          if (campos.length > 3) { linea += campos[2]; if (primera === null) primera = linea + 1; }
        });
        return primera;
      });
    }

    // «entradas» cambia el valor con que se crean esas variables. null si alguna no se crea en su propia línea.
    function conEntradas(codigo, entradas) {
      var no = null;
      Object.keys(entradas || {}).forEach(function (n) {
        var re = new RegExp('^([ \\t]*(?:const|let|var)[ \\t]+' + n + '[ \\t]*(?::[^=\\n]+)?=(?!=)[ \\t]*)(?:"[^"\\n]*"|\'[^\'\\n]*\'|\\[[^\\]]*\\]|[^\\n;])*', 'm');
        if (!re.test(codigo)) no = no || n;
        else codigo = codigo.replace(re, function (_, a) { return a + JSON.stringify(entradas[n]); });
      });
      return { codigo: codigo, falta: no };
    }

    // pruebas: llamadas que se hacen al terminar, como «doble(7)», para saber qué devuelven.
    function correr(codigo, entradas, pruebas) {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      var r = { texto: '', error: null, preparado: false, falta: null, pruebas: [] }, salida = [], largo = 0;
      if (codigo.length > MAX_CODIGO) { r.error = { linea: 1, mensaje: 'El programa es demasiado largo para este editor.', original: '' }; return r; }
      var cambio = conEntradas(codigo, entradas), c;
      r.falta = cambio.falta;
      try { c = compilar(cambio.codigo); } catch (e) {
        r.error = { linea: 1, mensaje: 'El programa es demasiado enredado para este editor.', original: '' }; return r;
      }
      r.compilado = c;
      if (c.avisos.length) { r.error = enEspanol(c, c.avisos[0], cambio.codigo); return r; }
      var suelto = c.fuente.statements.filter(function (s) { return ts.isImportDeclaration(s) || ts.isExportDeclaration(s) || ts.isExportAssignment(s) || (ts.canHaveModifiers(s) && (ts.getModifiers(s) || []).some(function (x) { return x.kind === ts.SyntaxKind.ExportKeyword; })); })[0];
      if (suelto) { r.error = { linea: c.fuente.getLineAndCharacterOfPosition(suelto.getStart(c.fuente)).line + 1, mensaje: 'En este editor el programa es un solo archivo: no se usan `import` ni `export`.', original: '' }; return r; }
      c.programa.emit(c.fuente);
      r.preparado = true;
      function escribe(s) {
        largo += s.length + 1;
        if (largo > MAX_SALIDA) { var e = new Error('demasiado texto'); e.nexus = 'El programa muestra demasiado texto. Revisa el ciclo.'; throw e; }
        salida.push(s);
      }
      var consola = { log: function () { escribe(Array.prototype.map.call(arguments, function (a) { return formatear(a, false, 0); }).join(' ')); } };
      var js = c.js.replace(/^export \{\};?$/m, '').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '');
      var cola = '\n;return [' + (pruebas || []).map(function (p) { return 'function () { return (' + p + '); }'; }).join(', ') + '];';
      function anota(e) {
        var m = /(?:<anonymous>|> Function):(\d+):\d+/.exec(String((e && e.stack) || '')), l = null;
        if (m) l = lineasDeOrigen(c.mapa)[Number(m[1]) - 3] || null;
        var t = String((e && e.message) || e), nombre = (e && e.name) || 'Error';
        return {
          linea: l, original: e && e.nexus ? '' : nombre + ': ' + t,
          mensaje: (e && e.nexus) || (nombre === 'RangeError' && /call stack|recursion/i.test(t) ? 'Una función se llama a sí misma sin parar. Necesita una condición para terminar.'
            : nombre === 'InternalError' ? 'Una función se llama a sí misma sin parar. Necesita una condición para terminar.'
              : nombre === 'TypeError' && /undefined|null/.test(t) ? 'Aquí se usa un dato que falta (`undefined`).'
                : 'El programa se detuvo con este aviso: ' + t)
        };
      }
      try {
        // Dos líneas van por delante del programa: la cabecera que pone el navegador y «use strict».
        var hechas = new Function('console', js + cola)(consola); // eslint-disable-line no-new-func
        r.texto = salida.join('\n') + (salida.length ? '\n' : '');
        r.pruebas = hechas.map(function (f) { try { return { valor: f() }; } catch (e) { return { error: anota(e) }; } });
      } catch (e) {
        r.texto = salida.join('\n') + (salida.length ? '\n' : '');
        r.error = anota(e);
      }
      return r;
    }

    // Los tipos que escribió el alumno: { clase, tipo, escrito } o null si ese nombre no existe.
    function tipoDe(r, nombre) {
      var c = r.compilado, ver = c.programa.getTypeChecker(), dado = null;
      (function busca(n) {
        ts.forEachChild(n, function (h) {
          if (dado) return;
          if ((ts.isVariableDeclaration(h) || ts.isFunctionDeclaration(h) || ts.isInterfaceDeclaration(h) || ts.isTypeAliasDeclaration(h)) && h.name && h.name.getText(c.fuente) === nombre) {
            dado = { clase: ts.isVariableDeclaration(h) ? 'variable' : ts.isFunctionDeclaration(h) ? 'funcion' : 'tipo', escrito: ts.isTypeAliasDeclaration(h) || ts.isInterfaceDeclaration(h) || !!h.type, tipo: ver.typeToString(ver.getTypeAtLocation(h)) };
          }
          busca(h);
        });
      })(c.fuente);
      return dado;
    }
    // El primer aviso que aparece al añadir esa línea al programa del alumno, o null si TypeScript la acepta.
    function alAnadir(codigo, linea) {
      var c = compilar(codigo + '\n' + linea + '\n');
      return c.avisos.length ? enEspanol(c, c.avisos[0], codigo + '\n' + linea) : null;
    }
    return { correr: correr, tipoDe: tipoDe, alAnadir: alAnadir };
  }

  if (typeof module === 'object' && module.exports) module.exports = { fabrica: fabrica, formatear: formatear };
  else {
    var base = raiz.BASE + 'lenguajes/typescript/typescript-6.0.3/';
    raiz.importScripts(base + 'typescript.js', base + 'lib.js');
    raiz.NexusTypeScript = fabrica(raiz.ts, raiz.NexusTypeScriptLib);
    raiz.NexusTypeScript.formatear = formatear;
  }
})(typeof self !== 'undefined' ? self : this);
