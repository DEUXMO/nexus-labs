// Git real (entornos/git-vm): arranca la máquina en Node desde el mismo estado guardado que descarga el alumno,
// siembra el escenario de cada reto, teclea en la consola y revisa con los validadores del simulador.
// Cada reto aprueba con su solución y no aprueba con el estado inicial ni con las trampas.
// PARTE=1/3 corre solo una parte de los retos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const entornos = path.join(raiz, 'internal/web/static/entornos');
const v86 = path.join(entornos, 'linux-vm/emulador-0.5.530');
// El repositorio es "type": "module": los scripts clásicos del navegador se cargan a mano.
function clasico(archivo, mod) { new Function('module', fs.readFileSync(path.join(entornos, archivo), 'utf8'))(mod); return mod && mod.exports; }
const { V86 } = clasico('linux-vm/emulador-0.5.530/libv86.js', { exports: {} });
for (const a of ['git/git-sim.js', 'git/comprobar.js', 'git-vm/repositorio.js']) clasico(a);
const { GitSim, GitComprobar, GitVMRepo } = globalThis;

const estado = fs.readFileSync(path.join(entornos, 'git-vm/imagen-git-1.0.0/estado.zst'));
const copia = () => estado.buffer.slice(estado.byteOffset, estado.byteOffset + estado.length);
const emu = new V86({
  wasm_path: path.join(v86, 'v86.wasm'), bios: { url: path.join(v86, 'seabios.bin') }, initial_state: { buffer: copia() },
  memory_size: 96 << 20, vga_memory_size: 2 << 20, uart1: true, autostart: true,
  disable_speaker: true, disable_keyboard: true, disable_mouse: true,
});
let c0 = '', c1 = '';
emu.add_listener('serial0-output-byte', (b) => { c0 += String.fromCharCode(b); });
emu.add_listener('serial1-output-byte', (b) => { c1 += String.fromCharCode(b); });
await new Promise((ok) => emu.add_listener('emulator-ready', ok));

const enviar = (n, s) => { for (const b of Buffer.from(s)) emu.bus.send('serial' + n + '-input', b); };
const esperar = (f, ms, que) => new Promise((ok, mal) => {
  const t = setInterval(() => { if (f()) { clearInterval(t); clearTimeout(z); ok(); } }, 10);
  const z = setTimeout(() => { clearInterval(t); mal(new Error('tiempo agotado: ' + que + '\n' + c0.slice(-500))); }, ms);
});
let sig = 0;
async function orden(cmd) {
  const id = String(++sig);
  c1 = '';
  enviar(1, id + ' ' + cmd + '\n');
  const re = new RegExp('(?:^|\\n)' + id + ' (\\d+) ([A-Za-z0-9+/=]*)\\n');
  await esperar(() => c1.endsWith('\n') && re.test(c1), 30000, cmd.slice(0, 80));
  const m = re.exec(c1);
  return { rc: Number(m[1]), bytes: atob(m[2]) };
}
const PROMPT = /alumno@nexus:[^$\n]*\$ (\x1b\[6n)?$/;
async function escribir(texto) {
  for (const linea of texto.split('\n').filter((l) => l.trim() && l[0] !== '#')) {
    c0 = '';
    enviar(0, linea + '\r');
    await esperar(() => c0.includes('\n') && PROMPT.test(c0), 20000, linea);
  }
}
const tiempos = { sembrar: [], leer: [] };
// Restaurar la máquina enfría el emulador. La siembra ya borra el repositorio anterior: basta restaurar de vez en cuando.
let siembras = 0;
async function preparar(id, escenario) {
  if (siembras++ % 25 === 0) {
    emu.stop();
    await emu.restore_state(copia());
    emu.run();
  }
  const t = Date.now();
  const r = await orden('echo ' + btoa(GitVMRepo.aBytes(GitVMRepo.sembrar(GitSim.create(escenario).semilla(), id))) + ' | base64 -d | sh');
  tiempos.sembrar.push(Date.now() - t);
  if (r.rc || r.bytes.trim()) falla(id, 'la siembra avisó: ' + r.bytes);
}
async function leer() {
  const t = Date.now();
  const st = GitVMRepo.leerEstado((await orden('/usr/local/sbin/nexus-estado')).bytes);
  tiempos.leer.push(Date.now() - t);
  return st;
}
let fallos = 0;
function falla(id, que) { fallos++; console.log('✗', id, que); }
const propuestas = async (repo) => GitVMRepo.leerPropuestas((await orden('/usr/local/sbin/nexus-propuestas ' + repo)).bytes);

const soluciones = JSON.parse(fs.readFileSync(path.join(raiz, 'tests/entornos/git/soluciones.json'), 'utf8'));
const [parte, partes] = (process.env.PARTE || '1/1').split('/').map(Number);
const retos = [];
for (let n = 1; n <= 10; n++) retos.push(...JSON.parse(fs.readFileSync(path.join(raiz, `internal/contenido/git/GIT-${n}.json`), 'utf8')).retos);
if (retos.length !== GitComprobar.total) falla('GIT', 'hay ' + retos.length + ' retos y ' + GitComprobar.total + ' validadores');
let hechos = 0;
for (const [i, reto] of retos.entries()) {
  if (i % partes !== parte - 1) continue;
  hechos++;
  const s = soluciones[reto.id];
  const escenario = reto.escenario || s.escenario || {};
  for (const [que, texto, quiero] of [['el estado inicial', s.inicial, false], ['la solución', s.solucion, true], ...(s.trampas || [s.trampa]).map((t) => ['una trampa', t, false])]) {
    await preparar(reto.id, escenario);
    await escribir(texto);
    const r = GitComprobar.validarConResultado(reto.id, '', { estado: await leer() });
    if (r.ok !== quiero) falla(reto.id, `${que} ${r.ok ? 'aprueba' : 'no aprueba'}: ${JSON.stringify(texto)} → ${r.msg}\n${c0.slice(-300)}`);
  }
}

if (parte === 1) {
  // La propuesta de cambio: se publica, se lee, se une en el servidor y llega con git pull.
  const pr = retos.find((r) => r.id === 'GIT-9.1.1');
  for (const modo of ['unir', 'juntar']) {
    await preparar(pr.id, pr.escenario);
    await escribir(soluciones[pr.id].solucion + '\necho "// ñandú" > api.js\ngit commit -am "Agrega la función"\ngit push');
    let [p] = await propuestas('demo.git');
    if (!p || p.estado !== 'abierta' || p.rama !== 'feat/api' || p.commits.length !== 2 || p.choques.length || p.mas !== 1 || p.archivos[0].lineas.at(-1).texto !== '+// ñandú') falla('propuesta', JSON.stringify(p));
    const u = await orden(`/usr/local/sbin/nexus-propuestas demo.git ${modo} feat/api`);
    if (u.rc) falla('propuesta', modo + ' devolvió ' + u.rc);
    [p] = await propuestas('demo.git');
    if (p.estado !== 'unida') falla('propuesta', modo + ': sigue ' + p.estado);
    await escribir('git switch main\ngit pull origin main');
    const st = await leer();
    const punta = st.commits.find((c) => c.id === st.branches.main);
    if (!('api.js' in punta.files) || !!punta.parent2 !== (modo === 'unir')) falla('propuesta', modo + ': main no quedó como se esperaba');
  }
  // GIT-10.3.2: al subir la rama, los dos archivos chocan y no se deja unir.
  const con = retos.find((r) => r.id === 'GIT-10.3.2');
  await preparar(con.id, con.escenario);
  await escribir('git push -u origin feat/carrito');
  const [c] = await propuestas('tienda.git');
  if (c.choques.map((x) => x.archivo).join() !== 'README.md,precios.js' || !c.choques[1].lineas.some((l) => /^<{7} main/.test(l))) falla('conflicto', JSON.stringify(c.choques));
  if (!(await orden('/usr/local/sbin/nexus-propuestas tienda.git unir feat/carrito')).rc) falla('conflicto', 'dejó unir una rama que choca');
}

emu.stop();
const media = (t) => Math.round(t.reduce((a, b) => a + b, 0) / t.length);
console.log(`git-vm ${parte}/${partes}: ${hechos} retos · preparar ~${media(tiempos.sembrar)} ms · leer el estado ~${media(tiempos.leer)} ms`);
if (fallos) { console.log(fallos + ' fallos'); process.exit(1); }
console.log('git-vm: todo bien');
process.exit(0);
