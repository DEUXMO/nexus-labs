'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const raiz = path.resolve(__dirname, '..', '..', '..');
for (const rel of ['redis-sim.js', 'comprobar.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(raiz, 'internal', 'web', 'static', 'entornos', 'redis', rel), 'utf8'), { filename: rel });
}
const { RedisSim, RedisComprobar } = globalThis;

const una = (texto) => RedisSim.create().ejecutar(texto).pasos.at(-1).respuesta;
const casos = {
  // Textos, comillas y contadores
  'SET x "hola mundo"\nGET x': '"hola mundo"',
  "SET x 'a \"b\"'\nGET x": '"a \\"b\\""',
  'get nada': '(nil)',
  'SET x ""\nGET x': '""',
  'SET x "año"\nSTRLEN x': '(integer) 4',
  'INCR n\nINCRBY n 9\nDECR n': '(integer) 9',
  'APPEND x ab\nAPPEND x cd': '(integer) 4',
  'MSET a 1 b 2\nMGET a nada b alumno:101': '1) "1"\n2) (nil)\n3) "2"\n4) (nil)',
  // Vida de las claves
  'TTL sesion:ana': '(integer) 3600',
  'TTL alumno:101': '(integer) -1',
  'TTL nada': '(integer) -2',
  'SET sesion:ana x\nTTL sesion:ana': '(integer) -1',
  'SET sesion:ana x KEEPTTL\nTTL sesion:ana': '(integer) 3600',
  'SET n 1 EX 50\nINCR n\nTTL n': '(integer) 50',
  'EXPIRE sesion:ana 0\nEXISTS sesion:ana': '(integer) 0',
  'PERSIST sesion:ana\nPERSIST sesion:ana': '(integer) 0',
  'SET a 1 NX\nSET a 2 NX\nGET a': '"1"',
  'SET a 1 XX': '(nil)',
  'SETNX a 1\nSETNX a 2': '(integer) 0',
  // Fichas
  'HSET f a 1 b 2\nHSET f a 3 c 4': '(integer) 1',
  'HSET f a 1\nHDEL f a\nEXISTS f': '(integer) 0',
  'HGETALL nada': '(empty array)',
  'HMGET alumno:101 nivel nada': '1) "2"\n2) (nil)',
  // Listas
  'RPUSH l a b c\nLRANGE l -2 -1': '1) "b"\n2) "c"',
  'RPUSH l a b c\nLRANGE l -99 0': '1) "a"',
  'LRANGE cola:tareas 5 9': '(empty array)',
  'RPUSH l a b c\nRPOP l 2': '1) "c"\n2) "b"',
  'RPUSH l a\nLPOP l\nTYPE l': 'none',
  'RPUSH l a b\nLINDEX l -1': '"b"',
  'LTRIM cola:tareas 5 9\nEXISTS cola:tareas': '(integer) 0',
  'RPOP nada': '(nil)',
  // Rankings: con los mismos puntos manda el orden alfabético
  'ZADD z 1 b 1 a 2 c\nZRANGE z 0 -1': '1) "a"\n2) "b"\n3) "c"',
  'ZADD z 1 b 1 a\nZREVRANGE z 0 -1': '1) "b"\n2) "a"',
  'ZADD z 0.1 a\nZINCRBY z 0.2 a': '"0.3"',
  'ZRANGE ranking:notas 0 0 rev withscores': '1) "ana"\n2) "95"',
  'ZRANK ranking:notas nadie': '(nil)',
  'ZREM ranking:notas ana\nZCARD ranking:notas': '(integer) 4',
  // Bases
  'SET a 1\nSELECT 1\nEXISTS a': '(integer) 0',
  'MOVE sesion:ana 1\nSELECT 1\nTTL sesion:ana': '(integer) 3600',
  'SELECT 1\nFLUSHDB\nSELECT 0\nDBSIZE': '(integer) 5',
  'KEYS *:ana': '1) "sesion:ana"',
  'KEYS cache?ranking': '1) "cache:ranking"',
  'KEYS [a-z]*': '(empty array)',
  'RENAME sesion:ana sesion:eva\nTTL sesion:eva': '(integer) 3600',
};
for (const [texto, esperado] of Object.entries(casos)) assert.equal(una(texto), esperado, texto);

const errores = {
  'GET alumno:101': 'WRONGTYPE', 'LPUSH ranking:notas a': 'WRONGTYPE', 'INCR sesion:ana': 'número entero',
  'SET a hola mundo': 'comillas', 'SET a "hola': 'cerrar las comillas', 'SET a "b"c': 'espacio', 'SET a b EX': 'segundos', 'SET a b EX 0': 'mayor que 0',
  'SET a b NX XX': 'No entiendo', 'SET a': 'SET clave valor', 'GET a b': 'Sobran', 'HSET f a': 'HSET clave campo valor', 'HSET f a 1 b': 'dos en dos',
  'ZADD z ana 5': 'antes del miembro', 'SELECT 16': '0 a la 15', 'SELECT uno': 'número entero', 'volar': 'No conozco', constructor: 'No conozco', 'INCRBY n 9999999999999999': 'número entero',
};
for (const [texto, parte] of Object.entries(errores)) {
  const r = una(texto);
  assert(r.startsWith('(error) ') && r.includes(parte), `«${texto}» debería decir «${parte}», y dice: ${r}`);
}
assert.equal(una('ZADD z ana 5\nEXISTS z'), '(integer) 0', 'Un error no deja la clave a medias');
assert.equal(una('nada\n# nota\n\nPING'), 'PONG', 'Una línea con error no detiene las siguientes');
assert.equal(RedisSim.create().ejecutar('# solo una nota').ok, false);
assert.equal(RedisSim.create().ejecutar('x'.repeat(70000)).ok, false);

// Los nombres peligrosos son claves como las demás, y un patrón retorcido no congela.
assert.equal(una('HSET __proto__ __proto__ x\nHGET __proto__ __proto__'), '"x"');
assert.equal({}.x, undefined);
const inicio = Date.now();
una(`SET ${'a'.repeat(5000)} 1\nKEYS ${'*a'.repeat(200)}*b`);
assert(Date.now() - inicio < 1000, 'KEYS tarda demasiado');

// El reloj solo avanza cuando se le pide.
const reloj = RedisSim.create();
assert.deepEqual(reloj.adelantar(59), []);
assert.deepEqual(reloj.adelantar(1), ['cache:ranking']);
assert.equal(reloj.ejecutar('TTL sesion:ana').pasos[0].respuesta, '(integer) 3540');
reloj.reiniciar();
assert.equal(reloj.estado().bases[0].claves.length, 5);

const soluciones = JSON.parse(fs.readFileSync(path.join(__dirname, 'soluciones.json'), 'utf8'));
const ids = Object.keys(soluciones);
assert.equal(ids.length, 24);
assert.equal(RedisComprobar.total, 24);
for (const id of ids) {
  const { inicial, solucion, trampa } = soluciones[id];
  const nivel = JSON.parse(fs.readFileSync(path.join(raiz, 'internal', 'contenido', 'datos', `${id.split('.')[0]}.json`), 'utf8'));
  const reto = nivel.retos.find((r) => r.id === id);
  assert.equal(reto.inicial['comandos.redis'], inicial, `${id}: el inicial de la prueba no es el del reto`);
  assert(RedisSim.create().ejecutar(reto.ejemplo).ok, `${id}: el ejemplo da error`);
  assert.equal(RedisComprobar.validar(id, inicial).ok, false, `${id}: lo inicial NO debe aprobar`);
  assert.equal(RedisComprobar.validar(id, reto.ejemplo).ok, false, `${id}: el ejemplo NO debe aprobar`);
  const s = RedisComprobar.validar(id, solucion);
  assert(s.ok, `${id}: la solución DEBE aprobar (${s.msg})`);
  assert.equal(s.msg, reto.exito, `${id}: dos mensajes de éxito distintos`);
  assert(RedisComprobar.validar(id, `SET practica 1\nerrata\n${solucion.toLowerCase().includes('"') ? solucion : solucion.toLowerCase()}`).ok, `${id}: practicar antes o una errata no debe estorbar`);
  assert.equal(RedisComprobar.validar(id, trampa).ok, false, `${id}: la trampa NO debe aprobar`);
  assert.equal(RedisComprobar.validar(id, `${solucion}\nSELECT 0\nFLUSHDB`).ok, false, `${id}: borrar todo NO debe aprobar`);
}
assert(RedisComprobar.validar('REDIS-5.2.1', 'ZRANGE ranking:notas 0 2 REV WITHSCORES').ok, 'La forma nueva también vale');
assert.equal(RedisComprobar.validar('REDIS-1.2.1', 'ECHO activa').ok, false, 'Copiar el resultado no aprueba');
assert.equal(RedisComprobar.validar('toString', 'PING').ok, false);

console.log(`Redis OK: ${ids.length} retos verificados (iniciales, ejemplos y trampas rechazados; soluciones aprobadas), ${Object.keys(casos).length} órdenes y ${Object.keys(errores).length} errores.`);
