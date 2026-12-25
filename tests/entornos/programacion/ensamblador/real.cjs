'use strict';

// Ensambla con GNU as y ejecuta con qemu-riscv32: el RISC-V de verdad, para comparar el simulador.
// En Ubuntu: apt install binutils-riscv64-linux-gnu qemu-user
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const NOMBRES = 'zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6'.split(' ');
const LIBRES = NOMBRES.filter((n) => !['zero', 'ra', 'sp', 'gp', 'tp'].includes(n));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'riscv-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const f = (ext) => path.join(dir, `p${ext}`);
const correr = (orden, args) => cp.spawnSync(orden, args, { encoding: null, timeout: 10000 });

// Devuelve { codigos, registros } o null si el ensamblador lo rechaza. Los registros empiezan en 0 salvo
// las entradas, y al terminar se escriben todos por la salida.
module.exports = function real(codigo, entradas = {}) {
  const inicio = LIBRES.map((n) => `li ${n}, ${entradas[n] || 0}`).join('\n');
  const fin = `la sp, sitio\n${LIBRES.map((n, i) => `sw ${n}, ${i * 4}(sp)`).join('\n')}
li a7, 64\nli a0, 1\nla a1, sitio\nli a2, ${LIBRES.length * 4}\necall\nli a7, 93\nli a0, 0\necall\n.bss\n.align 4\nsitio: .space 256\n`;
  fs.writeFileSync(f('.s'), `.option norvc\n.option norelax\n.globl _start\n_start:\n${inicio}\n.globl desde\ndesde:\n${codigo}\n.globl hasta\nhasta:\n${fin}`);
  const as = correr('riscv64-linux-gnu-as', ['-march=rv32i', '-mabi=ilp32', f('.s'), '-o', f('.o')]);
  if (as.error) throw new Error('Falta el ensamblador de RISC-V: apt install binutils-riscv64-linux-gnu qemu-user');
  if (as.status !== 0) return null;
  if (correr('riscv64-linux-gnu-ld', ['-melf32lriscv', '--no-relax', f('.o'), '-o', f('')]).status !== 0) throw new Error('ld falló');
  const simbolos = correr('riscv64-linux-gnu-nm', [f('.o')]).stdout.toString();
  const lugar = (n) => parseInt(new RegExp(`^([0-9a-f]+) \\w ${n}$`, 'm').exec(simbolos)[1], 16);
  correr('riscv64-linux-gnu-objcopy', ['-O', 'binary', '-j', '.text', f('.o'), f('.bin')]);
  const bytes = fs.readFileSync(f('.bin'));
  const codigos = [];
  for (let i = lugar('desde'); i < lugar('hasta'); i += 4) codigos.push(bytes.readUInt32LE(i));
  const q = correr('qemu-riscv32', [f('')]);
  if (q.error) throw new Error('Falta qemu-riscv32: apt install qemu-user');
  const registros = {};
  if (q.status === 0) LIBRES.forEach((n, i) => { registros[n] = q.stdout.readInt32LE(i * 4); });
  return { codigos, registros: q.status === 0 ? registros : null };
};
module.exports.LIBRES = LIBRES;
