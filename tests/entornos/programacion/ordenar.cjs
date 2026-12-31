// «Ordenar sangría» no puede cambiar lo que hace un programa: se prueba con casos y con todas las soluciones del curso.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');
const vm = require('vm');
const E = path.join(__dirname, '../../../internal/web/static/entornos/programacion');
require(path.join(E, 'ordenar.js'));
const { ordenar } = globalThis.NexusOrdenar;
const igual = (lang, antes, despues, s) => assert.strictEqual(ordenar(antes, lang, s).codigo, despues, `${lang}: ${antes}`);

igual('py', 'if a:\n  x = 1\n  if b:\n     y = 2\nz = 3  \n', 'if a:\n    x = 1\n    if b:\n        y = 2\nz = 3\n');
igual('py', 'if a:\n\tx = 1\n', 'if a:\n    x = 1\n');
igual('py', 'def f():\n  # nota\n  return 1\n# fuera\n', 'def f():\n    # nota\n    return 1\n# fuera\n');
igual('py', 'if a:\n  t = """uno\n  dos  \n"""\n  print(t)', 'if a:\n    t = """uno\n  dos  \n"""\n    print(t)');
igual('py', 'if a:\n  f(1,\n    2)\n', 'if a:\n    f(1,\n      2)\n');
igual('py', 'print("# no es comentario (")\nx = 1', 'print("# no es comentario (")\nx = 1');
assert.deepStrictEqual(ordenar('if a:\n    x = 1\n  y = 2', 'py'), { linea: 3 });
assert.strictEqual(ordenar('x = 1\n', 'py').cambios, 0);
igual('js', 'function f(){\nif(a){\nb();\n}else{\nc();\n}\n}', 'function f(){\n  if(a){\n    b();\n  }else{\n    c();\n  }\n}');
igual('js', 'f({\na: 1\n});\nlet t = `uno\n  dos  `;\nlet r = /[{"]/;\nx();', 'f({\n  a: 1\n});\nlet t = `uno\n  dos  `;\nlet r = /[{"]/;\nx();');
igual('js', 'switch(a){\ncase 1:\nb();\nbreak;\ndefault:\nc();\n}\nd();', 'switch(a){\n  case 1:\n    b();\n    break;\n  default:\n    c();\n}\nd();');
igual('js', 'if (a)\nb();\nc();\ni++\nj++', 'if (a)\n  b();\nc();\ni++\nj++');
igual('c', '#include <stdio.h>\nint main(void) {\nprintf("{");\nreturn 0;\n}', '#include <stdio.h>\nint main(void) {\n    printf("{");\n    return 0;\n}', '    ');

// Python: el árbol del programa (ast) es el mismo antes y después. JavaScript: los mismos textos y el mismo código sin espacios.
const dir = __dirname;
const codigos = { py: [], js: [] };
for (const f of fs.readdirSync(dir).filter((x) => /^soluciones-.*\.json$/.test(x))) {
  const mira = (v, k) => {
    if (typeof v === 'string') { if (codigos[k]) codigos[k].push(v); } else if (v && typeof v === 'object') Object.keys(v).forEach((q) => mira(v[q], codigos[q] ? q : k));
  };
  mira(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), null);
}
assert(codigos.py.length > 100 && codigos.js.length > 100, 'faltan soluciones');
const pares = codigos.py.map((c) => {
  const feo = c.replace(/^( {4})+/gm, (m) => ' '.repeat(m.length / 4 * 3)); // 3 espacios por nivel
  const usar = /"""|'''/.test(c) ? c : feo;
  return [c, ordenar(usar, 'py').codigo ?? usar];
});
const malas = execFileSync('python3', ['-I', '-c', `
import ast, json, sys
def arbol(c):
    try: return ast.dump(ast.parse(c))
    except SyntaxError: return None
print(sum(1 for a, b in json.load(sys.stdin) if arbol(a) is not None and arbol(a) != arbol(b)))`], { input: JSON.stringify(pares), maxBuffer: 1e8 }).toString().trim();
assert.strictEqual(malas, '0', `${malas} programas de Python cambian`);
let distintos = 0;
for (const c of codigos.js) {
  const plano = c.replace(/^[ \t]+/gm, '');
  const r = ordenar(/`/.test(c) ? c : plano, 'js', '  ').codigo;
  // Los retos de varios archivos llevan import y export, que dentro de una función no valen.
  if (!/^(import|export)\b/m.test(r)) new vm.Script(`(async()=>{${r}\n})`);
  assert.strictEqual(r.replace(/\s/g, ''), c.replace(/\s/g, ''));
  if (r.trimEnd() !== c.trimEnd()) distintos += 1;
}
// Lo que descarga Python: el porcentaje de la tarjeta de carga sale de aquí.
const peso = ['pyodide.asm.wasm', 'python_stdlib.zip'].reduce((s, f) => s + fs.statSync(path.join(E, 'pyodide-314.0.8', f)).size, 0);
assert(fs.readFileSync(path.join(E, 'trabajador.js'), 'utf8').includes(`PESO_PYTHON = ${peso};`), `trabajador.js: PESO_PYTHON debe ser ${peso}`);
console.log(`Ordenar sangría: ${codigos.py.length} programas de Python y ${codigos.js.length} de JavaScript siguen haciendo lo mismo (${distintos} de JavaScript con otro estilo)`);
