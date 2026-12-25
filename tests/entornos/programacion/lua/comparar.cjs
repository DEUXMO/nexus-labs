'use strict';

// El motor ya es Lua de verdad: aquí se comprueba que la caja que lo rodea no cambia lo que muestra un programa.
// Se compara con el lua5.4 de la terminal y se guarda en referencia.json, que es lo que usa probar.cjs.
// Se pasa a mano al cambiar el motor o los niveles: node tests/entornos/programacion/lua/comparar.cjs
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { programas, simular } = require('./cargar.cjs');

const version = cp.spawnSync('lua5.4', ['-v'], { encoding: 'utf8' });
if (version.error) {
  console.error('Falta Lua (en Ubuntu: apt install lua5.4).');
  process.exit(1);
}
(async () => {
  const referencia = { interprete: version.stdout.split('  ')[0], programas: {} };
  let distintos = 0;
  for (const [nombre, codigo] of programas) {
    const r = cp.spawnSync('lua5.4', ['-'], { input: codigo, encoding: 'utf8', timeout: 5000 });
    const esperado = { bien: r.status === 0, texto: r.stdout };
    const nuestro = await simular(codigo);
    referencia.programas[nombre] = esperado;
    if (JSON.stringify(esperado) !== JSON.stringify(nuestro)) {
      distintos++;
      console.error(`✗ ${nombre}\n  lua:   ${JSON.stringify(esperado)}\n  motor: ${JSON.stringify(nuestro)}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, 'referencia.json'), `${JSON.stringify(referencia, null, 1)}\n`);
  console.log(`${programas.length} programas comparados con ${referencia.interprete}: ${distintos} distintos.`);
  process.exitCode = distintos ? 1 : 0;
})();
