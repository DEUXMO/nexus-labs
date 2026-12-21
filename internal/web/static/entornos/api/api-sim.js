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

  function create(opts) {
    var cfg = opts || {};
    var products = productosIniciales();
    var nextId = 4;
    var rateLimit = typeof cfg.rateLimit === 'number' && cfg.rateLimit > 0 ? cfg.rateLimit : 5;
    var reqCount = typeof cfg.reqCount === 'number' && cfg.reqCount >= 0 ? cfg.reqCount : 0;
    var resetCount = 0;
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

      reqCount += 1;
      var status = 200;
      var statusText = '200 OK';
      var payload = {};

      if (url.indexOf('/health') >= 0) {
        status = 200;
        statusText = '200 OK';
        payload = { status: 'healthy', service: 'nexus-api-v1', circuitBreaker: 'CLOSED', dbLatencyMs: 1.4 };
      } else if (url.indexOf('/problem-demo') >= 0) {
        status = 422;
        statusText = '422 Unprocessable Entity';
        payload = {
          type: 'https://api.nexus.dev/errors/validation',
          title: 'Validation Error',
          status: 422,
          detail: 'El campo precio debe ser mayor a 0',
          instance: url
        };
      } else if (url.indexOf('/auth/pkce-status') >= 0) {
        status = 200;
        statusText = '200 OK';
        payload = { passwordHash: 'argon2id (m=65536,t=3,p=1)', oauth2Flow: 'Authorization Code + PKCE (S256)' };
      } else if (url.indexOf('/cache/stats') >= 0) {
        status = 200;
        statusText = '200 OK';
        payload = { engine: 'Redis 7.2', stampedeGuard: 'ttl_jitter + mutex_lock', penetrationGuard: 'negative_cache_30s' };
      } else if (url.indexOf('/outbox/status') >= 0) {
        status = 200;
        statusText = '200 OK';
        payload = { pattern: 'Transactional Outbox + Saga', pendingEvents: 0, cqrsReadReplica: 'synced' };
      } else if (url.indexOf('/metrics') >= 0) {
        status = 200;
        statusText = '200 OK';
        payload = { openTelemetry: 'enabled', RED: { rateRps: 142.5, errorPct: 0.08, durationP95Ms: 18.4 } };
      } else if (method === 'POST' && url.indexOf('/pagos') >= 0) {
        try {
          var pago = parsearJSONSeguro(bodyRaw);
          if (!pago || !pago.idempotencyKey) {
            status = 400;
            statusText = '400 Bad Request';
            payload = { type: 'about:blank', title: 'Idempotency-Key requerida', status: 400 };
          } else {
            status = 201;
            statusText = '201 Created';
            payload = {
              paid: true,
              monto: typeof pago.monto === 'number' ? pago.monto : 50,
              idempotencyKey: String(pago.idempotencyKey),
              deduplicated: true
            };
          }
        } catch (e) {
          status = 400;
          statusText = '400 Bad Request';
          payload = { error: 'JSON inválido' };
        }
      } else if (method === 'POST' && url.indexOf('/jobs') >= 0) {
        status = 202;
        statusText = '202 Accepted';
        payload = { jobId: 'job-77', status: 'queued', dlq: 'nexus-jobs-dlq', maxRetries: 3 };
      } else if (method === 'POST' && url.indexOf('/webhooks/stripe') >= 0) {
        try {
          var wh = parsearJSONSeguro(bodyRaw);
          if (wh && wh.hmacValid === true) {
            status = 200;
            statusText = '200 OK';
            payload = { verified: true, algorithm: 'HMAC-SHA256', event: String(wh.evento || 'pago.ok') };
          } else {
            status = 401;
            statusText = '401 Unauthorized';
            payload = { error: 'Firma HMAC-SHA256 inválida' };
          }
        } catch (e) {
          status = 400;
          statusText = '400 Bad Request';
          payload = { error: 'JSON inválido' };
        }
      } else if (reqCount > rateLimit) {
        status = 429;
        statusText = '429 Too Many Requests';
        payload = { error: 'Rate limit exceeded', limit: rateLimit + ' req/min', retryAfterSec: 60 };
      } else if (auth.indexOf('Bearer ') !== 0 || auth.length < 12) {
        status = 401;
        statusText = '401 Unauthorized';
        payload = { error: 'Token Bearer requerido en la cabecera Authorization' };
      } else if (url.indexOf('/api/v1/admin') === 0) {
        if (auth.indexOf('admin') >= 0) {
          status = 200;
          statusText = '200 OK';
          payload = {
            role: 'admin',
            auditEvents: [
              { id: 1, action: 'DEPLOY_PROD', by: 'admin_root' },
              { id: 2, action: 'ROTATE_JWT_KEY', by: 'secops' }
            ]
          };
        } else {
          status = 403;
          statusText = '403 Forbidden';
          payload = { error: 'Permiso denegado: se requiere rol admin para /api/v1/admin' };
        }
      } else if (method === 'GET' && url === '/api/v1/productos') {
        status = 200;
        statusText = '200 OK';
        payload = { ok: true, total: products.length, data: products.slice() };
      } else if (method === 'POST' && url === '/api/v1/productos') {
        try {
          var parsed = parsearJSONSeguro(bodyRaw);
          if (!parsed || !parsed.nombre || typeof parsed.precio !== 'number' || parsed.precio <= 0) {
            status = 400;
            statusText = '400 Bad Request';
            payload = { error: 'Validación fallida: nombre requerido y precio numérico > 0' };
          } else {
            var item = {
              id: nextId++,
              nombre: String(parsed.nombre),
              precio: parsed.precio,
              stock: typeof parsed.stock === 'number' ? parsed.stock : 10
            };
            products.push(item);
            status = 201;
            statusText = '201 Created';
            payload = { ok: true, mensaje: 'Producto creado', data: item };
          }
        } catch (e) {
          status = 400;
          statusText = '400 Bad Request';
          payload = { error: 'JSON mal formado en el cuerpo' };
        }
      } else if (method === 'DELETE' && url.indexOf('/api/v1/productos/') === 0) {
        var idNum = Number(url.split('/').pop());
        var idx = products.findIndex(function (p) { return p.id === idNum; });
        if (idx >= 0) {
          var removed = products.splice(idx, 1)[0];
          status = 200;
          statusText = '200 OK';
          payload = { ok: true, deleted: removed };
        } else {
          status = 404;
          statusText = '404 Not Found';
          payload = { error: 'Producto id=' + idNum + ' no encontrado' };
        }
      } else {
        status = 404;
        statusText = '404 Not Found';
        payload = { error: 'Ruta no encontrada', path: url };
      }

      var ms = 4 + ((reqCount * 3 + url.length) % 14);
      var resp = {
        method: method,
        url: url,
        auth: auth,
        status: status,
        statusText: statusText,
        ms: ms,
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
