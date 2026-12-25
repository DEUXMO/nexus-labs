// Motor de Lua: es el Lua de verdad (5.4), compilado a WebAssembly por Wasmoon (licencia MIT), en wasmoon-1.16.0/.
// Aquí se le pone una caja (sin archivos, sin red, con tope de pasos, memoria y texto) y sus errores se explican
// en español. Cada ejecución estrena un Lua nuevo: nada pasa de un programa a otro.
(function (raiz) {
  'use strict';

  var MAX_CODIGO = 65536;
  var MAX_SALIDA = 20000;
  var MAX_PASOS = 30000000;
  var MAX_MEMORIA = 48 * 1024 * 1024;

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------- La caja ----------

  // El programa del alumno corre con su propia lista de funciones: no ve io, os, debug, require ni las de aquí.
  var GUION = [
    'local codigo, nombres, maxSalida, maxPasos = ...',
    'local tostring, type, load, xpcall, error, concat, match, sethook = tostring, type, load, xpcall, error, table.concat, string.match, debug.sethook',
    'local pack, unpack, pcall = table.pack, table.unpack, pcall',
    'local parado', // por qué se detuvo el programa; un pcall del alumno no puede taparlo
    'local salida, largo, vistos = {}, 0, {}',
    'local function escribir(s)',
    '  s = s:gsub("[\\0\\1\\2]", "")', // sirven para separar lo que se devuelve
    '  largo = largo + #s',
    '  if largo > maxSalida then parado = parado or "NEXUS_SALIDA"; error(parado, 0) end',
    '  salida[#salida + 1] = s',
    'end',
    'local caja = {}',
    'for _, n in ipairs({"assert","error","getmetatable","ipairs","next","pairs","pcall","rawequal","rawget","rawlen","rawset","select","setmetatable","tonumber","tostring","type","xpcall","_VERSION"}) do caja[n] = _G[n] end',
    'for _, n in ipairs({"string","table","math","utf8"}) do',
    '  local t = {}',
    '  for k, v in pairs(_G[n]) do t[k] = v end',
    '  caja[n] = t',
    'end',
    'caja.string.dump = nil',
    'caja._G = caja',
    'caja.print = function(...)',
    '  local a = pack(...)',
    '  for i = 1, a.n do a[i] = tostring(a[i]) end',
    '  escribir(concat(a, "\\t") .. "\\n")',
    'end',
    'caja.io = { write = function(...)',
    '  local a = pack(...)',
    '  for i = 1, a.n do',
    '    if type(a[i]) ~= "string" and type(a[i]) ~= "number" then error("bad argument #" .. i .. " to \'write\' (string expected, got " .. type(a[i]) .. ")", 2) end',
    '    escribir(tostring(a[i]))',
    '  end',
    'end }',
    'local function vigilada(f)',
    '  return function(...)',
    '    local r = pack(f(...))',
    '    if parado then error(parado, 0) end',
    '    return unpack(r, 1, r.n)',
    '  end',
    'end',
    'caja.pcall, caja.xpcall = vigilada(pcall), vigilada(xpcall)',
    'local extra = ""',
    'if nombres ~= "" then',
    '  caja.__nexus_ver = function(n, v) vistos[#vistos + 1] = n; vistos[#vistos + 1] = type(v); vistos[#vistos + 1] = tostring(v) end',
    '  for n in nombres:gmatch("%S+") do extra = extra .. "\\n__nexus_ver(\\"" .. n .. "\\", " .. n .. ")" end',
    'end',
    'local f, e = load(codigo .. extra, "=main.lua", "t", caja)',
    'if not f then return "sintaxis", e, "", "" end',
    'local pasos = 0',
    'sethook(function() pasos = pasos + 100000; if pasos > maxPasos then parado = parado or "main.lua:" .. debug.getinfo(2, "l").currentline .. ": NEXUS_PASOS"; error(parado, 0) end end, "", 100000)',
    'local bien, fallo = xpcall(f, function(m) if type(m) ~= "string" then return "main.lua:0: error " .. tostring(m) end return m end)',
    'sethook()',
    'return bien and "bien" or "fallo", bien and "" or tostring(fallo), concat(vistos, "\\2"), concat(salida)'
  ].join('\n');

  // ---------- Los errores, en español ----------

  var SEPARADO = {
    '!': 'En Lua, «distinto» se escribe `~=`, y «no» se escribe `not`.', '!=': 'En Lua, «distinto» se escribe `~=`.',
    '//': 'En Lua las notas empiezan por dos guiones: `--`.', '&': 'En Lua, «y» se escribe `and`.', '&&': 'En Lua, «y» se escribe `and`.',
    '|': 'En Lua, «o» se escribe `or`.', '||': 'En Lua, «o» se escribe `or`.', '#': 'En Lua las notas empiezan por dos guiones: `--`.',
    '{': 'En Lua los bloques no llevan llaves: van entre `then` y `end`.', '}': 'En Lua los bloques no llevan llaves: se cierran con `end`.'
  };
  var DE_OTRO = {
    Print: 'Se escribe `print`, todo en minúsculas.', PRINT: 'Se escribe `print`, todo en minúsculas.', printf: 'En Lua se escribe `print`, sin la f.',
    println: 'En Lua se escribe `print`: ya salta de línea solo.', echo: 'En Lua, para mostrar algo se usa `print`.', prin: 'Se escribe `print`.', pint: 'Se escribe `print`.', prnt: 'Se escribe `print`.',
    'var': 'En Lua, para crear una variable se escribe `local`: `local edad = 20`.', 'let': 'En Lua, para crear una variable se escribe `local`: `local edad = 20`.',
    'const': 'En Lua, para crear una variable se escribe `local`: `local edad = 20`.', 'int': 'En Lua no se dice el tipo: `local edad = 20`.', 'string': 'En Lua no se dice el tipo: `local nombre = "Ana"`.',
    'elif': 'En Lua se escribe `elseif`, en una sola palabra.', 'input': 'Pedir datos con el teclado llega en otro nivel.', 'os': '`os` no está disponible en este editor.', 'require': '`require` no está disponible en este editor.',
    'Local': 'Se escribe `local`, todo en minúsculas.', 'If': 'Se escribe `if`, todo en minúsculas.', 'Else': 'Se escribe `else`, todo en minúsculas.', 'End': 'Se escribe `end`, todo en minúsculas.'
  };
  var TIPOS = { number: 'un número', string: 'un texto', boolean: 'un sí o no', table: 'una tabla', 'function': 'una función', nil: 'nada (`nil`)' };

  function cual(m) {
    var c = /\((global|local|upvalue|field|method|constant) '([^']*)'\)/.exec(m);
    return c ? { clase: c[1], n: c[2] } : null;
  }
  function vacia(c) {
    if (!c) return 'Aquí se usa algo que no tiene ningún valor (`nil`). Revisa que los nombres estén escritos igual que donde los creaste.';
    if (tiene(DE_OTRO, c.n)) return DE_OTRO[c.n];
    if (c.clase === 'field') return 'El campo `' + c.n + '` no tiene ningún valor (`nil`). Revisa que esté bien escrito.';
    return 'La variable `' + c.n + '` no tiene ningún valor (`nil`). Revisa que esté escrita igual que donde la creaste, y que la crees antes de usarla.';
  }

  function explicar(m, lineas, l) {
    var x, c = cual(m);
    var linea = lineas[l - 1] || '';
    var otro = /^\s*([A-Za-z_]\w*)/.exec(linea);
    if (/NEXUS_PASOS/.test(m)) return 'Tu programa dio demasiadas vueltas y se detuvo. Suele pasar con un ciclo que nunca termina.';
    if (/NEXUS_SALIDA/.test(m)) return 'El programa muestra demasiado texto.';
    if (/not enough memory|string too large/.test(m)) return 'El programa pidió demasiada memoria y se detuvo. Suele pasar con un ciclo o una función que nunca termina.';
    if (/stack overflow|C stack/.test(m)) return 'Una función se llama a sí misma sin parar. Necesita una condición para terminar.';
    if (/[“”‘’«»]/.test(linea) && /near '<\\/.test(m)) return 'Esas comillas son de un procesador de textos. En Lua se usan las comillas rectas: `"`.';
    if (/near '<\\/.test(m)) return 'Los nombres en Lua se escriben sin tildes ni ñ. Dentro de un texto, entre comillas, sí puedes usarlas.';
    if (/^unfinished string/.test(m)) return 'A este texto le falta la comilla del final.';
    if (/^unfinished long/.test(m)) return 'Este texto o nota empieza con `[[` y nunca se cierra con `]]`.';
    if (/^invalid escape/.test(m)) return 'La barra `\\` dentro de un texto es especial. Para escribir una barra, pon dos: `\\\\`.';
    if ((x = /^malformed number near '([^']*)'/.exec(m))) return '`' + x[1] + '` no es un número ni un nombre. El nombre de una variable no puede empezar por un número.';
    if ((x = /^attempt to assign to const variable '([^']*)'/.exec(m))) return '`' + x[1] + '` es constante: su valor no se puede cambiar.';

    var cerca = (/near '?(.*?)'?$/.exec(m) || [])[1];
    // La palabra que abre la línea es de otro lenguaje.
    if (cerca !== undefined && otro && tiene(DE_OTRO, otro[1]) && !/^\s*\w+\s*=/.test(linea)) return DE_OTRO[otro[1]];
    if (/=[<>]/.test(linea) && cerca === '=') return 'Se escribe `>=` o `<=`: el igual va después.';
    if (/[^=~<>]=[^=]/.test(linea.replace(/"[^"]*"|'[^']*'/g, '')) && /^\s*(if|elseif)\b/.test(linea) && cerca === '=') return 'Para comparar se usan dos iguales: `==`. Uno solo guarda un valor.';
    if (cerca !== undefined && tiene(SEPARADO, cerca)) return SEPARADO[cerca];
    if (/(\+\+|--$|[-+*/]=)/.test(linea.replace(/"[^"]*"|'[^']*'/g, '')) && /[-+*/=]/.test(cerca || '')) return 'En Lua no existen `++` ni `+=`. Se escribe completo: `puntos = puntos + 1`.';
    if ((x = /^'end' expected \(to close '(\w+)' at line (\d+)\)/.exec(m))) return 'Falta un `end` que cierre el `' + x[1] + '` de la línea ' + x[2] + '.' + (lineas.some(function (t) { return /\belse\s+if\b/.test(t); }) ? ' Si escribiste `else if`, prueba con `elseif`, en una sola palabra.' : '');
    if (/^'end' expected/.test(m)) return cerca === '<eof>' ? 'Falta un `end` al final. Cada `if` necesita el suyo.' : 'Antes de `' + cerca + '` falta un `end`.';
    if (/^'then' expected/.test(m)) return 'Después de la condición del `if` va la palabra `then`.';
    if (/^'do' expected/.test(m)) return 'Después de la condición del ciclo va la palabra `do`.';
    if (/^<eof> expected near 'end'/.test(m) || /^'<eof>' expected near 'end'/.test(m)) return 'Sobra un `end`: no hay nada abierto que cerrar.';
    if (/^'?<eof>'? expected/.test(m)) return '`' + cerca + '` está fuera de lugar. Revisa si sobra un `end` antes.';
    if (/^'\)' expected/.test(m)) {
      var antes = (lineas[l - 2] || '').replace(/"[^"]*"|'[^']*'|--.*$/g, '');
      if (antes.split('(').length > antes.split(')').length) return 'En la línea anterior falta un paréntesis `)` que cierre.';
      if (cerca !== '<eof>' && /^["'\w]/.test(cerca) && linea.indexOf(cerca.replace(/^['"]|['"]$/g, '')) >= 0) return 'Falta algo antes de ' + (/^["']/.test(cerca) ? 'ese texto' : '`' + cerca + '`') + '. Para unir un texto con otra cosa se usan dos puntos seguidos: `..`. Si ya terminaste, falta el paréntesis `)`.';
      return 'Falta un paréntesis `)` que cierre.';
    }
    if (/^'=' expected/.test(m) || /^syntax error/.test(m)) {
      if (otro && tiene(DE_OTRO, otro[1])) return DE_OTRO[otro[1]];
      return 'Esta línea está incompleta: no guarda nada ni llama a ninguna función. Para guardar se usa `=`; para mostrar, `print(...)`.';
    }
    if (/^<name> expected/.test(m)) return 'Después de `local` va el nombre de la variable, y `' + cerca + '` no puede ser un nombre.';
    if (/^unexpected symbol/.test(m)) return cerca === '<eof>' ? 'El programa se acaba antes de tiempo: aquí falta un valor.' : 'No esperaba `' + cerca + '` aquí. Revisa si falta un valor o unas comillas justo antes.';

    if (/^attempt to call/.test(m)) {
      if (c && tiene(DE_OTRO, c.n)) return DE_OTRO[c.n];
      return c ? 'No existe ninguna función llamada `' + c.n + '`. Revisa que esté bien escrita: las mayúsculas también cuentan.' : 'Aquí se intenta llamar a algo que no es una función.';
    }
    if ((x = /^attempt to concatenate an? (\w+) value/.exec(m))) return x[1] === 'nil' ? vacia(c) : 'Con `..` se unen textos y números, y aquí hay ' + (TIPOS[x[1]] || 'otra cosa') + '. Usa `tostring(...)`.';
    if (/^attempt to index/.test(m)) return vacia(c);
    if ((x = /^attempt to perform arithmetic on an? (\w+) value/.exec(m))) return x[1] === 'nil' ? vacia(c) : 'Con ' + (TIPOS[x[1]] || 'eso') + ' no se puede hacer esa cuenta.' + (x[1] === 'string' ? ' Para unir textos se usan dos puntos seguidos: `..`.' : '');
    if (/^attempt to \w+ a '(string|\w+)' with a '(\w+)'/.test(m)) return 'Con un texto no se puede hacer esa cuenta. Para unir textos se usan dos puntos seguidos: `..`.';
    if (/^attempt to compare/.test(m)) return /nil/.test(m) ? 'Se compara algo que no tiene ningún valor (`nil`). Revisa que los nombres estén escritos igual que donde los creaste.' : 'No se puede saber cuál es mayor entre un texto y un número. Si el número está entre comillas, quítaselas.';
    if (/^attempt to (divide by zero|perform 'n(\/\/|%+)0')/.test(m)) return 'El programa divide entre cero, y eso lo detiene.';
    if (/no integer representation/.test(m)) return 'Aquí hace falta un número entero, sin decimales.';
    return 'Lua encontró un problema en esta línea.';
  }

  // ---------- Ejecutar ----------

  // «entradas» cambia el valor con que se crean esas variables. null si alguna no se crea en su propia línea.
  function conEntradas(codigo, entradas) {
    var falta = null;
    Object.keys(entradas || {}).forEach(function (n) {
      var re = new RegExp('^([ \\t]*(?:local[ \\t]+)?' + n + '[ \\t]*=(?!=)[ \\t]*)(?:"[^"\\n]*"|\'[^\'\\n]*\'|[^\\n;])*', 'm');
      if (!re.test(codigo)) falta = falta || n;
      else codigo = codigo.replace(re, function (_, a) { return a + (typeof entradas[n] === 'string' ? JSON.stringify(entradas[n]) : entradas[n]); });
    });
    return { codigo: codigo, falta: falta };
  }

  // «crear» devuelve la promesa de un Lua nuevo. ver: nombres de las variables que se quieren mirar al terminar.
  function hacerCorrer(crear) {
    return function (codigo, entradas, ver) {
      codigo = String(codigo).replace(/\r\n?/g, '\n');
      var r = { texto: '', datos: Object.create(null), error: null, preparado: false, sinValor: null };
      if (codigo.length > MAX_CODIGO) {
        r.error = { linea: 1, mensaje: 'El programa es demasiado largo para este editor.', original: '' };
        return Promise.resolve(r);
      }
      var cambio = conEntradas(codigo, entradas);
      r.sinValor = cambio.falta;
      return crear().then(function (lua) {
        var sale;
        try {
          lua.global.setMemoryMax(MAX_MEMORIA);
          lua.global.set('nexus_datos', [cambio.codigo, (ver || []).join(' ')]);
          sale = lua.doStringSync('local d = nexus_datos; nexus_datos = nil; return table.concat({(function(...) ' + GUION + '\nend)(d[1], d[2], ' + MAX_SALIDA + ', ' + MAX_PASOS + ')}, "\\1")');
        } catch (e) {
          sale = 'fallo\x01' + (/memory/.test(String(e && e.message)) ? 'not enough memory' : String(e && e.message)) + '\x01\x01';
        }
        try { lua.global.close(); } catch (e) { /* ya no se usa */ }
        var p = String(sale).split('\x01');
        r.preparado = p[0] !== 'sintaxis';
        r.texto = p.slice(3).join('');
        if (p[0] !== 'bien') {
          var m = /^main\.lua:(\d+): ([\s\S]*)$/.exec(p[1]);
          var lineas = codigo.split('\n');
          var l = m ? Math.min(Number(m[1]), lineas.length) : null;
          while (l > 1 && !lineas[l - 1].trim()) l--; // un aviso al final del programa señala la última línea escrita
          var texto = m ? m[2] : p[1];
          r.error = { linea: l || null, mensaje: explicar(texto, lineas, l || 0), original: /NEXUS_/.test(texto) ? '' : texto };
        }
        var v = p[2] ? p[2].split('\x02') : [];
        for (var i = 0; i + 2 < v.length; i += 3) {
          r.datos[v[i]] = { tipo: v[i + 1] === 'number' ? 'numero' : v[i + 1] === 'string' ? 'texto' : v[i + 1], valor: v[i + 1] === 'number' ? Number(v[i + 2]) : v[i + 2] };
        }
        return r;
      });
    };
  }

  function fabrica(wasmoon, wasm) {
    var f = new wasmoon.LuaFactory(wasm);
    return function () { return f.createEngine({ openStandardLibs: true, injectObjects: false, enableProxy: false, traceAllocations: true }); };
  }

  if (typeof module === 'object' && module.exports) module.exports = { hacerCorrer: hacerCorrer, fabrica: fabrica };
  else {
    var base = raiz.BASE + 'lenguajes/lua/wasmoon-1.16.0/';
    raiz.importScripts(base + 'wasmoon.js');
    raiz.NexusLua = { correr: hacerCorrer(fabrica(raiz.wasmoon, base + 'glue.wasm')) };
  }
})(typeof self !== 'undefined' ? self : this);
