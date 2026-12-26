'use strict';

const assert = require('assert');
const { correr, disco, evaluar, leer, masEstricto, niveles, programas, simular, soluciones, texto } = require('./cargar.cjs');

let retos = 0;
let errores = 0;
for (const nivel of niveles) {
  assert.strictEqual(nivel.retos.length, 12, `${nivel.id}: un nivel tiene 12 retos`);
  for (const reto of nivel.retos) {
    const s = soluciones[reto.id];
    assert(s && s.mal.length > 0, `${reto.id}: faltan su solución o sus errores típicos`);
    const bien = evaluar(reto.comprobar, s.solucion, correr);
    assert(bien.aprobado, `${reto.id}: la solución no aprueba (${bien.mensaje})`);
    const inicial = evaluar(reto.comprobar, texto(reto.inicial), correr);
    assert(!inicial.aprobado && inicial.mensaje, `${reto.id}: lo inicial aprueba solo o no explica nada`);
    for (const m of s.mal) {
      const r = evaluar(reto.comprobar, m, correr);
      assert(!r.aprobado, `${reto.id}: un error típico aprueba:\n${m}`);
      assert(r.mensaje, `${reto.id}: un error típico no explica qué pasa:\n${m}`);
      errores++;
    }
    retos++;
  }
}

// El simulador muestra lo mismo que GnuCOBOL (referencia.json lo escribe comparar.cjs con el compilador de verdad).
const referencia = JSON.parse(leer('tests', 'entornos', 'programacion', 'cobol', 'referencia.json')).programas;
assert.deepStrictEqual(programas.map((p) => p[0]).sort(), Object.keys(referencia).sort(), 'referencia.json está desactualizada: pasa comparar.cjs');
for (const [nombre, codigo] of programas) {
  assert.strictEqual(simular(codigo), masEstricto.has(nombre) ? null : referencia[nombre], `${nombre}: no coincide con GnuCOBOL`);
}

// La guía rápida solo enseña líneas que funcionan.
const guia = leer('internal', 'web', 'guias.go').split('\t"cob": {')[1].split('\n\t}},')[0];
const lineas = [...guia.matchAll(/\{"[^"]*", `([^`]*)`\}/g)].map((m) => m[1]);
assert(lineas.length >= 6, 'guía rápida de COBOL demasiado corta');
const datos = lineas.filter((l) => l.startsWith('01 '));
for (const l of lineas.filter((x) => !x.startsWith('01 ')).concat('CONTINUE.')) {
  const r = correr(['IDENTIFICATION DIVISION.', 'PROGRAM-ID. GUIA.', 'DATA DIVISION.', 'WORKING-STORAGE SECTION.', ...datos, 'PROCEDURE DIVISION.', `    ${l}`, '    STOP RUN.', 'SALUDAR.', '    DISPLAY "Hola".', ''].join('\n'));
  assert(!r.error, `guía rápida: «${l}» no funciona: ${r.error && r.error.mensaje}`);
}

// Los archivos de ejemplo no cambian de un programa a otro, aunque uno los reescriba.
const antes = JSON.stringify(disco());
correr(soluciones['COB-8.3.1'].solucion.replace('lista.txt', 'ventas.txt'), {}, disco());
assert.strictEqual(JSON.stringify(disco()), antes, 'un programa cambió los archivos de ejemplo');

// Lo que el simulador aún no sabe se dice; un ciclo sin final o un programa enorme se corta y se explica.
const programa = (cuerpo, datos = '') => `IDENTIFICATION DIVISION.\nPROGRAM-ID. P.\n${datos && `DATA DIVISION.\nWORKING-STORAGE SECTION.\n${datos}\n`}PROCEDURE DIVISION.\n${cuerpo}\n`;
for (const [nombre, codigo] of [
  ['salto', programa('INICIO.\n    GO TO INICIO.')],
  ['ciclo vacío', programa('    PERFORM UNTIL 1 = 2 CONTINUE END-PERFORM.\n    STOP RUN.')],
  ['ciclo que muestra sin parar', programa('    PERFORM UNTIL 1 = 2 DISPLAY "a" END-PERFORM.\n    STOP RUN.')],
  ['línea que crece sin parar', programa('    PERFORM UNTIL 1 = 2 DISPLAY "abcdefghij" WITH NO ADVANCING END-PERFORM.\n    STOP RUN.')],
  ['ciclos anidados', programa('    PERFORM 99999 TIMES PERFORM 99999 TIMES ADD 1 TO N END-PERFORM END-PERFORM.\n    STOP RUN.', '01 N PIC 9(9).')],
  ['párrafo que se repite sin parar', programa('    PERFORM A UNTIL 1 = 2.\n    STOP RUN.\nA.\n    CONTINUE.')],
  ['párrafos que se llaman en círculo', programa('    PERFORM A.\n    STOP RUN.\nA.\n    PERFORM B.\nB.\n    PERFORM A.')],
  ['archivo que crece sin parar', programa('    OPEN OUTPUT A.\n    PERFORM UNTIL 1 = 2 WRITE R END-PERFORM.\n    STOP RUN.', 'DATOS').replace('DATA DIVISION.\nWORKING-STORAGE SECTION.\nDATOS\n', 'ENVIRONMENT DIVISION.\nINPUT-OUTPUT SECTION.\nFILE-CONTROL.\n    SELECT A ASSIGN TO "a.txt"\n    ORGANIZATION IS LINE SEQUENTIAL.\nDATA DIVISION.\nFILE SECTION.\nFD A.\n01 R PIC X(9).\n')],
  ['tabla enorme', programa('    DISPLAY "a".\n    STOP RUN.', '01 T.\n    05 A OCCURS 5000 TIMES.\n        10 B OCCURS 5000 TIMES.\n            15 C PIC X(200).')],
  ['texto enorme', programa(`    DISPLAY "${'a'.repeat(300000)}".\n    STOP RUN.`)],
]) {
  const t0 = Date.now();
  const r = correr(codigo);
  assert(r.error && r.error.mensaje, `${nombre}: debería explicar el problema`);
  assert(r.salida.length <= 31, `${nombre}: muestra demasiado`);
  assert(Date.now() - t0 < 2000, `${nombre}: tarda demasiado en responder`);
}
for (const nombre of ['__PROTO__', 'CONSTRUCTOR', 'TOSTRING']) {
  correr(`IDENTIFICATION DIVISION.\nPROGRAM-ID. P.\nDATA DIVISION.\nWORKING-STORAGE SECTION.\n01 ${nombre} PIC 9 VALUE 1.\nPROCEDURE DIVISION.\n    DISPLAY ${nombre}.\n    STOP RUN.\n`);
}
assert.strictEqual(({}).polluted, undefined);
assert.strictEqual(Object.keys(Object.prototype).length, 0, 'el simulador no toca Object.prototype');

console.log(`COBOL OK: ${retos} retos aprueban con su solución y no con lo inicial, ${errores} errores típicos se explican y ${programas.length} programas muestran lo mismo que GnuCOBOL.`);
