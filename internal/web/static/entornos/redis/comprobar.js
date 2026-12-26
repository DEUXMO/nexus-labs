(function (root) {
  'use strict';

  var SimRef = root.RedisSim;
  if (!SimRef && typeof require === 'function') SimRef = require('./redis-sim.js');

  // Segunda pasada con otros datos: así no aprueba quien copia el resultado en vez de calcularlo.
  var OTROS_DATOS = [
    'SET sesion:ana "en pausa" EX 900',
    'HSET alumno:101 nombre "Gael Soto" nivel 5',
    'LPUSH cola:tareas "revisar:foro"',
    'ZADD ranking:notas 93 hugo 60 diego'
  ].join('\n');

  // «ref» es una forma correcta de hacerlo; «usa», las órdenes que el reto practica (una lista: cualquiera vale).
  var RETOS = {
    'REDIS-1.1.1': { ref: 'SET curso:actual "redis"', bien: '¡Muy bien! Guardaste tu primera clave.', mal: 'Guarda «redis» en la clave curso:actual con SET.' },
    'REDIS-1.2.1': { ref: 'GET sesion:ana', bien: '¡Correcto! Leíste el valor de sesion:ana.', mal: 'Lee la clave sesion:ana con GET.' },
    'REDIS-1.3.1': { ref: 'DEL sesion:ana\nEXISTS sesion:ana', bien: '¡Eso es! EXISTS responde 0: la clave ya no está.', mal: 'Borra sesion:ana con DEL y, en la línea siguiente, comprueba con EXISTS que ya no está.' },
    'REDIS-1.4.1': { ref: 'MSET aula:1 "Algoritmos" aula:2 "Redes"\nMGET aula:1 aula:2', usa: ['MSET', 'MGET'], bien: '¡Perfecto! Dos claves en un solo viaje.', mal: 'Guarda las dos aulas con un MSET y léelas con un MGET, primero aula:1 y luego aula:2.' },
    'REDIS-2.1.1': { ref: 'SET sesion:bruno "activa" EX 1800\nTTL sesion:bruno', bien: '¡Muy bien! La sesión de Bruno se borrará sola en media hora.', mal: 'Guarda sesion:bruno con el valor «activa» y EX 1800, y después consulta su TTL.' },
    'REDIS-2.2.1': { ref: 'EXPIRE cola:tareas 600', bien: '¡Correcto! La cola conserva sus datos y ahora vence en 10 minutos.', mal: 'Usa EXPIRE sobre cola:tareas con 600 segundos.' },
    'REDIS-2.3.1': { ref: 'SET sesion:ana "ausente" KEEPTTL', bien: '¡Bien visto! Cambiaste el valor y el vencimiento sigue igual.', mal: 'Un SET normal quita el vencimiento. Cambia sesion:ana a «ausente» añadiendo KEEPTTL al final.' },
    'REDIS-2.4.1': { ref: 'SET cache:inicio "lista" EX 300 NX', usa: ['NX'], bien: '¡Excelente! Solo se guarda si no había nada: así dos procesos no se pisan.', mal: 'Guarda cache:inicio con «lista», EX 300 y NX.' },
    'REDIS-3.1.1': { ref: 'HSET alumno:102 nombre "Bruno Paz" curso "Redes"', bien: '¡Muy bien! La ficha de Bruno cabe en una sola clave.', mal: 'Crea alumno:102 con HSET y dos campos: nombre «Bruno Paz» y curso «Redes».' },
    'REDIS-3.2.1': { ref: 'HGET alumno:101 nombre', bien: '¡Correcto! Trajiste solo el campo que hacía falta.', mal: 'Lee solo el campo nombre de alumno:101 con HGET.' },
    'REDIS-3.3.1': { ref: 'HINCRBY alumno:101 nivel 1\nHGETALL alumno:101', usa: ['HINCRBY'], bien: '¡Eso es! Subiste el nivel sin leerlo antes.', mal: 'Suma 1 al campo nivel de alumno:101 con HINCRBY y después mira la ficha entera con HGETALL.' },
    'REDIS-3.4.1': { ref: 'HDEL alumno:101 curso', bien: '¡Perfecto! Quitaste un campo y la ficha sigue ahí.', mal: 'Quita solo el campo curso de alumno:101 con HDEL. Con DEL se borraría la ficha entera.' },
    'REDIS-4.1.1': { ref: 'LPUSH cola:tareas "publicar:notas"', bien: '¡Muy bien! La tarea nueva entra por la izquierda y espera su turno.', mal: 'Añade «publicar:notas» a cola:tareas por la izquierda, con LPUSH.' },
    'REDIS-4.2.1': { ref: 'RPOP cola:tareas', bien: '¡Correcto! Sale primero la tarea que llegó antes.', mal: 'Saca la tarea más antigua de cola:tareas: está a la derecha, así que usa RPOP una vez.' },
    'REDIS-4.3.1': { ref: 'LLEN cola:tareas\nLRANGE cola:tareas 0 -1', bien: '¡Eso es! Contaste la cola y la viste entera sin sacar nada.', mal: 'Cuenta las tareas con LLEN y después míralas todas con LRANGE cola:tareas 0 -1.' },
    'REDIS-4.4.1': { ref: 'LTRIM cola:tareas 0 1', bien: '¡Perfecto! Quedan solo las dos más recientes.', mal: 'Deja solo las posiciones 0 y 1 de cola:tareas con LTRIM.' },
    'REDIS-5.1.1': { ref: 'ZADD ranking:notas 97 "fabio"', bien: '¡Muy bien! Fabio entra directo a su puesto.', mal: 'Añade a fabio con 97 puntos en ranking:notas. Los puntos van antes del nombre.' },
    'REDIS-5.2.1': { ref: 'ZREVRANGE ranking:notas 0 2 WITHSCORES', bien: '¡Excelente! Ese es el podio, con sus notas.', mal: 'Pide las posiciones 0 a 2 de mayor a menor, con ZREVRANGE y WITHSCORES.' },
    'REDIS-5.3.1': { ref: 'ZINCRBY ranking:notas 5 "diego"', usa: ['ZINCRBY'], bien: '¡Correcto! Sumaste 5 puntos y el ranking se ordenó solo.', mal: 'Suma 5 puntos a diego en ranking:notas con ZINCRBY.' },
    'REDIS-5.4.1': { ref: 'ZREVRANK ranking:notas "carla"\nZSCORE ranking:notas "carla"', bien: '¡Perfecto! Carla está en la posición 2: es la tercera, porque se cuenta desde 0.', mal: 'Pide el puesto de carla de mayor a menor con ZREVRANK y después su nota con ZSCORE.' },
    'REDIS-6.1.1': { ref: 'SELECT 1\nHSET sesion:101 nombre "Ana" rol "estudiante"\nEXPIRE sesion:101 1800', bien: '¡Muy bien! Las sesiones viven en db1, separadas y con fecha de caducidad.', mal: 'Pásate a la base 1 con SELECT, crea sesion:101 con nombre «Ana» y rol «estudiante», y dale 1800 segundos con EXPIRE.' },
    'REDIS-6.2.1': { ref: 'INCR visitas:inicio\nINCR visitas:inicio\nINCR visitas:inicio\nGET visitas:inicio', usa: ['INCR'], bien: '¡Eso es! Tres visitas contadas sin perder ninguna.', mal: 'Usa INCR visitas:inicio tres veces y después lee el total con GET.' },
    'REDIS-6.3.1': { ref: 'ZINCRBY ranking:notas 20 "diego"\nDEL cache:ranking', usa: ['ZINCRBY'], bien: '¡Bien pensado! Sin la copia vieja, nadie verá un ranking atrasado.', mal: 'Suma 20 puntos a diego con ZINCRBY y borra cache:ranking, que se quedó atrasada.' },
    'REDIS-6.4.1': { ref: 'INCR visitas:panel\nSET cache:panel "listo" EX 120\nSELECT 1\nSET sesion:ana "activa" EX 1800', bien: '¡Proyecto terminado! Contador, caché y sesiones, cada cosa en su sitio.', mal: 'En db0: INCR visitas:panel y cache:panel con «listo» durante 120 segundos. Después SELECT 1 y sesion:ana con «activa» durante 1800.' }
  };

  // Lo que hay que ver en la respuesta. Las demás órdenes se comprueban por cómo quedan los datos.
  var LECTURAS = /^(GET|MGET|EXISTS|TTL|HGET|HGETALL|LLEN|LRANGE|ZREVRANGE|ZREVRANK|ZSCORE)$/;

  function correr(texto, otros) {
    var sim = SimRef.create();
    if (otros) sim.ejecutar(OTROS_DATOS);
    var antes = foto(sim);
    return { antes: antes, res: sim.ejecutar(texto), despues: foto(sim) };
  }

  // Cada clave con su base, tipo, vencimiento y valor. El orden de los campos de un hash o un ranking no cuenta.
  function foto(sim) {
    var out = new Map();
    sim.estado().bases.forEach(function (b) {
      b.claves.forEach(function (c) {
        var v = c.tipo === 'HASH' || c.tipo === 'ZSET' ? c.valor.map(function (p) { return JSON.stringify(p); }).sort() : c.valor;
        out.set(b.numero + ' ' + c.clave, JSON.stringify([c.tipo, c.ttl, v]));
      });
    });
    return out;
  }

  // Las claves de más que cree el alumno para practicar no estorban; cambiar o borrar otras, sí.
  function mismosDatos(mio, ref) {
    var claves = new Set(Array.from(ref.antes.keys()).concat(Array.from(ref.despues.keys())));
    return Array.from(claves).every(function (k) { return mio.despues.get(k) === ref.despues.get(k); });
  }

  // Las lecturas del reto tienen que salir, en su orden, sobre la misma clave y base.
  function mismasLecturas(mio, ref) {
    var i = 0;
    return ref.res.pasos.filter(function (p) { return LECTURAS.test(p.orden); }).every(function (p) {
      while (i < mio.res.pasos.length) {
        var m = mio.res.pasos[i++];
        if (m.ok && m.respuesta === p.respuesta && m.base === p.base && m.datos[0] === p.datos[0]) return true;
      }
      return false;
    });
  }

  function no(msg) { return { ok: false, msg: msg }; }

  function validar(id, texto) {
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) return no('No se encontró el validador para este reto.');
    var reto = RETOS[id];
    var mio = correr(texto, false);
    if (!mio.res.pasos.length) return no(mio.res.error);
    var bien = [false, true].every(function (otros) {
      var m = correr(texto, otros);
      var r = correr(reto.ref, otros);
      return mismosDatos(m, r) && mismasLecturas(m, r);
    });
    if (!bien) return no((mio.res.error ? mio.res.error + ' ' : '') + reto.mal);
    var falta = (reto.usa || []).filter(function (o) {
      return !mio.res.pasos.some(function (p) { return p.ok && (p.orden === o || p.datos.slice(2).some(function (d) { return d.toUpperCase() === o; })); });
    });
    return falta.length ? no('El resultado es correcto, pero este reto practica ' + falta.join(' y ') + '. ' + reto.mal) : { ok: true, msg: reto.bien };
  }

  var api = { validar: validar, total: Object.keys(RETOS).length };
  root.RedisComprobar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
