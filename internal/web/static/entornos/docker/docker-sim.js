// js/docker-sim.js
// NEXUS LABS - Motor del simulador de Docker (determinista, sin dependencias salvo js-yaml).
// Simula el CLI de Docker (Engine 27 + Compose v2) sobre un estado en memoria: imágenes, contenedores,
// redes, volúmenes, registro remoto y un sistema de archivos virtual del proyecto del alumno.
// Navegador: window.DockerSim  ·  Node: module.exports (si existe `module`).
// No usa eval ni new Function. Todos los IDs se derivan de hashes deterministas y de un reloj simulado.
(function (root) {
  'use strict';

  /* ======================================================================
   * 1. Utilidades generales
   * ==================================================================== */
  var YAML_OVERRIDE = null;
  function yamlLib() {
    if (YAML_OVERRIDE) return YAML_OVERRIDE;
    if (typeof window !== 'undefined' && window.jsyaml) return window.jsyaml;
    if (typeof globalThis !== 'undefined' && globalThis.jsyaml) return globalThis.jsyaml;
    return null;
  }

  const EPOCH = Date.UTC(2025, 0, 15, 10, 0, 0);
  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const V = {
    client: '27.3.1', clientBuild: 'ce12230', api: '1.47', go: 'go1.22.7', engineCommit: '41ca978',
    compose: 'v2.29.7', containerd: '1.7.22', containerdCommit: '7f7fdf5fed64eb6a7caf99b3e12efcf9d60e311c',
    runc: '1.1.14', runcCommit: 'v1.1.14-0-g2c9f560', tini: '0.19.0', tiniCommit: 'de40ad0'
  };
  const HOST_MEM = 8323608576; // 7.752GiB
  const HOME = '/home/alumno';

  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function hash32(str, seed) {
    let h = (0x811c9dc5 ^ seed) >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return h >>> 0;
  }
  function hex64(str) {
    let s = '';
    for (let k = 0; k < 8; k++) s += hash32(str + '#' + k, Math.imul(k + 1, 0x9e3779b1)).toString(16).padStart(8, '0');
    return s;
  }
  function short(id) { return String(id).replace(/^sha256:/, '').slice(0, 12); }
  function humanSize(b) {
    const u = ['B', 'kB', 'MB', 'GB', 'TB']; let i = 0, v = Number(b) || 0;
    while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; }
    return String(Number(v.toPrecision(3))) + u[i];
  }
  function humanBin(b) {
    const u = ['B', 'KiB', 'MiB', 'GiB', 'TiB']; let i = 0, v = Number(b) || 0;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return String(Number(v.toPrecision(4))) + u[i];
  }
  function humanDuration(ms) {
    const s = Math.floor(ms / 1000);
    if (s < 1) return 'Less than a second';
    if (s === 1) return '1 second';
    if (s < 60) return s + ' seconds';
    const m = Math.floor(s / 60);
    if (m === 1) return 'About a minute';
    if (m < 60) return m + ' minutes';
    const h = Math.floor(ms / HOUR + 0.5);
    if (h === 1) return 'About an hour';
    if (h < 48) return h + ' hours';
    if (h < 24 * 7 * 2) return Math.floor(h / 24) + ' days';
    if (h < 24 * 30 * 2) return Math.floor(h / 24 / 7) + ' weeks';
    if (h < 24 * 365 * 2) return Math.floor(h / 24 / 30) + ' months';
    return Math.floor(h / 24 / 365) + ' years';
  }
  function parseSize(s) {
    const m = /^(\d+(?:\.\d+)?)\s*([bkmgt]?)i?b?$/i.exec(String(s).trim());
    if (!m) return NaN;
    const mult = { '': 1, b: 1, k: 1024, m: 1024 * 1024, g: 1024 * 1024 * 1024, t: 1024 ** 4 }[m[2].toLowerCase()];
    return Math.round(parseFloat(m[1]) * mult);
  }
  function isoTime(ms) { return new Date(ms).toISOString().replace(/\.(\d{3})Z$/, '.$1000000Z'); }
  function isoSec(ms) { return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z'); }
  function psTime(ms) { return new Date(ms).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' +0000 UTC'); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function clfTime(ms) { const d = new Date(ms); return pad2(d.getUTCDate()) + '/' + MONTHS[d.getUTCMonth()] + '/' + d.getUTCFullYear() + ':' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + ' +0000'; }
  function httpDate(ms) { const d = new Date(ms); return WDAYS[d.getUTCDay()] + ', ' + pad2(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + ' GMT'; }
  function logTime(ms) { const d = new Date(ms); return d.getUTCFullYear() + '/' + pad2(d.getUTCMonth() + 1) + '/' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()); }
  function pgTime(ms) { return new Date(ms).toISOString().replace('T', ' ').replace(/Z$/, ' UTC'); }
  function strlen(s) { return Array.from(String(s)).length; }
  function lines(s) { const t = String(s); if (!t) return []; return t.replace(/\n$/, '').split('\n'); }
  function nl(s) { return s === '' || s == null ? '' : (String(s).endsWith('\n') ? String(s) : String(s) + '\n'); }
  function tabTable(rows, minw, padn) {
    minw = minw == null ? 10 : minw; padn = padn == null ? 3 : padn;
    const ncol = rows.reduce((m, r) => Math.max(m, r.length), 0);
    const w = [];
    for (let c = 0; c < ncol - 1; c++) {
      let m = 0;
      for (const r of rows) m = Math.max(m, strlen(r[c] == null ? '' : r[c]));
      w[c] = Math.max(minw, m + padn);
    }
    return rows.map((r) => r.map((cell, c) => {
      const s = cell == null ? '' : String(cell);
      return c < ncol - 1 ? s + ' '.repeat(w[c] - strlen(s)) : s;
    }).join('').replace(/\s+$/, '')).join('\n') + '\n';
  }
  function normPath(p) {
    const out = [];
    for (const part of String(p).split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') out.pop(); else out.push(part);
    }
    return '/' + out.join('/');
  }
  function joinPath(base, p) { return String(p).startsWith('/') ? normPath(p) : normPath(base + '/' + p); }
  function dirname(p) { const n = normPath(p); const i = n.lastIndexOf('/'); return i <= 0 ? '/' : n.slice(0, i); }
  function basename(p) { const n = String(p).replace(/\/+$/, ''); return n.slice(n.lastIndexOf('/') + 1); }
  function isUnder(path, dir) { return dir === '/' || path === dir || path.startsWith(dir + '/'); }
  function relTo(path, dir) { return path === dir ? '' : (dir === '/' ? path.slice(1) : path.slice(dir.length + 1)); }
  function sortObj(o) { const r = {}; Object.keys(o).sort().forEach((k) => { r[k] = o[k]; }); return r; }
  function globToRegex(pat, anchored) {
    let re = '';
    for (let i = 0; i < pat.length; i++) {
      const c = pat[i];
      if (c === '*') {
        if (pat[i + 1] === '*') { re += '.*'; i++; if (pat[i + 1] === '/') i++; } else re += '[^/]*';
      } else if (c === '?') re += '[^/]';
      else if (c === '[') { const j = pat.indexOf(']', i); if (j > i) { re += '[' + pat.slice(i + 1, j).replace(/^!/, '^').replace(/\\/g, '\\\\') + ']'; i = j; } else re += '\\['; }
      else re += c.replace(/[.+^${}()|\\]/g, '\\$&');
    }
    return new RegExp(anchored === false ? re : '^' + re + '$');
  }
  function envListToMap(list) { const m = {}; (list || []).forEach((kv) => { const i = kv.indexOf('='); if (i > 0) m[kv.slice(0, i)] = kv.slice(i + 1); else m[kv] = ''; }); return m; }
  function mergeEnv(base, extra) {
    const out = (base || []).slice();
    for (const kv of extra || []) {
      const k = kv.split('=')[0];
      const i = out.findIndex((x) => x.split('=')[0] === k);
      if (i >= 0) out[i] = kv; else out.push(kv);
    }
    return out;
  }
  function parseEnvFile(text) {
    const out = [];
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(line);
      if (!m) { out.push(line); continue; }
      let v = m[2];
      if (/^".*"$/.test(v) || /^'.*'$/.test(v)) v = v.slice(1, -1);
      else v = v.replace(/\s+#.*$/, '');
      out.push(m[1] + '=' + v);
    }
    return out;
  }
  function quoteCmd(argv) { return argv.map((a) => (/[\s"'$]/.test(a) || a === '' ? JSON.stringify(a) : a)).join(' '); }
  function truncCmd(s, n) { n = n || 20; return strlen(s) > n ? Array.from(s).slice(0, n - 1).join('') + '…' : s; }

  const ADJ = ['admiring', 'adoring', 'affectionate', 'agitated', 'amazing', 'angry', 'awesome', 'blissful', 'bold', 'boring', 'brave', 'busy', 'charming', 'clever', 'cool', 'compassionate', 'competent', 'confident', 'cranky', 'crazy', 'dazzling', 'determined', 'distracted', 'dreamy', 'eager', 'ecstatic', 'elastic', 'elated', 'elegant', 'eloquent', 'epic', 'fervent', 'festive', 'flamboyant', 'focused', 'friendly', 'frosty', 'gallant', 'gifted', 'goofy', 'gracious', 'happy', 'hardcore', 'heuristic', 'hopeful', 'hungry', 'infallible', 'inspiring', 'jolly', 'jovial', 'keen', 'kind', 'laughing', 'loving', 'lucid', 'magical', 'modest', 'musing', 'mystifying', 'naughty', 'nervous', 'nice', 'nifty', 'nostalgic', 'objective', 'optimistic', 'peaceful', 'pedantic', 'pensive', 'practical', 'priceless', 'quirky', 'quizzical', 'relaxed', 'reverent', 'romantic', 'sad', 'serene', 'sharp', 'silly', 'sleepy', 'stoic', 'strange', 'stupefied', 'suspicious', 'sweet', 'tender', 'thirsty', 'trusting', 'unruffled', 'upbeat', 'vibrant', 'vigilant', 'vigorous', 'wizardly', 'wonderful', 'xenodochial', 'youthful', 'zealous', 'zen'];
  const SCI = ['albattani', 'allen', 'archimedes', 'babbage', 'bardeen', 'bartik', 'bell', 'bhabha', 'black', 'blackwell', 'bohr', 'booth', 'borg', 'bose', 'brahmagupta', 'brown', 'carson', 'cerf', 'chandrasekhar', 'clarke', 'curie', 'darwin', 'davinci', 'dijkstra', 'dubinsky', 'easley', 'einstein', 'elion', 'engelbart', 'euclid', 'euler', 'faraday', 'fermat', 'fermi', 'feynman', 'franklin', 'galileo', 'gates', 'goldberg', 'goldstine', 'goodall', 'hamilton', 'hawking', 'heisenberg', 'hertz', 'hodgkin', 'hopper', 'hypatia', 'jackson', 'jang', 'jemison', 'jennings', 'johnson', 'kalam', 'kepler', 'khorana', 'knuth', 'kowalevski', 'lamarr', 'lamport', 'leakey', 'leavitt', 'lovelace', 'lumiere', 'margulis', 'mayer', 'mccarthy', 'mclean', 'meitner', 'mendel', 'mirzakhani', 'montalcini', 'moore', 'morse', 'napier', 'nash', 'newton', 'nightingale', 'nobel', 'noether', 'pascal', 'pasteur', 'perlman', 'pike', 'poincare', 'ptolemy', 'raman', 'ramanujan', 'ride', 'ritchie', 'rosalind', 'saha', 'sammet', 'shannon', 'shockley', 'sinoussi', 'snyder', 'spence', 'stonebraker', 'swanson', 'swartz', 'tesla', 'thompson', 'torvalds', 'turing', 'varahamihira', 'visvesvaraya', 'volhard', 'wescoff', 'wilbur', 'wiles', 'williams', 'wilson', 'wing', 'wozniak', 'wright', 'yalow', 'yonath'];

  /* ======================================================================
   * 2. Motor mínimo de plantillas Go ({{.Campo}}, json, range, if, index…)
   * ==================================================================== */
  function TemplateError(msg) { this.message = msg; }
  function goValue(v) {
    if (v === undefined) return '<no value>';
    if (v === null) return '<nil>';
    if (Array.isArray(v)) return '[' + v.map(goValue).join(' ') + ']';
    if (typeof v === 'object') return 'map[' + Object.keys(v).sort().map((k) => k + ':' + goValue(v[k])).join(' ') + ']';
    return String(v);
  }
  function truthy(v) {
    if (v == null || v === false || v === 0 || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return true;
  }
  function tplLex(src) {
    const toks = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"') {
        let j = i + 1, s = '';
        while (j < src.length && src[j] !== '"') {
          if (src[j] === '\\') { const e = src[++j]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e; } else s += src[j];
          j++;
        }
        toks.push({ k: 'str', v: s }); i = j + 1; continue;
      }
      if (c === '`') { const j = src.indexOf('`', i + 1); toks.push({ k: 'str', v: src.slice(i + 1, j) }); i = j + 1; continue; }
      if (c === '|' || c === '(' || c === ')' || c === ',') { toks.push({ k: c }); i++; continue; }
      if (c === ':' && src[i + 1] === '=') { toks.push({ k: ':=' }); i += 2; continue; }
      if (c === '=') { toks.push({ k: ':=' }); i++; continue; }
      let j = i;
      while (j < src.length && !/[\s|(),"`]/.test(src[j]) && !(src[j] === ':' && src[j + 1] === '=') && src[j] !== '=') j++;
      if (j === i) throw new TemplateError('unexpected "' + c + '" in command');
      const w = src.slice(i, j); i = j;
      if (w[0] === '.') toks.push({ k: 'field', base: null, path: w === '.' ? [] : w.slice(1).split('.') });
      else if (w[0] === '$') { const parts = w.split('.'); toks.push({ k: 'field', base: parts[0], path: parts.slice(1) }); }
      else if (/^-?\d+(\.\d+)?$/.test(w)) toks.push({ k: 'num', v: Number(w) });
      else if (w === 'true' || w === 'false') toks.push({ k: 'bool', v: w === 'true' });
      else toks.push({ k: 'ident', v: w });
    }
    return toks;
  }
  function tplParsePipe(toks) {
    const cmds = []; let cur = []; let depth = 0; let group = [];
    for (const t of toks) {
      if (t.k === '(') { if (depth > 0) group.push(t); depth++; if (depth === 1) group = []; continue; }
      if (t.k === ')') { depth--; if (depth > 0) group.push(t); else cur.push({ k: 'paren', pipe: tplParsePipe(group) }); continue; }
      if (depth > 0) { group.push(t); continue; }
      if (t.k === '|') { cmds.push(cur); cur = []; continue; }
      if (t.k === ',') continue;
      cur.push(t);
    }
    if (cur.length) cmds.push(cur);
    return cmds;
  }
  function tplParse(src) {
    const rootNode = { type: 'list', items: [] };
    const stack = [rootNode];
    let i = 0;
    const top = () => stack[stack.length - 1];
    const target = () => { const t = top(); return t.inElse ? t.elseItems : t.items; };
    while (i < src.length) {
      const j = src.indexOf('{{', i);
      if (j < 0) { target().push({ type: 'text', v: src.slice(i) }); break; }
      let text = src.slice(i, j);
      let k = src.indexOf('}}', j);
      if (k < 0) throw new TemplateError('unclosed action');
      let inner = src.slice(j + 2, k);
      if (inner.startsWith('-')) { inner = inner.slice(1); text = text.replace(/\s+$/, ''); }
      let trimAfter = false;
      if (inner.endsWith('-')) { inner = inner.slice(0, -1); trimAfter = true; }
      if (text) target().push({ type: 'text', v: text });
      i = k + 2;
      if (trimAfter) while (i < src.length && /\s/.test(src[i])) i++;
      inner = inner.trim();
      if (inner.startsWith('/*')) continue;
      const toks = tplLex(inner);
      if (!toks.length) throw new TemplateError('missing value for command');
      const kw = toks[0].k === 'ident' ? toks[0].v : '';
      if (kw === 'range' || kw === 'if' || kw === 'with') {
        let rest = toks.slice(1); let vars = [];
        const ai = rest.findIndex((t) => t.k === ':=');
        if (ai >= 0) { vars = rest.slice(0, ai).filter((t) => t.k === 'field').map((t) => t.base); rest = rest.slice(ai + 1); }
        const node = { type: kw, vars, pipe: tplParsePipe(rest), items: [], elseItems: [], inElse: false };
        target().push(node); stack.push(node);
      } else if (kw === 'else') {
        if (stack.length < 2) throw new TemplateError('unexpected {{else}}');
        const node = top();
        if (toks.length > 1 && toks[1].k === 'ident' && toks[1].v === 'if') {
          const sub = { type: 'if', vars: [], pipe: tplParsePipe(toks.slice(2)), items: [], elseItems: [], inElse: false, chained: true };
          node.inElse = true; node.elseItems.push(sub); stack.push(sub);
        } else node.inElse = true;
      } else if (kw === 'end') {
        if (stack.length < 2) throw new TemplateError('unexpected {{end}}');
        let n = stack.pop();
        while (n.chained) n = stack.pop();
      } else {
        let vars = []; let rest = toks;
        const ai = toks.findIndex((t) => t.k === ':=');
        if (ai >= 0 && toks[0].k === 'field' && toks[0].base) { vars = toks.slice(0, ai).map((t) => t.base); rest = toks.slice(ai + 1); }
        target().push({ type: 'action', vars, pipe: tplParsePipe(rest) });
      }
    }
    if (stack.length > 1) throw new TemplateError('unexpected EOF');
    return rootNode;
  }
  const TPL_FUNCS = {
    json: (v) => (v === undefined ? 'null' : JSON.stringify(v)),
    println: (...a) => a.map(goValue).join(' ') + '\n',
    print: (...a) => a.map(goValue).join(''),
    printf: (f, ...a) => { let i = 0; return String(f).replace(/%[-+ #0]*\d*(?:\.\d+)?([svdqf%])/g, (m, t) => (t === '%' ? '%' : t === 'q' ? JSON.stringify(String(a[i++])) : goValue(a[i++]))); },
    index: (o, ...keys) => { let v = o; for (const k of keys) { if (v == null) return undefined; v = v[k]; } return v; },
    len: (v) => (v == null ? 0 : Array.isArray(v) || typeof v === 'string' ? v.length : Object.keys(v).length),
    upper: (s) => String(s).toUpperCase(), lower: (s) => String(s).toLowerCase(),
    title: (s) => String(s).replace(/\b\w/g, (c) => c.toUpperCase()),
    join: (a, sep) => (Array.isArray(a) ? a.map(goValue).join(sep) : goValue(a)),
    split: (s, sep) => String(s).split(sep),
    truncate: (s, n) => String(s).slice(0, n),
    pad: (s, a, b) => ' '.repeat(a) + s + ' '.repeat(b),
    eq: (a, ...b) => b.some((x) => x === a), ne: (a, b) => a !== b,
    not: (a) => !truthy(a), and: (...a) => a.every(truthy), or: (...a) => a.find(truthy) || a[a.length - 1]
  };
  function tplEval(node, dot, vars, out) {
    const evalOperand = (t) => {
      if (t.k === 'str' || t.k === 'num' || t.k === 'bool') return t.v;
      if (t.k === 'paren') return evalPipe(t.pipe);
      if (t.k === 'field') {
        let v = t.base ? (t.base === '$' ? vars.$ : vars[t.base]) : dot;
        if (t.base && t.base !== '$' && !(t.base in vars)) throw new TemplateError('undefined variable "' + t.base + '"');
        for (const p of t.path) {
          if (v == null || typeof v !== 'object') { v = undefined; break; }
          v = Object.prototype.hasOwnProperty.call(v, p) ? v[p] : undefined;
        }
        return v;
      }
      if (t.k === 'ident') throw new TemplateError('function "' + t.v + '" not defined');
      return undefined;
    };
    const evalPipe = (pipe) => {
      let val; let first = true;
      for (const cmd of pipe) {
        if (!cmd.length) continue;
        const h = cmd[0];
        if (h.k === 'ident') {
          const fn = TPL_FUNCS[h.v];
          if (!fn) throw new TemplateError('function "' + h.v + '" not defined');
          const args = cmd.slice(1).map(evalOperand);
          if (!first) args.push(val);
          val = fn.apply(null, args);
        } else {
          if (cmd.length > 1) throw new TemplateError("can't give argument to non-function " + (h.k === 'field' ? '.' + h.path.join('.') : 'value'));
          val = evalOperand(h);
        }
        first = false;
      }
      return val;
    };
    for (const it of node.items) {
      if (it.type === 'text') out.push(it.v);
      else if (it.type === 'action') {
        const v = evalPipe(it.pipe);
        if (it.vars.length) vars[it.vars[0]] = v; else out.push(goValue(v));
      } else if (it.type === 'if' || it.type === 'with') {
        const v = evalPipe(it.pipe);
        if (truthy(v)) tplEval({ items: it.items }, it.type === 'with' ? v : dot, vars, out);
        else tplEval({ items: it.elseItems }, dot, vars, out);
      } else if (it.type === 'range') {
        const v = evalPipe(it.pipe);
        const entries = Array.isArray(v) ? v.map((x, i) => [i, x]) : (v && typeof v === 'object' ? Object.keys(v).sort().map((k) => [k, v[k]]) : []);
        if (!entries.length) { tplEval({ items: it.elseItems }, dot, vars, out); continue; }
        for (const [k, x] of entries) {
          const scope = Object.assign({}, vars);
          if (it.vars.length === 1) scope[it.vars[0]] = x;
          if (it.vars.length === 2) { scope[it.vars[0]] = k; scope[it.vars[1]] = x; }
          tplEval({ items: it.items }, x, scope, out);
        }
      }
    }
  }
  function renderTemplate(src, data) {
    const tree = tplParse(src);
    const out = [];
    tplEval(tree, data, { $: data }, out);
    return out.join('');
  }
  const TABLE_HEADERS = {
    ID: 'ID', Names: 'NAMES', Name: 'NAME', Image: 'IMAGE', Command: 'COMMAND', CreatedAt: 'CREATED AT', RunningFor: 'CREATED',
    Ports: 'PORTS', State: 'STATE', Status: 'STATUS', Size: 'SIZE', Labels: 'LABELS', Mounts: 'MOUNTS', Networks: 'NETWORKS',
    Repository: 'REPOSITORY', Tag: 'TAG', Digest: 'DIGEST', CreatedSince: 'CREATED', Driver: 'DRIVER', Scope: 'SCOPE',
    Service: 'SERVICE', Project: 'PROJECT', Container: 'CONTAINER', CPUPerc: 'CPU %', MemUsage: 'MEM USAGE / LIMIT', MemPerc: 'MEM %',
    NetIO: 'NET I/O', BlockIO: 'BLOCK I/O', PIDs: 'PIDS', CreatedBy: 'CREATED BY', Comment: 'COMMENT', Mountpoint: 'MOUNTPOINT',
    Type: 'TYPE', TotalCount: 'TOTAL', Active: 'ACTIVE', Reclaimable: 'RECLAIMABLE', Publishers: 'PUBLISHERS'
  };
  // Formatea filas con --format. headerMap opcional para "table".
  function formatRows(fmt, items, idHeader) {
    let f = String(fmt);
    let table = false;
    if (/^table\b/.test(f)) { table = true; f = f.replace(/^table\s*/, ''); }
    f = f.replace(/\\t/g, '\t').replace(/\\n/g, '\n');
    if (!table) return items.map((it) => renderTemplate(f, it) + '\n').join('');
    const header = f.replace(/\{\{\s*\.(\w+)\s*\}\}/g, (m, k) => (k === 'ID' && idHeader ? idHeader : (TABLE_HEADERS[k] || k.toUpperCase())));
    const rows = [header.split('\t')].concat(items.map((it) => renderTemplate(f, it).split('\t')));
    return tabTable(rows);
  }

  /* ======================================================================
   * 3. Shell mínimo: léxico, análisis y expansión
   * ==================================================================== */
  function ShellSyntaxError(msg) { this.message = msg; }
  function findCloseParen(src, i) {
    // src[i] es el carácter después de "$(". Devuelve el índice del ')' correspondiente.
    let depth = 1, q = null;
    for (let j = i; j < src.length; j++) {
      const c = src[j];
      if (q) { if (c === q) q = null; else if (c === '\\' && q === '"') j++; continue; }
      if (c === '"' || c === "'") q = c;
      else if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) return j; }
    }
    throw new ShellSyntaxError("unexpected EOF while looking for matching `)'");
  }
  function shellLex(src) {
    const toks = []; let i = 0; const n = src.length;
    let word = null; const pendingHeredocs = [];
    const ensure = () => { if (!word) word = { segs: [] }; };
    const lit = (t, q) => {
      ensure();
      const last = word.segs[word.segs.length - 1];
      if (last && last.type === 'lit' && last.q === q) last.text += t; else word.segs.push({ type: 'lit', text: t, q });
    };
    const end = () => { if (word) { toks.push({ t: 'word', segs: word.segs }); word = null; } };
    const readDollar = (q) => {
      // src[i] === '$'
      const c1 = src[i + 1];
      if (c1 === '(') { const j = findCloseParen(src, i + 2); ensure(); word.segs.push({ type: 'sub', src: src.slice(i + 2, j), q }); i = j + 1; return; }
      if (c1 === '{') { const j = src.indexOf('}', i + 2); if (j < 0) throw new ShellSyntaxError('bad substitution'); ensure(); word.segs.push({ type: 'var', name: src.slice(i + 2, j), q }); i = j + 1; return; }
      const m = /^[A-Za-z_][A-Za-z0-9_]*|^[?$#0-9]/.exec(src.slice(i + 1));
      if (m) { ensure(); word.segs.push({ type: 'var', name: m[0], q }); i += 1 + m[0].length; return; }
      lit('$', q); i++;
    };
    const flushHeredocs = () => {
      while (pendingHeredocs.length) {
        const h = pendingHeredocs.shift();
        const body = [];
        while (i < n) {
          let j = src.indexOf('\n', i); if (j < 0) j = n;
          const line = src.slice(i, j); i = j + 1;
          if ((h.strip ? line.replace(/^\t+/, '') : line) === h.delim) { h.tok.closed = true; break; }
          body.push(h.strip ? line.replace(/^\t+/, '') : line);
        }
        h.tok.body = body.length ? body.join('\n') + '\n' : '';
      }
    };
    while (i < n) {
      const c = src[i];
      if (c === '\\' && src[i + 1] === '\n') { i += 2; continue; }
      if (c === '\\' && src[i + 1] === '\r' && src[i + 2] === '\n') { i += 3; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { end(); i++; continue; }
      if (c === '\n') { end(); toks.push({ t: 'op', v: ';' }); i++; flushHeredocs(); continue; }
      if (c === '#' && !word) { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === "'") {
        const j = src.indexOf("'", i + 1);
        if (j < 0) throw new ShellSyntaxError("unexpected EOF while looking for matching `''");
        lit(src.slice(i + 1, j), true); i = j + 1; continue;
      }
      if (c === '"') {
        ensure(); lit('', true); i++;
        while (i < n && src[i] !== '"') {
          if (src[i] === '\\' && /["\\$`\n]/.test(src[i + 1])) { if (src[i + 1] !== '\n') lit(src[i + 1], true); i += 2; continue; }
          if (src[i] === '$') { readDollar(true); continue; }
          lit(src[i], true); i++;
        }
        if (i >= n) throw new ShellSyntaxError('unexpected EOF while looking for matching `"\'');
        i++; continue;
      }
      if (c === '\\') { lit(src[i + 1] || '', true); i += 2; continue; }
      if (c === '$') { readDollar(false); continue; }
      if (c === '`') { const j = src.indexOf('`', i + 1); if (j < 0) throw new ShellSyntaxError('unexpected EOF while looking for matching ``\''); ensure(); word.segs.push({ type: 'sub', src: src.slice(i + 1, j), q: false }); i = j + 1; continue; }
      const two = src.slice(i, i + 2);
      if (two === '&&' || two === '||' || two === '>>' || two === '&>') { end(); toks.push({ t: 'op', v: two }); i += 2; continue; }
      if (two === '<<') {
        end(); i += 2; let strip = false;
        if (src[i] === '-') { strip = true; i++; }
        while (src[i] === ' ') i++;
        let j = i; while (j < n && !/[\s;&|]/.test(src[j])) j++;
        const delim = src.slice(i, j).replace(/^['"]|['"]$/g, '');
        i = j;
        const tok = { t: 'heredoc', body: '', closed: false };
        toks.push(tok); pendingHeredocs.push({ delim, strip, tok });
        continue;
      }
      if (c === '>' || c === '<') {
        // 2>&1, 2>/dev/null, 1>x
        if (word && word.segs.length === 1 && word.segs[0].type === 'lit' && !word.segs[0].q && /^[12]$/.test(word.segs[0].text)) {
          const fd = word.segs[0].text; word = null;
          if (src.slice(i, i + 3) === '>&1' || src.slice(i, i + 3) === '>&2') { toks.push({ t: 'op', v: fd + src.slice(i, i + 3) }); i += 3; continue; }
          if (src[i + 1] === '>') { toks.push({ t: 'op', v: fd + '>>' }); i += 2; continue; }
          toks.push({ t: 'op', v: fd + c }); i++; continue;
        }
        end(); toks.push({ t: 'op', v: c }); i++; continue;
      }
      if (c === '|' || c === ';' || c === '&') { end(); toks.push({ t: 'op', v: c === '&' ? ';' : c }); i++; continue; }
      lit(c, false); i++;
    }
    end();
    flushHeredocs();
    return toks;
  }
  // AST: [{ pipeline: [cmd], op: '&&'|'||'|';' }]  cmd: { words, redirs: [{op, target}], heredoc }
  function shellParse(src) {
    const toks = shellLex(src);
    const list = []; let pipeline = []; let cmd = null;
    const newCmd = () => { cmd = { words: [], redirs: [], heredoc: null }; };
    const endCmd = () => {
      if (cmd && (cmd.words.length || cmd.redirs.length)) pipeline.push(cmd);
      else if (cmd && pipeline.length) throw new ShellSyntaxError('syntax error near unexpected token `|\'');
      cmd = null;
    };
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (!cmd) newCmd();
      if (t.t === 'word') { cmd.words.push(t.segs); continue; }
      if (t.t === 'heredoc') { cmd.heredoc = t.body; continue; }
      const v = t.v;
      if (v === '|') { if (!cmd.words.length) throw new ShellSyntaxError('syntax error near unexpected token `|\''); endCmd(); continue; }
      if (v === '&&' || v === '||' || v === ';') {
        endCmd();
        if (pipeline.length) { list.push({ pipeline, op: v }); pipeline = []; }
        else if (v !== ';') throw new ShellSyntaxError('syntax error near unexpected token `' + v + "'");
        continue;
      }
      // redirección
      const nx = toks[k + 1];
      if (/^[12]?>&[12]$/.test(v)) { cmd.redirs.push({ op: v.length === 3 ? '1' + v : v }); continue; }
      if (!nx || nx.t !== 'word') throw new ShellSyntaxError('syntax error near unexpected token `newline\'');
      cmd.redirs.push({ op: v, target: nx.segs }); k++;
    }
    endCmd();
    if (pipeline.length) list.push({ pipeline, op: ';' });
    return list;
  }
  function segsText(segs) { return segs.map((s) => (s.type === 'lit' ? s.text : s.type === 'var' ? '$' + s.name : '$(' + s.src + ')')).join(''); }

  /* ======================================================================
   * 4. Catálogo del «Docker Hub» simulado y sistemas de archivos base
   * ==================================================================== */
  const PATH_DEFAULT = 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';
  const BUSYBOX_BINS = 'sh ash ls cat echo env printenv pwd whoami id hostname ping nslookup wget touch mkdir rm rmdir ps uname date sleep head tail grep wc cp mv top df free getent sed awk chmod chown ln tar gzip find xargs true false test [ printf tee sort uniq cut tr vi kill which more less netstat ifconfig ip du basename dirname yes seq expr exit cd export set unset source . clear';
  const DEBIAN_BINS = 'sh dash bash ls cat echo env printenv pwd whoami id hostname getent touch mkdir rm rmdir uname date sleep head tail grep wc cp mv df sed awk chmod chown ln tar gzip find xargs true false test [ printf tee sort uniq cut tr kill which more du basename dirname yes seq expr apt-get apt dpkg useradd groupadd adduser addgroup su exit cd export set unset source . clear';
  const FAMILIES = {
    scratch: { bins: '', shell: null, pkg: null, osRelease: '' },
    alpine: {
      bins: BUSYBOX_BINS + ' apk adduser addgroup', shell: '/bin/sh', pkg: 'apk', prompt: '/ # ',
      osRelease: 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3\nPRETTY_NAME="Alpine Linux v3.20"\nHOME_URL="https://alpinelinux.org/"\nBUG_REPORT_URL="https://gitlab.alpinelinux.org/alpine/aports/-/issues"\n'
    },
    busybox: { bins: BUSYBOX_BINS + ' adduser addgroup', shell: '/bin/sh', pkg: null, prompt: '/ # ', osRelease: '' },
    debian: {
      bins: DEBIAN_BINS, shell: '/bin/sh', pkg: 'apt', prompt: 'root@{h}:{w}# ',
      osRelease: 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"\nVERSION_ID="12"\nVERSION="12 (bookworm)"\nVERSION_CODENAME=bookworm\nID=debian\nHOME_URL="https://www.debian.org/"\nSUPPORT_URL="https://www.debian.org/support"\nBUG_REPORT_URL="https://bugs.debian.org/"\n'
    },
    ubuntu: {
      bins: DEBIAN_BINS + ' ps top free', shell: '/bin/sh', pkg: 'apt', prompt: 'root@{h}:{w}# ',
      osRelease: 'PRETTY_NAME="Ubuntu 24.04.1 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nVERSION="24.04.1 LTS (Noble Numbat)"\nVERSION_CODENAME=noble\nID=ubuntu\nID_LIKE=debian\nHOME_URL="https://www.ubuntu.com/"\nSUPPORT_URL="https://help.ubuntu.com/"\nBUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"\nUBUNTU_CODENAME=noble\n'
    },
    oracle: {
      bins: DEBIAN_BINS.replace(' apt-get apt dpkg', '') + ' microdnf ps', shell: '/bin/sh', pkg: null, prompt: 'bash-5.1# ',
      osRelease: 'NAME="Oracle Linux Server"\nVERSION="9.5"\nID="ol"\nVERSION_ID="9.5"\nPRETTY_NAME="Oracle Linux Server 9.5"\n'
    }
  };
  const NGINX_INDEX = '<!DOCTYPE html>\n<html>\n<head>\n<title>Welcome to nginx!</title>\n<style>\nhtml { color-scheme: light dark; }\nbody { width: 35em; margin: 0 auto;\nfont-family: Tahoma, Verdana, Arial, sans-serif; }\n</style>\n</head>\n<body>\n<h1>Welcome to nginx!</h1>\n<p>If you see this page, the nginx web server is successfully installed and\nworking. Further configuration is required.</p>\n\n<p>For online documentation and support please refer to\n<a href="http://nginx.org/">nginx.org</a>.<br/>\nCommercial support is available at\n<a href="http://nginx.com/">nginx.com</a>.</p>\n\n<p><em>Thank you for using nginx.</em></p>\n</body>\n</html>\n';
  const NGINX_DEFAULT_CONF = 'server {\n    listen       80;\n    listen  [::]:80;\n    server_name  localhost;\n\n    location / {\n        root   /usr/share/nginx/html;\n        index  index.html index.htm;\n    }\n\n    error_page   500 502 503 504  /50x.html;\n    location = /50x.html {\n        root   /usr/share/nginx/html;\n    }\n}\n';
  const NGINX_CONF = '\nuser  nginx;\nworker_processes  auto;\n\nerror_log  /var/log/nginx/error.log notice;\npid        /var/run/nginx.pid;\n\n\nevents {\n    worker_connections  1024;\n}\n\n\nhttp {\n    include       /etc/nginx/mime.types;\n    default_type  application/octet-stream;\n\n    log_format  main  \'$remote_addr - $remote_user [$time_local] "$request" \'\n                      \'$status $body_bytes_sent "$http_referer" \'\n                      \'"$http_user_agent" "$http_x_forwarded_for"\';\n\n    access_log  /var/log/nginx/access.log  main;\n\n    sendfile        on;\n    keepalive_timeout  65;\n\n    include /etc/nginx/conf.d/*.conf;\n}\n';
  const HELLO_MSG = '\nHello from Docker!\nThis message shows that your installation appears to be working correctly.\n\nTo generate this message, Docker took the following steps:\n 1. The Docker client contacted the Docker daemon.\n 2. The Docker daemon pulled the "hello-world" image from the Docker Hub.\n    (amd64)\n 3. The Docker daemon created a new container from that image which runs the\n    executable that produces the output you are currently reading.\n 4. The Docker daemon streamed that output to the Docker client, which sent it\n    to your terminal.\n\nTo try something more ambitious, you can run an Ubuntu container with:\n $ docker run -it ubuntu bash\n\nShare images, automate workflows, and more with a free Docker ID:\n https://hub.docker.com/\n\nFor more examples and ideas, visit:\n https://docs.docker.com/get-started/\n\n';
  const GROCERY_MAIN = 'from flask import Flask, jsonify, render_template\nimport os\n\napp = Flask(__name__)\n\n@app.route("/")\ndef index():\n    return "<!doctype html><html><head><title>Grocery List</title></head><body><h1>Grocery List</h1><p>Lista de compras</p></body></html>"\n\n@app.route("/health")\ndef health():\n    return jsonify({"status": "ok"})\n';

  // Repositorios conocidos. tags: { tag: [tamañoBytes, antigüedadDías, familia?] }
  const HUB = {
    'hello-world': { kind: 'hello', family: 'scratch', cmd: ['/hello'], tags: { latest: [13256, 620], linux: [13256, 620] } },
    nginx: {
      kind: 'nginx', family: 'debian', entrypoint: ['/docker-entrypoint.sh'], cmd: ['nginx', '-g', 'daemon off;'], expose: ['80/tcp'], stopSignal: 'SIGQUIT',
      env: ['NGINX_VERSION=1.27.3', 'NJS_VERSION=0.8.7', 'PKG_RELEASE=1~bookworm'], bins: 'curl nginx', labels: { maintainer: 'NGINX Docker Maintainers <docker-maint@nginx.com>' },
      tags: { latest: [192000000, 40], '1.27': [192000000, 40], stable: [192000000, 40], alpine: [47900000, 40, 'alpine'], '1.27-alpine': [47900000, 40, 'alpine'], 'stable-alpine': [47900000, 40, 'alpine'], '1.25': [187000000, 400] }
    },
    httpd: {
      kind: 'httpd', family: 'debian', cmd: ['httpd-foreground'], expose: ['80/tcp'], stopSignal: 'SIGWINCH', workdir: '/usr/local/apache2',
      env: ['HTTPD_PREFIX=/usr/local/apache2', 'HTTPD_VERSION=2.4.62'], bins: 'httpd httpd-foreground apachectl',
      tags: { latest: [148000000, 60], '2.4': [148000000, 60], 'alpine': [62300000, 60, 'alpine'], '2.4-alpine': [62300000, 60, 'alpine'] }
    },
    alpine: { kind: 'os', family: 'alpine', cmd: ['/bin/sh'], tags: { latest: [7800000, 120], '3.20': [7800000, 120], '3.19': [7380000, 300], '3.18': [7330000, 500], '3.21': [7830000, 30] } },
    busybox: { kind: 'os', family: 'busybox', cmd: ['sh'], tags: { latest: [4270000, 300], '1.36': [4270000, 300], musl: [1450000, 300] } },
    ubuntu: { kind: 'os', family: 'ubuntu', cmd: ['/bin/bash'], labels: { 'org.opencontainers.image.ref.name': 'ubuntu', 'org.opencontainers.image.version': '24.04' }, tags: { latest: [78100000, 50], '24.04': [78100000, 50], noble: [78100000, 50], '22.04': [77900000, 50], jammy: [77900000, 50] } },
    debian: { kind: 'os', family: 'debian', cmd: ['bash'], tags: { latest: [117000000, 45], bookworm: [117000000, 45], 'bookworm-slim': [74800000, 45], '12': [117000000, 45] } },
    node: {
      kind: 'node', family: 'debian', entrypoint: ['docker-entrypoint.sh'], cmd: ['node'], env: ['NODE_VERSION=20.18.1', 'YARN_VERSION=1.22.22'], bins: 'node npm npx yarn curl wget git',
      tags: { '20-alpine': [133000000, 30, 'alpine'], '20': [1100000000, 30], '20-slim': [200000000, 30], '22-alpine': [155000000, 30, 'alpine'], '22': [1120000000, 30], '18-alpine': [127000000, 200, 'alpine'], '18': [1090000000, 200], latest: [1120000000, 30], alpine: [155000000, 30, 'alpine'], lts: [1100000000, 30] }
    },
    python: {
      kind: 'python', family: 'debian', cmd: ['python3'], env: ['LANG=C.UTF-8', 'GPG_KEY=7169605F62C751356D054A26A821E680E5FA6305', 'PYTHON_VERSION=3.12.8', 'PYTHON_SHA256=c909157bb25ec114e5869124cc2a9c4a4d4c1e957ca4ff553f1edc692101154e'], bins: 'python python3 pip pip3',
      tags: { '3.12-slim': [124000000, 25], '3.12': [1020000000, 25], '3.12-alpine': [57600000, 25, 'alpine'], '3.11-slim': [130000000, 25], '3.11': [1010000000, 25], '3.11-alpine': [56000000, 25, 'alpine'], '3.11.9-slim-bookworm': [130000000, 200], '3.13-slim': [121000000, 25], latest: [1020000000, 25], slim: [124000000, 25], alpine: [57600000, 25, 'alpine'] }
    },
    golang: { kind: 'os', family: 'alpine', env: ['GOLANG_VERSION=1.21.13', 'GOTOOLCHAIN=local', 'GOPATH=/go'], workdir: '/go', bins: 'go gofmt', cmd: ['/bin/sh'], tags: { '1.21-alpine': [229000000, 150], '1.22-alpine': [244000000, 90], '1.23-alpine': [251000000, 30], '1.23': [838000000, 30, 'debian'] } },
    postgres: {
      kind: 'postgres', family: 'debian', entrypoint: ['docker-entrypoint.sh'], cmd: ['postgres'], expose: ['5432/tcp'], stopSignal: 'SIGINT', volumes: ['/var/lib/postgresql/data'],
      env: ['GOSU_VERSION=1.17', 'LANG=en_US.utf8', 'PG_MAJOR=16', 'PG_VERSION=16.6-1.pgdg120+1', 'PGDATA=/var/lib/postgresql/data'], bins: 'psql pg_isready postgres pg_dump gosu',
      tags: { '16': [435000000, 35], '16-alpine': [271000000, 35, 'alpine'], '17': [435000000, 35], '17.5': [438000000, 20], '17-alpine': [278000000, 35, 'alpine'], '15': [425000000, 60], latest: [435000000, 35], alpine: [278000000, 35, 'alpine'] }
    },
    mysql: {
      kind: 'mysql', family: 'oracle', entrypoint: ['docker-entrypoint.sh'], cmd: ['mysqld'], expose: ['3306/tcp', '33060/tcp'], volumes: ['/var/lib/mysql'],
      env: ['GOSU_VERSION=1.17', 'MYSQL_MAJOR=8.4', 'MYSQL_VERSION=8.4.3-1.el9', 'MYSQL_SHELL_VERSION=8.4.3-1.el9'], bins: 'mysql mysqladmin mysqld mysqldump',
      tags: { '8': [590000000, 40], '8.0': [573000000, 40], '8.4': [590000000, 40], latest: [590000000, 40] }
    },
    redis: {
      kind: 'redis', family: 'debian', entrypoint: ['docker-entrypoint.sh'], cmd: ['redis-server'], expose: ['6379/tcp'], volumes: ['/data'], workdir: '/data',
      env: ['GOSU_VERSION=1.17', 'REDIS_VERSION=7.4.1'], bins: 'redis-cli redis-server gosu',
      tags: { latest: [117000000, 45], '7': [117000000, 45], '7.4': [117000000, 45], alpine: [41200000, 45, 'alpine'], '7-alpine': [41200000, 45, 'alpine'] }
    },
    mongo: {
      kind: 'mongo', family: 'ubuntu', entrypoint: ['docker-entrypoint.sh'], cmd: ['mongod'], expose: ['27017/tcp'], volumes: ['/data/configdb', '/data/db'],
      env: ['GOSU_VERSION=1.17', 'MONGO_MAJOR=7.0', 'MONGO_VERSION=7.0.16'], bins: 'mongosh mongod',
      tags: { latest: [855000000, 30], '7': [855000000, 30], '7.0': [855000000, 30], '8': [897000000, 30] }
    },
    adminer: {
      kind: 'adminer', family: 'alpine', entrypoint: ['entrypoint.sh', 'docker-php-entrypoint'], cmd: ['php', '-S', '[::]:8080', '-t', '/var/www/html'], expose: ['8080/tcp'], user: 'adminer', workdir: '/var/www/html',
      env: ['PHP_VERSION=8.3.14', 'ADMINER_VERSION=4.8.1'], bins: 'php',
      tags: { latest: [118000000, 90], '4': [118000000, 90], standalone: [118000000, 90] }
    },
    'jpadillaa/grocerylistapp': {
      kind: 'python', family: 'debian', cmd: ['sh', '-c', 'gunicorn --bind 0.0.0.0:${PORT} "app.main:app"'], expose: ['8080/tcp'], workdir: '/app', volumes: [],
      env: ['LANG=C.UTF-8', 'PYTHON_VERSION=3.11.11', 'PORT=8080', 'DATA_DIR=/data', 'DB_PATH=/data/shop.db', 'FLASK_CONFIG=app.config.Config'], bins: 'python python3 pip pip3 gunicorn flask',
      files: { '/app/app/__init__.py': '', '/app/app/main.py': GROCERY_MAIN, '/app/requirements.txt': 'flask==3.0.3\ngunicorn==23.0.0\n' }, pip: ['flask', 'gunicorn'],
      tags: { latest: [186000000, 340], '1.0.0': [186000000, 340] }
    }
  };
  const STDLIB_PY = 'os sys json time math random re datetime socket http urllib sqlite3 subprocess pathlib collections itertools functools typing logging threading argparse string csv io hashlib base64 uuid'.split(' ');
  const THIRD_PY = { flask: 'flask', fastapi: 'fastapi', django: 'django', requests: 'requests', numpy: 'numpy', pandas: 'pandas', psycopg2: 'psycopg2-binary', redis: 'redis', sqlalchemy: 'sqlalchemy', uvicorn: 'uvicorn', gunicorn: 'gunicorn', pymongo: 'pymongo', mysql: 'mysql-connector-python', dotenv: 'python-dotenv' };

  function baseFs(family, kind, spec) {
    const files = {}; const dirs = {};
    const d = (p) => { dirs[p] = true; };
    if (family !== 'scratch') {
      ['/bin', '/dev', '/etc', '/home', '/lib', '/media', '/mnt', '/opt', '/proc', '/root', '/run', '/sbin', '/srv', '/sys', '/tmp', '/usr', '/usr/bin', '/usr/local', '/usr/local/bin', '/usr/share', '/var', '/var/log', '/var/lib'].forEach(d);
      if (FAMILIES[family].osRelease) files['/etc/os-release'] = FAMILIES[family].osRelease;
      files['/etc/passwd'] = 'root:x:0:0:root:/root:' + (family === 'alpine' || family === 'busybox' ? '/bin/sh' : '/bin/bash') + '\nnobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin\n';
      files['/etc/group'] = 'root:x:0:\nnogroup:x:65534:\n';
      files['/etc/hosts'] = '127.0.0.1\tlocalhost\n::1\tlocalhost ip6-localhost ip6-loopback\n';
    } else files['/hello'] = '\u007fELF (binario estático)';
    if (kind === 'nginx') {
      files['/usr/share/nginx/html/index.html'] = NGINX_INDEX;
      files['/usr/share/nginx/html/50x.html'] = '<!DOCTYPE html>\n<html>\n<head>\n<title>Error</title>\n</head>\n<body>\n<h1>An error occurred.</h1>\n</body>\n</html>\n';
      files['/etc/nginx/nginx.conf'] = NGINX_CONF;
      files['/etc/nginx/conf.d/default.conf'] = NGINX_DEFAULT_CONF;
      files['/docker-entrypoint.sh'] = '#!/bin/sh\n# vim:sw=4:ts=4:et\nset -e\n';
      files['/etc/passwd'] += 'nginx:x:101:101:nginx user:/nonexistent:/bin/false\n';
      d('/var/cache/nginx'); d('/docker-entrypoint.d');
    }
    if (kind === 'httpd') {
      files['/usr/local/apache2/htdocs/index.html'] = '<html><body><h1>It works!</h1></body></html>\n';
      files['/usr/local/apache2/conf/httpd.conf'] = 'ServerRoot "/usr/local/apache2"\nListen 80\nDocumentRoot "/usr/local/apache2/htdocs"\n';
      d('/usr/local/apache2/logs');
    }
    if (kind === 'postgres') { d('/var/lib/postgresql/data'); d('/docker-entrypoint-initdb.d'); files['/etc/passwd'] += 'postgres:x:999:999::/var/lib/postgresql:/bin/bash\n'; }
    if (kind === 'mysql') { d('/var/lib/mysql'); files['/etc/passwd'] += 'mysql:x:999:999::/var/lib/mysql:/bin/bash\n'; }
    if (kind === 'redis') { d('/data'); files['/etc/passwd'] += 'redis:x:999:999::/home/redis:/usr/sbin/nologin\n'; }
    if (kind === 'node') { files['/etc/passwd'] += 'node:x:1000:1000::/home/node:/bin/sh\n'; files['/etc/group'] += 'node:x:1000:\n'; d('/home/node'); }
    if (kind === 'mongo') { d('/data/db'); d('/data/configdb'); }
    if (kind === 'adminer') { files['/var/www/html/index.php'] = '<?php\n'; files['/etc/passwd'] += 'adminer:x:1000:1000::/home/adminer:/bin/sh\n'; }
    if (spec && spec.workdir) d(spec.workdir);
    if (spec && spec.files) Object.assign(files, spec.files);
    return { files, dirs };
  }

  function parseRef(ref) {
    // -> { registry, repo (sin library/), tag, digest, full }
    let s = String(ref).trim(); let digest = null;
    const at = s.indexOf('@'); if (at >= 0) { digest = s.slice(at + 1); s = s.slice(0, at); }
    let tag = null;
    const lastSlash = s.lastIndexOf('/'); const colon = s.lastIndexOf(':');
    if (colon > lastSlash) { tag = s.slice(colon + 1); s = s.slice(0, colon); }
    let registry = 'docker.io';
    const first = s.split('/')[0];
    if (s.includes('/') && (first.includes('.') || first.includes(':') || first === 'localhost')) { registry = first; s = s.slice(first.length + 1); }
    if (registry === 'docker.io' && s.startsWith('library/')) s = s.slice(8);
    const valid = /^[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*(?:\/[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*)*$/.test(s) && (!tag || /^[\w][\w.-]{0,127}$/.test(tag));
    const outTag = tag || (digest ? null : 'latest');
    const name = (registry === 'docker.io' ? '' : registry + '/') + s;
    return { registry, repo: s, tag: outTag, digest, name, full: name + (outTag ? ':' + outTag : '') + (digest ? '@' + digest : ''), valid, explicitTag: !!tag, original: String(ref) };
  }
  function hubSpec(repo) { return HUB[repo] || null; }

  /* ======================================================================
   * 5. Linter de Dockerfile
   * ==================================================================== */
  const DF_OPS = ['FROM', 'RUN', 'CMD', 'LABEL', 'MAINTAINER', 'EXPOSE', 'ENV', 'ADD', 'COPY', 'ENTRYPOINT', 'VOLUME', 'USER', 'WORKDIR', 'ARG', 'ONBUILD', 'STOPSIGNAL', 'HEALTHCHECK', 'SHELL'];
  function editDistance(a, b) {
    const m = a.length, n = b.length; const dp = [];
    for (let i = 0; i <= m; i++) { dp[i] = [i]; for (let j = 1; j <= n; j++) dp[i][j] = i === 0 ? j : 0; }
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[m][n];
  }
  function splitArgsShell(s) {
    // separa respetando comillas simples/dobles (para ENV, LABEL, COPY…)
    const out = []; let cur = ''; let q = null; let has = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]; else cur += c; continue; }
      if (c === '"' || c === "'") { q = c; has = true; continue; }
      if (c === '\\' && i + 1 < s.length) { cur += s[++i]; has = true; continue; }
      if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ''; has = false; continue; }
      cur += c; has = true;
    }
    if (cur || has) out.push(cur);
    return out;
  }
  function parseKeyValues(args, op) {
    // ENV/LABEL/ARG:  k=v k2="v 2"  |  ENV k v (forma antigua)
    const toks = splitArgsShell(args);
    if (!toks.length) return [];
    if (op !== 'ARG' && !toks[0].includes('=')) {
      const m = /^\s*(\S+)\s+([\s\S]*)$/.exec(args);
      return m ? [[m[1], m[2].trim().replace(/^"(.*)"$/, '$1')]] : [[toks[0], null]];
    }
    return toks.map((t) => { const i = t.indexOf('='); return i < 0 ? [t, null] : [t.slice(0, i), t.slice(i + 1)]; });
  }
  function parseDockerfile(text) {
    const src = String(text == null ? '' : text).replace(/\r\n/g, '\n');
    const rawLines = src.split('\n');
    const instrs = []; const errors = [];
    let i = 0;
    while (i < rawLines.length) {
      let line = rawLines[i];
      const startLine = i + 1;
      if (/^\s*(#.*)?$/.test(line)) { i++; continue; }
      let full = '';
      let cur = line;
      while (true) {
        const m = /\\\s*$/.exec(cur);
        if (m && i + 1 < rawLines.length) {
          full += cur.slice(0, m.index) + ' ';
          i++;
          while (i < rawLines.length && /^\s*#/.test(rawLines[i])) i++;
          if (i >= rawLines.length) break;
          cur = rawLines[i];
          if (/^\s*$/.test(cur)) { break; }
        } else { full += cur.replace(/\\\s*$/, ''); break; }
      }
      i++;
      const mm = /^\s*(\S+)\s*([\s\S]*)$/.exec(full);
      if (!mm) continue;
      const word = mm[1];
      const op = word.toUpperCase();
      let args = mm[2].trim();
      const ins = { op, args, line: startLine, endLine: i, original: full.trim(), keyword: word, flags: {}, json: null };
      // flags --x=y
      if (op === 'COPY' || op === 'ADD' || op === 'FROM' || op === 'RUN' || op === 'HEALTHCHECK') {
        while (true) {
          const fm = /^--([a-z-]+)(?:=(\S*))?\s*/.exec(args);
          if (!fm) break;
          ins.flags[fm[1]] = fm[2] == null ? true : fm[2];
          args = args.slice(fm[0].length);
        }
        ins.args = args;
      }
      if (/^\[/.test(args) && ['CMD', 'ENTRYPOINT', 'RUN', 'SHELL', 'COPY', 'ADD', 'VOLUME'].includes(op)) {
        try { const j = JSON.parse(args); if (Array.isArray(j) && j.every((x) => typeof x === 'string')) ins.json = j; } catch (e) { /* forma shell */ }
      }
      if (!DF_OPS.includes(op)) {
        let best = null, bd = 99;
        for (const k of DF_OPS) { const dd = editDistance(op, k); if (dd < bd) { bd = dd; best = k; } }
        errors.push({ line: startLine, msg: 'dockerfile parse error on line ' + startLine + ': unknown instruction: ' + word + (bd <= 2 ? ' (did you mean ' + best.toLowerCase() + '?)' : '') });
        ins.unknown = true;
      }
      instrs.push(ins);
    }
    return { instrs, errors };
  }
  function lintDockerfile(text) {
    const { instrs, errors } = parseDockerfile(text);
    const warnings = [];
    const stages = [];
    const warn = (line, code, msg) => warnings.push({ line, code, msg });
    const err = (line, msg) => errors.push({ line, msg });
    if (!instrs.length) { err(1, 'the Dockerfile cannot be empty'); return { stages, errors, warnings }; }
    // casing
    const upper = instrs.filter((x) => !x.unknown && x.keyword === x.keyword.toUpperCase()).length;
    const lowerN = instrs.filter((x) => !x.unknown && x.keyword === x.keyword.toLowerCase()).length;
    const majUpper = upper >= lowerN;
    instrs.forEach((x) => {
      if (x.unknown) return;
      if (majUpper && x.keyword !== x.keyword.toUpperCase()) warn(x.line, 'ConsistentInstructionCasing', "Command '" + x.keyword + "' should match the case of the command majority (uppercase)");
      if (!majUpper && x.keyword !== x.keyword.toLowerCase()) warn(x.line, 'ConsistentInstructionCasing', "Command '" + x.keyword + "' should match the case of the command majority (lowercase)");
    });
    let stage = null; const globalArgs = {};
    const names = {};
    for (const ins of instrs) {
      if (ins.unknown) continue;
      const a = ins.args;
      if (ins.op === 'ARG' && !stage) { parseKeyValues(a, 'ARG').forEach(([k, v]) => { globalArgs[k] = v; }); continue; }
      if (ins.op === 'FROM') {
        const parts = splitArgsShell(a);
        if (!(parts.length === 1 || (parts.length === 3 && parts[1].toLowerCase() === 'as'))) { err(ins.line, 'FROM requires either one or three arguments'); continue; }
        const from = parts[0].replace(/\$\{?(\w+)\}?/g, (m, k) => (globalArgs[k] != null ? globalArgs[k] : ''));
        const name = parts[2] || null;
        if (name) {
          if (name !== name.toLowerCase()) warn(ins.line, 'StageNameCasing', "Stage name '" + name + "' should be lowercase");
          if ((parts[1] === 'AS' || parts[1] === 'as') && ((parts[1] === 'AS') !== (ins.keyword === 'FROM'))) warn(ins.line, 'FromAsCasing', "'" + parts[1] + "' and '" + ins.keyword + "' keywords' casing do not match");
          if (names[name.toLowerCase()] != null) err(ins.line, 'duplicate stage name "' + name + '"');
          names[name.toLowerCase()] = stages.length;
        }
        stage = { from, name, line: ins.line, instructions: [], platform: ins.flags.platform || null };
        stages.push(stage);
        const isStageRef = names[from.toLowerCase()] != null && names[from.toLowerCase()] < stages.length - 1;
        if (from !== 'scratch' && !isStageRef) {
          const r = parseRef(from);
          if (!r.valid) err(ins.line, 'invalid reference format: repository name (' + from + ') must be lowercase');
          else if (!r.explicitTag && !r.digest) warn(ins.line, 'UntaggedImage', 'Always tag the version of an image explicitly (' + from + ')');
          else if (r.tag === 'latest') warn(ins.line, 'LatestTag', 'Using latest is prone to errors if the image will ever update. Pin the version explicitly to a release tag (' + from + ')');
        }
        continue;
      }
      if (!stage) { err(ins.line, 'no build stage in current context'); continue; }
      stage.instructions.push({ op: ins.op, args: ins.args, line: ins.line, json: ins.json, flags: ins.flags, original: ins.original });
      switch (ins.op) {
        case 'RUN': if (!a) err(ins.line, 'RUN requires at least one argument'); break;
        case 'CMD': case 'ENTRYPOINT':
          if (!a) err(ins.line, ins.op + ' requires at least one argument');
          else if (!ins.json) warn(ins.line, 'JSONArgsRecommended', 'JSON arguments recommended for ' + ins.op + ' to prevent unintended behavior related to OS signals');
          break;
        case 'COPY': case 'ADD': {
          const parts = ins.json || splitArgsShell(a);
          if (parts.length < 2) err(ins.line, ins.op + ' requires at least two arguments, but only one was provided. Destination could not be determined.');
          if (ins.flags.from && ins.flags.from !== true) {
            const f = String(ins.flags.from);
            const idx = /^\d+$/.test(f) ? Number(f) : null;
            const okStage = idx != null ? idx < stages.length - 1 : names[f.toLowerCase()] != null && names[f.toLowerCase()] < stages.length - 1;
            if (!okStage && !(hubSpec(parseRef(f).repo)) && !/[:/]/.test(f)) err(ins.line, 'invalid from flag value ' + f + ': stage or image "' + f + '" not found');
            if (idx != null && idx >= stages.length - 1) err(ins.line, 'invalid from flag value ' + f + ': refers to current build stage');
          }
          if (ins.op === 'ADD' && !parts.slice(0, -1).some((p) => /^https?:\/\//.test(p) || /\.(tar|tgz|tar\.gz|tar\.xz)$/.test(p))) warn(ins.line, 'DL3020', 'Use COPY instead of ADD for files and folders');
          break;
        }
        case 'WORKDIR':
          if (!a || splitArgsShell(a).length !== 1) err(ins.line, 'WORKDIR requires exactly one argument');
          else if (!a.startsWith('/') && !a.startsWith('$')) warn(ins.line, 'WorkdirRelativePath', 'Relative workdir "' + a + '" can have unexpected results if the base image changes');
          break;
        case 'USER': if (!a || splitArgsShell(a).length !== 1) err(ins.line, 'USER requires exactly one argument'); break;
        case 'EXPOSE':
          if (!a) err(ins.line, 'EXPOSE requires at least one argument');
          for (const p of splitArgsShell(a)) {
            const m = /^(\d+)(?:-(\d+))?(?:\/(tcp|udp|sctp))?$/i.exec(p);
            if (p.startsWith('$')) continue;
            if (!m || Number(m[1]) < 1 || Number(m[1]) > 65535) err(ins.line, 'invalid containerPort: ' + p.replace(/\/.*$/, ''));
          }
          break;
        case 'ENV': case 'ARG': case 'LABEL': {
          if (!a) { err(ins.line, ins.op + (ins.op === 'ENV' ? ' must have two arguments' : ' requires at least one argument')); break; }
          const kvs = parseKeyValues(a, ins.op);
          if (ins.op === 'ENV' && kvs.some(([k, v]) => v == null)) err(ins.line, 'ENV must have two arguments');
          if (ins.op !== 'LABEL') for (const [k] of kvs) {
            if (/(PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CREDENTIAL|AUTH)/i.test(k)) warn(ins.line, 'SecretsUsedInArgOrEnv', 'Do not use ARG or ENV instructions for sensitive data (' + ins.op + ' "' + k + '")');
          }
          break;
        }
        case 'MAINTAINER': warn(ins.line, 'MaintainerDeprecated', 'Maintainer instruction is deprecated in favor of using label'); break;
        case 'HEALTHCHECK': if (!a) err(ins.line, 'HEALTHCHECK requires at least one argument'); break;
        default: break;
      }
    }
    if (!stages.length && !errors.length) err(1, 'no build stage in current context');
    // Reglas por etapa
    stages.forEach((st, si) => {
      const counts = {};
      st.instructions.forEach((x) => { counts[x.op] = (counts[x.op] || []).concat(x.line); });
      ['CMD', 'ENTRYPOINT', 'HEALTHCHECK'].forEach((op) => {
        if (counts[op] && counts[op].length > 1) counts[op].slice(0, -1).forEach((ln) => warn(ln, 'MultipleInstructionsDisallowed', 'Multiple ' + op + ' instructions should not be used in the same stage because only the last one will be used'));
      });
      // orden de caché: COPY . antes de instalar dependencias
      let copyAll = null;
      for (const x of st.instructions) {
        if ((x.op === 'COPY' || x.op === 'ADD') && !x.flags.from) {
          const parts = x.json || splitArgsShell(x.args);
          if (parts.slice(0, -1).some((p) => p === '.' || p === './' || p === '*' || p === './*')) copyAll = copyAll || x;
        }
        if (x.op === 'RUN' && copyAll && /(pip3?\s+install|npm\s+(install|ci|i)\b|yarn(\s+install)?\s*($|&&)|pnpm\s+install|bundle\s+install|go\s+mod\s+download|composer\s+install|poetry\s+install|mvn\s+.*(package|install|dependency))/.test(x.args)) {
          warn(copyAll.line, 'CacheOrder', 'COPY of the whole build context before installing dependencies (line ' + x.line + ') invalidates the dependency cache on every code change; copy the dependency manifest (requirements.txt, package*.json…) first');
          copyAll = null;
        }
        if (x.op === 'RUN' && /apt-get\s+(-\S+\s+)*install/.test(x.args) && !/rm\s+-rf\s+\/var\/lib\/apt\/lists/.test(x.args)) warn(x.line, 'DL3009', 'Delete the apt-get lists after installing something (rm -rf /var/lib/apt/lists/*)');
        if (x.op === 'RUN' && /pip3?\s+install/.test(x.args) && !/--no-cache-dir/.test(x.args)) warn(x.line, 'DL3042', 'Avoid use of cache directory with pip. Use `pip install --no-cache-dir <package>`');
      }
      if (si === stages.length - 1) {
        const users = st.instructions.filter((x) => x.op === 'USER');
        if (!users.length) warn(st.line, 'RootUser', 'No USER instruction in the final stage: the container will run as root. Create an unprivileged user and switch to it with USER');
        else if (/^(root|0)(:.*)?$/.test(users[users.length - 1].args.trim())) warn(users[users.length - 1].line, 'RootUser', 'Last USER should not be root');
      }
    });
    errors.sort((x, y) => x.line - y.line);
    warnings.sort((x, y) => x.line - y.line);
    return { stages, errors, warnings };
  }

  /* ======================================================================
   * 6. Compose: interpolación, validación y normalización
   * ==================================================================== */
  function interpolateString(s, env, warnings, errors, path) {
    return String(s).replace(/\$\$|\$\{([^}]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (m, braced, bare) => {
      if (m === '$$') return '$';
      const expr = braced != null ? braced : bare;
      const mm = /^([A-Za-z_][A-Za-z0-9_]*)(?:(:?)([-?+])([\s\S]*))?$/.exec(expr);
      if (!mm) { errors.push({ path, msg: 'invalid interpolation format for ' + path + ': "' + m + '"; you may need to escape any $ with another $' }); return ''; }
      const [, name, colon, op, arg] = mm;
      const has = Object.prototype.hasOwnProperty.call(env, name);
      const val = has ? env[name] : undefined;
      const empty = !has || (colon && val === '');
      if (op === '-') return empty ? arg : val;
      if (op === '?') { if (empty) { errors.push({ path, msg: 'required variable ' + name + ' is missing a value' + (arg ? ': ' + arg : '') }); return ''; } return val; }
      if (op === '+') return empty ? '' : arg;
      if (!has) { if (!warnings.some((w) => w.var === name)) warnings.push({ var: name, msg: 'The "' + name + '" variable is not set. Defaulting to a blank string.' }); return ''; }
      return val;
    });
  }
  function interpolateDeep(v, env, warnings, errors, path) {
    if (typeof v === 'string') return interpolateString(v, env, warnings, errors, path);
    if (Array.isArray(v)) return v.map((x, i) => interpolateDeep(x, env, warnings, errors, path + '[' + i + ']'));
    if (v && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        o[k] = interpolateDeep(v[k], env, warnings, errors, path ? path + '.' + k : k);
      }
      return o;
    }
    return v;
  }
  const SERVICE_KEYS = 'annotations attach build blkio_config cap_add cap_drop cgroup cgroup_parent command configs container_name cpu_count cpu_percent cpu_shares cpu_quota cpu_period cpu_rt_period cpu_rt_runtime cpus cpuset deploy depends_on develop device_cgroup_rules devices dns dns_opt dns_search domainname entrypoint env_file environment expose extends external_links extra_hosts gpus group_add healthcheck hostname image init ipc isolation labels links logging mac_address mem_limit mem_reservation mem_swappiness memswap_limit network_mode networks oom_kill_disable oom_score_adj pid pids_limit platform ports privileged profiles pull_policy read_only restart runtime scale secrets security_opt shm_size stdin_open stop_grace_period stop_signal storage_opt sysctls tmpfs tty ulimits user userns_mode uts volumes volumes_from working_dir'.split(' ');
  const TOP_KEYS = ['version', 'name', 'services', 'networks', 'volumes', 'configs', 'secrets', 'include'];
  function parsePortSpec(spec) {
    // -> { ok, error, hostIp, published, target, protocol }
    if (typeof spec === 'number') spec = String(spec);
    if (spec && typeof spec === 'object') {
      const t = Number(spec.target);
      if (!Number.isInteger(t) || t < 1 || t > 65535) return { ok: false, error: 'invalid containerPort: ' + spec.target };
      const p = spec.published != null ? String(spec.published) : '';
      if (p && !/^\d+(-\d+)?$/.test(p)) return { ok: false, error: 'invalid hostPort: ' + p };
      return { ok: true, hostIp: spec.host_ip || '', published: p, target: t, protocol: spec.protocol || 'tcp' };
    }
    let s = String(spec).trim(); let protocol = 'tcp';
    const sl = s.lastIndexOf('/');
    if (sl >= 0) { protocol = s.slice(sl + 1).toLowerCase(); s = s.slice(0, sl); if (!/^(tcp|udp|sctp)$/.test(protocol)) return { ok: false, error: 'invalid proto: ' + protocol }; }
    let parts;
    const v6 = /^\[([^\]]+)\]:(.*)$/.exec(s);
    if (v6) parts = [v6[1]].concat(v6[2].split(':')); else parts = s.split(':');
    if (parts.length > 3) return { ok: false, error: 'invalid port format: ' + spec };
    const target = parts[parts.length - 1];
    const host = parts.length >= 2 ? parts[parts.length - 2] : '';
    const ip = parts.length === 3 ? parts[0] : '';
    const okPort = (p) => /^\d+(-\d+)?$/.test(p) && p.split('-').every((x) => Number(x) >= 1 && Number(x) <= 65535);
    if (!okPort(target)) return { ok: false, error: 'invalid containerPort: ' + target };
    if (host !== '' && !okPort(host)) return { ok: false, error: 'invalid hostPort: ' + host };
    if (ip && !/^[\d.]+$|^[0-9a-f:]+$/i.test(ip)) return { ok: false, error: 'invalid IP address: ' + ip };
    return { ok: true, hostIp: ip, published: host, target: Number(target.split('-')[0]), protocol };
  }
  function parseVolumeSpec(spec) {
    // -> { type, source, target, readOnly } | { error }
    if (spec && typeof spec === 'object') {
      const type = spec.type || 'volume';
      if (!spec.target) return { error: 'invalid mount config: missing target' };
      return { type, source: spec.source || '', target: spec.target, readOnly: !!spec.read_only };
    }
    const s = String(spec);
    const parts = s.split(':');
    if (parts.length === 1) return { type: 'volume', source: '', target: parts[0], readOnly: false };
    if (parts.length > 3) return { error: 'invalid volume specification: \'' + s + '\'' };
    const [src, dst, mode] = parts;
    if (!dst || !dst.startsWith('/')) return { error: 'invalid volume specification: \'' + s + '\'' };
    if (mode && !/^(ro|rw|z|Z|ro,z|ro,Z|rw,z|rw,Z|nocopy|cached|delegated|consistent)$/.test(mode)) return { error: 'invalid mode: ' + mode };
    const bind = /^[./~]/.test(src) || src.includes('/') || src.startsWith('$');
    return { type: bind ? 'bind' : 'volume', source: src, target: dst, readOnly: /\bro\b/.test(mode || '') };
  }
  function durationOk(d) { return typeof d === 'number' || /^(\d+(\.\d+)?(ns|us|µs|ms|s|m|h))+$/.test(String(d)); }
  function parseCompose(text, opts) {
    opts = opts || {};
    const errors = []; const warnings = [];
    const Y = yamlLib();
    if (!Y) return { ok: false, data: null, errors: [{ msg: 'js-yaml no está disponible (window.jsyaml)' }], warnings };
    let raw;
    try { raw = Y.load(String(text == null ? '' : text)); } catch (e) {
      const line = e.mark ? e.mark.line + 1 : null;
      return { ok: false, data: null, errors: [{ line, msg: 'yaml: line ' + (line || '?') + ': ' + (e.reason || e.message) }], warnings };
    }
    if (raw == null) return { ok: false, data: null, errors: [{ msg: 'empty compose file' }], warnings };
    if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, data: null, errors: [{ msg: 'Top-level object must be a mapping' }], warnings };
    const data = interpolateDeep(raw, opts.env || {}, warnings, errors, '');
    for (const k of Object.keys(data)) if (!TOP_KEYS.includes(k) && !k.startsWith('x-')) errors.push({ path: k, msg: "(root) additional properties '" + k + "' not allowed" });
    if ('version' in data) warnings.push({ msg: 'the attribute `version` is obsolete, it will be ignored, please remove it to avoid potential confusion' });
    const services = data.services;
    if (services == null) errors.push({ path: 'services', msg: 'no service defined: the compose file must declare at least one service under "services"' });
    else if (typeof services !== 'object' || Array.isArray(services)) errors.push({ path: 'services', msg: 'services must be a mapping' });
    const topVols = data.volumes && typeof data.volumes === 'object' ? data.volumes : {};
    const topNets = data.networks && typeof data.networks === 'object' ? data.networks : {};
    if (data.volumes != null && (typeof data.volumes !== 'object' || Array.isArray(data.volumes))) errors.push({ path: 'volumes', msg: 'volumes must be a mapping' });
    if (data.networks != null && (typeof data.networks !== 'object' || Array.isArray(data.networks))) errors.push({ path: 'networks', msg: 'networks must be a mapping' });
    if (services && typeof services === 'object' && !Array.isArray(services)) {
      for (const name of Object.keys(services)) {
        const s = services[name]; const p = 'services.' + name;
        if (!/^[a-zA-Z0-9._-]+$/.test(name)) errors.push({ path: p, msg: p + ' Additional property ' + name + ' is not allowed: invalid service name' });
        if (s == null || typeof s !== 'object' || Array.isArray(s)) { errors.push({ path: p, msg: p + ' must be a mapping' }); continue; }
        for (const k of Object.keys(s)) if (!SERVICE_KEYS.includes(k) && !k.startsWith('x-')) errors.push({ path: p, msg: p + " additional properties '" + k + "' not allowed" });
        if (s.image == null && s.build == null) errors.push({ path: p, msg: 'service "' + name + '" has neither an image nor a build context specified: invalid compose project' });
        if (s.image != null && typeof s.image !== 'string') errors.push({ path: p + '.image', msg: p + '.image must be a string' });
        if (s.build != null && typeof s.build !== 'string' && (typeof s.build !== 'object' || Array.isArray(s.build))) errors.push({ path: p + '.build', msg: p + '.build must be a string or a mapping' });
        if (s.ports != null) {
          if (!Array.isArray(s.ports)) errors.push({ path: p + '.ports', msg: p + '.ports must be a list' });
          else s.ports.forEach((pt, i) => { const r = parsePortSpec(pt); if (!r.ok) errors.push({ path: p + '.ports[' + i + ']', msg: r.error }); });
        }
        if (s.environment != null) {
          if (Array.isArray(s.environment)) s.environment.forEach((e, i) => { if (typeof e !== 'string') errors.push({ path: p + '.environment[' + i + ']', msg: p + '.environment[' + i + '] must be a string' }); });
          else if (typeof s.environment === 'object') { for (const k of Object.keys(s.environment)) { const v = s.environment[k]; if (v != null && typeof v === 'object') errors.push({ path: p + '.environment.' + k, msg: p + '.environment.' + k + ' must be a string, number, boolean or null' }); } }
          else errors.push({ path: p + '.environment', msg: p + '.environment must be a mapping or a list' });
        }
        if (s.env_file != null) {
          const ef = Array.isArray(s.env_file) ? s.env_file : [s.env_file];
          ef.forEach((e) => { if (typeof e !== 'string' && !(e && typeof e === 'object' && e.path)) errors.push({ path: p + '.env_file', msg: p + '.env_file must be a string or a list' }); });
        }
        if (s.volumes != null) {
          if (!Array.isArray(s.volumes)) errors.push({ path: p + '.volumes', msg: p + '.volumes must be a list' });
          else s.volumes.forEach((vs, i) => {
            const r = parseVolumeSpec(vs);
            if (r.error) errors.push({ path: p + '.volumes[' + i + ']', msg: r.error });
            else if (r.type === 'volume' && r.source && !(r.source in topVols)) errors.push({ path: p + '.volumes[' + i + ']', msg: 'service "' + name + '" refers to undefined volume ' + r.source + ': invalid compose project' });
          });
        }
        if (s.networks != null) {
          const nets = Array.isArray(s.networks) ? s.networks : (typeof s.networks === 'object' ? Object.keys(s.networks) : null);
          if (!nets) errors.push({ path: p + '.networks', msg: p + '.networks must be a list or a mapping' });
          else nets.forEach((n) => { if (n !== 'default' && !(n in topNets)) errors.push({ path: p + '.networks', msg: 'service "' + name + '" refers to undefined network ' + n + ': invalid compose project' }); });
        }
        if (s.depends_on != null) {
          let deps = null;
          if (Array.isArray(s.depends_on)) deps = s.depends_on;
          else if (typeof s.depends_on === 'object') {
            deps = Object.keys(s.depends_on);
            for (const d of deps) {
              const c = s.depends_on[d] && s.depends_on[d].condition;
              if (c && !['service_started', 'service_healthy', 'service_completed_successfully'].includes(c)) errors.push({ path: p + '.depends_on.' + d, msg: p + '.depends_on.' + d + '.condition must be one of the following: "service_started", "service_healthy", "service_completed_successfully"' });
            }
          } else errors.push({ path: p + '.depends_on', msg: p + '.depends_on must be a list or a mapping' });
          (deps || []).forEach((d) => { if (!(d in services)) errors.push({ path: p + '.depends_on', msg: 'service "' + name + '" depends on undefined service "' + d + '": invalid compose project' }); });
        }
        if (s.healthcheck != null) {
          const h = s.healthcheck;
          if (typeof h !== 'object' || Array.isArray(h)) errors.push({ path: p + '.healthcheck', msg: p + '.healthcheck must be a mapping' });
          else {
            if (h.test != null && !h.disable) {
              if (Array.isArray(h.test)) { if (!['NONE', 'CMD', 'CMD-SHELL'].includes(h.test[0])) errors.push({ path: p + '.healthcheck.test', msg: 'healthcheck.test must start either by "CMD", "CMD-SHELL" or "NONE"' }); }
              else if (typeof h.test !== 'string') errors.push({ path: p + '.healthcheck.test', msg: p + '.healthcheck.test must be a string or a list' });
            }
            ['interval', 'timeout', 'start_period', 'start_interval'].forEach((k) => { if (h[k] != null && !durationOk(h[k])) errors.push({ path: p + '.healthcheck.' + k, msg: p + '.healthcheck.' + k + ' invalid duration: "' + h[k] + '"' }); });
            if (h.retries != null && !Number.isInteger(h.retries)) errors.push({ path: p + '.healthcheck.retries', msg: p + '.healthcheck.retries must be an integer' });
          }
        }
        if (s.restart != null && !/^(no|always|unless-stopped|on-failure(:\d+)?)$/.test(String(s.restart))) errors.push({ path: p + '.restart', msg: 'invalid restart policy: unknown policy \'' + s.restart + '\'' });
        if (s.command != null && typeof s.command !== 'string' && !Array.isArray(s.command)) errors.push({ path: p + '.command', msg: p + '.command must be a string or a list' });
      }
      // ciclos en depends_on
      const depsOf = (n) => { const d = services[n] && services[n].depends_on; return !d ? [] : Array.isArray(d) ? d : Object.keys(d); };
      const visiting = {}; const done = {};
      const visit = (n, trail) => {
        if (done[n] || !services[n]) return;
        if (visiting[n]) { if (!errors.some((e) => /cycle/.test(e.msg))) errors.push({ msg: 'cycle found: ' + trail.concat(n).join(' -> ') }); return; }
        visiting[n] = true; depsOf(n).forEach((d) => visit(d, trail.concat(n))); visiting[n] = false; done[n] = true;
      };
      Object.keys(services).forEach((n) => visit(n, []));
    }
    return { ok: errors.length === 0, data, errors, warnings: warnings.map((w) => ({ msg: w.msg })) };
  }

  /* ======================================================================
   * 7. Núcleo del simulador
   * ==================================================================== */
  function CmdError(msg, code) { this.message = msg; this.code = code == null ? 1 : code; }
  function out() { return { out: '', err: '', code: 0 }; }

  // Almacenes de archivos: interfaz común { get, set, del, keys, dirs, addDir, delDir }
  function mapStore(files, dirs) {
    return {
      get: (r) => (Object.prototype.hasOwnProperty.call(files, r) ? files[r] : undefined),
      set: (r, v) => { files[r] = v; }, del: (r) => { delete files[r]; },
      keys: () => Object.keys(files), dirs: () => Object.keys(dirs),
      addDir: (r) => { if (r) dirs[r] = true; }, delDir: (r) => { delete dirs[r]; }
    };
  }

  class Sim {
    constructor(opts) {
      opts = opts || {};
      this.now = EPOCH + 9 * HOUR;
      this.project = opts.project || 'proyecto';
      this.cwd = opts.cwd || (HOME + '/' + this.project);
      this.root = this.cwd;
      this.user = 'alumno';
      this.sessions = [];
      this.files = Object.create(null);
      this.hostDirs = Object.create(null);
      this.images = [];
      this.containers = [];
      this.autoRemoved = [];
      this.networks = [];
      this.volumes = [];
      this.registry = {};
      this.registryUser = opts.registryUser || null;
      this.loggedIn = null;
      this.loginMethod = null;
      this.composeDownCount = 0;
      this.composeDownVolumesCount = 0;
      this.composeDownSnapshots = [];
      this.buildCache = {};
      this.buildCacheSize = 0;
      this.history = [];
      this.vars = { HOME, USER: 'alumno', PWD: this.cwd, SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin' };
      this.session = null;
      this.seq = 0;
      this.portSeq = 32768;
      this.pidSeq = 1000;
      this.initNetworks();
      const files = opts.files || {};
      for (const k of Object.keys(files)) this.writeFile(k, files[k]);
      this.hctx = this.hostCtx();
    }

    /* ---------- reloj e IDs ---------- */
    tick(seconds) { this.now += Math.round((seconds == null ? 1 : seconds) * 1000); }
    nextId(kind, extra) { this.seq++; return hex64(kind + ':' + this.seq + ':' + (extra || '')); }
    randomName() {
      for (let k = 0; ; k++) {
        const h = hash32('name' + this.seq + ':' + k, 7);
        const n = ADJ[h % ADJ.length] + '_' + SCI[(h >>> 8) % SCI.length];
        if (!this.containers.some((c) => c.name === n)) return n;
      }
    }

    /* ---------- archivos del anfitrión (proyecto del alumno) ---------- */
    hostAbs(p) {
      let s = String(p == null ? '' : p);
      if (s === '~' || s.startsWith('~/')) s = HOME + s.slice(1);
      return joinPath(this.cwd, s || '.');
    }
    hostKey(abs) { return isUnder(abs, this.root) && abs !== this.root ? relTo(abs, this.root) : abs; }
    rootAbs(p) { const s = String(p == null ? '' : p).replace(/^\.\//, ''); return s.startsWith('/') ? normPath(s) : (s.startsWith('~') ? this.hostAbs(s) : joinPath(this.root, s)); }
    writeFile(path, text) {
      const abs = this.rootAbs(path);
      this.files[this.hostKey(abs)] = String(text == null ? '' : text);
      let d = dirname(abs);
      while (d !== '/' && !isUnder(this.root, d)) { this.hostDirs[this.hostKey(d)] = true; d = dirname(d); }
      return true;
    }
    readFile(path) {
      const k = this.hostKey(this.rootAbs(path));
      return Object.prototype.hasOwnProperty.call(this.files, k) ? this.files[k] : null;
    }
    deleteFile(path) {
      const k = this.hostKey(this.rootAbs(path));
      const had = Object.prototype.hasOwnProperty.call(this.files, k);
      delete this.files[k];
      return had;
    }
    hostStore() {
      // rel = ruta absoluta sin la "/" inicial
      const self = this;
      const abs = (r) => '/' + r;
      const toRel = (k) => (k.startsWith('/') ? k : joinPath(self.root, k)).slice(1);
      return {
        get: (r) => {
          const k = self.hostKey(abs(r));
          return Object.prototype.hasOwnProperty.call(self.files, k) ? self.files[k] : undefined;
        },
        set: (r, v) => { self.files[self.hostKey(abs(r))] = v; },
        del: (r) => {
          const k = self.hostKey(abs(r));
          if (Object.prototype.hasOwnProperty.call(self.files, k)) delete self.files[k];
        },
        keys: () => Object.keys(self.files).map(toRel),
        dirs: () => Object.keys(self.hostDirs).map(toRel).concat([HOME, self.root, '/tmp'].map((d) => d.slice(1))),
        addDir: (r) => { self.hostDirs[self.hostKey(abs(r))] = true; },
        delDir: (r) => {
          const k = self.hostKey(abs(r));
          if (Object.prototype.hasOwnProperty.call(self.hostDirs, k)) delete self.hostDirs[k];
        }
      };
    }
    // Vista genérica de sistema de archivos a partir de una función mount(path) -> { store, rel, ro, root }
    makeFs(resolve, extraDirs) {
      const fsv = {
        resolve,
        read(p) { const m = resolve(p); return m.store.get(m.rel); },
        isFile(p) { return fsv.read(p) !== undefined; },
        isDir(p) {
          if (p === '/') return true;
          const m = resolve(p);
          if (m.fileMount) return false;
          if (m.rel === '' && m.isMountRoot) return true;
          if (m.store.get(m.rel) !== undefined) return false;
          const pre = m.rel === '' ? '' : m.rel + '/';
          if (m.store.dirs().some((d) => d === m.rel || d.startsWith(pre))) return true;
          if (m.store.keys().some((k) => k.startsWith(pre))) return true;
          return (extraDirs ? extraDirs() : []).some((d) => isUnder(d, p));
        },
        exists(p) { return fsv.isFile(p) || fsv.isDir(p); },
        list(p) {
          const m = resolve(p); const names = {};
          const pre = m.rel === '' ? '' : m.rel + '/';
          const add = (k, isFile) => {
            if (pre && !k.startsWith(pre)) return;
            const rest = k.slice(pre.length); if (!rest) return;
            const i = rest.indexOf('/');
            if (i === 0 || !rest) return;
            if (i < 0) { if (!(rest in names)) names[rest] = isFile ? 'file' : 'dir'; } else names[rest.slice(0, i)] = 'dir';
          };
          m.store.keys().forEach((k) => add(k, true));
          m.store.dirs().forEach((k) => add(k + '/', false));
          (extraDirs ? extraDirs() : []).forEach((d) => { if (isUnder(d, p) && d !== p) { const rest = relTo(d, p); names[rest.split('/')[0]] = 'dir'; } });
          return Object.keys(names).sort().map((n) => ({ name: n, dir: names[n] === 'dir' || fsv.isDir(joinPath(p, n)) }));
        },
        write(p, content) {
          const m = resolve(p);
          if (m.ro) return 'Read-only file system';
          if (fsv.isDir(p)) return 'Is a directory';
          if (!fsv.isDir(dirname(p))) return 'No such file or directory';
          m.store.set(m.rel, String(content));
          if (m.onWrite) m.onWrite(m.rel);
          return null;
        },
        mkdir(p, parents) {
          if (fsv.isDir(p)) return parents ? null : 'File exists';
          if (fsv.isFile(p)) return 'File exists';
          if (!fsv.isDir(dirname(p))) { if (!parents) return 'No such file or directory'; const e = fsv.mkdir(dirname(p), true); if (e) return e; }
          const m = resolve(p); if (m.ro) return 'Read-only file system';
          m.store.addDir(m.rel); return null;
        },
        remove(p, recursive) {
          const m = resolve(p);
          if (fsv.isFile(p)) { if (m.ro) return 'Read-only file system'; m.store.del(m.rel); if (m.onDelete) m.onDelete(m.rel); return null; }
          if (fsv.isDir(p)) {
            if (!recursive) return 'Is a directory';
            if (m.ro) return 'Read-only file system';
            const pre = m.rel === '' ? '' : m.rel + '/';
            m.store.keys().filter((k) => k.startsWith(pre)).forEach((k) => { m.store.del(k); if (m.onDelete) m.onDelete(k); });
            m.store.dirs().filter((k) => k === m.rel || k.startsWith(pre)).forEach((k) => m.store.delDir(k));
            if (m.onDelete && m.rel) m.onDelete(m.rel, true);
            return null;
          }
          return 'No such file or directory';
        },
        // árbol de archivos bajo p: [{path, content}]
        walk(p) {
          const res = [];
          const rec = (d) => fsv.list(d).forEach((e) => { const fp = joinPath(d, e.name); if (e.dir) rec(fp); else res.push({ path: fp, content: fsv.read(fp) }); });
          if (fsv.isFile(p)) return [{ path: p, content: fsv.read(p) }];
          if (fsv.isDir(p)) rec(p);
          return res;
        }
      };
      return fsv;
    }
    hostFs() {
      const st = this.hostStore();
      return this.makeFs((p) => ({ store: st, rel: normPath(p).slice(1), ro: false }), () => [HOME, this.root, this.cwd, '/tmp', '/home', '/usr', '/etc', '/var']);
    }

    /* ---------- redes ---------- */
    initNetworks() {
      this.networks.push({ id: hex64('net:bridge'), name: 'bridge', driver: 'bridge', scope: 'local', subnet: '172.17.0.0/16', gateway: '172.17.0.1', prefix: '172.17', builtin: true, created: EPOCH, labels: {}, internal: false });
      this.networks.push({ id: hex64('net:host'), name: 'host', driver: 'host', scope: 'local', subnet: '', gateway: '', builtin: true, created: EPOCH, labels: {}, internal: false });
      this.networks.push({ id: hex64('net:none'), name: 'none', driver: 'null', scope: 'local', subnet: '', gateway: '', builtin: true, created: EPOCH, labels: {}, internal: false });
      this.subnetSeq = 18;
    }
    findNetwork(ref) {
      if (!ref) return null;
      return this.networks.find((n) => n.name === ref) || this.networks.find((n) => n.id === ref) || (ref.length >= 3 ? this.networks.find((n) => n.id.startsWith(ref)) : null) || null;
    }
    createNetwork(name, opts) {
      opts = opts || {};
      const prefix = '172.' + (this.subnetSeq++);
      const n = { id: this.nextId('net', name), name, driver: opts.driver || 'bridge', scope: 'local', subnet: prefix + '.0.0/16', gateway: prefix + '.0.1', prefix, builtin: false, created: this.now, labels: opts.labels || {}, internal: !!opts.internal };
      if (opts.subnet) { const m = /^(\d+\.\d+)\.\d+\.\d+\/\d+$/.exec(opts.subnet); if (m) { n.prefix = m[1]; n.subnet = opts.subnet; n.gateway = m[1] + '.0.1'; } }
      this.networks.push(n);
      return n;
    }
    netContainers(net) { return this.containers.filter((c) => c.networks[net.name]); }
    allocIp(net, c) {
      if (!net.prefix) return '';
      const used = new Set(this.containers.filter((x) => x !== c && x.networks[net.name] && x.networks[net.name].ip).map((x) => x.networks[net.name].ip));
      for (let i = 2; i < 65000; i++) { const ip = net.prefix + '.' + Math.floor(i / 256) + '.' + (i % 256); if (!used.has(ip)) return ip; }
      return '';
    }
    attachIps(c) {
      for (const name of Object.keys(c.networks)) {
        const net = this.findNetwork(name); const ep = c.networks[name];
        if (!net) continue;
        if (!ep.ip) ep.ip = this.allocIp(net, c);
        ep.mac = ep.ip ? '02:42:' + ep.ip.split('.').map((x) => pad2(Number(x).toString(16))).join(':') : '';
      }
    }
    releaseIps(c) { for (const k of Object.keys(c.networks)) { c.networks[k].ip = ''; c.networks[k].mac = ''; } }

    /* ---------- volúmenes ---------- */
    findVolume(name) { return this.volumes.find((v) => v.name === name) || null; }
    createVolume(name, opts) {
      opts = opts || {};
      const v = { name: name || hex64('anon:' + (++this.seq)), driver: opts.driver || 'local', created: this.now, labels: opts.labels || {}, files: {}, dirs: {}, anonymous: !name, extraSize: 0 };
      this.volumes.push(v);
      return v;
    }
    volumeSize(v) { return Object.keys(v.files).reduce((s, k) => s + String(v.files[k]).length, 0) + (v.extraSize || 0); }
    volumeUsers(v) { return this.containers.filter((c) => c.mounts.some((m) => m.type === 'volume' && m.name === v.name)); }

    /* ---------- imágenes ---------- */
    findImage(ref) {
      if (!ref) return null;
      const s = String(ref).replace(/^sha256:/, '');
      if (/^[0-9a-f]{4,64}$/.test(s)) { const byId = this.images.filter((i) => i.id.slice(7).startsWith(s)); if (byId.length === 1) return byId[0]; }
      const r = parseRef(ref);
      if (r.digest) return this.images.find((i) => i.repoDigests.some((d) => d === r.name + '@' + r.digest)) || null;
      return this.images.find((i) => i.repoTags.includes(r.name + ':' + r.tag)) || null;
    }
    imageName(img) { return img.repoTags[0] || short(img.id); }
    hubImage(r) {
      const spec = hubSpec(r.repo);
      const t = spec.tags[r.tag];
      const family = t[2] || spec.family;
      let bins = (FAMILIES[family].bins + ' ' + (spec.bins || '')).trim();
      if (r.repo === 'python' && !/slim|alpine/.test(r.tag)) bins += ' curl wget git';
      if (r.repo === 'node' && /alpine|slim/.test(r.tag)) bins = bins.replace(/\b(curl|git)\b/g, '');
      if (family === 'alpine' && r.repo === 'nginx') bins += ' curl';
      const env = [PATH_DEFAULT].concat(spec.env || []);
      if (r.repo === 'postgres') {
        const maj = /^(\d+)/.exec(r.tag) ? /^(\d+)/.exec(r.tag)[1] : '17';
        const full = r.tag === '17.5' ? '17.5' : ({ 15: '15.10', 16: '16.6', 17: '17.2' }[maj] || maj + '.0');
        for (let i = 0; i < env.length; i++) {
          if (env[i].startsWith('PG_MAJOR=')) env[i] = 'PG_MAJOR=' + maj;
          if (env[i].startsWith('PG_VERSION=')) env[i] = 'PG_VERSION=' + full + '-1.pgdg120+1';
        }
        env[0] = 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/lib/postgresql/' + maj + '/bin';
      }
      if (r.repo === 'python') { const m = /^(\d+\.\d+)(\.\d+)?/.exec(r.tag); const pv = m ? m[1] + (m[2] || ({ '3.11': '.11', '3.12': '.8', '3.13': '.1' }[m[1]] || '.0')) : '3.13.1'; for (let i = 0; i < env.length; i++) if (env[i].startsWith('PYTHON_VERSION=')) env[i] = 'PYTHON_VERSION=' + pv; }
      if (r.repo === 'node') { const m = /^(\d+)/.exec(r.tag); const nv = { 18: '18.20.5', 20: '20.18.1', 22: '22.12.0' }[m ? m[1] : '22'] || '22.12.0'; for (let i = 0; i < env.length; i++) if (env[i].startsWith('NODE_VERSION=')) env[i] = 'NODE_VERSION=' + nv; }
      const idKey = r.repo + '|' + t[0] + '|' + family + '|' + (r.repo === 'postgres' || r.repo === 'python' || r.repo === 'node' ? r.tag.replace(/-?(alpine|slim).*$/, '') : '');
      const created = EPOCH - t[1] * DAY;
      const config = {
        Env: env, Cmd: spec.cmd ? spec.cmd.slice() : null, Entrypoint: spec.entrypoint ? spec.entrypoint.slice() : null,
        WorkingDir: spec.workdir || '', User: spec.user || '', ExposedPorts: {}, Volumes: null, Labels: spec.labels ? clone(spec.labels) : null, StopSignal: spec.stopSignal || null
      };
      (spec.expose || []).forEach((p) => { config.ExposedPorts[p] = {}; });
      if (!Object.keys(config.ExposedPorts).length) config.ExposedPorts = null;
      if (spec.volumes && spec.volumes.length) { config.Volumes = {}; spec.volumes.forEach((v) => { config.Volumes[v] = {}; }); }
      const fs = baseFs(family, spec.kind, spec);
      const nLayers = t[0] < 2e7 ? 1 : t[0] < 2e8 ? 4 : 7;
      const layers = [];
      const famBase = { scratch: t[0], alpine: 7800000, busybox: 4270000, debian: 74800000, ubuntu: 78100000, oracle: 170000000 }[family];
      layers.push({ id: hex64('layer:' + family + ':base'), createdBy: family === 'scratch' ? 'COPY hello / # buildkit' : '/bin/sh -c #(nop) ADD file:' + hex64('rootfs' + family).slice(0, 64) + ' in / ', size: Math.min(famBase, t[0]), created: created - 20 * DAY, comment: '' });
      if (family !== 'scratch') layers.push({ id: null, createdBy: '/bin/sh -c #(nop)  CMD ["' + (FAMILIES[family].shell === '/bin/sh' && family !== 'debian' ? '/bin/sh' : 'bash') + '"]', size: 0, created: created - 20 * DAY, comment: '' });
      let rest = t[0] - layers[0].size;
      for (let i = 1; i < nLayers && rest > 0; i++) {
        const sz = i === nLayers - 1 ? rest : Math.round(rest * 0.6);
        rest -= sz;
        layers.push({ id: hex64('layer:' + idKey + ':' + i), createdBy: 'RUN /bin/sh -c set -eux; ' + ['apt-get update; apt-get install -y --no-install-recommends ca-certificates', 'savedAptMark="$(apt-mark showmanual)"; build deps', 'groupadd --system --gid 999 app; useradd --system', 'mkdir -p /docker-entrypoint.d', 'ln -sf /dev/stdout /var/log/access.log', 'rm -rf /var/lib/apt/lists/*'][i % 6] + ' # buildkit', size: sz, created, comment: 'buildkit.dockerfile.v0' });
      }
      (spec.env || []).slice(0, 2).forEach((e) => layers.push({ id: null, createdBy: 'ENV ' + e, size: 0, created, comment: 'buildkit.dockerfile.v0' }));
      if (config.Volumes) layers.push({ id: null, createdBy: 'VOLUME [' + Object.keys(config.Volumes).map((v) => JSON.stringify(v)).join(' ') + ']', size: 0, created, comment: 'buildkit.dockerfile.v0' });
      if (config.WorkingDir) layers.push({ id: null, createdBy: 'WORKDIR ' + config.WorkingDir, size: 0, created, comment: 'buildkit.dockerfile.v0' });
      if (config.Entrypoint) layers.push({ id: null, createdBy: 'ENTRYPOINT ' + JSON.stringify(config.Entrypoint).replace(/,/g, ' '), size: 0, created, comment: 'buildkit.dockerfile.v0' });
      if (config.ExposedPorts) layers.push({ id: null, createdBy: 'EXPOSE map[' + Object.keys(config.ExposedPorts).map((p) => p + ':{}').join(' ') + ']', size: 0, created, comment: 'buildkit.dockerfile.v0' });
      if (config.StopSignal) layers.push({ id: null, createdBy: 'STOPSIGNAL ' + config.StopSignal, size: 0, created, comment: 'buildkit.dockerfile.v0' });
      if (config.Cmd && family !== 'scratch') layers.push({ id: null, createdBy: 'CMD ' + JSON.stringify(config.Cmd).replace(/","/g, '" "'), size: 0, created, comment: 'buildkit.dockerfile.v0' });
      layers.forEach((l) => { if (l.id) l.base = r.repo.includes('/') ? r.repo : 'library/' + r.repo; });
      const id = 'sha256:' + hex64('image:' + idKey);
      return {
        id, repoTags: [], repoDigests: [], created, size: t[0], config, kind: spec.kind, family,
        bins: Array.from(new Set(bins.split(/\s+/).filter(Boolean))), fs, layers, pip: (spec.pip || []).slice(), npm: [], aptUpdated: false,
        source: 'hub', digest: 'sha256:' + hex64('digest:' + idKey), os: 'linux', arch: 'amd64', healthcheck: null
      };
    }
    // Descarga una imagen. lines: array donde se añaden las líneas de progreso. Devuelve { image } o { error }.
    pull(refStr, lines, opts) {
      opts = opts || {};
      const r = parseRef(refStr);
      if (!r.valid) return { error: 'invalid reference format' + (/[A-Z]/.test(refStr) ? ': repository name (' + r.repo + ') must be lowercase' : '') };
      if (r.registry !== 'docker.io') return { error: 'Get "https://' + r.registry + '/v2/": dial tcp: lookup ' + r.registry.split(':')[0] + ' on 127.0.0.53:53: no such host' };
      const shown = r.name + ':' + r.tag;
      const hubPath = r.repo.includes('/') ? r.repo : 'library/' + r.repo;
      let img = null;
      const reg = this.registry[r.repo];
      if (reg && reg.tags[r.tag]) {
        img = clone(reg.tags[r.tag]);
        img.repoTags = []; img.repoDigests = [];
        img.source = 'registry';
      } else if (reg && !hubSpec(r.repo)) {
        return { error: 'manifest for ' + shown + ' not found: manifest unknown: manifest unknown' };
      } else {
        const spec = hubSpec(r.repo);
        if (!spec) return { error: 'pull access denied for ' + r.name + ', repository does not exist or may require \'docker login\': denied: requested access to the resource is denied' };
        if (!spec.tags[r.tag]) return { error: 'manifest for ' + shown + ' not found: manifest unknown: manifest unknown' };
        img = this.hubImage(r);
      }
      if (opts.defaultTagMsg && !r.explicitTag && !r.digest) lines.push('Using default tag: latest');
      const existing = this.images.find((i) => i.id === img.id);
      const tagged = existing && existing.repoTags.includes(shown);
      if (tagged) {
        lines.push(r.tag + ': Pulling from ' + hubPath);
        lines.push('Digest: ' + existing.digest);
        lines.push('Status: Image is up to date for ' + shown);
        if (opts.fullName) lines.push('docker.io/' + hubPath + ':' + r.tag);
        return { image: existing, upToDate: true };
      }
      lines.push(r.tag + ': Pulling from ' + hubPath);
      const haveLayers = new Set();
      this.images.forEach((i) => i.layers.forEach((l) => { if (l.id) haveLayers.add(l.id); }));
      img.layers.filter((l) => l.id).forEach((l) => lines.push(l.id.slice(0, 12) + ': ' + (haveLayers.has(l.id) || existing ? 'Already exists' : 'Pull complete')));
      lines.push('Digest: ' + img.digest);
      lines.push('Status: Downloaded newer image for ' + shown);
      if (opts.fullName) lines.push('docker.io/' + hubPath + ':' + r.tag);
      this.tick(4);
      let target = existing;
      if (!target) { target = img; this.images.push(target); }
      else if (img.source === 'registry') target.source = 'registry';
      this.tagImage(target, shown);
      if (!target.repoDigests.includes(r.name + '@' + target.digest)) target.repoDigests.push(r.name + '@' + target.digest);
      return { image: target };
    }
    tagImage(img, name) {
      const r = parseRef(name); const full = r.name + ':' + r.tag;
      for (const other of this.images) if (other !== img) other.repoTags = other.repoTags.filter((t) => t !== full);
      if (!img.repoTags.includes(full)) img.repoTags.push(full);
    }
    imageInUse(img) { return this.containers.filter((c) => c.imageId === img.id); }
    removeImageObj(img) { this.images = this.images.filter((i) => i !== img); }

    /* ---------- utilidades de contenedores ---------- */
    findContainer(ref) {
      if (!ref) return { error: 'No such container: ' };
      const r = String(ref).replace(/^\//, '');
      const byName = this.containers.find((c) => c.name === r);
      if (byName) return { c: byName };
      const byId = this.containers.filter((c) => c.id.startsWith(r));
      if (byId.length === 1) return { c: byId[0] };
      if (byId.length > 1) return { error: 'multiple IDs found with provided prefix: ' + r };
      return { error: 'No such container: ' + r };
    }
    getContainer(ref) { const f = this.findContainer(ref); if (f.error) throw new CmdError('Error response from daemon: ' + f.error); return f.c; }
    isRunning(c) { return c.state === 'running' || c.state === 'paused' || c.state === 'restarting'; }
    containerImage(c) { return this.images.find((i) => i.id === c.imageId) || c.imageSnapshot; }
    log(c, text, stream, at) {
      const t = at || this.now;
      lines(text).forEach((l) => c.logs.push({ t, s: stream || 'stdout', text: l }));
    }
    containerEnv(c) {
      const base = ['PATH=' + (envListToMap(c.env).PATH || PATH_DEFAULT.slice(5)), 'HOSTNAME=' + c.hostname];
      const rest = c.env.filter((e) => !e.startsWith('PATH='));
      const user = this.userOf(c);
      return base.concat(rest).concat(['HOME=' + (user === 'root' || user === '0' || !user ? '/root' : '/home/' + user)]);
    }
    userOf(c) { return (c.user || '').split(':')[0] || 'root'; }

    /* ---------- sistema de archivos de un contenedor (capas + montajes) ---------- */
    layerStore(img, layer) {
      // layer: { files, dirs, deleted } con rutas absolutas. rel = ruta sin "/" inicial.
      const isDel = (p) => { if (!layer.deleted) return false; let d = p; while (d && d !== '/') { if (layer.deleted[d]) return true; d = dirname(d); } return false; };
      const base = img ? img.fs : { files: {}, dirs: {} };
      return {
        get: (r) => { const p = '/' + r; if (Object.prototype.hasOwnProperty.call(layer.files, p)) return layer.files[p]; if (isDel(p)) return undefined; return Object.prototype.hasOwnProperty.call(base.files, p) ? base.files[p] : undefined; },
        set: (r, v) => { const p = '/' + r; layer.files[p] = v; if (layer.deleted) delete layer.deleted[p]; },
        del: (r) => { const p = '/' + r; delete layer.files[p]; if (layer.deleted) layer.deleted[p] = true; },
        keys: () => { const s = new Set(Object.keys(layer.files)); Object.keys(base.files).forEach((k) => { if (!isDel(k)) s.add(k); }); return Array.from(s).map((k) => k.slice(1)); },
        dirs: () => { const s = new Set(Object.keys(layer.dirs)); Object.keys(base.dirs).forEach((k) => { if (!isDel(k)) s.add(k); }); return Array.from(s).map((k) => k.slice(1)); },
        addDir: (r) => { const p = '/' + r; layer.dirs[p] = true; if (layer.deleted) delete layer.deleted[p]; },
        delDir: (r) => { const p = '/' + r; delete layer.dirs[p]; if (layer.deleted) layer.deleted[p] = true; }
      };
    }
    containerFs(c) {
      const img = this.containerImage(c);
      const root = this.layerStore(img, c.fs);
      const host = this.hostStore();
      const mounts = c.mounts.slice().sort((a, b) => b.target.length - a.target.length);
      const self = this;
      const resolve = (p0) => {
        const p = normPath(p0);
        const m = mounts.find((x) => (x.fileMount ? p === x.target : isUnder(p, x.target)));
        if (m) {
          const rel = relTo(p, m.target);
          if (m.type === 'volume') { const v = self.findVolume(m.name); const st = v ? mapStore(v.files, v.dirs) : mapStore({}, {}); return { store: st, rel, ro: m.readOnly, isMountRoot: rel === '', mount: m }; }
          if (m.type === 'bind') {
            if (m.fileMount) return { store: host, rel: m.source.slice(1), ro: m.readOnly, fileMount: false, mount: m };
            return { store: host, rel: joinPath(m.source, rel).slice(1), ro: m.readOnly, isMountRoot: rel === '', mount: m };
          }
          if (m.type === 'tmpfs') { c.tmpfsData = c.tmpfsData || {}; const d = c.tmpfsData[m.target] = c.tmpfsData[m.target] || { files: {}, dirs: {} }; return { store: mapStore(d.files, d.dirs), rel, ro: false, isMountRoot: rel === '', mount: m }; }
        }
        return { store: root, rel: p.slice(1), ro: !!c.readOnly };
      };
      const fsv = this.makeFs(resolve, () => mounts.filter((m) => !m.fileMount).map((m) => m.target).concat(c.workdir ? [c.workdir] : []));
      const baseList = fsv.list;
      fsv.list = (p) => {
        const l = baseList(p);
        mounts.filter((m) => m.fileMount && dirname(m.target) === normPath(p)).forEach((m) => { if (!l.some((e) => e.name === basename(m.target))) l.push({ name: basename(m.target), dir: false }); });
        return l.sort((a, b) => (a.name < b.name ? -1 : 1));
      };
      return fsv;
    }
    imageFs(img) { return this.makeFs((p) => ({ store: this.layerStore(img, { files: {}, dirs: {} }), rel: normPath(p).slice(1), ro: true })); }

    /* ---------- creación de contenedores ---------- */
    // o: { name, image, imageRef, cmd, entrypoint, env, ports:[{hostIp,hostPort,containerPort,proto}], publishAll, mounts:[{type,source,target,readOnly,strict}],
    //      networks:[{name, aliases}], restart:{Name,MaximumRetryCount}, user, workdir, memory, cpus, autoRemove, tty, interactive, labels, healthcheck, readOnly, expose }
    createContainer(o) {
      const img = o.image;
      if (o.name != null) {
        if (!/^\/?[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(o.name)) throw new CmdError('Invalid container name (' + o.name + '), only [a-zA-Z0-9][a-zA-Z0-9_.-] are allowed');
        const other = this.containers.find((c) => c.name === o.name.replace(/^\//, ''));
        if (other) throw new CmdError('Conflict. The container name "/' + o.name.replace(/^\//, '') + '" is already in use by container "' + other.id + '". You have to remove (or rename) that container to be able to reuse that name.');
      }
      const nets = o.networks && o.networks.length ? o.networks : [{ name: 'bridge', aliases: [] }];
      for (const n of nets) if (!this.findNetwork(n.name)) throw new CmdError('network ' + n.name + ' not found');
      const name = o.name ? o.name.replace(/^\//, '') : this.randomName();
      const id = this.nextId('container', name);
      // montajes
      const mounts = [];
      for (const m0 of o.mounts || []) {
        const m = Object.assign({}, m0, { target: normPath(m0.target) });
        if (m.type === 'volume') {
          let v = m.source ? this.findVolume(m.source) : null;
          if (!v) v = this.createVolume(m.source || null, { labels: m.labels });
          if (!Object.keys(v.files).length && !Object.keys(v.dirs).length && !m.noCopy) {
            const pre = m.target === '/' ? '/' : m.target + '/';
            Object.keys(img.fs.files).forEach((k) => { if (k.startsWith(pre)) v.files[k.slice(pre.length)] = img.fs.files[k]; });
            Object.keys(img.fs.dirs).forEach((k) => { if (k.startsWith(pre)) v.dirs[k.slice(pre.length)] = true; });
          }
          mounts.push({ type: 'volume', name: v.name, source: '/var/lib/docker/volumes/' + v.name + '/_data', target: m.target, readOnly: !!m.readOnly, driver: 'local' });
        } else if (m.type === 'bind') {
          const abs = this.hostAbs(m.source);
          const hfs = this.hostFs();
          let fileMount = false;
          if (hfs.isFile(abs)) fileMount = true;
          else if (!hfs.isDir(abs)) {
            if (m.strict) throw new CmdError('invalid mount config for type "bind": bind source path does not exist: ' + abs);
            this.hostDirs[this.hostKey(abs)] = true;
          }
          mounts.push({ type: 'bind', source: abs, target: m.target, readOnly: !!m.readOnly, fileMount });
        } else if (m.type === 'tmpfs') mounts.push({ type: 'tmpfs', source: '', target: m.target, readOnly: false });
      }
      // volúmenes anónimos declarados en la imagen
      Object.keys(img.config.Volumes || {}).forEach((t) => {
        if (mounts.some((m) => m.target === t)) return;
        const v = this.createVolume(null, {});
        mounts.push({ type: 'volume', name: v.name, source: '/var/lib/docker/volumes/' + v.name + '/_data', target: t, readOnly: false, driver: 'local', anonymous: true });
      });
      const exposed = Object.assign({}, img.config.ExposedPorts || {});
      (o.expose || []).forEach((p) => { exposed[/\//.test(p) ? p : p + '/tcp'] = {}; });
      (o.ports || []).forEach((p) => { exposed[p.containerPort + '/' + p.proto] = {}; });
      const ports = (o.ports || []).map((p) => Object.assign({}, p));
      if (o.publishAll) Object.keys(exposed).forEach((k) => { const [cp, pr] = k.split('/'); if (!ports.some((p) => String(p.containerPort) === cp && p.proto === pr)) ports.push({ hostIp: '', hostPort: '', containerPort: Number(cp), proto: pr }); });
      const networks = {};
      nets.forEach((n) => { networks[n.name] = { ip: '', mac: '', aliases: (n.aliases || []).slice(), endpointId: '' }; });
      const workdir = o.workdir || img.config.WorkingDir || '/';
      const c = {
        id, name, hostname: o.hostname || id.slice(0, 12), created: this.now, imageRef: o.imageRef, imageId: img.id, imageSnapshot: null,
        cmd: o.cmd && o.cmd.length ? o.cmd.slice() : (img.config.Cmd ? img.config.Cmd.slice() : null),
        entrypoint: o.entrypoint != null ? (o.entrypoint.length ? o.entrypoint.slice() : null) : (img.config.Entrypoint ? img.config.Entrypoint.slice() : null),
        cmdOverridden: !!(o.cmd && o.cmd.length), env: mergeEnv(img.config.Env, o.env || []), ports, publishAll: !!o.publishAll, exposed, mounts, networks,
        restart: o.restart || { Name: 'no', MaximumRetryCount: 0 }, user: o.user != null ? o.user : (img.config.User || ''), workdir,
        memory: o.memory || 0, cpus: o.cpus || 0, autoRemove: !!o.autoRemove, tty: !!o.tty, interactive: !!o.interactive,
        labels: Object.assign({}, img.config.Labels || {}, o.labels || {}), healthcheck: o.healthcheck !== undefined ? o.healthcheck : (img.healthcheck || null),
        state: 'created', exitCode: 0, startedAt: null, finishedAt: null, pid: 0, restartCount: 0, logs: [], fs: { files: {}, dirs: {}, deleted: {} },
        listeners: [], health: null, readOnly: !!o.readOnly, oomKilled: false, error: '', kind: img.kind, stopCode: 0, compose: o.compose || null,
        extraBins: [], pip: [], stopSignal: img.config.StopSignal || 'SIGTERM', platform: 'linux', everStarted: false
      };
      if (workdir !== '/' && !img.fs.dirs[workdir] && !Object.keys(img.fs.files).some((k) => k.startsWith(workdir + '/'))) c.fs.dirs[workdir] = true;
      this.containers.push(c);
      return c;
    }
    removeContainer(c, removeAnon, isAuto) {
      if (isAuto && c.everStarted) {
        this.autoRemoved.push({
          name: c.name,
          image: c.imageRef,
          imageId: c.imageId,
          exitCode: c.exitCode,
          at: isoSec(this.now),
          downVolsAt: this.composeDownVolumesCount || 0,
          mounts: (c.mounts || []).map((m) => ({ type: m.type, name: m.name || null, source: m.source, target: m.target, readOnly: !!m.readOnly }))
        });
      }
      this.containers = this.containers.filter((x) => x !== c);
      if (removeAnon) c.mounts.filter((m) => m.anonymous).forEach((m) => { this.volumes = this.volumes.filter((v) => v.name !== m.name); });
    }

    /* ---------- arranque y parada ---------- */
    portInUse(c, b) {
      for (const o of this.containers) {
        if (o === c || !this.isRunning(o)) continue;
        for (const p of o.ports) if (String(p.hostPort) === String(b.hostPort) && p.proto === b.proto && (!p.hostIp || !b.hostIp || p.hostIp === b.hostIp || p.hostIp === '0.0.0.0' || b.hostIp === '0.0.0.0')) return o;
      }
      return null;
    }
    freeHostPort() {
      for (;;) { const p = this.portSeq++; if (!this.containers.some((c) => c.ports.some((b) => String(b.hostPort) === String(p)))) return String(p); }
    }
    userExists(c) {
      const u = this.userOf(c);
      if (!u || u === 'root' || /^\d+$/.test(u)) return true;
      const passwd = this.containerFs(c).read('/etc/passwd') || '';
      return passwd.split('\n').some((l) => l.split(':')[0] === u);
    }
    // Inicia un contenedor. Lanza CmdError (sin el prefijo "Error response from daemon: ").
    startContainer(c, opts) {
      opts = opts || {};
      if (c.state === 'paused') throw new CmdError('cannot start a paused container, try unpause instead');
      if (c.state === 'running') return { output: [] };
      for (const b of c.ports) {
        if (!b.hostPort) b.hostPort = this.freeHostPort(); else {
          const busy = this.portInUse(c, b);
          if (busy) throw new CmdError('driver failed programming external connectivity on endpoint ' + c.name + ' (' + hex64('ep:' + c.id) + '): Bind for ' + (b.hostIp || '0.0.0.0') + ':' + b.hostPort + ' failed: port is already allocated');
          if ((this.hostBusyPorts || []).includes(Number(b.hostPort))) throw new CmdError('driver failed programming external connectivity on endpoint ' + c.name + ' (' + hex64('ep:' + c.id) + '): Error starting userland proxy: listen tcp4 ' + (b.hostIp || '0.0.0.0') + ':' + b.hostPort + ': bind: address already in use');
        }
      }
      if (!this.userExists(c)) throw new CmdError('unable to find user ' + this.userOf(c) + ': no matching entries in passwd file', 126);
      const nets = Object.keys(c.networks);
      if (!nets.includes('host') && !nets.includes('none')) this.attachIps(c);
      Object.keys(c.networks).forEach((k) => { c.networks[k].endpointId = hex64('endpoint:' + c.id + k + this.seq); });
      c.everStarted = true;
      const argv = (c.entrypoint || []).concat(c.cmd || []);
      const res = this.analyzeArgv(c, argv, { main: true, foreground: opts.foreground });
      if (res.mode === 'error') {
        this.releaseIps(c);
        c.exitCode = 127; c.error = 'exec: "' + res.errBin + '": executable file not found in $PATH';
        throw new CmdError('failed to create task for container: failed to create shim task: OCI runtime create failed: runc create failed: unable to start container process: error during container init: exec: "' + res.errBin + '": executable file not found in $PATH: unknown', 127);
      }
      c.startedAt = this.now; c.finishedAt = null; c.pid = ++this.pidSeq; c.error = ''; c.bootCount = (c.bootCount || 0) + 1;
      c.listeners = res.listeners || [];
      c.stopCode = res.stopCode != null ? res.stopCode : 137;
      c.exitAt = res.exitAt || null;
      if (res.stdout) this.log(c, res.stdout, 'stdout');
      if (res.stderr) this.log(c, res.stderr, 'stderr');
      if (res.mode === 'oneshot') {
        c.state = 'exited'; c.exitCode = res.code || 0; c.finishedAt = this.now; c.pid = 0;
        this.releaseIps(c);
        this.applyRestartPolicy(c);
      } else {
        c.state = 'running'; c.exitCode = 0;
        if (res.mode === 'session') c.sessionKind = res.session;
      }
      if (c.state === 'running') this.evalHealth(c);
      return { output: res, session: res.mode === 'session' ? res.session : null };
    }
    applyRestartPolicy(c) {
      const p = c.restart && c.restart.Name;
      if (!p || p === 'no' || c.manualStop) return;
      if (p === 'on-failure' && c.exitCode === 0) return;
      if (p === 'on-failure' && c.restart.MaximumRetryCount && c.restartCount >= c.restart.MaximumRetryCount) return;
      c.state = 'restarting'; c.restartCount++;
    }
    stopContainer(c, signalKill) {
      if (c.state === 'paused') c.state = 'running';
      if (c.state === 'restarting') { c.state = 'exited'; c.manualStop = true; return; }
      if (c.state !== 'running') return;
      const code = signalKill ? 137 : c.stopCode;
      if (!signalKill && code === 137) this.tick(10);
      if (!signalKill) this.onServerStop(c);
      c.state = 'exited'; c.exitCode = code; c.finishedAt = this.now; c.pid = 0; c.manualStop = true; c.listeners = [];
      if (c.health) c.health.Status = 'unhealthy';
      this.releaseIps(c);
    }
    reap() {
      for (const c of this.containers.slice()) {
        if (c.state === 'running' && c.exitAt && this.now >= c.exitAt) {
          c.state = 'exited'; c.exitCode = c.exitAtCode || 0; c.finishedAt = c.exitAt; c.pid = 0; c.listeners = []; c.exitAt = null;
          this.releaseIps(c);
          this.applyRestartPolicy(c);
          if (c.state === 'exited' && c.autoRemove) this.removeContainer(c, true, true);
        }
      }
    }
    onServerStop(c) {
      const l = c.listeners[0];
      if (!l) return;
      if (l.type === 'nginx') this.log(c, logTime(this.now) + ' [notice] 1#1: signal 3 (SIGQUIT) received, shutting down\n' + logTime(this.now) + ' [notice] 1#1: exit', 'stderr');
      if (l.type === 'postgres') this.log(c, pgTime(this.now) + ' [1] LOG:  received fast shutdown request\n' + pgTime(this.now) + ' [1] LOG:  database system is shut down');
      if (l.type === 'redis') this.log(c, '1:signal-handler (' + Math.floor(this.now / 1000) + ') Received SIGTERM scheduling shutdown...\n1:M ' + this.redisTime() + ' # Redis is now ready to exit, bye bye...');
    }
    redisTime() { const d = new Date(this.now); return pad2(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + '.000'; }

    /* ---------- análisis del proceso principal ---------- */
    binAvailable(c, bin, bins) {
      const all = bins || this.binsOf(c);
      if (bin.includes('/')) {
        const fsv = c.fs ? this.containerFs(c) : null;
        if (fsv && fsv.isFile(joinPath(c.workdir || '/', bin))) return true;
        return /^\/(usr\/)?(local\/)?s?bin\//.test(bin) && all.includes(basename(bin));
      }
      return all.includes(bin);
    }
    binsOf(c) { const img = this.containerImage(c); return (img ? img.bins : []).concat(c.extraBins || []); }
    pipOf(c) { const img = this.containerImage(c); return (img ? img.pip : []).concat(c.pip || []); }
    // argv -> { mode: 'server'|'idle'|'oneshot'|'session'|'error', listeners, stdout, stderr, code, errBin, stopCode, exitAt }
    analyzeArgv(c, argv0, ctx) {
      ctx = ctx || {};
      let argv = argv0.slice();
      const kind = c.kind;
      for (;;) {
        const b = basename(argv[0] || '');
        if (b === 'tini' || b === 'dumb-init') { argv.shift(); if (argv[0] === '--') argv.shift(); continue; }
        if (b === 'docker-entrypoint.sh' || b === 'entrypoint.sh' || b === 'docker-php-entrypoint') {
          argv.shift();
          const a0 = argv[0] || '';
          if (kind === 'node' && (a0.startsWith('-') || /\.[cm]?js$/.test(a0))) argv.unshift('node');
          if (kind === 'postgres' && a0.startsWith('-')) argv.unshift('postgres');
          if (kind === 'redis' && (a0.startsWith('-') || a0.endsWith('.conf'))) argv.unshift('redis-server');
          if (kind === 'mysql' && a0.startsWith('-')) argv.unshift('mysqld');
          if (kind === 'mongo' && a0.startsWith('-')) argv.unshift('mongod');
          continue;
        }
        if (b === 'gosu') { argv.splice(0, 2); continue; }
        break;
      }
      if (!argv.length) return { mode: 'oneshot', code: 0 };
      const bin = argv[0]; const b = basename(bin);
      if (!this.binAvailable(c, bin)) return { mode: 'error', errBin: bin };
      const longRunning = { mode: 'idle', stopCode: 137 };
      if (b === 'hello' && c.kind === 'hello') return { mode: 'oneshot', code: 0, stdout: HELLO_MSG };
      if (b === 'nginx' && !argv.some((a) => /^-[vVtT]$/.test(a))) return this.startNginx(c);
      if (b === 'httpd-foreground' || (b === 'httpd' && argv.join(' ').includes('FOREGROUND'))) return this.startHttpd(c);
      if (b === 'postgres' && !argv.includes('--version')) return this.startPostgres(c);
      if (b === 'mysqld' && !argv.includes('--version')) return this.startMysql(c);
      if (b === 'redis-server' && !argv.includes('--version')) return this.startRedis(c, argv);
      if (b === 'mongod' && !argv.includes('--version')) return this.startMongo(c);
      if (b === 'php' && argv.includes('-S')) return this.startPhp(c, argv);
      if (['python', 'python3', 'node', 'npm', 'gunicorn', 'uvicorn', 'flask', 'java'].includes(b) || /^python3\.\d+$/.test(b)) {
        const r = this.analyzeApp(c, argv, ctx);
        if (r) return r;
      }
      if (b === 'sleep') {
        const n = argv[1];
        if (n === 'infinity' || n == null) return longRunning;
        const secs = parseFloat(n) * ({ s: 1, m: 60, h: 3600, d: 86400 }[(/[smhd]$/.exec(n) || ['s'])[0]]);
        if (!(secs >= 0)) return { mode: 'oneshot', code: 1, stderr: "sleep: invalid number '" + n + "'" };
        return { mode: 'idle', stopCode: 137, exitAt: this.now + Math.round(secs * 1000) };
      }
      if ((b === 'tail' && argv.includes('-f')) || b === 'top' || (b === 'ping' && !argv.includes('-c'))) return longRunning;
      if (['sh', 'bash', 'ash', 'dash'].includes(b)) {
        const ci = argv.indexOf('-c');
        if (ci > 0) return this.analyzeScript(c, argv[ci + 1] || '', b, ctx);
        if (argv.length > 1 && !argv[1].startsWith('-')) {
          const script = this.containerFs(c).read(joinPath(c.workdir, argv[1]));
          if (script == null) return { mode: 'oneshot', code: 127, stderr: b + ': 0: cannot open ' + argv[1] + ': No such file' };
          return this.analyzeScript(c, script, b, ctx);
        }
        if (c.interactive && c.tty && ctx.foreground) return { mode: 'session', session: 'shell', stopCode: 0 };
        if (c.interactive || c.tty) return { mode: 'idle', stopCode: 0 };
        return { mode: 'oneshot', code: 0 };
      }
      if (bin.includes('/') && this.containerFs(c).isFile(joinPath(c.workdir, bin)) && !['hello'].includes(b)) {
        const script = this.containerFs(c).read(joinPath(c.workdir, bin));
        if (/^#!/.test(script)) return this.analyzeScript(c, script.replace(/^#![^\n]*\n/, ''), 'sh', ctx);
      }
      // Comando puntual
      const r = this.runInContainer(c, argv, { main: true, silent: !!ctx.silent });
      if (r.session) return { mode: ctx.foreground && c.interactive && c.tty ? 'session' : (c.interactive || c.tty ? 'idle' : 'oneshot'), session: r.session, code: 0, stopCode: 0 };
      return { mode: 'oneshot', code: r.code, stdout: r.out, stderr: r.err };
    }
    analyzeScript(c, script, shellName, ctx) {
      const s = String(script).trim();
      const loop = /^while\s+(true|:|\[\s*1\s*\])\s*;?\s*do\s+([\s\S]*?);?\s*done\s*$/.exec(s);
      if (loop) {
        const once = this.runShellIn(c, loop[2].replace(/\bsleep\s+\S+/g, 'true'), { silent: true, shellName });
        return { mode: 'idle', stopCode: 137, stdout: [once.out, once.out, once.out].join('') };
      }
      let ast;
      try { ast = shellParse(s); } catch (e) { return { mode: 'oneshot', code: 2, stderr: shellName + ': 1: Syntax error: ' + e.message }; }
      if (!ast.length) return { mode: 'oneshot', code: 0 };
      const last = ast[ast.length - 1];
      if (last.pipeline.length === 1) {
        const env = envListToMap(this.containerEnv(c));
        let words = last.pipeline[0].words.map((segs) => segs.map((sg) => (sg.type === 'lit' ? sg.text : sg.type === 'var' ? (env[sg.name.replace(/:-.*$/, '')] != null ? env[sg.name.replace(/:-.*$/, '')] : (sg.name.split(':-')[1] || '')) : '')).join(''));
        if (words[0] === 'exec') words = words.slice(1);
        const lr = this.isLongRunning(c, words);
        if (lr) {
          let pre = { code: 0, out: '', err: '' };
          if (ast.length > 1) {
            const prefixSrc = s.slice(0, s.lastIndexOf(segsText(last.pipeline[0].words[0]))).replace(/(&&|;|\|\|)\s*(exec\s*)?$/, '').trim();
            pre = this.runShellIn(c, prefixSrc, { shellName, silent: !!ctx.silent });
            if (pre.code !== 0 && ast[ast.length - 2].op === '&&') return { mode: 'oneshot', code: pre.code, stdout: pre.out, stderr: pre.err };
          }
          const sub = this.analyzeArgv(c, words, ctx);
          if (sub.mode === 'error') return { mode: 'oneshot', code: 127, stdout: pre.out, stderr: (pre.err || '') + this.notFoundMsg(c, words[0], shellName) };
          sub.stdout = (pre.out || '') + (sub.stdout || '');
          sub.stderr = (pre.err || '') + (sub.stderr || '');
          if (sub.stopCode === 0 && ast.length > 1 && !/^\s*exec\b/.test(s.split(/&&|;/).pop())) sub.stopCode = 137;
          return sub;
        }
      }
      const r = this.runShellIn(c, s, { shellName, silent: !!ctx.silent });
      return { mode: 'oneshot', code: r.code, stdout: r.out, stderr: r.err };
    }
    isLongRunning(c, w) {
      const b = basename(w[0] || '');
      if (['nginx'].includes(b)) return !w.some((a) => /^-[vVtT]$/.test(a));
      if (['httpd-foreground', 'postgres', 'mysqld', 'redis-server', 'mongod', 'gunicorn', 'uvicorn', 'java', 'top'].includes(b)) return true;
      if (b === 'httpd') return w.join(' ').includes('FOREGROUND');
      if (b === 'php') return w.includes('-S');
      if (b === 'sleep') return true;
      if (b === 'tail') return w.includes('-f');
      if (b === 'flask') return w[1] === 'run';
      if (b === 'npm') return w[1] === 'start' || (w[1] === 'run' && !!w[2]);
      if (/^python3?(\.\d+)?$/.test(b)) return w.length > 1 && !['-c', '--version', '-V'].includes(w[1]) && !(w[1] === '-m' && !['http.server', 'flask', 'uvicorn', 'gunicorn'].includes(w[2]));
      if (b === 'node') return w.length > 1 && !['-e', '-v', '--version', '-p'].includes(w[1]);
      return false;
    }
    notFoundMsg(c, cmd, shellName) {
      const fam = this.containerImage(c).family;
      if (shellName === 'bash') return 'bash: line 1: ' + cmd + ': command not found\n';
      if (fam === 'alpine' || fam === 'busybox') return 'sh: ' + cmd + ': not found\n';
      return (shellName || 'sh') + ': 1: ' + cmd + ': not found\n';
    }

    /* ---------- servidores de imágenes oficiales ---------- */
    firstIp(c) { const k = Object.keys(c.networks).find((n) => c.networks[n].ip); return k ? c.networks[k].ip : ''; }
    nginxConfig(c) {
      const fsv = this.containerFs(c);
      const files = [];
      const main = fsv.read('/etc/nginx/nginx.conf');
      if (main != null) files.push(['/etc/nginx/nginx.conf', main]);
      if (fsv.isDir('/etc/nginx/conf.d')) fsv.list('/etc/nginx/conf.d').filter((e) => !e.dir && e.name.endsWith('.conf')).forEach((e) => files.push(['/etc/nginx/conf.d/' + e.name, fsv.read('/etc/nginx/conf.d/' + e.name) || '']));
      const servers = []; const upstreams = {}; const errors = []; const proxies = [];
      for (const [file, text] of files) {
        // tokenizar
        const toks = []; let ln = 1; let i = 0; const s = String(text);
        while (i < s.length) {
          const ch = s[i];
          if (ch === '\n') { ln++; i++; continue; }
          if (/\s/.test(ch)) { i++; continue; }
          if (ch === '#') { while (i < s.length && s[i] !== '\n') i++; continue; }
          if (ch === '{' || ch === '}' || ch === ';') { toks.push({ v: ch, ln }); i++; continue; }
          if (ch === '"' || ch === "'") { const j = s.indexOf(ch, i + 1); toks.push({ v: s.slice(i + 1, j < 0 ? s.length : j), ln, q: true }); i = j < 0 ? s.length : j + 1; continue; }
          let j = i; while (j < s.length && !/[\s{};]/.test(s[j])) j++;
          toks.push({ v: s.slice(i, j), ln }); i = j;
        }
        // árbol
        const stack = [{ children: [] }]; let cur = [];
        for (const t of toks) {
          if (!t.q && t.v === ';') { if (cur.length) stack[stack.length - 1].children.push({ name: cur[0].v, args: cur.slice(1).map((x) => x.v), ln: cur[0].ln }); cur = []; }
          else if (!t.q && t.v === '{') { const node = { name: cur.length ? cur[0].v : '', args: cur.slice(1).map((x) => x.v), ln: cur.length ? cur[0].ln : t.ln, children: [] }; stack[stack.length - 1].children.push(node); stack.push(node); cur = []; }
          else if (!t.q && t.v === '}') { if (cur.length) { errors.push('unexpected "}" in ' + file + ':' + t.ln); break; } if (stack.length === 1) { errors.push('unexpected "}" in ' + file + ':' + t.ln); break; } stack.pop(); }
          else cur.push(t);
        }
        if (!errors.length && stack.length > 1) errors.push('unexpected end of file, expecting "}" in ' + file + ':' + ln);
        if (!errors.length && cur.length) errors.push('unexpected end of file, expecting ";" or "}" in ' + file + ':' + ln);
        const walk = (nodes, inHttp) => {
          for (const n of nodes) {
            if (n.name === 'http') walk(n.children || [], true);
            else if (n.name === 'upstream' && n.children) upstreams[n.args[0]] = n.children.filter((x) => x.name === 'server').map((x) => ({ addr: x.args[0], ln: x.ln, file }));
            else if (n.name === 'server' && n.children) {
              const srv = { listen: [], root: null, locations: [], file, index: ['index.html', 'index.htm'] };
              for (const d of n.children) {
                if (d.name === 'listen') { const m = /(\d+)\s*$/.exec(d.args[0] || ''); if (m) srv.listen.push(Number(m[1])); }
                if (d.name === 'root') srv.root = d.args[0];
                if (d.name === 'index') srv.index = d.args;
                if (d.name === 'location' && d.children) {
                  const exact = d.args[0] === '=';
                  const loc = { path: exact ? d.args[1] : d.args[0], exact, root: null, proxy: null, index: null, ret: null };
                  for (const x of d.children) {
                    if (x.name === 'root') loc.root = x.args[0];
                    if (x.name === 'index') loc.index = x.args;
                    if (x.name === 'proxy_pass') { loc.proxy = x.args[0]; proxies.push({ url: x.args[0], ln: x.ln, file }); }
                    if (x.name === 'return') loc.ret = { code: Number(x.args[0]), text: x.args.slice(1).join(' ') };
                  }
                  srv.locations.push(loc);
                }
              }
              if (!srv.listen.length) srv.listen.push(80);
              servers.push(srv);
            }
          }
        };
        if (!errors.length) walk(stack[0].children, false);
      }
      return { servers, upstreams, errors, proxies };
    }
    startNginx(c) {
      const t = logTime(this.now);
      const ver = (envListToMap(c.env).NGINX_VERSION || '1.27.3');
      const out = '/docker-entrypoint.sh: /docker-entrypoint.d/ is not empty, will attempt to perform configuration\n/docker-entrypoint.sh: Looking for shell scripts in /docker-entrypoint.d/\n/docker-entrypoint.sh: Launching /docker-entrypoint.d/10-listen-on-ipv6-by-default.sh\n10-listen-on-ipv6-by-default.sh: info: Getting the checksum of /etc/nginx/conf.d/default.conf\n10-listen-on-ipv6-by-default.sh: info: Enabled listen on IPv6 in /etc/nginx/conf.d/default.conf\n/docker-entrypoint.sh: Sourcing /docker-entrypoint.d/15-local-resolvers.envsh\n/docker-entrypoint.sh: Launching /docker-entrypoint.d/20-envsubst-on-templates.sh\n/docker-entrypoint.sh: Launching /docker-entrypoint.d/30-tune-worker-processes.sh\n/docker-entrypoint.sh: Configuration complete; ready for start up\n';
      const conf = this.nginxConfig(c);
      if (conf.errors.length) return { mode: 'oneshot', code: 1, stdout: out, stderr: t + ' [emerg] 1#1: ' + conf.errors[0] + '\nnginx: [emerg] ' + conf.errors[0] + '\n' };
      for (const p of conf.proxies.concat([].concat(...Object.values(conf.upstreams)).map((u) => ({ url: 'http://' + u.addr, ln: u.ln, file: u.file })))) {
        const m = /^https?:\/\/([^/:]+)/.exec(p.url);
        if (!m || conf.upstreams[m[1]] || /^\d+\.\d+\.\d+\.\d+$/.test(m[1]) || m[1] === 'localhost' || m[1].startsWith('$')) continue;
        const r = this.resolveHost(c, m[1]);
        if (r.error) {
          const msg = 'host not found in upstream "' + m[1] + (/:\d+/.test(p.url.replace(/^https?:\/\//, '')) ? ':' + /:(\d+)/.exec(p.url.replace(/^https?:\/\//, ''))[1] : '') + '" in ' + p.file + ':' + p.ln;
          return { mode: 'oneshot', code: 1, stdout: out, stderr: t + ' [emerg] 1#1: ' + msg + '\nnginx: [emerg] ' + msg + '\n' };
        }
      }
      const ports = Array.from(new Set([].concat(...conf.servers.map((s) => s.listen))));
      const err = t + ' [notice] 1#1: using the "epoll" event method\n' + t + ' [notice] 1#1: nginx/' + ver + '\n' + t + ' [notice] 1#1: built by gcc 12.2.0 (Debian 12.2.0-14)\n' + t + ' [notice] 1#1: OS: Linux 6.8.0-49-generic\n' + t + ' [notice] 1#1: getrlimit(RLIMIT_NOFILE): 1048576:1048576\n' + t + ' [notice] 1#1: start worker processes\n' + t + ' [notice] 1#1: start worker process 29\n' + t + ' [notice] 1#1: start worker process 30\n';
      return { mode: 'server', stopCode: 0, listeners: (ports.length ? ports : [80]).map((p) => ({ port: p, type: 'nginx', bindAll: true })), stdout: out, stderr: err };
    }
    startHttpd(c) {
      const ip = this.firstIp(c) || '127.0.0.1';
      const d = new Date(this.now);
      const at = '[' + WDAYS[d.getUTCDay()] + ' ' + MONTHS[d.getUTCMonth()] + ' ' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + '.000000 ' + d.getUTCFullYear() + ']';
      const w = "AH00558: httpd: Could not reliably determine the server's fully qualified domain name, using " + ip + ". Set the 'ServerName' directive globally to suppress this message\n";
      return { mode: 'server', stopCode: 0, listeners: [{ port: 80, type: 'httpd', bindAll: true }], stderr: w + w + at + ' [mpm_event:notice] [pid 1:tid 1] AH00489: Apache/2.4.62 (Unix) configured -- resuming normal operations\n' + at + " [core:notice] [pid 1:tid 1] AH00094: Command line: 'httpd -D FOREGROUND'\n" };
    }
    pgPaths(c) { const env = envListToMap(c.env); const d = env.PGDATA || '/var/lib/postgresql/data'; return { dir: d, db: d + '/base/sim-db.json' }; }
    startPostgres(c) {
      const env = envListToMap(this.containerEnv(c)); const fsv = this.containerFs(c);
      const { dir, db } = this.pgPaths(c);
      const major = env.PG_MAJOR || '16'; const ver = (env.PG_VERSION || '16.6').split('-')[0];
      const t = pgTime(this.now);
      const started = t + ' [1] LOG:  starting PostgreSQL ' + ver + ' (Debian ' + (env.PG_VERSION || ver) + ') on x86_64-pc-linux-gnu, compiled by gcc (Debian 12.2.0-14) 12.2.0, 64-bit\n' + t + ' [1] LOG:  listening on IPv4 address "0.0.0.0", port 5432\n' + t + ' [1] LOG:  listening on IPv6 address "::", port 5432\n' + t + ' [1] LOG:  listening on Unix socket "/var/run/postgresql/.s.PGSQL.5432"\n' + t + ' [29] LOG:  database system was shut down at ' + t + '\n' + t + ' [1] LOG:  database system is ready to accept connections\n';
      const existing = fsv.read(dir + '/PG_VERSION');
      const listeners = [{ port: 5432, type: 'tcp', proto: 'postgres', bindAll: true }];
      if (existing != null) {
        if (existing.trim() !== major) return { mode: 'oneshot', code: 1, stdout: '\nPostgreSQL Database directory appears to contain a database; Skipping initialization\n\n', stderr: t + ' [1] FATAL:  database files are incompatible with server\n' + t + ' [1] DETAIL:  The data directory was initialized by PostgreSQL version ' + existing.trim() + ', which is not compatible with this version ' + ver + '.\n' };
        return { mode: 'server', stopCode: 0, listeners, stdout: '\nPostgreSQL Database directory appears to contain a database; Skipping initialization\n\n', stderr: started };
      }
      if (!env.POSTGRES_PASSWORD && env.POSTGRES_HOST_AUTH_METHOD !== 'trust') {
        return { mode: 'oneshot', code: 1, stderr: 'Error: Database is uninitialized and superuser password is not specified.\n       You must specify POSTGRES_PASSWORD to a non-empty value for the\n       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".\n\n       You may also use "POSTGRES_HOST_AUTH_METHOD=trust" to allow all\n       connections without a password. This is *not* recommended.\n\n       See PostgreSQL documentation about "trust":\n       https://www.postgresql.org/docs/current/auth-trust.html\n' };
      }
      const user = env.POSTGRES_USER || 'postgres'; const dbname = env.POSTGRES_DB || user;
      fsv.mkdir(dir + '/base', true);
      fsv.write(dir + '/PG_VERSION', major + '\n');
      const data = { roles: { [user]: { password: env.POSTGRES_PASSWORD || '', superuser: true } }, databases: { postgres: { tables: {} }, template0: { tables: {} }, template1: { tables: {} } } };
      data.databases[dbname] = { tables: {} };
      fsv.write(db, JSON.stringify(data));
      fsv.write(dir + '/postgresql.conf', "listen_addresses = '*'\n");
      const mount = c.mounts.find((m) => m.target === dir && m.type === 'volume');
      if (mount) { const v = this.findVolume(mount.name); if (v) v.extraSize = 47300000; }
      const init = 'The files belonging to this database system will be owned by user "postgres".\nThis user must also own the server process.\n\nThe database cluster will be initialized with locale "en_US.utf8".\nThe default database encoding has accordingly been set to "UTF8".\nThe default text search configuration will be set to "english".\n\nData page checksums are disabled.\n\nfixing permissions on existing directory ' + dir + ' ... ok\ncreating subdirectories ... ok\nselecting dynamic shared memory implementation ... posix\nselecting default max_connections ... 100\nselecting default shared_buffers ... 128MB\nselecting default time zone ... Etc/UTC\ncreating configuration files ... ok\nrunning bootstrap script ... ok\nperforming post-bootstrap initialization ... ok\nsyncing data to disk ... ok\n\n\nSuccess. You can now start the database server using:\n\n    pg_ctl -D ' + dir + ' -l logfile start\n\nwaiting for server to start.... done\nserver started\n' + (dbname !== 'postgres' ? 'CREATE DATABASE\n' : '') + '\n\n/usr/local/bin/docker-entrypoint.sh: ignoring /docker-entrypoint-initdb.d/*\n\nwaiting for server to shut down.... done\nserver stopped\n\nPostgreSQL init process complete; ready for start up.\n\n';
      return { mode: 'server', stopCode: 0, listeners, stdout: init, stderr: 'initdb: warning: enabling "trust" authentication for local connections\ninitdb: hint: You can change this by editing pg_hba.conf or using the option -A, or --auth-local and --auth-host, the next time you run initdb.\n' + started };
    }
    startMysql(c) {
      const env = envListToMap(this.containerEnv(c)); const fsv = this.containerFs(c);
      const t = new Date(this.now).toISOString().replace('T', ' ').replace(/\.\d+Z$/, '+00:00');
      const ver = (env.MYSQL_VERSION || '8.4.3-1.el9');
      const head = t + ' [Note] [Entrypoint]: Entrypoint script for MySQL Server ' + ver + ' started.\n' + t + " [Note] [Entrypoint]: Switching to dedicated user 'mysql'\n" + t + ' [Note] [Entrypoint]: Entrypoint script for MySQL Server ' + ver + ' started.\n';
      const listeners = [{ port: 3306, type: 'tcp', proto: 'mysql', bindAll: true }, { port: 33060, type: 'tcp', proto: 'mysqlx', bindAll: true }];
      const ready = t + "Z 0 [System] [MY-010931] [Server] /usr/sbin/mysqld: ready for connections. Version: '" + ver.split('-')[0] + "'  socket: '/var/run/mysqld/mysqld.sock'  port: 3306  MySQL Community Server - GPL.\n";
      if (fsv.read('/var/lib/mysql/sim-db.json') != null) return { mode: 'server', stopCode: 0, listeners, stdout: head, stderr: ready };
      if (!env.MYSQL_ROOT_PASSWORD && !env.MYSQL_ALLOW_EMPTY_PASSWORD && !env.MYSQL_RANDOM_ROOT_PASSWORD) {
        return { mode: 'oneshot', code: 1, stdout: head, stderr: t + ' [ERROR] [Entrypoint]: Database is uninitialized and password option is not specified\n    You need to specify one of the following as an environment variable:\n    - MYSQL_ROOT_PASSWORD\n    - MYSQL_ALLOW_EMPTY_PASSWORD\n    - MYSQL_RANDOM_ROOT_PASSWORD\n' };
      }
      const data = { roles: { root: { password: env.MYSQL_ROOT_PASSWORD || '' } }, databases: { mysql: { tables: {} }, information_schema: { tables: {} }, performance_schema: { tables: {} }, sys: { tables: {} } } };
      if (env.MYSQL_DATABASE) data.databases[env.MYSQL_DATABASE] = { tables: {} };
      if (env.MYSQL_USER) data.roles[env.MYSQL_USER] = { password: env.MYSQL_PASSWORD || '' };
      fsv.mkdir('/var/lib/mysql/mysql', true);
      fsv.write('/var/lib/mysql/sim-db.json', JSON.stringify(data));
      const mount = c.mounts.find((m) => m.target === '/var/lib/mysql' && m.type === 'volume');
      if (mount) { const v = this.findVolume(mount.name); if (v) v.extraSize = 197000000; }
      return { mode: 'server', stopCode: 0, listeners, stdout: head + t + ' [Note] [Entrypoint]: Initializing database files\n' + t + ' [Note] [Entrypoint]: Database files initialized\n' + (env.MYSQL_DATABASE ? t + ' [Note] [Entrypoint]: Creating database ' + env.MYSQL_DATABASE + '\n' : '') + t + ' [Note] [Entrypoint]: MySQL init process done. Ready for start up.\n', stderr: ready };
    }
    startRedis(c, argv) {
      const t = this.redisTime(); const env = envListToMap(c.env);
      const v = env.REDIS_VERSION || '7.4.1';
      const pi = argv.indexOf('--port'); const port = pi > 0 ? Number(argv[pi + 1]) : 6379;
      return { mode: 'server', stopCode: 0, listeners: [{ port, type: 'tcp', proto: 'redis', bindAll: true }], stdout: '1:C ' + t + ' * oO0OoO0OoO0Oo Redis is starting oO0OoO0OoO0Oo\n1:C ' + t + ' * Redis version=' + v + ', bits=64, commit=00000000, modified=0, pid=1, just started\n1:C ' + t + ' # Warning: no config file specified, using the default config. In order to specify a config file use redis-server /path/to/redis.conf\n1:M ' + t + ' * monotonic clock: POSIX clock_gettime\n1:M ' + t + ' * Running mode=standalone, port=' + port + '.\n1:M ' + t + ' * Server initialized\n' + (this.containerFs(c).read('/data/dump.rdb') != null ? '1:M ' + t + ' * Loading RDB produced by version ' + v + '\n1:M ' + t + ' * DB loaded from disk: 0.000 seconds\n' : '') + '1:M ' + t + ' * Ready to accept connections tcp\n' };
    }
    startMongo(c) {
      const d = isoTime(this.now).replace(/\.\d+Z$/, '.000+00:00');
      const l = (cmp, id, ctx, msg, attr) => JSON.stringify({ t: { $date: d }, s: 'I', c: cmp, id, ctx, msg, attr });
      return { mode: 'server', stopCode: 0, listeners: [{ port: 27017, type: 'tcp', proto: 'mongo', bindAll: true }], stdout: [l('CONTROL', 23285, 'main', 'Automatically disabling TLS 1.0, to force-enable TLS 1.0 specify --sslDisabledProtocols \'none\''), l('NETWORK', 4915701, 'main', 'Initialized wire specification'), l('CONTROL', 4615611, 'initandlisten', 'MongoDB starting', { pid: 1, port: 27017, dbPath: '/data/db', architecture: '64-bit', host: c.hostname }), l('NETWORK', 23015, 'listener', 'Listening on', { address: '0.0.0.0' }), l('NETWORK', 23016, 'listener', 'Waiting for connections', { port: 27017, ssl: 'off' })].join('\n') + '\n' };
    }
    startPhp(c, argv) {
      const addr = argv[argv.indexOf('-S') + 1] || '0.0.0.0:8080';
      const port = Number((/:(\d+)$/.exec(addr) || [0, 8080])[1]);
      const d = new Date(this.now);
      return { mode: 'server', stopCode: 0, listeners: [{ port, type: c.kind === 'adminer' ? 'adminer' : 'php', bindAll: !/^127\./.test(addr) }], stderr: '[' + WDAYS[d.getUTCDay()] + ' ' + MONTHS[d.getUTCMonth()] + ' ' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + ' ' + d.getUTCFullYear() + '] PHP 8.3.14 Development Server (http://' + addr + ') started\n' };
    }

    /* ---------- aplicaciones del alumno (Python / Node) ---------- */
    resolveExpr(expr, src, env, depth) {
      let e = String(expr || '').trim();
      if (depth > 3) return null;
      let m;
      if ((m = /^["'`](.*)["'`]$/.exec(e))) return m[1];
      if (/^\d+$/.test(e)) return e;
      if ((m = /^int\((.*)\)$/.exec(e))) return this.resolveExpr(m[1], src, env, depth + 1);
      if ((m = /^os\.(?:environ\.get|getenv)\(\s*["'](\w+)["']\s*(?:,\s*(.+?))?\s*\)$/.exec(e))) return env[m[1]] != null ? env[m[1]] : (m[2] ? this.resolveExpr(m[2], src, env, depth + 1) : null);
      if ((m = /^os\.environ\[\s*["'](\w+)["']\s*\]$/.exec(e))) return env[m[1]] != null ? env[m[1]] : null;
      if ((m = /^process\.env\.(\w+)\s*(?:\|\||\?\?)\s*(.+)$/.exec(e))) return env[m[1]] || this.resolveExpr(m[2], src, env, depth + 1);
      if ((m = /^process\.env\.(\w+)$/.exec(e))) return env[m[1]] || null;
      if ((m = /^Number\((.*)\)$|^parseInt\((.*?)(?:,\s*10)?\)$/.exec(e))) return this.resolveExpr(m[1] || m[2], src, env, depth + 1);
      if (/^[A-Za-z_]\w*$/.test(e)) {
        const a = new RegExp('(?:^|\\n)\\s*(?:const\\s+|let\\s+|var\\s+)?' + e + '\\s*=\\s*([^\\n;]+)').exec(src);
        if (a) return this.resolveExpr(a[1], src, env, depth + 1);
      }
      return null;
    }
    pyLiteral(expr, src, env) {
      const e = String(expr).trim();
      let m;
      if ((m = /^(f?)(["'])((?:\\.|(?!\2).)*)\2$/.exec(e))) {
        let s = m[3].replace(/\\n/g, '\n').replace(/\\(["'])/g, '$1');
        if (m[1]) s = s.replace(/\{([^}]+)\}/g, (x, v) => { const r = this.resolveExpr(v, src, env, 0); return r != null ? r : x; });
        return { type: 'text/html; charset=utf-8', body: s };
      }
      if ((m = /^jsonify\(([\s\S]*)\)$/.exec(e))) return this.pyLiteral(m[1], src, env);
      if (/^\{[\s\S]*\}$/.test(e)) {
        const j = e.replace(/'/g, '"').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null');
        try { return { type: 'application/json', body: JSON.stringify(JSON.parse(j)) + '\n' }; } catch (er) { return { type: 'application/json', body: j + '\n' }; }
      }
      return null;
    }
    pyRoutes(src, env) {
      const routes = [];
      const re = /@(?:app|bp|router)\.(?:route|get|post|api_route)\(\s*["']([^"']+)["'][^\n]*\n(?:\s*@[^\n]*\n)*\s*(?:async\s+)?def\s+\w+\([^)]*\)[^:\n]*:[^\n]*\n((?:[ \t]+[^\n]*(?:\n|$)|[ \t]*\n)*)/g;
      let m;
      while ((m = re.exec(src))) {
        const ret = /return\s+([^\n]+)/.exec(m[2]);
        const lit = ret ? this.pyLiteral(ret[1].replace(/,\s*\d{3}\s*$/, ''), src, env) : null;
        routes.push({ path: m[1], body: lit ? lit.body : '', type: lit ? lit.type : 'text/html; charset=utf-8' });
      }
      return routes;
    }
    jsRoutes(src, env) {
      const routes = [];
      const re = /\.(?:get|all)\(\s*["'`]([^"'`]+)["'`]\s*,[\s\S]*?res\.(send|json|end)\(\s*([\s\S]*?)\)\s*;?\s*(?:\}\s*\)|\)|\n)/g;
      let m;
      while ((m = re.exec(src))) routes.push(Object.assign({ path: m[1] }, this.jsLiteral(m[3], m[2] === 'json', src, env)));
      return routes;
    }
    jsLiteral(expr, json, src, env) {
      const e = String(expr).trim();
      let m;
      if ((m = /^(["'`])([\s\S]*)\1$/.exec(e))) {
        const s = m[2].replace(/\$\{([^}]+)\}/g, (x, v) => { const r = this.resolveExpr(v, src, env, 0); return r != null ? r : x; });
        return { body: s, type: json ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8' };
      }
      if (/^\{[\s\S]*\}$/.test(e)) {
        const j = e.replace(/'/g, '"').replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":');
        try { return { body: JSON.stringify(JSON.parse(j)), type: 'application/json; charset=utf-8' }; } catch (er) { return { body: j, type: 'application/json; charset=utf-8' }; }
      }
      return { body: '', type: 'text/html; charset=utf-8' };
    }
    pyPrints(src, env) {
      const outL = [];
      const re = /^[ \t]*print\(\s*(f?(["'])(?:\\.|(?!\2).)*\2)\s*(?:,\s*([^)]*))?\)/gm;
      let m;
      while ((m = re.exec(src))) {
        const lit = this.pyLiteral(m[1], src, env);
        let s = lit ? lit.body : '';
        if (m[3]) { const extra = m[3].split(',').map((x) => this.resolveExpr(x, src, env, 0)).filter((x) => x != null); if (extra.length) s += ' ' + extra.join(' '); }
        outL.push(s);
      }
      return outL.length ? outL.join('\n') + '\n' : '';
    }
    jsLogs(src, env) {
      const outL = [];
      const re = /console\.(?:log|info)\(\s*(["'`])((?:\\.|(?!\1)[\s\S])*)\1\s*(?:,\s*([^)]*))?\)/g;
      let m;
      while ((m = re.exec(src))) {
        let s = m[2].replace(/\$\{([^}]+)\}/g, (x, v) => { const r = this.resolveExpr(v, src, env, 0); return r != null ? r : x; });
        if (m[3]) { const r = this.resolveExpr(m[3], src, env, 0); if (r != null) s += ' ' + r; }
        outL.push(s);
      }
      return outL.length ? outL.join('\n') + '\n' : '';
    }
    pyMissing(c, src, path) {
      const pip = this.pipOf(c).map((p) => p.toLowerCase());
      const lines0 = src.split('\n');
      for (let i = 0; i < lines0.length; i++) {
        const m = /^\s*(?:from\s+([A-Za-z_]\w*)|import\s+([A-Za-z_]\w*))/.exec(lines0[i]);
        if (!m) continue;
        const mod = m[1] || m[2];
        if (!THIRD_PY[mod]) continue;
        const pkg = THIRD_PY[mod];
        if (!pip.includes(mod) && !pip.includes(pkg) && !pip.includes(pkg.replace(/-binary$/, ''))) {
          return 'Traceback (most recent call last):\n  File "' + path + '", line ' + (i + 1) + ', in <module>\n    ' + lines0[i].trim() + "\nModuleNotFoundError: No module named '" + mod + "'\n";
        }
      }
      return null;
    }
    appServer(c, o) {
      // o: { port, host, routes, framework, logs, stdout, stopCode }
      const bindAll = o.host === '0.0.0.0' || o.host === '' || o.host === '::' || o.host == null;
      return { mode: 'server', stopCode: o.stopCode != null ? o.stopCode : 137, listeners: [{ port: Number(o.port), type: 'app', bindAll, routes: o.routes || [], framework: o.framework, defaultBody: o.defaultBody }], stdout: o.stdout || '', stderr: o.stderr || '' };
    }
    flaskLogs(c, name, host, port) {
      const ip = this.firstIp(c);
      return " * Serving Flask app '" + name + "'\n * Debug mode: off\nWARNING: This is a development server. Do not use it in a production deployment. Use a production WSGI server instead.\n" + (host === '0.0.0.0' ? ' * Running on all addresses (0.0.0.0)\n * Running on http://127.0.0.1:' + port + '\n' + (ip ? ' * Running on http://' + ip + ':' + port + '\n' : '') : ' * Running on http://' + host + ':' + port + '\n') + 'Press CTRL+C to quit\n';
    }
    gunicornTime() { return new Date(this.now).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' +0000'); }
    analyzeApp(c, argv, ctx) {
      const fsv = this.containerFs(c); const env = envListToMap(this.containerEnv(c)); const wd = c.workdir || '/';
      const b = basename(argv[0]);
      if (/^python/.test(b)) {
        const a = argv.slice(1).filter((x) => !/^-[uBOsE]+$/.test(x));
        if (!a.length) return c.interactive && c.tty && ctx.foreground ? { mode: 'session', session: 'python', stopCode: 0 } : (c.interactive || c.tty ? { mode: 'idle', stopCode: 0 } : { mode: 'oneshot', code: 0 });
        if (a[0] === '-m') {
          if (a[1] === 'http.server') {
            const port = Number(a.slice(2).find((x) => /^\d+$/.test(x)) || 8000);
            const bi = a.indexOf('--bind'); const host = bi > 0 ? a[bi + 1] : '0.0.0.0';
            const r = this.appServer(c, { port, host, framework: 'pyhttp', stdout: 'Serving HTTP on ' + host + ' port ' + port + ' (http://' + host + ':' + port + '/) ...\n' });
            r.listeners[0].type = 'pyhttp'; r.listeners[0].root = wd;
            return r;
          }
          if (a[1] === 'flask' && a[2] === 'run') return this.analyzeApp(c, ['flask'].concat(a.slice(2)), ctx);
          if (a[1] === 'uvicorn' || a[1] === 'gunicorn') return this.analyzeApp(c, a.slice(1), ctx);
          return null;
        }
        if (a[0].startsWith('-')) return null;
        const path = joinPath(wd, a[0]);
        const src = fsv.read(path);
        if (src == null) return { mode: 'oneshot', code: 2, stderr: b + ": can't open file '" + path + "': [Errno 2] No such file or directory\n" };
        const miss = this.pyMissing(c, src, path);
        if (miss) return { mode: 'oneshot', code: 1, stderr: miss };
        const prints = this.pyPrints(src, env);
        const runM = /\.run\(([^)]*)\)/.exec(src);
        if (/Flask\s*\(/.test(src) && runM) {
          const arg = (k) => { const m = new RegExp(k + '\\s*=\\s*([^,)]+(?:\\([^)]*\\))?)').exec(runM[1]); return m ? this.resolveExpr(m[1], src, env, 0) : null; };
          const host = arg('host') || '127.0.0.1'; const port = arg('port') || '5000';
          return this.appServer(c, { port, host, routes: this.pyRoutes(src, env), framework: 'flask', stdout: prints, stderr: this.flaskLogs(c, basename(path).replace(/\.py$/, ''), host, port) });
        }
        const uv = /uvicorn\.run\(([^)]*)\)/.exec(src);
        if (uv) {
          const arg = (k) => { const m = new RegExp(k + '\\s*=\\s*([^,)]+)').exec(uv[1]); return m ? this.resolveExpr(m[1], src, env, 0) : null; };
          const host = arg('host') || '127.0.0.1'; const port = arg('port') || '8000';
          return this.appServer(c, { port, host, routes: this.pyRoutes(src, env), framework: 'uvicorn', stdout: prints, stderr: 'INFO:     Started server process [1]\nINFO:     Waiting for application startup.\nINFO:     Application startup complete.\nINFO:     Uvicorn running on http://' + host + ':' + port + ' (Press CTRL+C to quit)\n' });
        }
        const hs = /(?:HTTPServer|TCPServer|ThreadingHTTPServer)\s*\(\s*\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)/.exec(src);
        if (hs && /serve_forever/.test(src)) {
          const host = this.resolveExpr(hs[1], src, env, 0); const port = this.resolveExpr(hs[2], src, env, 0) || '8000';
          const w = /wfile\.write\(\s*b?(["'])((?:\\.|(?!\1).)*)\1/.exec(src);
          return this.appServer(c, { port, host: host == null ? '0.0.0.0' : host, framework: 'pyhttp-custom', defaultBody: w ? w[2].replace(/\\n/g, '\n') : '', stdout: prints });
        }
        if (/while\s+True\s*:/.test(src)) return { mode: 'idle', stopCode: 137, stdout: prints };
        if (/\binput\s*\(/.test(src) && !c.interactive) return { mode: 'oneshot', code: 1, stdout: prints, stderr: 'Traceback (most recent call last):\n  File "' + path + '", line 1, in <module>\nEOFError: EOF when reading a line\n' };
        return { mode: 'oneshot', code: 0, stdout: prints };
      }
      if (b === 'gunicorn' || b === 'uvicorn') {
        const takesVal = ['--bind', '-b', '--workers', '-w', '--threads', '--worker-class', '-k', '--access-logfile', '--error-logfile', '--timeout', '--chdir', '--log-level', '--host', '--port', '--log-config'];
        let target = null;
        for (let i = 1; i < argv.length; i++) { if (takesVal.includes(argv[i])) { i++; continue; } if (!argv[i].startsWith('-')) { target = argv[i]; break; } }
        const opt = (names, def) => { for (const n of names) { const i = argv.indexOf(n); if (i > 0) return argv[i + 1]; const eq = argv.find((x) => x.startsWith(n + '=')); if (eq) return eq.slice(n.length + 1); } return def; };
        let host, port;
        if (b === 'gunicorn') { const bind = opt(['--bind', '-b'], '127.0.0.1:8000'); const mm = /^(.*):(\d+)$/.exec(bind) || [0, bind, '8000']; host = mm[1]; port = mm[2]; }
        else { host = opt(['--host'], '127.0.0.1'); port = opt(['--port'], '8000'); }
        const mod = (target || 'main:app').split(':')[0];
        const modPath = joinPath(wd, mod.replace(/\./g, '/'));
        const src = fsv.read(modPath + '.py') != null ? fsv.read(modPath + '.py') : fsv.read(modPath + '/__init__.py');
        const gt = '[' + this.gunicornTime() + ']';
        if (src == null) {
          if (b === 'uvicorn') return { mode: 'oneshot', code: 1, stderr: 'ERROR:    Error loading ASGI app. Could not import module "' + mod + '".\n' };
          return { mode: 'oneshot', code: 3, stderr: gt + ' [1] [INFO] Starting gunicorn 23.0.0\n' + gt + ' [1] [INFO] Listening at: http://' + host + ':' + port + ' (1)\n' + gt + ' [1] [INFO] Using worker: sync\n' + gt + ' [7] [INFO] Booting worker with pid: 7\n' + gt + ' [7] [ERROR] Exception in worker process\nTraceback (most recent call last):\nModuleNotFoundError: No module named \'' + mod.split('.')[0] + '\'\n' + gt + ' [7] [INFO] Worker exiting (pid: 7)\n' + gt + ' [1] [ERROR] Worker (pid:7) exited with code 3\n' + gt + ' [1] [ERROR] Shutting down: Master\n' + gt + ' [1] [ERROR] Reason: Worker failed to boot.\n' };
        }
        const miss = this.pyMissing(c, src, modPath + '.py');
        if (miss) return { mode: 'oneshot', code: b === 'gunicorn' ? 3 : 1, stderr: miss };
        if (b === 'gunicorn') return this.appServer(c, { port, host, routes: this.pyRoutes(src, env), framework: 'gunicorn', stopCode: 0, stderr: gt + ' [1] [INFO] Starting gunicorn 23.0.0\n' + gt + ' [1] [INFO] Listening at: http://' + host + ':' + port + ' (1)\n' + gt + ' [1] [INFO] Using worker: ' + (argv.includes('gthread') ? 'gthread' : 'sync') + '\n' + gt + ' [7] [INFO] Booting worker with pid: 7\n', accessLog: argv.includes('--access-logfile') });
        return this.appServer(c, { port, host, routes: this.pyRoutes(src, env), framework: 'uvicorn', stopCode: 0, stderr: 'INFO:     Started server process [1]\nINFO:     Waiting for application startup.\nINFO:     Application startup complete.\nINFO:     Uvicorn running on http://' + host + ':' + port + ' (Press CTRL+C to quit)\n' });
      }
      if (b === 'flask') {
        if (argv[1] !== 'run') return null;
        const opt = (n, def) => { const i = argv.indexOf(n); if (i > 0) return argv[i + 1]; const eq = argv.find((x) => x.startsWith(n + '=')); return eq ? eq.slice(n.length + 1) : def; };
        const host = opt('--host', env.FLASK_RUN_HOST || '127.0.0.1'); const port = opt('--port', env.FLASK_RUN_PORT || '5000');
        const appName = (env.FLASK_APP || (fsv.isFile(joinPath(wd, 'app.py')) ? 'app' : 'wsgi')).replace(/\.py$/, '').split(':')[0];
        const src = fsv.read(joinPath(wd, appName + '.py'));
        if (src == null) return { mode: 'oneshot', code: 2, stderr: 'Usage: flask run [OPTIONS]\nTry \'flask run --help\' for help.\n\nError: Could not locate a Flask application. Use the \'flask --app\' option, \'FLASK_APP\' environment variable, or a \'wsgi.py\' or \'app.py\' file in the current directory.\n' };
        const miss = this.pyMissing(c, src, joinPath(wd, appName + '.py'));
        if (miss) return { mode: 'oneshot', code: 1, stderr: miss };
        return this.appServer(c, { port, host, routes: this.pyRoutes(src, env), framework: 'flask', stderr: this.flaskLogs(c, appName, host, port) });
      }
      if (b === 'node') {
        const a = argv.slice(1);
        if (!a.length) return c.interactive && c.tty && ctx.foreground ? { mode: 'session', session: 'node', stopCode: 0 } : (c.interactive || c.tty ? { mode: 'idle', stopCode: 0 } : { mode: 'oneshot', code: 0 });
        if (a[0].startsWith('-')) return null;
        let path = joinPath(wd, a[0]);
        if (!fsv.isFile(path) && fsv.isFile(path + '.js')) path += '.js';
        const nodeV = 'Node.js v' + (env.NODE_VERSION || '20.18.1') + '\n';
        const src = fsv.read(path);
        if (src == null) return { mode: 'oneshot', code: 1, stderr: 'node:internal/modules/cjs/loader:1228\n  throw err;\n  ^\n\nError: Cannot find module \'' + path + '\'\n    at Module._resolveFilename (node:internal/modules/cjs/loader:1225:15)\n    at Module._load (node:internal/modules/cjs/loader:1051:27)\n    at Function.executeUserEntryPoint [as runMain] (node:internal/modules/run_main:174:12)\n    at node:internal/main/run_main_module:28:49 {\n  code: \'MODULE_NOT_FOUND\',\n  requireStack: []\n}\n\n' + nodeV };
        const builtins = /^(node:|http|https|fs|path|os|url|crypto|events|util|child_process|net|stream|querystring|zlib|dns|readline|assert|buffer|process|timers)$/;
        const re = /require\(\s*["']([^"'.][^"']*)["']\s*\)|from\s+["']([^"'.][^"']*)["']/g; let m;
        while ((m = re.exec(src))) {
          const mod = (m[1] || m[2]).replace(/^(@[^/]+\/[^/]+|[^/]+).*$/, '$1');
          if (builtins.test(mod)) continue;
          let d = wd; let found = false;
          for (;;) { if (fsv.isDir(joinPath(d, 'node_modules/' + mod))) { found = true; break; } if (d === '/') break; d = dirname(d); }
          if (!found) return { mode: 'oneshot', code: 1, stderr: 'node:internal/modules/cjs/loader:1228\n  throw err;\n  ^\n\nError: Cannot find module \'' + mod + '\'\nRequire stack:\n- ' + path + '\n    at Module._resolveFilename (node:internal/modules/cjs/loader:1225:15)\n    at Module._load (node:internal/modules/cjs/loader:1051:27) {\n  code: \'MODULE_NOT_FOUND\',\n  requireStack: [ \'' + path + '\' ]\n}\n\n' + nodeV };
        }
        const logs = this.jsLogs(src, env);
        const lm = /\.listen\(\s*([^,)]+)(?:\s*,\s*(["'][^"']*["']))?/.exec(src);
        if (lm) {
          const port = this.resolveExpr(lm[1], src, env, 0) || '3000';
          const host = lm[2] ? lm[2].slice(1, -1) : '0.0.0.0';
          const routes = this.jsRoutes(src, env);
          const endM = /res\.end\(\s*(["'`])((?:\\.|(?!\1).)*)\1/.exec(src);
          return this.appServer(c, { port, host, routes, framework: /express/.test(src) ? 'express' : 'node', defaultBody: routes.length ? undefined : (endM ? endM[2].replace(/\\n/g, '\n') : ''), stdout: logs });
        }
        if (/setInterval\s*\(/.test(src)) return { mode: 'idle', stopCode: 137, stdout: logs };
        return { mode: 'oneshot', code: 0, stdout: logs };
      }
      if (b === 'npm') {
        if (!(argv[1] === 'start' || (argv[1] === 'run' && argv[2]))) return null;
        const pkgPath = joinPath(wd, 'package.json');
        const txt = fsv.read(pkgPath);
        if (txt == null) return { mode: 'oneshot', code: 254, stderr: 'npm error code ENOENT\nnpm error syscall open\nnpm error path ' + pkgPath + '\nnpm error errno -2\nnpm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open \'' + pkgPath + '\'\nnpm error enoent This is related to npm not being able to find a file.\nnpm error enoent\n' };
        let pkg = {}; try { pkg = JSON.parse(txt); } catch (e) { return { mode: 'oneshot', code: 1, stderr: 'npm error code EJSONPARSE\nnpm error JSON.parse Invalid package.json\n' }; }
        const sname = argv[1] === 'start' ? 'start' : argv[2];
        let script = pkg.scripts && pkg.scripts[sname];
        if (!script && sname === 'start' && fsv.isFile(joinPath(wd, 'server.js'))) script = 'node server.js';
        if (!script) return { mode: 'oneshot', code: 1, stderr: 'npm error Missing script: "' + sname + '"\nnpm error\nnpm error To see a list of scripts, run:\nnpm error   npm run\n' };
        const r = this.analyzeScript(c, script, 'sh', ctx);
        r.stdout = '\n> ' + (pkg.name || 'app') + '@' + (pkg.version || '1.0.0') + ' ' + sname + '\n> ' + script + '\n\n' + (r.stdout || '');
        if (r.stopCode === 0) r.stopCode = 137;
        return r;
      }
      if (b === 'java') {
        const ji = argv.indexOf('-jar');
        if (ji < 0) return null;
        const jar = joinPath(wd, argv[ji + 1] || '');
        if (!fsv.isFile(jar)) return { mode: 'oneshot', code: 1, stderr: 'Error: Unable to access jarfile ' + (argv[ji + 1] || '') + '\n' };
        return this.appServer(c, { port: env.SERVER_PORT || env.PORT || 8080, host: '0.0.0.0', framework: 'spring', stopCode: 143, stdout: '\n  .   ____          _            __ _ _\n /\\\\ / ___\'_ __ _ _(_)_ __  __ _ \\ \\ \\ \\\n( ( )\\___ | \'_ | \'_| | \'_ \\/ _` | \\ \\ \\ \\\n \\\\/  ___)| |_)| | | | | || (_| |  ) ) ) )\n  \'  |____| .__|_| |_|_| |_\\__, | / / / /\n =========|_|==============|___/=/_/_/_/\n\nTomcat started on port 8080 (http) with context path \'/\'\n' });
      }
      return null;
    }

    /* ---------- DNS, conectividad y HTTP ---------- */
    sharedNetworks(a, b) { return Object.keys(a.networks).filter((n) => b.networks[n] && a.networks[n].ip && b.networks[n].ip); }
    resolveHost(fromC, host) {
      if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return { c: fromC, ip: '127.0.0.1', self: true };
      if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        const t = this.containers.find((x) => Object.values(x.networks).some((e) => e.ip === host));
        if (!t) return { ip: host, unreachable: true };
        if (fromC && t !== fromC && !this.sharedNetworks(fromC, t).length) return { c: t, ip: host, unreachable: true };
        return { c: t, ip: host };
      }
      if (!fromC) return { error: 'resolve' };
      if (host === fromC.hostname) return { c: fromC, ip: this.firstIp(fromC) || '127.0.0.1', self: true };
      for (const nn of Object.keys(fromC.networks)) {
        const net = this.findNetwork(nn);
        if (!net || net.builtin) continue;
        for (const t of this.containers) {
          const ep = t.networks[nn];
          if (!ep || !ep.ip || !this.isRunning(t)) continue;
          if (t.name === host || ep.aliases.includes(host) || t.hostname === host || (host.length >= 12 && t.id.startsWith(host))) return { c: t, ip: ep.ip };
        }
      }
      return { error: 'resolve' };
    }
    // Petición HTTP desde un contenedor (fromC) o desde el anfitrión (fromC = null).
    httpRequest(fromC, url, opts) {
      opts = opts || {};
      const m = /^(?:(https?):\/\/)?([^/:?#]+)(?::(\d+))?([^#]*)$/.exec(String(url).trim());
      if (!m) return { error: 'url', code: 3 };
      const scheme = m[1] || 'http'; const host = m[2]; const port = Number(m[3] || (scheme === 'https' ? 443 : 80)); const path = m[4] || '/';
      let target = null, tport = port, clientIp = '';
      if (!fromC) {
        if (['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(host)) {
          target = this.containers.find((c) => this.isRunning(c) && c.ports.some((p) => String(p.hostPort) === String(port) && p.proto === 'tcp' && (!p.hostIp || p.hostIp === '0.0.0.0' || p.hostIp === '127.0.0.1')));
          if (!target) return { error: 'refused', host, port };
          const b = target.ports.find((p) => String(p.hostPort) === String(port) && p.proto === 'tcp');
          tport = b.containerPort;
          const net = this.findNetwork(Object.keys(target.networks)[0]);
          clientIp = net && net.gateway ? net.gateway : '172.17.0.1';
          if (target.state === 'paused') return { error: 'timeout', host, port };
          const l = target.listeners.find((x) => x.port === tport);
          if (!l || !l.bindAll) return { error: 'reset', host, port };
          const resp = this.serveHttp(target, l, { method: opts.method || 'GET', path, clientIp, silent: opts.silent, host: host + (port !== 80 ? ':' + port : ''), ua: opts.ua || 'curl/8.5.0' });
          if (resp && resp.ok) {
            target.httpHits = target.httpHits || [];
            target.httpHits.push({ path: (path || '/').split('?')[0] || '/', status: resp.status, boot: target.bootCount || 1, body: String(resp.body || '').slice(0, 240) });
          }
          return resp;
        }
        const r = this.resolveHost(null, host);
        if (r.error) return { error: 'resolve', host, port };
        if (!r.c || !this.isRunning(r.c)) return { error: 'timeout', host, port };
        target = r.c; clientIp = '172.17.0.1';
      } else {
        const r = this.resolveHost(fromC, host);
        if (r.error) return { error: 'resolve', host, port };
        if (r.unreachable || !r.c) return { error: 'timeout', host, port };
        target = r.c; clientIp = r.self ? '127.0.0.1' : (this.sharedNetworks(fromC, target).map((n) => fromC.networks[n].ip)[0] || this.firstIp(fromC));
        if (!this.isRunning(target)) return { error: 'refused', host, port };
      }
      if (target.state === 'paused') return { error: 'timeout', host, port };
      const l = target.listeners.find((x) => x.port === tport);
      if (!l) return { error: 'refused', host, port };
      if (!l.bindAll && !(fromC && fromC === target)) return { error: 'refused', host, port };
      const resp = this.serveHttp(target, l, { method: opts.method || 'GET', path, clientIp, silent: opts.silent, host: host + (port !== 80 ? ':' + port : ''), ua: opts.ua || 'curl/8.5.0' });
      if (resp && resp.ok) {
        target.httpHits = target.httpHits || [];
        target.httpHits.push({ path: (path || '/').split('?')[0] || '/', status: resp.status, boot: target.bootCount || 1, body: String(resp.body || '').slice(0, 240) });
      }
      return resp;
    }
    httpResp(status, type, body, server, extra) {
      const text = { 200: 'OK', 201: 'Created', 301: 'Moved Permanently', 302: 'Found', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' }[status] || '';
      const headers = [];
      if (server) headers.push(['Server', server]);
      headers.push(['Date', httpDate(this.now)]);
      headers.push(['Content-Type', type]);
      headers.push(['Content-Length', String(utf8Len(body))]);
      (extra || []).forEach((h) => headers.push(h));
      headers.push(['Connection', 'keep-alive']);
      return { ok: true, status, statusText: text, headers, body };
    }
    serveHttp(c, l, req) {
      const path = (req.path || '/').split('?')[0] || '/';
      const fsv = this.containerFs(c);
      const logLine = (text, stream) => { if (!req.silent) this.log(c, text, stream || 'stdout'); };
      const isHead = req.method === 'HEAD';
      if (l.type === 'nginx') {
        const ver = envListToMap(c.env).NGINX_VERSION || '1.27.3';
        const conf = this.nginxConfig(c);
        const srv = conf.servers.find((s) => s.listen.includes(l.port)) || conf.servers[0] || { locations: [], root: null, index: ['index.html'] };
        let loc = srv.locations.find((x) => x.exact && x.path === path);
        if (!loc) loc = srv.locations.filter((x) => !x.exact && path.startsWith(x.path)).sort((a, b) => b.path.length - a.path.length)[0];
        const page = (code, title) => '<html>\r\n<head><title>' + code + ' ' + title + '</title></head>\r\n<body>\r\n<center><h1>' + code + ' ' + title + '</h1></center>\r\n<hr><center>nginx/' + ver + '</center>\r\n</body>\r\n</html>\r\n';
        let resp;
        if (loc && loc.ret) resp = this.httpResp(loc.ret.code, 'text/plain', loc.ret.text.replace(/^["']|["']$/g, ''), 'nginx/' + ver);
        else if (loc && loc.proxy) {
          let up = loc.proxy.replace(/\/$/, '');
          const um = /^https?:\/\/([^/:]+)(?::(\d+))?/.exec(up);
          if (um && conf.upstreams[um[1]] && conf.upstreams[um[1]].length) up = 'http://' + conf.upstreams[um[1]][0].addr;
          const r = this.httpRequest(c, up + path, { method: req.method, silent: req.silent, ua: req.ua });
          if (!r.ok) {
            const um2 = /^https?:\/\/([^/:]+)(?::(\d+))?/.exec(up) || [];
            const upIp = r.error === 'resolve' ? um2[1] : (um2[1] === 'localhost' ? '127.0.0.1' : ((this.resolveHost(c, um2[1] || '').ip) || um2[1]));
            const why = r.error === 'timeout' ? 'upstream timed out (110: Connection timed out)' : 'connect() failed (111: Connection refused)';
            logLine(logTime(this.now) + ' [error] 29#29: *1 ' + why + ' while connecting to upstream, client: ' + req.clientIp + ', server: localhost, request: "' + req.method + ' ' + path + ' HTTP/1.1", upstream: "http://' + upIp + ':' + (um2[2] || 80) + path + '", host: "' + req.host + '"', 'stderr');
            resp = this.httpResp(r.error === 'timeout' ? 504 : 502, 'text/html', page(r.error === 'timeout' ? 504 : 502, r.error === 'timeout' ? 'Gateway Time-out' : 'Bad Gateway'), 'nginx/' + ver);
          } else {
            resp = Object.assign({}, r, { headers: r.headers.filter((h) => h[0] !== 'Server' && h[0] !== 'Date') });
            resp.headers.unshift(['Server', 'nginx/' + ver], ['Date', httpDate(this.now)]);
          }
        } else {
          const root = (loc && loc.root) || srv.root || '/usr/share/nginx/html';
          let fp = normPath(root + "/" + path);
          const index = (loc && loc.index) || srv.index || ['index.html'];
          if (fsv.isDir(fp)) { const idx = index.map((i) => joinPath(fp, i)).find((p) => fsv.isFile(p)); fp = idx || null; if (!idx) resp = this.httpResp(403, 'text/html', page(403, 'Forbidden'), 'nginx/' + ver); }
          if (!resp) {
            const body = fp ? fsv.read(fp) : undefined;
            if (body === undefined) {
              resp = this.httpResp(404, 'text/html', page(404, 'Not Found'), 'nginx/' + ver);
              logLine(logTime(this.now) + ' [error] 29#29: *1 open() "' + normPath(root + "/" + path) + '" failed (2: No such file or directory), client: ' + req.clientIp + ', server: localhost, request: "' + req.method + ' ' + path + ' HTTP/1.1", host: "' + req.host + '"', 'stderr');
            } else {
              const ext = (/\.(\w+)$/.exec(fp) || [])[1];
              resp = this.httpResp(200, { html: 'text/html', htm: 'text/html', css: 'text/css', js: 'application/javascript', json: 'application/json', txt: 'text/plain', svg: 'image/svg+xml', png: 'image/png' }[ext] || 'application/octet-stream', body, 'nginx/' + ver, [['Last-Modified', httpDate(c.created)], ['ETag', '"' + hex64(body).slice(0, 8) + '-' + body.length.toString(16) + '"'], ['Accept-Ranges', 'bytes']]);
            }
          }
        }
        logLine(req.clientIp + ' - - [' + clfTime(this.now) + '] "' + req.method + ' ' + path + ' HTTP/1.1" ' + resp.status + ' ' + (isHead ? 0 : utf8Len(resp.body)) + ' "-" "' + req.ua + '" "-"');
        return resp;
      }
      if (l.type === 'httpd' || l.type === 'php' || l.type === 'pyhttp') {
        let root = '/usr/local/apache2/htdocs';
        if (l.type === 'httpd') { const conf = fsv.read('/usr/local/apache2/conf/httpd.conf') || ''; const dm = /^\s*DocumentRoot\s+"?([^"\n]+)"?/m.exec(conf); if (dm) root = dm[1]; }
        if (l.type === 'php') root = '/var/www/html';
        if (l.type === 'pyhttp') root = l.root || '/';
        let fp = normPath(root + "/" + decodeURIComponent(path));
        let resp;
        if (fsv.isDir(fp)) {
          const idx = ['index.html', 'index.htm'].map((i) => joinPath(fp, i)).find((p) => fsv.isFile(p));
          if (idx) fp = idx;
          else if (l.type === 'pyhttp') {
            const items = fsv.list(fp).map((e) => '<li><a href="' + e.name + (e.dir ? '/' : '') + '">' + e.name + (e.dir ? '/' : '') + '</a></li>').join('\n');
            resp = this.httpResp(200, 'text/html; charset=utf-8', '<!DOCTYPE HTML>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Directory listing for ' + path + '</title>\n</head>\n<body>\n<h1>Directory listing for ' + path + '</h1>\n<hr>\n<ul>\n' + items + '\n</ul>\n<hr>\n</body>\n</html>\n', 'SimpleHTTP/0.6 Python/3.12.8');
          } else resp = this.httpResp(403, 'text/html; charset=iso-8859-1', '<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">\n<html><head>\n<title>403 Forbidden</title>\n</head><body>\n<h1>Forbidden</h1>\n<p>You don\'t have permission to access this resource.</p>\n</body></html>\n', 'Apache/2.4.62 (Unix)');
        }
        if (!resp) {
          const body = fsv.read(fp);
          const server = l.type === 'httpd' ? 'Apache/2.4.62 (Unix)' : l.type === 'pyhttp' ? 'SimpleHTTP/0.6 Python/3.12.8' : null;
          if (body === undefined) resp = l.type === 'pyhttp' ? this.httpResp(404, 'text/html;charset=utf-8', '<!DOCTYPE HTML>\n<html lang="en">\n    <head>\n        <meta charset="utf-8">\n        <title>Error response</title>\n    </head>\n    <body>\n        <h1>Error response</h1>\n        <p>Error code: 404</p>\n        <p>Message: File not found.</p>\n    </body>\n</html>\n', server) : this.httpResp(404, 'text/html; charset=iso-8859-1', '<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">\n<html><head>\n<title>404 Not Found</title>\n</head><body>\n<h1>Not Found</h1>\n<p>The requested URL was not found on this server.</p>\n</body></html>\n', server);
          else resp = this.httpResp(200, /\.json$/.test(fp) ? 'application/json' : /\.css$/.test(fp) ? 'text/css' : /\.js$/.test(fp) ? 'text/javascript' : /\.txt$/.test(fp) ? 'text/plain' : 'text/html', body, server);
        }
        if (l.type === 'pyhttp') logLine(req.clientIp + ' - - [' + clfTime(this.now).replace(/:(\d\d:\d\d:\d\d) \+0000$/, ' $1') + '] "' + req.method + ' ' + path + ' HTTP/1.1" ' + resp.status + ' -', 'stderr');
        else logLine(req.clientIp + ' - - [' + clfTime(this.now) + '] "' + req.method + ' ' + path + ' HTTP/1.1" ' + resp.status + ' ' + utf8Len(resp.body));
        return resp;
      }
      if (l.type === 'adminer') {
        logLine('[' + clfTime(this.now) + '] ' + req.clientIp + ':40000 [200]: ' + req.method + ' ' + path, 'stderr');
        return this.httpResp(200, 'text/html; charset=utf-8', '<!DOCTYPE html>\n<html lang="en" dir="ltr">\n<meta charset="utf-8">\n<title>Login - Adminer</title>\n<body class="ltr nojs">\n<h2>Login</h2>\n<form action="" method="post">\n<table cellspacing="0" class="layout">\n<tr><th>System<td><select name=\'auth[driver]\'><option value="server" selected>MySQL<option value="pgsql">PostgreSQL</select>\n<tr><th>Server<td><input name="auth[server]" value="db">\n<tr><th>Username<td><input name="auth[username]">\n<tr><th>Password<td><input type="password" name="auth[password]">\n</table>\n<p><input type=\'submit\' value=\'Login\'>\n</form>\n</body>\n</html>\n', null, [['X-Powered-By', 'PHP/8.3.14']]);
      }
      if (l.type === 'tcp') return { error: 'empty' };
      // app
      const fw = l.framework;
      const route = (l.routes || []).find((r) => r.path === path) || (path !== '/' && (l.routes || []).find((r) => r.path === path.replace(/\/$/, '')));
      let resp;
      const server = fw === 'flask' ? 'Werkzeug/3.0.3 Python/3.12.8' : fw === 'gunicorn' ? 'gunicorn' : fw === 'uvicorn' ? 'uvicorn' : fw === 'pyhttp-custom' ? 'BaseHTTP/0.6 Python/3.12.8' : null;
      if (route) resp = this.httpResp(200, route.type || 'text/html; charset=utf-8', route.body, server, fw === 'express' ? [['X-Powered-By', 'Express']] : []);
      else if (l.defaultBody !== undefined && !(l.routes || []).length) resp = this.httpResp(200, 'text/html; charset=utf-8', l.defaultBody, server);
      else if (fw === 'express' || fw === 'node') resp = this.httpResp(404, 'text/html; charset=utf-8', '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Error</title>\n</head>\n<body>\n<pre>Cannot GET ' + path + '</pre>\n</body>\n</html>\n', null, [['X-Powered-By', 'Express']]);
      else if (fw === 'uvicorn') resp = this.httpResp(404, 'application/json', '{"detail":"Not Found"}', server);
      else if (fw === 'spring') resp = this.httpResp(path === '/' ? 200 : 404, 'application/json', path === '/' ? '{"status":"UP"}' : '{"timestamp":"' + isoSec(this.now) + '","status":404,"error":"Not Found","path":"' + path + '"}', null);
      else resp = this.httpResp(404, 'text/html; charset=utf-8', '<!doctype html>\n<html lang=en>\n<title>404 Not Found</title>\n<h1>Not Found</h1>\n<p>The requested URL was not found on the server. If you entered the URL manually please check your spelling and try again.</p>\n', server);
      if (fw === 'flask') logLine(req.clientIp + ' - - [' + clfTime(this.now).replace(/:(\d\d:\d\d:\d\d) \+0000$/, ' $1') + '] "' + req.method + ' ' + path + ' HTTP/1.1" ' + resp.status + ' -', 'stderr');
      if (fw === 'uvicorn') logLine('INFO:     ' + req.clientIp + ':' + (40000 + (this.seq % 20000)) + ' - "' + req.method + ' ' + path + ' HTTP/1.1" ' + resp.status + ' ' + resp.statusText);
      if (fw === 'gunicorn' && l.accessLog) logLine(req.clientIp + ' - - [' + clfTime(this.now) + '] "' + req.method + ' ' + path + ' HTTP/1.1" ' + resp.status + ' ' + resp.body.length + ' "-" "' + req.ua + '"');
      return resp;
    }

    /* ---------- healthcheck ---------- */
    evalHealth(c) {
      const hc = c.healthcheck;
      if (!hc || !hc.Test || !hc.Test.length || hc.Test[0] === 'NONE' || c.state !== 'running') { if (!hc) c.health = null; return; }
      let r;
      if (hc.Test[0] === 'CMD-SHELL') r = this.runInContainer(c, ['/bin/sh', '-c', hc.Test.slice(1).join(' ')], { silent: true });
      else r = this.runInContainer(c, hc.Test[0] === 'CMD' ? hc.Test.slice(1) : hc.Test, { silent: true });
      const ok = r.code === 0;
      c.health = c.health || { Status: 'starting', FailingStreak: 0, Log: [] };
      c.health.Status = ok ? 'healthy' : 'unhealthy';
      c.health.FailingStreak = ok ? 0 : (hc.Retries || 3);
      c.health.Log.push({ Start: isoTime(this.now), End: isoTime(this.now + 40), ExitCode: r.code, Output: (r.out || '') + (r.err || '') });
      if (c.health.Log.length > 5) c.health.Log.shift();
    }

    /* ======================================================================
     * 8. Ejecutor de shell (anfitrión, contenedor y RUN de build)
     * ==================================================================== */
    hostCtx() { return { where: 'host', fs: this.hostFs(), vars: this.vars, get cwd() { return this._sim.cwd; }, set cwd(v) { this._sim.cwd = v; this._sim.vars.PWD = v; }, _sim: this, user: 'alumno', lastCode: 0 }; }
    containerCtx(c, opts) {
      opts = opts || {};
      const env = this.containerEnv(c);
      const vars = envListToMap(env);
      (opts.env || []).forEach((kv) => { const i = kv.indexOf('='); vars[kv.slice(0, i)] = kv.slice(i + 1); });
      const user = opts.user || this.userOf(c);
      if (opts.user) vars.HOME = user === 'root' || user === '0' ? '/root' : '/home/' + user;
      return { where: 'container', c, fs: this.containerFs(c), vars, envOrder: env.map((e) => e.split('=')[0]), cwd: opts.workdir || c.workdir || '/', user, silent: !!opts.silent, shellName: opts.shellName || 'sh', lastCode: 0, family: this.containerImage(c).family };
    }
    runShellIn(c, src, opts) { const ctx = this.containerCtx(c, opts); return this.runScript(src, ctx); }
    // Ejecuta argv dentro de un contenedor (docker exec / healthcheck / proceso puntual).
    runInContainer(c, argv, opts) {
      opts = opts || {};
      const ctx = this.containerCtx(c, opts);
      if (!argv.length) return { code: 0, out: '', err: '' };
      const b = basename(argv[0]);
      const builtinOnly = ['cd', 'export', 'set', 'unset', 'source', '.', 'exit'];
      if (builtinOnly.includes(argv[0]) || (!this.binAvailable(c, argv[0], this.binsOf(c)) && !this.isScriptPath(ctx, argv[0]))) {
        return { code: 127, out: '', err: '', ociNotFound: argv[0] };
      }
      if (['sh', 'bash', 'ash', 'dash'].includes(b)) {
        const ci = argv.indexOf('-c');
        if (ci > 0) { ctx.shellName = b; return this.runScript(argv[ci + 1] || '', ctx); }
        if (argv.length > 1) { const s = ctx.fs.read(joinPath(ctx.cwd, argv[1])); if (s == null) return { code: 127, out: '', err: b + ': 0: cannot open ' + argv[1] + ': No such file\n' }; ctx.shellName = b; return this.runScript(s, ctx); }
        return { code: 0, out: '', err: '', session: 'shell' };
      }
      const r = this.runArgv(argv, ctx, opts.stdin || '');
      return r;
    }
    isScriptPath(ctx, p) { return p.includes('/') && ctx.fs.isFile(joinPath(ctx.cwd, p)); }
    // Compuestos mínimos: for VAR in ...; do ...; done  /  if COND; then ...; [else ...;] fi
    runCompound(src, ctx) {
      const acc = { code: 0, out: '', err: '', all: '' };
      const add = (r) => { acc.out += r.out || ''; acc.err += r.err || ''; acc.all += r.all != null ? r.all : (r.out || '') + (r.err || ''); acc.code = r.code; if (r.exit) acc.exit = true; };
      let m = /^\s*for\s+([A-Za-z_]\w*)\s+in\s+([^;\n]*?)\s*[;\n]\s*do\b([\s\S]*?)[;\n]?\s*done\s*(?:(;|&&|\|\||\n)\s*([\s\S]*))?$/.exec(src);
      if (m) {
        const ast = shellParse(m[2] || 'true');
        const items = m[2].trim() ? this.expandWords(ast.length ? ast[0].pipeline[0].words : [], ctx) : [];
        for (const it of items) { ctx.vars[m[1]] = it; add(this.runScript(m[3], ctx)); if (acc.exit) return acc; }
        if (m[5] && !(m[4] === '&&' && acc.code) && !(m[4] === '||' && !acc.code)) add(this.runScript(m[5], ctx));
        return acc;
      }
      m = /^\s*if\s+([\s\S]+?)[;\n]\s*then\b([\s\S]*?)(?:[;\n]\s*else\b([\s\S]*?))?[;\n]?\s*fi\s*(?:(;|&&|\|\||\n)\s*([\s\S]*))?$/.exec(src);
      if (m) {
        const cond = this.runScript(m[1], ctx);
        acc.out += cond.out || ''; acc.err += cond.err || ''; acc.all += cond.out || ''; acc.all += cond.err || '';
        if (cond.code === 0) add(this.runScript(m[2], ctx)); else if (m[3]) add(this.runScript(m[3], ctx)); else acc.code = 0;
        if (!acc.exit && m[5]) add(this.runScript(m[5], ctx));
        return acc;
      }
      return null;
    }
    runScript(src, ctx) {
      if (/^\s*(for|if)\s/.test(String(src))) { const r = this.runCompound(String(src), ctx); if (r) return r; }
      let ast;
      const res = { code: 0, out: '', err: '' };
      try { ast = shellParse(String(src)); } catch (e) {
        if (e instanceof ShellSyntaxError) return { code: 2, out: '', err: (ctx.where === 'host' ? 'bash: ' : (ctx.shellName || 'sh') + ': 1: ') + e.message + '\n' };
        throw e;
      }
      let last = 0;
      res.all = '';
      for (let i = 0; i < ast.length; i++) {
        const prev = i > 0 ? ast[i - 1].op : ';';
        if (prev === '&&' && last !== 0) continue;
        if (prev === '||' && last === 0) continue;
        const r = this.runPipeline(ast[i].pipeline, ctx);
        res.out += r.out || ''; res.err += r.err || '';
        res.all += r.all != null ? r.all : (r.out || '') + (r.err || '');
        if (r.clear) { res.clear = true; res.out = ''; res.all = ''; }
        if (r.session) res.session = r.session;
        if (r.sessionData) res.sessionData = r.sessionData;
        if (r.ociNotFound) res.ociNotFound = r.ociNotFound;
        last = r.code; ctx.lastCode = last;
        if (r.exit) { res.exit = true; break; }
        if (ctx.errexit && last !== 0 && ast[i].op !== '&&' && ast[i].op !== '||') break;
      }
      res.code = last;
      return res;
    }
    runPipeline(cmds, ctx) {
      let stdin = '';
      const res = { code: 0, out: '', err: '', all: '' };
      for (let i = 0; i < cmds.length; i++) {
        const r = this.runCommand(cmds[i], ctx, stdin, i < cmds.length - 1);
        res.err += r.err || '';
        if (i < cmds.length - 1) res.all += r.err || ''; else res.all += r.all != null ? r.all : (r.out || '') + (r.err || '');
        if (r.clear) res.clear = true;
        if (r.session) res.session = r.session;
        if (r.sessionData) res.sessionData = r.sessionData;
        if (r.exit) res.exit = true;
        if (r.ociNotFound) res.ociNotFound = r.ociNotFound;
        stdin = r.out || '';
        res.code = r.code;
      }
      res.out = stdin;
      return res;
    }
    expandWords(words, ctx) {
      const out = [];
      for (const segs0 of words) {
        let segs = segs0;
        if (segs.length && segs[0].type === 'lit' && !segs[0].q && /^~(\/|$)/.test(segs[0].text)) segs = [Object.assign({}, segs[0], { text: (ctx.vars.HOME || HOME) + segs[0].text.slice(1) })].concat(segs.slice(1));
        let fields = [''];
        let quotedAny = false; let globbable = false;
        for (const sg of segs) {
          if (sg.q) quotedAny = true;
          let val;
          if (sg.type === 'lit') { val = sg.text; if (!sg.q && /[*?]/.test(val)) globbable = true; fields[fields.length - 1] += val; continue; }
          if (sg.type === 'var') val = this.lookupVar(sg.name, ctx);
          else { const r = this.runScript(sg.src, ctx); val = (r.out || '').replace(/\n+$/, ''); if (r.err && ctx.where === 'host') ctx.subErr = (ctx.subErr || '') + r.err; }
          if (sg.q) fields[fields.length - 1] += val;
          else {
            const parts = val.split(/\s+/);
            if (val === '') continue;
            if (/^\s/.test(val) && fields[fields.length - 1] !== '') fields.push('');
            const ps = parts.filter((p, idx) => p !== '' || (idx > 0 && idx < parts.length - 1));
            ps.forEach((p, idx) => { if (idx > 0) fields.push(''); fields[fields.length - 1] += p; });
            if (/\s$/.test(val)) fields.push('');
          }
        }
        fields = fields.filter((f, idx) => f !== '' || (quotedAny && idx === 0 && fields.length === 1));
        if (globbable && fields.length === 1) {
          const g = this.glob(fields[0], ctx);
          if (g.length) { out.push(...g); continue; }
        }
        out.push(...fields);
      }
      return out;
    }
    lookupVar(name, ctx) {
      if (name === '?') return String(ctx.lastCode || 0);
      if (name === '$') return '1';
      if (name === '#') return '0';
      let m = /^(\w+)(:?[-=+?])(.*)$/.exec(name);
      if (m) { const v = ctx.vars[m[1]]; const empty = v == null || (m[2][0] === ':' && v === ''); if (m[2].endsWith('-') || m[2].endsWith('=')) return empty ? m[3] : v; if (m[2].endsWith('+')) return empty ? '' : m[3]; return v || ''; }
      if (name === 'PWD') return ctx.cwd;
      return ctx.vars[name] != null ? String(ctx.vars[name]) : '';
    }
    glob(pattern, ctx) {
      const abs = joinPath(ctx.cwd, pattern);
      const dir = dirname(abs); const pat = basename(abs);
      if (/[*?]/.test(dir) || !ctx.fs.isDir(dir)) return [];
      const re = globToRegex(pat);
      const names = ctx.fs.list(dir).map((e) => e.name).filter((n) => re.test(n) && (!n.startsWith('.') || pat.startsWith('.')));
      const rel = !pattern.startsWith('/');
      return names.map((n) => (rel ? (dirname(pattern) === '.' || !pattern.includes('/') ? n : pattern.slice(0, pattern.lastIndexOf('/') + 1) + n) : joinPath(dir, n)));
    }
    runCommand(cmd, ctx, stdin, piped) {
      ctx.subErr = '';
      let argv = this.expandWords(cmd.words, ctx);
      const preErr = ctx.subErr || '';
      // asignaciones VAR=valor
      const assigns = [];
      while (argv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[0]) && cmd.words.length) { assigns.push(argv.shift()); }
      if (!argv.length) { assigns.forEach((a) => { const i = a.indexOf('='); ctx.vars[a.slice(0, i)] = a.slice(i + 1); }); return { code: 0, out: '', err: preErr }; }
      let input = stdin;
      if (cmd.heredoc != null) input = cmd.heredoc;
      for (const rd of cmd.redirs) if (rd.op === '<') {
        const f = joinPath(ctx.cwd, this.expandWords([rd.target], ctx)[0] || '');
        const v = ctx.fs.read(f);
        if (v === undefined) return { code: 1, out: '', err: (ctx.where === 'host' ? 'bash: ' : 'sh: ') + f + ': No such file or directory\n' };
        input = v;
      }
      const r = ctx.where === 'host' ? this.hostCommand(argv, ctx, input) : this.runArgv(argv, ctx, input, true);
      if (r.ociNotFound && ctx.where !== 'host') { r.err = (r.err || '') + this.notFoundMsgCtx(ctx, argv[0]); r.code = 127; delete r.ociNotFound; }
      r.err = preErr + (r.err || '');
      r.all = preErr + (r.all != null ? r.all : (r.out || '') + (r.err.slice(preErr.length)));
      if (cmd.redirs.some((rd) => rd.op !== '<')) delete r.all;
      // redirecciones de salida
      for (const rd of cmd.redirs) {
        if (rd.op === '<') continue;
        if (rd.op === '2>&1') { r.out = (r.out || '') + (r.err || ''); r.err = ''; continue; }
        if (rd.op === '1>&2') { r.err = (r.err || '') + (r.out || ''); r.out = ''; continue; }
        const target = this.expandWords([rd.target], ctx)[0] || '';
        const isErr = rd.op.startsWith('2');
        const both = rd.op === '&>';
        const append = rd.op.endsWith('>>');
        let data = both ? (r.out || '') + (r.err || '') : isErr ? (r.err || '') : (r.out || '');
        if (both) { r.out = ''; r.err = ''; } else if (isErr) r.err = ''; else r.out = '';
        if (target === '/dev/null') continue;
        if (target === '/dev/stderr') { r.err += data; continue; }
        if (target === '/dev/stdout') { r.out += data; continue; }
        const f = joinPath(ctx.cwd, target);
        const prev = append ? (ctx.fs.read(f) || '') : '';
        const e = ctx.fs.write(f, prev + data);
        if (e) { r.err += (ctx.where === 'host' ? 'bash: ' : (ctx.shellName || 'sh') + ': 1: cannot create ') + (ctx.where === 'host' ? target + ': ' + (e === 'No such file or directory' ? 'No existe el archivo o el directorio' : e) : target + ': ' + e) + '\n'; r.code = ctx.where === 'host' ? 1 : 2; }
      }
      return r;
    }
    notFoundMsgCtx(ctx, cmd) {
      if (ctx.where === 'build' || ctx.where === 'container') {
        const fam = ctx.family;
        if (ctx.shellName === 'bash') return 'bash: line 1: ' + cmd + ': command not found\n';
        if (fam === 'alpine' || fam === 'busybox') return (ctx.where === 'build' ? '/bin/sh: ' : 'sh: ') + cmd + ': not found\n';
        return (ctx.where === 'build' ? '/bin/sh: 1: ' : 'sh: 1: ') + cmd + ': not found\n';
      }
      return cmd + ': comando no encontrado\n';
    }

    /* ---------- utilidades de texto comunes ---------- */
    textUtil(b, a, input, ctx) {
      const readArg = (f) => { const v = ctx.fs.read(joinPath(ctx.cwd, f)); return v; };
      const files = a.filter((x) => !x.startsWith('-') || x === '-');
      const srcText = () => {
        if (!files.length) return { text: input };
        let t = '';
        for (const f of files) { const v = readArg(f); if (v === undefined) return { err: b + ': ' + f + ': No such file or directory\n' }; t += v; }
        return { text: t };
      };
      if (b === 'grep') {
        let flags = ''; const rest = [];
        for (const x of a) { if (/^-[a-zA-Z]+$/.test(x)) flags += x.slice(1); else rest.push(x); }
        let pat = rest.shift();
        if (pat == null) return { code: 2, out: '', err: 'Usage: grep [OPTION]... PATTERNS [FILE]...\n' };
        let text = input;
        if (rest.length) { const v = readArg(rest[0]); if (v === undefined) return { code: 2, out: '', err: 'grep: ' + rest[0] + ': No such file or directory\n' }; text = v; }
        // Sin -E, + ? ( ) { } son letras normales y con barra delante son operadores: al revés que en JavaScript.
        const basica = (p) => p.replace(/\\([\s\S])|[+?(){}]/g, (m, e) => (e === undefined ? '\\' + m : '|+?(){}'.includes(e) ? e : m));
        let re;
        try { re = new RegExp(flags.includes('E') || flags.includes('P') ? pat : basica(pat), flags.includes('i') ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags.includes('i') ? 'i' : ''); }
        const ls = lines(text).map((l, i) => [l, i + 1]).filter(([l]) => re.test(l) !== flags.includes('v'));
        if (flags.includes('q')) return { code: ls.length ? 0 : 1, out: '' };
        if (flags.includes('c')) return { code: ls.length ? 0 : 1, out: ls.length + '\n' };
        return { code: ls.length ? 0 : 1, out: ls.map(([l, n]) => (flags.includes('n') ? n + ':' : '') + l + '\n').join('') };
      }
      if (b === 'head' || b === 'tail') {
        let n = 10; const rest = [];
        for (let i = 0; i < a.length; i++) { if (a[i] === '-n') n = Number(a[++i]); else if (/^-n?\d+$/.test(a[i])) n = Number(a[i].replace(/^-n?/, '')); else if (a[i] === '-f') { /* ignorar */ } else rest.push(a[i]); }
        const t = rest.length ? readArg(rest[0]) : input;
        if (t === undefined) return { code: 1, out: '', err: b + ": cannot open '" + rest[0] + "' for reading: No such file or directory\n" };
        const ls = lines(t);
        return { code: 0, out: (b === 'head' ? ls.slice(0, n) : ls.slice(Math.max(0, ls.length - n))).map((l) => l + '\n').join('') };
      }
      if (b === 'wc') {
        const s = srcText(); if (s.err) return { code: 1, out: '', err: s.err };
        const t = s.text || '';
        const l = (t.match(/\n/g) || []).length; const w = t.split(/\s+/).filter(Boolean).length; const ch = t.length;
        if (a.includes('-l')) return { code: 0, out: l + '\n' };
        if (a.includes('-w')) return { code: 0, out: w + '\n' };
        if (a.includes('-c') || a.includes('-m')) return { code: 0, out: ch + '\n' };
        return { code: 0, out: '      ' + l + '      ' + w + '     ' + ch + '\n' };
      }
      if (b === 'sort') { const s = srcText(); if (s.err) return { code: 2, out: '', err: s.err }; let ls = lines(s.text).sort(); if (a.includes('-r')) ls.reverse(); if (a.includes('-u')) ls = ls.filter((x, i) => ls.indexOf(x) === i); return { code: 0, out: ls.map((x) => x + '\n').join('') }; }
      if (b === 'uniq') { const ls = lines(input).filter((x, i, arr) => i === 0 || arr[i - 1] !== x); return { code: 0, out: ls.map((x) => x + '\n').join('') }; }
      if (b === 'sed') {
        let inplace = false; const rest = [];
        for (const x of a) { if (x === '-i' || /^-i/.test(x)) inplace = true; else if (x === '-e' || x === '-E' || x === '-r') continue; else rest.push(x); }
        const script = rest.shift();
        const m = script ? /^s(.)((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([gI]*)$/.exec(script) : null;
        if (!m) return { code: 1, out: '', err: "sed: -e expression #1, char " + (script || '').length + ": unknown command: `" + (script || '')[0] + "'\n" };
        let re;
        try { re = new RegExp(m[2].replace(/\\([|(){}+?])/g, '$1'), (m[4].includes('g') ? 'g' : '') + (m[4].includes('I') ? 'i' : '')); } catch (e) { return { code: 1, out: '', err: 'sed: -e expression #1: invalid regex\n' }; }
        const repl = m[3].replace(/\\(\d)/g, '$$$1').replace(/&/g, '$$&');
        const apply = (t) => lines(t).map((l) => l.replace(re, repl) + '\n').join('');
        if (inplace) {
          for (const f of rest) { const p = joinPath(ctx.cwd, f); const v = ctx.fs.read(p); if (v === undefined) return { code: 2, out: '', err: 'sed: can\'t read ' + f + ': No such file or directory\n' }; const e = ctx.fs.write(p, apply(v)); if (e) return { code: 4, out: '', err: 'sed: couldn\'t open temporary file ' + p + ': ' + e + '\n' }; }
          return { code: 0, out: '' };
        }
        const t = rest.length ? readArg(rest[0]) : input;
        if (t === undefined) return { code: 2, out: '', err: 'sed: can\'t read ' + rest[0] + ': No such file or directory\n' };
        return { code: 0, out: apply(t) };
      }
      if (b === 'tee') { for (const f of files) ctx.fs.write(joinPath(ctx.cwd, f), (a.includes('-a') ? (readArg(f) || '') : '') + input); return { code: 0, out: input }; }
      if (b === 'cut') { const di = a.indexOf('-d'); const fi = a.findIndex((x) => /^-f/.test(x)); const d = di >= 0 ? a[di + 1] : '\t'; const f = fi >= 0 ? Number((a[fi].slice(2) || a[fi + 1])) : 1; return { code: 0, out: lines(input).map((l) => (l.split(d)[f - 1] || '') + '\n').join('') }; }
      if (b === 'tr') { const [x, y] = a.filter((v) => !v.startsWith('-')).map((v) => v.replace(/\[:lower:\]/g, 'a-z').replace(/\[:upper:\]/g, 'A-Z').replace(/(\w)-(\w)/g, (t, i, f) => { let r = ''; for (let c = i.charCodeAt(0); c <= f.charCodeAt(0); c++) r += String.fromCharCode(c); return r || t; })); if (a.includes('-d')) return { code: 0, out: input.split('').filter((ch) => !(x || '').includes(ch)).join('') }; return { code: 0, out: input.split('').map((ch) => { const i = (x || '').indexOf(ch); return i >= 0 ? (y || '')[Math.min(i, (y || '').length - 1)] : ch; }).join('') }; }
      return null;
    }
    jqCmd(a, input) {
      const raw = a.includes('-r'); const filt = a.filter((x) => !x.startsWith('-'))[0] || '.';
      let v;
      try { v = JSON.parse(input); } catch (e) { return { code: 5, out: '', err: 'jq: error (at <stdin>:0): Cannot parse input as JSON\n' }; }
      const parts = filt.replace(/^\./, '').match(/\[[^\]]*\]|[^.[\]]+/g) || [];
      for (const p of parts) {
        if (v == null) break;
        const m = /^\[(-?\d*)\]$/.exec(p);
        if (m) { if (m[1] === '') continue; const i = Number(m[1]); v = v[i < 0 ? v.length + i : i]; } else v = v[p.replace(/^"|"$/g, '')];
      }
      if (v === undefined) v = null;
      return { code: 0, out: (raw && typeof v === 'string' ? v : JSON.stringify(v, null, 2)) + '\n' };
    }
    lsCmd(a, ctx, style) {
      let flags = ''; const paths = [];
      for (const x of a) { if (/^-[a-zA-Z]+$/.test(x)) flags += x.slice(1); else paths.push(x); }
      if (!paths.length) paths.push('.');
      const long = flags.includes('l'); const all = flags.includes('a') || flags.includes('A');
      let out = '', err = '', code = 0;
      const owner = ctx.where === 'host' ? 'alumno alumno' : 'root     root    ';
      const fmtLong = (name, p, isDir) => {
        const content = isDir ? null : ctx.fs.read(p);
        const size = isDir ? 4096 : utf8Len(content || '');
        return (isDir ? 'drwxr-xr-x' : '-rw-r--r--') + '    ' + (isDir ? 2 : 1) + ' ' + owner + ' ' + String(size).padStart(8) + ' Jan 15 10:00 ' + name + '\n';
      };
      paths.forEach((pp, idx) => {
        const p = joinPath(ctx.cwd, pp);
        if (ctx.fs.isFile(p)) { out += long ? fmtLong(pp, p, false) : pp + '\n'; return; }
        if (!ctx.fs.isDir(p)) {
          code = ctx.where === 'host' || style === 'gnu' ? 2 : 1;
          err += ctx.where === 'host' ? "ls: no se puede acceder a '" + pp + "': No existe el archivo o el directorio\n" : style === 'gnu' ? "ls: cannot access '" + pp + "': No such file or directory\n" : 'ls: ' + pp + ': No such file or directory\n';
          return;
        }
        if (paths.length > 1) out += (idx ? '\n' : '') + pp + ':\n';
        let entries = ctx.fs.list(p).filter((e) => all || !e.name.startsWith('.'));
        if (long) {
          out += 'total ' + (entries.length * 4) + '\n';
          if (all) { out += fmtLong('.', p, true) + fmtLong('..', dirname(p), true); }
          entries.forEach((e) => { out += fmtLong(e.name, joinPath(p, e.name), e.dir); });
        } else if (entries.length) out += (flags.includes('1') ? entries.map((e) => e.name).join('\n') : entries.map((e) => e.name).join('  ')) + '\n';
      });
      return { code, out, err };
    }

    /* ---------- comandos del anfitrión (terminal del alumno) ---------- */
    hostCommand(argv, ctx, input) {
      const b = argv[0]; const a = argv.slice(1);
      const fsv = ctx.fs;
      switch (b) {
        case 'docker': return this.docker(a, { stdin: input });
        case 'docker-compose': return this.docker(['compose'].concat(a), { stdin: input });
        case 'clear': case 'cls': return { code: 0, out: '', clear: true };
        case 'echo': {
          let n = false, e = false; const w = a.slice();
          while (w.length && /^-[neE]+$/.test(w[0])) { if (w[0].includes('n')) n = true; if (w[0].includes('e')) e = true; w.shift(); }
          let s = w.join(' '); if (e) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
          return { code: 0, out: s + (n ? '' : '\n') };
        }
        case 'printf': { let s = (a[0] || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'); let i = 1; s = s.replace(/%[sd]/g, () => a[i++] || ''); return { code: 0, out: s }; }
        case 'pwd': return { code: 0, out: ctx.cwd + '\n' };
        case 'cd': {
          const target = a[0] ? joinPath(ctx.cwd, a[0].replace(/^~/, HOME)) : HOME;
          if (!fsv.isDir(target)) return { code: 1, out: '', err: 'bash: cd: ' + a[0] + ': No existe el archivo o el directorio\n' };
          ctx.cwd = target; return { code: 0, out: '' };
        }
        case 'ls': return this.lsCmd(a.map((x) => x.replace(/^~/, HOME)), ctx, 'gnu');
        case 'cat': {
          if (!a.length) return { code: 0, out: input };
          let out = '', err = '', code = 0;
          for (const f of a) {
            if (f === '-') { out += input; continue; }
            const p = joinPath(ctx.cwd, f.replace(/^~/, HOME));
            const v = fsv.read(p);
            if (v === undefined) { code = 1; err += 'cat: ' + f + (fsv.isDir(p) ? ': Es un directorio\n' : ': No existe el archivo o el directorio\n'); } else out += v;
          }
          return { code, out, err };
        }
        case 'curl': return this.curlCmd(a, null, ctx);
        case 'wget': return this.wgetCmd(a, null, ctx);
        case 'mkdir': {
          const p = a.includes('-p');
          for (const d of a.filter((x) => !x.startsWith('-'))) { const e = fsv.mkdir(joinPath(ctx.cwd, d.replace(/^~/, HOME)), p); if (e) return { code: 1, out: '', err: "mkdir: no se puede crear el directorio «" + d + "»: " + (e === 'File exists' ? 'El archivo ya existe' : 'No existe el archivo o el directorio') + '\n' }; }
          return { code: 0, out: '' };
        }
        case 'touch': for (const f of a.filter((x) => !x.startsWith('-'))) { const p = joinPath(ctx.cwd, f.replace(/^~/, HOME)); if (!fsv.exists(p)) { const e = fsv.write(p, ''); if (e) return { code: 1, out: '', err: "touch: no se puede efectuar `touch' sobre '" + f + "': No existe el archivo o el directorio\n" }; } } return { code: 0, out: '' };
        case 'rm': {
          const rec = a.some((x) => /^-[a-zA-Z]*r/i.test(x)); const force = a.some((x) => /^-[a-zA-Z]*f/.test(x));
          for (const f of a.filter((x) => !x.startsWith('-'))) {
            const p = joinPath(ctx.cwd, f.replace(/^~/, HOME));
            if (isUnder(HOME, p)) return { code: 1, out: '', err: "rm: es peligroso borrar '" + f + "': contiene tu carpeta personal\n" };
            const e = fsv.remove(p, rec);
            if (e && !(force && e === 'No such file or directory')) return { code: 1, out: '', err: "rm: no se puede borrar '" + f + "': " + (e === 'Is a directory' ? 'Es un directorio' : 'No existe el archivo o el directorio') + '\n' };
          }
          return { code: 0, out: '' };
        }
        case 'mv': case 'cp': {
          const fl = a.filter((x) => !x.startsWith('-'));
          if (fl.length < 2) return { code: 1, out: '', err: b + ': falta un archivo como argumento\n' };
          const src = joinPath(ctx.cwd, fl[0]); let dst = joinPath(ctx.cwd, fl[1]);
          if (fsv.isDir(dst)) dst = joinPath(dst, basename(src));
          const items = fsv.walk(src);
          if (!items.length) return { code: 1, out: '', err: b + ": no se puede efectuar `stat' sobre '" + fl[0] + "': No existe el archivo o el directorio\n" };
          if (fsv.isDir(src) && b === 'cp' && !a.some((x) => /^-[a-zA-Z]*r/i.test(x))) return { code: 1, out: '', err: "cp: -r no especificado; se omite el directorio '" + fl[0] + "'\n" };
          for (const it of items) { const rel = relTo(it.path, src); const tp = rel ? joinPath(dst, rel) : dst; fsv.mkdir(dirname(tp), true); fsv.write(tp, it.content); }
          if (b === 'mv') fsv.remove(src, true);
          return { code: 0, out: '' };
        }
        case 'grep': case 'head': case 'tail': case 'wc': case 'sort': case 'uniq': case 'sed': case 'tee': case 'cut': case 'tr': return this.textUtil(b, a, input, ctx);
        case 'jq': return this.jqCmd(a, input);
        case 'python3': case 'python':
          if (a[0] === '-m' && a[1] === 'json.tool') { try { return { code: 0, out: JSON.stringify(JSON.parse(input), null, 4) + '\n' }; } catch (e) { return { code: 1, out: '', err: 'Expecting value: line 1 column 1 (char 0)\n' }; } }
          return { code: 127, out: '', err: b + ': comando no encontrado\n' };
        case 'export': a.forEach((kv) => { const i = kv.indexOf('='); if (i > 0) ctx.vars[kv.slice(0, i)] = kv.slice(i + 1); }); return { code: 0, out: '' };
        case 'unset': a.forEach((k) => { delete ctx.vars[k]; }); return { code: 0, out: '' };
        case 'sleep': this.tick(parseFloat(a[0]) || 0); this.reap(); return { code: 0, out: '' };
        case 'true': case ':': return { code: 0, out: '' };
        case 'false': return { code: 1, out: '' };
        case 'whoami': return { code: 0, out: 'alumno\n' };
        case 'hostname': return { code: 0, out: 'nexus-lab\n' };
        case 'date': return { code: 0, out: new Date(this.now).toUTCString().replace(/GMT$/, 'UTC') + '\n' };
        case 'which': return a[0] === 'docker' ? { code: 0, out: '/usr/bin/docker\n' } : ['ls', 'cat', 'curl', 'echo', 'grep'].includes(a[0]) ? { code: 0, out: '/usr/bin/' + a[0] + '\n' } : { code: 1, out: '' };
        case 'history': return { code: 0, out: this.history.map((h, i) => String(i + 1).padStart(5) + '  ' + h.cmd + '\n').join('') };
        case 'exit': return { code: 0, out: '' };
        default: return { code: 127, out: '', err: b + ': comando no encontrado\n' };
      }
    }

    /* ---------- curl / wget / ping / nslookup ---------- */
    curlCmd(a, fromC, ctx) {
      let url = null, head = false, include = false, silent = false, showErr = false, fail = false, outFile = null, method = null, write = null, verbose = false;
      for (let i = 0; i < a.length; i++) {
        const x = a[i];
        if (x === '-I' || x === '--head') head = true;
        else if (x === '-i' || x === '--include') include = true;
        else if (x === '-X' || x === '--request') method = a[++i];
        else if (x === '-o' || x === '--output') outFile = a[++i];
        else if (x === '-w' || x === '--write-out') write = a[++i];
        else if (x === '-d' || x === '--data' || x === '-H' || x === '--header' || x === '--max-time' || x === '-m' || x === '--connect-timeout' || x === '-u' || x === '-A') { if (x === '-d' || x === '--data') method = method || 'POST'; i++; }
        else if (x === '--fail' || x === '-f') fail = true;
        else if (x === '-v' || x === '--verbose') verbose = true;
        else if (/^-[a-zA-Z]+$/.test(x)) { if (x.includes('s')) silent = true; if (x.includes('S')) showErr = true; if (x.includes('f')) fail = true; if (x.includes('I')) head = true; if (x.includes('i')) include = true; if (x.includes('L')) { /* seguir redirecciones */ } if (x.includes('v')) verbose = true; }
        else if (!x.startsWith('-')) url = x;
      }
      if (a.includes('--version') || a.includes('-V')) return { code: 0, out: 'curl 8.5.0 (x86_64-pc-linux-gnu) libcurl/8.5.0 OpenSSL/3.0.13 zlib/1.3 brotli/1.1.0 zstd/1.5.5 libidn2/2.3.7 nghttp2/1.59.0\nRelease-Date: 2023-12-06\nProtocols: dict file ftp ftps gopher gophers http https imap imaps ldap ldaps mqtt pop3 pop3s rtmp rtsp scp sftp smb smbs smtp smtps telnet tftp\nFeatures: alt-svc AsynchDNS brotli GSS-API HSTS HTTP2 HTTPS-proxy IDN IPv6 Kerberos Largefile libz NTLM PSL SPNEGO SSL threadsafe TLS-SRP UnixSockets zstd\n' };
      if (!url) return { code: 2, out: '', err: "curl: try 'curl --help' or 'curl --manual' for more information\n" };
      const errOut = (code, msg) => ({ code, out: '', err: silent && !showErr ? '' : 'curl: (' + code + ') ' + msg + '\n' });
      const r = this.httpRequest(fromC, url, { method: head ? 'HEAD' : method || 'GET' });
      const um = /^(?:https?:\/\/)?([^/:?#]+)(?::(\d+))?/.exec(url) || [];
      const host = um[1]; const port = um[2] || 80;
      if (!r.ok) {
        if (r.error === 'resolve') return errOut(6, 'Could not resolve host: ' + host);
        if (r.error === 'refused') return errOut(7, 'Failed to connect to ' + host + ' port ' + port + ' after 0 ms: Couldn\'t connect to server');
        if (r.error === 'reset') return errOut(56, 'Recv failure: Connection reset by peer');
        if (r.error === 'empty') return errOut(52, 'Empty reply from server');
        if (r.error === 'timeout') return errOut(28, 'Failed to connect to ' + host + ' port ' + port + ' after 3002 ms: Timeout was reached');
        return errOut(3, 'URL rejected: Malformed input to a URL function');
      }
      if (fail && r.status >= 400) return errOut(22, 'The requested URL returned error: ' + r.status);
      const hdr = 'HTTP/1.1 ' + r.status + ' ' + r.statusText + '\r\n' + r.headers.map((h) => h[0] + ': ' + h[1] + '\r\n').join('') + '\r\n';
      let body = head ? hdr : (include ? hdr : '') + r.body;
      if (verbose) body = '*   Trying ' + host + ':' + port + '...\n* Connected to ' + host + ' port ' + port + '\n> ' + (head ? 'HEAD' : method || 'GET') + ' ' + (url.replace(/^(?:https?:\/\/)?[^/]+/, '') || '/') + ' HTTP/1.1\n> Host: ' + host + (um[2] ? ':' + um[2] : '') + '\n> User-Agent: curl/8.5.0\n> Accept: */*\n>\n' + hdr.split('\r\n').filter(Boolean).map((l) => '< ' + l).join('\n') + '\n<\n' + body;
      if (write) body += write.replace(/%\{http_code\}/g, String(r.status)).replace(/\\n/g, '\n');
      if (outFile) {
        if (outFile !== '/dev/null') ctx.fs.write(joinPath(ctx.cwd, outFile), head ? hdr : r.body);
        return { code: 0, out: write ? write.replace(/%\{http_code\}/g, String(r.status)).replace(/\\n/g, '\n') : '', err: '' };
      }
      return { code: 0, out: body, err: '' };
    }
    wgetCmd(a, fromC, ctx) {
      let url = null, quiet = false, out = null, spider = false;
      for (let i = 0; i < a.length; i++) {
        const x = a[i];
        if (x === '-O') out = a[++i];
        else if (x === '-qO-' || x === '-qO' ) { quiet = true; out = x === '-qO-' ? '-' : a[++i]; }
        else if (x === '-q') quiet = true;
        else if (x === '--spider') spider = true;
        else if (x.startsWith('-O')) out = x.slice(2);
        else if (x === '-T' || x === '--timeout') i++;
        else if (!x.startsWith('-')) url = x;
      }
      if (!url) return { code: 1, out: '', err: 'BusyBox v1.36.1 (2024-06-12 11:52:11 UTC) multi-call binary.\n\nUsage: wget [-cqS] [--spider] [-O FILE] [-o LOGFILE] [--header STR]\n' };
      const um = /^(?:https?:\/\/)?([^/:?#]+)(?::(\d+))?/.exec(url) || [];
      const r = this.httpRequest(fromC, url, { method: 'GET' });
      if (!r.ok) {
        if (r.error === 'resolve') return { code: 1, out: '', err: "wget: bad address '" + um[1] + (um[2] ? ':' + um[2] : '') + "'\n" };
        return { code: 1, out: '', err: 'wget: can\'t connect to remote host (' + (this.resolveHost(fromC, um[1]).ip || um[1]) + '): Connection refused\n' };
      }
      if (r.status >= 400) return { code: 8, out: '', err: (quiet ? '' : 'Connecting to ' + um[1] + '\n') + 'wget: server returned error: HTTP/1.1 ' + r.status + ' ' + r.statusText + '\n' };
      const info = quiet ? '' : 'Connecting to ' + url.replace(/^https?:\/\//, '').replace(/\/.*$/, '') + ' (' + (this.resolveHost(fromC, um[1]).ip || um[1]) + ':' + (um[2] || 80) + ')\n';
      if (spider) return { code: 0, out: '', err: info + (quiet ? '' : 'remote file exists\n') };
      if (out === '-') return { code: 0, out: r.body, err: info };
      const fname = out || basename(url.replace(/^https?:\/\/[^/]+/, '')) || 'index.html';
      ctx.fs.write(joinPath(ctx.cwd, fname), r.body);
      return { code: 0, out: '', err: info + (quiet ? '' : "saving to '" + fname + "'\n" + fname + '              100% |********************************|   ' + r.body.length + '  0:00:00 ETA\n' + "'" + fname + "' saved\n") };
    }
    pingCmd(a, c, ctx) {
      let count = 4; let host = null; let busy = ctx.family === 'alpine' || ctx.family === 'busybox';
      for (let i = 0; i < a.length; i++) { if (a[i] === '-c') count = Number(a[++i]); else if (a[i] === '-W' || a[i] === '-w' || a[i] === '-i') i++; else if (/^-c\d+$/.test(a[i])) count = Number(a[i].slice(2)); else if (!a[i].startsWith('-')) host = a[i]; }
      if (!host) return { code: 1, out: '', err: busy ? 'BusyBox v1.36.1 multi-call binary.\n\nUsage: ping [OPTIONS] HOST\n' : 'ping: usage error: Destination address required\n' };
      const r = this.resolveHost(c, host);
      if (r.error) return { code: busy ? 1 : 2, out: '', err: busy ? "ping: bad address '" + host + "'\n" : 'ping: ' + host + ': Name or service not known\n' };
      const ok = !r.unreachable && r.c && this.isRunning(r.c);
      const ip = r.ip;
      let out = busy ? 'PING ' + host + ' (' + ip + '): 56 data bytes\n' : 'PING ' + host + ' (' + ip + ') 56(84) bytes of data.\n';
      const times = [];
      if (ok) for (let i = 0; i < count; i++) { const t = (0.05 + ((hash32(host + i, 3) % 60) / 1000)).toFixed(3); times.push(Number(t)); out += busy ? '64 bytes from ' + ip + ': seq=' + i + ' ttl=64 time=' + t + ' ms\n' : '64 bytes from ' + (r.self ? 'localhost' : ip) + ' (' + ip + '): icmp_seq=' + (i + 1) + ' ttl=64 time=' + t + ' ms\n'; }
      const recv = ok ? count : 0;
      out += '\n--- ' + host + ' ping statistics ---\n';
      out += busy ? count + ' packets transmitted, ' + recv + ' packets received, ' + (ok ? 0 : 100) + '% packet loss\n' : count + ' packets transmitted, ' + recv + ' received, ' + (ok ? 0 : 100) + '% packet loss, time ' + (count - 1) * 1001 + 'ms\n';
      if (ok) { const mn = Math.min(...times), mx = Math.max(...times), av = times.reduce((s, x) => s + x, 0) / times.length; out += busy ? 'round-trip min/avg/max = ' + mn.toFixed(3) + '/' + av.toFixed(3) + '/' + mx.toFixed(3) + ' ms\n' : 'rtt min/avg/max/mdev = ' + mn.toFixed(3) + '/' + av.toFixed(3) + '/' + mx.toFixed(3) + '/0.010 ms\n'; }
      if (!ok) this.tick(count);
      return { code: ok ? 0 : 1, out };
    }
    dnsServer(c) { return Object.keys(c.networks).some((n) => { const net = this.findNetwork(n); return net && !net.builtin; }) ? '127.0.0.11' : '192.168.65.7'; }
    nslookupCmd(a, c) {
      const host = a.filter((x) => !x.startsWith('-'))[0];
      if (!host) return { code: 1, out: '', err: 'Usage: nslookup HOST [DNS_SERVER]\n' };
      const srv = this.dnsServer(c);
      const head = 'Server:\t\t' + srv + '\nAddress:\t' + srv + ':53\n\n';
      const r = this.resolveHost(c, host);
      if (r.error || r.self && host !== 'localhost') return { code: 1, out: head + '** server can\'t find ' + host + ': NXDOMAIN\n\n** server can\'t find ' + host + ': NXDOMAIN\n\n' };
      return { code: 0, out: head + 'Non-authoritative answer:\nName:\t' + host + '\nAddress: ' + r.ip + '\n\n' };
    }

    /* ---------- comandos dentro de contenedores ---------- */
    pkgBins(pkg) {
      const map = { curl: 'curl', wget: 'wget', 'iputils-ping': 'ping', iputils: 'ping', procps: 'ps top free', dnsutils: 'nslookup dig', 'bind-tools': 'nslookup dig', 'net-tools': 'netstat ifconfig', vim: 'vim vi', nano: 'nano', git: 'git', tini: 'tini', 'postgresql-client': 'psql pg_isready', 'default-mysql-client': 'mysql', 'mysql-client': 'mysql', 'redis-tools': 'redis-cli', redis: 'redis-cli redis-server', python3: 'python3 python', 'python3-pip': 'pip pip3', 'py3-pip': 'pip pip3', nodejs: 'node', npm: 'npm npx', 'build-essential': 'gcc g++ make', 'build-base': 'gcc g++ make', gcc: 'gcc', make: 'make', unzip: 'unzip', zip: 'zip', jq: 'jq', less: 'less', bash: 'bash', iproute2: 'ip ss', 'netcat-openbsd': 'nc', 'netcat-traditional': 'nc', telnet: 'telnet', htop: 'htop', openssl: 'openssl', 'ca-certificates': '', sqlite3: 'sqlite3', file: 'file', gnupg: 'gpg', gosu: 'gosu', sudo: 'sudo', 'shadow': 'useradd groupadd' };
      return map[pkg] != null ? map[pkg].split(' ').filter(Boolean) : null;
    }
    // Ejecuta argv (ya expandido) en un contexto de contenedor o de build.
    runArgv(argv, ctx, input, viaShell) {
      const b0 = argv[0]; const b = basename(b0); const a = argv.slice(1);
      const fsv = ctx.fs; const busy = ctx.family === 'alpine' || ctx.family === 'busybox';
      const bins = ctx.where === 'build' ? ctx.build.bins : this.binsOf(ctx.c);
      const shellBuiltins = ['cd', 'export', 'set', 'unset', 'exit', 'echo', 'printf', 'pwd', 'true', 'false', 'test', '[', ':', 'source', '.', 'read', 'type', 'command', 'trap', 'umask', 'wait', 'kill'];
      const isBuiltin = viaShell && shellBuiltins.includes(b0);
      if (!isBuiltin && !(b0.includes('/') ? (fsv.isFile(joinPath(ctx.cwd, b0)) || bins.includes(b)) : bins.includes(b0))) return { code: 127, out: '', err: '', ociNotFound: b0 };
      const gnu = !busy;
      const perm = (p) => ctx.user !== 'root' && ctx.user !== '0' && !isUnder(p, '/tmp') && !isUnder(p, ctx.vars.HOME || '/nonexistent') && !(ctx.where === 'container' && this.userOwnedPath(ctx, p));
      switch (b) {
        case 'echo': {
          let n = false; const w = a.slice();
          while (w.length && /^-[neE]+$/.test(w[0])) { if (w[0].includes('n')) n = true; w.shift(); }
          return { code: 0, out: w.join(' ').replace(/\\n/g, busy || !viaShell ? '\n' : '\\n') + (n ? '' : '\n') };
        }
        case 'printf': { let s = (a[0] || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'); let i = 1; s = s.replace(/%[sd]/g, () => a[i++] || ''); return { code: 0, out: s }; }
        case 'pwd': return { code: 0, out: ctx.cwd + '\n' };
        case 'cd': { const t = joinPath(ctx.cwd, a[0] || ctx.vars.HOME || '/'); if (!fsv.isDir(t)) return { code: 2, out: '', err: (ctx.shellName || 'sh') + ': 1: cd: can\'t cd to ' + a[0] + '\n' }; ctx.cwd = t; return { code: 0, out: '' }; }
        case 'export': a.forEach((kv) => { const i = kv.indexOf('='); if (i > 0) { ctx.vars[kv.slice(0, i)] = kv.slice(i + 1); if (ctx.build) ctx.build.runEnv[kv.slice(0, i)] = kv.slice(i + 1); } }); return { code: 0, out: '' };
        case 'unset': a.forEach((k) => delete ctx.vars[k]); return { code: 0, out: '' };
        case 'set': if (a.some((x) => /^-[a-z]*e/.test(x))) ctx.errexit = true; return { code: 0, out: '' };
        case 'exit': return { code: Number(a[0] || ctx.lastCode || 0), out: '', exit: true };
        case 'true': case ':': return { code: 0, out: '' };
        case 'false': return { code: 1, out: '' };
        case 'test': case '[': {
          const t = b === '[' ? a.slice(0, -1) : a;
          const p = (x) => joinPath(ctx.cwd, x);
          let ok = false;
          if (t[0] === '-f') ok = fsv.isFile(p(t[1])); else if (t[0] === '-d') ok = fsv.isDir(p(t[1])); else if (t[0] === '-e') ok = fsv.exists(p(t[1]));
          else if (t[0] === '-z') ok = !t[1]; else if (t[0] === '-n') ok = !!t[1]; else if (t[1] === '=' || t[1] === '==') ok = t[0] === t[2]; else if (t[1] === '!=') ok = t[0] !== t[2]; else ok = !!t[0];
          return { code: ok ? 0 : 1, out: '' };
        }
        case 'sleep': return { code: 0, out: '' };
        case 'env': case 'printenv': {
          if (b === 'printenv' && a.length) { const v = ctx.vars[a[0]]; return v == null ? { code: 1, out: '' } : { code: 0, out: v + '\n' }; }
          const keys = (ctx.envOrder || []).filter((k) => ctx.vars[k] != null);
          Object.keys(ctx.vars).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
          return { code: 0, out: keys.map((k) => k + '=' + ctx.vars[k] + '\n').join('') };
        }
        case 'whoami': return { code: 0, out: (/^\d+$/.test(ctx.user) ? (ctx.user === '0' ? 'root' : this.userNameByUid(ctx, ctx.user)) : ctx.user) + '\n' };
        case 'id': { const u = ctx.user === '0' ? 'root' : ctx.user; const uid = this.uidOf(ctx, u); return { code: 0, out: 'uid=' + uid + '(' + u + ') gid=' + uid + '(' + (u === 'root' ? 'root' : u) + ') groups=' + uid + '(' + (u === 'root' ? 'root' : u) + ')\n' }; }
        case 'hostname': return { code: 0, out: (ctx.c ? ctx.c.hostname : 'buildkitsandbox') + '\n' };
        case 'uname': { const h = ctx.c ? ctx.c.hostname : 'buildkitsandbox'; if (a.includes('-a')) return { code: 0, out: 'Linux ' + h + ' 6.8.0-49-generic #49-Ubuntu SMP PREEMPT_DYNAMIC Mon Nov  4 02:06:24 UTC 2024 x86_64 ' + (busy ? 'Linux' : 'GNU/Linux') + '\n' }; if (a.includes('-r')) return { code: 0, out: '6.8.0-49-generic\n' }; if (a.includes('-m')) return { code: 0, out: 'x86_64\n' }; return { code: 0, out: 'Linux\n' }; }
        case 'date': return { code: 0, out: new Date(this.now).toUTCString().replace(/^(\w+), (\d+) (\w+) (\d+) (.*) GMT$/, '$1 $3 $2 $5 UTC $4') + '\n' };
        case 'ls': return this.lsCmd(a, ctx, gnu ? 'gnu' : 'busybox');
        case 'cat': {
          if (!a.length) return { code: 0, out: input };
          let out = '', err = '', code = 0;
          for (const f of a) {
            if (f === '-') { out += input; continue; }
            const p = joinPath(ctx.cwd, f); const v = fsv.read(p);
            if (v === undefined) { code = 1; err += fsv.isDir(p) ? 'cat: ' + (busy ? 'read error: ' : f + ': ') + 'Is a directory\n' : busy ? "cat: can't open '" + f + "': No such file or directory\n" : 'cat: ' + f + ': No such file or directory\n'; } else out += v;
          }
          return { code, out, err };
        }
        case 'touch': case 'mkdir': case 'rm': case 'rmdir': {
          const flags = a.filter((x) => x.startsWith('-')).join('');
          for (const f of a.filter((x) => !x.startsWith('-'))) {
            const p = joinPath(ctx.cwd, f);
            let e = null;
            if (b === 'touch') { if (!fsv.exists(p)) e = perm(dirname(p)) ? 'Permission denied' : fsv.write(p, ''); }
            else if (b === 'mkdir') e = perm(p) ? 'Permission denied' : fsv.mkdir(p, flags.includes('p'));
            else { if (fsv.exists(p) || !flags.includes('f')) e = fsv.remove(p, /r/i.test(flags) || b === 'rmdir'); }
            if (e) {
              const verb = { touch: "cannot touch '" + f + "'", mkdir: "cannot create directory '" + f + "'", rm: "cannot remove '" + f + "'", rmdir: "failed to remove '" + f + "'" }[b];
              return { code: 1, out: '', err: busy ? b + ': ' + (b === 'mkdir' ? "can't create directory '" + f + "'" : f) + ': ' + e + '\n' : b + ': ' + verb + ': ' + e + '\n' };
            }
          }
          return { code: 0, out: '' };
        }
        case 'cp': case 'mv': {
          const fl = a.filter((x) => !x.startsWith('-'));
          const src = joinPath(ctx.cwd, fl[0] || ''); let dst = joinPath(ctx.cwd, fl[1] || '');
          if (fsv.isDir(dst)) dst = joinPath(dst, basename(src));
          const items = fsv.walk(src);
          if (!items.length) return { code: 1, out: '', err: b + ": cannot stat '" + fl[0] + "': No such file or directory\n" };
          for (const it of items) { const rel = relTo(it.path, src); const tp = rel ? joinPath(dst, rel) : dst; fsv.mkdir(dirname(tp), true); const e = fsv.write(tp, it.content); if (e) return { code: 1, out: '', err: b + ": cannot create regular file '" + tp + "': " + e + '\n' }; }
          if (b === 'mv') fsv.remove(src, true);
          return { code: 0, out: '' };
        }
        case 'chmod': case 'chown': case 'chgrp': case 'ln': case 'tar': case 'gzip': case 'gunzip': case 'unzip': case 'kill': case 'trap': case 'umask': case 'wait': case 'update-ca-certificates': case 'ldconfig': case 'gpg': case 'vi': case 'vim': case 'nano': case 'source': case '.': case 'read':
          if ((b === 'chown' || b === 'chmod') && a.length >= 2) { const f = a.filter((x) => !x.startsWith('-')).slice(1); for (const x of f) if (!fsv.exists(joinPath(ctx.cwd, x))) return { code: 1, out: '', err: b + ": cannot access '" + x + "': No such file or directory\n" }; }
          return { code: 0, out: '' };
        case 'grep': case 'head': case 'tail': case 'wc': case 'sort': case 'uniq': case 'sed': case 'tee': case 'cut': case 'tr': return this.textUtil(b, a, input, ctx);
        case 'jq': return this.jqCmd(a, input);
        case 'which': { const x = a[0]; if (x && bins.includes(x)) return { code: 0, out: (['python', 'python3', 'pip', 'pip3', 'node', 'npm', 'gunicorn', 'flask'].includes(x) ? '/usr/local/bin/' : '/usr/bin/') + x + '\n' }; return { code: 1, out: '' }; }
        case 'type': case 'command': return bins.includes(a[a.length - 1]) ? { code: 0, out: a[a.length - 1] + ' is /usr/bin/' + a[a.length - 1] + '\n' } : { code: 1, out: '', err: (ctx.shellName || 'sh') + ': ' + a[a.length - 1] + ': not found\n' };
        case 'find': {
          const start = joinPath(ctx.cwd, a[0] && !a[0].startsWith('-') ? a[0] : '.');
          const ni = a.indexOf('-name'); const re = ni >= 0 ? globToRegex(a[ni + 1]) : null;
          const res = [start];
          const rec = (d) => fsv.list(d).forEach((e) => { const p = joinPath(d, e.name); res.push(p); if (e.dir) rec(p); });
          if (fsv.isDir(start)) rec(start);
          const rel = a[0] && !a[0].startsWith('/') ? (a[0] || '.') : null;
          return { code: 0, out: res.filter((p) => !re || re.test(basename(p))).map((p) => (rel ? (p === start ? rel : rel.replace(/\/$/, '') + '/' + relTo(p, start)) : p) + '\n').join('') };
        }
        case 'df': return { code: 0, out: 'Filesystem                Size      Used Available Use% Mounted on\noverlay                  97.9G     23.4G     69.5G  25% /\ntmpfs                    64.0M         0     64.0M   0% /dev\nshm                      64.0M         0     64.0M   0% /dev/shm\n' };
        case 'free': return { code: 0, out: '               total        used        free      shared  buff/cache   available\nMem:            7938        2301        3012          12        2625        5402\nSwap:           2047           0        2047\n' };
        case 'ps': return this.psInside(ctx, a);
        case 'top': return { code: 1, out: '', err: 'top: failed tty get\n' };
        case 'ping': return this.pingCmd(a, ctx.c, ctx);
        case 'nslookup': return this.nslookupCmd(a, ctx.c);
        case 'dig': { const r = this.resolveHost(ctx.c, a.filter((x) => !x.startsWith('+') && !x.startsWith('-'))[0] || ''); return { code: 0, out: r.ip && !r.error ? (a.includes('+short') ? r.ip + '\n' : ';; ANSWER SECTION:\n' + a[0] + '.\t\t600\tIN\tA\t' + r.ip + '\n') : '' }; }
        case 'getent': {
          if (a[0] !== 'hosts' && a[0] !== 'ahosts') return { code: 1, out: '' };
          const r = this.resolveHost(ctx.c, a[1] || '');
          if (r.error || !r.ip) return { code: 2, out: '' };
          return { code: 0, out: (r.ip + '      ').slice(0, Math.max(16, r.ip.length + 1)) + (r.self && a[1] === 'localhost' ? 'localhost' : a[1]) + '\n' };
        }
        case 'curl': return ctx.where === 'build' ? this.buildNet(ctx, 'curl', a) : this.curlCmd(a, ctx.c, ctx);
        case 'wget': return ctx.where === 'build' ? this.buildNet(ctx, 'wget', a) : this.wgetCmd(a, ctx.c, ctx);
        case 'nc': { const host = a.filter((x) => !x.startsWith('-'))[0]; const port = Number(a.filter((x) => !x.startsWith('-'))[1]); const r = this.resolveHost(ctx.c, host || ''); if (r.error) return { code: 1, out: '', err: 'nc: getaddrinfo for host "' + host + '" port ' + port + ': Name or service not known\n' }; const ok = r.c && this.isRunning(r.c) && r.c.listeners.some((l) => l.port === port) && !r.unreachable; return ok ? { code: 0, out: '', err: a.includes('-v') ? 'Connection to ' + host + ' (' + r.ip + ') ' + port + ' port [tcp/*] succeeded!\n' : '' } : { code: 1, out: '', err: a.includes('-v') ? 'nc: connect to ' + host + ' (' + r.ip + ') port ' + port + ' (tcp) failed: Connection refused\n' : '' }; }
        case 'sh': case 'bash': case 'ash': case 'dash': {
          const ci = a.indexOf('-c');
          const sub = Object.assign({}, ctx, { shellName: b, errexit: false });
          if (ci >= 0) return this.runScript(a[ci + 1] || '', sub);
          if (a.length) { const s = fsv.read(joinPath(ctx.cwd, a[0])); if (s == null) return { code: 127, out: '', err: b + ': 0: cannot open ' + a[0] + ': No such file\n' }; return this.runScript(s, sub); }
          if (input) return this.runScript(input, sub);
          return { code: 0, out: '', session: 'shell' };
        }
        case 'python': case 'python3': case 'pip': case 'pip3': return this.pythonCmd(b, a, ctx, input);
        case 'node': case 'npm': case 'npx': case 'yarn': return this.nodeCmd(b, a, ctx);
        case 'apt-get': case 'apt': case 'apk': return this.pkgCmd(b, a, ctx);
        case 'useradd': case 'adduser': case 'groupadd': case 'addgroup': return this.userCmd(b, a, ctx);
        case 'nginx': {
          const ver = ctx.vars.NGINX_VERSION || '1.27.3';
          if (a.includes('-v')) return { code: 0, out: '', err: 'nginx version: nginx/' + ver + '\n' };
          if (a.includes('-V')) return { code: 0, out: '', err: 'nginx version: nginx/' + ver + '\nbuilt by gcc 12.2.0 (Debian 12.2.0-14)\n' };
          if (a.includes('-t') || a.includes('-s')) {
            const conf = ctx.c ? this.nginxConfig(ctx.c) : { errors: [] };
            if (conf.errors.length) return { code: 1, out: '', err: 'nginx: [emerg] ' + conf.errors[0] + '\nnginx: configuration file /etc/nginx/nginx.conf test failed\n' };
            if (a.includes('-s')) return { code: 0, out: '', err: logTime(this.now) + ' [notice] 40#40: signal process started\n' };
            return { code: 0, out: '', err: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful\n' };
          }
          return { code: 1, out: '', err: logTime(this.now) + ' [emerg] 40#40: bind() to 0.0.0.0:80 failed (98: Address already in use)\nnginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)\n' };
        }
        case 'httpd': return a.includes('-v') ? { code: 0, out: 'Server version: Apache/2.4.62 (Unix)\nServer built:   Nov  5 2024 00:00:00\n' } : { code: 1, out: '', err: '(98)Address already in use: AH00072: make_sock: could not bind to address 0.0.0.0:80\n' };
        case 'apachectl': return { code: 0, out: 'Syntax OK\n' };
        case 'pg_isready': case 'psql': return this.pgCmd(b, a, ctx, input);
        case 'mysql': case 'mysqladmin': return this.mysqlCmd(b, a, ctx, input);
        case 'redis-cli': return this.redisCmd(a, ctx);
        case 'mongosh': case 'mongo': return { code: 0, out: a.includes('--eval') ? '{ ok: 1 }\n' : 'Current Mongosh Log ID:\t' + hex64('mongo' + this.seq).slice(0, 24) + '\nConnecting to:\t\tmongodb://127.0.0.1:27017/?directConnection=true\nUsing MongoDB:\t\t7.0.16\nUsing Mongosh:\t\t2.3.4\n', session: a.includes('--eval') ? undefined : 'mongosh' };
        case 'go': {
          if (a[0] === 'version') return { code: 0, out: 'go version go' + (ctx.vars.GOLANG_VERSION || '1.21.13') + ' linux/amd64\n' };
          if (a[0] === 'mod') return fsv.isFile(joinPath(ctx.cwd, 'go.mod')) ? { code: 0, out: '' } : { code: 1, out: '', err: 'go: go.mod file not found in current directory or any parent directory; see \'go help modules\'\n' };
          if (a[0] === 'build') { const oi = a.indexOf('-o'); const outp = joinPath(ctx.cwd, oi > 0 ? a[oi + 1] : basename(ctx.cwd)); if (!fsv.list(ctx.cwd).some((e) => e.name.endsWith('.go'))) return { code: 1, out: '', err: 'no Go files in ' + ctx.cwd + '\n' }; fsv.mkdir(dirname(outp), true); fsv.write(outp, '\u007fELF go-binary'); if (ctx.build) ctx.build.extraSize += 8200000; return { code: 0, out: '' }; }
          return { code: 0, out: '' };
        }
        case 'gcc': case 'g++': case 'make': case 'git': case 'unzip2': return { code: 0, out: '' };
        case 'tini': case 'gosu': case 'dumb-init': return { code: 0, out: '' };
        case 'hello': return { code: 0, out: HELLO_MSG };
        default:
          if (b0.includes('/') && fsv.isFile(joinPath(ctx.cwd, b0))) { const s = fsv.read(joinPath(ctx.cwd, b0)); if (/^#!/.test(s)) return this.runScript(s.replace(/^#![^\n]*\n/, ''), Object.assign({}, ctx, { errexit: false })); return { code: 126, out: '', err: (ctx.shellName || 'sh') + ': 1: ' + b0 + ': Permission denied\n' }; }
          return { code: 0, out: '' };
      }
    }
    userOwnedPath(ctx, p) { const owned = ctx.c && ctx.c.owned ? ctx.c.owned : []; return owned.some((d) => isUnder(p, d)); }
    uidOf(ctx, u) { if (u === 'root') return 0; if (/^\d+$/.test(u)) return Number(u); const l = (ctx.fs.read('/etc/passwd') || '').split('\n').find((x) => x.split(':')[0] === u); return l ? Number(l.split(':')[2]) : 1000; }
    userNameByUid(ctx, uid) { const l = (ctx.fs.read('/etc/passwd') || '').split('\n').find((x) => x.split(':')[2] === String(uid)); return l ? l.split(':')[0] : 'whoami: unknown uid ' + uid; }
    psInside(ctx, a) {
      const c = ctx.c; if (!c) return { code: 0, out: '' };
      const argv = (c.entrypoint || []).concat(c.cmd || []);
      const main = argv.join(' ');
      const procs = [[1, this.userOf(c), main]];
      const l = c.listeners[0];
      if (l && l.type === 'nginx') { procs[0][2] = 'nginx: master process nginx -g daemon off;'; procs.push([29, 'nginx', 'nginx: worker process'], [30, 'nginx', 'nginx: worker process']); }
      if (l && l.framework === 'gunicorn') procs.push([7, this.userOf(c), 'gunicorn: worker [app]']);
      if (l && l.proto === 'postgres') procs.push([27, 'postgres', 'postgres: checkpointer'], [28, 'postgres', 'postgres: background writer']);
      procs.push([40, ctx.user, 'ps ' + a.join(' ')]);
      if (ctx.family === 'alpine' || ctx.family === 'busybox') return { code: 0, out: 'PID   USER     TIME  COMMAND\n' + procs.map((p) => String(p[0]).padStart(5) + ' ' + String(p[1]).padEnd(8) + '  0:00 ' + p[2] + '\n').join('') };
      if (a.join('').includes('aux')) return { code: 0, out: 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n' + procs.map((p) => String(p[1]).padEnd(8) + String(p[0]).padStart(7) + '  0.0  0.1  11440  7680 ?        Ss   10:00   0:00 ' + p[2] + '\n').join('') };
      return { code: 0, out: 'UID          PID    PPID  C STIME TTY          TIME CMD\n' + procs.map((p) => String(p[1]).padEnd(8) + String(p[0]).padStart(8) + '       0  0 10:00 ?        00:00:00 ' + p[2] + '\n').join('') };
    }
    buildNet(ctx, b, a) {
      const url = a.filter((x) => /^https?:\/\//.test(x))[0];
      if (!url) return { code: 0, out: '' };
      if (/localhost|127\.0\.0\.1/.test(url)) return b === 'curl' ? { code: 7, out: '', err: 'curl: (7) Failed to connect to localhost port 80 after 0 ms: Couldn\'t connect to server\n' } : { code: 1, out: '', err: 'wget: can\'t connect to remote host (127.0.0.1): Connection refused\n' };
      const oi = a.indexOf('-o') >= 0 ? a.indexOf('-o') : a.indexOf('-O');
      if (oi >= 0 && a[oi + 1] && a[oi + 1] !== '-') ctx.fs.write(joinPath(ctx.cwd, a[oi + 1]), 'descargado de ' + url + '\n');
      return { code: 0, out: '' };
    }
    pythonCmd(b, a, ctx, input) {
      const pyv = ctx.vars.PYTHON_VERSION || '3.12.8';
      const pipList = () => (ctx.build ? ctx.build.pip : this.pipOf(ctx.c));
      if (b === 'pip' || b === 'pip3' || (a[0] === '-m' && a[1] === 'pip')) {
        const args = b.startsWith('pip') ? a : a.slice(2);
        if (args[0] === '--version' || args[0] === '-V') return { code: 0, out: 'pip 24.3.1 from /usr/local/lib/python' + pyv.slice(0, 4) + '/site-packages/pip (python ' + pyv.slice(0, 4) + ')\n' };
        if (args[0] === 'list' || args[0] === 'freeze') return { code: 0, out: (args[0] === 'list' ? 'Package    Version\n---------- -------\n' : '') + pipList().map((p) => p + (args[0] === 'list' ? '  1.0.0' : '==1.0.0')).concat(args[0] === 'list' ? ['pip        24.3.1'] : []).join('\n') + '\n' };
        if (args[0] !== 'install') return { code: 0, out: '' };
        const pk = []; let req = null;
        for (let i = 1; i < args.length; i++) { if (args[i] === '-r' || args[i] === '--requirement') req = args[++i]; else if (args[i].startsWith('-')) { if (['--target', '-t', '--prefix', '-i', '--index-url'].includes(args[i])) i++; } else pk.push(args[i]); }
        if (req) {
          const t = ctx.fs.read(joinPath(ctx.cwd, req));
          if (t === undefined) return { code: 1, out: '', err: "ERROR: Could not open requirements file: [Errno 2] No such file or directory: '" + req + "'\n" };
          t.split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean).forEach((l) => pk.push(l));
        }
        if (!pk.length) return { code: 1, out: '', err: 'ERROR: You must give at least one requirement to install (see "pip help install")\n' };
        const names = pk.map((p) => p.split(/[=<>~![;\s]/)[0].toLowerCase());
        const target = ctx.build ? ctx.build.pip : ctx.c.pip;
        names.forEach((n) => { if (!target.includes(n)) target.push(n); });
        const addBins = names.filter((n) => ['gunicorn', 'flask', 'uvicorn', 'django-admin', 'celery', 'pytest'].includes(n));
        if (ctx.build) { addBins.forEach((x) => { if (!ctx.build.bins.includes(x)) ctx.build.bins.push(x); }); ctx.build.extraSize += names.length * 6500000 * (a.includes('--no-cache-dir') ? 1 : 1.35); }
        else addBins.forEach((x) => { if (!ctx.c.extraBins.includes(x)) ctx.c.extraBins.push(x); });
        return { code: 0, out: names.map((n) => 'Collecting ' + n + '\n  Downloading ' + n + '-1.0.0-py3-none-any.whl (101 kB)\n').join('') + 'Installing collected packages: ' + names.join(', ') + '\nSuccessfully installed ' + names.map((n) => n + '-1.0.0').join(' ') + '\n', err: ctx.user === 'root' && !ctx.build ? 'WARNING: Running pip as the \'root\' user can result in broken permissions and conflicting behaviour with the system package manager. It is recommended to use a virtual environment instead: https://pip.pypa.io/warnings/venv\n' : '' };
      }
      if (a[0] === '--version' || a[0] === '-V') return { code: 0, out: 'Python ' + pyv + '\n' };
      if (a[0] === '-m' && a[1] === 'json.tool') { try { return { code: 0, out: JSON.stringify(JSON.parse(input), null, 4) + '\n' }; } catch (e) { return { code: 1, out: '', err: 'Expecting value: line 1 column 1 (char 0)\n' }; } }
      if (a[0] === '-m' && a[1] === 'venv') { const d = joinPath(ctx.cwd, a[2] || 'venv'); ctx.fs.mkdir(d + '/bin', true); ctx.fs.write(d + '/bin/python', ''); if (ctx.build) ctx.build.extraSize += 12000000; return { code: 0, out: '' }; }
      if (a[0] === '-c') return this.pyMini(a[1] || '', ctx);
      if (a[0] && !a[0].startsWith('-')) {
        const path = joinPath(ctx.cwd, a[0]); const src = ctx.fs.read(path);
        if (src == null) return { code: 2, out: '', err: b + ": can't open file '" + path + "': [Errno 2] No such file or directory\n" };
        if (ctx.c) { const miss = this.pyMissing(ctx.c, src, path); if (miss) return { code: 1, out: '', err: miss }; }
        return { code: 0, out: this.pyPrints(src, ctx.vars) };
      }
      return { code: 0, out: '', session: 'python' };
    }
    pyMini(code, ctx) {
      const src = String(code).replace(/;\s*/g, '\n');
      let out = '';
      const tryM = /try\s*:([\s\S]*?)except[^:]*:([\s\S]*?)(?:finally\s*:([\s\S]*))?$/.exec(src);
      const evalBlock = (block) => {
        let o = ''; let err = null;
        for (const raw of block.split('\n')) {
          const ln = raw.trim();
          if (!ln || /^(import|from)\s/.test(ln)) {
            const im = /^import\s+(\w+)|^from\s+(\w+)/.exec(ln);
            if (im && THIRD_PY[im[1] || im[2]] && ctx.c && !this.pipOf(ctx.c).includes(im[1] || im[2])) { err = "ModuleNotFoundError: No module named '" + (im[1] || im[2]) + "'"; break; }
            continue;
          }
          let m;
          if ((m = /socket\.gethostbyname\(\s*["']([^"']+)["']\s*\)/.exec(ln))) {
            const r = this.resolveHost(ctx.c, m[1]);
            if (r.error) { err = 'socket.gaierror: [Errno -2] Name or service not known'; break; }
            if (/^print\(/.test(ln)) o += r.ip + '\n';
            continue;
          }
          if ((m = /\.connect\(\s*\(\s*["']([^"']+)["']\s*,\s*(\d+)\s*\)\s*\)/.exec(ln))) {
            const r = this.resolveHost(ctx.c, m[1]);
            if (r.error) { err = '[Errno -2] Name or service not known'; break; }
            if (r.unreachable) { err = 'timed out'; break; }
            if (!r.c || !this.isRunning(r.c) || !r.c.listeners.some((l) => l.port === Number(m[2]))) { err = '[Errno 111] Connection refused'; break; }
            continue;
          }
          if ((m = /^print\((.*)\)$/.exec(ln))) {
            const arg = m[1].trim();
            const lit = this.pyLiteral(arg, src, ctx.vars);
            if (lit) o += lit.body.replace(/\{e\}/g, '') + '\n';
            else if (/^[\d\s+\-*/().]+$/.test(arg)) { const v = this.arith(arg); o += (v == null ? arg : v) + '\n'; }
            else if ((m = /^os\.(?:environ\.get|getenv)\(\s*["'](\w+)["']/.exec(arg))) o += (ctx.vars[m[1]] != null ? ctx.vars[m[1]] : 'None') + '\n';
            else { const lm = /^(["'])(.*?)\1\s*,\s*(.*)$/.exec(arg); if (lm) o += lm[2] + ' ' + (/\[/.test(lm[3]) ? '[]' : lm[3]) + '\n'; }
          }
        }
        return { o, err };
      };
      if (tryM) {
        const r = evalBlock(tryM[1]);
        out += r.o;
        if (r.err) { const ex = evalBlock(tryM[2]); out += ex.o.replace(/Error: \n/, 'Error: ' + r.err + '\n'); if (/\{e\}/.test(tryM[2]) && !/Error: \S/.test(out)) out = out.replace(/\n$/, '') + r.err + '\n'; }
        if (tryM[3]) out += evalBlock(tryM[3]).o;
        return { code: 0, out };
      }
      const r = evalBlock(src);
      if (r.err) return { code: 1, out: r.o, err: 'Traceback (most recent call last):\n  File "<string>", line 1, in <module>\n' + r.err + '\n' };
      return { code: 0, out: r.o };
    }
    arith(expr) {
      // evaluador aritmético seguro (+ - * / paréntesis) sin eval
      const toks = String(expr).match(/\d+(?:\.\d+)?|[-+*/()]/g) || []; let i = 0;
      const peek = () => toks[i]; const next = () => toks[i++];
      const factor = () => { const t = next(); if (t === '(') { const v = sum(); next(); return v; } if (t === '-') return -factor(); return Number(t); };
      const term = () => { let v = factor(); while (peek() === '*' || peek() === '/') { const op = next(); const r = factor(); v = op === '*' ? v * r : v / r; } return v; };
      const sum = () => { let v = term(); while (peek() === '+' || peek() === '-') { const op = next(); const r = term(); v = op === '+' ? v + r : v - r; } return v; };
      try { const v = sum(); return Number.isFinite(v) ? (Number.isInteger(v) ? v : Number(v.toFixed(10))) : null; } catch (e) { return null; }
    }
    nodeCmd(b, a, ctx) {
      const nv = ctx.vars.NODE_VERSION || '20.18.1';
      if (b === 'node') {
        if (a[0] === '-v' || a[0] === '--version') return { code: 0, out: 'v' + nv + '\n' };
        if (a[0] === '-e' || a[0] === '-p') { const logs = this.jsLogs(a[1] || '', ctx.vars); if (a[0] === '-p') { const v = this.arith(a[1] || ''); return { code: 0, out: (v != null ? v : a[1]) + '\n' }; } return { code: 0, out: logs }; }
        if (a[0]) { const path = joinPath(ctx.cwd, a[0]); const src = ctx.fs.read(path) || ctx.fs.read(path + '.js'); if (src == null) return { code: 1, out: '', err: "Error: Cannot find module '" + path + "'\n" }; return { code: 0, out: this.jsLogs(src, ctx.vars) }; }
        return { code: 0, out: '', session: 'node' };
      }
      if (b === 'npm' || b === 'yarn') {
        if (a[0] === '-v' || a[0] === '--version') return { code: 0, out: (b === 'npm' ? '10.8.2' : '1.22.22') + '\n' };
        const sub = a[0] || 'install';
        if (['install', 'i', 'ci', 'add'].includes(sub) || b === 'yarn' && !a.length) {
          const pkgPath = joinPath(ctx.cwd, 'package.json');
          const t = ctx.fs.read(pkgPath);
          if (t === undefined && sub !== 'add' && !(sub === 'install' && a.length > 1)) return { code: 254, out: '', err: 'npm error code ENOENT\nnpm error syscall open\nnpm error path ' + pkgPath + '\nnpm error errno -2\nnpm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open \'' + pkgPath + '\'\n' };
          if (sub === 'ci' && ctx.fs.read(joinPath(ctx.cwd, 'package-lock.json')) === undefined) return { code: 1, out: '', err: 'npm error code EUSAGE\nnpm error\nnpm error The `npm ci` command can only install with an existing package-lock.json or\nnpm error npm-shrinkwrap.json with lockfileVersion >= 1. Run an install with npm@5 or\nnpm error later to generate a package-lock.json file, then try again.\n' };
          let deps = [];
          try { const p = JSON.parse(t || '{}'); deps = Object.keys(p.dependencies || {}).concat(a.includes('--omit=dev') || a.includes('--production') || a.includes('--only=production') ? [] : Object.keys(p.devDependencies || {})); } catch (e) { return { code: 1, out: '', err: 'npm error code EJSONPARSE\n' }; }
          a.slice(1).filter((x) => !x.startsWith('-')).forEach((x) => deps.push(x.replace(/@[^@/]*$/, '')));
          ctx.fs.mkdir(joinPath(ctx.cwd, 'node_modules'), true);
          deps.forEach((d) => { ctx.fs.mkdir(joinPath(ctx.cwd, 'node_modules/' + d), true); ctx.fs.write(joinPath(ctx.cwd, 'node_modules/' + d + '/package.json'), '{"name":"' + d + '"}'); });
          if (ctx.build) ctx.build.extraSize += 2500000 + deps.length * 3200000;
          return { code: 0, out: '\nadded ' + (deps.length * 23 + 1) + ' packages, and audited ' + (deps.length * 23 + 2) + ' packages in 3s\n\nfound 0 vulnerabilities\n' };
        }
        if (sub === 'run' && a[1] === 'build') { ctx.fs.mkdir(joinPath(ctx.cwd, 'dist'), true); ctx.fs.write(joinPath(ctx.cwd, 'dist/index.html'), '<!doctype html><html><body><div id="app"></div></body></html>\n'); return { code: 0, out: '\n> build\n> vite build\n\n✓ built in 1.20s\n' }; }
        if (sub === 'cache') return { code: 0, out: '' };
        return { code: 0, out: '' };
      }
      return { code: 0, out: '' };
    }
    pkgCmd(b, a, ctx) {
      const isApk = b === 'apk';
      const bins = ctx.build ? ctx.build.bins : ctx.c.extraBins;
      const root = ctx.user === 'root' || ctx.user === '0';
      if (!root) return isApk ? { code: 99, out: '', err: 'ERROR: Unable to lock database: Permission denied\nERROR: Failed to open apk database: Permission denied\n' } : { code: 100, out: '', err: 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n' };
      const state = ctx.build || ctx.c;
      if (!isApk) {
        const sub = a.filter((x) => !x.startsWith('-'))[0];
        if (sub === 'update') { state.aptUpdated = true; if (ctx.build) ctx.build.extraSize += 19000000; return { code: 0, out: 'Get:1 http://deb.debian.org/debian bookworm InRelease [151 kB]\nGet:2 http://deb.debian.org/debian bookworm-updates InRelease [55.4 kB]\nGet:3 http://deb.debian.org/debian-security bookworm-security InRelease [48.0 kB]\nGet:4 http://deb.debian.org/debian bookworm/main amd64 Packages [8789 kB]\nFetched 9306 kB in 1s (9104 kB/s)\nReading package lists...\n' }; }
        if (sub === 'clean' || sub === 'autoremove' || sub === 'upgrade') return { code: 0, out: 'Reading package lists...\n' };
        if (sub === 'install') {
          const pk = a.slice(a.indexOf('install') + 1).filter((x) => !x.startsWith('-')).map((x) => x.split('=')[0]);
          const yes = a.some((x) => /^-[a-z]*y/.test(x) || x === '--yes' || x === '--assume-yes');
          if (!state.aptUpdated && !(ctx.build && ctx.build.baseAptLists)) return { code: 100, out: 'Reading package lists...\nBuilding dependency tree...\nReading state information...\n', err: 'E: Unable to locate package ' + pk[0] + '\n' };
          const unknown = pk.find((p) => this.pkgBins(p) == null && !/^lib|-dev$/.test(p));
          if (unknown) return { code: 100, out: 'Reading package lists...\nBuilding dependency tree...\nReading state information...\n', err: 'E: Unable to locate package ' + unknown + '\n' };
          if (!yes) return { code: 1, out: 'Reading package lists...\nBuilding dependency tree...\nReading state information...\nThe following NEW packages will be installed:\n  ' + pk.join(' ') + '\n0 upgraded, ' + pk.length + ' newly installed, 0 to remove and 0 not upgraded.\nNeed to get 1250 kB of archives.\nAfter this operation, 3654 kB of additional disk space will be used.\nDo you want to continue? [Y/n] Abort.\n' };
          pk.forEach((p) => (this.pkgBins(p) || []).forEach((x) => { if (!bins.includes(x)) bins.push(x); }));
          if (ctx.build) ctx.build.extraSize += pk.length * 6800000;
          return { code: 0, out: 'Reading package lists...\nBuilding dependency tree...\nReading state information...\nThe following NEW packages will be installed:\n  ' + pk.join(' ') + '\n0 upgraded, ' + pk.length + ' newly installed, 0 to remove and 0 not upgraded.\n' + pk.map((p) => 'Setting up ' + p + ' (1.0-1) ...\n').join('') };
        }
        return { code: 0, out: '' };
      }
      const sub = a.filter((x) => !x.startsWith('-'))[0];
      if (sub === 'update') return { code: 0, out: 'fetch https://dl-cdn.alpinelinux.org/alpine/v3.20/main/x86_64/APKINDEX.tar.gz\nOK: 24164 distinct packages available\n' };
      if (sub === 'add') {
        const pk = a.slice(a.indexOf('add') + 1).filter((x) => !x.startsWith('-')).map((x) => x.split('=')[0]);
        const unknown = pk.find((p) => this.pkgBins(p) == null && !/^lib|-dev$/.test(p));
        if (unknown) return { code: 1, out: 'fetch https://dl-cdn.alpinelinux.org/alpine/v3.20/main/x86_64/APKINDEX.tar.gz\n', err: 'ERROR: unable to select packages:\n  ' + unknown + ' (no such package):\n    required by: world[' + unknown + ']\n' };
        pk.forEach((p) => (this.pkgBins(p) || []).forEach((x) => { if (!bins.includes(x)) bins.push(x); }));
        if (ctx.build) ctx.build.extraSize += pk.length * 2900000 * (a.includes('--no-cache') ? 1 : 1.25);
        return { code: 0, out: pk.map((p, i) => '(' + (i + 1) + '/' + pk.length + ') Installing ' + p + ' (1.0-r0)\n').join('') + 'OK: 12 MiB in 20 packages\n' };
      }
      return { code: 0, out: '' };
    }
    userCmd(b, a, ctx) {
      const fsv = ctx.fs;
      const names = a.filter((x, i) => !x.startsWith('-') && !(i > 0 && /^(-u|--uid|-g|--gid|-s|--shell|-G|--groups|-h|--home|-d|--home-dir|-c|--comment|-K|-k)$/.test(a[i - 1])));
      const name = names[names.length - 1];
      if (!name) return { code: 2, out: '', err: 'Usage: ' + b + ' [options] LOGIN\n' };
      const opt = (...keys) => { for (const k of keys) { const i = a.indexOf(k); if (i >= 0) return a[i + 1]; const eq = a.find((x) => x.startsWith(k + '=')); if (eq) return eq.split('=')[1]; } return null; };
      if (b === 'groupadd' || b === 'addgroup') {
        const g = fsv.read('/etc/group') || '';
        if (g.split('\n').some((l) => l.split(':')[0] === name)) return { code: 9, out: '', err: b + ": group '" + name + "' already exists\n" };
        fsv.write('/etc/group', g + name + ':x:' + (opt('--gid', '-g') || 1000) + ':\n');
        return { code: 0, out: '' };
      }
      const p = fsv.read('/etc/passwd') || '';
      if (p.split('\n').some((l) => l.split(':')[0] === name)) return { code: 9, out: '', err: b + ": user '" + name + "' already exists\n" };
      const uid = opt('--uid', '-u') || String(1000 + (p.split('\n').filter((l) => /:x:1\d\d\d:/.test(l)).length));
      const gidOpt = b === 'adduser' ? opt('--gid', '-G') : opt('--gid', '-g');
      const g = fsv.read('/etc/group') || '';
      let gid = uid;
      if (gidOpt) {
        const gLine = g.split('\n').find((l) => { const cols = l.split(':'); return cols[0] === gidOpt || cols[2] === gidOpt; });
        gid = gLine ? (gLine.split(':')[2] || uid) : gidOpt;
      } else if (!g.split('\n').some((l) => l.split(':')[0] === name)) {
        fsv.write('/etc/group', g + name + ':x:' + uid + ':\n');
      }
      const home = '/home/' + name;
      fsv.write('/etc/passwd', p + name + ':x:' + uid + ':' + gid + '::' + home + ':' + (opt('--shell', '-s') || '/bin/sh') + '\n');
      if (a.includes('-m') || a.includes('--create-home') || b === 'adduser') fsv.mkdir(home, true);
      return { code: 0, out: '' };
    }

    /* ---------- PostgreSQL / MySQL / Redis simulados ---------- */
    dbTarget(ctx, host, port, proto) {
      if (!host || host === 'localhost' || host === '127.0.0.1') {
        const c = ctx.c;
        if (c && c.listeners.some((l) => l.proto === proto)) return { c };
        return { error: 'local' };
      }
      const r = this.resolveHost(ctx.c, host);
      if (r.error) return { error: 'resolve' };
      if (r.unreachable || !r.c || !this.isRunning(r.c)) return { error: 'refused', ip: r.ip };
      if (!r.c.listeners.some((l) => l.port === port)) return { error: 'refused', ip: r.ip };
      return { c: r.c, ip: r.ip };
    }
    pgCmd(b, a, ctx, input) {
      const opt = (s, l) => { for (let i = 0; i < a.length; i++) { if (a[i] === s || a[i] === l) return a[i + 1]; if (a[i].startsWith(s) && a[i].length > 2 && !a[i].startsWith('--')) return a[i].slice(2); if (l && a[i].startsWith(l + '=')) return a[i].slice(l.length + 1); } return null; };
      const host = opt('-h', '--host'); const port = Number(opt('-p', '--port') || 5432);
      const user = opt('-U', '--username') || ctx.vars.PGUSER || (ctx.user === '0' ? 'root' : ctx.user);
      const t = this.dbTarget(ctx, host, port, 'postgres');
      const sock = host ? 'server at "' + host + '" (' + (t.ip || host) + '), port ' + port : 'server on socket "/var/run/postgresql/.s.PGSQL.5432"';
      if (b === 'pg_isready') {
        if (t.error) return { code: 2, out: (host ? host + ':' + port : '/var/run/postgresql:5432') + ' - no response\n' };
        return { code: 0, out: (host ? host + ':' + port : '/var/run/postgresql:5432') + ' - accepting connections\n' };
      }
      if (t.error === 'resolve') return { code: 2, out: '', err: 'psql: error: could not translate host name "' + host + '" to address: Name or service not known\n' };
      if (t.error) return { code: 2, out: '', err: 'psql: error: connection to ' + sock + ' failed: ' + (host ? 'Connection refused\n\tIs the server running on that host and accepting TCP/IP connections?' : 'No such file or directory\n\tIs the server running locally and accepting connections on that socket?') + '\n' };
      const pc = t.c; const paths = this.pgPaths(pc); const pfs = this.containerFs(pc);
      let data; try { data = JSON.parse(pfs.read(paths.db) || '{}'); } catch (e) { data = { roles: {}, databases: {} }; }
      if (!data.roles || !data.roles[user]) return { code: 2, out: '', err: 'psql: error: connection to ' + sock + ' failed: FATAL:  role "' + user + '" does not exist\n' };
      const dbn = opt('-d', '--dbname') || a.filter((x, i) => !x.startsWith('-') && !(i > 0 && /^-[hpUdcf]$|^--(host|port|username|dbname|command|file)$/.test(a[i - 1])))[0] || user;
      if (!data.databases[dbn]) return { code: 2, out: '', err: 'psql: error: connection to ' + sock + ' failed: FATAL:  database "' + dbn + '" does not exist\n' };
      const cmdSql = opt('-c', '--command');
      const save = () => pfs.write(paths.db, JSON.stringify(data));
      const session = { kind: 'psql', c: pc, db: dbn, user, data, save };
      if (cmdSql != null) return this.sqlRun(session, cmdSql);
      if (input) return this.sqlRun(session, input);
      session.interactive = true;
      return { code: 0, out: 'psql (' + (envListToMap(pc.env).PG_VERSION || '16.6').split('-')[0] + ' (Debian ' + (envListToMap(pc.env).PG_VERSION || '16.6') + '))\nType "help" for help.\n\n', session: 'psql', sessionData: session };
    }
    mysqlCmd(b, a, ctx, input) {
      const opt = (s, l) => { for (let i = 0; i < a.length; i++) { if (a[i] === s || a[i] === l) return a[i + 1]; if (a[i].startsWith(s) && a[i].length > 2 && !a[i].startsWith('--')) return a[i].slice(2); if (l && a[i].startsWith(l + '=')) return a[i].slice(l.length + 1); } return null; };
      const host = opt('-h', '--host'); const user = opt('-u', '--user') || 'root'; const pass = opt('-p', '--password');
      const t = this.dbTarget(ctx, host, 3306, 'mysql');
      if (t.error) return { code: 1, out: '', err: "ERROR 2002 (HY000): Can't connect to " + (host ? "server on '" + host + "' (115)" : "local MySQL server through socket '/var/run/mysqld/mysqld.sock' (2)") + '\n' };
      const mfs = this.containerFs(t.c);
      let data; try { data = JSON.parse(mfs.read('/var/lib/mysql/sim-db.json') || '{}'); } catch (e) { data = { roles: {}, databases: {} }; }
      if (!data.roles[user] || (data.roles[user].password && data.roles[user].password !== pass)) return { code: 1, out: '', err: "ERROR 1045 (28000): Access denied for user '" + user + "'@'localhost' (using password: " + (pass ? 'YES' : 'NO') + ')\n' };
      if (b === 'mysqladmin') return { code: 0, out: a.includes('ping') ? 'mysqld is alive\n' : '' };
      const db = a.filter((x, i) => !x.startsWith('-') && !(i > 0 && /^-[hupe]$|^--(host|user|password|execute)$/.test(a[i - 1])))[0] || null;
      const session = { kind: 'mysql', c: t.c, db, user, data, save: () => mfs.write('/var/lib/mysql/sim-db.json', JSON.stringify(data)) };
      const sql = opt('-e', '--execute');
      if (sql != null) return this.sqlRun(session, sql);
      if (input) return this.sqlRun(session, input);
      session.interactive = true;
      return { code: 0, out: 'Welcome to the MySQL monitor.  Commands end with ; or \\g.\nServer version: 8.4.3 MySQL Community Server - GPL\n\n', session: 'mysql', sessionData: session };
    }
    redisCmd(a, ctx) {
      let host = null, port = 6379; const rest = [];
      for (let i = 0; i < a.length; i++) { if (a[i] === '-h') host = a[++i]; else if (a[i] === '-p') port = Number(a[++i]); else if (a[i] === '-a' || a[i] === '-n') i++; else rest.push(a[i]); }
      const t = this.dbTarget(ctx, host, port, 'redis');
      if (rest.includes('--version') || rest.includes('-v')) return { code: 0, out: 'redis-cli 7.4.1\n' };
      if (t.error) return { code: 1, out: 'Could not connect to Redis at ' + (host || '127.0.0.1') + ':' + port + ': ' + (t.error === 'resolve' ? 'Name or service not known' : 'Connection refused') + '\n' };
      const session = { kind: 'redis', c: t.c, host: host || '127.0.0.1', port };
      if (!rest.length) return { code: 0, out: '', session: 'redis', sessionData: session };
      return { code: 0, out: this.redisExec(session, rest) };
    }
    redisExec(s, args) {
      const fsv = this.containerFs(s.c);
      let store; try { store = JSON.parse(fsv.read('/data/dump.rdb') || '{}'); } catch (e) { store = {}; }
      const save = () => fsv.write('/data/dump.rdb', JSON.stringify(store));
      const cmd = (args[0] || '').toUpperCase();
      const q = (v) => (v == null ? '(nil)' : '"' + v + '"');
      switch (cmd) {
        case 'PING': return (args[1] ? q(args[1]) : 'PONG') + '\n';
        case 'SET': store[args[1]] = args[2]; save(); return 'OK\n';
        case 'GET': return q(store[args[1]]) + '\n';
        case 'DEL': { let n = 0; args.slice(1).forEach((k) => { if (k in store) { delete store[k]; n++; } }); save(); return '(integer) ' + n + '\n'; }
        case 'EXISTS': return '(integer) ' + args.slice(1).filter((k) => k in store).length + '\n';
        case 'INCR': store[args[1]] = String(Number(store[args[1]] || 0) + 1); save(); return '(integer) ' + store[args[1]] + '\n';
        case 'KEYS': { const re = globToRegex(args[1] || '*'); const ks = Object.keys(store).filter((k) => re.test(k)).sort(); return ks.length ? ks.map((k, i) => (i + 1) + ') ' + q(k)).join('\n') + '\n' : '(empty array)\n'; }
        case 'DBSIZE': return '(integer) ' + Object.keys(store).length + '\n';
        case 'FLUSHALL': case 'FLUSHDB': store = {}; save(); return 'OK\n';
        case 'SAVE': return 'OK\n';
        case 'INFO': return '# Server\r\nredis_version:7.4.1\r\nredis_mode:standalone\r\ntcp_port:6379\r\n';
        default: return "(error) ERR unknown command '" + args[0] + "', with args beginning with: " + args.slice(1).map((x) => "'" + x + "' ").join('') + '\n';
      }
    }
    // Motor SQL mínimo compartido por psql y mysql.
    sqlRun(s, text) {
      let out = '', err = '', code = 0;
      const stmts = []; let cur = ''; let q = null;
      for (const ch of String(text)) {
        if (q) { cur += ch; if (ch === q) q = null; continue; }
        if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
        if (ch === ';') { if (cur.trim()) stmts.push(cur.trim()); cur = ''; continue; }
        cur += ch;
      }
      if (cur.trim()) stmts.push(cur.trim());
      for (const st of stmts) {
        const r = this.sqlStmt(s, st);
        if (r.error) { err += (s.kind === 'mysql' ? 'ERROR ' + (r.mysqlCode || '1064 (42000)') + ' at line 1: ' : 'ERROR:  ') + r.error + '\n'; code = 1; if (s.kind === 'mysql') break; continue; }
        if (r.quit) return { code, out, err, quit: true };
        out += r.text || '';
      }
      return { code: s.kind === 'mysql' || !s.interactive ? code : 0, out, err };
    }
    sqlTable(s, cols, rows, numeric) {
      if (s.kind === 'mysql') {
        if (!rows.length) return 'Empty set (0.00 sec)\n\n';
        const w = cols.map((cName, i) => Math.max(strlen(cName), ...rows.map((r) => strlen(r[i] == null ? 'NULL' : r[i]))));
        const sep = '+' + w.map((x) => '-'.repeat(x + 2)).join('+') + '+\n';
        const row = (r, hdr) => '|' + r.map((v, i) => ' ' + (!hdr && numeric[i] ? String(v == null ? 'NULL' : v).padStart(w[i]) : String(v == null ? 'NULL' : v).padEnd(w[i])) + ' ').join('|') + '|\n';
        return sep + row(cols, true) + sep + rows.map((r) => row(r, false)).join('') + sep + rows.length + ' row' + (rows.length === 1 ? '' : 's') + ' in set (0.00 sec)\n\n';
      }
      const w = cols.map((cName, i) => Math.max(strlen(cName), ...rows.map((r) => strlen(r[i] == null ? '' : r[i]))));
      const center = (t, n) => { const l = Math.floor((n - strlen(t)) / 2); return ' '.repeat(l) + t + ' '.repeat(n - strlen(t) - l); };
      let o = cols.map((cName, i) => ' ' + center(cName, w[i]) + ' ').join('|').replace(/\s+$/, '') + '\n';
      o += w.map((x) => '-'.repeat(x + 2)).join('+') + '\n';
      rows.forEach((r) => { o += r.map((v, i) => ' ' + (numeric[i] ? String(v == null ? '' : v).padStart(w[i]) : String(v == null ? '' : v).padEnd(w[i])) + ' ').join('|').replace(/\s+$/, '') + '\n'; });
      return o + '(' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + ')\n\n';
    }
    sqlStmt(s, st) {
      const data = s.data; const my = s.kind === 'mysql';
      const dbObj = () => data.databases[s.db];
      let m;
      if (/^\\q$|^(quit|exit)$/i.test(st)) return { quit: true };
      if (/^\\l$/.test(st) || /^show\s+databases$/i.test(st)) { const names = Object.keys(data.databases).sort(); return { text: my ? this.sqlTable(s, ['Database'], names.map((n) => [n]), [false]) : this.sqlTable(s, ['Name', 'Owner', 'Encoding'], names.map((n) => [n, Object.keys(data.roles)[0], 'UTF8']), [false, false, false]).replace(/^/, '                                List of databases\n') }; }
      if ((m = /^(?:\\c|use)\s+(\w+)$/i.exec(st))) { if (!data.databases[m[1]]) return { error: my ? "Unknown database '" + m[1] + "'" : 'database "' + m[1] + '" does not exist', mysqlCode: '1049 (42000)' }; s.db = m[1]; return { text: my ? 'Database changed\n' : 'You are now connected to database "' + m[1] + '" as user "' + s.user + '".\n' }; }
      if (my && !s.db && !/^(create|show)\s+database/i.test(st) && !/^select\s+(version|1|now)/i.test(st)) return { error: 'No database selected', mysqlCode: '1046 (3D000)' };
      if ((m = /^create\s+database\s+(?:if\s+not\s+exists\s+)?(\w+)$/i.exec(st))) { if (data.databases[m[1]]) return { error: my ? "Can't create database '" + m[1] + "'; database exists" : 'database "' + m[1] + '" already exists', mysqlCode: '1007 (HY000)' }; data.databases[m[1]] = { tables: {} }; s.save(); return { text: my ? 'Query OK, 1 row affected (0.01 sec)\n\n' : 'CREATE DATABASE\n' }; }
      if (/^\\dt$/.test(st) || /^show\s+tables$/i.test(st)) {
        const ts = Object.keys(dbObj().tables).sort();
        if (!ts.length) return { text: my ? 'Empty set (0.00 sec)\n\n' : 'Did not find any relations.\n' };
        return { text: my ? this.sqlTable(s, ['Tables_in_' + s.db], ts.map((t) => [t]), [false]) : '         List of relations\n' + this.sqlTable(s, ['Schema', 'Name', 'Type', 'Owner'], ts.map((t) => ['public', t, 'table', s.user]), [false, false, false, false]) };
      }
      if (/^\\du$/.test(st)) return { text: this.sqlTable(s, ['Role name', 'Attributes'], Object.keys(data.roles).map((r) => [r, 'Superuser, Create role, Create DB']), [false, false]) };
      if (/^\\/.test(st)) return { text: '' };
      if ((m = /^select\s+version\(\)$/i.exec(st))) return { text: this.sqlTable(s, [my ? 'version()' : 'version'], [[my ? '8.4.3' : 'PostgreSQL ' + (envListToMap(s.c.env).PG_VERSION || '16.6').split('-')[0] + ' on x86_64-pc-linux-gnu']], [false]) };
      if ((m = /^select\s+(\d+)$/i.exec(st))) return { text: this.sqlTable(s, [my ? m[1] : '?column?'], [[m[1]]], [true]) };
      if ((m = /^select\s+(now\(\)|current_database\(\)|current_user)$/i.exec(st))) return { text: this.sqlTable(s, [m[1].replace(/\(\)/, '').toLowerCase()], [[m[1].startsWith('now') ? pgTime(this.now).replace(' UTC', '+00') : m[1].startsWith('current_d') ? s.db : s.user]], [false]) };
      const tables = dbObj().tables;
      const relErr = (t) => ({ error: my ? "Table '" + s.db + '.' + t + "' doesn't exist" : 'relation "' + t + '" does not exist', mysqlCode: '1146 (42S02)' });
      const parseVal = (v) => { v = v.trim(); if (/^'.*'$/s.test(v)) return v.slice(1, -1).replace(/''/g, "'"); if (/^null$/i.test(v)) return null; if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v); if (/^(true|false)$/i.test(v)) return /^t/i.test(v) ? 't' : 'f'; return v; };
      const splitTop = (str) => { const res = []; let d = 0, c2 = '', qq = false; for (const ch of str) { if (ch === "'") qq = !qq; if (!qq && ch === '(') d++; if (!qq && ch === ')') d--; if (!qq && d === 0 && ch === ',') { res.push(c2); c2 = ''; continue; } c2 += ch; } if (c2.trim()) res.push(c2); return res.map((x) => x.trim()); };
      if ((m = /^create\s+table\s+(if\s+not\s+exists\s+)?(\w+)\s*\(([\s\S]*)\)$/i.exec(st))) {
        const name = m[2].toLowerCase();
        if (tables[name]) { if (m[1]) return { text: my ? 'Query OK, 0 rows affected, 1 warning (0.00 sec)\n\n' : 'NOTICE:  relation "' + name + '" already exists, skipping\nCREATE TABLE\n' }; return { error: my ? "Table '" + name + "' already exists" : 'relation "' + name + '" already exists', mysqlCode: '1050 (42S01)' }; }
        const cols = splitTop(m[3]).filter((d) => !/^(primary|foreign|unique|constraint|check|key|index)\b/i.test(d)).map((d) => { const p = d.split(/\s+/); return { name: p[0].replace(/[`"]/g, '').toLowerCase(), type: (p[1] || 'text').toLowerCase(), serial: /serial|auto_increment/i.test(d) }; });
        tables[name] = { cols, rows: [], seq: 0 }; s.save();
        return { text: my ? 'Query OK, 0 rows affected (0.02 sec)\n\n' : 'CREATE TABLE\n' };
      }
      if ((m = /^drop\s+table\s+(if\s+exists\s+)?(\w+)$/i.exec(st))) { const n = m[2].toLowerCase(); if (!tables[n]) return m[1] ? { text: 'DROP TABLE\n' } : relErr(n); delete tables[n]; s.save(); return { text: my ? 'Query OK, 0 rows affected (0.01 sec)\n\n' : 'DROP TABLE\n' }; }
      if ((m = /^insert\s+into\s+(\w+)\s*(?:\(([^)]*)\))?\s*values\s*([\s\S]+)$/i.exec(st))) {
        const t = tables[m[1].toLowerCase()]; if (!t) return relErr(m[1]);
        const cols = m[2] ? m[2].split(',').map((x) => x.trim().replace(/[`"]/g, '').toLowerCase()) : t.cols.map((x) => x.name);
        for (const cn of cols) if (!t.cols.some((x) => x.name === cn)) return { error: my ? "Unknown column '" + cn + "' in 'field list'" : 'column "' + cn + '" of relation "' + m[1] + '" does not exist', mysqlCode: '1054 (42S22)' };
        const tuples = splitTop(m[3]).map((tp) => splitTop(tp.replace(/^\(|\)$/g, '')));
        for (const tp of tuples) {
          const row = {};
          t.cols.forEach((cd) => { if (cd.serial) { row[cd.name] = null; } });
          cols.forEach((cn, i) => { row[cn] = parseVal(tp[i] == null ? 'null' : tp[i]); });
          t.cols.forEach((cd) => { if (cd.serial && row[cd.name] == null) row[cd.name] = ++t.seq; });
          t.rows.push(row);
        }
        s.save();
        return { text: my ? 'Query OK, ' + tuples.length + ' row' + (tuples.length === 1 ? '' : 's') + ' affected (0.01 sec)\n\n' : 'INSERT 0 ' + tuples.length + '\n' };
      }
      const where = (t, w) => {
        if (!w) return () => true;
        const conds = w.split(/\s+and\s+/i).map((cnd) => /^(\w+)\s*(=|!=|<>|<=|>=|<|>|like)\s*(.+)$/i.exec(cnd.trim()));
        return (row) => conds.every((cm) => { if (!cm) return false; const v = row[cm[1].toLowerCase()]; const x = parseVal(cm[3]); switch (cm[2].toLowerCase()) { case '=': return v == x; case '!=': case '<>': return v != x; case '<': return v < x; case '>': return v > x; case '<=': return v <= x; case '>=': return v >= x; case 'like': return globToRegex(String(x).replace(/%/g, '*').replace(/_/g, '?')).test(String(v)); default: return false; } });
      };
      if ((m = /^select\s+([\s\S]+?)\s+from\s+(\w+)(?:\s+where\s+([\s\S]+?))?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/i.exec(st))) {
        const t = tables[m[2].toLowerCase()]; if (!t) return relErr(m[2]);
        let rows = t.rows.filter(where(t, m[3]));
        if (m[4]) { const k = m[4].toLowerCase(); rows = rows.slice().sort((x, y) => (x[k] < y[k] ? -1 : x[k] > y[k] ? 1 : 0)); if (m[5] && /desc/i.test(m[5])) rows.reverse(); }
        if (m[6]) rows = rows.slice(0, Number(m[6]));
        if (/^count\(\*\)$/i.test(m[1].trim())) return { text: this.sqlTable(s, [my ? 'count(*)' : 'count'], [[rows.length]], [true]) };
        const cols = m[1].trim() === '*' ? t.cols.map((x) => x.name) : m[1].split(',').map((x) => x.trim().toLowerCase());
        for (const cn of cols) if (!t.cols.some((x) => x.name === cn)) return { error: my ? "Unknown column '" + cn + "' in 'field list'" : 'column "' + cn + '" does not exist', mysqlCode: '1054 (42S22)' };
        const numeric = cols.map((cn) => /int|serial|numeric|decimal|real|double|float/.test((t.cols.find((x) => x.name === cn) || {}).type || ''));
        return { text: this.sqlTable(s, cols, rows.map((r) => cols.map((cn) => r[cn])), numeric) };
      }
      if ((m = /^delete\s+from\s+(\w+)(?:\s+where\s+([\s\S]+))?$/i.exec(st))) { const t = tables[m[1].toLowerCase()]; if (!t) return relErr(m[1]); const f = where(t, m[2]); const before = t.rows.length; t.rows = t.rows.filter((r) => !f(r)); s.save(); const n = before - t.rows.length; return { text: my ? 'Query OK, ' + n + ' rows affected (0.01 sec)\n\n' : 'DELETE ' + n + '\n' }; }
      if ((m = /^update\s+(\w+)\s+set\s+([\s\S]+?)(?:\s+where\s+([\s\S]+))?$/i.exec(st))) { const t = tables[m[1].toLowerCase()]; if (!t) return relErr(m[1]); const f = where(t, m[3]); const sets = splitTop(m[2]).map((x) => { const i = x.indexOf('='); return [x.slice(0, i).trim().toLowerCase(), parseVal(x.slice(i + 1))]; }); let n = 0; t.rows.forEach((r) => { if (f(r)) { n++; sets.forEach(([k, v]) => { r[k] = v; }); } }); s.save(); return { text: my ? 'Query OK, ' + n + ' rows affected (0.01 sec)\n\n' : 'UPDATE ' + n + '\n' }; }
      const tok = (st.split(/\s+/)[0] || st);
      return { error: my ? "You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near '" + st.slice(0, 40) + "' at line 1" : 'syntax error at or near "' + tok + '"\nLINE 1: ' + st + '\n        ^' };
    }

    /* ======================================================================
     * 9. CLI de Docker
     * ==================================================================== */
    parseFlags(args, spec, cmd, opts) {
      opts = opts || {};
      const byShort = {}, byLong = {}, types = {};
      for (const k of Object.keys(spec)) {
        const names = k.split('|'); const key = names.slice().sort((x, y) => y.length - x.length)[0];
        types[key] = spec[k];
        names.forEach((n) => { if (n.length === 1) byShort[n] = key; else byLong[n] = key; });
      }
      const res = { _: [] };
      const set = (key, val) => { if (types[key] === 'l') (res[key] = res[key] || []).push(val); else res[key] = val; };
      const help = "\nSee 'docker " + cmd + " --help'.";
      for (let i = 0; i < args.length; i++) {
        const x = args[i];
        if (opts.stopAtPositional && res._.length) { res._.push(x); continue; }
        if (x === '--') { res._.push(...args.slice(i + 1)); break; }
        if (x === '--help' || x === '-h' && !byShort.h) { res.help = true; continue; }
        if (x.startsWith('--') && x.length > 2) {
          const eq = x.indexOf('=');
          const name = eq > 0 ? x.slice(2, eq) : x.slice(2);
          const key = byLong[name];
          if (!key) throw new CmdError('unknown flag: --' + name + help, 125);
          if (types[key] === 'b') { set(key, eq > 0 ? x.slice(eq + 1) !== 'false' : true); continue; }
          if (eq > 0) { set(key, x.slice(eq + 1)); continue; }
          if (i + 1 >= args.length) throw new CmdError('flag needs an argument: --' + name + help, 125);
          set(key, args[++i]); continue;
        }
        if (x.startsWith('-') && x.length > 1 && !/^-\d/.test(x)) {
          const chars = x.slice(1);
          for (let j = 0; j < chars.length; j++) {
            const ch = chars[j]; const key = byShort[ch];
            if (!key) throw new CmdError("unknown shorthand flag: '" + ch + "' in " + x + help, 125);
            if (types[key] === 'b') { set(key, true); continue; }
            let val = chars.slice(j + 1).replace(/^=/, '');
            if (!val) { if (i + 1 >= args.length) throw new CmdError("flag needs an argument: '" + ch + "' in " + x + help, 125); val = args[++i]; }
            set(key, val); break;
          }
          continue;
        }
        res._.push(x);
      }
      return res;
    }
    usageErr(cmd, usage, desc, n, kind) {
      return new CmdError('"docker ' + cmd + '" requires ' + (kind || 'at least') + ' ' + n + ' argument' + (n === 1 ? '' : 's') + ".\nSee 'docker " + cmd + " --help'.\n\nUsage:  " + usage + '\n\n' + desc, 1);
    }
    docker(args, io) {
      io = io || {};
      const o = new OutBuf();
      try {
        this.reap();
        // flags globales
        while (args.length && /^-/.test(args[0])) {
          const g = args[0];
          if (g === '-v' || g === '--version') { o.o('Docker version ' + V.client + ', build ' + V.clientBuild + '\n'); return o.res(0); }
          if (g === '--help' || g === '-h') { o.o(DOCKER_HELP); return o.res(0); }
          if (g === '-D' || g === '--debug' || g === '-l' || g === '--log-level' || g === '--context' || g === '-c' || g === '-H' || g === '--host') { args = args.slice(g === '-D' || g === '--debug' ? 1 : 2); continue; }
          throw new CmdError('unknown flag: ' + g + "\nSee 'docker --help'.", 125);
        }
        if (!args.length) { o.o(DOCKER_HELP); return o.res(0); }
        let [cmd, ...rest] = args;
        // grupos de gestión
        const groups = {
          container: { ls: 'ps', list: 'ps', ps: 'ps', run: 'run', create: 'create', start: 'start', stop: 'stop', restart: 'restart', kill: 'kill', rm: 'rm', remove: 'rm', inspect: 'inspect-container', logs: 'logs', exec: 'exec', top: 'top', stats: 'stats', port: 'port', cp: 'cp', prune: 'container-prune', pause: 'pause', unpause: 'unpause', rename: 'rename', update: 'update', wait: 'wait' },
          image: { ls: 'images', list: 'images', pull: 'pull', push: 'push', rm: 'rmi', remove: 'rmi', build: 'build', tag: 'tag', inspect: 'inspect-image', history: 'history', prune: 'image-prune' },
          builder: { build: 'build', prune: 'builder-prune' }, buildx: { build: 'build', prune: 'builder-prune', version: 'buildx-version' }
        };
        if (groups[cmd]) {
          const sub = rest[0];
          if (!sub || sub === '--help') { o.o('\nUsage:  docker ' + cmd + ' COMMAND\n\nManage ' + cmd + 's\n\nCommands:\n' + Object.keys(groups[cmd]).map((k) => '  ' + k).join('\n') + '\n'); return o.res(0); }
          if (!groups[cmd][sub]) throw new CmdError('docker: \'' + cmd + ' ' + sub + "' is not a docker command.\nSee 'docker --help'", 1);
          const target = groups[cmd][sub];
          return this.dispatch(target, rest.slice(1), o, io, cmd + ' ' + sub);
        }
        return this.dispatch(cmd, rest, o, io, cmd);
      } catch (e) {
        if (e instanceof CmdError) { o.e(nl(e.message)); return o.res(e.code); }
        if (e instanceof TemplateError) { o.e('template parsing error: template: :1: ' + e.message + '\n'); return o.res(1); }
        throw e;
      }
    }
    dispatch(cmd, a, o, io, label) {
      switch (cmd) {
        case 'version': return this.cmdVersion(a, o);
        case 'info': return this.cmdInfo(a, o);
        case 'pull': return this.cmdPull(a, o);
        case 'images': return this.cmdImages(a, o);
        case 'rmi': return this.cmdRmi(a, o);
        case 'run': return this.cmdRun(a, o, false, io);
        case 'create': return this.cmdRun(a, o, true, io);
        case 'start': return this.cmdStart(a, o);
        case 'stop': case 'restart': case 'kill': case 'pause': case 'unpause': return this.cmdLifecycle(cmd, a, o);
        case 'rm': return this.cmdRm(a, o);
        case 'ps': return this.cmdPs(a, o, label);
        case 'logs': return this.cmdLogs(a, o);
        case 'exec': return this.cmdExec(a, o, io);
        case 'inspect': return this.cmdInspect(a, o, null);
        case 'inspect-container': return this.cmdInspect(a, o, 'container');
        case 'inspect-image': return this.cmdInspect(a, o, 'image');
        case 'top': return this.cmdTop(a, o);
        case 'stats': return this.cmdStats(a, o);
        case 'port': return this.cmdPort(a, o);
        case 'cp': return this.cmdCp(a, o);
        case 'rename': return this.cmdRename(a, o);
        case 'update': return this.cmdUpdate(a, o);
        case 'wait': return this.cmdWait(a, o);
        case 'build': return this.cmdBuild(a, o, label);
        case 'tag': return this.cmdTag(a, o);
        case 'history': return this.cmdHistory(a, o);
        case 'login': return this.cmdLogin(a, o, io);
        case 'logout': return this.cmdLogout(a, o);
        case 'push': return this.cmdPush(a, o);
        case 'network': return this.cmdNetwork(a, o);
        case 'volume': return this.cmdVolume(a, o);
        case 'system': return this.cmdSystem(a, o);
        case 'container-prune': return this.cmdPrune('container', a, o);
        case 'image-prune': return this.cmdPrune('image', a, o);
        case 'builder-prune': return this.cmdPrune('builder', a, o);
        case 'buildx-version': o.o('github.com/docker/buildx v0.17.1 257815a\n'); return o.res(0);
        case 'compose': return this.cmdCompose(a, o, io);
        case 'search': return this.cmdSearch(a, o);
        default:
          throw new CmdError("docker: '" + cmd + "' is not a docker command.\nSee 'docker --help'", 1);
      }
    }

    /* ---------- version / info ---------- */
    cmdVersion(a, o) {
      const f = this.parseFlags(a, { 'f|format': 's' }, 'version');
      const data = { Client: { Version: V.client, ApiVersion: V.api, GoVersion: V.go, GitCommit: V.clientBuild, Os: 'linux', Arch: 'amd64' }, Server: { Version: V.client, ApiVersion: V.api, MinAPIVersion: '1.24', GoVersion: V.go, GitCommit: V.engineCommit, Os: 'linux', Arch: 'amd64' } };
      if (f.format) { o.o(renderTemplate(f.format, data) + '\n'); return o.res(0); }
      o.o('Client: Docker Engine - Community\n Version:           ' + V.client + '\n API version:       ' + V.api + '\n Go version:        ' + V.go + '\n Git commit:        ' + V.clientBuild + '\n Built:             Fri Sep 20 11:41:00 2024\n OS/Arch:           linux/amd64\n Context:           default\n\nServer: Docker Engine - Community\n Engine:\n  Version:          ' + V.client + '\n  API version:      ' + V.api + ' (minimum version 1.24)\n  Go version:       ' + V.go + '\n  Git commit:       ' + V.engineCommit + '\n  Built:            Fri Sep 20 11:41:00 2024\n  OS/Arch:          linux/amd64\n  Experimental:     false\n containerd:\n  Version:          ' + V.containerd + '\n  GitCommit:        ' + V.containerdCommit + '\n runc:\n  Version:          ' + V.runc + '\n  GitCommit:        ' + V.runcCommit + '\n docker-init:\n  Version:          ' + V.tini + '\n  GitCommit:        ' + V.tiniCommit + '\n');
      return o.res(0);
    }
    cmdInfo(a, o) {
      const f = this.parseFlags(a, { 'f|format': 's' }, 'info');
      const run = this.containers.filter((c) => c.state === 'running').length;
      const paused = this.containers.filter((c) => c.state === 'paused').length;
      const data = { Containers: this.containers.length, ContainersRunning: run, ContainersPaused: paused, ContainersStopped: this.containers.length - run - paused, Images: this.images.length, ServerVersion: V.client, Driver: 'overlay2', NCPU: 4, MemTotal: HOST_MEM, OperatingSystem: 'Ubuntu 24.04.1 LTS', Name: 'nexus-lab', DockerRootDir: '/var/lib/docker', KernelVersion: '6.8.0-49-generic' };
      if (f.format) { o.o(renderTemplate(f.format, data) + '\n'); return o.res(0); }
      o.o('Client: Docker Engine - Community\n Version:    ' + V.client + '\n Context:    default\n Debug Mode: false\n Plugins:\n  buildx: Docker Buildx (Docker Inc.)\n    Version:  v0.17.1\n    Path:     /usr/libexec/docker/cli-plugins/docker-buildx\n  compose: Docker Compose (Docker Inc.)\n    Version:  ' + V.compose + '\n    Path:     /usr/libexec/docker/cli-plugins/docker-compose\n\nServer:\n Containers: ' + this.containers.length + '\n  Running: ' + run + '\n  Paused: ' + paused + '\n  Stopped: ' + (this.containers.length - run - paused) + '\n Images: ' + this.images.length + '\n Server Version: ' + V.client + '\n Storage Driver: overlay2\n  Backing Filesystem: extfs\n  Supports d_type: true\n  Using metacopy: false\n  Native Overlay Diff: true\n  userxattr: false\n Logging Driver: json-file\n Cgroup Driver: systemd\n Cgroup Version: 2\n Plugins:\n  Volume: local\n  Network: bridge host ipvlan macvlan null overlay\n  Log: awslogs fluentd gcplogs gelf journald json-file local splunk syslog\n Swarm: inactive\n Runtimes: io.containerd.runc.v2 runc\n Default Runtime: runc\n Init Binary: docker-init\n containerd version: ' + V.containerdCommit + '\n runc version: ' + V.runcCommit + '\n init version: ' + V.tiniCommit + '\n Security Options:\n  apparmor\n  seccomp\n   Profile: builtin\n  cgroupns\n Kernel Version: 6.8.0-49-generic\n Operating System: Ubuntu 24.04.1 LTS\n OSType: linux\n Architecture: x86_64\n CPUs: 4\n Total Memory: 7.752GiB\n Name: nexus-lab\n ID: ' + hex64('daemon').slice(0, 8).toUpperCase() + '-NEXU-SLAB-SIMU-LADOR0000001\n Docker Root Dir: /var/lib/docker\n Debug Mode: false\n' + (this.loggedIn ? ' Username: ' + this.loggedIn + '\n' : '') + ' Experimental: false\n Insecure Registries:\n  127.0.0.0/8\n Live Restore Enabled: false\n');
      return o.res(0);
    }
    cmdSearch(a, o) {
      const term = a.filter((x) => !x.startsWith('-'))[0] || '';
      const rows = [['NAME', 'DESCRIPTION', 'STARS', 'OFFICIAL']];
      Object.keys(HUB).filter((k) => k.includes(term)).forEach((k) => rows.push([k, 'Imagen ' + (k.includes('/') ? 'de la comunidad' : 'oficial') + ' de ' + k, String(1000 + hash32(k, 1) % 20000), k.includes('/') ? '' : '[OK]']));
      o.o(tabTable(rows));
      return o.res(0);
    }

    /* ---------- imágenes ---------- */
    cmdPull(a, o) {
      const f = this.parseFlags(a, { 'a|all-tags': 'b', 'q|quiet': 'b', 'platform': 's', 'disable-content-trust': 'b' }, 'pull');
      if (f._.length !== 1) throw this.usageErr('pull', 'docker pull [OPTIONS] NAME[:TAG|@DIGEST]', 'Download an image from a registry', 1, 'exactly');
      const ls = [];
      const r = this.pull(f._[0], ls, { defaultTagMsg: true, fullName: true });
      if (r.error) { if (!f.quiet) o.o(ls.filter((l) => /^Using default tag/.test(l)).map((l) => l + '\n').join('')); throw new CmdError('Error response from daemon: ' + r.error, 1); }
      if (f.quiet) o.o(ls[ls.length - 1] + '\n'); else o.o(ls.join('\n') + '\n');
      return o.res(0);
    }
    imageRows(filterRepo, f) {
      const rows = [];
      const imgs = this.images.slice().sort((x, y) => y.created - x.created || (x.id < y.id ? -1 : 1));
      for (const img of imgs) {
        const tags = img.repoTags.length ? img.repoTags : [null];
        for (const t of tags) {
          let repo = '<none>', tag = '<none>';
          if (t) { const i = t.lastIndexOf(':'); repo = t.slice(0, i); tag = t.slice(i + 1); }
          if (!t && !f.all && !(f.filter || []).some((x) => x === 'dangling=true') && this.images.some((o2) => o2.parentOf === img.id)) continue;
          if (filterRepo) { const fr = parseRef(filterRepo); if (repo !== fr.name || (fr.explicitTag && tag !== fr.tag)) continue; }
          let ok = true;
          for (const flt of f.filter || []) {
            const [k, v] = flt.split('=');
            if (k === 'dangling') ok = ok && ((v === 'true') === !t);
            else if (k === 'reference') ok = ok && !!t && globToRegex(v.includes(':') ? v : v + '*').test(t) || ok && !!t && globToRegex(v).test(repo);
            else if (k === 'label') { const [lk, lv] = v.split(/=(.*)/); const labels = img.config.Labels || {}; ok = ok && (lk in labels) && (lv == null || labels[lk] === lv); }
            else if (k === 'before' || k === 'since') { const ref = this.findImage(v); ok = ok && !!ref && (k === 'before' ? img.created < ref.created : img.created > ref.created); }
          }
          if (!ok) continue;
          rows.push({ img, Repository: repo, Tag: tag, ID: short(img.id), CreatedSince: humanDuration(this.now - img.created) + ' ago', CreatedAt: psTime(img.created), Size: humanSize(img.size), Digest: img.digest || '<none>', Containers: 'N/A' });
        }
      }
      return rows;
    }
    cmdImages(a, o) {
      const f = this.parseFlags(a, { 'a|all': 'b', 'q|quiet': 'b', 'f|filter': 'l', 'format': 's', 'digests': 'b', 'no-trunc': 'b', 'tree': 'b' }, 'images');
      if (f._.length > 1) throw new CmdError('"docker images" requires at most 1 argument.\nSee \'docker images --help\'.\n\nUsage:  docker images [OPTIONS] [REPOSITORY[:TAG]]\n\nList images', 1);
      const rows = this.imageRows(f._[0], f);
      if (f.quiet) { const seen = []; rows.forEach((r) => { const id = f['no-trunc'] ? r.img.id : r.ID; if (!seen.includes(id)) seen.push(id); }); o.o(seen.map((x) => x + '\n').join('')); return o.res(0); }
      if (f.format) { o.o(formatRows(f.format, rows, 'IMAGE ID')); return o.res(0); }
      const head = ['REPOSITORY', 'TAG'].concat(f.digests ? ['DIGEST'] : []).concat(['IMAGE ID', 'CREATED', 'SIZE']);
      o.o(tabTable([head].concat(rows.map((r) => [r.Repository, r.Tag].concat(f.digests ? [r.img.repoDigests.length ? r.img.digest : '<none>'] : []).concat([f['no-trunc'] ? r.img.id : r.ID, r.CreatedSince, r.Size])))));
      return o.res(0);
    }
    cmdRmi(a, o) {
      const f = this.parseFlags(a, { 'f|force': 'b', 'no-prune': 'b' }, 'rmi');
      if (!f._.length) throw this.usageErr('rmi', 'docker rmi [OPTIONS] IMAGE [IMAGE...]', 'Remove one or more images', 1);
      let code = 0;
      for (const ref of f._) {
        const img = this.findImage(ref);
        if (!img) { o.e('Error response from daemon: No such image: ' + (/^[0-9a-f]{4,64}$/.test(ref) ? ref : parseRef(ref).full) + '\n'); code = 1; continue; }
        const r = parseRef(ref); const byTag = !/^(sha256:)?[0-9a-f]{4,64}$/.test(ref);
        const tagName = r.name + ':' + r.tag;
        const users = this.imageInUse(img);
        const running = users.filter((c) => this.isRunning(c));
        if (byTag && img.repoTags.length > 1) { img.repoTags = img.repoTags.filter((t) => t !== tagName); o.o('Untagged: ' + tagName + '\n'); continue; }
        if (running.length && (f.force || !byTag)) { o.e('Error response from daemon: conflict: unable to delete ' + short(img.id) + ' (cannot be forced) - image is being used by running container ' + short(running[0].id) + '\n'); code = 1; continue; }
        if (users.length && !f.force) {
          if (byTag) o.e('Error response from daemon: conflict: unable to remove repository reference "' + ref + '" (must force) - container ' + short(users[0].id) + ' is using its referenced image ' + short(img.id) + '\n');
          else o.e('Error response from daemon: conflict: unable to delete ' + short(img.id) + ' (must be forced) - image is being used by stopped container ' + short(users[0].id) + '\n');
          code = 1; continue;
        }
        if (!byTag && img.repoTags.length > 1 && !f.force) { o.e('Error response from daemon: conflict: unable to delete ' + short(img.id) + ' (must be forced) - image is referenced in multiple repositories\n'); code = 1; continue; }
        img.repoTags.forEach((t) => o.o('Untagged: ' + t + '\n'));
        img.repoDigests.forEach((d) => o.o('Untagged: ' + d + '\n'));
        if (users.length) { users.forEach((c) => { c.imageSnapshot = img; }); img.repoTags = []; img.repoDigests = []; continue; }
        o.o('Deleted: ' + img.id + '\n');
        img.layers.filter((l) => l.id && !this.images.some((i2) => i2 !== img && i2.layers.some((l2) => l2.id === l.id))).forEach((l) => o.o('Deleted: sha256:' + l.id + '\n'));
        this.removeImageObj(img);
      }
      return o.res(code);
    }
    cmdTag(a, o) {
      const f = this.parseFlags(a, {}, 'tag');
      if (f._.length !== 2) throw this.usageErr('tag', 'docker tag SOURCE_IMAGE[:TAG] TARGET_IMAGE[:TAG]', 'Create a tag TARGET_IMAGE that refers to SOURCE_IMAGE', 2, 'exactly');
      const img = this.findImage(f._[0]);
      if (!img) throw new CmdError('Error response from daemon: No such image: ' + (/^[0-9a-f]{4,64}$/.test(f._[0]) ? f._[0] : parseRef(f._[0]).full), 1);
      const r = parseRef(f._[1]);
      if (!r.valid) throw new CmdError('Error parsing reference: "' + f._[1] + '" is not a valid repository/tag: invalid reference format' + (/[A-Z]/.test(f._[1]) ? ': repository name (library/' + r.repo + ') must be lowercase' : ''), 1);
      this.tagImage(img, f._[1]);
      return o.res(0);
    }
    cmdHistory(a, o) {
      const f = this.parseFlags(a, { 'H|human': 'b', 'no-trunc': 'b', 'q|quiet': 'b', 'format': 's' }, 'history');
      if (f._.length !== 1) throw this.usageErr('history', 'docker history [OPTIONS] IMAGE', 'Show the history of an image', 1, 'exactly');
      const img = this.findImage(f._[0]);
      if (!img) throw new CmdError('Error response from daemon: No such image: ' + parseRef(f._[0]).full, 1);
      const ls = img.layers.slice().reverse();
      const rows = ls.map((l, i) => ({ ID: i === 0 ? short(img.id) : '<missing>', CreatedSince: humanDuration(this.now - l.created) + ' ago', CreatedAt: isoSec(l.created), CreatedBy: f['no-trunc'] ? l.createdBy : truncCmd(l.createdBy, 45), Size: humanSize(l.size), Comment: l.comment || '' }));
      if (f.quiet) { o.o(rows.map((r) => r.ID + '\n').join('')); return o.res(0); }
      if (f.format) { o.o(formatRows(f.format, rows, 'IMAGE')); return o.res(0); }
      o.o(tabTable([['IMAGE', 'CREATED', 'CREATED BY', 'SIZE', 'COMMENT']].concat(rows.map((r) => [r.ID, r.CreatedSince, r.CreatedBy, r.Size, r.Comment]))));
      return o.res(0);
    }

    /* ---------- run / create ---------- */
    parseVolumeFlag(v) {
      const parts = v.split(':');
      if (parts.length === 1) {
        if (!v.startsWith('/')) throw new CmdError('docker: Error response from daemon: invalid volume specification: \'' + v + '\': invalid mount config for type "volume": invalid mount path: \'' + v + "' mount path must be absolute\nSee 'docker run --help'.", 125);
        return { type: 'volume', source: '', target: v };
      }
      if (parts.length > 3) throw new CmdError('docker: invalid spec: ' + v + ': too many colons\nSee \'docker run --help\'.', 125);
      const [src, dst, mode] = parts;
      if (!dst || !dst.startsWith('/')) throw new CmdError('docker: Error response from daemon: invalid volume specification: \'' + v + "': invalid mount config for type \"" + (/^[./~]/.test(src) ? 'bind' : 'volume') + '": invalid mount path: \'' + dst + "' mount path must be absolute\nSee 'docker run --help'.", 125);
      if (mode && !/^(ro|rw|z|Z|nocopy|ro,z|ro,Z|rw,z|rw,Z)$/.test(mode)) throw new CmdError('docker: Error response from daemon: invalid mode: ' + mode + "\nSee 'docker run --help'.", 125);
      const bind = src.startsWith('/') || src.startsWith('.') || src.startsWith('~');
      if (!bind && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(src)) throw new CmdError('docker: Error response from daemon: create ' + src + ': "' + src + '" includes invalid characters for a local volume name, only "[a-zA-Z0-9][a-zA-Z0-9_.-]" are allowed. If you intended to pass a host directory, use absolute path.\nSee \'docker run --help\'.', 125);
      return { type: bind ? 'bind' : 'volume', source: src, target: dst, readOnly: /\bro\b/.test(mode || '') };
    }
    parseMountFlag(v) {
      const kv = {};
      v.split(',').forEach((p) => { const i = p.indexOf('='); if (i < 0) kv[p] = 'true'; else kv[p.slice(0, i)] = p.slice(i + 1); });
      const type = kv.type || 'volume';
      const target = kv.target || kv.dst || kv.destination;
      if (!target) throw new CmdError('docker: invalid argument "' + v + '" for "--mount" flag: target is required\nSee \'docker run --help\'.', 125);
      const src = kv.source || kv.src || '';
      if (type === 'bind' && !src) throw new CmdError('docker: Error response from daemon: invalid mount config for type "bind": field Source must not be empty.\nSee \'docker run --help\'.', 125);
      return { type, source: src, target, readOnly: kv.readonly === 'true' || kv.readonly === '1' || kv.ro === 'true' || 'readonly' in kv && kv.readonly !== 'false', strict: true };
    }
    parseRestart(v) {
      if (!v) return { Name: 'no', MaximumRetryCount: 0 };
      const m = /^(no|always|unless-stopped|on-failure)(?::(\d+))?$/.exec(v);
      if (!m) throw new CmdError("docker: Error response from daemon: invalid restart policy: unknown policy '" + v.split(':')[0] + "'; use one of 'no', 'always', 'on-failure', or 'unless-stopped'\nSee 'docker run --help'.", 125);
      if (m[2] && m[1] !== 'on-failure') throw new CmdError('docker: Error response from daemon: invalid restart policy: maximum retry count can only be used with \'on-failure\'\nSee \'docker run --help\'.', 125);
      return { Name: m[1], MaximumRetryCount: Number(m[2] || 0) };
    }
    runSpecFlags() {
      return {
        'd|detach': 'b', 'i|interactive': 'b', 't|tty': 'b', 'rm': 'b', 'name': 's', 'p|publish': 'l', 'P|publish-all': 'b', 'e|env': 'l', 'env-file': 'l',
        'v|volume': 'l', 'mount': 'l', 'network|net': 's', 'network-alias|net-alias': 'l', 'restart': 's', 'u|user': 's', 'w|workdir': 's', 'm|memory': 's', 'cpus': 's',
        'entrypoint': 's', 'h|hostname': 's', 'expose': 'l', 'l|label': 'l', 'health-cmd': 's', 'health-interval': 's', 'health-retries': 's', 'health-timeout': 's', 'health-start-period': 's',
        'no-healthcheck': 'b', 'read-only': 'b', 'tmpfs': 'l', 'security-opt': 'l', 'pull': 's', 'platform': 's', 'init': 'b', 'cap-add': 'l', 'cap-drop': 'l', 'privileged': 'b',
        'add-host': 'l', 'ulimit': 'l', 'stop-timeout': 's', 'log-driver': 's', 'log-opt': 'l', 'sig-proxy': 'b', 'a|attach': 'l', 'memory-swap': 's', 'memory-reservation': 's', 'shm-size': 's', 'link': 'l', 'dns': 'l', 'gpus': 's', 'c|cpu-shares': 's', 'cpuset-cpus': 's', 'pids-limit': 's', 'ip': 's', 'stop-signal': 's', 'q|quiet': 'b', 'isolation': 's', 'runtime': 's'
      };
    }
    // Construye las opciones de createContainer a partir de los flags de run/create.
    buildRunOptions(f, cmdName, o) {
      const see = "\nSee 'docker " + cmdName + " --help'.";
      const opts = { name: f.name, imageRef: f._[0], cmd: f._.slice(1), env: [], ports: [], mounts: [], labels: {} };
      for (const p of f.publish || []) {
        const r = parsePortSpec(p);
        if (!r.ok) throw new CmdError('docker: ' + r.error + '.' + see, 125);
        opts.ports.push({ hostIp: r.hostIp, hostPort: r.published, containerPort: r.target, proto: r.protocol });
      }
      opts.publishAll = !!f['publish-all'];
      for (const ef of f['env-file'] || []) {
        const abs = this.hostAbs(ef.replace(/^~/, HOME));
        const t = this.hostFs().read(abs);
        if (t === undefined) throw new CmdError('docker: open ' + abs + ': no such file or directory' + see, 125);
        opts.env.push(...parseEnvFile(t));
      }
      for (const e of f.env || []) { if (e.includes('=')) opts.env.push(e); else if (this.vars[e] != null) opts.env.push(e + '=' + this.vars[e]); }
      for (const v of f.volume || []) opts.mounts.push(this.parseVolumeFlag(v));
      for (const m of f.mount || []) opts.mounts.push(this.parseMountFlag(m));
      for (const t of f.tmpfs || []) opts.mounts.push({ type: 'tmpfs', target: t.split(':')[0] });
      if (f.network) opts.networks = [{ name: f.network, aliases: f['network-alias'] || [] }];
      if (f.network === 'host' && opts.ports.length) { o.e('WARNING: Published ports are discarded when using host network mode\n'); opts.ports = []; }
      if (f.rm && f.restart && f.restart !== 'no') throw new CmdError('docker: Conflicting options: --restart and --rm' + see, 125);
      opts.restart = this.parseRestart(f.restart);
      if (f.user != null) opts.user = f.user;
      if (f.workdir) { if (!f.workdir.startsWith('/')) throw new CmdError('docker: Error response from daemon: the working directory \'' + f.workdir + '\' is invalid, it needs to be an absolute path' + see, 125); opts.workdir = f.workdir; }
      if (f.memory) {
        const b = parseSize(f.memory);
        if (!(b > 0)) throw new CmdError('invalid argument "' + f.memory + '" for "-m, --memory" flag: invalid size: \'' + f.memory + "'" + see, 125);
        if (b < 6 * 1024 * 1024) throw new CmdError('docker: Error response from daemon: Minimum memory limit allowed is 6MB' + see, 125);
        opts.memory = b;
      }
      if (f.cpus) {
        const c = Number(f.cpus);
        if (!(c > 0)) throw new CmdError('invalid argument "' + f.cpus + '" for "--cpus" flag: failed to parse ' + f.cpus + ' as a rational number' + see, 125);
        if (c > 4) throw new CmdError('docker: Error response from daemon: range of CPUs is from 0.01 to 4.00, as there are only 4 CPUs available' + see, 125);
        opts.cpus = c;
      }
      if (f.entrypoint != null) opts.entrypoint = f.entrypoint === '' ? [] : [f.entrypoint];
      if (f.hostname) opts.hostname = f.hostname;
      opts.expose = f.expose || [];
      (f.label || []).forEach((l) => { const i = l.indexOf('='); opts.labels[i < 0 ? l : l.slice(0, i)] = i < 0 ? '' : l.slice(i + 1); });
      if (f['health-cmd']) opts.healthcheck = { Test: ['CMD-SHELL', f['health-cmd']], Interval: f['health-interval'] || '30s', Retries: Number(f['health-retries'] || 3), Timeout: f['health-timeout'] || '30s' };
      if (f['no-healthcheck']) opts.healthcheck = { Test: ['NONE'] };
      opts.readOnly = !!f['read-only'];
      opts.autoRemove = !!f.rm; opts.tty = !!f.tty; opts.interactive = !!f.interactive;
      return opts;
    }
    ensureImage(ref, o, cmdName, pullPolicy) {
      const r = parseRef(ref);
      if (!r.valid) throw new CmdError('docker: invalid reference format' + (/[A-Z]/.test(ref) ? ': repository name (library/' + r.repo + ') must be lowercase' : '') + ".\nSee 'docker " + cmdName + " --help'.", 125);
      let img = this.findImage(ref);
      if (img && pullPolicy !== 'always') return img;
      if (!img && pullPolicy === 'never') throw new CmdError('docker: Error response from daemon: No such image: ' + r.full + ".\nSee 'docker " + cmdName + " --help'.", 125);
      if (!img) o.e("Unable to find image '" + r.full + "' locally\n");
      const ls = [];
      const p = this.pull(ref, ls, {});
      if (p.error) throw new CmdError('docker: Error response from daemon: ' + p.error + ".\nSee 'docker " + cmdName + " --help'.", 125);
      o.e(ls.join('\n') + '\n');
      return p.image;
    }
    cmdRun(a, o, createOnly, io) {
      const cmdName = createOnly ? 'create' : 'run';
      const f = this.parseFlags(a, this.runSpecFlags(), cmdName, { stopAtPositional: true });
      if (!f._.length) throw this.usageErr(cmdName, 'docker ' + cmdName + ' [OPTIONS] IMAGE [COMMAND] [ARG...]', createOnly ? 'Create a new container' : 'Create and run a new container from an image', 1);
      const opts = this.buildRunOptions(f, cmdName, o);
      if (opts.name && this.containers.some((c) => c.name === opts.name)) {
        const other = this.containers.find((c) => c.name === opts.name);
        throw new CmdError('docker: Error response from daemon: Conflict. The container name "/' + opts.name + '" is already in use by container "' + other.id + "\". You have to remove (or rename) that container to be able to reuse that name.\nSee 'docker " + cmdName + " --help'.", 125);
      }
      const img = this.ensureImage(f._[0], o, cmdName, f.pull || 'missing');
      opts.image = img;
      let c;
      try { c = this.createContainer(opts); } catch (e) { if (e instanceof CmdError) throw new CmdError('docker: Error response from daemon: ' + e.message + "\nSee 'docker " + cmdName + " --help'.", 125); throw e; }
      if (createOnly) { o.o(c.id + '\n'); return o.res(0); }
      const foreground = !f.detach;
      let st;
      try { st = this.startContainer(c, { foreground }); } catch (e) {
        if (e instanceof CmdError) { if (c.autoRemove) this.removeContainer(c, true); throw new CmdError('docker: Error response from daemon: ' + e.message + "\nSee 'docker run --help'.", e.code === 127 || e.code === 126 ? e.code : 125); }
        throw e;
      }
      this.checkOom(c);
      if (f.detach) {
        o.o(c.id + '\n');
        if (c.state === 'exited' && c.autoRemove) this.removeContainer(c, true, true);
        return o.res(0);
      }
      // primer plano
      this.writeLogs(c, o, 0);
      if (st.session && c.interactive && c.tty) {
        const ctx = this.containerCtx(c, {});
        ctx.shellName = basename((c.cmd || ['sh'])[0]) || 'sh';
        this.pushSession({ kind: st.session === 'shell' ? 'shell' : st.session, c, ctx, main: true });
        return Object.assign(o.res(0), { session: this.sessionInfo() });
      }
      if (c.state === 'running' || c.state === 'restarting') {
        if (this.foregroundMode === 'background') return o.res(0);
        const before = c.logs.length;
        o.o('^C');
        o.o('\n');
        this.stopContainer(c, false);
        c.exitCode = c.stopCode === 137 ? 130 : c.stopCode;
        this.writeLogs(c, o, before);
        const code = c.exitCode;
        if (c.autoRemove) this.removeContainer(c, true, true);
        return o.res(code);
      }
      const code = c.exitCode;
      if (c.autoRemove) this.removeContainer(c, true, true);
      return o.res(code);
    }
    checkOom(c) {
      if (c.state !== 'running' || !c.memory) return;
      const use = this.memUsage(c);
      if (use > c.memory) { c.state = 'exited'; c.exitCode = 137; c.oomKilled = true; c.finishedAt = this.now; c.listeners = []; this.releaseIps(c); this.applyRestartPolicy(c); }
    }
    memUsage(c) {
      const l = c.listeners[0];
      const base = { nginx: 7.6, httpd: 9.1, tcp: 38.4, app: 52.3, pyhttp: 14.2, adminer: 21.5, php: 12.0 }[l ? l.type : ''] || 0.6;
      const extra = l && l.proto === 'mysql' ? 360 : l && l.proto === 'mongo' ? 160 : l && l.proto === 'redis' ? -34 : l && l.framework === 'gunicorn' ? 40 : 0;
      return Math.round((base + extra + (hash32(c.id, 9) % 100) / 100) * 1024 * 1024);
    }
    writeLogs(c, o, from, prefix) {
      c.logs.slice(from).forEach((l) => { const t = (prefix || '') + l.text + '\n'; if (l.s === 'stderr') o.e(t); else o.o(t); });
    }
    cmdStart(a, o) {
      const f = this.parseFlags(a, { 'a|attach': 'b', 'i|interactive': 'b' }, 'start');
      if (!f._.length) throw this.usageErr('start', 'docker start [OPTIONS] CONTAINER [CONTAINER...]', 'Start one or more stopped containers', 1);
      let code = 0;
      for (const ref of f._) {
        const fc = this.findContainer(ref);
        if (fc.error) { o.e('Error response from daemon: ' + fc.error + '\n'); code = 1; continue; }
        const c = fc.c;
        try {
          c.manualStop = false;
          const before = c.logs.length;
          if (c.state === 'restarting') c.state = 'exited';
          this.startContainer(c, {});
          this.checkOom(c);
          if (f.attach) { this.writeLogs(c, o, before); if (c.state === 'exited') code = c.exitCode; }
          else o.o(ref + '\n');
        } catch (e) {
          if (!(e instanceof CmdError)) throw e;
          o.e('Error response from daemon: ' + e.message + '\n'); o.e('Error: failed to start containers: ' + ref + '\n'); code = 1;
        }
      }
      return o.res(code);
    }
    cmdLifecycle(cmd, a, o) {
      const f = this.parseFlags(a, { 't|time': 's', 's|signal': 's' }, cmd);
      const descs = { stop: 'Stop one or more running containers', restart: 'Restart one or more containers', kill: 'Kill one or more running containers', pause: 'Pause all processes within one or more containers', unpause: 'Unpause all processes within one or more containers' };
      if (!f._.length) throw this.usageErr(cmd, 'docker ' + cmd + ' [OPTIONS] CONTAINER [CONTAINER...]', descs[cmd], 1);
      let code = 0;
      for (const ref of f._) {
        const fc = this.findContainer(ref);
        if (fc.error) { o.e('Error response from daemon: ' + fc.error + '\n'); code = 1; continue; }
        const c = fc.c;
        if (cmd === 'stop') { if (c.state === 'running' || c.state === 'paused' || c.state === 'restarting') { if (f.time === '0') this.stopContainer(c, true); else this.stopContainer(c, false); } if (c.autoRemove && c.state === 'exited') this.removeContainer(c, true, true); o.o(ref + '\n'); continue; }
        if (cmd === 'kill') {
          if (c.state !== 'running' && c.state !== 'paused') { o.e('Error response from daemon: cannot kill container: ' + ref + ': container ' + c.id + ' is not running\n'); code = 1; continue; }
          const sig = (f.signal || 'KILL').replace(/^SIG/, '');
          if (sig === 'HUP' || sig === 'USR1' || sig === 'USR2' || sig === 'WINCH') { o.o(ref + '\n'); continue; }
          this.stopContainer(c, true);
          if (sig === 'TERM' || sig === 'INT' || sig === 'QUIT') c.exitCode = c.stopCode === 137 ? 143 : c.stopCode;
          c.manualStop = true;
          if (c.autoRemove) this.removeContainer(c, true);
          o.o(ref + '\n'); continue;
        }
        if (cmd === 'restart') {
          if (this.isRunning(c)) this.stopContainer(c, false);
          try { c.manualStop = false; c.state = c.state === 'restarting' ? 'exited' : c.state; this.startContainer(c, {}); c.restartCount = c.restartCount; this.checkOom(c); o.o(ref + '\n'); } catch (e) { if (!(e instanceof CmdError)) throw e; o.e('Error response from daemon: Cannot restart container ' + ref + ': ' + e.message + '\n'); code = 1; }
          continue;
        }
        if (cmd === 'pause') {
          if (c.state === 'paused') { o.e('Error response from daemon: container ' + c.id + ' is already paused\n'); code = 1; continue; }
          if (c.state !== 'running') { o.e('Error response from daemon: container ' + c.id + ' is not running\n'); code = 1; continue; }
          c.state = 'paused'; o.o(ref + '\n'); continue;
        }
        if (cmd === 'unpause') {
          if (c.state !== 'paused') { o.e('Error response from daemon: container ' + c.id + ' is not paused\n'); code = 1; continue; }
          c.state = 'running'; o.o(ref + '\n'); continue;
        }
      }
      return o.res(code);
    }
    cmdRm(a, o) {
      const f = this.parseFlags(a, { 'f|force': 'b', 'v|volumes': 'b', 'l|link': 'b' }, 'rm');
      if (!f._.length) throw this.usageErr('rm', 'docker rm [OPTIONS] CONTAINER [CONTAINER...]', 'Remove one or more containers', 1);
      let code = 0;
      for (const ref of f._) {
        const fc = this.findContainer(ref);
        if (fc.error) { o.e('Error response from daemon: ' + fc.error + '\n'); code = 1; continue; }
        const c = fc.c;
        if ((c.state === 'running' || c.state === 'paused' || c.state === 'restarting') && !f.force) {
          o.e('Error response from daemon: cannot remove container "' + c.name + '": container is ' + (c.state === 'paused' ? 'paused' : c.state === 'restarting' ? 'restarting' : 'running') + ': stop the container before removing or force remove\n'); code = 1; continue;
        }
        if (this.isRunning(c)) this.stopContainer(c, true);
        this.removeContainer(c, !!f.volumes);
        o.o(ref + '\n');
      }
      return o.res(code);
    }
    containerStatus(c) {
      const h = c.health ? (c.health.Status === 'healthy' ? ' (healthy)' : c.health.Status === 'unhealthy' ? ' (unhealthy)' : ' (health: starting)') : '';
      if (c.state === 'created') return 'Created';
      if (c.state === 'running') return 'Up ' + humanDuration(this.now - c.startedAt) + h;
      if (c.state === 'paused') return 'Up ' + humanDuration(this.now - c.startedAt) + ' (Paused)';
      if (c.state === 'restarting') return 'Restarting (' + c.exitCode + ') ' + humanDuration(this.now - (c.finishedAt || this.now)) + ' ago';
      if (c.state === 'exited') return 'Exited (' + c.exitCode + ') ' + humanDuration(this.now - (c.finishedAt || this.now)) + ' ago';
      return 'Dead';
    }
    portsString(c) {
      if (c.state !== 'running' && c.state !== 'paused') return '';
      const parts = [];
      const published = c.ports.filter((p) => p.hostPort);
      published.slice().sort((x, y) => x.containerPort - y.containerPort).forEach((p) => parts.push((p.hostIp || '0.0.0.0') + ':' + p.hostPort + '->' + p.containerPort + '/' + p.proto));
      Object.keys(c.exposed || {}).sort().forEach((k) => { const [cp, pr] = k.split('/'); if (!published.some((p) => String(p.containerPort) === cp && p.proto === pr)) parts.push(k); });
      return parts.join(', ');
    }
    imageDisplay(c) { const img = this.findImage(c.imageRef); return img && img.id === c.imageId ? c.imageRef : short(c.imageId); }
    commandString(c) { return ((c.entrypoint || []).concat(c.cmd || [])).join(' '); }
    psItem(c, noTrunc) {
      const cmd = this.commandString(c);
      return {
        c, ID: noTrunc ? c.id : short(c.id), Image: this.imageDisplay(c), Command: '"' + (noTrunc ? cmd : truncCmd(cmd, 20)).replace(/[\\"]/g, '\\$&') + '"', CreatedAt: psTime(c.created),
        RunningFor: humanDuration(this.now - c.created) + ' ago', Ports: this.portsString(c), State: c.state, Status: this.containerStatus(c), Size: '0B (virtual ' + humanSize((this.containerImage(c) || {}).size || 0) + ')',
        Names: c.name, Labels: Object.keys(c.labels).sort().map((k) => k + '=' + c.labels[k]).join(','), Mounts: c.mounts.map((m) => (m.type === 'volume' ? (m.anonymous ? short(m.name).slice(0, 15) + '…' : m.name) : m.source)).join(','), Networks: Object.keys(c.networks).join(',')
      };
    }
    filterContainers(list, filters) {
      const groups = {};
      (filters || []).forEach((fl) => { const i = fl.indexOf('='); const k = i < 0 ? fl : fl.slice(0, i); const v = i < 0 ? '' : fl.slice(i + 1); (groups[k] = groups[k] || []).push(v); });
      for (const k of Object.keys(groups)) if (!['name', 'status', 'ancestor', 'label', 'network', 'id', 'exited', 'volume', 'health', 'before', 'since', 'publish', 'expose'].includes(k)) throw new CmdError('Error response from daemon: invalid filter \'' + k + '\'', 1);
      return list.filter((c) => Object.keys(groups).every((k) => groups[k].some((v) => {
        switch (k) {
          case 'name': try { return new RegExp(v).test(c.name); } catch (e) { return c.name.includes(v); }
          case 'status': return c.state === v;
          case 'ancestor': { const img = this.findImage(v); return (img && img.id === c.imageId) || c.imageRef === v; }
          case 'label': { const [lk, lv] = v.split(/=(.*)/); return lk in c.labels && (lv == null || lv === '' && !v.includes('=') || c.labels[lk] === lv); }
          case 'network': return !!c.networks[v];
          case 'id': return c.id.startsWith(v);
          case 'exited': return c.state === 'exited' && String(c.exitCode) === v;
          case 'volume': return c.mounts.some((m) => m.name === v || m.target === v);
          case 'health': return (c.health ? c.health.Status : 'none') === v;
          case 'publish': return c.ports.some((p) => String(p.hostPort) === v.split('/')[0]);
          case 'expose': return Object.keys(c.exposed || {}).some((p) => p.split('/')[0] === v.split('/')[0]);
          default: return true;
        }
      })));
    }
    cmdPs(a, o, label) {
      const f = this.parseFlags(a, { 'a|all': 'b', 'q|quiet': 'b', 'f|filter': 'l', 'format': 's', 'no-trunc': 'b', 'n|last': 's', 'l|latest': 'b', 's|size': 'b' }, label || 'ps');
      if (f._.length) throw new CmdError('"docker ' + (label || 'ps') + '" accepts no arguments.\nSee \'docker ' + (label || 'ps') + " --help'.\n\nUsage:  docker ps [OPTIONS]\n\nList containers", 1);
      let list = this.containers.slice().sort((x, y) => y.created - x.created || (y.id < x.id ? -1 : 1));
      if (!f.all && !f.last && !f.latest && !(f.filter || []).some((x) => /^(status|exited)=/.test(x))) list = list.filter((c) => c.state === 'running' || c.state === 'paused' || c.state === 'restarting');
      list = this.filterContainers(list, f.filter);
      if (f.latest) list = list.slice(0, 1);
      if (f.last) list = list.slice(0, Number(f.last));
      const items = list.map((c) => this.psItem(c, f['no-trunc']));
      if (f.quiet) { o.o(items.map((i) => i.ID + '\n').join('')); return o.res(0); }
      if (f.format) { o.o(formatRows(f.format, items, 'CONTAINER ID')); return o.res(0); }
      const head = ['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES'].concat(f.size ? ['SIZE'] : []);
      o.o(tabTable([head].concat(items.map((i) => [i.ID, i.Image, i.Command, i.RunningFor, i.Status, i.Ports, i.Names].concat(f.size ? [i.Size] : [])))));
      return o.res(0);
    }
    cmdLogs(a, o) {
      const f = this.parseFlags(a, { 'f|follow': 'b', 'n|tail': 's', 't|timestamps': 'b', 'since': 's', 'until': 's', 'details': 'b' }, 'logs');
      if (f._.length !== 1) throw this.usageErr('logs', 'docker logs [OPTIONS] CONTAINER', 'Fetch the logs of a container', 1, 'exactly');
      const c = this.getContainer(f._[0]);
      let logs = c.logs;
      if (f.tail != null && f.tail !== 'all') { const n = Number(f.tail); if (!(n >= 0)) throw new CmdError('invalid value for "tail": ' + f.tail, 1); logs = n === 0 ? [] : logs.slice(-n); }
      if (f.since) { const m = /^(\d+)([smh])$/.exec(f.since); if (m) { const ms = Number(m[1]) * ({ s: 1000, m: 60000, h: 3600000 }[m[2]]); logs = logs.filter((l) => l.t >= this.now - ms); } }
      logs.forEach((l) => { const t = (f.timestamps ? isoTime(l.t) + ' ' : '') + l.text + '\n'; if (l.s === 'stderr') o.e(t); else o.o(t); });
      return o.res(0);
    }
    cmdExec(a, o, io) {
      const f = this.parseFlags(a, { 'i|interactive': 'b', 't|tty': 'b', 'd|detach': 'b', 'u|user': 's', 'w|workdir': 's', 'e|env': 'l', 'env-file': 'l', 'privileged': 'b' }, 'exec', { stopAtPositional: true });
      if (f._.length < 2) throw this.usageErr('exec', 'docker exec [OPTIONS] CONTAINER COMMAND [ARG...]', 'Execute a command in a running container', 2);
      const c = this.getContainer(f._[0]);
      return this.execIn(c, f._.slice(1), f, o, io);
    }
    execIn(c, argv, f, o, io) {
      if (c.state === 'paused') throw new CmdError('Error response from daemon: container ' + c.id + ' is paused, unpause the container before exec', 1);
      if (c.state !== 'running') throw new CmdError('Error response from daemon: container ' + c.id + ' is not running', 1);
      const env = (f.env || []).filter((e) => e.includes('='));
      const r = this.runInContainer(c, argv, { user: f.user, workdir: f.workdir, env, stdin: f.interactive ? (io && io.stdin) || '' : '' });
      if (r.ociNotFound) { o.o('OCI runtime exec failed: exec failed: unable to start container process: exec: "' + r.ociNotFound + '": executable file not found in $PATH: unknown\n'); return o.res(127); }
      if (f.detach) return o.res(0);
      if (r.out) o.o(r.out);
      if (r.err) o.e(r.err);
      if (r.session && f.interactive && !(io && io.stdin)) {
        const ctx = this.containerCtx(c, { user: f.user, workdir: f.workdir, env });
        ctx.shellName = basename(argv[0]);
        this.pushSession({ kind: r.session, c, ctx, data: r.sessionData, tty: !!f.tty });
        return Object.assign(o.res(0), { session: this.sessionInfo() });
      }
      return o.res(r.code);
    }

    /* ---------- inspect ---------- */
    inspectContainer(c) {
      const img = this.containerImage(c);
      const ports = {};
      Object.keys(c.exposed || {}).forEach((k) => { ports[k] = null; });
      if (this.isRunning(c)) c.ports.forEach((p) => { const k = p.containerPort + '/' + p.proto; ports[k] = (ports[k] || []).concat([{ HostIp: p.hostIp || '0.0.0.0', HostPort: String(p.hostPort) }]); });
      const portBindings = {};
      c.ports.forEach((p) => { const k = p.containerPort + '/' + p.proto; portBindings[k] = (portBindings[k] || []).concat([{ HostIp: p.hostIp || '', HostPort: String(p.hostPort || '') }]); });
      const networks = {};
      Object.keys(c.networks).forEach((n) => {
        const ep = c.networks[n]; const net = this.findNetwork(n) || {};
        networks[n] = { IPAMConfig: null, Links: null, Aliases: ep.aliases.length ? ep.aliases.slice() : null, MacAddress: ep.mac || '', DriverOpts: null, NetworkID: net.id || '', EndpointID: this.isRunning(c) ? ep.endpointId : '', Gateway: ep.ip ? net.gateway : '', IPAddress: ep.ip || '', IPPrefixLen: ep.ip ? 16 : 0, IPv6Gateway: '', GlobalIPv6Address: '', GlobalIPv6PrefixLen: 0, DNSNames: net.builtin || !ep.ip ? null : [c.name, c.hostname].concat(ep.aliases) };
      });
      const br = c.networks.bridge;
      const health = c.health ? { Status: c.health.Status, FailingStreak: c.health.FailingStreak, Log: c.health.Log } : undefined;
      const state = { Status: c.state, Running: c.state === 'running' || c.state === 'paused', Paused: c.state === 'paused', Restarting: c.state === 'restarting', OOMKilled: !!c.oomKilled, Dead: false, Pid: c.pid || 0, ExitCode: c.exitCode, Error: c.error || '', StartedAt: c.startedAt ? isoTime(c.startedAt) : '0001-01-01T00:00:00Z', FinishedAt: c.finishedAt ? isoTime(c.finishedAt) : '0001-01-01T00:00:00Z' };
      if (health) state.Health = health;
      const argv = (c.entrypoint || []).concat(c.cmd || []);
      const cfg = { Hostname: c.hostname, Domainname: '', User: c.user || '', AttachStdin: c.interactive, AttachStdout: true, AttachStderr: true, ExposedPorts: Object.keys(c.exposed || {}).length ? clone(c.exposed) : undefined, Tty: c.tty, OpenStdin: c.interactive, StdinOnce: false, Env: c.env.slice(), Cmd: c.cmd, Image: c.imageRef, Volumes: img && img.config.Volumes ? clone(img.config.Volumes) : null, WorkingDir: c.workdir === '/' && !(img && img.config.WorkingDir) ? '' : c.workdir, Entrypoint: c.entrypoint, OnBuild: null, Labels: clone(c.labels), StopSignal: c.stopSignal !== 'SIGTERM' ? c.stopSignal : undefined };
      if (c.healthcheck) cfg.Healthcheck = clone(c.healthcheck);
      Object.keys(cfg).forEach((k) => cfg[k] === undefined && delete cfg[k]);
      return {
        Id: c.id, Created: isoTime(c.created), Path: argv[0] || '', Args: argv.slice(1), State: state, Image: c.imageId,
        ResolvConfPath: '/var/lib/docker/containers/' + c.id + '/resolv.conf', HostnamePath: '/var/lib/docker/containers/' + c.id + '/hostname', HostsPath: '/var/lib/docker/containers/' + c.id + '/hosts', LogPath: '/var/lib/docker/containers/' + c.id + '/' + c.id + '-json.log',
        Name: '/' + c.name, RestartCount: c.restartCount, Driver: 'overlay2', Platform: 'linux', MountLabel: '', ProcessLabel: '', AppArmorProfile: 'docker-default', ExecIDs: null,
        HostConfig: { Binds: c.mounts.filter((m) => !m.anonymous && !m.fromMountFlag).map((m) => (m.type === 'bind' ? m.source : m.name) + ':' + m.target + (m.readOnly ? ':ro' : '')), ContainerIDFile: '', LogConfig: { Type: 'json-file', Config: {} }, NetworkMode: Object.keys(c.networks)[0] === 'bridge' ? 'bridge' : Object.keys(c.networks)[0], PortBindings: portBindings, RestartPolicy: clone(c.restart), AutoRemove: c.autoRemove, VolumeDriver: '', VolumesFrom: null, ReadonlyRootfs: c.readOnly, Memory: c.memory || 0, NanoCpus: Math.round((c.cpus || 0) * 1e9), CpuShares: 0, PidsLimit: null, Privileged: false, PublishAllPorts: c.publishAll },
        GraphDriver: { Data: { MergedDir: '/var/lib/docker/overlay2/' + hex64('ov' + c.id) + '/merged' }, Name: 'overlay2' },
        Mounts: c.mounts.filter((m) => m.type !== 'tmpfs').map((m) => (m.type === 'volume' ? { Type: 'volume', Name: m.name, Source: m.source, Destination: m.target, Driver: 'local', Mode: m.readOnly ? 'ro' : 'z', RW: !m.readOnly, Propagation: '' } : { Type: 'bind', Source: m.source, Destination: m.target, Mode: m.readOnly ? 'ro' : '', RW: !m.readOnly, Propagation: 'rprivate' })),
        Config: cfg,
        NetworkSettings: { Bridge: '', SandboxID: this.isRunning(c) ? hex64('sb' + c.id) : '', SandboxKey: this.isRunning(c) ? '/var/run/docker/netns/' + hex64('sb' + c.id).slice(0, 12) : '', Ports: ports, HairpinMode: false, LinkLocalIPv6Address: '', LinkLocalIPv6PrefixLen: 0, SecondaryIPAddresses: null, SecondaryIPv6Addresses: null, EndpointID: br && this.isRunning(c) ? br.endpointId : '', Gateway: br && br.ip ? '172.17.0.1' : '', GlobalIPv6Address: '', GlobalIPv6PrefixLen: 0, IPAddress: br ? br.ip || '' : '', IPPrefixLen: br && br.ip ? 16 : 0, IPv6Gateway: '', MacAddress: br ? br.mac || '' : '', Networks: networks }
      };
    }
    inspectImage(img) {
      const cfg = clone(img.config);
      Object.keys(cfg).forEach((k) => { if (cfg[k] === null && ['ExposedPorts', 'StopSignal'].includes(k)) delete cfg[k]; });
      if (img.healthcheck) cfg.Healthcheck = clone(img.healthcheck);
      return { Id: img.id, RepoTags: img.repoTags.slice(), RepoDigests: img.repoDigests.slice(), Parent: '', Comment: img.source === 'build' ? 'buildkit.dockerfile.v0' : '', Created: isoTime(img.created), DockerVersion: '', Author: '', Config: Object.assign({ Hostname: '', Domainname: '', User: '', AttachStdin: false, AttachStdout: false, AttachStderr: false, Tty: false, OpenStdin: false, StdinOnce: false }, cfg), Architecture: 'amd64', Os: 'linux', Size: img.size, GraphDriver: { Data: { MergedDir: '/var/lib/docker/overlay2/' + hex64('ovi' + img.id) + '/merged' }, Name: 'overlay2' }, RootFS: { Type: 'layers', Layers: img.layers.filter((l) => l.id).map((l) => 'sha256:' + l.id) }, Metadata: { LastTagTime: isoTime(img.created) } };
    }
    inspectNetwork(n) {
      const containers = {};
      this.netContainers(n).filter((c) => c.networks[n.name].ip).forEach((c) => { const ep = c.networks[n.name]; containers[c.id] = { Name: c.name, EndpointID: ep.endpointId, MacAddress: ep.mac, IPv4Address: ep.ip + '/16', IPv6Address: '' }; });
      return { Name: n.name, Id: n.id, Created: isoTime(n.created), Scope: 'local', Driver: n.driver, EnableIPv6: false, IPAM: { Driver: 'default', Options: n.builtin ? null : {}, Config: n.subnet ? [{ Subnet: n.subnet, Gateway: n.gateway }] : [] }, Internal: !!n.internal, Attachable: false, Ingress: false, ConfigFrom: { Network: '' }, ConfigOnly: false, Containers: containers, Options: n.name === 'bridge' ? { 'com.docker.network.bridge.default_bridge': 'true', 'com.docker.network.bridge.enable_icc': 'true', 'com.docker.network.bridge.enable_ip_masquerade': 'true', 'com.docker.network.bridge.host_binding_ipv4': '0.0.0.0', 'com.docker.network.bridge.name': 'docker0', 'com.docker.network.driver.mtu': '1500' } : {}, Labels: clone(n.labels) };
    }
    inspectVolume(v) { return { CreatedAt: isoSec(v.created).replace('Z', '+00:00'), Driver: v.driver, Labels: Object.keys(v.labels).length ? clone(v.labels) : null, Mountpoint: '/var/lib/docker/volumes/' + v.name + '/_data', Name: v.name, Options: Object.keys(v.labels).some((k) => k.startsWith('com.docker.compose')) ? null : {}, Scope: 'local' }; }
    cmdInspect(a, o, type) {
      const f = this.parseFlags(a, { 'f|format': 's', 's|size': 'b', 'type': 's' }, type ? type + ' inspect' : 'inspect');
      if (!f._.length) throw this.usageErr(type ? type + ' inspect' : 'inspect', 'docker ' + (type ? type + ' inspect [OPTIONS] ' + type.toUpperCase() + ' [' + type.toUpperCase() + '...]' : 'inspect [OPTIONS] NAME|ID [NAME|ID...]'), 'Return low-level information on Docker objects', 1);
      const want = type || f.type || null;
      const objs = []; let code = 0;
      for (const ref of f._) {
        let obj = null;
        if (!want || want === 'container') { const fc = this.findContainer(ref); if (fc.c) obj = this.inspectContainer(fc.c); }
        if (!obj && (!want || want === 'image')) { const img = this.findImage(ref); if (img) obj = this.inspectImage(img); }
        if (!obj && (!want || want === 'network')) { const n = this.findNetwork(ref); if (n) obj = this.inspectNetwork(n); }
        if (!obj && (!want || want === 'volume')) { const v = this.findVolume(ref); if (v) obj = this.inspectVolume(v); }
        if (!obj) { code = 1; o.e('Error: No such ' + (want || 'object') + ': ' + ref + '\n'); continue; }
        objs.push(obj);
      }
      if (f.format) { objs.forEach((obj) => o.o(renderTemplate(f.format.replace(/\\n/g, '\n').replace(/\\t/g, '\t'), obj) + '\n')); }
      else o.o(JSON.stringify(objs, null, 4) + '\n');
      return o.res(code);
    }

    /* ---------- top / stats / port / cp / rename / update / wait ---------- */
    cmdTop(a, o) {
      if (!a.length) throw this.usageErr('top', 'docker top CONTAINER [ps OPTIONS]', 'Display the running processes of a container', 1);
      const c = this.getContainer(a[0]);
      if (c.state !== 'running' && c.state !== 'paused') throw new CmdError('Error response from daemon: container ' + c.id + ' is not running', 1);
      const ctx = this.containerCtx(c, {});
      const ps = this.psInside(ctx, ['-ef']).out.split('\n').slice(1).filter(Boolean).filter((l) => !/\bps -ef\b/.test(l));
      const rows = [['UID', 'PID', 'PPID', 'C', 'STIME', 'TTY', 'TIME', 'CMD']];
      ps.forEach((l, i) => { const m = /^\s*(\S+)\s+(\d+)/.exec(l.replace(/^\s*(\d+)\s+(\S+)/, '$2 $1')) || []; const cmdStr = l.replace(/^.*?(00:00:00|0:00)\s+/, ''); rows.push([m[1] === '0' ? 'root' : (m[1] || 'root'), String(c.pid + i * 37), i === 0 ? String(c.pid - 21) : String(c.pid), '0', '10:00', '?', '00:00:00', cmdStr]); });
      o.o(tabTable(rows, 0, 4));
      return o.res(0);
    }
    cmdStats(a, o) {
      const f = this.parseFlags(a, { 'a|all': 'b', 'no-stream': 'b', 'no-trunc': 'b', 'format': 's' }, 'stats');
      let list = f._.length ? f._.map((r) => this.getContainer(r)) : this.containers.filter((c) => f.all || c.state === 'running' || c.state === 'paused');
      list = list.slice().sort((x, y) => y.created - x.created);
      const items = list.map((c) => {
        const run = c.state === 'running' || c.state === 'paused';
        const use = run ? this.memUsage(c) : 0; const lim = c.memory || HOST_MEM;
        const cpu = run ? ((hash32(c.id, 5) % 40) / 100 + (c.listeners.length ? 0.01 : 0)) : 0;
        const net = run ? humanSize(1200 + (c.logs.length * 410)) + ' / ' + humanSize(c.logs.filter((l) => /HTTP\/1\.1/.test(l.text)).length * 850) : '0B / 0B';
        return { ID: f['no-trunc'] ? c.id : short(c.id), Container: short(c.id), Name: c.name, CPUPerc: cpu.toFixed(2) + '%', MemUsage: humanBin(use) + ' / ' + humanBin(lim), MemPerc: (use / lim * 100).toFixed(2) + '%', NetIO: net, BlockIO: run ? humanSize(4096 * (1 + hash32(c.id, 2) % 900)) + ' / ' + humanSize(4096 * (hash32(c.id, 4) % 30)) : '0B / 0B', PIDs: run ? String(c.listeners[0] && c.listeners[0].type === 'nginx' ? 3 : c.listeners[0] && c.listeners[0].proto === 'postgres' ? 6 : 1) : '0' };
      });
      if (f.format) { o.o(formatRows(f.format, items, 'CONTAINER ID')); return o.res(0); }
      o.o(tabTable([['CONTAINER ID', 'NAME', 'CPU %', 'MEM USAGE / LIMIT', 'MEM %', 'NET I/O', 'BLOCK I/O', 'PIDS']].concat(items.map((i) => [i.ID, i.Name, i.CPUPerc, i.MemUsage, i.MemPerc, i.NetIO, i.BlockIO, i.PIDs]))));
      return o.res(0);
    }
    cmdPort(a, o) {
      if (!a.length) throw this.usageErr('port', 'docker port CONTAINER [PRIVATE_PORT[/PROTO]]', 'List port mappings or a specific mapping for the container', 1);
      const c = this.getContainer(a[0]);
      const binds = this.isRunning(c) ? c.ports.filter((p) => p.hostPort) : [];
      if (a[1]) {
        const [pp, pr] = a[1].split('/');
        const m = binds.filter((p) => String(p.containerPort) === pp && p.proto === (pr || 'tcp'));
        if (!m.length) throw new CmdError("Error: No public port '" + pp + '/' + (pr || 'tcp') + "' published for " + a[0], 1);
        o.o(m.map((p) => (p.hostIp || '0.0.0.0') + ':' + p.hostPort + '\n').join(''));
        return o.res(0);
      }
      o.o(binds.map((p) => p.containerPort + '/' + p.proto + ' -> ' + (p.hostIp || '0.0.0.0') + ':' + p.hostPort + '\n').join(''));
      return o.res(0);
    }
    cmdCp(a, o) {
      const f = this.parseFlags(a, { 'a|archive': 'b', 'L|follow-link': 'b', 'q|quiet': 'b' }, 'cp');
      if (f._.length !== 2) throw this.usageErr('cp', 'docker cp [OPTIONS] CONTAINER:SRC_PATH DEST_PATH|-\n\tdocker cp [OPTIONS] SRC_PATH|- CONTAINER:DEST_PATH', 'Copy files/folders between a container and the local filesystem', 2, 'exactly');
      const [src, dst] = f._;
      const split = (s) => { const m = /^([a-zA-Z0-9][a-zA-Z0-9_.-]*):(.*)$/.exec(s); return m && !/^[a-zA-Z]$/.test(m[1]) ? { c: m[1], p: m[2] } : null; };
      const sc = split(src), dc = split(dst);
      if (sc && dc) throw new CmdError('copying between containers is not supported', 1);
      if (!sc && !dc) throw new CmdError('must specify at least one container source', 1);
      const host = this.hostFs();
      if (dc) {
        const c = this.getContainer(dc.c);
        const cfs = this.containerFs(c);
        const sabs = this.hostAbs(src);
        const items = host.walk(sabs);
        if (!items.length && !host.isDir(sabs)) throw new CmdError('lstat ' + sabs + ': no such file or directory', 1);
        let dpath = joinPath(c.workdir || '/', dc.p);
        const intoDir = cfs.isDir(dpath);
        if (!intoDir && dc.p.endsWith('/')) throw new CmdError('Error response from daemon: Could not find the file ' + dpath + ' in container ' + dc.c, 1);
        if (!intoDir && !cfs.isDir(dirname(dpath))) throw new CmdError('Error response from daemon: Could not find the file ' + dirname(dpath) + ' in container ' + dc.c, 1);
        let total = 0;
        const base = host.isDir(sabs) ? (intoDir ? joinPath(dpath, basename(sabs)) : dpath) : (intoDir ? joinPath(dpath, basename(sabs)) : dpath);
        for (const it of items) {
          const rel = relTo(it.path, sabs);
          const tp = rel ? joinPath(base, rel) : base;
          cfs.mkdir(dirname(tp), true);
          const e = cfs.write(tp, it.content);
          if (e) throw new CmdError('Error response from daemon: ' + (e === 'Read-only file system' ? 'container rootfs is marked read-only' : e), 1);
          total += utf8Len(it.content);
        }
        if (host.isDir(sabs)) cfs.mkdir(base, true);
        if (!f.quiet) o.e('Successfully copied ' + humanSize(Math.max(total, 512) + 1536) + ' to ' + dst + '\n');
        return o.res(0);
      }
      const c = this.getContainer(sc.c);
      const cfs = this.containerFs(c);
      const spath = joinPath(c.workdir || '/', sc.p);
      if (!cfs.exists(spath)) throw new CmdError('Error response from daemon: Could not find the file ' + spath + ' in container ' + sc.c, 1);
      const items = cfs.walk(spath);
      const dabs = this.hostAbs(dst);
      const base = host.isDir(dabs) ? joinPath(dabs, basename(spath)) : dabs;
      let total = 0;
      for (const it of items) { const rel = relTo(it.path, spath); const tp = rel ? joinPath(base, rel) : base; host.mkdir(dirname(tp), true); host.write(tp, it.content); total += utf8Len(it.content); }
      if (cfs.isDir(spath)) host.mkdir(base, true);
      if (!f.quiet) o.e('Successfully copied ' + humanSize(Math.max(total, 512) + 1536) + ' to ' + dabs + '\n');
      return o.res(0);
    }
    cmdRename(a, o) {
      if (a.length !== 2) throw this.usageErr('rename', 'docker rename CONTAINER NEW_NAME', 'Rename a container', 2, 'exactly');
      const c = this.getContainer(a[0]);
      const other = this.containers.find((x) => x.name === a[1]);
      if (other) throw new CmdError('Error response from daemon: Conflict. The container name "/' + a[1] + '" is already in use by container "' + other.id + '". You have to remove (or rename) that container to be able to reuse that name.', 1);
      c.name = a[1];
      return o.res(0);
    }
    cmdUpdate(a, o) {
      const f = this.parseFlags(a, { 'm|memory': 's', 'cpus': 's', 'restart': 's', 'memory-swap': 's' }, 'update');
      if (!f._.length) throw this.usageErr('update', 'docker update [OPTIONS] CONTAINER [CONTAINER...]', 'Update configuration of one or more containers', 1);
      for (const ref of f._) {
        const c = this.getContainer(ref);
        if (f.memory) c.memory = parseSize(f.memory);
        if (f.cpus) c.cpus = Number(f.cpus);
        if (f.restart) c.restart = this.parseRestart(f.restart);
        o.o(ref + '\n');
      }
      return o.res(0);
    }
    cmdWait(a, o) {
      let code = 0;
      for (const ref of a) {
        const c = this.getContainer(ref);
        if (c.state === 'running' && c.exitAt) { this.now = Math.max(this.now, c.exitAt); this.reap(); }
        if (c.state === 'running') { o.e('(simulador) el contenedor ' + ref + ' sigue en ejecución; docker wait se bloquearía hasta que termine\n'); code = 1; continue; }
        o.o(c.exitCode + '\n');
      }
      return o.res(code);
    }

    /* ---------- docker build ---------- */
    cmdBuild(a, o) {
      const f = this.parseFlags(a, { 't|tag': 'l', 'f|file': 's', 'target': 's', 'no-cache': 'b', 'build-arg': 'l', 'q|quiet': 'b', 'pull': 'b', 'progress': 's', 'platform': 's', 'label': 'l', 'load': 'b', 'push': 'b', 'network': 's', 'rm': 'b', 'force-rm': 'b', 'cache-from': 'l', 'secret': 'l', 'ssh': 'l', 'o|output': 'l', 'iidfile': 's', 'add-host': 'l', 'shm-size': 's', 'm|memory': 's' }, 'buildx build');
      if (f._.length !== 1) throw new CmdError('ERROR: "docker buildx build" requires exactly 1 argument.\nSee \'docker buildx build --help\'.\n\nUsage:  docker buildx build [OPTIONS] PATH | URL | -\n\nStart a build', 1);
      for (const t of f.tag || []) { const r = parseRef(t); if (!r.valid) throw new CmdError('ERROR: invalid tag "' + t + '": invalid reference format' + (/[A-Z]/.test(t) ? ': repository name (library/' + r.repo + ') must be lowercase' : ''), 1); }
      const buildArgs = {};
      (f['build-arg'] || []).forEach((x) => { const i = x.indexOf('='); if (i > 0) buildArgs[x.slice(0, i)] = x.slice(i + 1); else if (this.vars[x] != null) buildArgs[x] = this.vars[x]; });
      const labels = {};
      (f.label || []).forEach((x) => { const i = x.indexOf('='); labels[i < 0 ? x : x.slice(0, i)] = i < 0 ? '' : x.slice(i + 1); });
      const r = this.build({ context: f._[0], dockerfile: f.file, tags: f.tag || [], target: f.target, noCache: !!f['no-cache'], buildArgs, labels, quiet: !!f.quiet }, o);
      return o.res(r.ok ? 0 : 1);
    }
    dockerignore(text) {
      const rules = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
        let neg = false; if (l.startsWith('!')) { neg = true; l = l.slice(1).trim(); }
        l = normPath(l.replace(/\/+$/, '')).slice(1);
        return { neg, re: globToRegex(l || '.') };
      });
      return (rel) => {
        let excluded = false;
        const parts = rel.split('/');
        for (const r of rules) {
          let hit = false;
          for (let i = 1; i <= parts.length; i++) if (r.re.test(parts.slice(0, i).join('/'))) { hit = true; break; }
          if (hit) excluded = !r.neg;
        }
        return !excluded;
      };
    }
    substVars(s, vars) { return String(s).replace(/\$\{(\w+)(?::?-([^}]*))?\}|\$(\w+)/g, (m, a1, def, a2) => { const k = a1 || a2; return vars[k] != null && vars[k] !== '' ? vars[k] : (def != null ? def : (vars[k] != null ? vars[k] : '')); }); }
    fsSize(fs) { return Object.keys(fs.files).reduce((s, k) => s + utf8Len(fs.files[k]), 0); }
    bline(text, time) { const t = ' => ' + text; return (strlen(t) < 76 ? t + ' '.repeat(76 - strlen(t)) : t + ' ') + time + 's\n'; }
    // opts: { context, dockerfile, tags, target, noCache, buildArgs, labels, quiet, prefix }
    build(opts, o) {
      const blines = []; let steps = 0; let total = 0.4;
      const L = (text, time, sub) => { blines.push(this.bline((sub ? '=> ' : '') + text, (time || 0).toFixed(1))); if (!sub) steps++; total += time || 0; };
      const pfx = opts.prefix ? opts.prefix + ' ' : '';
      const fail = (msg, extra) => {
        if (!opts.quiet) o.e('[+] Building ' + total.toFixed(1) + 's (' + steps + '/' + (steps + 1) + ') FINISHED' + ' '.repeat(30) + 'docker:default\n' + blines.join('') + (extra || ''));
        o.e('ERROR: failed to solve: ' + msg + '\n');
        return { ok: false, error: msg };
      };
      const host = this.hostFs();
      const ctxAbs = this.hostAbs(opts.context || '.');
      if (!host.isDir(ctxAbs)) { o.e('ERROR: unable to prepare context: path "' + (opts.context || '.') + '" not found\n'); return { ok: false, error: 'context' }; }
      const dfAbs = opts.dockerfile ? this.hostAbs(opts.dockerfile) : joinPath(ctxAbs, 'Dockerfile');
      const dfName = opts.dockerfile ? basename(opts.dockerfile) : 'Dockerfile';
      const dfText = host.read(dfAbs);
      L('[' + pfx + 'internal] load build definition from ' + dfName, 0.0);
      if (dfText === undefined) { L('transferring dockerfile: 2B', 0.0, true); return fail('failed to read dockerfile: open ' + dfName + ': no such file or directory'); }
      L('transferring dockerfile: ' + humanSize(utf8Len(dfText)), 0.0, true);
      const lint = lintDockerfile(dfText);
      const srcLines = dfText.replace(/\r\n/g, '\n').split('\n');
      const excerpt = (ln, endLn) => {
        const from = Math.max(1, ln - 2), to = Math.min(srcLines.length, (endLn || ln) + 1);
        let s = dfName + ':' + ln + '\n--------------------\n';
        for (let i = from; i <= to; i++) s += String(i).padStart(4) + ' | ' + (i >= ln && i <= (endLn || ln) ? '>>> ' : '    ') + srcLines[i - 1] + '\n';
        return s + '--------------------\n';
      };
      if (lint.errors.length) { const e = lint.errors[0]; return fail((/^dockerfile parse error/.test(e.msg) ? e.msg : 'dockerfile parse error on line ' + e.line + ': ' + e.msg), excerpt(e.line)); }
      const { instrs } = parseDockerfile(dfText);
      // contexto + .dockerignore
      const di = host.read(joinPath(ctxAbs, '.dockerignore'));
      const keep = this.dockerignore(di || '');
      const ctxFiles = {};
      host.walk(ctxAbs).forEach((it) => { const rel = relTo(it.path, ctxAbs); if (keep(rel)) ctxFiles[rel] = it.content; });
      const ctxSize = Object.keys(ctxFiles).reduce((s, k) => s + utf8Len(ctxFiles[k]), 0);
      // etapas
      const stages = []; const globalArgs = {}; let st = null;
      for (const ins of instrs) {
        if (ins.op === 'FROM') { const p = splitArgsShell(ins.args); st = { from: p[0], name: p[2] ? p[2].toLowerCase() : null, line: ins.line, instrs: [], index: stages.length }; stages.push(st); continue; }
        if (!st) { if (ins.op === 'ARG') parseKeyValues(ins.args, 'ARG').forEach(([k, v]) => { globalArgs[k] = opts.buildArgs[k] != null ? opts.buildArgs[k] : v; }); continue; }
        st.instrs.push(ins);
      }
      stages.forEach((s) => { s.from = this.substVars(s.from, globalArgs); });
      let targetIdx = stages.length - 1;
      if (opts.target) { targetIdx = stages.findIndex((s) => s.name === opts.target.toLowerCase()); if (targetIdx < 0) return fail('target stage "' + opts.target + '" could not be found'); }
      const findStage = (ref, before) => { if (/^\d+$/.test(ref)) { const i = Number(ref); return i < before ? i : -1; } const i = stages.findIndex((s) => s.name === String(ref).toLowerCase()); return i >= 0 && i < before ? i : -1; };
      const needed = new Set();
      const need = (i) => {
        if (needed.has(i)) return; needed.add(i);
        const s = stages[i]; const fi = findStage(s.from, i); if (fi >= 0) need(fi);
        s.instrs.forEach((x) => { if ((x.op === 'COPY' || x.op === 'ADD') && x.flags.from) { const j = findStage(String(x.flags.from), i); if (j >= 0) need(j); } });
      };
      need(targetIdx);
      // metadatos de imágenes base
      const bases = {};
      for (const i of Array.from(needed).sort((x, y) => x - y)) {
        const s = stages[i];
        if (s.from === 'scratch' || findStage(s.from, i) >= 0) continue;
        const r = parseRef(s.from);
        if (bases[r.full]) continue;
        if (!r.valid) return fail('failed to parse stage name "' + s.from + '": invalid reference format' + (/[A-Z]/.test(s.from) ? ': repository name (library/' + r.repo + ') must be lowercase' : ''));
        let img = this.findImage(s.from);
        if (!img) {
          const reg = this.registry[r.repo];
          if (reg && reg.tags[r.tag]) img = clone(reg.tags[r.tag]);
          else if (hubSpec(r.repo) && hubSpec(r.repo).tags[r.tag]) img = this.hubImage(r);
          else {
            L('[' + pfx + 'internal] load metadata for docker.io/' + (r.repo.includes('/') ? r.repo : 'library/' + r.repo) + ':' + r.tag, 0.8);
            return fail(hubSpec(r.repo) ? 'docker.io/' + (r.repo.includes('/') ? r.repo : 'library/' + r.repo) + ':' + r.tag + ': not found' : r.full + ': failed to resolve source metadata for docker.io/' + (r.repo.includes('/') ? r.repo : 'library/' + r.repo) + ':' + r.tag + ': pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed');
          }
        }
        bases[r.full] = img;
        L('[' + pfx + 'internal] load metadata for docker.io/' + (r.repo.includes('/') ? r.repo : 'library/' + r.repo) + ':' + r.tag, img.repoTags.length ? 0.0 : 1.1);
      }
      L('[' + pfx + 'internal] load .dockerignore', 0.0);
      L('transferring context: ' + humanSize(di ? utf8Len(di) : 2), 0.0, true);
      let ctxShown = false;
      const showCtx = () => { if (ctxShown) return; ctxShown = true; L('[' + pfx + 'internal] load build context', 0.0); L('transferring context: ' + humanSize(ctxSize), 0.0, true); };
      const multi = stages.length > 1;
      const results = {};
      const usedArgs = new Set();
      let final = null;
      for (const i of Array.from(needed).sort((x, y) => x - y)) {
        const s = stages[i];
        const label = (k, n) => '[' + pfx + (multi ? (s.name || 'stage-' + i) + ' ' : '') + k + '/' + n + ']';
        const visible = s.instrs.filter((x) => ['RUN', 'COPY', 'ADD', 'WORKDIR'].includes(x.op));
        const N = visible.length + 1;
        // estado inicial
        let state;
        const fi = findStage(s.from, i);
        if (fi >= 0) state = clone(results[fi]);
        else if (s.from === 'scratch') state = { fs: { files: {}, dirs: {} }, config: { Env: [], Cmd: null, Entrypoint: null, WorkingDir: '', User: '', ExposedPorts: null, Volumes: null, Labels: null, StopSignal: null }, bins: [], pip: [], layers: [], size: 0, kind: 'os', family: 'scratch', healthcheck: null, key: hex64('scratch'), owned: [] };
        else {
          const b = bases[parseRef(s.from).full];
          state = { fs: clone(b.fs), config: clone(b.config), bins: b.bins.slice(), pip: (b.pip || []).slice(), layers: clone(b.layers), size: b.size, kind: b.kind, family: b.family, healthcheck: b.healthcheck ? clone(b.healthcheck) : null, key: hex64('base:' + b.id), owned: (b.owned || []).slice(), baseRef: s.from, baseDigest: b.digest };
        }
        state.extraSize = 0; state.aptUpdated = false; state.runEnv = {};
        state.args = {};
        state.cmdFromBase = true;
        const fromText = s.from === 'scratch' ? 'scratch' : fi >= 0 ? stages[fi].name || 'stage-' + fi : 'docker.io/' + (parseRef(s.from).repo.includes('/') ? parseRef(s.from).repo : 'library/' + parseRef(s.from).repo) + ':' + parseRef(s.from).tag + '@' + (state.baseDigest || 'sha256:' + hex64('d' + s.from));
        if (s.from !== 'scratch') L(label(1, N) + ' FROM ' + fromText, 0.0);
        let k = 1;
        for (const ins of s.instrs) {
          const vars = Object.assign({}, envListToMap(state.config.Env), state.args);
          const fsv = this.makeFs((p) => ({ store: this.layerStore(null, state.fs), rel: normPath(p).slice(1), ro: false }));
          const prevKey = state.key;
          let extra = '';
          const wd = state.config.WorkingDir || '/';
          if (ins.op === 'COPY' || ins.op === 'ADD') {
            const parts = (ins.json || splitArgsShell(ins.args)).map((x) => this.substVars(x, vars));
            const srcs = parts.slice(0, -1); let dest = parts[parts.length - 1];
            const destAbs = joinPath(wd, dest);
            let provider; let fromIdx = -1;
            if (ins.flags.from) {
              fromIdx = findStage(String(ins.flags.from), i);
              if (fromIdx >= 0) provider = results[fromIdx].fs;
              else { const im = this.findImage(ins.flags.from) || (hubSpec(parseRef(ins.flags.from).repo) && hubSpec(parseRef(ins.flags.from).repo).tags[parseRef(ins.flags.from).tag] ? this.hubImage(parseRef(ins.flags.from)) : null); if (!im) { k++; L('ERROR ' + label(k, N) + ' ' + ins.original, 0.0); return fail(ins.flags.from + ': failed to resolve source metadata for docker.io/library/' + parseRef(ins.flags.from).repo + ':latest: pull access denied, repository does not exist or may require authorization', '------\n > ' + label(k, N) + ' ' + ins.original + ':\n------\n' + excerpt(ins.line, ins.endLine)); } provider = im.fs; }
            } else { showCtx(); provider = null; }
            const items = []; // { dest, content }
            const srcFiles = provider ? Object.keys(provider.files).reduce((m, p) => { m[p.slice(1)] = provider.files[p]; return m; }, {}) : ctxFiles;
            const srcDirs = provider ? Object.keys(provider.dirs || {}).map((p) => p.slice(1)) : [];
            const toDir = dest.endsWith('/') || srcs.length > 1 || fsv.isDir(destAbs) || dest === '.';
            if (srcs.length > 1 && !dest.endsWith('/') && !fsv.isDir(destAbs)) { k++; L('ERROR ' + label(k, N) + ' ' + ins.original, 0.0); return fail('When using COPY with more than one source file, the destination must be a directory and end with a /', excerpt(ins.line, ins.endLine)); }
            for (const src0 of srcs) {
              if (/^https?:\/\//.test(src0)) { items.push({ dest: toDir ? joinPath(destAbs, basename(src0)) : destAbs, content: 'descargado de ' + src0 + '\n' }); continue; }
              const src = provider ? normPath(joinPath(provider === null ? '/' : '/', src0)).slice(1) : normPath('/' + src0).slice(1);
              const re = /[*?[]/.test(src) ? globToRegex(src) : null;
              let matched = false;
              const fileKeys = Object.keys(srcFiles);
              for (const fk of fileKeys) {
                if (src === '' ) { items.push({ dest: joinPath(destAbs, fk), content: srcFiles[fk] }); matched = true; continue; }
                if (re ? re.test(fk) : fk === src) { items.push({ dest: toDir ? joinPath(destAbs, basename(fk)) : destAbs, content: srcFiles[fk] }); matched = true; continue; }
                const dirMatch = re ? fk.split('/').slice(0, -1).some((_, idx, arr) => re.test(arr.slice(0, idx + 1).join('/'))) : fk.startsWith(src + '/');
                if (dirMatch) { const base = re ? fk.split('/').slice(0, fk.split('/').findIndex((_, idx, arr) => re.test(arr.slice(0, idx + 1).join('/'))) + 1).join('/') : src; items.push({ dest: joinPath(destAbs, relTo('/' + fk, '/' + base)), content: srcFiles[fk] }); matched = true; }
              }
              if (!matched && srcDirs.some((d) => d === src || (re && re.test(d)))) { matched = true; items.push({ dir: destAbs }); }
              if (!matched && src === '') matched = true;
              if (!matched) {
                k++; L('ERROR ' + label(k, N) + ' ' + ins.original, 0.0);
                return fail('failed to compute cache key: failed to calculate checksum of ref ' + hex64('ref' + this.seq).slice(0, 25) + '::' + hex64('ref2' + this.seq).slice(0, 25) + ': "/' + src + '": not found', '------\n > ' + label(k, N) + ' ' + ins.original + ':\n------\n' + excerpt(ins.line, ins.endLine));
              }
            }
            extra = hex64(items.map((it) => (it.dest || it.dir) + '=' + (it.content || '')).join('\n'));
            k++;
            state.key = hex64(prevKey + '|' + ins.original + '|' + extra);
            const cached = !opts.noCache && this.buildCache[state.key];
            let bytes = 0;
            fsv.mkdir(toDir ? destAbs : dirname(destAbs), true);
            for (const it of items) { if (it.dir) { fsv.mkdir(it.dir, true); continue; } fsv.mkdir(dirname(it.dest), true); fsv.write(it.dest, it.content); bytes += utf8Len(it.content); }
            if (fromIdx >= 0 && srcs.some((s0) => /venv|site-packages/i.test(s0))) {
              (results[fromIdx].pip || []).forEach((p) => { if (!state.pip.includes(p)) state.pip.push(p); });
              (results[fromIdx].bins || []).forEach((bn) => { if (['gunicorn', 'flask', 'uvicorn', 'django-admin', 'celery', 'pytest'].includes(bn) && !state.bins.includes(bn)) state.bins.push(bn); });
            }
            if (ins.flags.chown) {
              const [uPart, gPart] = String(ins.flags.chown).split(':');
              if (uPart && !/^\d+$/.test(uPart) && !(fsv.read('/etc/passwd') || '').split('\n').some((l) => l.split(':')[0] === uPart)) {
                k++; L('ERROR ' + label(k, N) + ' ' + ins.original, 0.0);
                return fail('unable to convert uid/gid: chown ' + ins.flags.chown + ': no such user: ' + uPart, '------\n > ' + label(k, N) + ' ' + ins.original + ':\n------\n' + excerpt(ins.line, ins.endLine));
              }
              if (gPart && !/^\d+$/.test(gPart) && !(fsv.read('/etc/group') || '').split('\n').some((l) => l.split(':')[0] === gPart)) {
                k++; L('ERROR ' + label(k, N) + ' ' + ins.original, 0.0);
                return fail("can't find gid for group " + gPart, '------\n > ' + label(k, N) + ' ' + ins.original + ':\n------\n' + excerpt(ins.line, ins.endLine));
              }
              state.owned.push(toDir ? destAbs : dirname(destAbs));
            }
            L((cached ? 'CACHED ' : '') + label(k, N) + ' ' + ins.original, cached ? 0 : 0.1);
            const size = bytes + 32;
            state.layers.push({ id: hex64('layer:' + state.key), createdBy: ins.op + ' ' + (ins.flags.chown ? '--chown=' + ins.flags.chown + ' ' : '') + (ins.flags.from ? '--from=' + ins.flags.from + ' ' : '') + ins.args + ' # buildkit', size, created: cached ? cached.created : this.now, comment: 'buildkit.dockerfile.v0' });
            state.size += size;
            this.buildCache[state.key] = cached || { size, created: this.now };
            continue;
          }
          if (ins.op === 'RUN') {
            k++;
            state.key = hex64(prevKey + '|' + ins.original + '|' + JSON.stringify(state.args));
            const cached = !opts.noCache && this.buildCache[state.key];
            const before = this.fsSize(state.fs); const extraBefore = state.extraSize;
            const ctx = { where: 'build', build: state, fs: fsv, vars: Object.assign({}, vars, state.runEnv), envOrder: Object.keys(vars), cwd: wd, user: (state.config.User || 'root').split(':')[0], shellName: 'sh', family: state.family, lastCode: 0 };
            let r;
            const shown = ins.json ? JSON.stringify(ins.json) : '/bin/sh -c ' + ins.args;
            if (ins.json) {
              const b0 = ins.json[0];
              if (!b0 || !(state.bins.includes(basename(b0)))) r = { code: 127, out: '', err: '', execErr: 'exec: "' + b0 + '": executable file not found in $PATH' };
              else r = this.runArgv(ins.json, ctx, '', false);
            } else if (!state.bins.includes('sh')) r = { code: 127, out: '', err: '', execErr: 'exec: "/bin/sh": stat /bin/sh: no such file or directory' };
            else r = this.runScript(ins.args, ctx);
            if (r.ociNotFound) { r.err = (r.err || '') + this.notFoundMsgCtx(ctx, r.ociNotFound); r.code = 127; }
            if (r.code !== 0) {
              const outLines = lines((r.out || '') + (r.err || '')).map((l, idx) => (0.2 + idx * 0.05).toFixed(3) + ' ' + l).join('\n');
              L('ERROR ' + label(k, N) + ' RUN ' + ins.args, 0.6);
              return fail(r.execErr ? 'process "' + shown + '" did not complete successfully: ' + r.execErr : 'process "' + shown + '" did not complete successfully: exit code: ' + r.code, '------\n > ' + label(k, N) + ' RUN ' + ins.args + ':\n' + (outLines ? outLines + '\n' : '') + '------\n' + excerpt(ins.line, ins.endLine));
            }
            if (/rm\s+-rf?\s+\/var\/lib\/apt\/lists/.test(ins.args)) { if (state.aptUpdated && /apt-get\s+update/.test(ins.args)) state.extraSize -= 19000000; state.aptUpdated = false; }
            const size = Math.max(0, Math.round(this.fsSize(state.fs) - before + (state.extraSize - extraBefore)));
            const t = cached ? 0 : (/pip|npm|yarn|apt-get|apk|go build/.test(ins.args) ? 4.2 + (hash32(ins.args, 1) % 30) / 10 : 0.4);
            L((cached ? 'CACHED ' : '') + label(k, N) + ' RUN ' + ins.args, t);
            state.layers.push({ id: hex64('layer:' + state.key), createdBy: 'RUN ' + (ins.json ? JSON.stringify(ins.json).replace(/","/g, '" "') : '/bin/sh -c ' + ins.args) + ' # buildkit', size, created: cached ? cached.created : this.now, comment: 'buildkit.dockerfile.v0' });
            state.size += size;
            this.buildCache[state.key] = cached || { size, created: this.now };
            continue;
          }
          // instrucciones de metadatos (y WORKDIR)
          state.key = hex64(prevKey + '|' + ins.original + '|' + (ins.op === 'ARG' ? JSON.stringify(opts.buildArgs) : ''));
          const meta = (createdBy) => state.layers.push({ id: null, createdBy, size: 0, created: this.now, comment: 'buildkit.dockerfile.v0' });
          switch (ins.op) {
            case 'WORKDIR': {
              k++;
              const p = joinPath(wd, this.substVars(ins.args, vars));
              const cached = !opts.noCache && this.buildCache[state.key];
              fsv.mkdir(p, true); state.config.WorkingDir = p;
              L((cached ? 'CACHED ' : '') + label(k, N) + ' WORKDIR ' + ins.args, 0.0);
              this.buildCache[state.key] = cached || { size: 0, created: this.now };
              meta('WORKDIR ' + p);
              break;
            }
            case 'ENV': { const kvs = parseKeyValues(ins.args, 'ENV').map(([kk, v]) => kk + '=' + this.substVars(v == null ? '' : v, vars)); state.config.Env = mergeEnv(state.config.Env, kvs); meta('ENV ' + kvs.join(' ')); break; }
            case 'ARG': parseKeyValues(ins.args, 'ARG').forEach(([kk, v]) => { usedArgs.add(kk); state.args[kk] = opts.buildArgs[kk] != null ? opts.buildArgs[kk] : (v != null ? this.substVars(v, vars) : (globalArgs[kk] != null ? globalArgs[kk] : '')); meta('ARG ' + kk + (v != null ? '=' + v : '')); }); break;
            case 'LABEL': state.config.Labels = Object.assign({}, state.config.Labels || {}); parseKeyValues(ins.args, 'LABEL').forEach(([kk, v]) => { state.config.Labels[kk] = this.substVars(v == null ? '' : v, vars); }); meta('LABEL ' + ins.args); break;
            case 'MAINTAINER': meta('MAINTAINER ' + ins.args); break;
            case 'EXPOSE': state.config.ExposedPorts = Object.assign({}, state.config.ExposedPorts || {}); splitArgsShell(this.substVars(ins.args, vars)).forEach((p) => { state.config.ExposedPorts[p.includes('/') ? p.toLowerCase() : p + '/tcp'] = {}; }); meta('EXPOSE map[' + Object.keys(state.config.ExposedPorts).map((p) => p + ':{}').join(' ') + ']'); break;
            case 'USER': state.config.User = this.substVars(ins.args, vars).trim(); meta('USER ' + state.config.User); break;
            case 'CMD': state.config.Cmd = ins.json ? ins.json.slice() : ['/bin/sh', '-c', ins.args]; state.cmdFromBase = false; meta('CMD ' + JSON.stringify(state.config.Cmd).replace(/","/g, '" "')); break;
            case 'ENTRYPOINT': state.config.Entrypoint = ins.json ? ins.json.slice() : ['/bin/sh', '-c', ins.args]; if (state.cmdFromBase) state.config.Cmd = null; meta('ENTRYPOINT ' + JSON.stringify(state.config.Entrypoint).replace(/","/g, '" "')); break;
            case 'VOLUME': state.config.Volumes = Object.assign({}, state.config.Volumes || {}); (ins.json || splitArgsShell(ins.args)).forEach((v) => { state.config.Volumes[this.substVars(v, vars)] = {}; fsv.mkdir(this.substVars(v, vars), true); }); meta('VOLUME [' + Object.keys(state.config.Volumes).join(' ') + ']'); break;
            case 'STOPSIGNAL': state.config.StopSignal = ins.args.trim(); meta('STOPSIGNAL ' + ins.args.trim()); break;
            case 'SHELL': meta('SHELL ' + ins.args); break;
            case 'HEALTHCHECK': {
              if (/^NONE$/i.test(ins.args.trim())) state.healthcheck = { Test: ['NONE'] };
              else {
                const m = /^CMD\s+([\s\S]*)$/i.exec(ins.args.trim());
                let test = ['CMD-SHELL', m ? m[1] : ins.args];
                if (m) { try { const j = JSON.parse(m[1]); if (Array.isArray(j)) test = ['CMD'].concat(j); } catch (e) { /* forma shell */ } }
                state.healthcheck = { Test: test, Interval: ins.flags.interval || '30s', Timeout: ins.flags.timeout || '30s', StartPeriod: ins.flags['start-period'] || '0s', Retries: Number(ins.flags.retries || 3) };
              }
              meta('HEALTHCHECK &{' + JSON.stringify(state.healthcheck.Test).replace(/","/g, '" "') + ' "' + (state.healthcheck.Interval || '0s') + '" "' + (state.healthcheck.Timeout || '0s') + '" "' + (state.healthcheck.StartPeriod || '0s') + '" "0s" \'\\x0' + (state.healthcheck.Retries || 0) + '\'}');
              break;
            }
            default: break;
          }
        }
        results[i] = state;
        if (i === targetIdx) final = state;
      }
      const unused = Object.keys(opts.buildArgs || {}).filter((kk) => !usedArgs.has(kk) && !(kk in globalArgs));
      const id = 'sha256:' + hex64('built:' + final.key + '|' + JSON.stringify(opts.labels || {}));
      const prev = this.images.find((x) => x.id === id);
      const cfg = final.config;
      if (opts.labels && Object.keys(opts.labels).length) cfg.Labels = Object.assign({}, cfg.Labels || {}, opts.labels);
      const img = prev || { id, repoTags: [], repoDigests: [], created: this.now, size: Math.max(0, Math.round(final.size)), config: cfg, kind: final.kind, family: final.family, bins: final.bins, fs: final.fs, layers: final.layers, pip: final.pip, npm: [], source: 'build', digest: 'sha256:' + hex64('dig' + id), os: 'linux', arch: 'amd64', healthcheck: final.healthcheck, owned: final.owned };
      if (!prev) this.images.push(img);
      L('exporting to image', 0.1);
      L('exporting layers', 0.1, true);
      L('writing image ' + id, 0.0, true);
      (opts.tags || []).forEach((t) => { const r = parseRef(t); L('naming to docker.io/' + (r.repo.includes('/') ? r.repo : 'library/' + r.repo) + ':' + r.tag, 0.0, true); this.tagImage(img, t); });
      this.tick(Math.max(1, Math.round(total)));
      if (opts.quiet) { o.o(id + '\n'); return { ok: true, image: img }; }
      const realChecks = ['JSONArgsRecommended', 'SecretsUsedInArgOrEnv', 'StageNameCasing', 'FromAsCasing', 'ConsistentInstructionCasing', 'MultipleInstructionsDisallowed', 'WorkdirRelativePath', 'MaintainerDeprecated'];
      const warns = lint.warnings.filter((w) => realChecks.includes(w.code));
      let tail = '';
      if (warns.length) tail += '\n ' + warns.length + ' warning' + (warns.length > 1 ? 's' : '') + ' found (use docker --debug to expand):\n' + warns.map((w) => ' - ' + w.code + ': ' + w.msg.replace(/ \(([^)]*)\)$/, ' ($1)') + ' (line ' + w.line + ')\n').join('');
      if (unused.length) tail += ' 1 warning found (use docker --debug to expand):\n - [Warning] One or more build-args [' + unused.join(' ') + '] were not consumed\n';
      o.e('[+] Building ' + total.toFixed(1) + 's (' + steps + '/' + steps + ') FINISHED' + ' '.repeat(30) + 'docker:default\n' + blines.join('') + tail);
      return { ok: true, image: img };
    }

    /* ---------- registro: login / logout / push ---------- */
    cmdLogin(a, o, io) {
      const f = this.parseFlags(a, { 'u|username': 's', 'p|password': 's', 'password-stdin': 'b' }, 'login');
      const server = f._[0];
      if (server && !/docker\.io|index\.docker\.io/.test(server)) throw new CmdError('Error response from daemon: Get "https://' + server + '/v2/": dial tcp: lookup ' + server.split(':')[0] + ': no such host', 1);
      let pass = f.password;
      if (f['password-stdin']) { pass = String((io && io.stdin) || '').replace(/\n$/, ''); if (!f.username) throw new CmdError('Must provide --username with --password-stdin', 1); }
      if (!f.username || !pass) throw new CmdError('Error: Cannot perform an interactive login from a non TTY device', 1);
      if (f.password && !f['password-stdin']) o.e('WARNING! Using --password via the CLI is insecure. Use --password-stdin.\n');
      const users = this.registryUsers;
      if ((users && users[f.username] !== pass) || !/^[a-z0-9]{2,30}$/.test(f.username)) throw new CmdError('Error response from daemon: Get "https://registry-1.docker.io/v2/": unauthorized: incorrect username or password', 1);
      this.loggedIn = f.username;
      this.loginMethod = f['password-stdin'] ? 'stdin' : 'flag';
      o.o('Login Succeeded\n');
      return o.res(0);
    }
    cmdLogout(a, o) {
      if (!this.loggedIn) { o.o('Not logged in to https://index.docker.io/v1/\n'); return o.res(0); }
      this.loggedIn = null;
      this.loginMethod = null;
      o.o('Removing login credentials for https://index.docker.io/v1/\n');
      return o.res(0);
    }
    cmdPush(a, o) {
      const f = this.parseFlags(a, { 'a|all-tags': 'b', 'q|quiet': 'b', 'disable-content-trust': 'b', 'platform': 's' }, 'push');
      if (f._.length !== 1) throw this.usageErr('push', 'docker push [OPTIONS] NAME[:TAG]', 'Upload an image to a registry', 1, 'exactly');
      const r = parseRef(f._[0]);
      if (!r.valid) throw new CmdError('invalid reference format', 1);
      const tags = f['all-tags'] ? this.images.reduce((acc, i) => acc.concat(i.repoTags.filter((t) => t.slice(0, t.lastIndexOf(':')) === r.name).map((t) => t.slice(t.lastIndexOf(':') + 1))), []) : [r.tag];
      if (!r.explicitTag && !f['all-tags']) o.o('Using default tag: latest\n');
      if (!tags.length || !this.findImage(r.name + ':' + tags[0])) throw new CmdError('An image does not exist locally with the tag: ' + r.name, 1);
      const repoPath = r.repo.includes('/') ? r.repo : 'library/' + r.repo;
      o.o('The push refers to repository [docker.io/' + repoPath + ']\n');
      const ns = r.repo.split('/')[0];
      const allowed = this.loggedIn && r.repo.includes('/') && ns === this.loggedIn && r.registry === 'docker.io';
      for (const tag of tags) {
        const img = this.findImage(r.name + ':' + tag);
        const layers = img.layers.filter((l) => l.id).slice().reverse();
        if (!allowed) { layers.forEach((l) => o.o(l.id.slice(0, 12) + ': Preparing\n')); o.e('denied: requested access to the resource is denied\n'); return o.res(1); }
        const known = new Set();
        Object.values(this.registry).forEach((rep) => Object.values(rep.tags).forEach((im) => im.layers.forEach((l) => { if (l.id) known.add(l.id); })));
        layers.forEach((l, idx) => o.o(l.id.slice(0, 12) + ': ' + (known.has(l.id) ? 'Layer already exists' : l.base ? 'Mounted from ' + l.base : 'Pushed') + '\n'));
        const digest = 'sha256:' + hex64('push:' + img.id + tag);
        o.o(tag + ': digest: ' + digest + ' size: ' + (layers.length * 525 + 1050) + '\n');
        const snap = clone(img); snap.repoTags = []; snap.repoDigests = []; snap.digest = digest;
        this.registry[r.repo] = this.registry[r.repo] || { tags: {} };
        this.registry[r.repo].tags[tag] = snap;
        if (!img.repoDigests.includes(r.name + '@' + digest)) img.repoDigests.push(r.name + '@' + digest);
      }
      return o.res(0);
    }

    /* ---------- redes ---------- */
    cmdNetwork(a, o) {
      const sub = a[0]; const rest = a.slice(1);
      const usage = '\nUsage:  docker network COMMAND\n\nManage networks\n\nCommands:\n  connect     Connect a container to a network\n  create      Create a network\n  disconnect  Disconnect a container from a network\n  inspect     Display detailed information on one or more networks\n  ls          List networks\n  prune       Remove all unused networks\n  rm          Remove one or more networks\n\nRun \'docker network COMMAND --help\' for more information on a command.\n';
      if (!sub || sub === '--help') { o.o(usage); return o.res(0); }
      switch (sub) {
        case 'ls': case 'list': {
          const f = this.parseFlags(rest, { 'q|quiet': 'b', 'f|filter': 'l', 'format': 's', 'no-trunc': 'b' }, 'network ls');
          let nets = this.networks.slice().sort((x, y) => (x.name < y.name ? -1 : 1));
          (f.filter || []).forEach((fl) => { const [k, v] = fl.split('='); nets = nets.filter((n) => (k === 'name' ? n.name.includes(v) : k === 'driver' ? n.driver === v : k === 'type' ? (v === 'custom') === !n.builtin : k === 'label' ? v.split('=')[0] in n.labels : true)); });
          const items = nets.map((n) => ({ ID: f['no-trunc'] ? n.id : short(n.id), Name: n.name, Driver: n.driver, Scope: n.scope, IPv6: 'false', Internal: String(!!n.internal) }));
          if (f.quiet) { o.o(items.map((i) => i.ID + '\n').join('')); return o.res(0); }
          if (f.format) { o.o(formatRows(f.format, items, 'NETWORK ID')); return o.res(0); }
          o.o(tabTable([['NETWORK ID', 'NAME', 'DRIVER', 'SCOPE']].concat(items.map((i) => [i.ID, i.Name, i.Driver, i.Scope]))));
          return o.res(0);
        }
        case 'create': {
          const f = this.parseFlags(rest, { 'd|driver': 's', 'subnet': 's', 'gateway': 's', 'internal': 'b', 'label': 'l', 'attachable': 'b', 'ip-range': 's', 'o|opt': 'l', 'ipv6': 'b' }, 'network create');
          if (f._.length !== 1) throw this.usageErr('network create', 'docker network create [OPTIONS] NETWORK', 'Create a network', 1, 'exactly');
          const name = f._[0];
          if (this.findNetwork(name) && this.findNetwork(name).name === name) throw new CmdError('Error response from daemon: network with name ' + name + ' already exists', 1);
          const drv = f.driver || 'bridge';
          if (drv === 'overlay') throw new CmdError('Error response from daemon: This node is not a swarm manager. Use "docker swarm init" or "docker swarm join" to connect this node to swarm and try again.', 1);
          if (!['bridge', 'macvlan', 'ipvlan'].includes(drv)) throw new CmdError('Error response from daemon: plugin "' + drv + '" not found', 1);
          const labels = {}; (f.label || []).forEach((l) => { const i = l.indexOf('='); labels[i < 0 ? l : l.slice(0, i)] = i < 0 ? '' : l.slice(i + 1); });
          const n = this.createNetwork(name, { driver: drv, labels, internal: f.internal, subnet: f.subnet });
          o.o(n.id + '\n');
          return o.res(0);
        }
        case 'rm': case 'remove': {
          const f = this.parseFlags(rest, { 'f|force': 'b' }, 'network rm');
          if (!f._.length) throw this.usageErr('network rm', 'docker network rm NETWORK [NETWORK...]', 'Remove one or more networks', 1);
          let code = 0;
          for (const ref of f._) {
            const n = this.findNetwork(ref);
            if (!n) { if (!f.force) { o.e('Error response from daemon: network ' + ref + ' not found\n'); code = 1; } continue; }
            if (n.builtin) { o.e('Error response from daemon: ' + n.name + ' is a pre-defined network and cannot be removed\n'); code = 1; continue; }
            if (this.netContainers(n).some((c) => this.isRunning(c))) { o.e('Error response from daemon: error while removing network: network ' + n.name + ' id ' + n.id + ' has active endpoints\n'); code = 1; continue; }
            this.netContainers(n).forEach((c) => { delete c.networks[n.name]; });
            this.networks = this.networks.filter((x) => x !== n);
            o.o(ref + '\n');
          }
          return o.res(code);
        }
        case 'inspect': {
          const f = this.parseFlags(rest, { 'f|format': 's', 'v|verbose': 'b' }, 'network inspect');
          if (!f._.length) throw this.usageErr('network inspect', 'docker network inspect [OPTIONS] NETWORK [NETWORK...]', 'Display detailed information on one or more networks', 1);
          const objs = []; let code = 0;
          for (const ref of f._) { const n = this.findNetwork(ref); if (!n) { o.e('Error response from daemon: network ' + ref + ' not found\n'); code = 1; continue; } objs.push(this.inspectNetwork(n)); }
          if (f.format) objs.forEach((x) => o.o(renderTemplate(f.format.replace(/\\n/g, '\n'), x) + '\n')); else o.o(JSON.stringify(objs, null, 4) + '\n');
          return o.res(code);
        }
        case 'connect': {
          const f = this.parseFlags(rest, { 'alias': 'l', 'ip': 's' }, 'network connect');
          if (f._.length !== 2) throw this.usageErr('network connect', 'docker network connect [OPTIONS] NETWORK CONTAINER', 'Connect a container to a network', 2, 'exactly');
          const n = this.findNetwork(f._[0]);
          if (!n) throw new CmdError('Error response from daemon: network ' + f._[0] + ' not found', 1);
          const c = this.getContainer(f._[1]);
          if (c.networks[n.name]) throw new CmdError('Error response from daemon: endpoint with name ' + c.name + ' already exists in network ' + n.name, 1);
          if (n.name === 'host' || c.networks.host) throw new CmdError('Error response from daemon: container cannot be disconnected from host network or connected to host network', 1);
          c.networks[n.name] = { ip: '', mac: '', aliases: (f.alias || []).slice(), endpointId: hex64('ep' + c.id + n.name) };
          if (this.isRunning(c)) this.attachIps(c);
          return o.res(0);
        }
        case 'disconnect': {
          const f = this.parseFlags(rest, { 'f|force': 'b' }, 'network disconnect');
          if (f._.length !== 2) throw this.usageErr('network disconnect', 'docker network disconnect [OPTIONS] NETWORK CONTAINER', 'Disconnect a container from a network', 2, 'exactly');
          const n = this.findNetwork(f._[0]);
          if (!n) throw new CmdError('Error response from daemon: network ' + f._[0] + ' not found', 1);
          const c = this.getContainer(f._[1]);
          if (!c.networks[n.name]) throw new CmdError('Error response from daemon: container ' + c.id + ' is not connected to network ' + n.name, 1);
          delete c.networks[n.name];
          return o.res(0);
        }
        case 'prune': {
          const f = this.parseFlags(rest, { 'f|force': 'b', 'filter': 'l' }, 'network prune');
          if (!f.force) o.o('WARNING! This will remove all custom networks not used by at least one container.\nAre you sure you want to continue? [y/N] y\n');
          const del = this.networks.filter((n) => !n.builtin && !this.netContainers(n).length);
          this.networks = this.networks.filter((n) => !del.includes(n));
          if (del.length) o.o('Deleted Networks:\n' + del.map((n) => n.name + '\n').join(''));
          return o.res(0);
        }
        default: throw new CmdError("docker: 'network " + sub + "' is not a docker command.\nSee 'docker --help'", 1);
      }
    }

    /* ---------- volúmenes ---------- */
    cmdVolume(a, o) {
      const sub = a[0]; const rest = a.slice(1);
      if (!sub || sub === '--help') { o.o('\nUsage:  docker volume COMMAND\n\nManage volumes\n\nCommands:\n  create      Create a volume\n  inspect     Display detailed information on one or more volumes\n  ls          List volumes\n  prune       Remove unused local volumes\n  rm          Remove one or more volumes\n\nRun \'docker volume COMMAND --help\' for more information on a command.\n'); return o.res(0); }
      switch (sub) {
        case 'ls': case 'list': {
          const f = this.parseFlags(rest, { 'q|quiet': 'b', 'f|filter': 'l', 'format': 's', 'cluster': 'b' }, 'volume ls');
          let vols = this.volumes.slice().sort((x, y) => (x.name < y.name ? -1 : 1));
          (f.filter || []).forEach((fl) => { const [k, v] = fl.split('='); vols = vols.filter((x) => (k === 'name' ? x.name.includes(v) : k === 'dangling' ? (v === 'true') === !this.volumeUsers(x).length : k === 'label' ? v.split('=')[0] in x.labels : k === 'driver' ? x.driver === v : true)); });
          const items = vols.map((v) => ({ Driver: v.driver, Name: v.name, Mountpoint: '/var/lib/docker/volumes/' + v.name + '/_data', Scope: 'local', Labels: Object.keys(v.labels).map((k) => k + '=' + v.labels[k]).join(','), Size: humanSize(this.volumeSize(v)) }));
          if (f.quiet) { o.o(items.map((i) => i.Name + '\n').join('')); return o.res(0); }
          if (f.format) { o.o(formatRows(f.format, items)); return o.res(0); }
          o.o(tabTable([['DRIVER', 'VOLUME NAME']].concat(items.map((i) => [i.Driver, i.Name]))));
          return o.res(0);
        }
        case 'create': {
          const f = this.parseFlags(rest, { 'd|driver': 's', 'label': 'l', 'o|opt': 'l', 'name': 's' }, 'volume create');
          const name = f.name || f._[0] || null;
          if (name && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(name)) throw new CmdError('Error response from daemon: create ' + name + ': "' + name + '" includes invalid characters for a local volume name, only "[a-zA-Z0-9][a-zA-Z0-9_.-]" are allowed. If you intended to pass a host directory, use absolute path', 1);
          const labels = {}; (f.label || []).forEach((l) => { const i = l.indexOf('='); labels[i < 0 ? l : l.slice(0, i)] = i < 0 ? '' : l.slice(i + 1); });
          const v = (name && this.findVolume(name)) || this.createVolume(name, { labels, driver: f.driver });
          if (!name) v.anonymous = false;
          o.o(v.name + '\n');
          return o.res(0);
        }
        case 'rm': case 'remove': {
          const f = this.parseFlags(rest, { 'f|force': 'b' }, 'volume rm');
          if (!f._.length) throw this.usageErr('volume rm', 'docker volume rm [OPTIONS] VOLUME [VOLUME...]', 'Remove one or more volumes. You cannot remove a volume that is in use by a container.', 1);
          let code = 0;
          for (const name of f._) {
            const v = this.findVolume(name);
            if (!v) { if (!f.force) { o.e('Error response from daemon: get ' + name + ': no such volume\n'); code = 1; } continue; }
            const users = this.volumeUsers(v);
            if (users.length) { o.e('Error response from daemon: remove ' + name + ': volume is in use - [' + users.map((c) => c.id).join(', ') + ']\n'); code = 1; continue; }
            this.volumes = this.volumes.filter((x) => x !== v);
            o.o(name + '\n');
          }
          return o.res(code);
        }
        case 'inspect': {
          const f = this.parseFlags(rest, { 'f|format': 's' }, 'volume inspect');
          if (!f._.length) throw this.usageErr('volume inspect', 'docker volume inspect [OPTIONS] VOLUME [VOLUME...]', 'Display detailed information on one or more volumes', 1);
          const objs = []; let code = 0;
          for (const name of f._) { const v = this.findVolume(name); if (!v) { o.e('Error response from daemon: get ' + name + ': no such volume\n'); code = 1; continue; } objs.push(this.inspectVolume(v)); }
          if (f.format) objs.forEach((x) => o.o(renderTemplate(f.format, x) + '\n')); else o.o(JSON.stringify(objs, null, 4) + '\n');
          return o.res(code);
        }
        case 'prune': {
          const f = this.parseFlags(rest, { 'f|force': 'b', 'a|all': 'b', 'filter': 'l' }, 'volume prune');
          if (!f.force) o.o('WARNING! This will remove ' + (f.all ? 'all' : 'anonymous') + ' local volumes not used by at least one container.\nAre you sure you want to continue? [y/N] y\n');
          const del = this.volumes.filter((v) => !this.volumeUsers(v).length && (f.all || v.anonymous));
          const size = del.reduce((s, v) => s + this.volumeSize(v), 0);
          this.volumes = this.volumes.filter((v) => !del.includes(v));
          if (del.length) o.o('Deleted Volumes:\n' + del.map((v) => v.name + '\n').join('') + '\n');
          o.o('Total reclaimed space: ' + humanSize(size) + '\n');
          return o.res(0);
        }
        default: throw new CmdError("docker: 'volume " + sub + "' is not a docker command.\nSee 'docker --help'", 1);
      }
    }

    /* ---------- system / prune ---------- */
    diskUsage() {
      const layerSizes = {};
      this.images.forEach((i) => i.layers.forEach((l) => { if (l.id) layerSizes[l.id] = l.size; }));
      const imgTotal = Object.values(layerSizes).reduce((s, x) => s + x, 0);
      const usedImgs = this.images.filter((i) => this.imageInUse(i).length);
      const usedLayers = {};
      usedImgs.forEach((i) => i.layers.forEach((l) => { if (l.id) usedLayers[l.id] = l.size; }));
      const imgReclaim = imgTotal - Object.values(usedLayers).reduce((s, x) => s + x, 0);
      const cSize = (c) => Object.keys(c.fs.files).reduce((s, k) => s + utf8Len(c.fs.files[k]), 0) + (c.everStarted ? 1093 : 0);
      const cTotal = this.containers.reduce((s, c) => s + cSize(c), 0);
      const cReclaim = this.containers.filter((c) => !this.isRunning(c)).reduce((s, c) => s + cSize(c), 0);
      const vTotal = this.volumes.reduce((s, v) => s + this.volumeSize(v), 0);
      const vReclaim = this.volumes.filter((v) => !this.volumeUsers(v).length).reduce((s, v) => s + this.volumeSize(v), 0);
      const bc = Object.values(this.buildCache);
      const bTotal = bc.reduce((s, x) => s + (x.size || 0), 0);
      const pct = (r, t) => (t ? ' (' + Math.round(r / t * 100) + '%)' : '');
      return [
        { Type: 'Images', TotalCount: String(this.images.length), Active: String(usedImgs.length), Size: humanSize(imgTotal), Reclaimable: humanSize(imgReclaim) + pct(imgReclaim, imgTotal) },
        { Type: 'Containers', TotalCount: String(this.containers.length), Active: String(this.containers.filter((c) => this.isRunning(c)).length), Size: humanSize(cTotal), Reclaimable: humanSize(cReclaim) + pct(cReclaim, cTotal) },
        { Type: 'Local Volumes', TotalCount: String(this.volumes.length), Active: String(this.volumes.filter((v) => this.volumeUsers(v).length).length), Size: humanSize(vTotal), Reclaimable: humanSize(vReclaim) + pct(vReclaim, vTotal) },
        { Type: 'Build Cache', TotalCount: String(bc.length), Active: '0', Size: humanSize(bTotal), Reclaimable: humanSize(bTotal) }
      ];
    }
    cmdSystem(a, o) {
      const sub = a[0]; const rest = a.slice(1);
      if (sub === 'df') {
        const f = this.parseFlags(rest, { 'v|verbose': 'b', 'format': 's' }, 'system df');
        const rows = this.diskUsage();
        if (f.format) { o.o(formatRows(f.format, rows)); return o.res(0); }
        o.o(tabTable([['TYPE', 'TOTAL', 'ACTIVE', 'SIZE', 'RECLAIMABLE']].concat(rows.map((r) => [r.Type, r.TotalCount, r.Active, r.Size, r.Reclaimable]))));
        if (f.verbose) {
          o.o('\nImages space usage:\n\n' + tabTable([['REPOSITORY', 'TAG', 'IMAGE ID', 'CREATED', 'SIZE', 'SHARED SIZE', 'UNIQUE SIZE', 'CONTAINERS']].concat(this.imageRows(null, { all: true }).map((r) => [r.Repository, r.Tag, r.ID, r.CreatedSince, r.Size, '0B', r.Size, String(this.imageInUse(r.img).length)]))));
          o.o('\nContainers space usage:\n\n' + tabTable([['CONTAINER ID', 'IMAGE', 'COMMAND', 'LOCAL VOLUMES', 'SIZE', 'CREATED', 'STATUS', 'NAMES']].concat(this.containers.map((c) => { const i = this.psItem(c); return [i.ID, i.Image, i.Command, String(c.mounts.filter((m) => m.type === 'volume').length), '0B', i.RunningFor, i.Status, i.Names]; }))));
          o.o('\nLocal Volumes space usage:\n\n' + tabTable([['VOLUME NAME', 'LINKS', 'SIZE']].concat(this.volumes.map((v) => [v.name, String(this.volumeUsers(v).length), humanSize(this.volumeSize(v))]))));
        }
        return o.res(0);
      }
      if (sub === 'prune') return this.cmdPrune('system', rest, o);
      if (sub === 'info') return this.cmdInfo(rest, o);
      if (sub === 'events') { o.o(''); return o.res(0); }
      o.o('\nUsage:  docker system COMMAND\n\nManage Docker\n\nCommands:\n  df          Show docker disk usage\n  events      Get real time events from the server\n  info        Display system-wide information\n  prune       Remove unused data\n\nRun \'docker system COMMAND --help\' for more information on a command.\n');
      return o.res(0);
    }
    cmdPrune(kind, a, o) {
      const f = this.parseFlags(a, { 'a|all': 'b', 'f|force': 'b', 'volumes': 'b', 'filter': 'l' }, kind === 'system' ? 'system prune' : kind + ' prune');
      if (!f.force) {
        if (kind === 'system') o.o('WARNING! This will remove:\n  - all stopped containers\n  - all networks not used by at least one container\n' + (f.volumes ? '  - all anonymous volumes not used by at least one container\n' : '') + (f.all ? '  - all images without at least one container associated to them\n' : '  - all dangling images\n') + '  - ' + (f.all ? 'all' : 'unused') + ' build cache\n\nAre you sure you want to continue? [y/N] y\n');
        if (kind === 'container') o.o('WARNING! This will remove all stopped containers.\nAre you sure you want to continue? [y/N] y\n');
        if (kind === 'image') o.o('WARNING! This will remove all ' + (f.all ? 'images without at least one container associated to them' : 'dangling images') + '.\nAre you sure you want to continue? [y/N] y\n');
        if (kind === 'builder') o.o('WARNING! This will remove all dangling build cache. Are you sure you want to continue? [y/N] y\n');
      }
      let reclaimed = 0;
      if (kind === 'container' || kind === 'system') {
        const del = this.containers.filter((c) => !this.isRunning(c));
        del.forEach((c) => this.removeContainer(c, false));
        if (del.length) o.o('Deleted Containers:\n' + del.map((c) => c.id + '\n').join('') + '\n');
      }
      if (kind === 'system') {
        const dn = this.networks.filter((n) => !n.builtin && !this.netContainers(n).length);
        this.networks = this.networks.filter((n) => !dn.includes(n));
        if (dn.length) o.o('Deleted Networks:\n' + dn.map((n) => n.name + '\n').join('') + '\n');
        if (f.volumes) {
          const dv = this.volumes.filter((v) => v.anonymous && !this.volumeUsers(v).length);
          reclaimed += dv.reduce((s, v) => s + this.volumeSize(v), 0);
          this.volumes = this.volumes.filter((v) => !dv.includes(v));
          if (dv.length) o.o('Deleted Volumes:\n' + dv.map((v) => v.name + '\n').join('') + '\n');
        }
      }
      if (kind === 'image' || kind === 'system') {
        const di = this.images.filter((i) => !this.imageInUse(i).length && (f.all || !i.repoTags.length));
        if (di.length) {
          o.o('Deleted Images:\n');
          di.forEach((i) => { i.repoTags.forEach((t) => o.o('untagged: ' + t + '\n')); i.repoDigests.forEach((d) => o.o('untagged: ' + d + '\n')); o.o('deleted: ' + i.id + '\n'); reclaimed += i.size; this.removeImageObj(i); });
          o.o('\n');
        }
      }
      if (kind === 'builder' || kind === 'system') {
        const keys = Object.keys(this.buildCache);
        const bsize = keys.reduce((s, k) => s + (this.buildCache[k].size || 0), 0);
        if (keys.length) { o.o('Deleted build cache objects:\n' + keys.slice(0, 50).map((k) => k.slice(0, 25) + '\n').join('') + '\n'); reclaimed += bsize; }
        this.buildCache = {};
        if (kind === 'builder') { o.o('Total:\t' + humanSize(bsize) + '\n'); return o.res(0); }
      }
      o.o('Total reclaimed space: ' + humanSize(reclaimed) + '\n');
      return o.res(0);
    }

    /* ======================================================================
     * 10. Docker Compose v2
     * ==================================================================== */
    loadCompose(g) {
      const host = this.hostFs();
      const dir = g.projectDir ? this.hostAbs(g.projectDir) : this.cwd;
      let fileAbs = null;
      if (g.files.length) { fileAbs = this.hostAbs(g.files[0]); if (!host.isFile(fileAbs)) return { error: 'open ' + fileAbs + ': no such file or directory' }; }
      else {
        for (const n of ['compose.yaml', 'compose.yml', 'docker-compose.yml', 'docker-compose.yaml']) { const p = joinPath(dir, n); if (host.isFile(p)) { fileAbs = p; break; } }
        if (!fileAbs) return { error: 'no configuration file provided: not found' };
      }
      const projDir = g.projectDir ? dir : dirname(fileAbs);
      const envPath = g.envFile ? this.hostAbs(g.envFile) : joinPath(projDir, '.env');
      const envText = host.read(envPath);
      if (g.envFile && envText === undefined) return { error: 'couldn\'t find env file: ' + envPath };
      const env = envListToMap(envText ? parseEnvFile(envText) : []);
      Object.keys(this.vars).forEach((k) => { if (!['HOME', 'USER', 'PWD', 'SHELL', 'PATH'].includes(k)) env[k] = this.vars[k]; });
      const parsed = parseCompose(host.read(fileAbs), { env });
      const warnings = parsed.warnings.map((w) => (/version/.test(w.msg) ? fileAbs + ': ' : '') + w.msg);
      if (!parsed.ok) {
        const e = parsed.errors[0];
        const msg = /^(services\.|\(root\))/.test(e.msg) ? 'validating ' + fileAbs + ': ' + e.msg : e.msg;
        return { error: msg, warnings };
      }
      const data = parsed.data;
      let project = g.project || env.COMPOSE_PROJECT_NAME || data.name || basename(projDir);
      project = String(project).toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const services = {}; const order = Object.keys(data.services);
      const topVols = data.volumes || {}; const topNets = data.networks || {};
      const volName = (n) => { const d = topVols[n] || {}; return d && d.name ? d.name : (d && d.external ? n : project + '_' + n); };
      const netName = (n) => { const d = topNets[n] || {}; return d && d.name ? d.name : (d && d.external ? n : project + '_' + n); };
      for (const name of order) {
        const s = data.services[name];
        const svc = { name, raw: s };
        svc.image = s.image || null;
        if (s.build != null) {
          const b = typeof s.build === 'string' ? { context: s.build } : s.build;
          svc.build = { context: joinPath(projDir, b.context || '.'), dockerfile: b.dockerfile || 'Dockerfile', target: b.target || null, args: b.args || {} };
        } else svc.build = null;
        svc.imageName = svc.image || project + '-' + name;
        let env = [];
        for (const ef of s.env_file == null ? [] : (Array.isArray(s.env_file) ? s.env_file : [s.env_file])) {
          const pth = typeof ef === 'string' ? ef : ef.path; const req = typeof ef === 'string' ? true : ef.required !== false;
          const abs = joinPath(projDir, pth);
          const t = host.read(abs);
          if (t === undefined) { if (req) return { error: 'env file ' + abs + ' not found: stat ' + abs + ': no such file or directory', warnings }; continue; }
          env = mergeEnv(env, parseEnvFile(t));
        }
        if (s.environment) {
          if (Array.isArray(s.environment)) env = mergeEnv(env, s.environment.map((e) => (String(e).includes('=') ? String(e) : (env[e] != null ? e + '=' + env[e] : null))).filter(Boolean));
          else env = mergeEnv(env, Object.keys(s.environment).filter((k) => s.environment[k] != null || this.vars[k] != null).map((k) => k + '=' + (s.environment[k] == null ? this.vars[k] : (typeof s.environment[k] === 'boolean' ? String(s.environment[k]) : s.environment[k]))));
        }
        svc.env = env;
        svc.ports = (s.ports || []).map((p) => { const r = parsePortSpec(p); return { hostIp: r.hostIp, hostPort: r.published, containerPort: r.target, proto: r.protocol }; });
        svc.mounts = (s.volumes || []).map((v) => {
          const r = parseVolumeSpec(v);
          if (r.type === 'bind') return { type: 'bind', source: joinPath(projDir, r.source.replace(/^~/, HOME)), target: r.target, readOnly: r.readOnly, short: r.source };
          if (r.type === 'volume' && r.source) return { type: 'volume', source: volName(r.source), target: r.target, readOnly: r.readOnly, short: r.source, labels: { 'com.docker.compose.project': project, 'com.docker.compose.volume': r.source, 'com.docker.compose.version': V.compose.slice(1) } };
          return { type: r.type, source: '', target: r.target, readOnly: r.readOnly };
        });
        const nets = s.networks ? (Array.isArray(s.networks) ? s.networks : Object.keys(s.networks)) : ['default'];
        svc.netKeys = nets;
        svc.networks = nets.map((n) => ({ name: n === 'default' ? project + '_default' : netName(n), aliases: [name].concat(s.networks && !Array.isArray(s.networks) && s.networks[n] && s.networks[n].aliases ? s.networks[n].aliases : []) }));
        const deps = {};
        if (Array.isArray(s.depends_on)) s.depends_on.forEach((d) => { deps[d] = { condition: 'service_started', required: true }; });
        else if (s.depends_on) Object.keys(s.depends_on).forEach((d) => { deps[d] = { condition: (s.depends_on[d] && s.depends_on[d].condition) || 'service_started', required: !(s.depends_on[d] && s.depends_on[d].required === false) }; });
        svc.deps = deps;
        if (s.healthcheck) {
          const h = s.healthcheck;
          if (h.disable) svc.healthcheck = { Test: ['NONE'] };
          else if (h.test != null) svc.healthcheck = { Test: Array.isArray(h.test) ? h.test.slice() : ['CMD-SHELL', String(h.test)], Interval: h.interval || '30s', Timeout: h.timeout || '30s', StartPeriod: h.start_period || '0s', Retries: h.retries || 3 };
        }
        svc.command = s.command == null ? null : (Array.isArray(s.command) ? s.command.map(String) : splitArgsShell(String(s.command)));
        svc.entrypoint = s.entrypoint == null ? null : (Array.isArray(s.entrypoint) ? s.entrypoint.map(String) : splitArgsShell(String(s.entrypoint)));
        svc.restart = s.restart ? this.parseRestart(String(s.restart)) : { Name: 'no', MaximumRetryCount: 0 };
        svc.containerName = s.container_name || project + '-' + name + '-1';
        services[name] = svc;
      }
      // orden topológico
      const sorted = []; const seen = {};
      const visit = (n) => { if (seen[n]) return; seen[n] = true; Object.keys(services[n].deps).forEach(visit); sorted.push(n); };
      order.forEach(visit);
      const usedNets = new Set();
      sorted.forEach((n) => services[n].networks.forEach((x) => usedNets.add(x.name)));
      return { project, file: fileAbs, dir: projDir, data, services, order: sorted, warnings, volName, netName, usedNets: Array.from(usedNets), env };
    }
    composeLines(o, verb, items) {
      if (!items.length) return;
      const w = Math.max(...items.map((x) => strlen(x[0] + ' ' + x[1])));
      o.e('[+] ' + verb + ' ' + items.length + '/' + items.length + '\n' + items.map((x) => ' ' + (x[3] ? '✘' : '✔') + ' ' + (x[0] + ' ' + x[1]).padEnd(w + 1) + ' ' + x[2] + '\n').join(''));
    }
    projectContainers(project) { return this.containers.filter((c) => c.labels['com.docker.compose.project'] === project && c.labels['com.docker.compose.oneoff'] !== 'True'); }
    svcHash(p, svc, img) { return hex64(JSON.stringify([svc.raw, svc.env, img ? img.id : '', p.project])); }
    composeCreate(p, svc, img, extraLabels, nameOverride) {
      const deps = Object.keys(svc.deps).map((d) => d + ':' + svc.deps[d].condition + ':false').join(',');
      const labels = Object.assign({}, svc.raw.labels && !Array.isArray(svc.raw.labels) ? svc.raw.labels : {}, {
        'com.docker.compose.config-hash': this.svcHash(p, svc, img), 'com.docker.compose.container-number': '1', 'com.docker.compose.depends_on': deps, 'com.docker.compose.image': img.id,
        'com.docker.compose.oneoff': 'False', 'com.docker.compose.project': p.project, 'com.docker.compose.project.config_files': p.file, 'com.docker.compose.project.working_dir': p.dir,
        'com.docker.compose.service': svc.name, 'com.docker.compose.version': V.compose.slice(1)
      }, extraLabels || {});
      const s = svc.raw;
      return this.createContainer({
        name: nameOverride || svc.containerName, image: img, imageRef: svc.imageName, cmd: svc.command, entrypoint: svc.entrypoint, env: svc.env, ports: svc.ports, mounts: svc.mounts,
        networks: svc.networks, restart: svc.restart, user: s.user != null ? String(s.user) : undefined, workdir: s.working_dir, labels, healthcheck: svc.healthcheck,
        tty: !!s.tty, interactive: !!s.stdin_open, readOnly: !!s.read_only, memory: s.mem_limit ? parseSize(String(s.mem_limit)) : 0, cpus: s.cpus ? Number(s.cpus) : 0, expose: (s.expose || []).map(String), hostname: s.hostname
      });
    }
    composeEnsureImage(p, svc, o, f, built) {
      if (svc.build && (f.build || !this.findImage(svc.imageName))) {
        if (built[svc.name]) return built[svc.name];
        const r = this.build({ context: svc.build.context, dockerfile: svc.build.dockerfile === 'Dockerfile' ? null : relTo(joinPath(svc.build.context, svc.build.dockerfile), this.cwd) || svc.build.dockerfile, tags: [svc.imageName], target: svc.build.target, noCache: !!f['no-cache'], buildArgs: svc.build.args || {}, labels: {}, prefix: svc.name }, o);
        if (!r.ok) throw new CmdError('', 17);
        built[svc.name] = r.image;
        return r.image;
      }
      let img = this.findImage(svc.imageName);
      if (!img) {
        const ls = [];
        const r = this.pull(svc.imageName, ls, {});
        if (r.error) { o.e('[+] Running 0/1\n ✘ ' + svc.name + ' Error ' + r.error.split(':')[0] + '\n'); throw new CmdError('Error response from daemon: ' + r.error, 18); }
        o.e('[+] Pulling 1/1\n ✔ ' + svc.name + ' Pulled\n');
        img = r.image;
      }
      return img;
    }
    cmdCompose(a, o, io) {
      const g = { files: [], project: null, envFile: null, projectDir: null };
      let i = 0;
      for (; i < a.length && a[i].startsWith('-'); i++) {
        const x = a[i];
        if (x === '-f' || x === '--file') g.files.push(a[++i]);
        else if (x === '-p' || x === '--project-name') g.project = a[++i];
        else if (x === '--env-file') g.envFile = a[++i];
        else if (x === '--project-directory') g.projectDir = a[++i];
        else if (x === '--profile' || x === '--ansi' || x === '--progress' || x === '--parallel') i++;
        else if (x === '-v' || x === '--version') { o.o('Docker Compose version ' + V.compose + '\n'); return o.res(0); }
        else if (x === '-h' || x === '--help') { o.o(COMPOSE_HELP); return o.res(0); }
        else throw new CmdError('unknown flag: ' + x, 1);
      }
      const sub = a[i]; const rest = a.slice(i + 1);
      if (!sub) { o.o(COMPOSE_HELP); return o.res(0); }
      if (sub === 'version') { o.o('Docker Compose version ' + V.compose + '\n'); return o.res(0); }
      if (sub === 'ls') {
        const projects = {};
        this.containers.forEach((c) => { const pn = c.labels['com.docker.compose.project']; if (!pn) return; const pr = projects[pn] = projects[pn] || { run: 0, exited: 0, file: c.labels['com.docker.compose.project.config_files'] }; if (c.state === 'running') pr.run++; else pr.exited++; });
        const rows = [['NAME', 'STATUS', 'CONFIG FILES']];
        Object.keys(projects).sort().filter((k) => rest.includes('-a') || rest.includes('--all') || projects[k].run).forEach((k) => rows.push([k, (projects[k].run ? 'running(' + projects[k].run + ')' : '') + (projects[k].exited ? (projects[k].run ? ', ' : '') + 'exited(' + projects[k].exited + ')' : ''), projects[k].file]));
        o.o(tabTable(rows, 0, 3));
        return o.res(0);
      }
      const known = ['up', 'down', 'ps', 'logs', 'config', 'build', 'exec', 'stop', 'start', 'restart', 'pull', 'run', 'rm', 'kill', 'images', 'port', 'top', 'pause', 'unpause', 'create'];
      if (!known.includes(sub)) throw new CmdError('unknown docker command: "compose ' + sub + '"', 1);
      const p = this.loadCompose(g);
      (p.warnings || []).forEach((w) => o.e('WARN[0000] ' + w + '\n'));
      if (p.error) throw new CmdError(p.error, sub === 'config' ? 15 : 1);
      const svcArgs = (args) => { const bad = args.find((x) => !p.services[x]); if (bad) throw new CmdError('no such service: ' + bad, 1); return args.length ? args : p.order.slice(); };
      try {
        switch (sub) {
          case 'config': return this.composeConfig(p, rest, o);
          case 'up': case 'create': return this.composeUp(p, sub === 'create' ? ['--no-start'].concat(rest) : rest, o, svcArgs);
          case 'down': return this.composeDown(p, rest, o);
          case 'ps': return this.composePs(p, rest, o);
          case 'logs': return this.composeLogs(p, rest, o, svcArgs);
          case 'build': {
            const f = this.parseFlags(rest, { 'no-cache': 'b', 'pull': 'b', 'q|quiet': 'b', 'build-arg': 'l', 'progress': 's' }, 'compose build');
            const names = svcArgs(f._).filter((n) => p.services[n].build);
            const built = {};
            names.forEach((n) => this.composeEnsureImage(p, p.services[n], o, { build: true, 'no-cache': f['no-cache'] }, built));
            this.composeLines(o, 'Building', names.map((n) => ['Service', n, 'Built']));
            return o.res(0);
          }
          case 'pull': {
            const names = svcArgs(rest.filter((x) => !x.startsWith('-'))).filter((n) => p.services[n].image);
            const items = [];
            for (const n of names) { const ls = []; const r = this.pull(p.services[n].image, ls, {}); if (r.error) { items.push(['', n, 'Error', true]); this.composeLines(o, 'Pulling', items); throw new CmdError('Error response from daemon: ' + r.error, 18); } items.push(['', n, 'Pulled']); }
            this.composeLines(o, 'Pulling', items.map((x) => [x[1], '', x[2]]).map((x) => [x[0], x[1], x[2]]));
            return o.res(0);
          }
          case 'exec': {
            const f = this.parseFlags(rest, { 'T|no-TTY': 'b', 'd|detach': 'b', 'u|user': 's', 'w|workdir': 's', 'e|env': 'l', 'index': 's', 'privileged': 'b', 'i|interactive': 'b', 't|tty': 'b' }, 'compose exec', { stopAtPositional: true });
            if (f._.length < 2) throw new CmdError('"docker compose exec" requires at least 2 arguments.\nSee \'docker compose exec --help\'.\n\nUsage:  docker compose exec [OPTIONS] SERVICE COMMAND [ARGS...]\n\nExecute a command in a running container', 1);
            if (!p.services[f._[0]]) throw new CmdError('service "' + f._[0] + '" is not running', 1);
            const c = this.projectContainers(p.project).find((x) => x.labels['com.docker.compose.service'] === f._[0] && x.state === 'running');
            if (!c) throw new CmdError('service "' + f._[0] + '" is not running', 1);
            return this.execIn(c, f._.slice(1), { interactive: !f['no-TTY'], tty: !f['no-TTY'], detach: f.detach, user: f.user, workdir: f.workdir, env: f.env }, o, io);
          }
          case 'stop': case 'start': case 'restart': case 'kill': case 'pause': case 'unpause': {
            const names = svcArgs(rest.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x)));
            const ordered = sub === 'stop' || sub === 'kill' ? names.slice().reverse() : names;
            const items = [];
            for (const n of ordered) {
              const c = this.projectContainers(p.project).find((x) => x.labels['com.docker.compose.service'] === n);
              if (!c) continue;
              const cname = c.name;
              if (sub === 'stop') { this.stopContainer(c, false); items.push(['Container', cname, 'Stopped']); }
              else if (sub === 'kill') { if (this.isRunning(c)) { this.stopContainer(c, true); items.push(['Container', cname, 'Killed']); } }
              else if (sub === 'pause') { if (c.state === 'running') c.state = 'paused'; items.push(['Container', cname, 'Paused']); }
              else if (sub === 'unpause') { if (c.state === 'paused') c.state = 'running'; items.push(['Container', cname, 'Unpaused']); }
              else {
                if (sub === 'restart' && this.isRunning(c)) this.stopContainer(c, false);
                c.manualStop = false;
                try { if (!this.isRunning(c)) this.startContainer(c, {}); } catch (e) { if (!(e instanceof CmdError)) throw e; this.composeLines(o, sub === 'restart' ? 'Restarting' : 'Running', items); throw new CmdError('Error response from daemon: ' + e.message, 1); }
                items.push(['Container', cname, 'Started']);
              }
            }
            this.composeLines(o, { stop: 'Stopping', start: 'Running', restart: 'Restarting', kill: 'Killing', pause: 'Pausing', unpause: 'Unpausing' }[sub], items);
            return o.res(0);
          }
          case 'rm': {
            const f = this.parseFlags(rest, { 'f|force': 'b', 's|stop': 'b', 'v|volumes': 'b' }, 'compose rm');
            const names = svcArgs(f._);
            const items = [];
            this.projectContainers(p.project).filter((c) => names.includes(c.labels['com.docker.compose.service'])).forEach((c) => {
              if (this.isRunning(c)) { if (!f.stop) return; this.stopContainer(c, false); }
              this.removeContainer(c, !!f.volumes); items.push(['Container', c.name, 'Removed']);
            });
            if (!items.length) { o.e('No stopped containers\n'); return o.res(0); }
            if (!f.force) o.o('Going to remove ' + items.map((x) => x[1]).join(', ') + '\n');
            this.composeLines(o, 'Removing', items);
            return o.res(0);
          }
          case 'images': {
            const rows = [['CONTAINER', 'REPOSITORY', 'TAG', 'IMAGE ID', 'SIZE']];
            this.projectContainers(p.project).forEach((c) => { const img = this.containerImage(c); const pr = parseRef(c.imageRef); const t = (img.repoTags.find((x) => x === pr.name + ':' + pr.tag) || img.repoTags[0] || '<none>:<none>'); rows.push([c.name, t.slice(0, t.lastIndexOf(':')), t.slice(t.lastIndexOf(':') + 1), short(img.id), humanSize(img.size)]); });
            o.o(tabTable(rows, 0, 3));
            return o.res(0);
          }
          case 'port': {
            const [svcN, port] = rest.filter((x) => !x.startsWith('-'));
            const c = this.projectContainers(p.project).find((x) => x.labels['com.docker.compose.service'] === svcN);
            if (!c) throw new CmdError('service "' + svcN + '" is not running', 1);
            const b = c.ports.find((x) => String(x.containerPort) === String(port).split('/')[0]);
            if (!b) throw new CmdError('no port ' + port + '/tcp for container ' + c.name + ': ' + (c.ports.length ? '' : 'none'), 1);
            o.o((b.hostIp || '0.0.0.0') + ':' + b.hostPort + '\n');
            return o.res(0);
          }
          case 'top': {
            this.projectContainers(p.project).filter((c) => c.state === 'running').forEach((c) => { o.o(c.name + '\n'); const r = this.cmdTop([c.name], new OutBuf()); o.o(r.out + '\n'); });
            return o.res(0);
          }
          case 'run': return this.composeRun(p, rest, o, io);
          default: throw new CmdError('unknown docker command: "compose ' + sub + '"', 1);
        }
      } catch (e) {
        if (e instanceof CmdError && (e.code === 17 || e.code === 18)) return o.res(e.code === 17 ? 17 : 18);
        throw e;
      }
    }
    composeConfig(p, rest, o) {
      const f = this.parseFlags(rest, { 'q|quiet': 'b', 'services': 'b', 'volumes': 'b', 'format': 's', 'images': 'b', 'hash': 's', 'no-interpolate': 'b', 'networks': 'b' }, 'compose config');
      if (f.quiet) return o.res(0);
      if (f.services) { o.o(Object.keys(p.services).map((s) => s + '\n').join('')); return o.res(0); }
      if (f.volumes) { o.o(Object.keys(p.data.volumes || {}).map((s) => s + '\n').join('')); return o.res(0); }
      if (f.networks) { o.o(Object.keys(p.data.networks || {}).concat(p.usedNets.includes(p.project + '_default') ? ['default'] : []).map((s) => s + '\n').join('')); return o.res(0); }
      if (f.images) { o.o(p.order.map((n) => p.services[n].imageName + '\n').join('')); return o.res(0); }
      const doc = { name: p.project, services: {} };
      for (const n of Object.keys(p.services).sort()) {
        const s = p.services[n]; const raw = s.raw; const out = {};
        if (s.build) out.build = { context: s.build.context, dockerfile: s.build.dockerfile };
        if (s.build && s.build.target) out.build.target = s.build.target;
        if (s.command) out.command = s.command;
        if (raw.container_name) out.container_name = raw.container_name;
        if (Object.keys(s.deps).length) { out.depends_on = {}; Object.keys(s.deps).sort().forEach((d) => { out.depends_on[d] = { condition: s.deps[d].condition, required: s.deps[d].required }; }); }
        if (s.entrypoint) out.entrypoint = s.entrypoint;
        if (s.env.length) { out.environment = {}; s.env.forEach((kv) => { const i2 = kv.indexOf('='); out.environment[kv.slice(0, i2)] = kv.slice(i2 + 1); }); out.environment = sortObj(out.environment); }
        if (raw.expose) out.expose = raw.expose.map(String);
        if (s.healthcheck) out.healthcheck = sortObj({ test: s.healthcheck.Test, interval: s.healthcheck.Interval, timeout: s.healthcheck.Timeout, retries: s.healthcheck.Retries, start_period: s.healthcheck.StartPeriod });
        if (s.image) out.image = s.image;
        out.networks = {}; s.netKeys.forEach((k) => { out.networks[k] = raw.networks && !Array.isArray(raw.networks) && raw.networks[k] ? raw.networks[k] : null; });
        if (s.ports.length) out.ports = s.ports.map((pt) => { const x = { mode: 'ingress' }; if (pt.hostIp) x.host_ip = pt.hostIp; x.target = pt.containerPort; if (pt.hostPort) x.published = String(pt.hostPort); x.protocol = pt.proto; return x; });
        if (raw.restart) out.restart = String(raw.restart);
        if (raw.user != null) out.user = String(raw.user);
        if (s.mounts.length) out.volumes = s.mounts.map((m) => { const x = { type: m.type }; if (m.type === 'bind') { x.source = m.source; x.target = m.target; if (m.readOnly) x.read_only = true; x.bind = { create_host_path: true }; } else { if (m.short) x.source = m.short; x.target = m.target; if (m.readOnly) x.read_only = true; x.volume = {}; } return x; });
        if (raw.working_dir) out.working_dir = raw.working_dir;
        doc.services[n] = out;
      }
      const nets = {};
      if (p.usedNets.includes(p.project + '_default')) nets.default = { name: p.project + '_default' };
      Object.keys(p.data.networks || {}).forEach((k) => { nets[k] = Object.assign({ name: p.netName(k) }, p.data.networks[k] || {}); });
      if (Object.keys(nets).length) doc.networks = nets;
      if (p.data.volumes && Object.keys(p.data.volumes).length) { doc.volumes = {}; Object.keys(p.data.volumes).forEach((k) => { doc.volumes[k] = Object.assign({ name: p.volName(k) }, p.data.volumes[k] || {}); }); }
      if (f.format === 'json') { o.o(JSON.stringify(doc, null, 2) + '\n'); return o.res(0); }
      o.o(yamlLib().dump(doc, { lineWidth: -1, noRefs: true, quotingType: '"' }));
      return o.res(0);
    }
    composeUp(p, rest, o, svcArgs) {
      const f = this.parseFlags(rest, { 'd|detach': 'b', 'build': 'b', 'no-build': 'b', 'force-recreate': 'b', 'no-recreate': 'b', 'no-deps': 'b', 'remove-orphans': 'b', 'no-start': 'b', 'wait': 'b', 'quiet-pull': 'b', 'abort-on-container-exit': 'b', 'no-color': 'b', 'no-log-prefix': 'b', 't|timeout': 's', 'pull': 's', 'V|renew-anon-volumes': 'b', 'y|yes': 'b', 'scale': 'l', 'attach': 'l', 'wait-timeout': 's' }, 'compose up');
      let names = svcArgs(f._);
      if (!f['no-deps']) { const all = new Set(); const add = (n) => { if (all.has(n)) return; all.add(n); Object.keys(p.services[n].deps).forEach(add); }; names.forEach(add); names = p.order.filter((n) => all.has(n)); }
      else names = p.order.filter((n) => names.includes(n));
      // huérfanos
      const orphans = this.projectContainers(p.project).filter((c) => !p.services[c.labels['com.docker.compose.service']]);
      if (orphans.length) {
        if (f['remove-orphans']) orphans.forEach((c) => { if (this.isRunning(c)) this.stopContainer(c, false); this.removeContainer(c, false); });
        else o.e('WARN[0000] Found orphan containers ([' + orphans.map((c) => c.name).join(' ') + ']) for this project. If you removed or renamed this service in your compose file, you can run this command with the --remove-orphans flag to clean it up.\n');
      }
      const built = {}; const images = {};
      for (const n of names) images[n] = this.composeEnsureImage(p, p.services[n], o, f, built);
      const items = [];
      // redes
      const needNets = new Set(); names.forEach((n) => p.services[n].networks.forEach((x) => needNets.add(x.name)));
      for (const nn of needNets) {
        if (this.findNetwork(nn) && this.findNetwork(nn).name === nn) continue;
        const key = nn === p.project + '_default' ? 'default' : Object.keys(p.data.networks || {}).find((k) => p.netName(k) === nn);
        const def = (p.data.networks || {})[key] || {};
        if (def && def.external) throw new CmdError('network ' + nn + ' declared as external, but could not be found', 1);
        this.createNetwork(nn, { labels: { 'com.docker.compose.network': key || 'default', 'com.docker.compose.project': p.project, 'com.docker.compose.version': V.compose.slice(1) }, internal: !!(def && def.internal) });
        items.push(['Network', nn, 'Created']);
      }
      // volúmenes
      for (const k of Object.keys(p.data.volumes || {})) {
        const vn = p.volName(k);
        if (!names.some((n) => p.services[n].mounts.some((m) => m.type === 'volume' && m.source === vn))) continue;
        if (this.findVolume(vn)) continue;
        const def = p.data.volumes[k] || {};
        if (def.external) throw new CmdError('external volume "' + vn + '" not found', 1);
        this.createVolume(vn, { labels: { 'com.docker.compose.project': p.project, 'com.docker.compose.volume': k, 'com.docker.compose.version': V.compose.slice(1) } });
        items.push(['Volume', '"' + vn + '"', 'Created']);
      }
      const started = [];
      const fail = (msg) => { this.composeLines(o, 'Running', items); throw new CmdError(msg, 1); };
      for (const n of names) {
        const svc = p.services[n]; const img = images[n];
        // condiciones de dependencias
        for (const d of Object.keys(svc.deps)) {
          if (!names.includes(d)) continue;
          const dc = this.projectContainers(p.project).find((x) => x.labels['com.docker.compose.service'] === d);
          if (!dc) continue;
          const cond = svc.deps[d].condition;
          if (cond === 'service_healthy') {
            if (!dc.healthcheck || !dc.healthcheck.Test || dc.healthcheck.Test[0] === 'NONE') fail('dependency failed to start: container ' + dc.name + ' has no healthcheck configured');
            if (dc.state !== 'running') fail('dependency failed to start: container ' + dc.name + ' exited (' + dc.exitCode + ')');
            this.evalHealth(dc);
            if (dc.health && dc.health.Status !== 'healthy') { items.push(['Container', dc.name, 'Error', true]); fail('dependency failed to start: container ' + dc.name + ' is unhealthy'); }
            if (!items.some((x) => x[1] === dc.name && x[2] === 'Healthy')) items.push(['Container', dc.name, 'Healthy']);
          } else if (cond === 'service_completed_successfully') {
            if (dc.state === 'running') this.reap();
            if (dc.state !== 'exited' || dc.exitCode !== 0) fail('service "' + d + '" didn\'t complete successfully: exit ' + dc.exitCode);
          }
        }
        let c = this.projectContainers(p.project).find((x) => x.labels['com.docker.compose.service'] === n);
        const hash = this.svcHash(p, svc, img);
        let status;
        if (c && (c.labels['com.docker.compose.config-hash'] !== hash || f['force-recreate']) && !f['no-recreate']) {
          if (this.isRunning(c)) this.stopContainer(c, false);
          this.removeContainer(c, !!f['renew-anon-volumes']);
          c = null; status = 'Recreated';
        }
        if (!c) {
          try { c = this.composeCreate(p, svc, img); } catch (e) { if (e instanceof CmdError) fail('Error response from daemon: ' + e.message); throw e; }
          status = status || 'Created';
          if (f['no-start']) { items.push(['Container', c.name, 'Created']); continue; }
        }
        if (f['no-start']) continue;
        if (this.isRunning(c) && c.state !== 'restarting') { items.push(['Container', c.name, status === 'Recreated' ? 'Recreated' : 'Running']); started.push({ c, before: c.logs.length }); continue; }
        const before = c.logs.length;
        try { c.manualStop = false; if (c.state === 'restarting') c.state = 'exited'; this.startContainer(c, {}); this.checkOom(c); }
        catch (e) { if (!(e instanceof CmdError)) throw e; items.push(['Container', c.name, 'Error', true]); fail('Error response from daemon: ' + e.message); }
        started.push({ c, before });
        items.push(['Container', c.name, status === 'Recreated' ? 'Recreated' : 'Started']);
      }
      this.composeLines(o, f['no-start'] ? 'Creating' : 'Running', items);
      if (f.wait) {
        const bad = started.find((s) => s.c.state !== 'running' || (s.c.health && s.c.health.Status !== 'healthy'));
        if (bad) throw new CmdError('container ' + bad.c.name + ' ' + (bad.c.state !== 'running' ? 'exited (' + bad.c.exitCode + ')' : 'is unhealthy'), 1);
      }
      if (!f.detach && !f['no-start']) {
        const w = Math.max(0, ...started.map((s) => strlen(s.c.labels['com.docker.compose.service'] + '-1')));
        o.o('Attaching to ' + started.map((s) => s.c.labels['com.docker.compose.service'] + '-1').join(', ') + '\n');
        const all = [];
        started.forEach((s, idx) => s.c.logs.slice(s.before).forEach((l, j) => all.push({ l, idx, j, pre: (s.c.labels['com.docker.compose.service'] + '-1').padEnd(w) + '  | ' })));
        all.forEach((x) => o.o(x.pre + x.l.text + '\n'));
        if (this.foregroundMode !== 'background') {
          o.o('^CGracefully stopping... (press Ctrl+C again to force)\n');
          const st = [];
          started.slice().reverse().forEach((s) => { if (this.isRunning(s.c)) { this.stopContainer(s.c, false); } st.push(['Container', s.c.name, 'Stopped']); });
          this.composeLines(o, 'Stopping', st);
          return o.res(130);
        }
      }
      return o.res(0);
    }
    composeDown(p, rest, o) {
      const f = this.parseFlags(rest, { 'v|volumes': 'b', 'rmi': 's', 'remove-orphans': 'b', 't|timeout': 's' }, 'compose down');
      const items = [];
      const cs = this.projectContainers(p.project);
      if (cs.length > 0) {
        if (f.volumes) {
          this.composeDownVolumesCount = (this.composeDownVolumesCount || 0) + 1;
        } else {
          this.composeDownCount = (this.composeDownCount || 0) + 1;
          const snap = {};
          this.volumes.forEach((v) => { snap[v.name] = clone(v.files || {}); });
          this.composeDownSnapshots.push(snap);
        }
      }
      const rank = (c) => { const i2 = p.order.indexOf(c.labels['com.docker.compose.service']); return i2 < 0 ? 999 : i2; };
      cs.filter((c) => p.services[c.labels['com.docker.compose.service']] || f['remove-orphans']).sort((x, y) => rank(y) - rank(x)).forEach((c) => {
        if (this.isRunning(c)) this.stopContainer(c, false);
        this.removeContainer(c, !!f.volumes);
        items.push(['Container', c.name, 'Removed']);
      });
      if (f.volumes) {
        Object.keys(p.data.volumes || {}).forEach((k) => {
          const def = p.data.volumes[k] || {}; if (def.external) return;
          const vn = p.volName(k); const v = this.findVolume(vn);
          if (!v) return;
          if (this.volumeUsers(v).length) return;
          this.volumes = this.volumes.filter((x) => x !== v);
          items.push(['Volume', vn, 'Removed']);
        });
      }
      this.networks.filter((n) => n.labels['com.docker.compose.project'] === p.project).forEach((n) => {
        if (this.netContainers(n).length) return;
        this.networks = this.networks.filter((x) => x !== n);
        items.push(['Network', n.name, 'Removed']);
      });
      if (f.rmi === 'all' || f.rmi === 'local') {
        p.order.forEach((n) => {
          const s = p.services[n];
          if (f.rmi === 'local' && s.image) return;
          const img = this.findImage(s.imageName);
          if (img && !this.imageInUse(img).length) { img.repoTags = img.repoTags.filter((t) => t !== parseRef(s.imageName).name + ':' + parseRef(s.imageName).tag); if (!img.repoTags.length) this.removeImageObj(img); items.push(['Image', s.imageName, 'Removed']); }
        });
      }
      this.composeLines(o, 'Running', items);
      return o.res(0);
    }
    composePs(p, rest, o) {
      const f = this.parseFlags(rest, { 'a|all': 'b', 'q|quiet': 'b', 'services': 'b', 'format': 's', 'status': 'l', 'filter': 'l', 'no-trunc': 'b', 'orphans': 'b' }, 'compose ps');
      let cs = this.projectContainers(p.project).slice().sort((x, y) => (x.name < y.name ? -1 : 1));
      if (f._.length) cs = cs.filter((c) => f._.includes(c.labels['com.docker.compose.service']));
      if (!f.all && !f.status) cs = cs.filter((c) => this.isRunning(c));
      if (f.status) cs = cs.filter((c) => f.status.includes(c.state));
      if (f.services) { o.o(Array.from(new Set(cs.map((c) => c.labels['com.docker.compose.service']))).map((s) => s + '\n').join('')); return o.res(0); }
      if (f.quiet) { o.o(cs.map((c) => c.id + '\n').join('')); return o.res(0); }
      const items = cs.map((c) => Object.assign(this.psItem(c, f['no-trunc']), { Name: c.name, Service: c.labels['com.docker.compose.service'], Project: p.project, Image: c.imageRef, Publishers: c.ports }));
      if (f.format) { if (f.format === 'json') o.o(items.map((i) => JSON.stringify({ ID: i.c.id, Name: i.Name, Image: i.Image, Command: i.Command, Project: i.Project, Service: i.Service, State: i.State, Status: i.Status, Health: i.c.health ? i.c.health.Status : '', ExitCode: i.c.exitCode })).join('\n') + '\n'); else o.o(formatRows(f.format, items)); return o.res(0); }
      o.o(tabTable([['NAME', 'IMAGE', 'COMMAND', 'SERVICE', 'CREATED', 'STATUS', 'PORTS']].concat(items.map((i) => [i.Name, i.Image, i.Command, i.Service, i.RunningFor, i.Status, i.Ports]))));
      return o.res(0);
    }
    composeLogs(p, rest, o, svcArgs) {
      const f = this.parseFlags(rest, { 'f|follow': 'b', 'n|tail': 's', 't|timestamps': 'b', 'no-log-prefix': 'b', 'no-color': 'b', 'since': 's', 'until': 's', 'index': 's' }, 'compose logs');
      const names = svcArgs(f._);
      const cs = this.projectContainers(p.project).filter((c) => names.includes(c.labels['com.docker.compose.service'])).sort((x, y) => p.order.indexOf(x.labels['com.docker.compose.service']) - p.order.indexOf(y.labels['com.docker.compose.service']));
      const w = Math.max(0, ...cs.map((c) => strlen(c.labels['com.docker.compose.service'] + '-1')));
      const all = [];
      cs.forEach((c, ci) => {
        let logs = c.logs.map((l, j) => ({ l, j }));
        if (f.tail != null && f.tail !== 'all') logs = Number(f.tail) === 0 ? [] : logs.slice(-Number(f.tail));
        logs.forEach((x) => all.push({ t: x.l.t, ci, j: x.j, s: x.l.s, text: (f['no-log-prefix'] ? '' : (c.labels['com.docker.compose.service'] + '-1').padEnd(w) + '  | ') + (f.timestamps ? isoTime(x.l.t) + ' ' : '') + x.l.text }));
      });
      all.sort((x, y) => x.t - y.t || x.ci - y.ci || x.j - y.j);
      all.forEach((x) => { if (x.s === 'stderr') o.e(x.text + '\n'); else o.o(x.text + '\n'); });
      return o.res(0);
    }
    composeRun(p, rest, o, io) {
      const f = this.parseFlags(rest, { 'rm': 'b', 'd|detach': 'b', 'e|env': 'l', 'no-deps': 'b', 'name': 's', 'T|no-TTY': 'b', 'u|user': 's', 'w|workdir': 's', 'entrypoint': 's', 'p|publish': 'l', 'service-ports': 'b', 'i|interactive': 'b', 'build': 'b' }, 'compose run', { stopAtPositional: true });
      if (!f._.length) throw new CmdError('"docker compose run" requires at least 1 argument.', 1);
      const svc = p.services[f._[0]];
      if (!svc) throw new CmdError('no such service: ' + f._[0], 1);
      if (!f['no-deps'] && Object.keys(svc.deps).length) { const r = this.composeUp(p, ['-d'].concat(Object.keys(svc.deps)), o, (x) => x); if (r.code) return r; }
      const img = this.composeEnsureImage(p, svc, o, { build: f.build }, {});
      for (const nn of svc.networks.map((x) => x.name)) if (!this.findNetwork(nn)) this.createNetwork(nn, { labels: { 'com.docker.compose.project': p.project } });
      const name = f.name || p.project + '-' + svc.name + '-run-' + hex64('run' + this.seq).slice(0, 12);
      const svc2 = Object.assign({}, svc, { command: f._.length > 1 ? f._.slice(1) : svc.command, env: mergeEnv(svc.env, f.env || []), ports: f['service-ports'] ? svc.ports : [] });
      const c = this.composeCreate(p, svc2, img, { 'com.docker.compose.oneoff': 'True' }, name);
      c.autoRemove = !!f.rm; c.interactive = !f['no-TTY']; c.tty = !f['no-TTY'];
      try { this.startContainer(c, { foreground: !f.detach }); } catch (e) { if (e instanceof CmdError) throw new CmdError('Error response from daemon: ' + e.message, 1); throw e; }
      if (f.detach) { o.o(c.name + '\n'); return o.res(0); }
      this.writeLogs(c, o, 0);
      if (c.sessionKind && c.state === 'running') {
        const ctx = this.containerCtx(c, {}); ctx.shellName = basename((c.cmd || ['sh'])[0]);
        this.pushSession({ kind: c.sessionKind, c, ctx, main: true });
        return Object.assign(o.res(0), { session: this.sessionInfo() });
      }
      if (c.state === 'running') { this.stopContainer(c, false); }
      const code = c.exitCode;
      if (c.autoRemove) this.removeContainer(c, true, true);
      return o.res(code);
    }

    /* ======================================================================
     * 11. Sesiones interactivas (docker run -it / docker exec -it, psql, redis-cli…)
     * ==================================================================== */
    pushSession(s) { this.sessions.push(s); }
    sessionInfo() {
      const s = this.sessions[this.sessions.length - 1];
      if (!s) return null;
      return { kind: s.kind, container: s.c ? s.c.name : null, prompt: this.prompt(), depth: this.sessions.length };
    }
    popSession(code, text) {
      const s = this.sessions.pop();
      if (s && s.main && s.c && this.isRunning(s.c)) {
        const c = s.c;
        c.state = 'exited'; c.exitCode = code || 0; c.finishedAt = this.now; c.pid = 0; c.listeners = [];
        this.releaseIps(c);
        if (c.autoRemove) this.removeContainer(c, true, true);
      }
      return { code: code || 0, out: text || '', err: '' };
    }
    sessionExec(line) {
      const s = this.sessions[this.sessions.length - 1];
      const t = line.trim();
      if (s.c && !this.isRunning(s.c)) { while (this.sessions.length && this.sessions[this.sessions.length - 1].c === s.c) this.sessions.pop(); return { code: 0, out: '', err: '' }; }
      if (s.kind === 'shell') {
        if (/^(exit|logout)(\s+\d+)?$/.test(t)) return this.popSession(Number(t.split(/\s+/)[1] || 0), '');
        if (!t) return { code: 0, out: '', err: '' };
        const r = this.runScript(line, s.ctx);
        if (r.exit) { const p = this.popSession(r.code, ''); p.out = r.out || ''; p.err = r.err || ''; return p; }
        if (r.ociNotFound) { r.err = (r.err || '') + this.notFoundMsgCtx(s.ctx, r.ociNotFound); }
        if (r.session) this.pushSession({ kind: r.session, c: s.c, ctx: s.ctx, data: r.sessionData });
        return r;
      }
      if (s.kind === 'psql') {
        if (/^(\\q|exit|quit)$/.test(t)) return this.popSession(0, '');
        if (!t && !s.buf) return { code: 0, out: '', err: '' };
        s.buf = (s.buf ? s.buf + '\n' : '') + line;
        if (!/;\s*$/.test(s.buf) && !/^\\/.test(s.buf.trim())) return { code: 0, out: '', err: '' };
        const sql = s.buf; s.buf = '';
        if (/^\\\?|^help$/.test(sql.trim())) return { code: 0, out: 'General\n  \\q                     quit psql\n  \\l                     list databases\n  \\dt                    list tables\n  \\c DBNAME              connect to new database\n', err: '' };
        const r = this.sqlRun(s.data, sql);
        if (r.quit) return this.popSession(0, '');
        return r;
      }
      if (s.kind === 'mysql') {
        if (/^(\\q|exit|quit)\s*;?$/.test(t)) return this.popSession(0, 'Bye\n');
        if (!t && !s.buf) return { code: 0, out: '', err: '' };
        s.buf = (s.buf ? s.buf + '\n' : '') + line;
        if (!/;\s*$/.test(s.buf) && !/^use\s/i.test(s.buf.trim())) return { code: 0, out: '', err: '' };
        const sql = s.buf; s.buf = '';
        return this.sqlRun(s.data, sql);
      }
      if (s.kind === 'redis') {
        if (/^(exit|quit)$/i.test(t)) return this.popSession(0, '');
        if (!t) return { code: 0, out: '', err: '' };
        return { code: 0, out: this.redisExec(s.data, splitArgsShell(t)), err: '' };
      }
      if (s.kind === 'python') {
        if (/^(exit|quit)\(\)$/.test(t)) return this.popSession(0, '');
        if (!t) return { code: 0, out: '', err: '' };
        if (/^[\d\s+\-*/().]+$/.test(t)) { const v = this.arith(t); return { code: 0, out: v == null ? '' : v + '\n', err: '' }; }
        if (/^["'].*["']$/.test(t)) return { code: 0, out: "'" + t.slice(1, -1) + "'\n", err: '' };
        const r = this.pyMini(t, s.ctx || { vars: {}, c: s.c });
        if (!r.out && !r.err && /^[a-zA-Z_]\w*$/.test(t)) return { code: 1, out: '', err: 'Traceback (most recent call last):\n  File "<stdin>", line 1, in <module>\nNameError: name \'' + t + '\' is not defined\n' };
        return r;
      }
      if (s.kind === 'node') {
        if (/^\.exit$/.test(t)) return this.popSession(0, '');
        if (!t) return { code: 0, out: '', err: '' };
        if (/^[\d\s+\-*/().]+$/.test(t)) { const v = this.arith(t); return { code: 0, out: v == null ? '' : v + '\n', err: '' }; }
        const logs = this.jsLogs(t, {});
        return { code: 0, out: logs + (logs ? 'undefined\n' : ''), err: '' };
      }
      if (s.kind === 'mongosh') {
        if (/^(exit|quit)(\(\))?$/.test(t)) return this.popSession(0, '');
        if (/^show\s+dbs$/.test(t)) return { code: 0, out: 'admin   40.00 KiB\nconfig  12.00 KiB\nlocal   40.00 KiB\n', err: '' };
        return { code: 0, out: t ? '{ ok: 1 }\n' : '', err: '' };
      }
      this.sessions.pop();
      return { code: 0, out: '', err: '' };
    }
    prompt() {
      const s = this.sessions[this.sessions.length - 1];
      const tilde = (p, home) => (home && isUnder(p, home) ? '~' + p.slice(home.length) : p);
      if (!s) return 'alumno@nexus-lab:' + tilde(this.cwd, HOME) + '$ ';
      switch (s.kind) {
        case 'shell': {
          const root = s.ctx.user === 'root' || s.ctx.user === '0';
          const fam = s.ctx.family;
          if (s.ctx.shellName === 'bash') return (root ? 'root' : s.ctx.user) + '@' + s.c.hostname + ':' + tilde(s.ctx.cwd, s.ctx.vars.HOME) + (root ? '# ' : '$ ');
          if (fam === 'alpine' || fam === 'busybox') return tilde(s.ctx.cwd, s.ctx.vars.HOME) + (root ? ' # ' : ' $ ');
          return root ? '# ' : '$ ';
        }
        case 'psql': return s.data.db + (s.buf ? '-' : '=') + (s.data.data.roles[s.data.user] && s.data.data.roles[s.data.user].superuser ? '# ' : '> ');
        case 'mysql': return s.buf ? '    -> ' : 'mysql> ';
        case 'redis': return s.data.host + ':' + s.data.port + '> ';
        case 'python': return '>>> ';
        case 'node': return '> ';
        case 'mongosh': return 'test> ';
        default: return '$ ';
      }
    }

    /* ======================================================================
     * 12. API pública
     * ==================================================================== */
    exec(line) {
      const cmd = String(line == null ? '' : line).replace(/\r\n/g, '\n');
      let r;
      const inSession = this.sessions.length > 0;
      try {
        if (inSession) r = this.sessionExec(cmd);
        else if (!cmd.trim()) r = { code: 0, out: '', err: '' };
        else r = this.runScript(cmd, this.hctx);
      } catch (e) {
        r = { code: 1, out: '', err: 'error interno del simulador: ' + (e && e.message ? e.message : String(e)) + '\n' };
      }
      this.tick(2);
      this.reap();
      const res = { exitCode: r.code || 0, stdout: r.out || '', stderr: r.err || '', output: r.all != null ? r.all : (r.out || '') + (r.err || '') };
      if (r.clear) res.clear = true;
      res.prompt = this.prompt();
      res.session = this.sessionInfo();
      this.history.push({ cmd, exitCode: res.exitCode, stdout: res.stdout, stderr: res.stderr, at: isoSec(this.now), inSession: inSession ? true : undefined, session: res.session ? res.session.kind : undefined });
      return res;
    }
    listFiles() { return Object.keys(this.files).sort(); }
    state() {
      const self = this;
      return clone({
        project: this.project, cwd: this.cwd, now: isoSec(this.now),
        images: this.images.map((i) => ({ id: i.id, shortId: short(i.id), repoTags: i.repoTags, repoDigests: i.repoDigests, created: isoSec(i.created), size: i.size, sizeHuman: humanSize(i.size), source: i.source, kind: i.kind, family: i.family, config: i.config, healthcheck: i.healthcheck, layers: i.layers.map((l) => ({ id: l.id, createdBy: l.createdBy, size: l.size })), files: Object.keys(i.fs.files).sort(), pip: i.pip })),
        containers: this.containers.map((c) => ({
          id: c.id, shortId: short(c.id), name: c.name, image: c.imageRef, imageId: c.imageId, state: c.state, status: self.containerStatus(c), running: c.state === 'running',
          exitCode: c.exitCode, oomKilled: !!c.oomKilled, created: isoSec(c.created), startedAt: c.startedAt ? isoSec(c.startedAt) : null, finishedAt: c.finishedAt ? isoSec(c.finishedAt) : null,
          cmd: c.cmd, entrypoint: c.entrypoint, env: c.env, envMap: envListToMap(c.env), ports: c.ports.map((p) => ({ hostIp: p.hostIp || '0.0.0.0', hostPort: p.hostPort ? Number(p.hostPort) : null, containerPort: p.containerPort, proto: p.proto })),
          listening: c.listeners.map((l) => l.port), mounts: c.mounts.map((m) => ({ type: m.type, name: m.name || null, source: m.source, target: m.target, readOnly: m.readOnly, anonymous: !!m.anonymous })),
          networks: Object.keys(c.networks).reduce((acc, k) => { acc[k] = { ip: c.networks[k].ip || null, aliases: c.networks[k].aliases }; return acc; }, {}),
          restartPolicy: c.restart.Name, restartMaxRetries: c.restart.MaximumRetryCount || 0, restartCount: c.restartCount, user: c.user, workdir: c.workdir, memory: c.memory, cpus: c.cpus, autoRemove: c.autoRemove, readOnly: c.readOnly,
          labels: c.labels, health: c.health ? c.health.Status : null, healthcheck: c.healthcheck, logs: c.logs.map((l) => l.text),
          compose: c.labels['com.docker.compose.project'] ? { project: c.labels['com.docker.compose.project'], service: c.labels['com.docker.compose.service'] } : null,
          changedFiles: Object.keys(c.fs.files).sort(),
          changedFileContents: Object.assign({}, c.fs.files),
          tmpfsFiles: Object.keys(c.tmpfsData || {}).reduce((acc, k) => { acc[k] = Object.assign({}, c.tmpfsData[k].files); return acc; }, {}),
          bootCount: c.bootCount || 0,
          httpHits: (c.httpHits || []).slice()
        })),
        networks: this.networks.map((n) => ({ id: n.id, name: n.name, driver: n.driver, subnet: n.subnet, gateway: n.gateway, builtin: n.builtin, internal: !!n.internal, labels: n.labels, containers: self.netContainers(n).map((c) => c.name), dns: !n.builtin && n.driver === 'bridge' })),
        volumes: this.volumes.map((v) => ({ name: v.name, driver: v.driver, anonymous: v.anonymous, labels: v.labels, files: v.files, size: self.volumeSize(v), usedBy: self.volumeUsers(v).map((c) => c.name) })),
        registry: Object.keys(this.registry).reduce((acc, k) => { acc[k] = { tags: Object.keys(this.registry[k].tags).reduce((t, tag) => { const im = this.registry[k].tags[tag]; t[tag] = { id: im.id, digest: im.digest, size: im.size, cmd: im.config && im.config.Cmd ? im.config.Cmd.slice() : [], labels: im.config && im.config.Labels ? Object.assign({}, im.config.Labels) : {} }; return t; }, {}) }; return acc; }, {}),
        files: this.files, loggedIn: !!this.loggedIn, loggedInUser: this.loggedIn, loginMethod: this.loginMethod || null,
        composeDownCount: this.composeDownCount || 0,
        composeDownVolumesCount: this.composeDownVolumesCount || 0,
        composeDownSnapshots: clone(this.composeDownSnapshots || []),
        buildCache: Object.keys(this.buildCache).length,
        autoRemoved: this.autoRemoved,
        session: this.sessionInfo(),
        history: this.history
      });
    }
    presetDemo() {
      const run = (c) => this.runScript(c, this.hctx);
      ['docker pull nginx:latest', 'docker pull alpine:3.20', 'docker pull redis:7', 'docker pull hello-world',
        'docker volume create datos', 'docker network create red-demo',
        'docker run -d --name web -p 8080:80 nginx', 'docker run -d --name cache --network red-demo -v datos:/data redis:7',
        'docker run --name prueba alpine:3.20 echo hola', 'docker run hello-world', 'curl -s http://localhost:8080 > /dev/null'].forEach(run);
      this.tick(600);
      this.history = [];
    }
  }

  function OutBuf() { this.out = ''; this.err = ''; this.all = ''; }
  OutBuf.prototype.o = function (t) { if (!t) return; this.out += t; this.all += t; };
  OutBuf.prototype.e = function (t) { if (!t) return; this.err += t; this.all += t; };
  OutBuf.prototype.res = function (code) { return { code: code || 0, out: this.out, err: this.err, all: this.all }; };
  function utf8Len(s) { let n = 0; const str = String(s == null ? '' : s); for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); if (c < 0x80) n += 1; else if (c < 0x800) n += 2; else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } else n += 3; } return n; }

  const DOCKER_HELP = '\nUsage:  docker [OPTIONS] COMMAND\n\nA self-sufficient runtime for containers\n\nCommon Commands:\n  run         Create and run a new container from an image\n  exec        Execute a command in a running container\n  ps          List containers\n  build       Build an image from a Dockerfile\n  pull        Download an image from a registry\n  push        Upload an image to a registry\n  images      List images\n  login       Authenticate to a registry\n  logout      Log out from a registry\n  search      Search Docker Hub for images\n  version     Show the Docker version information\n  info        Display system-wide information\n\nManagement Commands:\n  builder     Manage builds\n  compose*    Docker Compose\n  container   Manage containers\n  image       Manage images\n  network     Manage networks\n  system      Manage Docker\n  volume      Manage volumes\n\nCommands:\n  cp          Copy files/folders between a container and the local filesystem\n  create      Create a new container\n  history     Show the history of an image\n  inspect     Return low-level information on Docker objects\n  kill        Kill one or more running containers\n  logs        Fetch the logs of a container\n  pause       Pause all processes within one or more containers\n  port        List port mappings or a specific mapping for the container\n  rename      Rename a container\n  restart     Restart one or more containers\n  rm          Remove one or more containers\n  rmi         Remove one or more images\n  start       Start one or more stopped containers\n  stats       Display a live stream of container(s) resource usage statistics\n  stop        Stop one or more running containers\n  tag         Create a tag TARGET_IMAGE that refers to SOURCE_IMAGE\n  top         Display the running processes of a container\n  unpause     Unpause all processes within one or more containers\n  update      Update configuration of one or more containers\n  wait        Block until one or more containers stop, then print their exit codes\n\nRun \'docker COMMAND --help\' for more information on a command.\n';
  const COMPOSE_HELP = '\nUsage:  docker compose [OPTIONS] COMMAND\n\nDefine and run multi-container applications with Docker\n\nCommands:\n  build       Build or rebuild services\n  config      Parse, resolve and render compose file in canonical format\n  create      Creates containers for a service\n  down        Stop and remove containers, networks\n  exec        Execute a command in a running container\n  images      List images used by the created containers\n  kill        Force stop service containers\n  logs        View output from containers\n  ls          List running compose projects\n  pause       Pause services\n  port        Print the public port for a port binding\n  ps          List containers\n  pull        Pull service images\n  restart     Restart service containers\n  rm          Removes stopped service containers\n  run         Run a one-off command on a service\n  start       Start services\n  stop        Stop services\n  top         Display the running processes\n  unpause     Unpause services\n  up          Create and start containers\n  version     Show the Docker Compose version information\n\nRun \'docker compose COMMAND --help\' for more information on a command.\n';

  /* ======================================================================
   * 13. Exportación
   * ==================================================================== */
  const DockerSim = {
    version: '1.0.0',
    dockerVersion: V.client,
    composeVersion: V.compose,
    create(opts) {
      opts = opts || {};
      const sim = new Sim(Object.assign({}, opts, { preset: null }));
      sim.foregroundMode = opts.foreground === 'background' ? 'background' : 'interrupt';
      sim.hostBusyPorts = (opts.hostBusyPorts || []).map(Number);
      sim.registryUsers = opts.registryUsers || null;
      if (opts.preset === 'servidor-demo') sim.presetDemo();
      return sim;
    },
    lintDockerfile,
    parseCompose,
    setYaml(lib) { YAML_OVERRIDE = lib; },
    images() { return Object.keys(HUB).map((k) => ({ repo: k, tags: Object.keys(HUB[k].tags) })); },
    _util: { humanSize, humanDuration, renderTemplate, shellParse, parsePortSpec, parseRef, tabTable }
  };
  if (typeof module !== 'undefined' && module && module.exports) module.exports = DockerSim;
  if (typeof window !== 'undefined') window.DockerSim = DockerSim;
  else if (root && typeof root === 'object') root.DockerSim = DockerSim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
