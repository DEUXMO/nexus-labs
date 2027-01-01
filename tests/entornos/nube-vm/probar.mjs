// El laboratorio de Nube: arranca la máquina en Node desde el mismo estado guardado que descarga el alumno, prepara
// la escena de cada reto, teclea su solución en la consola y lo revisa dentro. Cada reto aprueba con su solución y no
// aprueba sin hacer nada ni con los errores típicos.   PARTE=1/3 hace solo un tercio. RETO=NUBE-5 filtra.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '../../..');
const entornos = path.join(raiz, 'internal/web/static/entornos');
const dir = path.join(entornos, 'nube-vm');
const emulador = path.join(entornos, 'linux-vm/emulador-0.5.530');
// El repositorio es "type": "module": los scripts clásicos del navegador se cargan a mano.
function clasico(archivo, mod) { new Function('module', fs.readFileSync(archivo, 'utf8'))(mod); return mod && mod.exports; }
const { V86 } = clasico(path.join(emulador, 'libv86.js'), { exports: {} });
for (const f of ['escenas.js', 'avisos.js', 'comprobar.js']) clasico(path.join(dir, f), undefined);
const { NubeEscenas, NubeAvisos, NubeComprobar } = globalThis;
const soluciones = JSON.parse(fs.readFileSync(path.join(aqui, 'soluciones.json')));

const retos = [];
for (let n = 1; n <= 10; n++) retos.push(...JSON.parse(fs.readFileSync(path.join(raiz, `internal/contenido/nube/NUBE-${n}.json`))).retos);
const [parte, partes] = (process.env.PARTE || '1/1').split('/').map(Number);
const mios = retos.filter((r, i) => i % partes === parte - 1 && r.id.startsWith(process.env.RETO || 'NUBE-'));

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
const PROMPT = /alumno@nube:[^$\n]*\$ (\x1b\[6n)?$/;
let edicion = 0;
// Una línea de la terminal, o un archivo guardado desde la pestaña Archivos: la página lo deja en ediciones/ y teclea la orden.
async function escribir(linea) {
  if (linea.archivo) {
    edicion++;
    await orden(`echo ${Buffer.from(linea.texto).toString('base64')} | base64 -d > /var/lib/nexus/ediciones/${edicion}`);
    linea = `nexus-guardar ${linea.archivo} ${edicion}`;
  }
  c0 = '';
  enviar(0, linea + '\r');
  // Las órdenes con «&» devuelven el indicador enseguida y siguen trabajando por detrás.
  await esperar(() => PROMPT.test(c0) && c0.includes('\n'), 30000, linea);
  if (/&\s*$/.test(linea)) await new Promise((ok) => setTimeout(ok, 1000));
}
// Montar la escena cuesta unos segundos: se monta una vez por reto y cada caso parte de esa misma foto de la máquina.
let foto = { id: '', estado: null };
async function preparar(reto) {
  emu.stop();
  const repetida = foto.id === reto.id;
  await emu.restore_state(repetida ? foto.estado.slice(0) : copia());
  emu.run();
  c0 = ''; c1 = ''; todo = '';
  await orden('date -s @' + Math.floor(Date.now() / 1000) + ' >/dev/null');
  if (repetida) return;
  const r = await orden('echo ' + Buffer.from(NubeEscenas.guion(reto.escenario.escena)).toString('base64') + ' | base64 -d | sh', 60000);
  if (r.rc !== 0) throw new Error(`${reto.id}: la escena falló: ${r.out}`);
  foto = { id: reto.id, estado: await emu.save_state() };
}
const ctx = { orden };

let fallos = 0, comprobaciones = 0;
const mal = (t) => { fallos++; console.log('✗ ' + t); };
for (const reto of mios) {
  const s = soluciones[reto.id];
  if (!s) { mal(`${reto.id}: no tiene solución de referencia`); continue; }
  const caso = async (ordenes, aprueba, nombre) => {
    comprobaciones++;
    const t = [Date.now()];
    try {
      await preparar(reto);
      t.push(Date.now());
      for (const o of ordenes) await escribir(o);
      t.push(Date.now());
      const r = await NubeComprobar.validar(reto.comprobar.validador, ctx);
      if (r.ok !== aprueba) mal(`${reto.id}: ${nombre} ${aprueba ? 'no aprueba: ' + r.msg : 'aprueba'}${process.env.VER ? '\n' + todo : ''}`);
      else if (process.env.VER) console.log(`· ${reto.id} ${nombre}: ${r.msg} (${t.map((x) => ((Date.now() - x) / 1000).toFixed(1)).join(' ')})`);
      if (aprueba) {
        const e = JSON.parse((await orden('/usr/local/bin/nexus-estado', 20000)).out);
        if (!Array.isArray(e.ejecuciones) || !Array.isArray(e.servicios) || !e.archivos.length) mal(`${reto.id}: nexus-estado no dice lo que dibuja la página`);
      }
    } catch (e) { mal(`${reto.id}: ${nombre}: ${e.message}`); }
  };
  await caso([], false, 'sin hacer nada');
  for (const m of s.mal || []) await caso(m, false, JSON.stringify(m.map((o) => (o.archivo ? `«${o.archivo}»` : o))));
  await caso(s.bien, true, 'la solución');
}
if (parte === 1 && !process.env.RETO) {
  // Los avisos salen de lo que dice la máquina de verdad.
  await preparar({ id: 'avisos', escenario: { escena: 'verde-rota' } });
  for (const [o, titulo] of [
    ['nexus-ci run', /^Pipeline en verde$/],
    ["sed -i 's/ || socio//' envio.go; nexus-ci run", /^La etapa 2 «pruebas» falló con código 1$/],
    ["sed -i 's/orden:/ordn:/' .nexus-ci.yml; nexus-ci run", /^\.nexus-ci\.yml, línea 4$/],
    ['nexus-proxy volver', /^Falta sudo$/],
    ['nexus-trafico 100', /^\d+ peticiones fallaron$/],
    ['nexus-slo status', /^Presupuesto de errores agotado$/],
    ['nexus-iac plan', /^Sin cambios$/],
    ["sed -i 's/8080/8000/' infra.yml; nexus-iac plan", /^Este plan para el proxy/],
    ['rm estado.json; nexus-iac plan', /^Hay algo corriendo/],
    ['curl -i localhost:9999', /^Nadie contesta/],
    ['nexus-si', /^Esa orden no existe$/],
  ]) {
    comprobaciones++;
    await escribir(o);
    const a = NubeAvisos.aviso(Buffer.from(c0, 'latin1').toString(), 0);
    if (!a || !titulo.test(a.titulo)) mal(`aviso de «${o}»: ${a && a.titulo}\n${c0}`);
  }
  // «sudo sh» conserva el «$ » del que depende la página.
  comprobaciones++;
  c0 = ''; enviar(0, 'sudo sh\r');
  await esperar(() => /root@nube:[^\n]*\$ (\x1b\[6n)?$/.test(c0), 5000, 'sudo sh').catch((e) => mal(e.message));
}
emu.stop();
console.log(`nube-vm ${parte}/${partes}: ${mios.length} retos · ${comprobaciones} comprobaciones · lista en ${tListo} ms`);
if (fallos) { console.log(fallos + ' fallos'); process.exit(1); }
process.exit(0);
