'use strict';

// Verificacion determinista del curso Docker (DOCK-1..8, 96 retos):
// 1) El estado inicial de cada reto NO aprueba solo.
// 2) Cada solucion oficial aprueba con DockerSim + DockerComprobar.
// 3) Cada variante trampa ("bad") es rechazada.
// 4) Los "comandos_reales" de Compose/redes/persistencia (DOCK-6..8) aprueban al ejecutarlos.
// 5) El analizador estatico lintDockerfile y el lector parseCompose detectan errores y servicios.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..', '..');
const dirContenido = path.join(raiz, 'internal', 'contenido', 'docker');
const dirEntorno = path.join(raiz, 'internal', 'web', 'static', 'entornos', 'docker');
const dirSoluciones = __dirname;

// Cargamos en el contexto actual (como un navegador en su iframe) para que
// DockerSim y DockerComprobar compartan tipos de objetos y arreglos al analizar YAML.
for (const rel of [
  path.join('vendor', 'js-yaml.min.js'),
  'docker-sim.js',
  'comprobar.js',
]) {
  const abs = path.join(dirEntorno, rel);
  vm.runInThisContext(fs.readFileSync(abs, 'utf8'), { filename: abs });
}

assert(global.jsyaml, 'js-yaml no quedo expuesto');
assert(global.DockerSim, 'DockerSim no quedo expuesto');
assert(global.DockerComprobar, 'DockerComprobar no quedo expuesto');
global.DockerSim.setYaml(global.jsyaml);

function crearEscenario(reto) {
  const esc = (reto && reto.escenario) || {};
  const sim = global.DockerSim.create({
    files: esc.files || {},
    hostBusyPorts: esc.hostBusyPorts || [],
    registryUser: esc.registryUser || null,
    registryUsers: esc.registryUsers || null,
    project: esc.project || 'proyecto',
  });
  for (const cmd of esc.setup || []) {
    sim.exec(cmd);
  }
  return sim;
}

const indice = JSON.parse(fs.readFileSync(path.join(dirContenido, 'indice.json'), 'utf8'));
assert.strictEqual(indice.entorno, 'docker');
assert.strictEqual(indice.niveles.length, 8, 'Se esperaban 8 niveles DOCK-1..8');
assert.strictEqual(indice.partes.length, 3, 'Se esperaban 3 partes');
assert.strictEqual(global.DockerComprobar.contar(), 96, 'Se esperaban 96 validadores en comprobar.js');

let totalRetos = 0;
let totalTrampas = 0;
let totalComandosReales = 0;

for (let n = 1; n <= 8; n++) {
  const archivoNivel = path.join(dirContenido, `DOCK-${n}.json`);
  const archivoSol = path.join(dirSoluciones, `soluciones-DOCK-${n}.json`);
  const nivel = JSON.parse(fs.readFileSync(archivoNivel, 'utf8'));
  const soluciones = JSON.parse(fs.readFileSync(archivoSol, 'utf8'));

  assert.strictEqual(nivel.id, `DOCK-${n}`);
  assert(Array.isArray(nivel.retos) && nivel.retos.length === 12, `DOCK-${n} debe tener 12 retos`);

  for (const reto of nivel.retos) {
    totalRetos++;
    assert(reto.comprobar && reto.comprobar.validador === reto.id, `${reto.id}: falta comprobar.validador`);
    const sol = soluciones[reto.id];
    assert(sol, `${reto.id}: falta solucion en soluciones-DOCK-${n}.json`);

    // 1) Estado inicial NO debe aprobar
    const simInit = crearEscenario(reto);
    const resInit = global.DockerComprobar.validar(reto.id, simInit.state());
    assert.strictEqual(
      resInit.ok,
      false,
      `${reto.id}: el estado inicial aprobo sin resolver (${resInit.msg})`
    );

    // 2) Solucion oficial SI debe aprobar
    const simSol = crearEscenario(reto);
    if (sol.files) {
      for (const [nombre, contenido] of Object.entries(sol.files)) {
        simSol.writeFile(nombre, contenido);
      }
    }
    for (const cmd of sol.commands || []) {
      simSol.exec(cmd);
    }
    const resSol = global.DockerComprobar.validar(reto.id, simSol.state());
    assert.strictEqual(
      resSol.ok,
      true,
      `${reto.id}: la solucion oficial fallo (${resSol.msg})`
    );

    // 3) Variantes erroneas ("bad") NO deben aprobar
    for (let bi = 0; bi < (sol.bad || []).length; bi++) {
      totalTrampas++;
      const mala = sol.bad[bi];
      const simBad = crearEscenario(reto);
      if (mala.files) {
        for (const [nombre, contenido] of Object.entries(mala.files)) {
          simBad.writeFile(nombre, contenido);
        }
      }
      for (const cmd of mala.commands || []) {
        simBad.exec(cmd);
      }
      const resBad = global.DockerComprobar.validar(reto.id, simBad.state());
      assert.strictEqual(
        resBad.ok,
        false,
        `${reto.id}: la variante erronea #${bi + 1} aprobo cuando debia fallar`
      );
    }

    // 4) Comandos reales de Compose/Redes/Persistencia (DOCK-6..8) aprueban al ejecutarlos
    if (n >= 6 && reto.escenario && Array.isArray(reto.escenario.comandos_reales) && reto.escenario.comandos_reales.length > 0) {
      totalComandosReales++;
      const simReal = crearEscenario(reto);
      for (const cmd of reto.escenario.comandos_reales) {
        simReal.exec(cmd);
      }
      const resReal = global.DockerComprobar.validar(reto.id, simReal.state());
      assert.strictEqual(
        resReal.ok,
        true,
        `${reto.id}: escenario.comandos_reales no aprobo el reto (${resReal.msg})`
      );
    }
  }
}

// 5) Analizador de Dockerfile y parser de compose.yml
const resMal = global.DockerSim.lintDockerfile('FROM python:latest\nRUN apt-get update\nCMD python app.py\n');
assert(
  resMal && Array.isArray(resMal.warnings) && resMal.warnings.some((w) => w.code === 'LatestTag'),
  'lintDockerfile debe advertir sobre :latest'
);
assert(
  resMal.warnings.some((w) => w.code === 'JSONArgsRecommended'),
  'lintDockerfile debe recomendar CMD en JSON'
);

const resBien = global.DockerSim.lintDockerfile(
  'FROM python:3.12-slim\nRUN useradd -m appuser\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY --chown=appuser:appuser . .\nUSER appuser\nCMD ["python", "app.py"]\n'
);
assert(resBien && Array.isArray(resBien.errors) && resBien.errors.length === 0, 'Dockerfile limpio no debe tener errores');

const compOk = global.DockerSim.parseCompose(
  'services:\n  web:\n    image: nginx:alpine\n    ports:\n      - "8080:80"\n    depends_on:\n      - api\n  api:\n    image: python:3.12-slim\n'
);
assert(compOk && compOk.ok && compOk.data && compOk.data.services && compOk.data.services.web && compOk.data.services.api, 'parseCompose debe leer web y api');

// 6) Seguridad contra polucion de prototipos y rutas relativas en DockerSim / hostStore / YAML
(() => {
  const simSeg = global.DockerSim.create({});
  assert.strictEqual(simSeg.readFile('toString'), null, 'readFile(toString) debe ser null');
  assert.strictEqual(simSeg.deleteFile('toString'), false, 'deleteFile(toString) debe ser false');
  simSeg.writeFile('./.env', 'APP_ENV=prod\n');
  assert.strictEqual(simSeg.readFile('.env'), 'APP_ENV=prod\n', 'writeFile(./.env) debe normalizar a .env');
  const hs = simSeg.hostStore();
  assert.strictEqual(hs.get('home/alumno/proyecto/toString'), undefined, 'hostStore.get(toString) no debe filtrar Object.prototype');
  hs.set('home/alumno/proyecto/__proto__', 'inofensivo');
  assert.strictEqual(({}).polluted, undefined, 'escribir __proto__ no debe mutar Object.prototype');
  const compProto = global.DockerSim.parseCompose(
    'services:\n  web:\n    image: nginx:alpine\n    environment:\n      __proto__: { polluted: true }\n'
  );
  assert(compProto && compProto.ok && ({}).polluted === undefined, 'parseCompose debe ignorar claves __proto__');
})();

// 7) Borradores v2 cronologicos, coalescencia, normalizacion ./.env y desbloqueo de reales en entorno.js (DOCK-4.3.3)
(() => {
  const dock4 = JSON.parse(fs.readFileSync(path.join(dirContenido, 'DOCK-4.json'), 'utf8'));
  const sol4 = JSON.parse(fs.readFileSync(path.join(dirSoluciones, 'soluciones-DOCK-4.json'), 'utf8'));
  const reto433 = dock4.retos.find((r) => r.id === 'DOCK-4.3.3');
  const sol433 = sol4['DOCK-4.3.3'];
  assert(reto433 && sol433, 'Debe existir DOCK-4.3.3 en contenido y soluciones');

  function crearHarnessEntorno() {
    const nodos = Object.create(null);
    function mkEl(id) {
      return {
        id: id || '',
        textContent: '',
        value: '',
        hidden: false,
        disabled: false,
        open: false,
        tabIndex: 0,
        scrollTop: 0,
        scrollHeight: 0,
        children: [],
        attrs: Object.create(null),
        listeners: Object.create(null),
        classList: {
          _set: new Set(),
          add(c) { this._set.add(c); },
          remove(c) { this._set.delete(c); },
          toggle(c, f) { if (f === undefined) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); } else if (f) this._set.add(c); else this._set.delete(c); },
        },
        setAttribute(k, v) { this.attrs[k] = String(v); },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
        addEventListener(t, fn) { (this.listeners[t] || (this.listeners[t] = [])).push(fn); },
        emit(t, ev) { (this.listeners[t] || []).forEach((fn) => fn(ev || { preventDefault() {} })); },
        appendChild(ch) { this.children.push(ch); return ch; },
        style: {}, after() {},
        querySelectorAll() { return []; },
        focus() {},
        showModal() { this.open = true; },
        close() { this.open = false; },
      };
    }
    const mensajes = [];
    let pendingTimer = null;
    let messageHandler = null;
    const parentObj = { postMessage(m) { mensajes.push(m); } };
    function HTMLDialogMock() {}
    HTMLDialogMock.prototype = { closedBy: 'any' };
    const ctx = vm.createContext({
      jsyaml: global.jsyaml,
      DockerSim: global.DockerSim,
      DockerComprobar: global.DockerComprobar,
      HTMLDialogElement: HTMLDialogMock,
      navigator: {},
      parent: parentObj,
      document: {
        documentElement: mkEl('html'),
        getElementById(id) { return nodos[id] || (nodos[id] = mkEl(id)); },
        querySelectorAll() { return []; },
        createElement(tag) { return mkEl(tag); },
      },
      setTimeout(fn) { pendingTimer = fn; return 1; },
      clearTimeout() { pendingTimer = null; },
      addEventListener(t, fn) { if (t === 'message') messageHandler = fn; },
    });
    ctx.window = ctx;
    // Los mismos guiones y en el mismo orden que entorno.html.
    for (const ruta of [path.join(dirEntorno, '../../js/terminal-entorno.js'), path.join(dirEntorno, '../../js/editor-teclas.js'), path.join(dirEntorno, 'vistas.js'), path.join(dirEntorno, 'entorno.js')]) {
      vm.runInContext(fs.readFileSync(ruta, 'utf8'), ctx, { filename: ruta });
    }
    return {
      nodos,
      mensajes,
      enviar(data) { messageHandler({ source: parentObj, data }); },
      flushTimer() { if (pendingTimer) { const fn = pendingTimer; pendingTimer = null; fn(); } },
      hasPendingTimer() { return pendingTimer !== null; },
    };
  }

  const escBloqueado = Object.assign({}, reto433.escenario, { comandos_reales: undefined });
  const h = crearHarnessEntorno();
  h.enviar({
    tipo: 'cargar',
    generacion: 1,
    escenario: escBloqueado,
    comprobar: reto433.comprobar,
  });

  // Antes de completar: comandos reales bloqueados.
  assert.strictEqual(h.nodos['btn-copiar-reales'].disabled, true, 'btnCopiarReales debe iniciar deshabilitado');
  assert(
    h.nodos['modal-comandos'].textContent.includes('Completa este reto primero'),
    'modalComandos debe indicar bloqueo previo a completar'
  );

  // Crear/editar .dockerignore y Dockerfile (con edicion consecutiva para verificar coalescencia).
  function escribirArchivoUI(nombre, contenido) {
    let btn = h.nodos['pestanas-archivos'].children.find((b) => b.textContent === nombre);
    if (!btn) {
      h.nodos['input-nombre-archivo'].value = nombre;
      h.nodos['btn-crear-archivo'].emit('click');
      btn = h.nodos['pestanas-archivos'].children.find((b) => b.textContent === nombre);
    }
    assert(btn, `Debe existir pestana para ${nombre}`);
    btn.emit('click');
    h.nodos['editor-archivo'].value = contenido;
    h.nodos['editor-archivo'].emit('input');
  }
  escribirArchivoUI('.dockerignore', sol433.files['.dockerignore']);
  escribirArchivoUI('Dockerfile', 'FROM python:3.12-slim\n');
  h.nodos['editor-archivo'].value = sol433.files.Dockerfile;
  h.nodos['editor-archivo'].emit('input');

  // Ejecutar primer docker build (usa app.py inicial v1).
  function correrCmd(cmd) {
    h.nodos['cmd-input'].value = cmd;
    h.nodos['cmd-input'].emit('keydown', { key: 'Enter', preventDefault() {} });
  }
  correrCmd(sol433.commands[0]);

  // Despues del build 1.0, actualizar app.py con la version v2 mediante editor y construir 2.0.
  const appPyV2 = [
    'from flask import Flask, jsonify',
    'import os',
    'app = Flask(__name__)',
    "@app.route('/')",
    'def index():',
    "    return 'Hola v2'",
    "@app.route('/health')",
    'def health():',
    "    return jsonify({'status':'ok'})",
    "if __name__ == '__main__':",
    "    app.run(host='0.0.0.0', port=5000)",
    '',
  ].join('\n');
  escribirArchivoUI('app.py', appPyV2);
  correrCmd(sol433.commands[2]);
  correrCmd(sol433.commands[3]);
  correrCmd(sol433.commands[4]);

  h.flushTimer();
  const cambios = h.mensajes.filter((m) => m.tipo === 'cambio');
  assert(cambios.length > 0, 'entorno.js debe emitir borrador cambio');
  const ultimoCambio = cambios[cambios.length - 1];
  assert.strictEqual(ultimoCambio.generacion, 1, 'cambio debe llevar generacion 1');
  const borrador = JSON.parse(ultimoCambio.codigo);
  assert.strictEqual(borrador.v, 2, 'borrador debe usar formato v: 2');
  const idxCmd1 = borrador.events.findIndex((e) => e.t === 'cmd' && e.cmd === sol433.commands[0]);
  const idxAppV2 = borrador.events.findIndex((e) => e.t === 'file' && e.name === 'app.py');
  const idxCmd2 = borrador.events.findIndex((e) => e.t === 'cmd' && e.cmd === sol433.commands[2]);
  assert(idxCmd1 >= 0 && idxAppV2 > idxCmd1 && idxCmd2 > idxAppV2, 'eventos v2 deben conservar el orden cronologico');
  const dfEventos = borrador.events.filter((e) => e.t === 'file' && e.name === 'Dockerfile');
  assert.strictEqual(dfEventos.length, 1, 'ediciones consecutivas en Dockerfile deben fusionarse en 1 evento');

  // Probar normalizacion ./.env y rechazo de claves peligrosas en crearArchivo.
  h.nodos['input-nombre-archivo'].value = './.env';
  h.nodos['btn-crear-archivo'].emit('click');
  assert(
    h.nodos['pestanas-archivos'].children.some((b) => b.textContent === '.env' && b.getAttribute('aria-selected') === 'true'),
    'crearArchivo debe normalizar ./.env a .env y dejarlo activo'
  );
  ['__proto__', 'constructor', 'prototype', '../secreto'].forEach((mal) => {
    h.nodos['input-nombre-archivo'].value = mal;
    h.nodos['btn-crear-archivo'].emit('click');
  });
  assert.strictEqual(({}).polluted, undefined, 'crearArchivo no debe aceptar claves de prototipo ni traversal');

  // Recargar borrador v2 en una nueva sesion: debe cancelar temporizador previo y aprobar DOCK-4.3.3.
  const h2 = crearHarnessEntorno();
  h2.enviar({ tipo: 'cargar', generacion: 1, escenario: escBloqueado, comprobar: reto433.comprobar });
  h2.nodos['cmd-input'].value = 'docker images';
  h2.nodos['cmd-input'].emit('keydown', { key: 'Enter', preventDefault() {} });
  assert.strictEqual(h2.hasPendingTimer(), true, 'debe existir temporizador pendiente antes de recargar');
  h2.enviar({
    tipo: 'cargar',
    generacion: 2,
    codigo: ultimoCambio.codigo,
    escenario: escBloqueado,
    comprobar: reto433.comprobar,
  });
  assert.strictEqual(h2.hasPendingTimer(), false, 'cargarEscenario debe cancelar el temporizador previo');
  h2.enviar({ tipo: 'comprobar' });
  const resRecarga = h2.mensajes.filter((m) => m.tipo === 'resultado').pop();
  assert.strictEqual(resRecarga && resRecarga.aprobado, true, `DOCK-4.3.3 tras restaurar v2 debe aprobar (${resRecarga && resRecarga.mensaje})`);

  // Desbloqueo en vivo con mensaje reales.
  assert.strictEqual(h2.nodos['btn-copiar-reales'].disabled, true, 'btnCopiarReales debe seguir deshabilitado antes de reales');
  h2.enviar({ tipo: 'reales', comandos: ['docker build -t api-cache:2.0 .'] });
  assert.strictEqual(h2.nodos['btn-copiar-reales'].disabled, false, 'btnCopiarReales debe habilitarse al recibir reales');
  assert(h2.nodos['modal-comandos'].textContent.includes('docker build -t api-cache:2.0 .'));
})();

// La barra invertida también se escapa, y en grep dos barras son una barra, no un operador.
{
  const sim = DockerSim.create({ files: {} });
  sim.exec("docker run -d --name barra alpine echo 'a\\b'");
  const fila = sim.exec('docker ps -a').stdout;
  assert(fila.includes('a\\\\b'), `docker ps debe enseñar la barra escapada: ${fila}`);
  sim.exec('docker run -d --name web nginx:alpine');
  const busca = (p) => sim.exec(`docker exec web sh -c "echo 'uno+dos' | grep '${p}'"`).exitCode;
  assert.strictEqual(busca('uno+dos'), 0, 'sin -E, + es una letra');
  assert.strictEqual(busca('uno\\|tres'), 0, 'sin -E, \\| separa opciones');
}

console.log(
  `Docker OK: ${totalRetos} retos verificados (${totalRetos} iniciales rechazados, ${totalRetos} soluciones aprobadas, ${totalTrampas} trampas rechazadas, ${totalComandosReales} flujos reales de DOCK-6..8 aprobados, v2 y prototipos verificados).`
);
