'use strict';

// Ensambla con GNU as y ejecuta con qemu-riscv32: el RISC-V de verdad, para comparar el simulador.
// En Ubuntu: apt install binutils-riscv64-linux-gnu qemu-user
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const NOMBRES = 'zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6'.split(' ');
const LIBRES = NOMBRES.filter((n) => !['zero', 'ra', 'sp', 'gp', 'tp'].includes(n));
const TODOS = ['ra', 'sp', ...LIBRES];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'riscv-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const correr = (orden, args) => new Promise((listo) => {
  cp.execFile(orden, args, { encoding: 'buffer', timeout: 10000, killSignal: 'SIGKILL', maxBuffer: 1 << 24 }, (error, salida, errores) => {
    if (error && error.code === 'ENOENT') throw new Error('Falta el RISC-V de verdad: apt install binutils-riscv64-linux-gnu qemu-user');
    listo({ mal: !!error, cae: !!(error && error.signal), salida, errores });
  });
});

const ANCHO = { palabra: ['sw', 4], media: ['sh', 2], byte: ['sb', 1], texto: ['sb', 1], espacio: ['sw', 4] };
// Las mismas direcciones y los mismos valores de partida que pone el simulador (motor.js).
function preparar(entradas, opciones, nombres) {
  const cambios = Object.keys(opciones.datos || {}).map((n) => {
    const d = nombres.find((x) => x.nombre === n);
    const v = opciones.datos[n];
    const lista = typeof v === 'string' ? Array.from({ length: d.bytes }, (_, i) => (i < v.length ? v.charCodeAt(i) : 0)) : v;
    const [orden, ancho] = ANCHO[d.tipo];
    return [`la gp, ${n}`, ...lista.map((x, i) => `li tp, ${x}\n${orden} tp, ${i * ancho}(gp)`)].join('\n');
  });
  const empieza = LIBRES.map((n) => {
    const v = entradas[n] === undefined ? (opciones.llama && n[0] === 's' ? 7000 + NOMBRES.indexOf(n) : 0) : entradas[n];
    return `li ${n}, ${v}`;
  });
  return [...cambios, ...empieza, 'li gp, 0', 'li tp, 0', 'li sp, 0x30000',
    opciones.llama ? `la ra, zz_vuelta\nj ${opciones.llama}` : 'li ra, 0\nj zz_desde'].join('\n');
}

let numero = 0;
// Devuelve { codigos, registros, datos, texto } o null si el ensamblador lo rechaza. Si el programa se cae,
// «registros» es null; si termina él solo con la llamada 93, no hay registros y «salio» es true.
module.exports = async function real(codigo, entradas = {}, opciones = {}, nombres = []) {
  const p = path.join(dir, `p${numero++}`);
  fs.writeFileSync(`${p}.s`, `.option norvc\n.option norelax\n.globl _start\n.section .zzinicio,"ax",@progbits\n_start:\n${preparar(entradas, opciones, nombres)}
.section .zzpila,"aw",@nobits\n.space 0x2000\n.section .zzsitio,"aw",@nobits\nzz_sitio: .space 256\n.text\nzz_desde:\n${codigo}
.data\nzz_datos:\n.text\nzz_hasta:\n${opciones.llama ? '.word 0\n' : ''}zz_vuelta:\nla gp, zz_sitio\n${TODOS.map((n, i) => `sw ${n}, ${i * 4}(gp)`).join('\n')}
li a7, 64\nli a0, 2\nla a1, zz_sitio\nli a2, ${TODOS.length * 4}\necall
li a7, 64\nli a0, 2\nli a1, 0x20000\nla a2, zz_datos\nsub a2, a2, a1\necall\nli a7, 93\nli a0, 0\necall\n`);
  try {
    if ((await correr('riscv64-linux-gnu-as', ['-march=rv32im', '-mabi=ilp32', `${p}.s`, '-o', `${p}.o`])).mal) return null;
    const enlazado = await correr('riscv64-linux-gnu-ld', ['-melf32lriscv', '--no-relax', '-Ttext=0x10000', '-Tdata=0x20000',
      '--section-start=.zzinicio=0x8000', '--section-start=.zzpila=0x2e000', '--section-start=.zzsitio=0x40000', `${p}.o`, '-o', p]);
    if (enlazado.mal) return null; // una etiqueta que no existe
    const simbolos = (await correr('riscv64-linux-gnu-nm', [p])).salida.toString();
    const hasta = parseInt(/^([0-9a-f]+) \w zz_hasta$/m.exec(simbolos)[1], 16);
    await correr('riscv64-linux-gnu-objcopy', ['-O', 'binary', '-j', '.text', p, `${p}.bin`]);
    const bytes = fs.readFileSync(`${p}.bin`);
    const codigos = [];
    for (let i = 0; i < hasta - 0x10000; i += 4) codigos.push(bytes.readUInt32LE(i));
    const q = await correr('qemu-riscv32', [p]);
    const r = { codigos, registros: null, datos: '', texto: q.salida.toString('latin1'), salio: false };
    if (q.errores.length >= TODOS.length * 4 && !q.cae) {
      r.registros = Object.fromEntries(TODOS.map((n, i) => [n, q.errores.readInt32LE(i * 4)]));
      r.datos = q.errores.subarray(TODOS.length * 4).toString('hex');
    } else if (!q.errores.length && !q.cae) r.salio = true;
    return r;
  } finally {
    for (const ext of ['', '.s', '.o', '.bin']) fs.rmSync(p + ext, { force: true });
  }
};
module.exports.LIBRES = LIBRES;
module.exports.TODOS = TODOS;
