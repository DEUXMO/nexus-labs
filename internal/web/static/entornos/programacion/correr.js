// Ejecuta el código del alumno y devuelve { salida: [líneas], vars: {}, tipos: {}, error: null | {tipo, mensaje, linea} }.
// La usan el trabajador del entorno (navegador) y las pruebas automáticas (Node), igual que comprobar.js.
(function (raiz) {
  'use strict';

  // ---------- JavaScript ----------

  function formatear(v, dentro) {
    if (typeof v === 'string') return dentro ? "'" + v + "'" : v;
    if (v === undefined) return 'undefined';
    if (v === null || typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (typeof v === 'function') return '[Function]';
    if (Array.isArray(v)) return '[ ' + v.map(function (x) { return formatear(x, true); }).join(', ') + ' ]';
    try {
      var claves = Object.keys(v);
      return '{ ' + claves.map(function (k) { return k + ': ' + formatear(v[k], true); }).join(', ') + ' }';
    } catch (e) { return String(v); }
  }

  function tipoJS(v) {
    if (Array.isArray(v)) return 'lista';
    if (v === null) return 'nada';
    var t = typeof v;
    return ({ string: 'texto', number: 'numero', boolean: 'booleano', undefined: 'indefinido', object: 'objeto', function: 'funcion' })[t] || t;
  }

  // Los valores salen del trabajador con postMessage, que no puede copiar funciones: se marcan.
  function limpiar(v) {
    if (typeof v === 'function') return { __nexus_funcion: true };
    if (Array.isArray(v)) return v.map(limpiar);
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = limpiar(v[k]); });
      return o;
    }
    return v;
  }

  var ES_NOMBRE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

  // ---------- Varios archivos en JavaScript ----------
  // Aquí no hay módulos de verdad (el código corre con new Function), así que import y export se cambian por su
  // equivalente sin mover ninguna línea. Un archivo se ejecuta una vez, al traerlo por primera vez.

  function fallaArchivo(mensaje) { var e = new Error(mensaje); e.name = 'Archivo'; return e; }

  function sinModulos(codigo) {
    var salen = [];
    function lista(nombres) { return nombres.split(',').map(function (x) { return x.trim().split(/\s+/)[0]; }).filter(Boolean); }
    var js = codigo
      .replace(/^([ \t]*)import\s*\{([^}]*)\}\s*from\s*(['"])([^'"\n]+)\3[ \t]*;?/gm, function (_, sangria, n, q, de) {
        return sangria + 'const {' + n.replace(/([\w$]+)\s+as\s+([\w$]+)/g, '$1: $2') + '} = __traer(' + JSON.stringify(de) + ', ' + JSON.stringify(lista(n)) + ');';
      })
      .replace(/^import\s+(\*\s*as\s+)?([\w$]+)\s+from\s*(['"])([^'"\n]+)\3(?:[ \t]*with[ \t]*\{[^}\n]*\})?[ \t]*;?/gm, function (_, todo, n, q, de) {
        return 'const ' + n + ' = __traer(' + JSON.stringify(de) + ', ' + (todo ? '[]' : 'null') + ');';
      })
      .replace(/^export\s+((?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+))/gm, function (_, resto, n) { salen.push(n); return resto; })
      .replace(/^export\s*\{([^}]*)\}[ \t]*;?/gm, function (todo, n) { salen = salen.concat(lista(n)); return todo.replace(/[^\n]/g, ' '); });
    return { js: js, salen: salen };
  }

  function traedor(archivos, consola) {
    var hechos = {};
    var enCurso = {};
    // nombres: los que se piden entre llaves; null si se trae el archivo entero, que solo vale para los datos.
    return function traer(ruta, nombres) {
      var n = ruta.replace(/^\.\//, '');
      if (!Object.prototype.hasOwnProperty.call(archivos, n)) throw fallaArchivo('No existe el archivo «' + ruta + '». Revisa cómo se llama en el explorador.');
      if (n === ruta) throw fallaArchivo('Al archivo «' + ruta + '» le falta ./ delante: "./' + n + '".');
      if (enCurso[n]) throw fallaArchivo('Los archivos se piden uno al otro en círculo. Quita uno de los import.');
      if (!hechos[n]) {
        enCurso[n] = true;
        try {
          if (/\.json$/.test(n)) hechos[n] = { datos: JSON.parse(archivos[n]) };
          else {
            var m = sinModulos(archivos[n]);
            hechos[n] = new Function('console', '__traer', '"use strict";\n' + m.js + '\n;return {' + m.salen.join(', ') + '};\n//# sourceURL=' + n)(consola, traer);
          }
        } catch (e) {
          if (e && typeof e === 'object' && !e.__archivo && !lugarJS(e, archivos)) e.__archivo = n;
          throw e;
        } finally { enCurso[n] = false; }
      }
      if (/\.json$/.test(n)) {
        if (nombres) throw fallaArchivo('Un archivo de datos se trae entero, sin llaves: import datos from "./' + n + '" with { type: "json" };');
        return hechos[n].datos;
      }
      if (!nombres) throw fallaArchivo('Lo que traes de ' + n + ' va entre llaves: import { nombre } from "./' + n + '";');
      nombres.forEach(function (x) {
        if (Object.prototype.hasOwnProperty.call(hechos[n], x)) return;
        throw fallaArchivo(new RegExp('\\b(function|const|let|class)\\s+' + x.replace(/\$/g, '\\$') + '\\b').test(archivos[n])
          ? n + ' tiene ' + x + ', pero no la comparte: escribe export delante.' : 'En ' + n + ' no hay nada llamado ' + x + '. Revisa el nombre.');
      });
      return hechos[n];
    };
  }

  // Si el error salió de otro archivo, cuál y en qué línea. Los navegadores lo llaman como diga sourceURL.
  function lugarJS(e, archivos) {
    var pila = String(e && e.stack || '');
    var m = /(?:\(|@|at )([\w.-]+\.js):(\d+):\d+/.exec(pila);
    var propio = pila.search(/<anonymous>:\d+|> Function:\d+/);
    if (!m || !Object.prototype.hasOwnProperty.call(archivos || {}, m[1]) || (propio >= 0 && propio < m.index)) return null;
    return { archivo: m[1], linea: Math.max(1, parseInt(m[2], 10) - 3) };
  }

  // La línea del error dentro del código del alumno. new Function añade 3 líneas por delante
  // (la cabecera de la función y "use strict"). Chrome escribe <anonymous>:L:C y Firefox Function:L:C.
  function lineaJS(e) {
    var m = String(e && e.stack || '').match(/(?:<anonymous>|> Function):(\d+):\d+/);
    if (m) return Math.max(1, parseInt(m[1], 10) - 3);
    // Safari no dice la línea en la pila, sino en «line».
    return e && e.name !== 'SyntaxError' && typeof e.line === 'number' ? Math.max(1, e.line - 3) : null;
  }

  // archivos: los demás archivos del programa, { nombre: contenido }, o nada si el programa es uno solo.
  function correrJS(codigo, leer, archivos) {
    var salida = [];
    var consola = {
      log: function () { salida.push(Array.prototype.map.call(arguments, function (a) { return formatear(a, false); }).join(' ')); }
    };
    consola.info = consola.warn = consola.error = consola.log;
    consola.__n = {}; // resultados de las llamadas de prueba (comprobar.js), aunque una falle
    var nombres = (leer || []).filter(function (n) { return ES_NOMBRE.test(n); });
    // Al final del programa se leen las variables pedidas; si no existen, se anota que faltan.
    var lectura = '\n;return {' + nombres.map(function (n) {
      return JSON.stringify(n) + ': (function(){ try { return [true, ' + n + ']; } catch (e) { return [false]; } })()';
    }).join(', ') + '};';
    var r = { salida: salida, vars: {}, tipos: {}, error: null };
    var fn;
    try {
      if (archivos) codigo = sinModulos(codigo).js;
      fn = new Function('console', '__traer', '"use strict";\n' + codigo + lectura);
    } catch (e) {
      r.error = { tipo: e.name || 'SyntaxError', mensaje: e.message, linea: null };
      return r;
    }
    try {
      var leidos = fn(consola, archivos ? traedor(archivos, consola) : undefined);
      nombres.forEach(function (n) {
        var par = leidos[n];
        if (par && par[0]) {
          r.vars[n] = limpiar(par[1]);
          r.tipos[n] = tipoJS(par[1]);
        }
      });
    } catch (e) {
      r.error = { tipo: (e && e.name) || 'Error', mensaje: ((e && e.message) || String(e)).replace(/^Can't find variable: (\S+)$/, '$1 is not defined'), linea: lineaJS(e) };
      var otro = archivos && (lugarJS(e, archivos) || (e && e.__archivo && { archivo: e.__archivo, linea: lineaJS(e) }));
      if (otro) { r.error.archivo = otro.archivo; r.error.linea = otro.linea; }
      // En Safari, si falla una función ya traída, no se sabe de qué archivo es la línea: mejor no decirla.
      else if (archivos && e && typeof e.line === 'number') r.error.linea = null;
    }
    Object.keys(consola.__n).forEach(function (k) {
      r.vars['__nexus_' + k] = limpiar(consola.__n[k]);
      r.tipos['__nexus_' + k] = tipoJS(consola.__n[k]);
    });
    return r;
  }

  // ---------- Python (con Pyodide) ----------

  var PRELUDIO_PY = [
    'import sys, io, json, traceback',
    '__nexus_carpeta = "/tmp/nexus-archivos"',
    // Los demás archivos del programa se escriben en una carpeta, y Python los importa y los abre como siempre.
    'def __nexus_archivos(texto):',
    '    import os, importlib',
    '    sys.dont_write_bytecode = True',
    '    os.makedirs(__nexus_carpeta, exist_ok=True)',
    '    os.chdir(__nexus_carpeta)',
    '    for n in os.listdir():',
    '        os.remove(n)',
    '    for n, c in json.loads(texto).items():',
    '        with open(n, "w", encoding="utf-8") as f:',
    '            f.write(c)',
    '    if __nexus_carpeta not in sys.path:',
    '        sys.path.insert(0, __nexus_carpeta)',
    '    for n, m in list(sys.modules.items()):',
    '        if str(getattr(m, "__file__", "")).startswith(__nexus_carpeta):',
    '            del sys.modules[n]',
    '    importlib.invalidate_caches()',
    'def __nexus_correr(codigo, leer):',
    '    salida = io.StringIO()',
    '    ns = {"__name__": "__main__"}',
    '    error = None',
    '    viejo = sys.stdout',
    '    sys.stdout = salida',
    '    try:',
    '        exec(compile(codigo, "<tu-codigo>", "exec"), ns)',
    '    except SyntaxError as e:',
    '        error = {"tipo": type(e).__name__, "mensaje": str(e.msg), "linea": e.lineno}',
    '        if str(e.filename).startswith(__nexus_carpeta):',
    '            error["archivo"] = e.filename.split("/")[-1]',
    '    except BaseException as e:',
    '        linea = archivo = None',
    '        for f in traceback.extract_tb(e.__traceback__):',
    '            if f.filename == "<tu-codigo>":',
    '                linea, archivo = f.lineno, None',
    '            elif f.filename.startswith(__nexus_carpeta):',
    '                linea, archivo = f.lineno, f.filename.split("/")[-1]',
    '        error = {"tipo": type(e).__name__, "mensaje": str(e), "linea": linea}',
    '        if archivo:',
    '            error["archivo"] = archivo',
    '    finally:',
    '        sys.stdout = viejo',
    '    valores, tipos = {}, {}',
    '    for n in leer:',
    '        if n in ns:',
    '            v = ns[n]',
    '            tipos[n] = type(v).__name__',
    '            if callable(v):',
    '                valores[n] = {"__nexus_funcion": True}',
    '                continue',
    '            try:',
    '                json.dumps(v)',
    '                valores[n] = v',
    '            except Exception:',
    '                valores[n] = repr(v)',
    '    lineas = salida.getvalue().split("\\n")',
    '    if lineas and lineas[-1] == "":',
    '        lineas.pop()',
    '    return json.dumps({"salida": lineas, "vars": valores, "tipos": tipos, "error": error})',
    ''
  ].join('\n');

  // Ayudas de los retos que se escriben desde cero. Leer el código no lo ejecuta; solo
  // __nexus_pasos lo corre otra vez, y se para al llegar al máximo de pasos.
  var AYUDAS_PY = [
    'import ast, builtins, difflib, types',
    'def __nexus_nombres(arbol):',
    '    creados, usados = set(), []',
    '    for n in ast.walk(arbol):',
    '        if isinstance(n, ast.Name):',
    '            if isinstance(n.ctx, ast.Load):',
    '                usados.append(n)',
    '            else:',
    '                creados.add(n.id)',
    '        elif isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):',
    '            creados.add(n.name)',
    '        elif isinstance(n, ast.arg):',
    '            creados.add(n.arg)',
    '        elif isinstance(n, ast.alias):',
    '            creados.add((n.asname or n.name).split(".")[0])',
    '        elif isinstance(n, ast.ExceptHandler) and n.name:',
    '            creados.add(n.name)',
    '        elif isinstance(n, (ast.MatchAs, ast.MatchStar)) and n.name:',
    '            creados.add(n.name)',
    '        elif isinstance(n, ast.MatchMapping) and n.rest:',
    '            creados.add(n.rest)',
    '    return creados, usados',
    'def __nexus_revisar(codigo):',
    '    try:',
    '        arbol = compile(codigo, "<tu-codigo>", "exec", ast.PyCF_ONLY_AST)',
    '    except SyntaxError as e:',
    '        return json.dumps({"tipo": type(e).__name__, "mensaje": str(e.msg), "linea": e.lineno})',
    '    except Exception:',
    '        return "null"',
    '    creados, usados = __nexus_nombres(arbol)',
    '    if "*" in creados:',
    '        return "null"',
    '    conocidos = creados | set(dir(builtins))',
    '    faltan = [n for n in usados if n.id not in conocidos and not n.id.startswith("__")]',
    '    if not faltan:',
    '        return "null"',
    '    n = min(faltan, key=lambda x: (x.lineno, x.col_offset))',
    '    linea = codigo.split("\\n")[n.lineno - 1].encode("utf-8")',
    '    desde = len(linea[:n.col_offset].decode("utf-8"))',
    '    parecidos = difflib.get_close_matches(n.id, sorted(creados), 1, 0.7) or difflib.get_close_matches(n.id, ["print", "input", "int", "str", "float", "bool", "type", "len", "round", "True", "False"], 1, 0.7)',
    '    return json.dumps({"tipo": "Nombre", "nombre": n.id, "parecido": parecidos[0] if parecidos else "", "linea": n.lineno, "desde": desde, "hasta": desde + len(n.id)})',
    'class __NexusFin(BaseException):',
    '    pass',
    'def __nexus_pasos(codigo, maximo):',
    '    pasos, ns, viejo = [], {"__name__": "__main__"}, sys.stdout',
    '    previa = None',
    '    def foto():',
    '        v = {}',
    '        for k, x in list(ns.items()):',
    '            if k.startswith("__") or callable(x) or isinstance(x, types.ModuleType):',
    '                continue',
    '            t = repr(x)',
    '            v[k] = t if len(t) <= 60 else t[:59] + "…"',
    '        return v',
    '    def seguir(marco, evento, dato):',
    '        nonlocal previa',
    '        if marco.f_code.co_filename != "<tu-codigo>" or marco.f_code.co_name != "<module>":',
    '            return None',
    '        if evento in ("line", "return") and previa is not None:',
    '            pasos.append({"linea": previa, "vars": foto()})',
    '            previa = None',
    '            if len(pasos) >= maximo:',
    '                raise __NexusFin()',
    '        if evento == "line":',
    '            previa = marco.f_lineno',
    '        return seguir',
    '    programa = compile(codigo, "<tu-codigo>", "exec")',
    '    sys.stdout = io.StringIO()',
    '    sys.settrace(seguir)',
    '    try:',
    '        exec(programa, ns)',
    '    except BaseException:',
    '        pass',
    '    finally:',
    '        sys.settrace(None)',
    '        sys.stdout = viejo',
    '    return json.dumps(pasos)',
    'def __nexus_mirar(codigo):',
    '    creados, usados = __nexus_nombres(ast.parse(codigo))',
    '    arbol = ast.parse(codigo)',
    '    leidos = {n.id for n in usados}',
    '    variables = []',
    '    for n in ast.walk(arbol):',
    '        if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store) and n.id not in variables:',
    '            variables.append(n.id)',
    '    con_true = any(isinstance(n, ast.Compare) and any(isinstance(o, (ast.Eq, ast.Is)) for o in n.ops) and any(isinstance(c, ast.Constant) and c.value is True for c in n.comparators) for n in ast.walk(arbol))',
    '    return json.dumps({"variables": variables, "sin_usar": [v for v in variables if v not in leidos], "con_true": con_true})',
    ''
  ].join('\n');

  var TIPOS_PY = { str: 'texto', int: 'entero', float: 'decimal', bool: 'booleano', list: 'lista', dict: 'diccionario', NoneType: 'nada' };

  function prepararPython(pyodide) {
    pyodide.runPython(PRELUDIO_PY);
    var correr = pyodide.globals.get('__nexus_correr');
    correr.nexusArchivos = pyodide.globals.get('__nexus_archivos');
    return correr;
  }

  // Las ayudas se preparan aparte, la primera vez que un reto desde cero las pide.
  function prepararAyudas(pyodide) {
    pyodide.runPython(AYUDAS_PY);
    var f = function (nombre) { return pyodide.globals.get(nombre); };
    var revisar = f('__nexus_revisar'), pasos = f('__nexus_pasos'), mirar = f('__nexus_mirar');
    return {
      revisar: function (codigo) { return JSON.parse(revisar(codigo)); },
      pasos: function (codigo) { return JSON.parse(pasos(codigo, 200)); },
      mirar: function (codigo) { return JSON.parse(mirar(codigo)); }
    };
  }

  // correrPY necesita la función que devuelve prepararPython (se prepara una sola vez).
  function correrPY(correr, codigo, leer, archivos) {
    if (archivos) correr.nexusArchivos(JSON.stringify(archivos));
    var r = JSON.parse(correr(codigo, leer || []));
    Object.keys(r.tipos).forEach(function (n) { r.tipos[n] = TIPOS_PY[r.tipos[n]] || r.tipos[n]; });
    return r;
  }

  var api = { correrJS: correrJS, prepararPython: prepararPython, prepararAyudas: prepararAyudas, correrPY: correrPY, PRELUDIO_PY: PRELUDIO_PY };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusCorrer = api;
})(typeof self !== 'undefined' ? self : this);
