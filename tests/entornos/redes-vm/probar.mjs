// El laboratorio de Redes: arranca la máquina en Node desde el mismo estado guardado que descarga el alumno, prepara
// la escena de cada reto, teclea su solución en la consola y lo revisa dentro. Cada reto aprueba con su solución y no
// aprueba sin hacer nada ni con los errores típicos.   PARTE=1/3 hace solo un tercio. RETO=RED-5 filtra.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '../../..');
const entornos = path.join(raiz, 'internal/web/static/entornos');
const dir = path.join(entornos, 'redes-vm');
const emulador = path.join(entornos, 'linux-vm/emulador-0.5.530');
// El repositorio es "type": "module": los scripts clásicos del navegador se cargan a mano.
function clasico(archivo, mod) { new Function('module', fs.readFileSync(archivo, 'utf8'))(mod); return mod && mod.exports; }
const { V86 } = clasico(path.join(emulador, 'libv86.js'), { exports: {} });
for (const f of ['escenas.js', 'captura.js', 'comprobar.js', 'mapa.js']) clasico(path.join(dir, f), undefined);
const { RedesEscenas, RedesCaptura, RedesComprobar, RedesMapa } = globalThis;
const soluciones = JSON.parse(fs.readFileSync(path.join(aqui, 'soluciones.json')));

const retos = [];
for (let n = 1; n <= 10; n++) retos.push(...JSON.parse(fs.readFileSync(path.join(raiz, `internal/contenido/redes/RED-${n}.json`))).retos);
const [parte, partes] = (process.env.PARTE || '1/1').split('/').map(Number);
const mios = retos.filter((r, i) => i % partes === parte - 1 && r.id.startsWith(process.env.RETO || 'RED-'));

const estado = fs.readFileSync(process.env.ESTADO || path.join(dir, 'imagen-1.0.0/estado.zst'));
const copia = () => estado.buffer.slice(estado.byteOffset, estado.byteOffset + estado.length);
const t0 = Date.now();
const emu = new V86({
  wasm_path: path.join(emulador, 'v86.wasm'),
  bios: { url: path.join(emulador, 'seabios.bin') },
  initial_state: { buffer: copia() },
  memory_size: 96 << 20, vga_memory_size: 2 << 20, uart1: true, autostart: true,
  disable_speaker: true, disable_keyboard: true, disable_mouse: true,
});
let c0 = '', c1 = '', todo = '';
emu.add_listener('serial0-output-byte', (b) => { const ch = String.fromCharCode(b); c0 += ch; todo += ch; });
emu.add_listener('serial1-output-byte', (b) => { c1 += String.fromCharCode(b); });
await new Promise((ok) => emu.add_listener('emulator-ready', ok));
const tListo = Date.now() - t0;

const enviar = (n, s) => { for (const b of Buffer.from(s)) emu.bus.send('serial' + n + '-input', b); };
const esperar = (f, ms, que) => new Promise((ok, mal) => {
  const t = setInterval(() => { if (f()) { clearInterval(t); clearTimeout(z); ok(); } }, 10);
  const z = setTimeout(() => { clearInterval(t); mal(new Error('tiempo agotado: ' + que + '\n' + c0.slice(-600))); }, ms);
});
let sig = 0;
async function orden(cmd, espera = 10000) {
  const id = String(++sig);
  enviar(1, id + ' ' + cmd.replace(/[\r\n]+/g, ' ') + '\n');
  const re = new RegExp('(?:^|\\n)' + id + ' (\\d+) ([A-Za-z0-9+/=]*)\\n');
  await esperar(() => re.test(c1), espera, cmd);
  const m = re.exec(c1);
  return { rc: Number(m[1]), out: Buffer.from(m[2], 'base64').toString() };
}
const PROMPT = /alumno@redes:[^$\n]*\$ (\x1b\[6n)?$/;
async function escribir(linea) {
  c0 = '';
  enviar(0, linea + '\r');
  // Las órdenes con «&» devuelven el indicador enseguida y siguen trabajando por detrás.
  await esperar(() => PROMPT.test(c0) && c0.includes('\n'), 30000, linea);
  if (/&\s*$/.test(linea)) await new Promise((ok) => setTimeout(ok, 1000));
}
async function preparar(reto) {
  emu.stop();
  await emu.restore_state(copia());
  emu.run();
  c0 = ''; c1 = ''; todo = '';
  await orden('date -s @' + Math.floor(Date.now() / 1000) + ' >/dev/null');
  const r = await orden('echo ' + Buffer.from(RedesEscenas.guion(reto.escenario.escena)).toString('base64') + ' | base64 -d | sh', 30000);
  if (r.rc !== 0) throw new Error(`${reto.id}: la escena falló: ${r.out}`);
}
const ctx = { orden, paquetes: () => RedesCaptura.paquetes(todo) };

let fallos = 0, comprobaciones = 0;
const mal = (t) => { fallos++; console.log('✗ ' + t); };
for (const reto of mios) {
  const s = soluciones[reto.id];
  if (!s) { mal(`${reto.id}: no tiene solución de referencia`); continue; }
  const caso = async (ordenes, aprueba, nombre) => {
    comprobaciones++;
    try {
      await preparar(reto);
      for (const o of ordenes) await escribir(o);
      const r = await RedesComprobar.validar(reto.comprobar.validador, ctx);
      if (r.ok !== aprueba) mal(`${reto.id}: ${nombre} ${aprueba ? 'no aprueba: ' + r.msg : 'aprueba'}${process.env.VER ? '\n' + todo : ''}`);
      else if (process.env.VER) console.log(`· ${reto.id} ${nombre}: ${r.msg}`);
      if (aprueba && RedesMapa) { const m = RedesMapa.leer((await orden('/usr/local/sbin/nexus-mapa', 20000)).out); if (!Object.keys(m).length) mal(`${reto.id}: el mapa no se puede leer`); }
    } catch (e) { mal(`${reto.id}: ${nombre}: ${e.message}`); }
  };
  await caso([], false, 'sin hacer nada');
  for (const m of s.mal || []) await caso(m, false, JSON.stringify(m));
  await caso(s.bien, true, 'la solución');
}
if (parte === 1 && !process.env.RETO) {
  // Los avisos salen de lo que dice la máquina de verdad.
  await preparar(retos[0]);
  for (const [o, titulo] of [
    ['ip netns add lab', /Falta sudo/],
    ['sudo ip netns exec cassa ip addr', /no existe/],
    ["sudo ip netns exec router tcpdump 'portt 80'", /filtro de tcpdump/],
    ['sudo ip netns exec internet ping -c 1 -W 1 10.10.0.2', /No hay camino/],
    ['sudo ip netns exec casa ping -c 2 -W 1 203.0.113.10', /0 recibidos/],
    ['sudo ip netns exec casa ping -c 2 10.10.0.1', /2 recibidos/],
  ]) {
    comprobaciones++;
    await escribir(o);
    const a = RedesCaptura.aviso(c0, 0);
    if (!a || !titulo.test(a.titulo)) mal(`aviso de «${o}»: ${a && a.titulo}\n${c0}`);
  }
  // «sudo sh» conserva el «$ » del que depende la página.
  comprobaciones++;
  c0 = ''; enviar(0, 'sudo sh\r');
  await esperar(() => /root@redes:[^\n]*\$ (\x1b\[6n)?$/.test(c0), 5000, 'sudo sh').catch((e) => mal(e.message));
}
emu.stop();
console.log(`redes-vm ${parte}/${partes}: ${mios.length} retos · ${comprobaciones} comprobaciones · lista en ${tListo} ms`);
if (fallos) { console.log(fallos + ' fallos'); process.exit(1); }
process.exit(0);
