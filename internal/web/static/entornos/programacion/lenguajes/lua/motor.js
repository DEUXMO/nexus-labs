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
    'local codigo, nombres, prepara, pide, maxSalida, maxPasos = ...',
    'local tostring, type, load, xpcall, error, concat, match, sethook = tostring, type, load, xpcall, error, table.concat, string.match, debug.sethook',
    'local pack, unpack, pcall, pairs, format, sort, mtype = table.pack, table.unpack, pcall, pairs, string.format, table.sort, math.type',
    'local parado', // por qué se detuvo el programa; un pcall del alumno no puede taparlo
    'local salida, largo, vistos = {}, 0, {}',
    'local function escribir(s)',
    '  s = s:gsub("[\\0\\1\\2]", "")', // sirven para separar lo que se devuelve
    '  largo = largo + #s',
    '  if largo > maxSalida then parado = parado or "NEXUS_SALIDA"; error(parado, 0) end',
    '  salida[#salida + 1] = s',
    'end',
    // Un valor de Lua, escrito para que la página lo lea (JSON).
    'local function escrito(v, hondo)',
    '  local t = type(v)',
    '  if t == "nil" or t == "boolean" then return v == nil and "null" or tostring(v) end',
    '  if t == "number" then return mtype(v) == "integer" and tostring(v) or (v ~= v or v == 1/0 or v == -1/0) and "\\"" .. tostring(v) .. "\\"" or format("%.17g", v) end',
    '  if t == "string" then return "\\"" .. v:gsub("[%c\\"\\\\]", function(c) return format("\\\\u%04x", c:byte()) end) .. "\\"" end',
    '  if t ~= "table" or hondo > 6 then return "{\\"\\\\u0000\\":\\"" .. t .. "\\"}" end',
    '  local cuantos, partes = 0, {}',
    '  for k in next, v do cuantos = cuantos + 1; partes[cuantos] = k end',
    '  if cuantos > 500 then return "{\\"\\\\u0000\\":\\"table\\"}" end',
    '  local lista = true',
    '  for i = 1, cuantos do if rawget(v, i) == nil then lista = false break end end',
    '  if lista then',
    '    for i = 1, cuantos do partes[i] = escrito(rawget(v, i), hondo + 1) end',
    '    return "[" .. concat(partes, ",") .. "]"',
    '  end',
    '  for i, k in ipairs(partes) do partes[i] = escrito(tostring(k), 0) .. ":" .. escrito(rawget(v, k), hondo + 1) end',
    '  sort(partes)',
    '  return "{" .. concat(partes, ",") .. "}"',
    'end',
    'local da = ""',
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
    // Lo que el alumno escribe en error(…) y assert(…) se distingue de los avisos de Lua.
    'local propio',
    'caja.error = function(m, nivel) propio = m; error(m, nivel == 0 and 0 or (nivel or 1) + 1) end',
    'caja.assert = function(...) local v, m = ...; if not v and m ~= nil then propio = m; error(m, 0) end return assert(...) end',
    'caja.pcall, caja.xpcall = vigilada(pcall), vigilada(xpcall)',
    'local extra = ""',
    'if nombres ~= "" then',
    '  caja.__nexus_ver = function(n, v) vistos[#vistos + 1] = n; vistos[#vistos + 1] = type(v); vistos[#vistos + 1] = tostring(v) end',
    '  for n in nombres:gmatch("%S+") do extra = extra .. "\\n__nexus_ver(\\"" .. n .. "\\", " .. n .. ")" end',
    'end',
    'if pide ~= "" then',
    '  caja.__nexus_corte = function() salida, largo = {}, 0 end',
    '  caja.__nexus_da = function(...)',
    '    local a, p = pack(...), {}',
    '    for i = 1, a.n do p[i] = escrito(a[i], 0) end',
    '    da = "[" .. concat(p, ",") .. "]"',
    '  end',
    '  extra = extra .. "\\n__nexus_corte()\\n" .. prepara .. "\\n__nexus_da(" .. pide .. ")"',
    'end',
    'local f, e = load(codigo .. extra, "=main.lua", "t", caja)',
    'if not f then return "sintaxis", e, "", "", "" end',
    'local pasos = 0',
    'sethook(function() pasos = pasos + 100000; if pasos > maxPasos then parado = parado or "main.lua:" .. debug.getinfo(2, "l").currentline .. ": NEXUS_PASOS"; error(parado, 0) end end, "", 100000)',
    'local bien, fallo = xpcall(f, function(m) if type(m) ~= "string" then return "main.lua:0: error " .. tostring(m) end return m end)',
    'sethook()',
    'if not bien and propio ~= nil and not parado and tostring(fallo):sub(-#tostring(propio)) == tostring(propio) then',
    '  fallo = (match(tostring(fallo), "^main%.lua:%d+: ") or "") .. "NEXUS_PROPIO" .. tostring(propio)',
    'end',
    'return bien and "bien" or "fallo", bien and "" or tostring(fallo), da, concat(vistos, "\\2"), concat(salida)'
  ].join('\n');

  // ---------- Los errores, en español ----------

  var SEPARADO = {
    '!': 'En Lua, «distinto» se escribe `~=`, y «no» se escribe `not`.', '!=': 'En Lua, «distinto» se escribe `~=`.',
    '//': 'En Lua las notas empiezan por dos guiones: `--`.', '&': 'En Lua, «y» se escribe `and`.', '&&': 'En Lua, «y» se escribe `and`.',
    '|': 'En Lua, «o» se escribe `or`.', '||': 'En Lua, «o» se escribe `or`.', '#': 'En Lua las notas empiezan por dos guiones: `--`.',
    '{': 'En Lua los bloques no llevan llaves: terminan con `end`.', '}': 'En Lua los bloques no llevan llaves: se cierran con `end`.'
  };
  var DE_OTRO = {
    Print: 'Se escribe `print`, todo en minúsculas.', PRINT: 'Se escribe `print`, todo en minúsculas.', printf: 'En Lua se escribe `print`, sin la f.',
    println: 'En Lua se escribe `print`: ya salta de línea solo.', echo: 'En Lua, para mostrar algo se usa `print`.', prin: 'Se escribe `print`.', pint: 'Se escribe `print`.', prnt: 'Se escribe `print`.',
    'var': 'En Lua, para crear una variable se escribe `local`: `local edad = 20`.', 'let': 'En Lua, para crear una variable se escribe `local`: `local edad = 20`.',
    'const': 'En Lua, para crear una variable se escribe `local`: `local edad = 20`.', 'int': 'En Lua no se dice el tipo: `local edad = 20`.', 'string': 'En Lua no se dice el tipo: `local nombre = "Ana"`.',
    'continue': '`continue` no existe en Lua. Dale la vuelta a la condición y pon el resto dentro del `if`.', 'stop': 'Para salir de un ciclo se escribe `break`.', 'ipair': 'Se escribe `ipairs`, con s al final.', 'pair': 'Se escribe `pairs`, con s al final.', 'pares': 'Se escribe `pairs`.', 'len': 'Para saber cuántas letras o casillas hay se pone `#` delante: `#nombre`.', 'upper': '`upper` se usa detrás del texto: `nombre:upper()`.', 'lower': '`lower` se usa detrás del texto: `nombre:lower()`.', 'format': 'Se escribe completo: `string.format`.', 'insert': 'Se escribe completo: `table.insert`.', 'remove': 'Se escribe completo: `table.remove`.', 'def': 'En Lua una función empieza con `local function`.', 'switch': 'En Lua no hay `switch`: se usa `if` con `elseif`.', 'null': 'En Lua, «nada» se escribe `nil`.', 'None': 'En Lua, «nada» se escribe `nil`.', 'True': 'Se escribe `true`, en minúsculas.', 'False': 'Se escribe `false`, en minúsculas.',
    'elif': 'En Lua se escribe `elseif`, en una sola palabra.', 'input': 'Pedir datos con el teclado llega en otro nivel.', 'os': '`os` no está disponible en este editor.', 'require': '`require` no está disponible en este editor.',
    'Local': 'Se escribe `local`, todo en minúsculas.', 'If': 'Se escribe `if`, todo en minúsculas.', 'Else': 'Se escribe `else`, todo en minúsculas.', 'End': 'Se escribe `end`, todo en minúsculas.'
  };
  var TIPOS = { number: 'un número', string: 'un texto', boolean: 'un sí o no', table: 'una tabla', 'function': 'una función', nil: 'nada (`nil`)' };

  function cual(m) {
    var c = /\((global|local|upvalue|field|method|constant) '([^']*)'\)/.exec(m);
    return c ? { clase: c[1], n: c[2] } : null;
  }
  function vacia(c, linea) {
    if (!c && /\w\s*\(/.test((linea || '').replace(/\b(print|function|if|while)\s*\(/g, ''))) return 'Una de las funciones de esta línea no devuelve nada (`nil`), y aquí hace falta su resultado. ¿Le falta un `return`?';
    if (!c) return 'Aquí se usa algo que no tiene ningún valor (`nil`). Revisa que los nombres estén escritos igual que donde los creaste.';
    if (tiene(DE_OTRO, c.n)) return DE_OTRO[c.n];
    if (c.n === 'self') return 'Aquí `self` no tiene ningún valor. Un método se escribe y se llama con dos puntos, `objeto:metodo()`, y no con uno.';
    if (c.clase === 'field' && (c.n === '?' || c.n === 'integer index')) return 'Lo que se pide entre corchetes no está en la tabla, y da `nil`. Mira antes si existe' + (c.n === '?' ? '.' : ', y recuerda que en Lua las listas empiezan en el 1.');
    if (c.clase === 'local' || c.clase === 'upvalue') return '`' + c.n + '` está vacía (`nil`). Mira de dónde sale su valor: puede que algo no haya devuelto nada, o que falte un dato al llamar a la función.';
    if (c.clase === 'method') return 'No existe ningún método llamado `' + c.n + '`. Revisa que esté bien escrito.';
    if (c.clase === 'field') return 'El campo `' + c.n + '` no tiene ningún valor (`nil`). Revisa que esté bien escrito.';
    return 'La variable `' + c.n + '` no tiene ningún valor (`nil`). Revisa que esté escrita igual que donde la creaste, y que la crees antes de usarla.';
  }

  function malDato(x, linea) {
    var falta = /no value|got nil/.test(x[3]), pide = /table expected/.test(x[3]) ? 'una tabla' : /string expected/.test(x[3]) ? 'un texto' : /number expected/.test(x[3]) ? 'un número' : /function expected/.test(x[3]) ? 'una función' : '';
    var da = /got (\w+)/.exec(x[3]), n = x[2] === 'for iterator' ? 'for' : x[2];
    if (n === 'for') return 'Después de `in` va `ipairs(…)` para una lista, o `pairs(…)` para una tabla con nombres.';
    if (/no integer representation/.test(x[3])) return '`' + n + '` necesita ahí un número entero, sin decimales.';
    if (/position out of bounds/.test(x[3])) return 'Esa casilla no existe en la lista.';
    if (n === 'format' && /no value/.test(x[3])) return 'A `format` le faltan datos: hay más huecos con `%` que valores después.';
    if (!pide && falta) return '`' + n + '` necesita un dato, y no recibió nada (`nil`).';
    if (!pide) return 'A `' + n + '` le llegó un dato que no puede usar.';
    if (new RegExp('[\\w\\])]\\.(upper|lower|len|sub|find|gsub|gmatch|match|reverse|rep)\\(').test(linea) && !/\bstring\./.test(linea)) return 'Las funciones de los textos se llaman con dos puntos, `nombre:upper()`, y no con uno.';
    return '`' + n + '` necesita ' + pide + (Number(x[1]) > 1 ? ' como ' + (['', '', 'segundo', 'tercer', 'cuarto', 'quinto'][Number(x[1])] || 'último') + ' dato' : '') + (falta ? ', y no recibió nada (`nil`).' : ', y le llegó ' + ((da && TIPOS[da[1]]) || 'otra cosa') + '.');
  }
  function explicar(m, lineas, l) {
    var x, c = cual(m);
    var linea = lineas[l - 1] || '';
    var otro = /^\s*([A-Za-z_]\w*)/.exec(linea);
    if (/^error nil/.test(m)) return 'El programa se detuvo con un `error` sin mensaje.';
    if (/^<name> or '\.\.\.' expected/.test(m)) return 'Entre los paréntesis de la función van los nombres de sus datos, separados por comas. Revisa si falta el paréntesis `)`.';
    if (/^NEXUS_PROPIO/.test(m)) return 'El programa se detuvo con su propio aviso: «' + m.slice(12) + '».';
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
    if (/^'?<eof>'? expected|^'end' expected/.test(m) && cerca !== '<eof>') {
      for (x = l - 2; x > 0 && !lineas[x].trim(); x--);
      if (/^\s*return\b/.test(lineas[x] || '')) return 'Después de un `return` no puede haber nada más en ese bloque. ¿Falta un `end`, o el `return` está fuera de su función?';
    }
    if (/^'end' expected/.test(m)) return cerca === '<eof>' ? 'Falta un `end` al final. Cada `if` necesita el suyo.' : 'Antes de `' + cerca + '` falta un `end`.';
    if ((x = /^'until' expected/.exec(m))) return 'Un `repeat` no se cierra con `end`: se cierra con `until` y la condición para terminar.';
    if (/^'\}' expected/.test(m)) return 'Dentro de las llaves los datos van separados por comas. Falta una coma antes de ' + (/^["']/.test(cerca) ? 'ese texto' : '`' + cerca + '`') + ', o la llave `}` que cierra.';
    if (/^'\]' expected/.test(m)) return 'Falta el corchete `]` que cierra.';
    if (/^'\(' expected/.test(m)) return 'Después del nombre de la función van sus paréntesis, aunque no reciba nada: `()`.';
    if (/'__tostring' must return a string/.test(m)) return '`__tostring` tiene que devolver un texto con `return`.';
    if (/^'then' expected/.test(m)) return 'Después de la condición del `if` va la palabra `then`.';
    if (/^'do' expected/.test(m)) return 'Después de la condición del ciclo va la palabra `do`.';
    if (/^<eof> expected near 'end'/.test(m) || /^'<eof>' expected near 'end'/.test(m)) return 'Sobra un `end`: no hay nada abierto que cerrar.';
    if (/^'?<eof>'? expected/.test(m)) return '`' + cerca + '` está fuera de lugar. Revisa si sobra un `end` antes.';
    if (/^'\)' expected/.test(m)) {
      if (/\bfunction\b[^()]*\([^)]*$|\bfunction\b[^()]*\(\s*\w+\s+\w/.test(linea)) return 'Los datos que recibe una función van separados por comas.';
      var antes = (lineas[l - 2] || '').replace(/"[^"]*"|'[^']*'|--.*$/g, '');
      if (antes.split('(').length > antes.split(')').length) return 'En la línea anterior falta un paréntesis `)` que cierre.';
      if (cerca !== '<eof>' && /^["'\w]/.test(cerca) && linea.indexOf(cerca.replace(/^['"]|['"]$/g, '')) >= 0) return 'Falta algo antes de ' + (/^["']/.test(cerca) ? 'ese texto' : '`' + cerca + '`') + '. Para unir un texto con otra cosa se usan dos puntos seguidos: `..`. Si ya terminaste, falta el paréntesis `)`.';
      return 'Falta un paréntesis `)` que cierre.';
    }
    if (/^'=' expected/.test(m) || /^syntax error/.test(m)) {
      if (otro && tiene(DE_OTRO, otro[1])) return DE_OTRO[otro[1]];
      return 'Esta línea está incompleta: no guarda nada ni llama a ninguna función. Para guardar se usa `=`; para mostrar, `print(...)`.';
    }
    if (/^<name> expected/.test(m)) return cerca === '(' && /function/.test(linea) ? 'Después de `function` va su nombre y luego los paréntesis.' : /[.:]\s*[\[({]/.test(linea) ? 'Después del punto va un nombre. Con corchetes no se pone punto: `tabla[nombre]`.' : 'Después de `local` va el nombre de la variable, y `' + cerca + '` no puede ser un nombre.';
    if (/^unexpected symbol/.test(m)) return cerca === '<eof>' ? 'El programa se acaba antes de tiempo: aquí falta un valor.' : 'No esperaba `' + cerca + '` aquí. Revisa si falta un valor o unas comillas justo antes.';

    if (/^attempt to call/.test(m)) {
      if ((x = /^attempt to call an? (table|number|string|boolean) value/.exec(m))) return /\bin\b/.test(linea) && /\bfor\b/.test(linea) ? 'Después de `in` va `ipairs(…)` para una lista, o `pairs(…)` para una tabla con nombres.' : (c ? '`' + c.n + '`' : 'Eso') + ' es ' + TIPOS[x[1]] + ' y no una función: no lleva paréntesis detrás.' + (x[1] === 'table' ? ' Para una casilla van corchetes.' : '');
      if (c && c.clase === 'method') return 'No existe ningún método llamado `' + c.n + '`. Revisa que esté bien escrito' + (/setmetatable/.test(lineas.join('\n')) ? ' y que su molde tenga la línea `Molde.__index = Molde`.' : ' y que se cree antes de usarlo.');
      if (c && tiene(DE_OTRO, c.n)) return DE_OTRO[c.n];
      for (x = l; c && x < lineas.length; x++) if (new RegExp('\\bfunction\\s+' + c.n.replace(/\W/g, '') + '\\b').test(lineas[x])) return 'La función `' + c.n + '` está más abajo, en la línea ' + (x + 1) + '. Lua lee de arriba abajo: ponla antes de usarla.';
      return c ? 'No existe ninguna función llamada `' + c.n + '`. Revisa que esté bien escrita: las mayúsculas también cuentan.' : 'Aquí se intenta llamar a algo que no es una función.';
    }
    if ((x = /^attempt to concatenate an? (\w+) value/.exec(m))) return x[1] === 'nil' ? vacia(c, linea) : 'Con `..` se unen textos y números, y aquí hay ' + (TIPOS[x[1]] || 'otra cosa') + '.' + (x[1] === 'table' ? ' Elige una de sus casillas o uno de sus datos.' : x[1] === 'function' ? ' Para usar su resultado, ponle los paréntesis.' : ' Usa `tostring(...)`.');
    if (/^attempt to index a nil/.test(m)) return vacia(c, linea);
    if ((x = /^attempt to index an? (\w+) value/.exec(m))) return c && c.n === 'self' ? 'Aquí `self` es ' + (TIPOS[x[1]] || 'otra cosa') + ' y no el objeto. Un método se llama con dos puntos, `objeto:metodo()`, y no con uno.' : (c ? '`' + c.n + '`' : 'Eso') + ' es ' + (TIPOS[x[1]] || 'otra cosa') + ' y no una tabla: no tiene datos dentro.';
    if ((x = /^attempt to get length of an? (\w+) value/.exec(m))) return x[1] === 'nil' ? vacia(c, linea) : '`#` mide textos y listas, y aquí hay ' + (TIPOS[x[1]] || 'otra cosa') + '.';
    if (/^table index is nil/.test(m)) return 'El nombre que va entre los corchetes no tiene ningún valor (`nil`), y así no se puede guardar.';
    if ((x = /^'for' (initial|limit|step) value must be a number/.exec(m) || /^(?:'for'|bad 'for') '?(initial|limit|step)'? .*number/.exec(m) || /^bad 'for' (initial|limit|step)/.exec(m))) return 'En el `for`, ' + { initial: 'el número donde empieza', limit: 'el número donde termina', step: 'lo que suma en cada vuelta' }[x[1]] + ' tiene que ser un número.';
    if (/^'for' step is zero/.test(m)) return 'El `for` suma 0 en cada vuelta y no avanzaría nunca.';
    if (/invalid order function/.test(m)) return 'La función que le diste a `table.sort` se contradice. Usa `<` o `>`, nunca `<=` ni `>=`.';
    if ((x = /^bad argument #(\d+) to '([^']*)' \((.*)\)$/.exec(m))) return malDato(x, linea);
    if ((x = /^wrong number of arguments to '(\w+)'/.exec(m))) return '`table.' + x[1] + '` no recibió los datos que necesita. Primero va la lista.';
    if (/^calling '\w+' on bad self/.test(m)) return 'Las funciones de los textos se llaman con dos puntos, `nombre:upper()`, y no con uno.';
    if ((x = /^invalid option '(.*)' to 'format'|^invalid conversion '(.*)' to 'format'/.exec(m))) return 'En `string.format`, `' + (x[1] || x[2]) + '` no es un hueco que exista. Usa `%s`, `%d` o `%.2f`.';
    if (/^malformed pattern/.test(m)) return 'El patrón está incompleto. Revisa los paréntesis, los corchetes y los `%`.';
    if ((x = /^break outside a loop/.exec(m))) return '`break` solo funciona dentro de un ciclo.';
    if (/^assertion failed/.test(m)) return 'Un `assert` no se cumplió, y el programa se detuvo.';
    if (/^(cannot use '\.\.\.'|function arguments expected)/.test(m)) return 'Después de los dos puntos va el nombre del método y sus paréntesis: `nombre:upper()`.';
    if (/^attempt to compare two (table|function)/.test(m)) return 'Lua no sabe cuál de dos tablas es mayor. Compara uno de sus datos.';
    if ((x = /^attempt to perform arithmetic on an? (\w+) value/.exec(m))) return x[1] === 'nil' ? vacia(c, linea) : 'Con ' + (TIPOS[x[1]] || 'eso') + ' no se puede hacer esa cuenta.' + (x[1] === 'string' ? ' Para unir textos se usan dos puntos seguidos: `..`.' : '');
    if (/^attempt to \w+ a '(string|\w+)' with a '(\w+)'/.test(m)) return 'Con un texto no se puede hacer esa cuenta. Para unir textos se usan dos puntos seguidos: `..`.';
    if (/^attempt to compare/.test(m)) return /nil/.test(m) ? 'Se compara algo que no tiene ningún valor (`nil`). Revisa que los nombres estén escritos igual que donde los creaste.' : 'No se puede saber cuál es mayor entre un texto y un número. Si el número está entre comillas, quítaselas.';
    if (/^attempt to (divide by zero|perform 'n(\/\/|%+)0')/.test(m)) return 'El programa divide entre cero, y eso lo detiene.';
    if (/no integer representation/.test(m)) return 'Aquí hace falta un número entero, sin decimales.';
    return 'Lua encontró un problema en esta línea.';
  }

  // ---------- Ejecutar ----------

  // Un valor de una comprobación, escrito en Lua.
  function enLua(v) {
    if (Array.isArray(v)) return '{' + v.map(enLua).join(', ') + '}';
    if (v && typeof v === 'object') return '{' + Object.keys(v).map(function (k) { return k + ' = ' + enLua(v[k]); }).join(', ') + '}';
    return typeof v === 'string' ? JSON.stringify(v) : String(v);
  }
  // «entradas» cambia el valor con que se crean esas variables. null si alguna no se crea en su propia línea.
  function conEntradas(codigo, entradas) {
    var falta = null;
    Object.keys(entradas || {}).forEach(function (n) {
      var re = new RegExp('^([ \\t]*(?:local[ \\t]+)?' + n + '[ \\t]*=(?!=)[ \\t]*)(?:"[^"\\n]*"|\'[^\'\\n]*\'|[^\\n;])*', 'm');
      if (!re.test(codigo)) falta = falta || n;
      else codigo = codigo.replace(re, function (_, a) { return a + enLua(entradas[n]); });
    });
    return { codigo: codigo, falta: falta };
  }

  // «crear» devuelve la promesa de un Lua nuevo. prueba: { prepara: líneas, pide: 'valor, valor' }, que se añaden al final
  // del programa; lo que valen queda en r.da y r.texto es solo lo que muestran ellas. ver: nombres de las variables que se quieren mirar al terminar.
  function hacerCorrer(crear) {
    return function (codigo, entradas, ver, prueba) {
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
          lua.global.set('nexus_datos', [cambio.codigo, (ver || []).join(' '), (prueba && prueba.prepara) || '', (prueba && prueba.pide) || '']);
          sale = lua.doStringSync('local d = nexus_datos; nexus_datos = nil; return table.concat({(function(...) ' + GUION + '\nend)(d[1], d[2], d[3], d[4], ' + MAX_SALIDA + ', ' + MAX_PASOS + ')}, "\\1")');
        } catch (e) {
          sale = 'fallo\x01' + (/memory/.test(String(e && e.message)) ? 'not enough memory' : String(e && e.message)) + '\x01\x01\x01';
        }
        try { lua.global.close(); } catch (e) { /* ya no se usa */ }
        var p = String(sale).split('\x01');
        r.preparado = p[0] !== 'sintaxis';
        r.texto = p.slice(4).join('');
        if (p[2]) r.da = JSON.parse(p[2]);
        if (p[0] !== 'bien') {
          var m = /^main\.lua:(\d+): ([\s\S]*)$/.exec(p[1]);
          var lineas = codigo.split('\n');
          var l = m ? Math.min(Number(m[1]), lineas.length) : null;
          r.enPrueba = !!m && Number(m[1]) > lineas.length;
          while (l > 1 && !lineas[l - 1].trim()) l--; // un aviso al final del programa señala la última línea escrita
          var texto = (m ? m[2] : p[1]).replace(/^\[string "[\s\S]*?"\]:\d+: /, ''); // sin las líneas de la caja
          r.error = { linea: l || null, mensaje: explicar(texto, lineas, l || 0), original: texto.replace(/^NEXUS_(PROPIO)?/, function (_, a) { return a ? '' : '\x03'; }).replace(/^\x03.*/, '') };
        }
        var v = p[3] ? p[3].split('\x02') : [];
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
