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

  // La línea del error dentro del código del alumno. new Function añade 3 líneas por delante
  // (la cabecera de la función y "use strict"). Chrome escribe <anonymous>:L:C y Firefox Function:L:C.
  function lineaJS(e) {
    var m = String(e && e.stack || '').match(/(?:<anonymous>|> Function):(\d+):\d+/);
    return m ? Math.max(1, parseInt(m[1], 10) - 3) : null;
  }

  function correrJS(codigo, leer) {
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
      fn = new Function('console', '"use strict";\n' + codigo + lectura);
    } catch (e) {
      r.error = { tipo: e.name || 'SyntaxError', mensaje: e.message, linea: null };
      return r;
    }
    try {
      var leidos = fn(consola);
      nombres.forEach(function (n) {
        var par = leidos[n];
        if (par && par[0]) {
          r.vars[n] = limpiar(par[1]);
          r.tipos[n] = tipoJS(par[1]);
        }
      });
    } catch (e) {
      r.error = { tipo: (e && e.name) || 'Error', mensaje: (e && e.message) || String(e), linea: lineaJS(e) };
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
    '    except BaseException as e:',
    '        linea = None',
    '        for f in traceback.extract_tb(e.__traceback__):',
    '            if f.filename == "<tu-codigo>":',
    '                linea = f.lineno',
    '        error = {"tipo": type(e).__name__, "mensaje": str(e), "linea": linea}',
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
    return pyodide.globals.get('__nexus_correr');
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
  function correrPY(correr, codigo, leer) {
    var r = JSON.parse(correr(codigo, leer || []));
    Object.keys(r.tipos).forEach(function (n) { r.tipos[n] = TIPOS_PY[r.tipos[n]] || r.tipos[n]; });
    return r;
  }

  var api = { correrJS: correrJS, prepararPython: prepararPython, prepararAyudas: prepararAyudas, correrPY: correrPY, PRELUDIO_PY: PRELUDIO_PY };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.NexusCorrer = api;
})(typeof self !== 'undefined' ? self : this);
