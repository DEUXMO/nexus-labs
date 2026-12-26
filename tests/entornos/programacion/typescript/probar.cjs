'use strict';

const assert = require('assert');
const { evaluar, leer, motor, niveles, programas, simular, soluciones, texto } = require('./cargar.cjs');

let retos = 0;
let errores = 0;
for (const nivel of niveles) {
  assert.strictEqual(nivel.retos.length, 12, `${nivel.id}: un nivel tiene 12 retos`);
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    assert(s && s.mal.length > 0, `${reto.id}: faltan su solución o sus errores típicos`);
    const bien = evaluar(reto.comprobar, s.solucion, motor);
    assert(bien.aprobado, `${reto.id}: la solución no aprueba (${bien.mensaje})`);
    const inicial = evaluar(reto.comprobar, texto(reto.inicial), motor);
    assert(!inicial.aprobado && inicial.mensaje, `${reto.id}: lo inicial aprueba solo o no explica nada`);
    for (const m of s.mal) {
      const r = evaluar(reto.comprobar, m, motor);
      assert(!r.aprobado, `${reto.id}: un error típico aprueba:\n${m}`);
      assert(r.mensaje, `${reto.id}: un error típico no explica qué pasa:\n${m}`);
      errores++;
    }
    retos++;
  }
}

// El motor contesta lo mismo que el TypeScript de npm (referencia.json lo escribe comparar.cjs).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'typescript', 'referencia.json')).programas;
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo] of programas) {
  assert.strictEqual(simular(codigo), referencia[nombre], `${nombre}: no coincide con TypeScript`);
}

// La guía rápida solo enseña líneas que funcionan juntas.
const guia = leer('internal', 'web', 'guias.go').split('\t"ts": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", (?:`([^`]*)`|("(?:[^"\\]|\\.)*"))\}/g)].map((m) => m[1] || JSON.parse(m[2]));
assert.strictEqual(lineas.length, guia.split('\n').filter((l) => l.trim().startsWith('{"')).length, 'guía rápida de TypeScript: hay una fila que esta prueba no lee');
assert(lineas.length >= 6, 'guía rápida de TypeScript demasiado corta');
const conGuia = motor.correr(lineas.join('\n'));
assert(!conGuia.error, `guía rápida: ${conGuia.error && `«${lineas.join('\n').split('\n')[conGuia.error.linea - 1]}» ${conGuia.error.mensaje}`}`);

// Todos los avisos se explican en español y señalan su línea; ninguno deja escapar el inglés del compilador.
for (const [codigo, linea, dice] of [
  ["const a: number = 'x';", 1, 'guarda un número'],
  ["const a: 'uno' | 'dos' = 'tres';", 1, '"uno"'],
  ['let a = 1;\nif a > 0 {\n}', 2, 'entre paréntesis'],
  ['print(3)', 1, 'console.log'],
  ['int a = 3', 1, 'number'],
  ['const a = [1, 2;', 1, 'coma'],
  ['const l: number[] = [];\nl.push("a");', 2, 'comillas'],
  ['function f(): number { return f(); }\nf();', 1, 'sin parar'],
  ['for (;;) console.log(1)', 1, 'demasiado texto'],
  ['throw new Error("ay")', 1, 'ay'],
  ['import x from "y"', 1, 'un solo archivo'],
  ['export const a = 1', 1, 'un solo archivo'],
  ['interface A { b: number }\n\n\nconst a = [1];\nconsole.log(a[7].toFixed())', 5, 'falta'],
  ['class A {\n  n: number;\n}', 2, 'primer valor'],
  ['class A {\n  n = 1;\n  f(): number { return n; }\n}', 3, 'this.n'],
  ['class A { constructor(private n: number) {} }\nconsole.log(new A(1).n);', 2, 'privado'],
  ['class A {}\nclass B extends A {\n  n: number;\n  constructor() { this.n = 1; }\n}', 4, 'super'],
  ['interface F { area(): number }\nclass C implements F {}', 2, 'le falta `area`'],
  ["type A = { t: 'x'; n: number } | { t: 'y' };\nfunction f(a: A): number { return a.n; }", 2, 'solo en alguna'],
  ['function f(g: () => void): void { g(); }\nfunction h(): void {}\nf(h());', 3, 'sin los paréntesis'],
  ['function f(a?: number, b: number): number { return b; }', 1, 'obligatorios'],
  ["try {\n  throw new Error('x');\n} catch (e) {\n  console.log(e.message);\n}", 4, 'instanceof Error'],
  ["const t = 'sol';\nt[0] = 'S';", 2, 'letra por letra'],
  ['const v: number[] = [];\nconsole.log(v.reduce((a, b) => a + b));', 2, 'está vacía'],
  ["fetch('https://example.com')", 1, 'internet'],
  ['a'.repeat(70000), 1, 'demasiado largo'],
  [`const a = ${'('.repeat(30000)}1${')'.repeat(30000)}`, 1, 'enredado'],
]) {
  const t0 = Date.now();
  const r = motor.correr(codigo);
  assert(r.error, `debería fallar: ${codigo.slice(0, 60)}`);
  assert.strictEqual(r.error.linea, linea, `${codigo.slice(0, 60)}: señala la línea ${r.error.linea}`);
  assert(r.error.mensaje.includes(dice), `${codigo.slice(0, 60)}: ${r.error.mensaje}`);
  assert(!/\b(Type|type of|Cannot|Expected|Property)\b/.test(r.error.mensaje), `en inglés: ${r.error.mensaje}`);
  assert(Date.now() - t0 < 4000, `${codigo.slice(0, 40)}: tarda demasiado`);
}
// Si lo que falla es la pantalla, el aula recibe lo mostrado y lo esperado.
assert.deepStrictEqual(evaluar({ casos: [{ salida: ['2'] }] }, 'console.log(1)', motor).comparar, { tuyo: '1', esperado: '2' });
// Con «any» no se aprueba: apagaría lo que se está aprendiendo. Dentro de un texto o una nota no cuenta.
assert(/any/.test(evaluar({ casos: [{ salida: ['1'] }] }, 'const a: any = 1;\nconsole.log(a);', motor).mensaje));
assert(evaluar({ casos: [{ salida: [': any'] }] }, "console.log(': any'); // : any", motor).aprobado);

console.log(`TypeScript OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas contestan lo mismo que el TypeScript de npm.`);
