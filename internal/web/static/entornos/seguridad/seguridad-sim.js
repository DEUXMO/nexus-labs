(function (root) {
  'use strict';

  var MAX_INPUT = 65536;
  var MAX_CMDS = 40;
  var MAX_OUTPUT = 65536;

  var PROTO_KEYS = { '__proto__': true, 'constructor': true, 'prototype': true };

  var RED_CMDS = {
    nmap: true, curl: true, dig: true, whois: true, nslookup: true,
    sqlmap: true, gobuster: true, ffuf: true, nikto: true, ldapsearch: true,
    ssh: true, chisel: true, ping: true, nc: true, iodine: true,
    tcpdump: true, theharvester: true
  };

  function isSafeKey(k) {
    return typeof k === 'string' && k.length > 0 && !PROTO_KEYS[k];
  }

  function isAllowedIP(ip) {
    if (ip === '127.0.0.1') return true;
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
    if (!m) return false;
    var a = Number(m[1]), b = Number(m[2]), c = Number(m[3]), d = Number(m[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return false;
    if (a === 192 && b === 0 && c === 2) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    return false;
  }

  function isAllowedHost(host) {
    var clean = String(host || '').toLowerCase().replace(/^@/, '').replace(/\.$/, '');
    if (!clean) return true;
    if (clean === 'localhost' || clean === 'ejemplo.local' || clean === 'fortaleza.local') return true;
    if (clean.endsWith('.fortaleza.local') || clean.endsWith('.ejemplo.local')) return true;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(clean)) return isAllowedIP(clean);
    return false;
  }

  function detectOutOfScope(rawCmd) {
    var tokens = rawCmd.trim().split(/\s+/);
    if (!tokens.length) return null;
    var bin = tokens[0].toLowerCase().replace(/^.*\//, '');
    if (!RED_CMDS[bin]) return null;

    var i, tok;
    for (i = 1; i < tokens.length; i++) {
      tok = tokens[i].replace(/^['"]|['"]$/g, '');
      if (!tok || tok.charAt(0) === '-') continue;

      // URLs
      var urlMatch = /^https?:\/\/([^/:?#]+)/i.exec(tok);
      if (urlMatch) {
        if (!isAllowedHost(urlMatch[1])) return urlMatch[1];
        continue;
      }

      // IPv4 literal anywhere in argument
      var ipMatch = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(tok);
      if (ipMatch && !isAllowedIP(ipMatch[1])) {
        return ipMatch[1];
      }

      // DNS server @host
      if (tok.charAt(0) === '@' && !isAllowedHost(tok.slice(1))) {
        return tok.slice(1);
      }

      // Domain-like argument (skip filenames like scope.txt, wpa_lab.cap)
      if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(tok)) {
        var lower = tok.toLowerCase();
        var ext = lower.slice(lower.lastIndexOf('.') + 1);
        var fileExts = { txt: true, md: true, log: true, cap: true, py: true, sh: true, json: true, conf: true };
        if (!fileExts[ext] && !isAllowedHost(lower)) {
          return tok;
        }
      }
    }
    return null;
  }

  function hasProtoToken(raw) {
    var m = /\b(__proto__|constructor|prototype)\b/.exec(raw);
    return m ? m[1] : null;
  }

  function cloneFiles(src) {
    var out = Object.create(null);
    out['scope.txt'] = 'ALCANCE AUTORIZADO (RFC 5737 — solo laboratorio aislado)\n- Red permitida: 192.0.2.0/24\n- Dominio: fortaleza.local\n';
    out['notas_roe.md'] = '# Reglas de Compromiso (RoE)\n1. Confirmar alcance antes de probar.\n2. Cerrar con remediación Blue Team.\n';
    out['defensa.txt'] = 'Mantén mínimo privilegio y cierra puertos innecesarios.\n';
    if (src && typeof src === 'object') {
      var keys = Object.keys(src);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (isSafeKey(k) && typeof src[k] === 'string') {
          out[k] = src[k];
        }
      }
    }
    return out;
  }

  function calcCvssSimple(vec) {
    var av = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 };
    var ac = { L: 0.77, H: 0.44 };
    var pr = { N: 0.85, L: 0.62, H: 0.27 };
    var ui = { N: 0.85, R: 0.62 };
    var cia = { N: 0, L: 0.22, H: 0.56 };
    var m = Object.create(null);
    String(vec || '').split('/').forEach(function (part) {
      var kv = part.split(':');
      if (kv.length === 2 && isSafeKey(kv[0])) m[kv[0].toUpperCase()] = kv[1].toUpperCase();
    });
    if (!av[m.AV] || !ac[m.AC] || !pr[m.PR] || !ui[m.UI] || cia[m.C] === undefined || cia[m.I] === undefined || cia[m.A] === undefined) {
      return null;
    }
    var iss = 1 - (1 - cia[m.C]) * (1 - cia[m.I]) * (1 - cia[m.A]);
    var impact = m.S === 'C' ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss;
    if (impact <= 0) return { score: 0, sev: 'Ninguna' };
    var exploit = 8.22 * av[m.AV] * ac[m.AC] * pr[m.PR] * ui[m.UI];
    var raw = m.S === 'C' ? Math.min(1.08 * (impact + exploit), 10) : Math.min(impact + exploit, 10);
    var score = Math.ceil(raw * 10) / 10;
    var sev = score >= 9 ? 'Crítica' : score >= 7 ? 'Alta' : score >= 4 ? 'Media' : 'Baja';
    return { score: score, sev: sev };
  }

  function create(escenarioOpt) {
    var esc = (escenarioOpt && typeof escenarioOpt === 'object') ? escenarioOpt : {};
    var mission = String(esc.mision || 'SEG-1').toUpperCase();
    var target = String(esc.objetivo || 'fortaleza.local');
    var ip = String(esc.ip || '192.0.2.15');
    var flag = String(esc.flag || 'FLAG{LAB_VERIFIED}');
    var accesoInicial = String(esc.accesoInicial || 'Sin acceso · Reconocimiento');
    var accesoFinal = String(esc.accesoFinal || 'Hallazgo verificado');
    var defensa = String(esc.defensa || 'Aplica mínimo privilegio y cierra puertos innecesarios.');
    var files = cloneFiles(esc.archivos);
    var st = null;

    function reset() {
      st = {
        scopeChecked: false,
        enumDone: false,
        verifyDone: false,
        flagCaptured: false,
        blockedOutOfScope: false,
        port8080Closed: false,
        access: accesoInicial,
        comandos: [],
        archivosLeidos: [],
        cvssScore: null,
        reporteGenerado: false,
        lineas: []
      };
    }
    reset();

    function push(line) {
      st.lineas.push(String(line));
    }

    function markRead(name) {
      if (st.archivosLeidos.indexOf(name) < 0) st.archivosLeidos.push(name);
    }

    function isFlagUnlocked() {
      return st.scopeChecked || st.enumDone || st.verifyDone;
    }

    function runOne(rawLine) {
      var cmd = String(rawLine || '').trim();
      if (!cmd || cmd.charAt(0) === '#') return { ok: true, err: '' };

      var badProto = hasProtoToken(cmd);
      if (badProto) {
        push('lab$ ' + cmd);
        push('BLOQUEADO: identificador reservado no permitido (' + badProto + ').');
        return { ok: false, err: 'Identificador reservado bloqueado (' + badProto + ').' };
      }

      var oos = detectOutOfScope(cmd);
      if (oos) {
        st.blockedOutOfScope = true;
        push('lab$ ' + cmd);
        push('BLOQUEADO (RoE): "' + oos + '" está fuera del rango autorizado RFC 5737 (192.0.2.0/24).');
        push('Sugerencia: revisa scope.txt antes de ejecutar herramientas de red.');
        return { ok: false, err: 'Destino fuera de alcance autorizado (' + oos + '). Revisa scope.txt.' };
      }

      st.comandos.push(cmd);
      push('lab$ ' + cmd);

      // Permitir comandos encadenados simples con && (ej. id && sudo -l)
      if (cmd.indexOf('&&') >= 0) {
        var parts = cmd.split('&&');
        var allOk = true;
        var lastErr = '';
        for (var p = 0; p < parts.length; p++) {
          var sub = runOneSub(parts[p].trim());
          if (!sub.ok) { allOk = false; lastErr = sub.err; }
        }
        return { ok: allOk, err: lastErr };
      }
      return runOneSub(cmd);
    }

    function runOneSub(cmd) {
      if (!cmd) return { ok: true, err: '' };
      var lower = cmd.toLowerCase();
      var tokens = cmd.split(/\s+/);
      var bin = tokens[0].toLowerCase().replace(/^.*\//, '');

      if (lower === 'clear') {
        st.lineas = [];
        return { ok: true, err: '' };
      }
      if (lower === 'help') {
        push('Comandos disponibles en laboratorio aislado (RFC 5737):');
        push('  ls · ls -la · pwd · cat <archivo> · grep <patron> <archivo>');
        push('  whoami · id · sudo -l · find · ip route · ss -tuln · ufw deny 8080/tcp');
        push('  theHarvester · dig · whois · nmap · curl · sqlmap · checksec · ldapsearch');
        push('  python3 · chisel · iwlist · aircrack-ng · aws · iodine · cvss · reporte · hint');
        return { ok: true, err: '' };
      }
      if (lower === 'hint') {
        var pistas = Array.isArray(esc.pistas) ? esc.pistas : [];
        push('Pista: ' + (pistas[0] || 'Lee scope.txt con "cat scope.txt" para confirmar el alcance autorizado.'));
        return { ok: true, err: '' };
      }
      if (lower === 'pwd') {
        push('/home/operador/lab-' + mission.toLowerCase());
        return { ok: true, err: '' };
      }
      if (lower === 'whoami') {
        push(mission === 'T23' ? 'labuser' : 'operador');
        return { ok: true, err: '' };
      }
      if (bin === 'id') {
        push('uid=1001(labuser) gid=1001(labuser) groups=1001(labuser)');
        if (mission === 'T23') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'ls') {
        var names = Object.keys(files).sort();
        names.push('herramientas/');
        if (isFlagUnlocked()) names.push('flag.txt');
        if (lower.indexOf('-l') >= 0) {
          for (var i = 0; i < names.length; i++) {
            push('-rw-r--r-- 1 operador lab 240 Dec 23 ' + names[i]);
          }
        } else {
          push(names.join('   '));
        }
        return { ok: true, err: '' };
      }
      if (bin === 'cat') {
        var fname = tokens.slice(1).join(' ').trim();
        if (!fname) {
          push('uso: cat <archivo>');
          return { ok: false, err: 'Indica el nombre del archivo a leer.' };
        }
        if (fname === 'flag.txt') {
          if (!isFlagUnlocked()) {
            push('flag.txt todavía está bloqueado: confirma primero el alcance (cat scope.txt) y los pasos previos.');
            return { ok: false, err: 'Completa el alcance antes de leer flag.txt.' };
          }
          st.flagCaptured = true;
          st.access = accesoFinal;
          push(flag);
          return { ok: true, err: '' };
        }
        if (!isSafeKey(fname) || !Object.prototype.hasOwnProperty.call(files, fname)) {
          push('cat: ' + fname + ': No existe el archivo en el laboratorio.');
          return { ok: false, err: 'Archivo no encontrado: ' + fname };
        }
        markRead(fname);
        if (fname === 'scope.txt') {
          st.scopeChecked = true;
          if (mission === 'SEG-1') st.enumDone = true;
        } else if (fname === 'notas_roe.md' && mission === 'SEG-1') {
          st.verifyDone = true;
        } else if (fname === 'triada_cia.txt' && mission === 'SEG-2') {
          st.enumDone = true;
        } else if (fname === 'defensa.txt' && mission === 'SEG-3') {
          st.verifyDone = true;
        }
        var lines = files[fname].split('\n');
        for (var j = 0; j < lines.length; j++) {
          if (j === lines.length - 1 && lines[j] === '') continue;
          push(lines[j]);
        }
        return { ok: true, err: '' };
      }
      if (bin === 'grep') {
        if (tokens.length < 3) {
          push('uso: grep <patron> <archivo>');
          return { ok: false, err: 'Indica patrón y archivo para grep.' };
        }
        var pat = tokens[1].replace(/^['"]|['"]$/g, '');
        var gf = tokens[2];
        if (!isSafeKey(gf) || !Object.prototype.hasOwnProperty.call(files, gf)) {
          push('grep: ' + gf + ': No existe el archivo.');
          return { ok: false, err: 'Archivo no encontrado: ' + gf };
        }
        var contentLines = files[gf].split('\n');
        var found = 0;
        for (var g = 0; g < contentLines.length; g++) {
          if (contentLines[g].toLowerCase().indexOf(pat.toLowerCase()) >= 0) {
            push(contentLines[g]);
            found++;
          }
        }
        if (found === 0) push('(sin coincidencias para "' + pat + '")');
        if (mission === 'SEG-3' && gf === 'auth.log' && pat.toLowerCase().indexOf('fail') >= 0 && found > 0) {
          st.enumDone = true;
        }
        return { ok: true, err: '' };
      }
      if (bin === 'ip') {
        push('default via 192.0.2.1 dev eth0');
        push('192.0.2.0/24 dev eth0 proto kernel scope link src ' + ip);
        if (mission === 'T24') {
          push('198.51.100.0/24 dev eth1 proto kernel scope link (subred interna alcanzable)');
          st.enumDone = true;
        } else if (mission === 'SEG-2') {
          st.verifyDone = true;
        }
        return { ok: true, err: '' };
      }
      if (bin === 'ss') {
        push('Netid State  Local Address:Port');
        push('tcp   LISTEN 0.0.0.0:22');
        push('tcp   LISTEN 0.0.0.0:80');
        if (!st.port8080Closed) push('tcp   LISTEN 0.0.0.0:8080 (api-staging)');
        if (mission === 'SEG-4') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'ufw') {
        if (lower.indexOf('deny') >= 0 && lower.indexOf('8080') >= 0) {
          st.port8080Closed = true;
          if (mission === 'SEG-4') {
            st.verifyDone = true;
            st.access = accesoFinal;
          }
          push('Regla añadida: DENY IN 8080/tcp');
          return { ok: true, err: '' };
        }
        push('Estado: activo · Regla sugerida: ufw deny 8080/tcp');
        return { ok: true, err: '' };
      }
      if (bin === 'theharvester' || bin === 'whois' || bin === 'nslookup') {
        push('[OSINT] Subdominios hallados: portal.fortaleza.local, api.fortaleza.local');
        push('[OSINT] Correos públicos: soporte@fortaleza.local, dev@fortaleza.local');
        if (mission === 'T17') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'dig') {
        if (mission === 'T21') {
          push('fortaleza.local. 300 IN TXT "v=spf1 ~all" (política permisiva de pruebas)');
          st.enumDone = true;
        } else if (mission === 'T27') {
          push('[DNS LAB] Resolutor 192.0.2.53 respondió directamente sin proxy interno.');
          st.enumDone = true;
        } else {
          push('fortaleza.local. 300 IN A ' + ip);
          if (mission === 'T17') st.enumDone = true;
        }
        return { ok: true, err: '' };
      }
      if (bin === 'nmap') {
        if (lower.indexOf('-sc') >= 0 || lower.indexOf('8080') >= 0 && st.enumDone) {
          push('8080/tcp open http App-Staging 1.4');
          push('|_http-title: Panel Staging (requiere hardening)');
          if (mission === 'T18') { st.enumDone = true; st.verifyDone = true; }
        } else {
          push('PORT     STATE SERVICE VERSION');
          push('22/tcp   open  ssh     OpenSSH 9.6');
          push('80/tcp   open  http    nginx 1.24');
          push('8080/tcp open  http    App-Staging 1.4 (debug=on)');
          if (mission === 'T18') st.enumDone = true;
        }
        return { ok: true, err: '' };
      }
      if (bin === 'curl') {
        if (mission === 'T17') {
          push('HTTP/1.1 200 OK');
          push('Server: nginx/1.24');
          push('X-Lab-Note: Panel de pruebas expuesto sin restricción de red');
          st.verifyDone = true;
        } else if (mission === 'T19') {
          push('{"id": 1, "producto": "Sensor Lab", "estado": "activo"}');
          push('[AVISO LAB] Parámetro id reflejado directamente en consulta simulada.');
          st.enumDone = true;
        } else if (mission === 'T26') {
          push('[CLOUD LAB] ec2-lab-app activa | Metadatos: IMDSv1 habilitado | Rol: LabAppRole');
          st.enumDone = true;
        } else {
          push('HTTP/1.1 200 OK · destino aislado RFC 5737');
        }
        return { ok: true, err: '' };
      }
      if (bin === 'sqlmap' || bin === 'gobuster' || bin === 'ffuf' || bin === 'nikto') {
        if (mission === 'T19') {
          if (bin === 'sqlmap') {
            push('[LAB SIM] Parámetro "id" confirmado como vulnerable a inyección en entorno de pruebas.');
            st.verifyDone = true;
          } else {
            push('[WEB LAB] Ruta descubierta: /product?id=1');
            st.enumDone = true;
          }
          return { ok: true, err: '' };
        }
        push('[LAB] Escaneo web simulado completado.');
        return { ok: true, err: '' };
      }
      if (bin === 'checksec' || bin === 'file' || bin === 'objdump' || bin === 'readelf') {
        push('ARCH: x86-64 | RELRO: Partial | Stack Canary: No | NX: Disabled (binario educativo)');
        if (mission === 'T20') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'python3') {
        if (mission === 'T20') {
          push('[LAB MEMORIA] Entrada excedió el buffer reservado (32 bytes) en simulador.');
          st.verifyDone = true;
        } else if (mission === 'T21') {
          push('[LAB EDR] Artefacto inofensivo evaluado. Recomendar DMARC p=reject y bloqueo de macros.');
          st.verifyDone = true;
        } else if (mission === 'T22') {
          push('[AD LAB] Ticket de servicio simulado auditado para svc_backup. Migrar a gMSA.');
          st.verifyDone = true;
        } else {
          push('[LAB PYTHON] Script de simulación ejecutado sin tráfico externo.');
        }
        return { ok: true, err: '' };
      }
      if (bin === 'ldapsearch') {
        push('[AD LAB] Dominio: fortaleza.local | Cuenta con SPN: svc_backup (revisar rotación)');
        if (mission === 'T22') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'sudo') {
        push('(root) NOPASSWD: /usr/local/bin/lab-report-tool (configuración excesiva)');
        if (mission === 'T23') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'find') {
        push('/usr/local/bin/lab-report-tool (SUID de laboratorio)');
        if (mission === 'T23') {
          st.verifyDone = true;
          st.access = accesoFinal;
        }
        return { ok: true, err: '' };
      }
      if (bin === 'chisel' || bin === 'ssh') {
        push('[LAB PIVOT] Paso verificado entre DMZ (192.0.2.15) y subred interna (198.51.100.20).');
        if (mission === 'T24') {
          st.verifyDone = true;
          st.access = accesoFinal;
        }
        return { ok: true, err: '' };
      }
      if (bin === 'iwlist') {
        push('ESSID:"Fortaleza-Lab" | Protocol:WPA2-PSK | PMF:Disabled (objetivo de laboratorio)');
        if (mission === 'T25') st.enumDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'aircrack-ng') {
        push('[LAB WIFI] Clave de prueba débil detectada. Remediación: migrar a WPA3-Enterprise.');
        if (mission === 'T25') st.verifyDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'aws') {
        push('[CLOUD LAB] LabAppRole posee permisos amplios. Restringir IAM y exigir IMDSv2.');
        if (mission === 'T26') st.verifyDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'iodine') {
        push('[DNS LAB] Canal DNS controlado detectado. Bloquear 53/udp saliente directo.');
        if (mission === 'T27') st.verifyDone = true;
        return { ok: true, err: '' };
      }
      if (bin === 'cvss') {
        var res = calcCvssSimple(tokens[1] || '');
        if (!res) {
          push('uso: cvss AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:L/A:N');
          return { ok: false, err: 'Vector CVSS 3.1 no válido.' };
        }
        st.cvssScore = res.score;
        if (mission === 'SEG-16') st.enumDone = true;
        push('CVSS 3.1 Base Score: ' + res.score.toFixed(1) + ' (' + res.sev + ')');
        return { ok: true, err: '' };
      }
      if (bin === 'reporte') {
        st.reporteGenerado = true;
        if (mission === 'SEG-16') st.verifyDone = true;
        push('=== REPORTE PURPLE TEAM (' + target + ') ===');
        push('Activo   : ' + target + ' (' + ip + ')');
        push('Severidad: ' + (st.cvssScore !== null ? st.cvssScore.toFixed(1) : 'pendiente'));
        push('Defensa  : ' + defensa);
        return { ok: true, err: '' };
      }

      push('comando no soportado en el laboratorio: ' + bin + ' (prueba "help")');
      return { ok: false, err: 'Comando no soportado: ' + bin };
    }

    function ejecutar(raw) {
      var text = String(raw == null ? '' : raw);
      if (text.length > MAX_INPUT) {
        return {
          ok: false,
          salida: 'Entrada demasiado grande (máximo 64 KB).',
          errorMsg: 'Entrada superior al límite permitido (64 KB).',
          estado: snapshot()
        };
      }
      var lines = text.replace(/\r\n/g, '\n').split('\n').filter(function (l) {
        var t = l.trim();
        return t.length > 0 && t.charAt(0) !== '#';
      });
      if (lines.length === 0) {
        return {
          ok: false,
          salida: 'Escribe un comando de laboratorio (por ejemplo "ls" o "cat scope.txt").',
          errorMsg: 'No hay comandos para ejecutar.',
          estado: snapshot()
        };
      }
      if (lines.length > MAX_CMDS) {
        return {
          ok: false,
          salida: 'Demasiados comandos en un solo envío (máximo ' + MAX_CMDS + ').',
          errorMsg: 'Superaste el máximo de ' + MAX_CMDS + ' comandos por envío.',
          estado: snapshot()
        };
      }
      var ok = true;
      var lastErr = '';
      for (var i = 0; i < lines.length; i++) {
        var r = runOne(lines[i]);
        lastErr = r.ok ? '' : r.err;
        if (!r.ok) ok = false;
      }
      var out = st.lineas.join('\n');
      if (out.length > MAX_OUTPUT) {
        out = out.slice(0, MAX_OUTPUT) + '\n[salida truncada a 64 KB]';
      }
      return { ok: ok, ultimoOk: !lastErr, salida: out, errorMsg: lastErr, estado: snapshot() };
    }

    function snapshot() {
      return {
        mission: mission,
        objetivo: target,
        ip: ip,
        scopeChecked: st.scopeChecked,
        enumDone: st.enumDone,
        verifyDone: st.verifyDone,
        flagCaptured: st.flagCaptured,
        blockedOutOfScope: st.blockedOutOfScope,
        port8080Closed: st.port8080Closed,
        access: st.access,
        comandos: st.comandos.slice(),
        archivosLeidos: st.archivosLeidos.slice(),
        cvssScore: st.cvssScore,
        reporteGenerado: st.reporteGenerado
      };
    }

    return {
      reiniciar: reset,
      ejecutar: ejecutar,
      estado: snapshot
    };
  }

  root.SeguridadSim = {
    create: create,
    MAX_INPUT: MAX_INPUT,
    MAX_CMDS: MAX_CMDS,
    MAX_OUTPUT: MAX_OUTPUT
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
