(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var MAX_FILAS = 20000;
  var MAX_BASES = 8;
  var BASE_RETO = 'academia_db'; // la de los retos: no se puede borrar y es la que mira la corrección
  var CLAVES_BLOQUEADAS = { '__proto__': true, 'constructor': true, 'prototype': true };

  function esClaveSegura(k) {
    return typeof k === 'string' && k.length > 0 && !CLAVES_BLOQUEADAS[k];
  }

  function clonar(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function crearObjVacio() {
    return Object.create(null);
  }

  function crearSemilla() {
    var tablas = crearObjVacio();

    tablas.alumnos = {
      columnas: ['id', 'nombre', 'correo', 'pais', 'edad', 'activo'],
      definiciones: { id: 'INT PRIMARY KEY', nombre: 'TEXT NOT NULL', correo: 'TEXT NOT NULL', pais: 'TEXT', edad: 'INT', activo: 'INT' },
      filas: [
        { id: 1, nombre: 'Ana', correo: 'ana@nexus.dev', pais: 'Colombia', edad: 24, activo: 1 },
        { id: 2, nombre: 'Bruno', correo: 'bruno@nexus.dev', pais: 'México', edad: 29, activo: 1 },
        { id: 3, nombre: 'Carla', correo: 'carla@nexus.dev', pais: 'Colombia', edad: 21, activo: 1 },
        { id: 4, nombre: 'Diego', correo: 'diego@nexus.dev', pais: 'España', edad: 26, activo: 0 },
        { id: 5, nombre: 'Elena', correo: 'elena@nexus.dev', pais: 'Argentina', edad: 23, activo: 1 },
        { id: 6, nombre: 'Felipe', correo: 'felipe@nexus.dev', pais: 'México', edad: 20, activo: 1 }
      ]
    };

    tablas.cursos = {
      columnas: ['id', 'titulo', 'categoria', 'precio', 'nivel'],
      definiciones: { id: 'INT PRIMARY KEY', titulo: 'TEXT NOT NULL', categoria: 'TEXT', precio: 'INT', nivel: 'TEXT' },
      filas: [
        { id: 1, titulo: 'Programación', categoria: 'base', precio: 0, nivel: 'inicial' },
        { id: 2, titulo: 'Web', categoria: 'desarrollo', precio: 45, nivel: 'base' },
        { id: 3, titulo: 'Bases de datos', categoria: 'datos', precio: 55, nivel: 'intermedio' },
        { id: 4, titulo: 'Docker', categoria: 'infra', precio: 60, nivel: 'intermedio' },
        { id: 5, titulo: 'Ciberseguridad', categoria: 'seguridad', precio: 80, nivel: 'avanzado' }
      ]
    };

    tablas.inscripciones = {
      columnas: ['id', 'alumno_id', 'curso_id', 'progreso'],
      definiciones: { id: 'INT PRIMARY KEY', alumno_id: 'INT', curso_id: 'INT', progreso: 'INT' },
      filas: [
        { id: 1, alumno_id: 1, curso_id: 1, progreso: 100 },
        { id: 2, alumno_id: 1, curso_id: 2, progreso: 60 },
        { id: 3, alumno_id: 2, curso_id: 1, progreso: 40 },
        { id: 4, alumno_id: 3, curso_id: 3, progreso: 80 },
        { id: 5, alumno_id: 4, curso_id: 2, progreso: 25 },
        { id: 6, alumno_id: 5, curso_id: 4, progreso: 90 }
      ]
    };

    tablas.productos = {
      columnas: ['id', 'nombre', 'categoria', 'precio', 'stock'],
      definiciones: { id: 'INT PRIMARY KEY', nombre: 'TEXT NOT NULL', categoria: 'TEXT', precio: 'INT', stock: 'INT' },
      filas: [
        { id: 1, nombre: 'Teclado', categoria: 'periferico', precio: 95, stock: 24 },
        { id: 2, nombre: 'Mouse', categoria: 'periferico', precio: 35, stock: 30 },
        { id: 3, nombre: 'Monitor', categoria: 'pantalla', precio: 280, stock: 8 },
        { id: 4, nombre: 'Audífonos', categoria: 'audio', precio: 70, stock: 15 },
        { id: 5, nombre: 'Webcam', categoria: 'video', precio: 110, stock: 12 }
      ]
    };

    tablas.pedidos = {
      columnas: ['id', 'cliente', 'total', 'estado', 'fecha'],
      definiciones: { id: 'INT PRIMARY KEY', cliente: 'TEXT NOT NULL', total: 'INT', estado: 'TEXT', fecha: 'TEXT' },
      filas: [
        { id: 1, cliente: 'Ana', total: 130, estado: 'pagado', fecha: '2026-12-01' },
        { id: 2, cliente: 'Bruno', total: 280, estado: 'pendiente', fecha: '2026-12-03' },
        { id: 3, cliente: 'Carla', total: 95, estado: 'pagado', fecha: '2026-12-04' },
        { id: 4, cliente: 'Diego', total: 180, estado: 'enviado', fecha: '2026-12-06' },
        { id: 5, cliente: 'Elena', total: 70, estado: 'pagado', fecha: '2026-12-09' }
      ]
    };

    return tablas;
  }

  // ---------- Lectura: texto → fichas → árbol ----------
  // Todo lo que no se entiende es un error con explicación: nunca se ignora en silencio.

  function fallo(msg) { var e = new Error(msg); e.sql = true; return e; }

  var RESERVADAS = {};
  ('SELECT DISTINCT FROM WHERE GROUP BY HAVING ORDER LIMIT OFFSET ASC DESC AS AND OR NOT IN IS NULL LIKE ILIKE BETWEEN ' +
    'JOIN INNER LEFT RIGHT FULL CROSS OUTER ON USING UNION INSERT INTO VALUES UPDATE SET DELETE CREATE ALTER DROP TABLE ' +
    'CASE WHEN THEN ELSE END EXISTS TRUE FALSE PRIMARY UNIQUE FOREIGN CHECK CONSTRAINT REFERENCES DEFAULT')
    .split(' ').forEach(function (w) { RESERVADAS[w] = true; });

  function leerFichas(sql) {
    var fichas = [];
    var re = /\s+|--[^\n]*|\/\*[\s\S]*?\*\/|'((?:[^']|'')*)'|"([^"]+)"|(\d+(?:\.\d+)?|\.\d+)|([\p{L}_][\p{L}\p{N}_$]*)|(<>|!=|>=|<=|\|\||[=<>+\-*\/%(),.;])|`([^`]+)`|\\([a-z]+)([^\n;]*)/uy;
    var pos = 0;
    while (pos < sql.length) {
      re.lastIndex = pos;
      var m = re.exec(sql);
      if (!m) {
        if (sql[pos] === "'") throw fallo("Falta cerrar una comilla simple (').");
        if (/[“”‘’]/.test(sql[pos])) throw fallo("Esa comilla es tipográfica. Usa la comilla simple recta (').");
        throw fallo('No reconozco el símbolo «' + sql[pos] + '».');
      }
      if (m[1] !== undefined) fichas.push({ t: 'texto', v: m[1].replace(/''/g, "'"), ini: pos });
      else if (m[2] !== undefined) fichas.push({ t: 'nombre', v: m[2].toLowerCase(), citado: m[2], ini: pos });
      else if (m[3] !== undefined) fichas.push({ t: 'num', v: Number(m[3]), ini: pos });
      else if (m[4] !== undefined) fichas.push({ t: 'nombre', v: m[4].toLowerCase(), u: m[4].toUpperCase(), ini: pos });
      else if (m[5] !== undefined) fichas.push({ t: 'op', v: m[5], ini: pos });
      else if (m[6] !== undefined) fichas.push({ t: 'nombre', v: m[6].toLowerCase(), citado: m[6], ini: pos });
      else if (m[7] !== undefined) {
        // Las órdenes de psql (\c, \l, \dt) ocupan su línea y no llevan «;».
        fichas.push({ t: 'op', v: ';' }, { t: 'psql', v: '\\' + m[7], orden: m[7], arg: m[8].replace(/--.*/, '').trim(), ini: pos }, { t: 'op', v: ';' });
      }
      pos = re.lastIndex;
    }
    return fichas;
  }

  var AGREGADOS = { COUNT: 1, SUM: 1, AVG: 1, MIN: 1, MAX: 1 };
  var FUNCIONES = {
    UPPER: function (a) { return a === null ? null : String(a).toUpperCase(); },
    LOWER: function (a) { return a === null ? null : String(a).toLowerCase(); },
    LENGTH: function (a) { return a === null ? null : String(a).length; },
    ABS: function (a) { return a === null ? null : Math.abs(numero(a)); },
    ROUND: function (a, n) { if (a === null) return null; var f = Math.pow(10, n || 0); return Math.round(numero(a) * f) / f; },
    COALESCE: function () { for (var i = 0; i < arguments.length; i++) if (arguments[i] !== null) return arguments[i]; return null; }
  };

  function Lector(fichas) {
    var i = 0;
    var hondo = 0;
    function ver(n) { return fichas[i + (n || 0)]; }
    function nombreDe(f) { return !f ? 'el final' : '«' + (f.t === 'texto' ? "'" + f.v + "'" : f.citado || f.v) + '»'; }
    function es(p, n) { var f = ver(n); return !!f && (f.u === p || (f.t === 'op' && f.v === p)); }
    function toma(p) { if (es(p)) { i++; return true; } return false; }
    function pide(p, donde) {
      if (toma(p)) return;
      throw fallo('Esperaba «' + p + '»' + (donde ? ' ' + donde : '') + ', pero encontré ' + nombreDe(ver()) + '.');
    }
    function nombre(que) {
      var f = ver();
      if (!f || f.t !== 'nombre' || (f.u && RESERVADAS[f.u])) throw fallo('Esperaba ' + que + ', pero encontré ' + nombreDe(f) + '.');
      if (!esClaveSegura(f.v)) throw fallo('Nombre no permitido: «' + f.v + '».');
      i++;
      return f.v;
    }
    function lista(leer) { var r = [leer()]; while (toma(',')) r.push(leer()); return r; }

    // ----- expresiones, de menor a mayor prioridad: OR, AND, NOT, comparación, + -, * /
    function expr() {
      if (++hondo > 100) throw fallo('La consulta tiene demasiados niveles de paréntesis.');
      var a = y();
      while (toma('OR')) a = { k: 'or', a: a, b: y() };
      hondo--;
      return a;
    }
    function y() { var a = no(); while (toma('AND')) a = { k: 'and', a: a, b: no() }; return a; }
    function no() {
      if (!toma('NOT')) return comparacion();
      if (++hondo > 100) throw fallo('La consulta tiene demasiados NOT seguidos.');
      var a = { k: 'not', a: no() };
      hondo--;
      return a;
    }
    function comparacion() {
      var a = suma();
      for (;;) {
        var f = ver();
        if (f && f.t === 'op' && /^(=|<>|!=|<|>|<=|>=)$/.test(f.v)) {
          i++;
          a = { k: 'cmp', op: f.v === '!=' ? '<>' : f.v, a: a, b: suma() };
        } else if (toma('IS')) {
          var negado = toma('NOT');
          pide('NULL', 'después de IS');
          a = { k: 'nulo', a: a, no: negado };
        } else if (es('NOT') || es('IN') || es('BETWEEN') || es('LIKE') || es('ILIKE')) {
          var neg = toma('NOT');
          var r;
          if (toma('IN')) {
            pide('(', 'después de IN');
            r = es('SELECT') ? { k: 'en', a: a, sub: select() } : { k: 'en', a: a, l: lista(expr) };
            pide(')', 'para cerrar la lista de IN');
          } else if (toma('BETWEEN')) {
            var desde = suma();
            pide('AND', 'entre los dos valores de BETWEEN');
            r = { k: 'entre', a: a, b: desde, c: suma() };
          } else if (es('LIKE') || es('ILIKE')) {
            var sinCaso = es('ILIKE');
            i++;
            r = { k: 'like', a: a, b: suma(), sinCaso: sinCaso };
          } else throw fallo('Después de NOT esperaba IN, BETWEEN o LIKE.');
          a = neg ? { k: 'not', a: r } : r;
        } else return a;
      }
    }
    function suma() {
      var a = producto();
      while (es('+') || es('-') || es('||')) { var op = ver().v; i++; a = { k: 'arit', op: op, a: a, b: producto() }; }
      return a;
    }
    function producto() {
      var a = signo();
      while (es('*') || es('/') || es('%')) { var op = ver().v; i++; a = { k: 'arit', op: op, a: a, b: signo() }; }
      return a;
    }
    function signo() {
      if (toma('-')) {
        if (ver() && ver().t === 'num') return { k: 'val', v: -fichas[i++].v };
        return { k: 'arit', op: '-', a: { k: 'val', v: 0 }, b: atomo() };
      }
      toma('+');
      return atomo();
    }
    function atomo() {
      var f = ver();
      if (!f) throw fallo('La consulta quedó incompleta: falta un valor al final.');
      if (f.t === 'num' || f.t === 'texto') { i++; return { k: 'val', v: f.v }; }
      if (toma('(')) {
        var r = es('SELECT') ? { k: 'sub', s: select() } : expr();
        pide(')', 'para cerrar el paréntesis');
        return r;
      }
      if (toma('NULL')) return { k: 'val', v: null };
      if (toma('TRUE')) return { k: 'val', v: 1 };
      if (toma('FALSE')) return { k: 'val', v: 0 };
      if (toma('EXISTS')) {
        pide('(', 'después de EXISTS');
        var s = select();
        pide(')', 'para cerrar EXISTS');
        return { k: 'existe', s: s };
      }
      if (toma('CASE')) {
        var c = { k: 'caso', r: [], otro: { k: 'val', v: null } };
        while (toma('WHEN')) { var cuando = expr(); pide('THEN', 'en CASE'); c.r.push([cuando, expr()]); }
        if (!c.r.length) throw fallo('CASE necesita al menos un WHEN … THEN ….');
        if (toma('ELSE')) c.otro = expr();
        pide('END', 'para cerrar CASE');
        return c;
      }
      if (f.t === 'nombre' && f.u && es('(', 1)) {
        i += 2;
        if (AGREGADOS[f.u] === 1) {
          var g = { k: 'agg', f: f.u, unico: toma('DISTINCT') };
          if (f.u === 'COUNT' && !g.unico && toma('*')) g.todo = true;
          else g.a = expr();
          pide(')', 'para cerrar ' + f.u);
          return g;
        }
        if (!Object.prototype.hasOwnProperty.call(FUNCIONES, f.u)) throw fallo('La función «' + f.u + '» no está en este simulador.');
        var args = lista(expr);
        pide(')', 'para cerrar ' + f.u);
        return { k: 'fun', f: f.u, l: args };
      }
      var uno = nombre('una columna o un valor');
      if (!toma('.')) return { k: 'col', c: uno, citado: f.citado };
      return { k: 'col', t: uno, c: nombre('el nombre de la columna después del punto') };
    }

    // ----- sentencias
    function alias() {
      if (toma('AS')) return nombre('un alias después de AS');
      var f = ver();
      return f && f.t === 'nombre' && !(f.u && RESERVADAS[f.u]) ? nombre('un alias') : null;
    }
    // «public.alumnos» es lo mismo que «alumnos». Otra base se consulta cambiándose a ella.
    function tablaDe(que) {
      var t = nombre(que || 'el nombre de una tabla');
      if (!toma('.')) return t;
      if (t !== 'public') throw fallo('En este simulador se consulta la base activa. Cámbiate antes con USE ' + t + '; y escribe solo el nombre de la tabla.');
      return nombre('el nombre de una tabla');
    }
    function esPalabra(p) { return !!ver() && ver().u === p; }
    function nombreBase() {
      var b = nombre('el nombre de una base de datos');
      if (!/^[a-z_][a-z0-9_]{0,39}$/.test(b)) throw fallo('El nombre de una base lleva letras sin tilde, números y guion bajo, y no empieza por número (máximo 40): mi_tienda.');
      return b;
    }
    function fuente() { var t = tablaDe(); return { t: t, alias: alias() || t }; }
    function entero(que) {
      var f = ver();
      if (!f || f.t !== 'num' || f.v % 1) throw fallo(que + ' necesita un número entero.');
      i++;
      return f.v;
    }
    function select() {
      pide('SELECT');
      var s = { k: 'select', unico: toma('DISTINCT'), desde: [], orden: [] };
      s.cols = lista(function () {
        if (toma('*')) return { todo: true };
        if (ver() && ver().t === 'nombre' && es('.', 1) && es('*', 2)) { var t = nombre('una tabla'); i += 2; return { todo: true, t: t }; }
        var ini = ver() && ver().ini;
        if (es('FROM')) throw fallo('Sobra una coma o falta una columna antes de FROM.');
        return { e: expr(), alias: alias(), ini: ini };
      });
      if (toma('FROM')) {
        s.desde.push(fuente());
        for (;;) {
          if (toma(',')) { var c = fuente(); c.tipo = 'CROSS'; s.desde.push(c); continue; }
          var tipo = null;
          if (toma('INNER')) tipo = 'INNER';
          else if (toma('LEFT')) { toma('OUTER'); tipo = 'LEFT'; }
          else if (toma('CROSS')) tipo = 'CROSS';
          else if (es('RIGHT') || es('FULL')) throw fallo(ver().u + ' JOIN no está en este simulador. Usa LEFT JOIN cambiando el orden de las tablas.');
          else if (es('JOIN')) tipo = 'INNER';
          if (!tipo) break;
          pide('JOIN', 'después de ' + tipo);
          var j = fuente();
          j.tipo = tipo;
          if (tipo !== 'CROSS') { pide('ON', 'con la condición que une las tablas'); j.on = expr(); }
          s.desde.push(j);
        }
      }
      if (toma('WHERE')) s.where = expr();
      if (toma('GROUP')) { pide('BY', 'después de GROUP'); s.grupo = lista(expr); }
      if (toma('HAVING')) s.having = expr();
      if (toma('ORDER')) {
        pide('BY', 'después de ORDER');
        s.orden = lista(function () { var e = expr(); var d = toma('DESC'); if (!d) toma('ASC'); return { e: e, desc: d }; });
      }
      if (toma('LIMIT')) s.limite = entero('LIMIT');
      if (toma('OFFSET')) s.salto = entero('OFFSET');
      if (s.limite === undefined && toma('LIMIT')) s.limite = entero('LIMIT');
      if (es('UNION')) throw fallo('UNION no está en este simulador.');
      return s;
    }
    function columnas() { pide('(', 'antes de las columnas'); var r = lista(function () { return nombre('una columna'); }); pide(')', 'después de las columnas'); return r; }
    // El tipo y las reglas de una columna, tal como se escribieron: «INT PRIMARY KEY».
    function definicion() {
      var partes = [];
      var nivel = 0;
      while (ver() && (nivel > 0 || !(es(',') || es(')')))) {
        if (es('(')) nivel++;
        if (es(')')) nivel--;
        var f = fichas[i++];
        partes.push(f.t === 'texto' ? "'" + f.v + "'" : String(f.v).toUpperCase());
      }
      return partes.join(' ').replace(/ ?([(),]) ?/g, '$1').replace(/\)(?=\w)/g, ') ');
    }
    function sentencia() {
      var f = ver();
      if (es('SELECT')) return select();
      if (f && f.t === 'psql') {
        i++;
        if (f.orden === 'l' || f.orden === 'list') return { k: 'bases' };
        if (f.orden === 'dt') return { k: 'tablas' };
        if (f.orden !== 'c' && f.orden !== 'connect') throw fallo('La orden «' + f.v + '» no está en este simulador. Prueba con \\c, \\l o \\dt.');
        if (!f.arg) throw fallo('Escribe a qué base quieres cambiarte: \\c mi_tienda.');
        return new Lector(leerFichas('USE ' + f.arg)).leer();
      }
      if (esPalabra('USE')) { i++; return { k: 'usar', b: nombreBase() }; }
      if (esPalabra('SHOW')) {
        i++;
        if (esPalabra('DATABASES')) { i++; return { k: 'bases' }; }
        if (esPalabra('TABLES')) { i++; return { k: 'tablas' }; }
        throw fallo('Después de SHOW esperaba DATABASES o TABLES, pero encontré ' + nombreDe(ver()) + '.');
      }
      if (esPalabra('EXPLAIN')) {
        i++;
        if (esPalabra('ANALYZE')) i++;
        if (!es('SELECT')) throw fallo('En este simulador EXPLAIN muestra el plan de un SELECT: EXPLAIN SELECT ….');
        return { k: 'explain', s: select() };
      }
      if (toma('INSERT')) {
        pide('INTO', 'después de INSERT');
        var ins = { k: 'insert', t: tablaDe(), filas: [] };
        if (es('(')) ins.cols = columnas();
        pide('VALUES', 'antes de los valores');
        ins.filas = lista(function () { pide('(', 'antes de los valores'); var v = lista(expr); pide(')', 'después de los valores'); return v; });
        return ins;
      }
      if (toma('UPDATE')) {
        var u = { k: 'update', t: tablaDe() };
        pide('SET', 'después del nombre de la tabla');
        u.set = lista(function () { var c = nombre('una columna'); pide('=', 'después de «' + c + '»'); return [c, expr()]; });
        if (toma('WHERE')) u.where = expr();
        return u;
      }
      if (toma('DELETE')) {
        pide('FROM', 'después de DELETE');
        var d = { k: 'delete', t: tablaDe() };
        if (toma('WHERE')) d.where = expr();
        return d;
      }
      if (toma('CREATE')) {
        var unico = toma('UNIQUE');
        if (f && ver() && ver().u === 'INDEX') {
          i++;
          var ix = { k: 'index', unico: unico, n: nombre('un nombre para el índice') };
          pide('ON', 'antes de la tabla');
          ix.t = tablaDe();
          ix.cols = columnas();
          return ix;
        }
        if (esPalabra('DATABASE')) {
          i++;
          var cb = { k: 'crearBase' };
          if (esPalabra('IF')) { i++; pide('NOT'); pide('EXISTS'); cb.siFalta = true; }
          cb.b = nombreBase();
          return cb;
        }
        pide('TABLE', 'después de CREATE');
        var ct = { k: 'crear', defs: [], claves: [] };
        if (ver() && ver().u === 'IF') { i++; pide('NOT'); pide('EXISTS'); ct.siFalta = true; }
        ct.t = tablaDe('un nombre para la tabla');
        pide('(', 'antes de las columnas');
        do {
          if (es('PRIMARY')) { i++; if (!ver() || ver().u !== 'KEY') throw fallo('Esperaba KEY después de PRIMARY.'); i++; ct.claves = columnas(); }
          else if (es('FOREIGN') || es('CONSTRAINT') || es('CHECK') || es('UNIQUE')) throw fallo('Las reglas ' + ver().u + ' de tabla no están en este simulador. Escríbelas junto a cada columna.');
          else {
            var cn = nombre('el nombre de una columna');
            var def = definicion();
            if (!def) throw fallo('Falta el tipo de la columna «' + cn + '», por ejemplo INT o TEXT.');
            ct.defs.push([cn, def]);
          }
        } while (toma(','));
        pide(')', 'para cerrar la lista de columnas');
        return ct;
      }
      if (toma('DROP')) {
        if (esPalabra('DATABASE')) {
          i++;
          var db = { k: 'quitarBase' };
          if (esPalabra('IF')) { i++; pide('EXISTS'); db.siHay = true; }
          db.b = nombreBase();
          return db;
        }
        pide('TABLE', 'después de DROP');
        var dr = { k: 'quitar' };
        if (ver() && ver().u === 'IF') { i++; pide('EXISTS'); dr.siHay = true; }
        dr.t = tablaDe();
        return dr;
      }
      if (toma('ALTER')) {
        pide('TABLE', 'después de ALTER');
        var al = { k: 'alter', t: tablaDe() };
        if (!ver() || ver().u !== 'ADD') throw fallo('En este simulador ALTER TABLE solo admite ADD COLUMN.');
        i++;
        if (ver() && ver().u === 'COLUMN') i++;
        al.c = nombre('el nombre de la columna nueva');
        al.def = definicion();
        if (!al.def) throw fallo('Falta el tipo de la columna «' + al.c + '», por ejemplo TEXT.');
        return al;
      }
      if (f && /^(BEGIN|START|COMMIT|ROLLBACK)$/.test(f.u || '')) {
        i++;
        if (ver() && ver().u === 'TRANSACTION') i++;
        return { k: f.u === 'START' ? 'BEGIN' : f.u };
      }
      throw fallo('Sentencia no reconocida: ' + nombreDe(f) + '. Prueba con SELECT, INSERT, UPDATE, DELETE, CREATE TABLE, ALTER TABLE, CREATE INDEX, CREATE DATABASE, USE, SHOW DATABASES, EXPLAIN, BEGIN, COMMIT o ROLLBACK.');
    }
    this.leer = function () {
      var s = sentencia();
      if (ver()) throw fallo('No esperaba ' + nombreDe(ver()) + ' ahí. Revisa el orden de la sentencia o si falta un «;» antes.');
      return s;
    };
  }

  // ---------- Valores: NULL no es igual a nada, ni siquiera a otro NULL ----------

  function numero(v) {
    if (typeof v === 'number') return v;
    if (/^\s*-?\d+(\.\d+)?\s*$/.test(v)) return Number(v);
    throw fallo("«" + v + "» es un texto y aquí hace falta un número.");
  }

  function comparar(a, b) {
    if (typeof a !== typeof b) {
      a = numero(a);
      b = numero(b);
    }
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function cierto(v) {
    if (typeof v === 'string') {
      throw fallo("«'" + v + "'» no es una condición. Repite la columna a cada lado: pais = 'Colombia' OR pais = 'México'.");
    }
    return v === null ? null : v !== 0;
  }

  function booleano(v) { return v === null ? null : v ? 1 : 0; }

  function casa(valor, patron, sinCaso) {
    var re = String(patron).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%+/g, '[\\s\\S]*').replace(/_/g, '[\\s\\S]');
    return new RegExp('^' + re + '$', sinCaso ? 'iu' : 'u').test(String(valor));
  }

  // Orden de ORDER BY: los NULL van al final (al principio con DESC), como en PostgreSQL.
  function ordenar(a, b) {
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    return comparar(a, b);
  }

  function agregar(f, valores) {
    if (f === 'COUNT') return valores.length;
    if (!valores.length) return null;
    if (f === 'MIN' || f === 'MAX') {
      return valores.reduce(function (m, v) { var c = comparar(v, m); return (f === 'MIN' ? c < 0 : c > 0) ? v : m; });
    }
    var s = valores.reduce(function (t, v) {
      if (typeof v !== 'number') throw fallo(f + ' solo funciona con números.');
      return t + v;
    }, 0);
    return f === 'SUM' ? s : s / valores.length;
  }

  function redondear(v) { return typeof v === 'number' ? Math.round(v * 100) / 100 : v; }

  function sentencias(sql) {
    var grupos = [[]];
    leerFichas(sql).forEach(function (f) {
      if (f.t === 'op' && f.v === ';') grupos.push([]);
      else grupos[grupos.length - 1].push(f);
    });
    return grupos.filter(function (g) { return g.length; });
  }

  // Añade una sentencia al final de lo escrito, cerrando antes con «;» lo que quedó abierto.
  function agregar(sql, nueva) {
    var antes = String(sql || '').replace(/\s+$/, '');
    if (!antes) return nueva;
    var fichas = [];
    try { fichas = leerFichas(antes); } catch (e) { if (!e.sql) throw e; return antes + '\n' + nueva; }
    var fin = fichas[fichas.length - 1];
    var abierta = fin && !(fin.t === 'op' && fin.v === ';');
    return antes + (!abierta ? '' : /--[^\n]*$/.test(antes) ? '\n;' : ';') + '\n' + nueva;
  }

  // Una expresión otra vez en SQL, para contarla en el plan.
  function texto(n) {
    if (n.k === 'val') return n.v === null ? 'NULL' : typeof n.v === 'string' ? "'" + n.v.replace(/'/g, "''") + "'" : String(n.v);
    if (n.k === 'col') return (n.t ? n.t + '.' : '') + n.c;
    if (n.k === 'cmp' || n.k === 'arit') return texto(n.a) + ' ' + n.op + ' ' + texto(n.b);
    if (n.k === 'and' || n.k === 'or') return '(' + texto(n.a) + ') ' + n.k.toUpperCase() + ' (' + texto(n.b) + ')';
    if (n.k === 'not') return 'NOT (' + texto(n.a) + ')';
    if (n.k === 'nulo') return texto(n.a) + ' IS ' + (n.no ? 'NOT ' : '') + 'NULL';
    if (n.k === 'entre') return texto(n.a) + ' BETWEEN ' + texto(n.b) + ' AND ' + texto(n.c);
    if (n.k === 'en') return texto(n.a) + ' IN (' + (n.sub ? 'subconsulta' : n.l.map(texto).join(', ')) + ')';
    if (n.k === 'like') return texto(n.a) + (n.sinCaso ? ' ILIKE ' : ' LIKE ') + texto(n.b);
    if (n.k === 'fun') return n.f + '(' + n.l.map(texto).join(', ') + ')';
    if (n.k === 'agg') return n.f + '(' + (n.todo ? '*' : (n.unico ? 'DISTINCT ' : '') + texto(n.a)) + ')';
    if (n.k === 'existe') return 'EXISTS (subconsulta)';
    return n.k === 'caso' ? 'CASE …' : '(subconsulta)';
  }

  function crearMotor() {
    // «tablas» e «indices» son los de la base activa; las demás esperan en «bases».
    var tablas = crearSemilla();
    var indices = [];
    var bases = crearObjVacio();
    var activa = BASE_RETO;
    guardarBase();

    function guardarBase() { bases[activa] = { tablas: tablas, indices: indices }; }
    function resumenBases() {
      guardarBase();
      return Object.keys(bases).map(function (b) {
        return { nombre: b, protegida: b === BASE_RETO, activa: b === activa, tablas: Object.keys(bases[b].tablas).map(function (t) {
          var d = bases[b].tablas[t];
          return { nombre: t, filas: d.filas.length, columnas: d.columnas.map(function (c) { return { nombre: c, def: d.definiciones[c] || '' }; }) };
        }), indices: clonar(bases[b].indices) };
      });
    }
    var snapshot = null;
    var historial = [];

    function tabla(n) {
      if (!Object.prototype.hasOwnProperty.call(tablas, n)) throw fallo('La tabla «' + n + '» no existe en esta base de datos.');
      return tablas[n];
    }

    function esquemaResumen() {
      return Object.keys(tablas).map(function (n) {
        return { nombre: n, columnas: tablas[n].columnas.slice(), filas: tablas[n].filas.length };
      });
    }

    // ---------- Expresión → función(ctx). ctx = { r: [una fila por tabla], padre, filas (grupo) } ----------
    // Los nombres se comprueban aquí, así un error de escritura se ve aunque no haya filas.

    function buscar(n, env) {
      for (var sube = 0, e = env; e; e = e.padre, sube++) {
        var halladas = [];
        e.fuentes.forEach(function (f, i) {
          if ((!n.t || n.t === f.alias) && f.columnas.indexOf(n.c) >= 0) halladas.push(i);
        });
        if (halladas.length > 1) throw fallo('La columna «' + n.c + '» está en varias tablas. Escribe de cuál: ' + e.fuentes[halladas[0]].alias + '.' + n.c + '.');
        if (halladas.length) return { sube: sube, i: halladas[0], c: n.c };
        if (n.t && e.fuentes.some(function (f) { return f.alias === n.t; })) throw fallo('La tabla «' + n.t + '» no tiene la columna «' + n.c + '».');
      }
      if (n.t) throw fallo('No hay ninguna tabla «' + n.t + '» en esta consulta. Revisa el FROM y los alias.');
      throw fallo('La columna «' + (n.citado || n.c) + '» no existe.' + (n.citado
        ? ' Si querías escribir un texto, usa comillas simples: \'' + n.citado + '\'.'
        : ' Si es un texto, va entre comillas simples: \'' + n.c + '\'.'));
    }

    // Firma de una expresión: dos formas de nombrar la misma columna dan lo mismo.
    function firma(n, env) {
      return JSON.stringify(n, function (k, v) {
        if (v && v.k === 'col') { var b = buscar(v, env); return [b.sube, b.i, b.c]; }
        return v;
      });
    }

    function compilar(n, env) {
      if (env.claves && n.k !== 'val') {
        var fn = null;
        try { fn = firma(n, env); } catch (e) { if (!e.sql) throw e; }
        var pos = fn === null ? -1 : env.claves.indexOf(fn);
        if (pos >= 0) return function (x) { return x.claves[pos]; };
      }
      function c(m) { return compilar(m, env); }
      var a, b, d, l;
      switch (n.k) {
        case 'val': return function () { return n.v; };
        case 'col':
          var lugar = buscar(n, env);
          if (env.claves && lugar.sube === 0 && !env.dependen[lugar.i]) {
            throw fallo('La columna «' + n.c + '» debe ir en GROUP BY o dentro de COUNT, SUM, AVG, MIN o MAX.');
          }
          return function (x) {
            for (var s = lugar.sube; s > 0; s--) x = x.padre;
            var fila = x.r[lugar.i];
            var v = fila ? fila[lugar.c] : null;
            return v === undefined ? null : v;
          };
        case 'or': a = c(n.a); b = c(n.b); return function (x) {
          var p = cierto(a(x)), q = cierto(b(x));
          return p || q ? 1 : p === null || q === null ? null : 0;
        };
        case 'and': a = c(n.a); b = c(n.b); return function (x) {
          var p = cierto(a(x)), q = cierto(b(x));
          return p === false || q === false ? 0 : p === null || q === null ? null : 1;
        };
        case 'not': a = c(n.a); return function (x) { var p = cierto(a(x)); return p === null ? null : p ? 0 : 1; };
        case 'nulo': a = c(n.a); return function (x) { return booleano((a(x) === null) !== n.no); };
        case 'cmp': a = c(n.a); b = c(n.b); return function (x) {
          var p = a(x), q = b(x);
          if (p === null || q === null) return null;
          var r = comparar(p, q);
          return booleano(n.op === '=' ? r === 0 : n.op === '<>' ? r !== 0 : n.op === '<' ? r < 0 : n.op === '>' ? r > 0 : n.op === '<=' ? r <= 0 : r >= 0);
        };
        case 'entre':
          return compilar({ k: 'and', a: { k: 'cmp', op: '>=', a: n.a, b: n.b }, b: { k: 'cmp', op: '<=', a: n.a, b: n.c } }, env);
        case 'en':
          a = c(n.a);
          if (n.sub) {
            b = preparar(n.sub, env);
            if (b.columnas.length !== 1) throw fallo('La consulta dentro de IN debe devolver una sola columna.');
          } else l = n.l.map(c);
          return function (x) {
            var p = a(x);
            var hayNulo = false;
            var vs = l ? l.map(function (f) { return f(x); }) : b.filas(x).map(function (f) { return f[0]; });
            if (!vs.length) return 0;
            if (p === null) return null;
            for (var i = 0; i < vs.length; i++) {
              if (vs[i] === null) hayNulo = true;
              else if (comparar(p, vs[i]) === 0) return 1;
            }
            return hayNulo ? null : 0;
          };
        case 'like': a = c(n.a); b = c(n.b); return function (x) {
          var p = a(x), q = b(x);
          return p === null || q === null ? null : booleano(casa(p, q, n.sinCaso));
        };
        case 'arit': a = c(n.a); b = c(n.b); return function (x) {
          var p = a(x), q = b(x);
          if (p === null || q === null) return null;
          if (n.op === '||') return String(p) + String(q);
          p = numero(p); q = numero(q);
          if (n.op === '+') return p + q;
          if (n.op === '-') return p - q;
          if (n.op === '*') return p * q;
          if (q === 0) throw fallo('No se puede dividir entre cero.');
          if (n.op === '%') return p % q;
          // Entre dos enteros, SQL da un entero: 7 / 2 = 3.
          return p % 1 === 0 && q % 1 === 0 ? Math.trunc(p / q) : p / q;
        };
        case 'caso':
          l = n.r.map(function (r) { return [c(r[0]), c(r[1])]; });
          d = c(n.otro);
          return function (x) {
            for (var i = 0; i < l.length; i++) if (cierto(l[i][0](x))) return l[i][1](x);
            return d(x);
          };
        case 'fun': l = n.l.map(c); return function (x) { return FUNCIONES[n.f].apply(null, l.map(function (f) { return f(x); })); };
        case 'agg':
          if (!env.claves) throw fallo(env.enWhere
            ? 'En WHERE no se puede usar ' + n.f + ': para filtrar grupos usa HAVING.'
            : n.f + ' no se puede usar en este lugar.');
          a = n.todo ? null : compilar(n.a, { fuentes: env.fuentes, padre: env.padre });
          return function (x) {
            if (n.todo) return x.filas.length;
            var vs = x.filas.map(a).filter(function (v) { return v !== null; });
            return agregar(n.f, n.unico ? vs.filter(function (v, i) { return vs.indexOf(v) === i; }) : vs);
          };
        case 'sub':
          b = preparar(n.s, env);
          if (b.columnas.length !== 1) throw fallo('Esa consulta entre paréntesis debe devolver una sola columna.');
          return function (x) {
            var r = b.filas(x);
            if (r.length > 1) throw fallo('Esa consulta entre paréntesis devolvió varias filas. Usa IN o añade LIMIT 1.');
            return r.length ? r[0][0] : null;
          };
        case 'existe': b = preparar(n.s, env); return function (x) { return booleano(b.filas(x).length > 0); };
      }
      throw fallo('No entiendo esa expresión.');
    }

    function tieneAgregado(n) {
      if (!n || typeof n !== 'object' || n.k === 'select') return false;
      if (n.k === 'agg') return true;
      return Object.keys(n).some(function (k) { return tieneAgregado(n[k]); });
    }

    // SELECT → { columnas, filas(ctxPadre) → [[valores]] }
    function preparar(s, padre) {
      var fuentes = [];
      s.desde.forEach(function (d) {
        if (fuentes.some(function (f) { return f.alias === d.alias; })) throw fallo('«' + d.alias + '» aparece dos veces en el FROM. Ponle un alias distinto a cada tabla.');
        fuentes.push({ alias: d.alias, columnas: tabla(d.t).columnas, clave: d.t });
      });
      var uniones = s.desde.map(function (d, i) {
        return d.on ? compilar(d.on, { fuentes: fuentes.slice(0, i + 1), padre: padre }) : null;
      });
      var where = s.where ? compilar(s.where, { fuentes: fuentes, padre: padre, enWhere: true }) : null;

      var cols = [];
      s.cols.forEach(function (c) {
        if (!c.todo) {
          var n = c.alias || (c.e.k === 'col' ? c.e.c : c.e.k === 'agg' || c.e.k === 'fun' ? c.e.f.toLowerCase() : 'columna');
          cols.push({ n: n, e: c.e, t: !c.alias && c.e.k === 'col' ? c.e.t || (fuentes[buscar(c.e, { fuentes: fuentes, padre: padre }).i] || {}).alias : null });
          return;
        }
        if (!fuentes.length) throw fallo('SELECT * necesita un FROM con el nombre de la tabla.');
        var elegidas = fuentes.filter(function (f) { return !c.t || f.alias === c.t; });
        if (!elegidas.length) throw fallo('No hay ninguna tabla «' + c.t + '» en esta consulta.');
        elegidas.forEach(function (f) {
          f.columnas.forEach(function (n) { cols.push({ n: n, t: f.alias, e: { k: 'col', t: f.alias, c: n } }); });
        });
      });
      // Dos columnas con el mismo nombre se distinguen por su tabla: alumnos.id e inscripciones.id.
      var nombres = cols.map(function (c) {
        var repetida = cols.filter(function (o) { return o.n === c.n; }).length > 1;
        return repetida && c.t ? c.t + '.' + c.n : c.n;
      });
      nombres = nombres.map(function (n, i) {
        var antes = nombres.slice(0, i).filter(function (o) { return o === n; }).length;
        return antes ? n + '_' + (antes + 1) : n;
      });

      // En GROUP BY y ORDER BY valen también el alias y la posición de una columna.
      function porAlias(e, columnaPrimero) {
        if (e.k === 'val' && typeof e.v === 'number') {
          if (!cols[e.v - 1]) throw fallo('No hay columna número ' + e.v + ' en el SELECT.');
          return cols[e.v - 1].e;
        }
        if (e.k === 'col' && !e.t) {
          if (columnaPrimero && fuentes.some(function (f) { return f.columnas.indexOf(e.c) >= 0; })) return e;
          for (var i = 0; i < s.cols.length; i++) if (s.cols[i].alias === e.c) return s.cols[i].e;
        }
        return e;
      }
      var orden = s.orden.map(function (o) { return { e: porAlias(o.e, false), desc: o.desc }; });
      var env = { fuentes: fuentes, padre: padre };
      var agrupa = !!s.grupo || !!s.having || cols.some(function (c) { return tieneAgregado(c.e); }) || orden.some(function (o) { return tieneAgregado(o.e); });
      var grupo = (s.grupo || []).map(function (e) { return porAlias(e, true); });
      var fGrupo = grupo.map(function (e) { return compilar(e, { fuentes: fuentes, padre: padre }); });
      if (agrupa) {
        env.claves = grupo.map(function (e) { return firma(e, env); });
        // Agrupar por la clave primaria de una tabla deja usar sus demás columnas.
        env.dependen = fuentes.map(function (f, i) {
          return f.columnas.some(function (c) {
            return /PRIMARY KEY/.test(tablas[f.clave].definiciones[c] || '') && env.claves.indexOf(JSON.stringify([0, i, c])) >= 0;
          });
        });
      }
      var having = s.having ? compilar(s.having, env) : null;
      var fCols = cols.map(function (c) { return compilar(c.e, env); });
      if (s.unico) {
        var firmas = cols.map(function (c) { return firma(c.e, env); });
        orden.forEach(function (o) {
          if (firmas.indexOf(firma(o.e, env)) < 0) throw fallo('Con SELECT DISTINCT solo puedes ordenar por columnas que estén en el SELECT.');
        });
      }
      var fOrden = orden.map(function (o) { return { f: compilar(o.e, env), desc: o.desc }; });

      return {
        columnas: nombres,
        filas: function (ctxPadre) {
          var ctxs = [{ r: [], padre: ctxPadre }];
          s.desde.forEach(function (d, i) {
            var nuevas = [];
            var filas = tabla(d.t).filas;
            ctxs.forEach(function (x) {
              var hubo = false;
              filas.forEach(function (f) {
                var y = { r: x.r.concat([f]), padre: ctxPadre };
                if (uniones[i] && !cierto(uniones[i](y))) return;
                hubo = true;
                nuevas.push(y);
              });
              if (!hubo && d.tipo === 'LEFT') nuevas.push({ r: x.r.concat([null]), padre: ctxPadre });
              if (nuevas.length > MAX_FILAS) throw fallo('La consulta genera demasiadas filas. Revisa la condición que une las tablas.');
            });
            ctxs = nuevas;
          });
          if (where) ctxs = ctxs.filter(function (x) { return cierto(where(x)); });
          if (agrupa) {
            var grupos = new Map();
            if (!grupo.length) grupos.set('', { r: [], padre: ctxPadre, filas: ctxs, claves: [] });
            else ctxs.forEach(function (x) {
              var claves = fGrupo.map(function (f) { return f(x); });
              var k = JSON.stringify(claves);
              if (!grupos.has(k)) grupos.set(k, { r: x.r, padre: ctxPadre, filas: [], claves: claves });
              grupos.get(k).filas.push(x);
            });
            ctxs = Array.from(grupos.values());
            if (having) ctxs = ctxs.filter(function (x) { return cierto(having(x)); });
          }
          var filas = ctxs.map(function (x) {
            return { v: fCols.map(function (f) { return f(x); }), o: fOrden.map(function (o) { return o.f(x); }) };
          });
          if (s.unico) {
            var vistos = new Set();
            filas = filas.filter(function (f) { var k = JSON.stringify(f.v); return vistos.has(k) ? false : vistos.add(k); });
          }
          if (fOrden.length) filas.sort(function (a, b) {
            for (var i = 0; i < fOrden.length; i++) {
              var r = ordenar(a.o[i], b.o[i]);
              if (r) return fOrden[i].desc ? -r : r;
            }
            return 0;
          });
          var desde = s.salto || 0;
          return filas.slice(desde, s.limite === undefined ? undefined : desde + s.limite).map(function (f) { return f.v; });
        }
      };
    }

    // ---------- Reglas de las columnas ----------

    function revisarFila(n, fila, otras) {
      var t = tablas[n];
      t.columnas.forEach(function (c) {
        var def = t.definiciones[c] || '';
        var v = fila[c];
        if (v === null) {
          if (/PRIMARY KEY|NOT NULL/.test(def)) throw fallo('La columna «' + c + '» de «' + n + '» es obligatoria: no puede quedar en NULL.');
          return;
        }
        if (/^(INT|INTEGER|BIGINT|SMALLINT|SERIAL)\b/.test(def)) {
          if (typeof v === 'string' && !/^\s*-?\d+\s*$/.test(v)) throw fallo('La columna «' + c + '» guarda números y «' + v + '» es un texto.');
          fila[c] = Math.round(Number(v));
        } else if (/^(DECIMAL|NUMERIC|REAL|FLOAT|DOUBLE)\b/.test(def)) fila[c] = numero(v);
        else if (/^(TEXT|VARCHAR|CHAR)\b/.test(def)) fila[c] = String(v);
        if (/PRIMARY KEY|UNIQUE/.test(def) && !t.claveDoble && otras.some(function (o) { return o[c] === fila[c]; })) {
          throw fallo('Ya hay una fila con ' + c + ' = ' + fila[c] + ' en «' + n + '», y ese valor no se puede repetir.');
        }
      });
      if (t.claveDoble && otras.some(function (o) { return t.claveDoble.every(function (c) { return o[c] === fila[c]; }); })) {
        throw fallo('Ya hay una fila en «' + n + '» con esa misma clave (' + t.claveDoble.join(', ') + ').');
      }
    }

    // «DEFAULT 0» o «DEFAULT 'nuevo'»: lo que se guarda si no se da un valor.
    function porDefecto(def) {
      var m = /\bDEFAULT (?:'([^']*)'|(- ?)?(\d+(?:\.\d+)?))/.exec(def || '');
      return !m ? null : m[1] !== undefined ? m[1] : Number(m[3]) * (m[2] ? -1 : 1);
    }

    function columnaDe(n, c) {
      if (tabla(n).columnas.indexOf(c) < 0) throw fallo('La tabla «' + n + '» no tiene la columna «' + c + '».');
    }

    function sinTransaccion(que) {
      if (snapshot) throw fallo('Hay una transacción abierta. Ciérrala con COMMIT o ROLLBACK antes de ' + que + '.');
    }

    function hecho(tipo, afectadas, mensaje) {
      return { ok: true, tipo: tipo, columnas: [], filas: [], afectadas: afectadas, mensaje: mensaje };
    }

    // ---------- EXPLAIN: cómo se leería cada tabla ----------

    function partesDe(e) { return !e ? [] : e.k === 'and' ? partesDe(e.a).concat(partesDe(e.b)) : [e]; }

    // Los índices de una tabla, con el que cada clave primaria trae de fábrica.
    function indicesDe(n) {
      var t = tablas[n];
      var claves = t.claveDoble || t.columnas.filter(function (c) { return /PRIMARY KEY/.test(t.definiciones[c] || ''); }).slice(0, 1);
      return (claves.length ? [{ nombre: n + '_pkey', columnas: claves }] : []).concat(indices.filter(function (x) { return x.tabla === n; }));
    }

    function explicar(s) {
      var q = preparar(s, null); // los errores de nombres salen igual que al ejecutar
      q.filas(null);
      var fuentes = s.desde.map(function (d) { return { alias: d.alias, columnas: tabla(d.t).columnas }; });
      var env = { fuentes: fuentes };
      // Qué tablas toca una condición. Una subconsulta puede tocar cualquiera.
      function toca(e) {
        var r = [];
        (function mira(n) {
          if (!n || typeof n !== 'object') return;
          if (n.k === 'sub' || n.k === 'existe' || n.sub) { fuentes.forEach(function (f, i) { r.push(i); }); return; }
          if (n.k === 'col') { r.push(buscar(n, env).i); return; }
          Object.keys(n).forEach(function (k) { mira(n[k]); });
        })(e);
        return r.filter(function (v, i) { return r.indexOf(v) === i; });
      }
      var donde = partesDe(s.where).map(function (e) { return { e: e, toca: toca(e) }; });
      var alReves = { '<': '>', '>': '<', '<=': '>=', '>=': '<=', '=': '=' };

      var accesos = s.desde.map(function (d, i) {
        var propias = donde.filter(function (p) { return p.toca.length === 1 && p.toca[0] === i; }).map(function (p) { return p.e; });
        var union = partesDe(d.on);
        // Sirve para el índice: columna de esta tabla comparada con un valor o con una tabla ya leída.
        function comparada(e) {
          if (e.k === 'entre' && e.a.k === 'col' && !toca(e.b).length && !toca(e.c).length) return { c: e.a, op: 'rango' };
          if (e.k === 'en' && e.l && e.a.k === 'col' && !toca({ l: e.l }).length) return { c: e.a, op: '=' };
          if (e.k !== 'cmp' || !alReves[e.op]) return null;
          var lados = [[e.a, e.b, e.op], [e.b, e.a, alReves[e.op]]];
          for (var j = 0; j < 2; j++) {
            var col = lados[j][0];
            if (col.k === 'col' && buscar(col, env).i === i && toca(lados[j][1]).every(function (x) { return x < i; })) return { c: col, op: lados[j][2] };
          }
          return null;
        }
        // La condición de unión de un LEFT JOIN también puede usar el índice; el WHERE de esa tabla, no.
        var utiles = (d.tipo === 'LEFT' ? [] : propias).concat(union);
        var elegido = null;
        indicesDe(d.t).forEach(function (ix) {
          var usadas = [];
          for (var c = 0; c < ix.columnas.length; c++) {
            var hallada = utiles.filter(function (e) { var x = comparada(e); return x && buscar(x.c, env).i === i && x.c.c === ix.columnas[c]; });
            if (!hallada.length) break;
            usadas = usadas.concat(hallada);
            if (!hallada.some(function (e) { return comparada(e).op === '='; })) break; // tras un rango no se sigue
          }
          if (usadas.length && (!elegido || usadas.length > elegido.cond.length)) elegido = { ix: ix, cond: usadas };
        });
        var cond = elegido ? elegido.cond : [];
        var filas = tabla(d.t).filas;
        var sola = cond.every(function (e) { return toca(e).length === 1; });
        var leidas = !elegido ? filas.length : !sola ? null : filas.filter(function (f) {
          var r = [];
          r[i] = f;
          return cond.every(function (e) { return cierto(compilar(e, env)({ r: r })); });
        }).length;
        return {
          tipo: elegido ? 'Index Scan' : 'Seq Scan', tabla: d.t, alias: d.alias, union: d.tipo || null,
          indice: elegido ? elegido.ix.nombre : null, condicion: cond.map(texto).join(' AND '),
          filtro: propias.filter(function (e) { return cond.indexOf(e) < 0; }).map(texto).join(' AND '),
          filtroUnion: union.filter(function (e) { return cond.indexOf(e) < 0; }).map(texto).join(' AND '),
          filas: filas.length, leidas: leidas,
          // La columna que se compara con «=» y que un índice nuevo aceleraría.
          sugerida: elegido ? null : utiles.map(comparada).filter(function (x) { return x && x.op === '='; }).map(function (x) { return x.c.c; })[0] || null
        };
      });

      var lineas = [];
      var nivel = 0;
      function linea(t) { lineas.push((nivel ? new Array(nivel * 6 - 3).join(' ') + '->  ' : '') + t); }
      function detalle(t) { lineas.push(new Array(nivel * 6 + 3).join(' ') + t); }
      if (s.limite !== undefined || s.salto) { linea('Limit'); nivel++; }
      if (s.orden.length) {
        linea('Sort');
        detalle('Sort Key: ' + s.orden.map(function (o) { return texto(o.e) + (o.desc ? ' DESC' : ''); }).join(', '));
        nivel++;
      }
      if (s.unico) { linea('HashAggregate (DISTINCT)'); nivel++; }
      if (s.grupo || s.having || s.cols.some(function (c) { return !c.todo && tieneAgregado(c.e); })) {
        linea(s.grupo ? 'HashAggregate' : 'Aggregate');
        if (s.grupo) detalle('Group Key: ' + s.grupo.map(texto).join(', '));
        if (s.having) detalle('Filter: (' + texto(s.having) + ')');
        nivel++;
      }
      if (!accesos.length) linea('Result');
      var sueltas = donde.filter(function (p) { return p.toca.length !== 1; }).map(function (p) { return texto(p.e); });
      if (accesos.length > 1) {
        linea('Nested Loop' + (accesos.some(function (a) { return a.union === 'LEFT'; }) ? ' Left Join' : ''));
        var enUnion = accesos.map(function (a) { return a.filtroUnion; }).filter(Boolean);
        if (enUnion.length) detalle('Join Filter: (' + enUnion.join(' AND ') + ')');
        nivel++;
      }
      if (sueltas.length) detalle('Filter: (' + sueltas.join(' AND ') + ')');
      accesos.forEach(function (a) {
        var quien = a.tabla + (a.alias !== a.tabla ? ' ' + a.alias : '');
        linea(a.indice ? 'Index Scan using ' + a.indice + ' on ' + quien : 'Seq Scan on ' + quien);
        if (a.condicion) detalle('Index Cond: (' + a.condicion + ')');
        if (a.filtro) detalle('Filter: (' + a.filtro + ')');
        detalle(a.leidas === null ? 'Filas leídas: las que coinciden en cada vuelta, de ' + a.filas : 'Filas leídas: ' + a.leidas + ' de ' + a.filas);
      });
      var conIndice = accesos.filter(function (a) { return a.indice; }).length;
      return {
        ok: true, tipo: 'explain', columnas: ['plan'], filas: lineas.map(function (l) { return { plan: l }; }), afectadas: 0, plan: accesos,
        mensaje: !accesos.length ? 'Plan de la consulta: no lee ninguna tabla.'
          : conIndice ? 'Usa un índice: va directo a las filas que coinciden.'
          : 'Sin índice que ayude: lee las tablas enteras.'
      };
    }

    function listado(tipo, columnas, filas, mensaje) {
      return { ok: true, tipo: tipo, columnas: columnas, filas: filas, afectadas: 0, mensaje: mensaje };
    }

    function ejecutarUna(s) {
      var t, env, where, filas, n;
      switch (s.k) {
        case 'BEGIN':
          if (snapshot) return hecho('tx', 0, 'Ya había una transacción abierta. Ciérrala con COMMIT o ROLLBACK.');
          snapshot = clonar({ tablas: tablas, indices: indices });
          return hecho('tx', 0, 'Transacción iniciada (BEGIN).');
        case 'COMMIT':
          n = !!snapshot;
          snapshot = null;
          return hecho('tx', 0, n ? 'Cambios confirmados (COMMIT).' : 'No había una transacción abierta: los cambios ya estaban guardados.');
        case 'ROLLBACK':
          if (!snapshot) return hecho('tx', 0, 'No había una transacción activa para revertir.');
          tablas = Object.assign(crearObjVacio(), snapshot.tablas);
          indices = snapshot.indices;
          snapshot = null;
          return hecho('tx', 0, 'Transacción revertida (ROLLBACK). Los datos volvieron al estado anterior.');
        case 'select':
          var q = preparar(s, null);
          filas = q.filas(null).map(function (f) {
            var o = {};
            q.columnas.forEach(function (c, i) { o[c] = redondear(f[i]); });
            return o;
          });
          return {
            ok: true, tipo: 'select', columnas: q.columnas, filas: filas, afectadas: filas.length,
            mensaje: filas.length + (filas.length === 1 ? ' fila devuelta.' : ' filas devueltas.')
          };
        case 'insert':
          t = tabla(s.t);
          var cols = s.cols || t.columnas;
          cols.forEach(function (c, i) {
            columnaDe(s.t, c);
            if (cols.indexOf(c) !== i) throw fallo('La columna «' + c + '» está repetida.');
          });
          filas = t.filas.slice();
          s.filas.forEach(function (vals) {
            if (vals.length !== cols.length) throw fallo('La cantidad de columnas (' + cols.length + ') no coincide con la cantidad de valores (' + vals.length + ').');
            var nueva = {};
            t.columnas.forEach(function (c) { nueva[c] = porDefecto(t.definiciones[c]); });
            vals.forEach(function (v, i) { nueva[cols[i]] = compilar(v, { fuentes: [] })({ r: [] }); });
            revisarFila(s.t, nueva, filas);
            filas.push(nueva);
          });
          t.filas = filas;
          n = s.filas.length;
          return hecho('insert', n, n + (n === 1 ? ' fila insertada' : ' filas insertadas') + ' en «' + s.t + '».');
        case 'update':
        case 'delete':
          t = tabla(s.t);
          env = { fuentes: [{ alias: s.t, columnas: t.columnas }], enWhere: true };
          where = s.where ? compilar(s.where, env) : function () { return 1; };
          var tocadas = t.filas.map(function (f) { return !!cierto(where({ r: [f] })); });
          n = tocadas.filter(Boolean).length;
          if (s.k === 'delete') {
            t.filas = t.filas.filter(function (f, i) { return !tocadas[i]; });
            return hecho('delete', n, n + (n === 1 ? ' fila eliminada' : ' filas eliminadas') + ' de «' + s.t + '».');
          }
          var set = s.set.map(function (p) { columnaDe(s.t, p[0]); return [p[0], compilar(p[1], env)]; });
          filas = t.filas.map(function (f, i) {
            if (!tocadas[i]) return f;
            var nueva = Object.assign({}, f);
            set.forEach(function (p) { nueva[p[0]] = p[1]({ r: [f] }); });
            return nueva;
          });
          filas.forEach(function (f, i) { if (tocadas[i]) revisarFila(s.t, f, filas.filter(function (o) { return o !== f; })); });
          t.filas = filas;
          return hecho('update', n, n + (n === 1 ? ' fila actualizada' : ' filas actualizadas') + ' en «' + s.t + '».');
        case 'crear':
          if (Object.prototype.hasOwnProperty.call(tablas, s.t)) {
            if (s.siFalta) return hecho('ddl', 0, 'La tabla «' + s.t + '» ya existía: no se cambió.');
            throw fallo('La tabla «' + s.t + '» ya existe.');
          }
          var nuevaTabla = { columnas: [], definiciones: {}, filas: [] };
          s.defs.forEach(function (d) {
            if (nuevaTabla.columnas.indexOf(d[0]) >= 0) throw fallo('La columna «' + d[0] + '» está repetida.');
            nuevaTabla.columnas.push(d[0]);
            nuevaTabla.definiciones[d[0]] = d[1];
          });
          if (!s.defs.length) throw fallo('Una tabla necesita al menos una columna.');
          s.claves.forEach(function (c) {
            if (nuevaTabla.columnas.indexOf(c) < 0) throw fallo('PRIMARY KEY nombra la columna «' + c + '», que no está en la tabla.');
            nuevaTabla.definiciones[c] += ' PRIMARY KEY';
          });
          if (s.claves.length > 1) nuevaTabla.claveDoble = s.claves;
          tablas[s.t] = nuevaTabla;
          return hecho('ddl', 0, 'Tabla «' + s.t + '» creada con ' + s.defs.length + (s.defs.length === 1 ? ' columna.' : ' columnas.'));
        case 'quitar':
          if (s.siHay && !Object.prototype.hasOwnProperty.call(tablas, s.t)) return hecho('ddl', 0, 'La tabla «' + s.t + '» no existía.');
          tabla(s.t);
          delete tablas[s.t];
          indices = indices.filter(function (i) { return i.tabla !== s.t; });
          return hecho('ddl', 0, 'Tabla «' + s.t + '» eliminada con todos sus datos.');
        case 'alter':
          t = tabla(s.t);
          if (t.columnas.indexOf(s.c) >= 0) throw fallo('La tabla «' + s.t + '» ya tiene la columna «' + s.c + '».');
          if (/NOT NULL/.test(s.def) && !/DEFAULT/.test(s.def) && t.filas.length) throw fallo('«' + s.t + '» ya tiene filas: una columna NOT NULL nueva quedaría vacía en ellas.');
          t.columnas.push(s.c);
          t.definiciones[s.c] = s.def;
          t.filas.forEach(function (f) { f[s.c] = porDefecto(s.def); });
          return hecho('ddl', 0, 'Columna «' + s.c + '» agregada a «' + s.t + '».');
        case 'index':
          s.cols.forEach(function (c) { columnaDe(s.t, c); });
          if (indices.some(function (i) { return i.nombre === s.n; })) throw fallo('Ya existe un índice llamado «' + s.n + '».');
          indices.push({ nombre: s.n, tabla: s.t, columnas: s.cols });
          return hecho('ddl', 0, 'Índice «' + s.n + '» creado sobre ' + s.t + ' (' + s.cols.join(', ') + ').');
        case 'explain': return explicar(s.s);
        case 'tablas':
          filas = esquemaResumen().map(function (r) { return { tabla: r.nombre, columnas: r.columnas.length, filas: r.filas }; });
          return listado('tablas', ['tabla', 'columnas', 'filas'], filas, filas.length + (filas.length === 1 ? ' tabla' : ' tablas') + ' en «' + activa + '».');
        case 'bases':
          filas = resumenBases().map(function (b) {
            return { base_de_datos: b.nombre, tablas: b.tablas.length, tipo: b.protegida ? 'Protegida' : 'Propia', estado: b.activa ? 'Activa' : 'Lista' };
          });
          return listado('bases', ['base_de_datos', 'tablas', 'tipo', 'estado'], filas, filas.length + (filas.length === 1 ? ' base de datos.' : ' bases de datos.'));
        case 'crearBase':
          sinTransaccion('crear una base');
          if (bases[s.b]) {
            if (s.siFalta) return hecho('ddl', 0, 'La base «' + s.b + '» ya existía: no se cambió.');
            throw fallo('La base «' + s.b + '» ya existe.');
          }
          if (Object.keys(bases).length >= MAX_BASES) throw fallo('Este simulador admite ' + MAX_BASES + ' bases. Borra una con DROP DATABASE.');
          bases[s.b] = { tablas: crearObjVacio(), indices: [] };
          return hecho('ddl', 0, 'Base «' + s.b + '» creada, todavía sin tablas. Para trabajar en ella: USE ' + s.b + ';');
        case 'usar':
          sinTransaccion('cambiar de base');
          if (!bases[s.b]) throw fallo('La base «' + s.b + '» no existe. Créala con CREATE DATABASE ' + s.b + '; o mira las que hay con SHOW DATABASES;');
          guardarBase();
          activa = s.b;
          tablas = bases[activa].tablas;
          indices = bases[activa].indices;
          return hecho('usar', 0, 'Ahora trabajas en la base «' + activa + '».');
        case 'quitarBase':
          sinTransaccion('borrar una base');
          if (!bases[s.b]) {
            if (s.siHay) return hecho('ddl', 0, 'La base «' + s.b + '» no existía.');
            throw fallo('La base «' + s.b + '» no existe.');
          }
          if (s.b === BASE_RETO) throw fallo('«' + BASE_RETO + '» está protegida: es la base de los retos y no se puede borrar.');
          if (s.b === activa) throw fallo('No puedes borrar la base en la que estás. Cámbiate antes con USE ' + BASE_RETO + ';');
          delete bases[s.b];
          return hecho('ddl', 0, 'Base «' + s.b + '» eliminada con todas sus tablas.');
      }
      throw fallo('Sentencia no reconocida.');
    }

    // El plan del último SELECT, tal como está la base al llegar a él, y el mismo sin los índices creados.
    function planes(sql) {
      var r = null;
      try {
        sentencias(String(sql || '').slice(0, MAX_INPUT)).forEach(function (g) {
          var a = new Lector(g).leer();
          var sel = a.k === 'select' ? a : a.k === 'explain' ? a.s : null;
          if (sel) {
            var con = explicar(sel);
            var guardados = indices;
            indices = [];
            r = { ok: true, con: con, sin: explicar(sel) };
            indices = guardados;
          } else ejecutarUna(a);
        });
      } catch (e) {
        if (!e.sql) throw e;
        return { ok: false, error: e.message };
      }
      return r || { ok: false, error: 'Escribe un SELECT en «Consulta» para ver cómo se leen sus tablas.' };
    }

    function ejecutar(sql) {
      var entrada = String(sql || '');
      var ultimo = null;
      var mensajes = [];
      try {
        if (entrada.length > MAX_INPUT) throw fallo('La consulta es demasiado larga (máximo 64 KB).');
        var grupos = sentencias(entrada);
        if (!grupos.length) throw fallo('Escribe una sentencia SQL antes de ejecutar.');
        grupos.forEach(function (g) {
          ultimo = ejecutarUna(new Lector(g).leer());
          historial.push({ ok: true, tipo: ultimo.tipo });
          mensajes.push({ ok: true, texto: ultimo.mensaje });
        });
      } catch (e) {
        if (!e.sql) throw e;
        ultimo = { ok: false, error: e.message, columnas: [], filas: [] };
        historial.push({ ok: false });
        mensajes.push({ ok: false, texto: e.message });
      }
      ultimo.tablas = esquemaResumen();
      ultimo.indices = indices.slice();
      ultimo.mensajes = mensajes;
      ultimo.bases = resumenBases();
      ultimo.baseActiva = activa;
      ultimo.enTransaccion = !!snapshot;
      ultimo.historial = historial.slice();
      return ultimo;
    }

    function reiniciar() {
      tablas = crearSemilla();
      indices = [];
      bases = crearObjVacio();
      activa = BASE_RETO;
      guardarBase();
      snapshot = null;
      historial = [];
    }

    function estado() {
      guardarBase();
      return {
        // La corrección mira siempre la base de los retos, aunque el alumno esté en otra.
        tablas: clonar(bases[BASE_RETO].tablas),
        indices: bases[BASE_RETO].indices.slice(),
        esquema: esquemaResumen(),
        bases: resumenBases(),
        baseActiva: activa,
        enTransaccion: !!snapshot,
        historial: historial.slice()
      };
    }

    return { ejecutar: ejecutar, planes: planes, reiniciar: reiniciar, estado: estado };
  }

  var api = { create: crearMotor, agregar: agregar };
  root.SqlSim = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
