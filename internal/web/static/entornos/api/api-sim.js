(function (root) {
  'use strict';

  function productosIniciales() {
    return [
      { id: 1, nombre: 'Teclado Mecánico', precio: 95, stock: 24 },
      { id: 2, nombre: 'Monitor 4K 27"', precio: 320, stock: 12 },
      { id: 3, nombre: 'SSD NVMe 2TB', precio: 180, stock: 19 }
    ];
  }

  function parsearJSONSeguro(texto) {
    var crudo = JSON.parse(texto || '{}');
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) {
      return null;
    }
    var limpio = Object.create(null);
    Object.keys(crudo).forEach(function (k) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      limpio[k] = crudo[k];
    });
    return limpio;
  }

  var TEXTOS = {
    200: 'OK', 201: 'Created', 202: 'Accepted', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
    404: 'Not Found', 405: 'Method Not Allowed', 422: 'Unprocessable Content', 429: 'Too Many Requests'
  };

  function create(opts) {
    var cfg = opts || {};
    var products = productosIniciales();
    var nextId = 4;
    var rateLimit = typeof cfg.rateLimit === 'number' && cfg.rateLimit > 0 ? cfg.rateLimit : 5;
    var reqCount = typeof cfg.reqCount === 'number' && cfg.reqCount >= 0 ? cfg.reqCount : 0;
    var resetCount = 0;
    var pagos = Object.create(null);
    var history = [];
    var lastResp = null;

    function resetWindow() {
      reqCount = 0;
      resetCount += 1;
      return { reqCount: reqCount, rateLimit: rateLimit, resetCount: resetCount };
    }

    function send(req) {
      var method = String((req && req.method) || 'GET').trim().toUpperCase();
      var url = String((req && req.url) || '/api/v1/productos').trim();
      var auth = String((req && req.auth) || '').trim();
      var bodyRaw = String((req && req.body) || '').trim();

      var sinHost = url.replace(/^https?:\/\/(api\.)?nexus\.dev/i, '');
      var ruta = sinHost.split(/[?#]/)[0].replace(/(.)\/+$/, '$1');
      var status = 200;
      var payload = {};
      function responder(codigo, cuerpo) { status = codigo; payload = cuerpo; }

      // Lee el cuerpo JSON o responde 400 explicando qué tiene mal.
      function leerCuerpo() {
        try {
          var c = parsearJSONSeguro(bodyRaw);
          if (c) return c;
          responder(400, { error: 'El cuerpo debe ser un objeto JSON: { "clave": valor }' });
        } catch (e) {
          responder(400, { error: 'JSON mal formado en el cuerpo: usa comillas dobles y revisa comas y llaves' });
        }
        return null;
      }

      // Cada ruta dice qué métodos acepta. «libre»: no gasta cupo ni pide token.
      var m;
      var rutas = [
        { re: /^\/api\/v1\/health$/, libre: true, GET: function () {
          responder(200, { status: 'healthy', service: 'nexus-api-v1', circuitBreaker: 'CLOSED', dbLatencyMs: 1.4 });
        } },
        { re: /^\/api\/v1\/problem-demo$/, libre: true, GET: function () {
          responder(422, { type: 'https://api.nexus.dev/errors/validation', title: 'Validation Error', status: 422, detail: 'El campo precio debe ser mayor a 0', instance: ruta });
        } },
        { re: /^\/api\/v1\/auth\/pkce-status$/, libre: true, GET: function () {
          responder(200, { passwordHash: 'argon2id (m=65536,t=3,p=1)', oauth2Flow: 'Authorization Code + PKCE (S256)' });
        } },
        { re: /^\/api\/v1\/cache\/stats$/, libre: true, GET: function () {
          responder(200, { engine: 'Redis 7.2', stampedeGuard: 'ttl_jitter + mutex_lock', penetrationGuard: 'negative_cache_30s' });
        } },
        { re: /^\/api\/v1\/outbox\/status$/, libre: true, GET: function () {
          responder(200, { pattern: 'Transactional Outbox + Saga', pendingEvents: 0, cqrsReadReplica: 'synced' });
        } },
        { re: /^\/api\/v1\/metrics$/, libre: true, GET: function () {
          responder(200, { openTelemetry: 'enabled', RED: { rateRps: 142.5, errorPct: 0.08, durationP95Ms: 18.4 } });
        } },
        { re: /^\/api\/v1\/webhooks\/stripe$/, libre: true, POST: function () {
          var wh = leerCuerpo();
          if (!wh) return;
          if (wh.hmacValid === true) responder(200, { verified: true, algorithm: 'HMAC-SHA256', event: String(wh.evento || 'pago.ok') });
          else responder(401, { error: 'Firma HMAC-SHA256 inválida' });
        } },
        { re: /^\/api\/v1\/pagos$/, POST: function () {
          var pago = leerCuerpo();
          if (!pago) return;
          var clave = pago.idempotencyKey;
          if (typeof clave !== 'string' || !clave.trim()) {
            responder(400, { type: 'about:blank', title: 'Idempotency-Key requerida', status: 400 });
          } else if (typeof pago.monto !== 'number' || pago.monto <= 0) {
            responder(400, { type: 'about:blank', title: 'El monto debe ser un número mayor que 0', status: 400 });
          } else if (pagos[clave] !== undefined && pagos[clave] !== pago.monto) {
            responder(422, { type: 'about:blank', title: 'Esa llave ya se usó con otro monto', status: 422 });
          } else {
            // Repetir la misma llave devuelve el pago original: no se cobra otra vez.
            var repetido = pagos[clave] !== undefined;
            pagos[clave] = pago.monto;
            responder(repetido ? 200 : 201, { paid: true, monto: pago.monto, idempotencyKey: clave, deduplicated: repetido });
          }
        } },
        { re: /^\/api\/v1\/jobs$/, POST: function () {
          var tarea = leerCuerpo();
          if (!tarea) return;
          if (!tarea.tipo) responder(400, { error: 'Indica el tipo de trabajo, por ejemplo "reporte_pdf"' });
          else responder(202, { jobId: 'job-77', tipo: String(tarea.tipo), status: 'queued', dlq: 'nexus-jobs-dlq', maxRetries: 3 });
        } },
        { re: /^\/api\/v1\/admin\/audit$/, admin: true, GET: function () {
          responder(200, { role: 'admin', auditEvents: [{ id: 1, action: 'DEPLOY_PROD', by: 'admin_root' }, { id: 2, action: 'ROTATE_JWT_KEY', by: 'secops' }] });
        } },
        { re: /^\/api\/v1\/productos$/, GET: function () {
          responder(200, { ok: true, total: products.length, data: products.slice() });
        }, POST: function () {
          var nuevo = leerCuerpo();
          if (!nuevo) return;
          if (typeof nuevo.nombre !== 'string' || !nuevo.nombre.trim() || typeof nuevo.precio !== 'number' || nuevo.precio <= 0) {
            responder(400, { error: 'Validación fallida: nombre requerido y precio numérico > 0' });
            return;
          }
          var item = { id: nextId++, nombre: nuevo.nombre, precio: nuevo.precio, stock: typeof nuevo.stock === 'number' ? nuevo.stock : 10 };
          products.push(item);
          responder(201, { ok: true, mensaje: 'Producto creado', data: item });
        } },
        { re: /^\/api\/v1\/productos\/([^\/]+)$/, GET: function () {
          var uno = products.filter(function (p) { return String(p.id) === m[1]; })[0];
          if (uno) responder(200, { ok: true, data: uno });
          else responder(404, { error: 'Producto id=' + m[1] + ' no encontrado' });
        }, DELETE: function () {
          var idx = products.findIndex(function (p) { return String(p.id) === m[1]; });
          if (idx < 0) responder(404, { error: 'Producto id=' + m[1] + ' no encontrado' });
          else responder(200, { ok: true, deleted: products.splice(idx, 1)[0] });
        } }
      ];
      var r = rutas.filter(function (x) { return x.re.test(ruta); })[0];
      if (r) m = r.re.exec(ruta);
      var token = (/^Bearer\s+(\S+)$/i.exec(auth) || [])[1];
      var rol = token === 'token-admin-2026' ? 'admin' : token === 'token-user-2026' ? 'user' : null;

      // El mismo orden que un servidor real: límite de ritmo, credencial, ruta, permiso, método.
      if (!r || !r.libre) reqCount += 1;
      if ((!r || !r.libre) && reqCount > rateLimit) {
        responder(429, { error: 'Rate limit exceeded', limit: rateLimit + ' req/min', retryAfterSec: 60 });
      } else if ((!r || !r.libre) && !rol) {
        responder(401, { error: token ? 'Ese token no existe o caducó' : 'Token Bearer requerido en la cabecera Authorization' });
      } else if (!r) {
        responder(404, { error: 'Ruta no encontrada', path: ruta });
      } else if (r.admin && rol !== 'admin') {
        responder(403, { error: 'Permiso denegado: se requiere rol admin para ' + ruta });
      } else if (!r[method]) {
        responder(405, { error: 'Esta ruta no acepta ' + method, allow: ['GET', 'POST', 'DELETE'].filter(function (x) { return r[x]; }).join(', ') });
      } else {
        r[method]();
      }
      var statusText = status + ' ' + TEXTOS[status];

      // Las cabeceras que mandaría un servidor real con esta misma respuesta.
      var bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
      var cabeceras = [
        ['Content-Type', payload.type && payload.title ? 'application/problem+json' : 'application/json'],
        ['Content-Length', String(bytes)]
      ];
      if (!r || !r.libre) cabeceras.push(['RateLimit-Limit', String(rateLimit)], ['RateLimit-Remaining', String(Math.max(0, rateLimit - reqCount))]);
      if (status === 201 && payload.data) cabeceras.push(['Location', ruta + '/' + payload.data.id]);
      if (status === 401 && r && !r.libre) cabeceras.push(['WWW-Authenticate', 'Bearer']);
      if (status === 405) cabeceras.push(['Allow', payload.allow]);
      if (status === 429) cabeceras.push(['Retry-After', String(payload.retryAfterSec)]);
      var resp = {
        method: method,
        url: url,
        ruta: ruta,
        auth: auth,
        status: status,
        statusText: statusText,
        bytes: bytes,
        cabeceras: cabeceras,
        remaining: Math.max(0, rateLimit - reqCount),
        rateLimit: rateLimit,
        reqCount: reqCount,
        payload: payload
      };
      lastResp = resp;
      history.push({ method: method, url: url, status: status, statusText: statusText });
      if (history.length > 30) history.shift();
      return resp;
    }

    function state() {
      return {
        reqCount: reqCount,
        rateLimit: rateLimit,
        resetCount: resetCount,
        products: products.slice(),
        history: history.slice(),
        lastResp: lastResp
      };
    }

    return {
      send: send,
      resetWindow: resetWindow,
      state: state
    };
  }

  root.ApiSim = { create: create };
})(typeof globalThis !== 'undefined' ? globalThis : window);
