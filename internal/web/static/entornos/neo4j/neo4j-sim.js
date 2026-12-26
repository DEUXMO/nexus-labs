(function (root) {
  'use strict';

  // Grafo de práctica en memoria, con la parte de Cypher que usan los retos. Sin red y sin eval.
  var MAX_INPUT = 65536;
  var MAX_PASOS = 200000; // una consulta que recorre más se corta: no debe congelar la página
  var MAX_NODOS = 500;

  var SEMILLA = [
    'CREATE (ana:Estudiante {nombre: "Ana", edad: 22}), (diego:Estudiante {nombre: "Diego", edad: 25}), (luz:Estudiante {nombre: "Luz", edad: 19}),',
    '(sql:Ruta {titulo: "SQL", horas: 20}), (nosql:Ruta {titulo: "NoSQL", horas: 16}), (redes:Ruta {titulo: "Redes", horas: 24}),',
    '(tienda:Proyecto {titulo: "Tienda"}), (biblio:Proyecto {titulo: "Biblio"}),',
    '(ana)-[:CURSA]->(sql), (ana)-[:CURSA]->(nosql), (diego)-[:CURSA]->(nosql), (luz)-[:CURSA]->(sql),',
    '(diego)-[:DOMINA]->(sql), (luz)-[:DOMINA]->(redes),',
    '(tienda)-[:USA]->(sql), (biblio)-[:USA]->(nosql),',
    '(ana)-[:COLABORA_CON]->(diego), (diego)-[:COLABORA_CON]->(luz)'
  ].join('\n');

  var AGREGADOS = { count: 1, collect: 1, sum: 1, avg: 1, min: 1, max: 1 };
  var CLAUSULAS = /^(MATCH|WHERE|RETURN|WITH|CREATE|MERGE|SET|REMOVE|DELETE|DETACH|ORDER|SKIP|LIMIT|OPTIONAL|UNWIND|ON|UNION|CALL)$/;
  var RESERVADAS = /^(MATCH|WHERE|RETURN|WITH|CREATE|MERGE|SET|REMOVE|DELETE|DETACH|ORDER|SKIP|LIMIT|AND|OR|XOR|NOT|IN|IS|NULL|TRUE|FALSE|AS|DISTINCT|CONTAINS|STARTS|ENDS|OPTIONAL|UNWIND|UNION|CASE|CALL)$/;

  function falla(texto) { throw new Error(texto); }
  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------- Palabras ----------

  function separar(texto) {
    var out = [];
    var i = 0;
    while (i < texto.length) {
      var c = texto[i];
      if (/\s/.test(c)) { i++; continue; }
      if (texto.substr(i, 2) === '//') { while (i < texto.length && texto[i] !== '\n') i++; continue; }
      if (texto.substr(i, 2) === '/*') { var fin = texto.indexOf('*/', i + 2); i = fin < 0 ? texto.length : fin + 2; continue; }
      var desde = i;
      if (c === '"' || c === "'") {
        var v = '';
        i++;
        while (i < texto.length && texto[i] !== c) {
          if (texto[i] === '\\' && i + 1 < texto.length) { i++; v += texto[i] === 'n' ? '\n' : texto[i]; } else v += texto[i];
          i++;
        }
        if (i >= texto.length) falla('Falta cerrar las comillas en un texto.');
        i++;
        out.push({ t: 'texto', v: v, a: desde, b: i });
        continue;
      }
      var m = /^\d+(\.\d+)?/.exec(texto.slice(i, i + 40));
      if (m) { i += m[0].length; out.push({ t: 'numero', v: Number(m[0]), a: desde, b: i }); continue; }
      m = /^[A-Za-zÀ-ÖØ-öø-ÿ_][A-Za-zÀ-ÖØ-öø-ÿ_0-9]*/.exec(texto.slice(i, i + 200));
      if (m) { i += m[0].length; out.push({ t: 'nombre', v: m[0], a: desde, b: i }); continue; }
      m = /^(<>|<=|>=|\.\.|\+=|!=|==)/.exec(texto.substr(i, 2));
      var s = m ? m[0] : c;
      if (s === '!=') falla('En Cypher «distinto de» se escribe <>, no !=.');
      if (s === '==') falla('En Cypher se compara con un solo =.');
      if (!m && '()[]{}:,.;=<>+-*/%|'.indexOf(c) < 0) falla('No entiendo el símbolo «' + c + '».' + (/[“”‘’]/.test(c) ? ' Usa comillas rectas: "texto".' : ''));
      i += s.length;
      out.push({ t: 'signo', v: s, a: desde, b: i });
    }
    return out;
  }

  // ---------- Lectura de una consulta ----------

  function lector(texto, palabras) {
    var p = 0;
    var L = {};
    function ver(n) { return palabras[p + (n || 0)]; }
    function es(v, n) { var k = ver(n); return !!k && k.t === 'signo' && k.v === v; }
    function clave(v, n) { var k = ver(n); return !!k && k.t === 'nombre' && k.v.toUpperCase() === v; }
    function toma(v) { if (es(v)) { p++; return true; } return false; }
    function tomaClave(v) { if (clave(v)) { p++; return true; } return false; }
    function aqui() { var k = ver(); return k ? '«' + texto.slice(k.a, k.b) + '»' : 'el final de la consulta'; }
    function exige(v, para) { if (!toma(v)) falla('Falta «' + v + '» ' + para + ', y encontré ' + aqui() + '.'); }
    function nombre(que) {
      var k = ver();
      if (!k || k.t !== 'nombre') falla('Falta ' + que + ', y encontré ' + aqui() + '.');
      p++;
      return k.v;
    }
    function variable() {
      var k = ver();
      if (!k || k.t !== 'nombre') return null;
      if (RESERVADAS.test(k.v.toUpperCase())) falla('«' + k.v + '» es una palabra de Cypher y no sirve como nombre de variable.');
      p++;
      return k.v;
    }

    function mapa() {
      var props = [];
      exige('{', 'para abrir las propiedades');
      if (toma('}')) return props;
      do {
        var k = ver() && ver().t === 'texto' ? falla('Los nombres de las propiedades van sin comillas: {nombre: "Ana"}.') : nombre('el nombre de una propiedad');
        if (es('=')) falla('Dentro de las llaves se usa «:», no «=»: {' + k + ': …}.');
        exige(':', 'después de «' + k + '»');
        props.push([k, expresion()]);
      } while (toma(','));
      exige('}', 'para cerrar las propiedades');
      return props;
    }

    function nodo() {
      exige('(', 'para empezar un nodo');
      var n = { v: variable(), etiquetas: [], props: [] };
      while (toma(':')) n.etiquetas.push(nombre('la etiqueta después de «:»'));
      if (es('{')) n.props = mapa();
      if (!es(')') && ver() && ver().t === 'texto') falla('Un valor suelto no va dentro del nodo. Se escribe así: (:Ruta {titulo: "SQL"}).');
      exige(')', 'para cerrar el nodo');
      return n;
    }

    function relacion() {
      var izq = toma('<');
      exige('-', 'para empezar la relación');
      var r = { v: null, tipos: [], props: [], min: 1, max: 1, varias: false, dir: 0 };
      if (toma('[')) {
        r.v = variable();
        if (toma(':')) {
          do { toma(':'); r.tipos.push(nombre('el tipo de relación después de «:»')); } while (toma('|'));
        }
        if (toma('*')) {
          r.varias = true;
          r.max = Infinity;
          if (ver() && ver().t === 'numero') { r.min = ver().v; r.max = r.min; p++; }
          if (toma('..')) { r.max = Infinity; if (ver() && ver().t === 'numero') { r.max = ver().v; p++; } }
          if (r.min < 0 || r.max < r.min || r.min % 1 || (r.max !== Infinity && r.max % 1)) falla('El número de saltos va de menor a mayor: *1..3.');
        }
        if (es('{')) r.props = mapa();
        exige(']', 'para cerrar la relación');
      }
      exige('-', 'después de la relación');
      var der = toma('>');
      r.dir = izq === der ? 0 : der ? 1 : -1;
      return r;
    }

    function camino() {
      var c = { v: null, nodos: [], rels: [] };
      if (ver() && ver().t === 'nombre' && es('=', 1)) { c.v = variable(); p++; }
      if (ver() && ver().t === 'nombre') falla('Un patrón empieza por un nodo entre paréntesis, como (e:Estudiante), y encontré ' + aqui() + '.');
      c.nodos.push(nodo());
      while (es('-') || (es('<') && es('-', 1))) {
        c.rels.push(relacion());
        c.nodos.push(nodo());
      }
      return c;
    }
    function caminos() {
      var out = [];
      do { out.push(camino()); } while (toma(','));
      return out;
    }

    // De menor a mayor prioridad: OR, AND, NOT, comparación, suma, producto, signo, valor.
    function expresion() {
      var a = conjuncion();
      while (tomaClave('OR')) a = { k: 'o', a: a, b: conjuncion() };
      return a;
    }
    function conjuncion() {
      var a = negacion();
      while (tomaClave('AND')) a = { k: 'y', a: a, b: negacion() };
      return a;
    }
    function negacion() { return tomaClave('NOT') ? { k: 'no', a: negacion() } : comparacion(); }
    function comparacion() {
      var a = suma();
      for (;;) {
        var k = ver();
        if (k && k.t === 'signo' && /^(=|<>|<|>|<=|>=)$/.test(k.v)) { p++; a = { k: 'cmp', op: k.v, a: a, b: suma() }; }
        else if (tomaClave('IN')) a = { k: 'en', a: a, b: suma() };
        else if (tomaClave('CONTAINS')) a = { k: 'texto', op: 'includes', a: a, b: suma() };
        else if (clave('STARTS') || clave('ENDS')) {
          var op = clave('STARTS') ? 'startsWith' : 'endsWith';
          p++;
          if (!tomaClave('WITH')) falla('Después de ' + (op === 'startsWith' ? 'STARTS' : 'ENDS') + ' va WITH.');
          a = { k: 'texto', op: op, a: a, b: suma() };
        } else if (tomaClave('IS')) {
          var no = tomaClave('NOT');
          if (!tomaClave('NULL')) falla('Después de IS va NULL o NOT NULL.');
          a = { k: 'nulo', a: a, no: no };
        } else return a;
      }
    }
    function suma() {
      var a = producto();
      while (es('+') || es('-')) { var op = ver().v; p++; a = { k: 'cuenta', op: op, a: a, b: producto() }; }
      return a;
    }
    function producto() {
      var a = signo();
      while (es('*') || es('/') || es('%')) { var op = ver().v; p++; a = { k: 'cuenta', op: op, a: a, b: signo() }; }
      return a;
    }
    function signo() { return toma('-') ? { k: 'cuenta', op: '-', a: { k: 'valor', v: 0 }, b: signo() } : propiedad(); }
    function propiedad() {
      var a = valor();
      while (toma('.')) a = { k: 'prop', a: a, p: nombre('el nombre de la propiedad después del punto') };
      return a;
    }
    function valor() {
      var k = ver();
      if (!k) falla('La consulta termina antes de tiempo: falta un valor.');
      if (k.t === 'texto' || k.t === 'numero') { p++; return { k: 'valor', v: k.v }; }
      if (toma('[')) {
        var lista = [];
        if (!es(']')) do { lista.push(expresion()); } while (toma(','));
        exige(']', 'para cerrar la lista');
        return { k: 'lista', v: lista };
      }
      if (es('(')) {
        // Puede ser un patrón, como (a)-[:CURSA]->(r), o una cuenta entre paréntesis.
        var antes = p;
        try {
          var c = camino();
          if (c.rels.length) return { k: 'patron', c: c };
        } catch (e) { /* era una expresión */ }
        p = antes + 1;
        var x = expresion();
        exige(')', 'para cerrar el paréntesis');
        return x;
      }
      if (k.t === 'nombre') {
        var mayus = k.v.toUpperCase();
        if (mayus === 'TRUE' || mayus === 'FALSE') { p++; return { k: 'valor', v: mayus === 'TRUE' }; }
        if (mayus === 'NULL') { p++; return { k: 'valor', v: null }; }
        if (es('(', 1)) {
          p += 2;
          var f = { k: 'fn', n: k.v.toLowerCase(), escrito: k.v, distinto: false, args: [] };
          if (f.n === 'count' && toma('*')) f.todo = true;
          else {
            f.distinto = tomaClave('DISTINCT');
            if (!es(')')) do { f.args.push(expresion()); } while (toma(','));
          }
          exige(')', 'para cerrar ' + k.v + '(…)');
          return f;
        }
        if (RESERVADAS.test(mayus)) falla('Falta un valor antes de ' + aqui() + '.');
        p++;
        return { k: 'var', v: k.v };
      }
      return falla('Esperaba un valor y encontré ' + aqui() + '.');
    }

    function proyeccion(c) {
      c.distinto = tomaClave('DISTINCT');
      c.items = [];
      if (toma('*')) c.todo = true;
      else do {
        var desde = ver();
        var x = expresion();
        var item = { x: x, texto: texto.slice(desde.a, palabras[p - 1].b), alias: null };
        if (tomaClave('AS')) item.alias = nombre('el nombre después de AS');
        c.items.push(item);
      } while (toma(','));
      c.orden = [];
      if (tomaClave('ORDER')) {
        if (!tomaClave('BY')) falla('Después de ORDER va BY.');
        do {
          var a = ver();
          var o = { x: expresion() };
          o.texto = texto.slice(a.a, palabras[p - 1].b);
          o.baja = tomaClave('DESC') || tomaClave('DESCENDING');
          if (!o.baja) tomaClave('ASC');
          c.orden.push(o);
        } while (toma(','));
      }
      if (tomaClave('SKIP')) c.salta = expresion();
      if (tomaClave('LIMIT')) c.tope = expresion();
      return c;
    }

    function asignaciones() {
      var out = [];
      do {
        var v = nombre('la variable que quieres cambiar');
        if (toma(':')) out.push({ v: v, etiqueta: nombre('la etiqueta') });
        else if (toma('+=')) out.push({ v: v, mapa: mapa() });
        else {
          exige('.', 'después de «' + v + '», para decir qué propiedad cambias');
          var q = nombre('el nombre de la propiedad');
          if (es(':')) falla('En SET se usa «=», no «:»: SET ' + v + '.' + q + ' = …');
          exige('=', 'para dar el valor nuevo');
          out.push({ v: v, p: q, x: expresion() });
        }
      } while (toma(','));
      return out;
    }

    L.leer = function () {
      var cs = [];
      while (p < palabras.length) {
        var k = ver();
        var n = k.t === 'nombre' ? k.v.toUpperCase() : '';
        if (cs.length && cs[cs.length - 1].k === 'RETURN') falla(CLAUSULAS.test(n) ? 'Después de RETURN termina la consulta. Pon «;» al final si quieres empezar otra.' : 'Sobra ' + aqui() + ' después de RETURN. ¿Falta una coma?');
        p++;
        if (n === 'MATCH') {
          cs.push({ k: n, caminos: caminos(), donde: tomaClave('WHERE') ? expresion() : null });
        } else if (n === 'CREATE') cs.push({ k: n, caminos: caminos() });
        else if (n === 'MERGE') { cs.push({ k: n, camino: camino() }); if (es(',')) falla('MERGE lleva un solo patrón. Escribe otro MERGE para el siguiente.'); }
        else if (n === 'SET') cs.push({ k: n, cambios: asignaciones() });
        else if (n === 'REMOVE') {
          var v = nombre('la variable');
          cs.push(toma(':') ? { k: n, v: v, etiqueta: nombre('la etiqueta') } : (exige('.', 'después de «' + v + '»'), { k: n, v: v, p: nombre('la propiedad') }));
        } else if (n === 'DELETE' || n === 'DETACH') {
          if (n === 'DETACH' && !tomaClave('DELETE')) falla('Después de DETACH va DELETE.');
          var vs = [];
          do { vs.push(nombre('la variable que quieres borrar')); } while (toma(','));
          cs.push({ k: 'DELETE', suelta: n === 'DETACH', vs: vs });
        } else if (n === 'WITH') { var w = proyeccion({ k: n }); w.donde = tomaClave('WHERE') ? expresion() : null; cs.push(w); }
        else if (n === 'RETURN') cs.push(proyeccion({ k: n }));
        else if (n === 'WHERE') falla('WHERE va justo después de MATCH.');
        else if (CLAUSULAS.test(n)) falla('«' + k.v + '» existe en Cypher, pero no aquí o no en este simulador.');
        else { p--; falla((cs.length ? 'No entiendo ' + aqui() + ' en ese lugar.' : 'Una consulta empieza por MATCH, CREATE o MERGE, y encontré ' + aqui() + '.')); }
      }
      var ultima = cs[cs.length - 1];
      if (ultima.k === 'MATCH' || ultima.k === 'WITH') falla('Falta decir qué quieres ver: termina con RETURN.');
      return cs;
    };
    return L;
  }

  // ---------- Valores ----------

  function esNodo(v) { return !!v && v.es === 'nodo'; }
  function esRel(v) { return !!v && v.es === 'rel'; }
  // Identidad de un valor para comparar, agrupar y quitar repetidos.
  function huella(v) {
    if (esNodo(v) || esRel(v)) return v.es + v.id;
    if (v && v.es === 'camino') return 'c' + v.nodos.map(huella).join() + v.rels.map(huella).join();
    if (Array.isArray(v)) return '[' + v.map(huella).join() + ']';
    return JSON.stringify(v);
  }
  function mostrar(v) {
    if (v === null || v === undefined) return 'null';
    if (esNodo(v)) return '(' + v.etiquetas.map(function (e) { return ':' + e; }).join('') + props(v, v.etiquetas.length) + ')';
    if (esRel(v)) return '[:' + v.tipo + props(v, 1) + ']';
    if (v.es === 'camino') return v.nodos.map(function (n, i) {
      if (!i) return mostrar(n);
      var r = v.rels[i - 1];
      return (r.a === n.id && r.a !== r.de ? '-' + mostrar(r) + '->' : '<-' + mostrar(r) + '-') + mostrar(n);
    }).join('');
    if (Array.isArray(v)) return '[' + v.map(mostrar).join(', ') + ']';
    return JSON.stringify(v);
  }
  function props(v, espacio) {
    var ks = Array.from(v.props.keys());
    return ks.length ? (espacio ? ' ' : '') + '{' + ks.map(function (k) { return k + ': ' + mostrar(v.props.get(k)); }).join(', ') + '}' : '';
  }
  function comparar(a, b) {
    if (a === null || b === null || a === undefined || b === undefined) return null;
    if (typeof a !== typeof b || typeof a === 'object') return null;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  // Para ordenar, lo que no tiene valor va al final.
  function ordenar(a, b) {
    var na = a === null || a === undefined, nb = b === null || b === undefined;
    if (na || nb) return na === nb ? 0 : na ? 1 : -1;
    var c = comparar(a, b);
    if (c !== null) return c;
    var ha = typeof a + huella(a), hb = typeof b + huella(b);
    return ha < hb ? -1 : ha > hb ? 1 : 0;
  }

  function hijos(x) {
    if (!x) return [];
    return [x.a, x.b].filter(function (h) { return h && h.k; }).concat(x.args || [], x.k === 'lista' ? x.v : []);
  }
  function agrega(x) { return (x.k === 'fn' && tiene(AGREGADOS, x.n)) || hijos(x).some(agrega); }
  function propsDe(c) { return c.nodos.concat(c.rels).reduce(function (out, e) { return out.concat(e.props); }, []); }

  // ---------- Motor ----------

  function crear() {
    var nodos, rels, sigNodo, sigRel, pasos;

    function paso() { if (++pasos > MAX_PASOS) falla('La consulta recorre demasiados caminos. Ponle un límite, como *1..3, o una etiqueta.'); }

    // Las variables que una expresión usa tienen que existir: así una errata se explica aunque no haya filas.
    function revisar(x, ambito) {
      if (!x) return;
      if (x.k === 'var' && !ambito.has(x.v)) {
        falla('No existe la variable «' + x.v + '».' + (ambito.size ? ' Tienes: ' + Array.from(ambito).join(', ') + '.' : '') + ' Si es un texto, ponlo entre comillas.');
      }
      if (x.k === 'patron') {
        x.c.nodos.concat(x.c.rels).forEach(function (e) { if (e.v && !ambito.has(e.v)) falla('En WHERE, un patrón solo puede usar variables que ya existen, y «' + e.v + '» es nueva.'); });
        propsDe(x.c).forEach(function (q) { revisar(q[1], ambito); });
      }
      hijos(x).forEach(function (h) { revisar(h, ambito); });
    }
    function sinAgregar(x, donde) { if (x && agrega(x)) falla('count(), collect() y similares van en RETURN o en WITH, no en ' + donde + '.'); }

    function valorDe(x, fila, grupo) {
      switch (x.k) {
        case 'valor': return x.v;
        case 'var': return fila.get(x.v);
        case 'lista': return x.v.map(function (e) { return valorDe(e, fila, grupo); });
        case 'prop':
          var o = valorDe(x.a, fila, grupo);
          if (o === null || o === undefined) return null;
          if (!esNodo(o) && !esRel(o)) falla('Solo los nodos y las relaciones tienen propiedades, y ' + mostrar(o) + ' no lo es.');
          return o.props.has(x.p) ? o.props.get(x.p) : null;
        case 'o': case 'y':
          var corta = x.k === 'o';
          var p1 = logico(valorDe(x.a, fila, grupo)), p2 = logico(valorDe(x.b, fila, grupo));
          return p1 === corta || p2 === corta ? corta : p1 === null || p2 === null ? null : !corta;
        case 'no':
          var n = logico(valorDe(x.a, fila, grupo));
          return n === null ? null : !n;
        case 'nulo':
          var u = valorDe(x.a, fila, grupo);
          return (u === null || u === undefined) !== x.no;
        case 'cmp':
          var a = valorDe(x.a, fila, grupo), b = valorDe(x.b, fila, grupo);
          if (a === null || b === null || a === undefined || b === undefined) return null;
          if (x.op === '=' || x.op === '<>') return (huella(a) === huella(b)) === (x.op === '=');
          var c = comparar(a, b);
          return c === null ? null : x.op === '<' ? c < 0 : x.op === '>' ? c > 0 : x.op === '<=' ? c <= 0 : c >= 0;
        case 'en':
          var e = valorDe(x.a, fila, grupo), l = valorDe(x.b, fila, grupo);
          if (l === null || l === undefined) return null;
          if (!Array.isArray(l)) falla('Después de IN va una lista: ["SQL", "Redes"].');
          if (!l.length) return false;
          if (e === null || e === undefined) return null;
          return l.some(function (i) { return huella(i) === huella(e); }) ? true : l.indexOf(null) >= 0 ? null : false;
        case 'texto':
          var t = valorDe(x.a, fila, grupo), s = valorDe(x.b, fila, grupo);
          return typeof t === 'string' && typeof s === 'string' ? t[x.op](s) : null;
        case 'cuenta': return calcular(x.op, valorDe(x.a, fila, grupo), valorDe(x.b, fila, grupo));
        case 'patron':
          var hay = false;
          buscar(x.c, fila, new Set(), function () { hay = true; return true; });
          return hay;
        case 'fn': return funcion(x, fila, grupo);
      }
      return null;
    }
    function logico(v) {
      if (v === null || v === undefined) return null;
      if (typeof v !== 'boolean') falla('Aquí hace falta una condición, como e.edad > 20, y encontré ' + mostrar(v) + '.');
      return v;
    }
    function calcular(op, a, b) {
      if (a === null || b === null || a === undefined || b === undefined) return null;
      if (op === '+' && Array.isArray(a)) return a.concat(Array.isArray(b) ? b : [b]);
      if (op === '+' && (typeof a === 'string' || typeof b === 'string') && typeof a !== 'object' && typeof b !== 'object') return String(a) + String(b);
      if (typeof a !== 'number' || typeof b !== 'number') falla('Solo se pueden hacer cuentas con números.');
      if ((op === '/' || op === '%') && b === 0) falla('No se puede dividir entre cero.');
      if (op === '/') return Number.isInteger(a) && Number.isInteger(b) ? Math.trunc(a / b) : a / b;
      return op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a % b;
    }

    var FUNCIONES = {
      type: function (r) { return esRel(r) ? r.tipo : falla('type() se usa con una relación, como en -[r]->, y no con ' + mostrar(r) + '.'); },
      labels: function (n) { return esNodo(n) ? n.etiquetas.slice() : falla('labels() se usa con un nodo.'); },
      size: function (v) { return typeof v === 'string' || Array.isArray(v) ? v.length : falla('size() se usa con una lista o un texto.'); },
      length: function (c) { return c.es === 'camino' ? c.rels.length : falla('length() se usa con un camino: p = (a)-[*1..3]->(b).'); },
      nodes: function (c) { return c.es === 'camino' ? c.nodos.slice() : falla('nodes() se usa con un camino.'); },
      toupper: function (v) { return String(v).toUpperCase(); },
      tolower: function (v) { return String(v).toLowerCase(); }
    };

    function funcion(x, fila, grupo) {
      if (tiene(AGREGADOS, x.n)) {
        if (x.todo) return grupo.length;
        if (x.args.length !== 1) falla(x.escrito + '() lleva un solo dato' + (x.n === 'count' ? ', o un asterisco: count(*).' : '.'));
        var vs = grupo.map(function (f) { return valorDe(x.args[0], f, null); }).filter(function (v) { return v !== null && v !== undefined; });
        if (x.distinto) vs = unicos(vs, huella);
        if (x.n === 'count') return vs.length;
        if (x.n === 'collect') return vs;
        if (x.n === 'min' || x.n === 'max') {
          return vs.length ? vs.reduce(function (a, b) { return (ordenar(a, b) <= 0) === (x.n === 'min') ? a : b; }) : null;
        }
        if (vs.some(function (v) { return typeof v !== 'number'; })) falla(x.escrito + '() solo suma números.');
        var total = vs.reduce(function (a, b) { return a + b; }, 0);
        return x.n === 'sum' ? total : vs.length ? total / vs.length : null;
      }
      if (x.n === 'coalesce') {
        for (var i = 0; i < x.args.length; i++) { var v = valorDe(x.args[i], fila, grupo); if (v !== null && v !== undefined) return v; }
        return null;
      }
      if (!tiene(FUNCIONES, x.n)) falla('No conozco la función «' + x.escrito + '()» en este simulador.');
      if (x.args.length !== 1) falla(x.escrito + '() lleva un solo dato.');
      var d = valorDe(x.args[0], fila, grupo);
      return d === null || d === undefined ? null : FUNCIONES[x.n](d);
    }
    function unicos(lista, clave) {
      var vistos = new Set();
      return lista.filter(function (v) { var h = clave(v); if (vistos.has(h)) return false; vistos.add(h); return true; });
    }

    // ---------- Buscar patrones ----------

    function cumple(e, patron, fila) {
      return patron.props.every(function (q) {
        var v = valorDe(q[1], fila, null);
        return v !== null && v !== undefined && e.props.has(q[0]) && huella(e.props.get(q[0])) === huella(v);
      });
    }
    function nodoVale(n, patron, fila) {
      return patron.etiquetas.every(function (e) { return n.etiquetas.indexOf(e) >= 0; }) && cumple(n, patron, fila);
    }

    // Llama a «hallado» con cada fila que encaja; si devuelve true, deja de buscar. Una relación no se
    // recorre dos veces en el mismo MATCH («usadas»).
    function buscar(c, fila, usadas, hallado) {
      function fijar(f, v, valor) {
        if (!v) return f;
        if (f.has(v)) return f.get(v) && huella(f.get(v)) === huella(valor) ? f : null;
        var g = new Map(f);
        g.set(v, valor);
        return g;
      }
      function enNodo(i, n, f, cn, cr) {
        paso();
        if (!nodoVale(n, c.nodos[i], f)) return false;
        var g = fijar(f, c.nodos[i].v, n);
        if (!g) return false;
        if (i === c.rels.length) return hallado(c.v ? fijar(g, c.v, { es: 'camino', nodos: cn, rels: cr }) : g);
        var r = c.rels[i];
        return saltar(i, r, n, g, [], cn, cr);
      }
      function saltar(i, r, n, f, llevo, cn, cr) {
        if (llevo.length >= r.min) {
          var g = fijar(f, r.v, r.varias ? llevo : llevo[0]);
          if (g && enNodo(i + 1, n, g, cn, cr)) return true;
        }
        if (llevo.length >= r.max) return false;
        for (var rel of Array.from(rels.values())) {
          paso();
          if (usadas.has(rel.id) || (r.tipos.length && r.tipos.indexOf(rel.tipo) < 0) || !cumple(rel, r, f)) continue;
          var otro = rel.de === n.id && r.dir >= 0 ? rel.a : rel.a === n.id && r.dir <= 0 ? rel.de : null;
          if (otro === null) continue;
          usadas.add(rel.id);
          var m = nodos.get(otro);
          var fin = saltar(i, r, m, f, llevo.concat(rel), cn.concat(m), cr.concat(rel));
          usadas.delete(rel.id);
          if (fin) return true;
        }
        return false;
      }
      var v = c.nodos[0].v;
      if (v && fila.has(v)) {
        var fijo = fila.get(v);
        if (fijo && !esNodo(fijo)) falla('«' + v + '» no es un nodo.');
        return !!fijo && enNodo(0, fijo, fila, [fijo], []);
      }
      return Array.from(nodos.values()).some(function (n) { return enNodo(0, n, fila, [n], []); });
    }

    function buscarTodos(cs, fila) {
      var out = [];
      (function sigue(i, f, usadas) {
        if (i === cs.length) { out.push(f); return false; }
        return buscar(cs[i], f, usadas, function (g) { return sigue(i + 1, g, usadas); });
      })(0, fila, new Set());
      return out;
    }

    // ---------- Escribir ----------

    function valorPropio(v) {
      if (v && typeof v === 'object' && !Array.isArray(v)) falla('Una propiedad guarda textos, números, verdadero o falso, o una lista de ellos.');
      return v;
    }
    function mapaDe(ps, fila) {
      var m = new Map();
      ps.forEach(function (q) { var v = valorPropio(valorDe(q[1], fila, null)); if (v !== null && v !== undefined) m.set(q[0], v); });
      return m;
    }
    function crearCamino(c, fila, cuenta) {
      var f = new Map(fila);
      var puestos = c.nodos.map(function (n) {
        if (n.v && f.has(n.v)) {
          if (!esNodo(f.get(n.v))) falla('«' + n.v + '» no es un nodo.');
          if (n.etiquetas.length || n.props.length) falla('«' + n.v + '» ya existe: nómbralo solo, (' + n.v + '), sin etiqueta ni propiedades.');
          return f.get(n.v);
        }
        if (nodos.size >= MAX_NODOS) falla('Este simulador admite ' + MAX_NODOS + ' nodos.');
        var nuevo = { es: 'nodo', id: sigNodo++, etiquetas: unicos(n.etiquetas, String), props: mapaDe(n.props, f) };
        nodos.set(nuevo.id, nuevo);
        cuenta.nodos++;
        if (n.v) f.set(n.v, nuevo);
        return nuevo;
      });
      var rs = c.rels.map(function (r, i) {
        if (r.varias) falla('Al crear, cada relación se escribe una por una, sin *.');
        if (r.tipos.length !== 1) falla('Al crear una relación hay que decir su tipo: -[:CURSA]->.');
        if (!r.dir && !cuenta.merge) falla('Al crear una relación hay que decir hacia dónde va: -[:' + r.tipos[0] + ']->.');
        if (r.v && f.has(r.v)) falla('La variable «' + r.v + '» ya existe.');
        var de = puestos[i], a = puestos[i + 1];
        if (rels.size >= MAX_NODOS * 4) falla('Este simulador admite ' + MAX_NODOS * 4 + ' relaciones.');
        var nueva = { es: 'rel', id: sigRel++, tipo: r.tipos[0], de: r.dir < 0 ? a.id : de.id, a: r.dir < 0 ? de.id : a.id, props: mapaDe(r.props, f) };
        rels.set(nueva.id, nueva);
        cuenta.rels++;
        if (r.v) f.set(r.v, nueva);
        return nueva;
      });
      if (c.v) f.set(c.v, { es: 'camino', nodos: puestos, rels: rs });
      return f;
    }

    function anotar(c, ambito) { c.nodos.concat(c.rels, c).forEach(function (e) { if (e.v) ambito.add(e.v); }); }
    function revisarCamino(c, ambito) { propsDe(c).forEach(function (q) { revisar(q[1], ambito); sinAgregar(q[1], 'un patrón'); }); }
    function cosa(fila, v) {
      var o = fila.get(v);
      if (o !== null && o !== undefined && !esNodo(o) && !esRel(o)) falla('«' + v + '» no es un nodo ni una relación.');
      return o;
    }

    // ---------- RETURN y WITH ----------

    function proyectar(c, filas, ambito) {
      if (c.todo) {
        if (!ambito.size) falla('No hay ninguna variable que mostrar con *.');
        c = Object.assign({}, c, { items: Array.from(ambito).map(function (v) { return { x: { k: 'var', v: v }, texto: v, alias: null }; }) });
      }
      c.items.forEach(function (i) {
        revisar(i.x, ambito);
        if (c.k === 'WITH' && !i.alias && i.x.k !== 'var') falla('En WITH, ponle nombre a «' + i.texto + '» con AS.');
      });
      var columnas = c.items.map(function (i) { return i.alias || i.texto; });
      if (new Set(columnas).size !== columnas.length) falla('Hay dos columnas con el mismo nombre. Cambia una con AS.');
      var conGrupo = c.items.some(function (i) { return agrega(i.x); });
      var grupos;
      if (conGrupo) {
        var claves = c.items.filter(function (i) { return !agrega(i.x); });
        var por = new Map();
        filas.forEach(function (f) {
          var h = claves.map(function (i) { return huella(valorDe(i.x, f, null)); }).join('|');
          if (!por.has(h)) por.set(h, []);
          por.get(h).push(f);
        });
        grupos = Array.from(por.values());
        if (!grupos.length && !claves.length) grupos = [[]];
      } else grupos = filas.map(function (f) { return [f]; });

      var out = grupos.map(function (g) {
        var f = g[0] || new Map();
        return { valores: c.items.map(function (i) { var v = valorDe(i.x, f, g); return v === undefined ? null : v; }), fila: f, grupo: g };
      });
      if (c.distinto) out = unicos(out, function (o) { return huella(o.valores); });

      if (c.orden.length) {
        var visibles = new Set(conGrupo || c.distinto ? columnas : Array.from(ambito).concat(columnas));
        c.orden.forEach(function (o) {
          o.col = c.items.findIndex(function (i, n) { return columnas[n] === o.texto || i.texto === o.texto; });
          if (o.col < 0) { if (agrega(o.x)) falla('Para ordenar por «' + o.texto + '», ponlo también en RETURN.'); revisar(o.x, visibles); }
        });
        out.forEach(function (o) {
          var f = new Map(o.fila);
          columnas.forEach(function (n, i) { f.set(n, o.valores[i]); });
          o.llaves = c.orden.map(function (k) { return k.col >= 0 ? o.valores[k.col] : valorDe(k.x, f, null); });
        });
        out.sort(function (a, b) {
          for (var i = 0; i < c.orden.length; i++) {
            var r = ordenar(a.llaves[i], b.llaves[i]);
            if (r) return c.orden[i].baja ? -r : r;
          }
          return 0;
        });
      }
      var salta = c.salta ? cantidad(c.salta, 'SKIP') : 0;
      out = out.slice(salta, c.tope ? salta + cantidad(c.tope, 'LIMIT') : undefined);
      return { columnas: columnas, filas: out.map(function (o) { return o.valores; }) };
    }
    function cantidad(x, que) {
      revisar(x, new Set());
      var n = valorDe(x, new Map(), null);
      if (!Number.isInteger(n) || n < 0) falla('Después de ' + que + ' va un número entero, como ' + que + ' 3.');
      return n;
    }

    // ---------- Ejecutar ----------

    function correrConsulta(cs) {
      var filas = [new Map()];
      var ambito = new Set();
      var cuenta = { nodos: 0, rels: 0, props: 0, etiquetas: 0, menosNodos: 0, menosRels: 0, merge: false };
      var tabla = null;
      var buscados = [];
      cs.forEach(function (c) {
        if (c.k === 'MATCH') {
          var con = new Set(ambito);
          c.caminos.forEach(function (x) { anotar(x, con); });
          c.caminos.forEach(function (x) { revisarCamino(x, con); buscados.push(x); });
          revisar(c.donde, con);
          sinAgregar(c.donde, 'WHERE');
          filas = [].concat.apply([], filas.map(function (f) { return buscarTodos(c.caminos, f); }));
          if (c.donde) filas = filas.filter(function (f) { return logico(valorDe(c.donde, f, null)) === true; });
          ambito = con;
        } else if (c.k === 'CREATE') {
          c.caminos.forEach(function (x) {
            if (!x.rels.length && x.nodos[0].v && ambito.has(x.nodos[0].v)) falla('La variable «' + x.nodos[0].v + '» ya existe.');
            revisarCamino(x, ambito);
            filas = filas.map(function (f) { return crearCamino(x, f, cuenta); });
            anotar(x, ambito);
          });
        } else if (c.k === 'MERGE') {
          revisarCamino(c.camino, ambito);
          cuenta.merge = true;
          filas = [].concat.apply([], filas.map(function (f) {
            var hay = buscarTodos([c.camino], f);
            return hay.length ? hay : [crearCamino(c.camino, f, cuenta)];
          }));
          cuenta.merge = false;
          anotar(c.camino, ambito);
        } else if (c.k === 'SET' || c.k === 'REMOVE') {
          (c.cambios || [c]).forEach(function (s) {
            revisar({ k: 'var', v: s.v }, ambito);
            revisar(s.x, ambito);
            sinAgregar(s.x, 'SET');
            filas.forEach(function (f) {
              var o = cosa(f, s.v);
              if (!o) return;
              if (s.etiqueta) {
                if (!esNodo(o)) falla('Solo los nodos llevan etiquetas.');
                var i = o.etiquetas.indexOf(s.etiqueta);
                if (c.k === 'SET' && i < 0) { o.etiquetas.push(s.etiqueta); cuenta.etiquetas++; }
                if (c.k === 'REMOVE' && i >= 0) { o.etiquetas.splice(i, 1); cuenta.etiquetas++; }
              } else if (s.mapa) mapaDe(s.mapa, f).forEach(function (v, k) { o.props.set(k, v); cuenta.props++; });
              else {
                var v = c.k === 'REMOVE' ? null : valorPropio(valorDe(s.x, f, null));
                if (v === null || v === undefined) { if (o.props.delete(s.p)) cuenta.props++; } else { o.props.set(s.p, v); cuenta.props++; }
              }
            });
          });
        } else if (c.k === 'DELETE') {
          c.vs.forEach(function (v) { revisar({ k: 'var', v: v }, ambito); });
          var fuera = [];
          filas.forEach(function (f) { c.vs.forEach(function (v) { var o = cosa(f, v); if (o) fuera.push(o); }); });
          fuera.filter(esRel).forEach(function (r) { if (rels.delete(r.id)) cuenta.menosRels++; });
          unicos(fuera.filter(esNodo), huella).forEach(function (n) {
            var suyas = Array.from(rels.values()).filter(function (r) { return r.de === n.id || r.a === n.id; });
            if (suyas.length && !c.suelta) falla('No se puede borrar ' + mostrar(n) + ': todavía tiene ' + suyas.length + (suyas.length === 1 ? ' relación' : ' relaciones') + '. Con DETACH DELETE se borran juntos.');
            suyas.forEach(function (r) { rels.delete(r.id); cuenta.menosRels++; });
            if (nodos.delete(n.id)) cuenta.menosNodos++;
          });
        } else {
          tabla = proyectar(c, filas, ambito);
          if (c.k === 'WITH') {
            filas = tabla.filas.map(function (vs) { return new Map(tabla.columnas.map(function (n, i) { return [n, vs[i]]; })); });
            ambito = new Set(tabla.columnas);
            revisar(c.donde, ambito);
            sinAgregar(c.donde, 'WHERE');
            if (c.donde) filas = filas.filter(function (f) { return logico(valorDe(c.donde, f, null)) === true; });
            tabla = null;
          }
        }
      });
      return {
        columnas: tabla ? tabla.columnas : [], filas: tabla ? tabla.filas : [], devuelve: !!tabla,
        mensaje: resumen(cuenta, tabla, buscados), toca: tocados(tabla ? tabla.filas : filas.map(function (f) { return Array.from(f.values()); }), filas)
      };
    }

    // Qué nodos y relaciones señalar en el dibujo: los que encontró la consulta.
    function tocados(valores, filas) {
      var out = { nodos: new Set(), rels: new Set() };
      (function ver(v) {
        if (Array.isArray(v)) v.forEach(ver);
        else if (esNodo(v)) out.nodos.add(v.id);
        else if (esRel(v)) out.rels.add(v.id);
        else if (v && v.es === 'camino') { ver(v.nodos); ver(v.rels); }
      })(valores.concat(filas.map(function (f) { return Array.from(f.values()); })));
      return out;
    }

    function resumen(c, tabla, buscados) {
      var partes = [];
      function dice(n, uno, varios) { if (n) partes.push(n + ' ' + (n === 1 ? uno : varios)); }
      dice(c.nodos, 'nodo creado', 'nodos creados');
      dice(c.rels, 'relación creada', 'relaciones creadas');
      dice(c.props, 'propiedad cambiada', 'propiedades cambiadas');
      dice(c.etiquetas, 'etiqueta cambiada', 'etiquetas cambiadas');
      dice(c.menosNodos, 'nodo borrado', 'nodos borrados');
      dice(c.menosRels, 'relación borrada', 'relaciones borradas');
      if (tabla && tabla.filas.length) dice(tabla.filas.length, 'fila', 'filas');
      if (partes.length) return partes.join(' · ') + '.';
      return (tabla ? '0 filas: nada coincide.' : 'No cambió nada.') + pista(buscados);
    }
    // Una errata en una etiqueta no da error en Cypher; aquí se avisa.
    function pista(buscados) {
      var st = conteo();
      function falta(lista, hay, que) {
        var no = lista.filter(function (e) { return !hay.has(e); })[0];
        return no ? ' No hay ' + que + ' «' + no + '»; existen ' + Array.from(hay.keys()).join(', ') + '.' : '';
      }
      function junta(que, campo) { return [].concat.apply([], buscados.map(function (c) { return [].concat.apply([], c[que].map(function (e) { return e[campo]; })); })); }
      return falta(junta('nodos', 'etiquetas'), st.etiquetas, 'ninguna etiqueta') || falta(junta('rels', 'tipos'), st.tipos, 'ninguna relación');
    }
    function conteo() {
      var e = new Map(), t = new Map();
      nodos.forEach(function (n) { n.etiquetas.forEach(function (x) { e.set(x, (e.get(x) || 0) + 1); }); });
      rels.forEach(function (r) { t.set(r.tipo, (t.get(r.tipo) || 0) + 1); });
      return { etiquetas: e, tipos: t };
    }

    function copia(m) {
      return new Map(Array.from(m).map(function (par) {
        var o = Object.assign({}, par[1], { props: new Map(par[1].props) });
        if (o.etiquetas) o.etiquetas = o.etiquetas.slice();
        return [par[0], o];
      }));
    }

    // Varias consultas van separadas por «;». Si una falla, no cambia nada y las siguientes no se ejecutan.
    function ejecutar(texto) {
      var entrada = String(texto || '');
      var consultas = [];
      try {
        if (entrada.length > MAX_INPUT) falla('La consulta es demasiado larga (máximo 64 KB).');
        var trozos = [[]];
        separar(entrada).forEach(function (k) { if (k.t === 'signo' && k.v === ';') trozos.push([]); else trozos[trozos.length - 1].push(k); });
        trozos = trozos.filter(function (t) { return t.length; });
        if (!trozos.length) falla('Escribe una consulta antes de ejecutar.');
        trozos.forEach(function (t) {
          var antes = [copia(nodos), copia(rels)];
          pasos = 0;
          try {
            var r = correrConsulta(lector(entrada, t).leer());
            r.palabras = t.map(function (k) { return k.t === 'texto' ? '' : String(k.v).toUpperCase(); });
            consultas.push(r);
          } catch (e) {
            nodos = antes[0];
            rels = antes[1];
            throw e;
          }
        });
        return { ok: true, error: '', consultas: consultas };
      } catch (err) {
        return { ok: false, error: err instanceof RangeError ? 'La consulta tiene demasiados niveles.' : err.message, consultas: consultas };
      }
    }

    function estado() {
      var c = conteo();
      return { nodos: Array.from(copia(nodos).values()), rels: Array.from(copia(rels).values()), etiquetas: Array.from(c.etiquetas), tipos: Array.from(c.tipos) };
    }
    function reiniciar() {
      nodos = new Map();
      rels = new Map();
      sigNodo = sigRel = 0;
      ejecutar(SEMILLA);
    }
    reiniciar();
    return { ejecutar: ejecutar, estado: estado, reiniciar: reiniciar };
  }

  var api = { create: crear, mostrar: mostrar };
  root.Neo4jSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
