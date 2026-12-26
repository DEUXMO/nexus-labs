(function (root) {
  'use strict';

  var SimRef = root.Neo4jSim;
  if (!SimRef && typeof require === 'function') SimRef = require('./neo4j-sim.js');

  // Segunda pasada con otro grafo: así no aprueba una consulta que solo acierta por casualidad.
  var OTROS_DATOS = [
    'CREATE (:Estudiante {nombre: "Gael", edad: 31})-[:CURSA]->(:Ruta {titulo: "Linux", horas: 12});',
    'MATCH (a:Estudiante {nombre: "Ana"}), (r:Ruta {titulo: "Redes"}) SET a.edad = 28 CREATE (a)-[:CURSA]->(r);',
    'MATCH (d:Estudiante {nombre: "Diego"}), (r:Ruta {titulo: "Linux"}) CREATE (d)-[:CURSA]->(r), (d)-[:DOMINA]->(r)'
  ].join('\n');

  // «ref» es una forma correcta de hacerlo; «usa», lo que el reto practica; «orden»: el orden de las filas cuenta.
  var RETOS = {
    'NEO-1.1.1': { ref: 'MATCH (e:Estudiante) RETURN e', bien: '¡Muy bien! Encontraste a los 3 estudiantes.', mal: 'Busca los nodos con la etiqueta Estudiante y devuélvelos enteros.' },
    'NEO-1.2.1': { ref: 'MATCH (e:Estudiante) RETURN e.nombre, e.edad', bien: '¡Correcto! Pediste solo las propiedades que hacían falta.', mal: 'Devuelve dos columnas: el nombre y la edad, en ese orden.' },
    'NEO-1.3.1': { ref: 'MATCH (r:Ruta {titulo: "SQL"}) RETURN r.horas', bien: '¡Eso es! La ruta SQL dura 20 horas.', mal: 'Busca la Ruta con titulo "SQL" y devuelve sus horas.' },
    'NEO-1.4.1': { ref: 'MATCH (r:Ruta) WHERE r.horas < 18 RETURN r.titulo', bien: '¡Perfecto! Filtraste con una condición.', mal: 'Usa WHERE para quedarte con las rutas de menos de 18 horas y devuelve su titulo.' },
    'NEO-2.1.1': { ref: 'MATCH (e:Estudiante)-[:CURSA]->(r:Ruta) RETURN e.nombre, r.titulo', bien: '¡Muy bien! Recorriste las relaciones CURSA.', mal: 'Une los dos nodos con -[:CURSA]-> y devuelve el nombre y el titulo.' },
    'NEO-2.2.1': { ref: 'MATCH (r:Ruta {titulo: "SQL"})<-[:USA]-(p:Proyecto) RETURN p.titulo', bien: '¡Bien visto! La flecha sale del proyecto y llega a la ruta.', mal: 'La relación USA va del Proyecto a la Ruta. Gira la flecha y devuelve el titulo del proyecto.' },
    'NEO-2.3.1': { ref: 'MATCH (e:Estudiante {nombre: "Luz"})-[x]->(r:Ruta) RETURN type(x), r.titulo', bien: '¡Correcto! Luz cursa SQL y domina Redes.', mal: 'Ponle nombre a la relación, sin tipo, y devuelve type() de ella y el titulo de la ruta.' },
    'NEO-2.4.1': { ref: 'MATCH (a:Estudiante {nombre: "Ana"})-[:CURSA]->(r:Ruta)<-[:CURSA]-(c:Estudiante) RETURN c.nombre, r.titulo', bien: '¡Excelente! Dos saltos y ya sabes con quién estudia Ana.', mal: 'De Ana sale una flecha a la ruta, y a esa misma ruta llega otra desde su compañero. Devuelve el nombre y el titulo.' },
    'NEO-3.1.1': { ref: 'CREATE (e:Estudiante {nombre: "Eva", edad: 20})', bien: '¡Muy bien! Eva ya está en el grafo, todavía sin relaciones.', mal: 'Crea un Estudiante con nombre "Eva" y edad 20.' },
    'NEO-3.2.1': { ref: 'CREATE (p:Proyecto {titulo: "Blog"})-[:USA]->(r:Ruta {titulo: "Web", horas: 30})', bien: '¡Eso es! Dos nodos y su relación en una sola consulta.', mal: 'Crea el Proyecto "Blog", la Ruta "Web" de 30 horas y la relación USA que va del proyecto a la ruta.' },
    'NEO-3.3.1': { ref: 'MATCH (e:Estudiante {nombre: "Luz"}), (r:Ruta {titulo: "NoSQL"}) CREATE (e)-[:CURSA]->(r)', bien: '¡Correcto! Uniste dos nodos que ya existían, sin repetirlos.', mal: 'Primero busca a Luz y la ruta NoSQL con MATCH; después crea solo la relación CURSA entre sus variables.' },
    'NEO-3.4.1': { ref: 'MERGE (a:Estudiante {nombre: "Ana"}) MERGE (b:Estudiante {nombre: "Bruno"})', usa: ['MERGE'], bien: '¡Perfecto! Bruno es nuevo y Ana sigue siendo una sola.', mal: 'Usa un MERGE para Ana y otro para Bruno, solo con su nombre. Con CREATE habría dos Anas.' },
    'NEO-4.1.1': { ref: 'MATCH (r:Ruta {titulo: "SQL"}) SET r.horas = 22', bien: '¡Muy bien! La ruta SQL ahora dura 22 horas.', mal: 'Busca la ruta SQL y cambia sus horas a 22 con SET.' },
    'NEO-4.2.1': { ref: 'MATCH (r:Ruta) SET r.horas = r.horas + 2', bien: '¡Correcto! Cada ruta subió 2 horas a partir de las suyas.', mal: 'Suma 2 a las horas que ya tiene cada ruta: r.horas + 2.' },
    'NEO-4.3.1': { ref: 'MATCH (e:Estudiante {nombre: "Ana"})-[c:CURSA]->(r:Ruta {titulo: "NoSQL"}) DELETE c', bien: '¡Eso es! Quitaste la relación y los dos nodos siguen ahí.', mal: 'Ponle nombre a la relación CURSA entre Ana y NoSQL, y borra solo esa relación.' },
    'NEO-4.4.1': { ref: 'MATCH (p:Proyecto {titulo: "Biblio"}) DETACH DELETE p', bien: '¡Bien hecho! DETACH quita las relaciones y después el nodo.', mal: 'Busca solo el proyecto "Biblio" y bórralo con DETACH DELETE.' },
    'NEO-5.1.1': { ref: 'MATCH (e:Estudiante)-[:CURSA]->(r:Ruta) RETURN r.titulo, count(e)', usa: ['COUNT'], bien: '¡Muy bien! Cypher agrupó solo, sin GROUP BY.', mal: 'Devuelve el titulo de la ruta y count() de sus estudiantes, en ese orden.' },
    'NEO-5.2.1': { ref: 'MATCH (r:Ruta) RETURN r.titulo, r.horas ORDER BY r.horas DESC LIMIT 2', orden: true, bien: '¡Correcto! Las dos rutas más largas, en orden.', mal: 'Devuelve titulo y horas, ordena por horas de mayor a menor y quédate con 2.' },
    'NEO-5.3.1': { ref: 'MATCH (e:Estudiante)-[:CURSA]->(r:Ruta) RETURN e.nombre, collect(r.titulo)', usa: ['COLLECT'], bien: '¡Eso es! Una fila por estudiante, con todas sus rutas.', mal: 'Devuelve el nombre del estudiante y collect() con los titulos de sus rutas.' },
    'NEO-5.4.1': { ref: 'MATCH (a:Estudiante {nombre: "Ana"})-[:COLABORA_CON*1..2]->(b:Estudiante) RETURN b.nombre', bien: '¡Excelente! Llegaste a Luz pasando por Diego.', mal: 'Desde Ana, sigue la relación COLABORA_CON entre 1 y 2 saltos, con *1..2, y devuelve el nombre.' },
    'NEO-6.1.1': { ref: 'MATCH (r:Ruta) WHERE NOT (:Estudiante)-[:CURSA]->(r) RETURN r.titulo', bien: '¡Muy bien! Nadie cursa Redes: hay que darla a conocer.', mal: 'Busca las rutas y, con WHERE NOT, descarta las que tienen algún estudiante que las cursa.' },
    'NEO-6.2.1': { ref: 'MATCH (e:Estudiante)-[:CURSA]->(r:Ruta) WITH r, count(e) AS total WHERE total >= 2 RETURN r.titulo, total', usa: ['WITH'], bien: '¡Correcto! Filtraste después de contar.', mal: 'Cuenta en un WITH, con el nombre total; filtra los que tengan 2 o más, y devuelve el titulo y el total.' },
    'NEO-6.3.1': { ref: 'MATCH (l:Estudiante {nombre: "Luz"})-[:CURSA]->(:Ruta)<-[:CURSA]-(c:Estudiante)-[:CURSA]->(otra:Ruta) WHERE NOT (l)-[:CURSA]->(otra) RETURN DISTINCT otra.titulo', bien: '¡Excelente! Así funciona un «también te puede interesar».', mal: 'De Luz a su ruta, de ahí a quien también la cursa y de esa persona a otra ruta. Descarta las que Luz ya cursa y devuelve el titulo sin repetir.' },
    'NEO-6.4.1': { ref: 'MATCH (r:Ruta {titulo: "Redes"}), (l:Estudiante {nombre: "Luz"}) CREATE (e:Estudiante {nombre: "Eva", edad: 20})-[:CURSA]->(r), (e)-[:COLABORA_CON]->(l) RETURN e.nombre, r.titulo, l.nombre', bien: '¡Proyecto terminado! Eva ya tiene ruta y con quién practicar.', mal: 'Busca la ruta Redes y a Luz. Crea a Eva, de 20 años, con CURSA hacia Redes y COLABORA_CON hacia Luz, y devuelve los tres datos.' }
  };

  function texto(v) { return Array.isArray(v) ? '[' + v.map(texto).sort().join() + ']' : SimRef.mostrar(v); }
  function props(p) { return JSON.stringify(Array.from(p).sort()); }

  // El grafo entero como texto, sin depender del orden en que se creó cada cosa.
  function firma(st) {
    var por = new Map();
    st.nodos.forEach(function (n) { por.set(n.id, n.etiquetas.slice().sort().join(':') + props(n.props)); });
    return JSON.stringify([Array.from(por.values()).sort(), st.rels.map(function (r) { return por.get(r.de) + '-' + r.tipo + props(r.props) + '->' + por.get(r.a); }).sort()]);
  }
  function filas(consulta, orden) {
    var f = consulta.filas.map(function (vs) { return JSON.stringify(vs.map(texto)); });
    return JSON.stringify(orden ? f : f.sort());
  }

  function correr(q, otros) {
    var sim = SimRef.create();
    if (otros) sim.ejecutar(OTROS_DATOS);
    var res = sim.ejecutar(q);
    return { res: res, firma: firma(sim.estado()) };
  }
  // Mismo grafo al final y, si el reto pide ver algo, una consulta con esas mismas filas.
  function igual(q, reto, otros) {
    var mio = correr(q, otros), ref = correr(reto.ref, otros);
    var pide = ref.res.consultas[0];
    return mio.firma === ref.firma && (!pide.devuelve || mio.res.consultas.some(function (c) { return c.devuelve && filas(c, reto.orden) === filas(pide, reto.orden); }));
  }

  function no(msg) { return { ok: false, msg: msg }; }

  function validar(id, q) {
    if (!Object.prototype.hasOwnProperty.call(RETOS, id)) return no('No se encontró el validador para este reto.');
    var reto = RETOS[id];
    var res = correr(q, false).res;
    if (!res.ok) return no(res.error);
    if (!igual(q, reto, false)) return no(reto.mal);
    if (!igual(q, reto, true)) return no('Con este grafo sale bien, pero con otros datos daría un resultado equivocado. ' + reto.mal);
    var falta = (reto.usa || []).filter(function (u) { return !res.consultas.some(function (c) { return c.palabras.indexOf(u) >= 0; }); });
    return falta.length ? no('El resultado es correcto, pero este reto practica ' + falta.join(' y ') + '. ' + reto.mal) : { ok: true, msg: reto.bien };
  }

  var api = { validar: validar, total: Object.keys(RETOS).length };
  root.Neo4jComprobar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
