// Qué conviene decirle al alumno de lo último que salió en la terminal: { nivel, titulo, texto } o null.
(function (root) {
  'use strict';

  function aviso(texto, cortada) {
    texto = texto.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/\r/g, '');
    // Si se escribieron varias órdenes seguidas (al volver a un reto), cuenta la última que dijo algo.
    var partes = texto.split(/^alumno@nube:[^$\n]*\$ /m).filter(function (p) { return p.indexOf('\n') >= 0 && p.replace(/^[^\n]*\n/, '').trim(); });
    texto = partes.pop() || '';
    var hay = function (re) { return re.exec(texto); };
    var m;
    if (cortada) return { nivel: 'aviso', titulo: 'Orden detenida a los ' + cortada + ' s', texto: 'No terminaba sola y se pulsó Ctrl+C.' };
    // Lo último que pasó manda: se mira primero el final de un pipeline.
    if ((m = hay(/Token detectado: (\w+)=/))) return { nivel: 'error', titulo: 'Una etapa enseñó el secreto ' + m[1], texto: 'Se tapó con `***` y la etapa se detuvo. Busca qué orden lo escribe.' };
    if ((m = hay(/✕ La etapa (\d+) «([^»]+)» terminó con código (\d+)(?: · se omiten: ([^\n]+))?/))) {
      return { nivel: 'error', titulo: 'La etapa ' + m[1] + ' «' + m[2] + '» falló con código ' + m[3], texto: (m[4] ? 'No corrieron: ' + m[4].trim() + '. Así no se entrega algo roto. ' : '') + 'Mira por qué: `nexus-ci log --etapa ' + m[2].split(' ')[0] + '`' };
    }
    if ((m = hay(/✓ Pipeline en verde/))) {
      return /detener_si_falla: false/.test(texto) ? { nivel: 'aviso', titulo: 'Terminó, pero una etapa falló por el camino', texto: 'Tiene `detener_si_falla: false`, así que el pipeline siguió igual.' }
        : { nivel: 'ok', titulo: 'Pipeline en verde', texto: 'Todas las etapas terminaron con código 0.' };
    }
    if ((m = hay(/✕ ([\w.-]+\.yml, línea \d+): ([^\n]+)/))) return { nivel: 'error', titulo: m[1], texto: m[2].charAt(0).toUpperCase() + m[2].slice(1) + '.' };
    if ((m = hay(/Permiso denegado\. Usa: (sudo [^\n]+)/))) return { nivel: 'error', titulo: 'Falta sudo', texto: 'Esto cambia la máquina entera y pide permiso: `' + m[1].trim() + '`' };
    if (hay(/Permission denied|Operation not permitted/)) return { nivel: 'error', titulo: 'Falta sudo', texto: 'Ese archivo o ese proceso es del administrador. Escribe `sudo` delante.' };
    if (hay(/✕ choque/)) return { nivel: 'error', titulo: 'Hay algo corriendo que estado.json no conoce', texto: 'nexus-iac no toca lo que no creó. Apúntalo con `nexus-iac importar`.' };
    if (hay(/± reemplazar/) && !hay(/✓ Aplicado/)) return { nivel: 'aviso', titulo: 'Este plan para el proxy y crea otro', texto: 'Mientras tanto no entra nadie. ¿Es lo que quieres?' };
    if (hay(/✓ Aplicado/)) return { nivel: 'ok', titulo: 'Aplicado', texto: 'Lo que corre ya coincide con `infra.yml`.' };
    if (hay(/! Deriva:/)) return { nivel: 'aviso', titulo: 'Hay deriva', texto: 'Lo que corre ya no es lo que apuntó `estado.json`.' };
    if (hay(/✓ Sin cambios: lo que corre/)) return { nivel: 'ok', titulo: 'Sin cambios', texto: 'Lo que corre coincide con `infra.yml`.' };
    if ((m = hay(/! (azul|verde) no está lista/))) return { nivel: 'aviso', titulo: m[1] + ' no está lista', texto: 'Su `/readyz` no responde 200, así que el proxy manda su parte al otro lado.' };
    if ((m = hay(/peticiones? · (\d+) errore?s? 5xx/))) {
      return Number(m[1]) ? { nivel: 'error', titulo: m[1] + (m[1] === '1' ? ' petición falló' : ' peticiones fallaron'), texto: 'Mira en la lista de qué lado salieron.' } : { nivel: 'ok', titulo: 'Ninguna petición falló', texto: 'Cada línea dice cuántas recibió cada lado.' };
    }
    if ((m = hay(/✕ Presupuesto agotado: ([^\n]+)/))) return { nivel: 'error', titulo: 'Presupuesto de errores agotado', texto: m[1].trim() + '. Toca volver atrás o arreglar antes de publicar más.' };
    if (hay(/✓ Dentro del objetivo/)) return { nivel: 'ok', titulo: 'Dentro del objetivo', texto: 'Todavía queda presupuesto de errores.' };
    if (hay(/^HTTP\/1\.1 503/m)) return { nivel: 'aviso', titulo: '503: ahora no puede atender', texto: 'El programa contesta, pero dice que le falta algo.' };
    if (hay(/Connection refused|Couldn't connect to server/)) return { nivel: 'error', titulo: 'Nadie contesta en ese puerto', texto: 'Mira qué está corriendo con `nexus-servicio lista`.' };
    if (hay(/command not found|: not found/)) return { nivel: 'error', titulo: 'Esa orden no existe', texto: 'Revisa que esté bien escrita.' };
    return null;
  }

  root.NubeAvisos = { aviso: aviso };
})(typeof globalThis !== 'undefined' ? globalThis : window);
