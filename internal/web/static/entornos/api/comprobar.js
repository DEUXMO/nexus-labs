(function (root) {
  'use strict';

  function ok(msg) { return { ok: true, msg: msg }; }
  function fail(msg) { return { ok: false, msg: msg }; }

  var VALIDADORES = {
    'WEB-4.1.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'GET' && r.ruta === '/api/v1/productos' && r.status === 200) {
        return ok('¡Excelente! Recibiste 200 OK con el catálogo JSON de productos.');
      }
      return fail('Envía GET /api/v1/productos con Bearer token para recibir 200 OK.');
    },
    'WEB-4.2.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'POST' && r.ruta === '/api/v1/productos' && r.status === 201) {
        return ok('¡201 Created! El servidor validó tu JSON y creó el producto.');
      }
      return fail('Envía POST /api/v1/productos con JSON válido (nombre y precio > 0) para obtener 201.');
    },
    'WEB-4.3.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'POST' && r.ruta === '/api/v1/productos' && r.status === 400) {
        return ok('¡Validación comprobada! El servidor rechazó la entrada inválida con 400.');
      }
      return fail('Envía POST /api/v1/productos con precio negativo o sin nombre para recibir 400.');
    },
    'WEB-4.4.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'DELETE' && r.ruta === '/api/v1/productos/1' && r.status === 200) {
        return ok('¡Nivel 4 completado! Eliminaste el recurso por ID con DELETE.');
      }
      return fail('Envía DELETE /api/v1/productos/1 con un token Bearer válido.');
    },
    'WEB-5.1.1': function (st) {
      var r = st.lastResp;
      if (r && r.status === 401 && r.method === 'GET' && r.ruta === '/api/v1/productos' && !r.auth) {
        return ok('¡401 confirmado! El servidor bloqueó la petición sin token.');
      }
      return fail('Deja vacía la cabecera Authorization y envía GET /api/v1/productos.');
    },
    'WEB-5.2.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/admin/audit' && r.status === 403) {
        return ok('¡RBAC comprobado! El rol estándar recibió 403 Forbidden en /admin.');
      }
      return fail('Envía GET /api/v1/admin/audit con Authorization: Bearer token-user-2026.');
    },
    'WEB-5.3.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/admin/audit' && r.status === 200) {
        return ok('¡Acceso autorizado 200 OK! Recibiste los eventos de auditoría.');
      }
      return fail('Usa Bearer token-admin-2026 sobre GET /api/v1/admin/audit.');
    },
    'WEB-5.4.1': function (st) {
      var r = st.lastResp;
      if (r && r.status === 404) {
        return ok('¡Nivel 5 completado! Comprobaste la respuesta JSON limpia 404 Not Found.');
      }
      return fail('Envía GET /api/v1/no-existe con Bearer token-admin-2026.');
    },
    'WEB-6.1.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/health' && r.status === 200) {
        return ok('¡Salud confirmada 200 OK! El servicio responde correctamente.');
      }
      return fail('Envía GET /api/v1/health para comprobar el estado del servidor.');
    },
    'WEB-6.2.1': function (st) {
      var r = st.lastResp;
      if (r && r.status === 429) {
        return ok('¡429 disparado! El límite de peticiones frenó el exceso de tráfico.');
      }
      return fail('Pulsa «Enviar» sobre GET /api/v1/productos hasta superar el cupo de 5.');
    },
    'WEB-6.3.1': function (st) {
      var r = st.lastResp;
      if (r && st.resetCount > 0 && r.ruta === '/api/v1/productos' && r.status === 200) {
        return ok('¡Servicio recuperado! Tras reiniciar la ventana volvió a responder 200 OK.');
      }
      return fail('Pulsa «Reiniciar ventana» y luego envía GET /api/v1/productos.');
    },
    'WEB-6.4.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'POST' && r.ruta === '/api/v1/productos' && r.status === 201) {
        return ok('¡Nivel 6 completado! Creaste un producto bajo límite y sesión válida.');
      }
      return fail('Envía POST /api/v1/productos con Bearer token-admin-2026 y JSON válido.');
    },
    'WEB-7.1.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/problem-demo' && r.status === 422) {
        return ok('¡RFC 7807 verificado! Recibiste una respuesta 422 estándar.');
      }
      return fail('Envía GET /api/v1/problem-demo para inspeccionar el error RFC 7807.');
    },
    'WEB-7.2.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'POST' && r.ruta === '/api/v1/pagos' && (r.status === 201 || r.status === 200)) {
        return ok('¡Pago idempotente validado! La llave impide cobros duplicados.');
      }
      return fail('Envía POST /api/v1/pagos incluyendo monto e idempotencyKey en el Cuerpo JSON.');
    },
    'WEB-7.3.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/auth/pkce-status' && r.status === 200) {
        return ok('¡Perfil de Argon2id y OAuth2 con PKCE consultado!');
      }
      return fail('Envía GET /api/v1/auth/pkce-status.');
    },
    'WEB-7.4.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/cache/stats' && r.status === 200) {
        return ok('¡Nivel 7 completado! Revisaste la configuración de caché Redis.');
      }
      return fail('Envía GET /api/v1/cache/stats.');
    },
    'WEB-8.1.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'POST' && r.ruta === '/api/v1/jobs' && r.status === 202) {
        return ok('¡202 Accepted! El trabajo quedó encolado en segundo plano.');
      }
      return fail('Envía POST /api/v1/jobs para encolar la tarea asíncrona.');
    },
    'WEB-8.2.1': function (st) {
      var r = st.lastResp;
      if (r && r.method === 'POST' && r.ruta === '/api/v1/webhooks/stripe' && r.status === 200) {
        return ok('¡Firma HMAC-SHA256 verificada en el webhook!');
      }
      return fail('Envía POST /api/v1/webhooks/stripe con hmacValid: true en el Cuerpo JSON.');
    },
    'WEB-8.3.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/outbox/status' && r.status === 200) {
        return ok('¡Patrón Outbox verificado con réplica sincronizada!');
      }
      return fail('Envía GET /api/v1/outbox/status.');
    },
    'WEB-8.4.1': function (st) {
      var r = st.lastResp;
      if (r && r.ruta === '/api/v1/metrics' && r.status === 200) {
        return ok('¡Ruta Web completada! Ya dominas cliente, API REST y observabilidad RED.');
      }
      return fail('Envía GET /api/v1/metrics.');
    }
  };

  function validar(id, estado) {
    var fn = Object.prototype.hasOwnProperty.call(VALIDADORES, id) ? VALIDADORES[id] : null;
    if (!fn) {
      return fail('No existe validador para el reto ' + id + '.');
    }
    return fn(estado || {});
  }

  root.ApiComprobar = {
    validar: validar,
    contar: function () { return Object.keys(VALIDADORES).length; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
