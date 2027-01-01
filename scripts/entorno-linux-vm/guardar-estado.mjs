// Arranca la máquina en Node con bzImage e initramfs, espera la consola y el agente, y guarda el estado.
// Uso: node guardar-estado.mjs CARPETA_V86_NPM CARPETA_BIOS CARPETA_SALIDA (con bzImage e initramfs.cpio.gz dentro)
// También vale emulador-0.5.530/ del repositorio para las dos primeras: trae libv86.js, v86.wasm y seabios.bin.
import fs from "node:fs";
import path from "node:path";
const [v86dir, biosdir, out, indicador = "alumno@nexus-srv:~\\$ "] = process.argv.slice(2);
const listo = new RegExp(indicador + "(\\x1b\\[6n)?$");
const delRepo = path.join(v86dir, "libv86.js");
let V86;
if (fs.existsSync(delRepo)) {
  const mod = { exports: {} };
  new Function("module", fs.readFileSync(delRepo, "utf8"))(mod);
  ({ V86 } = mod.exports);
} else ({ V86 } = await import(path.join(v86dir, "build/libv86.mjs")));
const vga = path.join(biosdir, "vgabios.bin");
const t0 = Date.now();
const emu = new V86({
  wasm_path: fs.existsSync(delRepo) ? path.join(v86dir, "v86.wasm") : path.join(v86dir, "build/v86.wasm"),
  bios: { url: path.join(biosdir, "seabios.bin") },
  ...(fs.existsSync(vga) && { vga_bios: { url: vga } }),
  bzimage: { url: path.join(out, "bzImage") },
  initrd: { url: path.join(out, "initramfs.cpio.gz") },
  cmdline: "console=ttyS0 quiet loglevel=3 tsc=reliable random.trust_cpu=on init_on_free=1",
  memory_size: 96 * 1024 * 1024,
  vga_memory_size: 2 * 1024 * 1024,
  uart1: true,
  autostart: true,
  disable_speaker: true,
});
let c0 = "", c1 = "";
emu.add_listener("serial0-output-byte", b => { c0 += String.fromCharCode(b); });
emu.add_listener("serial1-output-byte", b => { c1 += String.fromCharCode(b); });
const esperar = (f, ms) => new Promise((ok, mal) => { const t = setInterval(() => { if (f()) { clearInterval(t); ok(); } }, 50); setTimeout(() => { clearInterval(t); mal(new Error("tiempo")); }, ms); });
try {
  await esperar(() => listo.test(c0) && c1.includes("@@listo"), 120000);
} catch (e) { console.log("CONSOLA:\n" + c0.slice(-2000)); console.log("AGENTE:\n" + c1); process.exit(1); }
const tArranque = Date.now() - t0;
console.log("arranque_ms", tArranque);
console.log("consola:", JSON.stringify(c0.slice(-300)));
const enviar1 = s => { for (const ch of Buffer.from(s)) emu.bus.send("serial1-input", ch); };
c1 = "";
enviar1("1 id; ls -la /home/alumno; uname -a\n");
await esperar(() => /^1 \d+ \S*\n/m.test(c1), 20000);
const m = /^1 (\d+) (\S*)\n/m.exec(c1);
console.log("agente rc", m[1], "\n" + Buffer.from(m[2], "base64").toString());
// Guarda estado listo para el alumno.
const st = await emu.save_state();
fs.writeFileSync(path.join(out, "estado.bin"), Buffer.from(st));
console.log("estado_bytes", st.byteLength);
emu.stop(); emu.destroy?.();
process.exit(0);
