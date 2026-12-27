// Prototipo de la terminal Linux real (entornos/linux-vm): arranca la máquina en Node desde el mismo
// estado guardado que descarga el alumno, escribe cada solución en la consola y revisa el reto dentro.
// Cada reto aprueba con su solución y no aprueba sin hacer nada.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const dir = path.join(raiz, 'internal/web/static/entornos/linux-vm');
// El repositorio es "type": "module": los scripts clásicos del navegador se cargan a mano.
function clasico(archivo, mod) { new Function('module', fs.readFileSync(archivo, 'utf8'))(mod); return mod && mod.exports; }
const { V86 } = clasico(path.join(dir, 'emulador-0.5.530/libv86.js'), { exports: {} });
clasico(path.join(dir, 'comprobar-vm.js'), undefined);
const C = globalThis.LinuxVMComprobar;

const estado = fs.readFileSync(path.join(dir, 'imagen-1.0.0/estado.zst'));
const t0 = Date.now();
const emu = new V86({
  wasm_path: path.join(dir, 'emulador-0.5.530/v86.wasm'),
  bios: { url: path.join(dir, 'emulador-0.5.530/seabios.bin') },
  initial_state: { buffer: estado.buffer.slice(estado.byteOffset, estado.byteOffset + estado.length) },
  memory_size: 96 << 20, vga_memory_size: 2 << 20, uart1: true, autostart: true,
  disable_speaker: true, disable_keyboard: true, disable_mouse: true,
});
let c0 = '', c1 = '';
emu.add_listener('serial0-output-byte', (b) => { c0 += String.fromCharCode(b); });
emu.add_listener('serial1-output-byte', (b) => { c1 += String.fromCharCode(b); });
await new Promise((ok) => emu.add_listener('emulator-ready', ok));
const tListo = Date.now() - t0;

const enviar = (n, s) => { for (const b of Buffer.from(s)) emu.bus.send('serial' + n + '-input', b); };
const esperar = (f, ms, que) => new Promise((ok, mal) => {
  const t = setInterval(() => { if (f()) { clearInterval(t); clearTimeout(z); ok(); } }, 10);
  const z = setTimeout(() => { clearInterval(t); mal(new Error('tiempo agotado: ' + que)); }, ms);
});
let sig = 0;
function orden(cmd) {
  const id = String(++sig);
  enviar(1, id + ' ' + cmd + '\n');
  const re = new RegExp('(?:^|\\n)' + id + ' (\\d+) ([A-Za-z0-9+/=]*)\\n');
  return esperar(() => re.test(c1), 10000, cmd).then(() => {
    const m = re.exec(c1);
    return { rc: Number(m[1]), out: Buffer.from(m[2], 'base64').toString() };
  });
}
async function limpio() {
  emu.stop();
  await emu.restore_state(estado.buffer.slice(estado.byteOffset, estado.byteOffset + estado.length));
  emu.run();
  c0 = ''; c1 = '';
}
const PROMPT = /alumno@nexus-srv:[^$\n]*\$ (\x1b\[6n)?$/;
async function escribir(linea) {
  c0 = '';
  enviar(0, linea + '\r');
  await esperar(() => PROMPT.test(c0), 10000, linea);
}

let fallos = 0;
const tiempos = [];
for (const id of C.retos) {
  await limpio();
  const sin = await C.validar(id, { orden });
  if (sin.ok) { fallos++; console.log('✗', id, 'aprueba sin hacer nada'); }
  const t = Date.now();
  await escribir(C.soluciones[id]);
  const con = await C.validar(id, { orden });
  tiempos.push(Date.now() - t);
  if (!con.ok) { fallos++; console.log('✗', id, 'no aprueba con', JSON.stringify(C.soluciones[id]), '→', con.msg); }
}
// Reto sin revisión en la máquina: avisa en vez de aprobar.
const otro = await C.validar('LIN-5.1.1', { orden });
if (otro.ok || !/todavía no/.test(otro.msg)) { fallos++; console.log('✗ un reto sin revisión aprobó o no avisó'); }
// Lo que se guarda (historial) se repite al volver al reto.
await limpio();
await escribir('mkdir -p uno/dos');
const hist = (await orden('cat /home/alumno/.ash_history')).out;
await limpio();
c0 = '';
enviar(0, '\x0c' + hist.split('\n').filter(Boolean).map((l) => l + '\r').join(''));
await esperar(() => /uno\/dos[\s\S]*\$ (\x1b\[6n)?$/.test(c0), 10000, 'repetir historial');
if ((await orden('test -d /home/alumno/uno/dos')).rc !== 0) { fallos++; console.log('✗ el historial no se repite'); }

emu.stop();
console.log(`linux-vm: ${C.retos.length} retos · máquina lista en ${tListo} ms · revisar un reto ~${Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length)} ms`);
if (fallos) { console.log(fallos + ' fallos'); process.exit(1); }
console.log('linux-vm: todo bien');
process.exit(0);
