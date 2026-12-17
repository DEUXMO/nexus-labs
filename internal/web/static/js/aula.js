// Aula: une la lección con el entorno aislado (iframe). No sabe cómo se ejecuta el código:
// solo envía y recibe los mensajes del contrato (docs/ENTORNOS.md).
(function () {
  'use strict';

  var aula = document.getElementById('aula');
  if (!aula) return;

  var reto = aula.getAttribute('data-reto');
  var curso = aula.getAttribute('data-curso');
  var base = '/aula/' + curso + '/' + reto;
  var marco = document.getElementById('entorno');
  var consola = document.getElementById('consola');
  // «Ejecutar» solo muestra la salida; este aviso recuerda que los XP se ganan con «Comprobar».
  var avisoComprobar = document.getElementById('aviso-comprobar');
  var resultado = document.getElementById('resultado');
  var botonEjecutar = document.getElementById('ejecutar');
  var botonComprobar = document.getElementById('comprobar');
  var botonSiguiente = document.getElementById('siguiente');
  var pestanas = { reto: document.getElementById('pestana-reto'), codigo: document.getElementById('pestana-codigo') };
  var raiz = document.documentElement;

  var NOMBRES = { py: 'Python', js: 'JavaScript' };
  var datos = null;        // código inicial y comprobación, de /datos
  var entornoListo = false;
  // El lenguaje lo escogió el alumno en la página del curso; el aula solo muestra ese.
  var lenguaje = aula.getAttribute('data-lenguaje-activo') === 'js' ? 'js' : 'py';

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }
  function claveCodigo(lang) { return 'nexus-codigo:' + reto + ':' + lang; }

  function enviar(tipo, extra) {
    if (!marco || !marco.contentWindow) return;
    var m = extra || {};
    m.tipo = tipo;
    // El iframe no tiene origen propio (sandbox sin allow-same-origin): por eso '*'.
    marco.contentWindow.postMessage(m, '*');
  }

  // ---------- Vista en móvil: pestañas Reto / Código ----------

  function mostrarVista(vista, enfocar) {
    aula.setAttribute('data-vista', vista);
    Object.keys(pestanas).forEach(function (k) {
      var activa = k === vista;
      pestanas[k].setAttribute('aria-selected', activa ? 'true' : 'false');
      pestanas[k].tabIndex = activa ? 0 : -1;
    });
    if (enfocar) {
      // Chrome no deja que una caja aislada tome el foco por su cuenta: primero se lo da la página a la
      // caja (eso sí está permitido tras un toque) y luego, ya dentro, el editor pone el cursor.
      if (vista === 'reto') pestanas.reto.focus();
      else if (entornoListo && marco) { marco.focus(); enviar('enfocar'); }
    }
  }
  pestanas.reto.addEventListener('click', function () { mostrarVista('reto'); });
  pestanas.codigo.addEventListener('click', function () { mostrarVista('codigo'); });
  aula.querySelector('.aula-pestanas').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var otra = aula.getAttribute('data-vista') === 'reto' ? 'codigo' : 'reto';
    mostrarVista(otra);
    pestanas[otra].focus();
  });
  document.getElementById('escribir').addEventListener('click', function () { mostrarVista('codigo', true); });

  // ---------- Entorno ----------

  function cargarEntorno() {
    if (!datos || !entornoListo) return;
    var guardado = leer(claveCodigo(lenguaje));
    enviar('cargar', {
      reto: reto,
      lenguaje: lenguaje,
      codigo: guardado !== null ? guardado : datos.inicial[lenguaje],
      comprobar: datos.comprobar,
      tema: raiz.getAttribute('data-theme')
    });
  }

  function ocupado(si) {
    botonEjecutar.disabled = si;
    botonComprobar.disabled = si;
  }

  function limpiarResultado() {
    if (avisoComprobar) avisoComprobar.hidden = true;
    botonComprobar.hidden = false;
    if (botonSiguiente) botonSiguiente.hidden = true;
    resultado.hidden = true;
    resultado.className = 'aula-resultado';
    resultado.textContent = '';
  }

  function nodo(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  function mostrarError(titulo, mensaje, original) {
    limpiarResultado();
    resultado.classList.add('aula-resultado-error');
    resultado.appendChild(nodo('p', 'aula-resultado-titulo', titulo));
    resultado.appendChild(nodo('p', null, mensaje));
    if (original) {
      var d = nodo('details', 'aula-original');
      d.appendChild(nodo('summary', null, 'Ver el mensaje original de ' + NOMBRES[lenguaje]));
      d.appendChild(nodo('pre', null, original));
      resultado.appendChild(d);
    }
    resultado.hidden = false;
    resultado.scrollIntoView({ block: 'nearest' });
  }

  function tituloError(linea) {
    return linea ? 'Todavía no: el programa se detuvo en la línea ' + linea : 'Todavía no';
  }

  // La consola muestra lo que imprimió el programa y, si se detuvo, el error tal como lo da el lenguaje.
  function mostrarSalida(texto, original) {
    consola.textContent = texto || '';
    if (original) {
      if (texto) consola.appendChild(document.createTextNode('\n'));
      consola.appendChild(nodo('span', 'consola-error', original));
    }
    if (!texto && !original) consola.textContent = 'Tu programa terminó sin mostrar nada.';
  }

  function alAprobar(r) {
    limpiarResultado();
    resultado.classList.add('aula-resultado-exito');
    var titulo = nodo('p', 'aula-resultado-titulo', '¡Reto superado!');
    var xp = nodo('span', 'aula-xp', '');
    titulo.appendChild(xp);
    resultado.appendChild(titulo);
    // El texto de éxito se escribe con marcas de código (`x`) y negrita (**x**); aquí se muestra como texto simple.
    var exito = (datos && datos.exito) ? datos.exito.replace(/\*\*|`/g, '') : r.mensaje;
    resultado.appendChild(nodo('p', null, exito));
    resultado.hidden = false;
    resultado.scrollIntoView({ block: 'nearest' });
    if (botonSiguiente) {
      botonSiguiente.hidden = false;
      botonComprobar.hidden = true;
    }
    var actual = aula.querySelector('.reto-actual');
    if (actual) actual.classList.add('reto-hecho');

    fetch(base + '/completado', { method: 'POST', credentials: 'same-origin' })
      .then(function (resp) {
        if (resp.status === 401) throw new Error('sesion');
        if (!resp.ok) throw new Error('servidor');
        return resp.json();
      })
      .then(function (p) {
        if (p.suma) xp.textContent = ' +' + p.suma + ' XP';
        var x = document.getElementById('xp');
        var racha = document.getElementById('racha');
        if (x) x.textContent = p.xp;
        if (racha) racha.textContent = p.racha + (p.racha === 1 ? ' día' : ' días');
        aula.setAttribute('data-completado', 'si');
      })
      .catch(function (e) {
        resultado.appendChild(nodo('p', 'aula-resultado-nota', e.message === 'sesion'
          ? 'Tu sesión terminó y este reto no se guardó. Vuelve a entrar y compruébalo otra vez.'
          : 'No se pudo guardar tu progreso. Comprueba tu conexión y vuelve a pulsar Comprobar.'));
      });
  }

  window.addEventListener('message', function (e) {
    if (!marco || e.source !== marco.contentWindow || e.origin !== 'null') return;
    var m = e.data || {};
    switch (m.tipo) {
      case 'listo':
        if (!entornoListo) {
          entornoListo = true;
          cargarEntorno();
        } else {
          ocupado(false);
        }
        break;
      case 'cambio':
        if (typeof m.codigo === 'string') guardar(claveCodigo(lenguaje), m.codigo);
        break;
      case 'salida':
        ocupado(false);
        limpiarResultado();
        mostrarSalida(m.texto, m.error && m.error.original);
        if (m.error) mostrarError(tituloError(m.error.linea), m.error.mensaje, m.error.original);
        else if (avisoComprobar && aula.getAttribute('data-completado') !== 'si') avisoComprobar.hidden = false;
        break;
      case 'resultado':
        ocupado(false);
        if (avisoComprobar) avisoComprobar.hidden = true;
        mostrarSalida((m.salida || []).join('\n'), m.original);
        if (m.aprobado) alAprobar(m);
        else mostrarError(tituloError(m.linea), (m.cuando && !m.original ? m.cuando + ': ' : '') + m.mensaje, m.original);
        break;
      case 'error':
        ocupado(false);
        mostrarError('Algo falló en el editor', m.mensaje, '');
        break;
    }
  });

  botonEjecutar.addEventListener('click', function () {
    ocupado(true);
    consola.textContent = 'Ejecutando…';
    enviar('ejecutar');
  });
  botonComprobar.addEventListener('click', function () {
    ocupado(true);
    consola.textContent = 'Comprobando…';
    enviar('comprobar');
  });
  // «Código inicial» está en la barra de título y, en el teléfono, dentro de la tarea plegada.
  Array.prototype.forEach.call(aula.querySelectorAll('[data-reiniciar]'), function (botonReiniciar) {
    botonReiniciar.addEventListener('click', function () {
      if (!datos) return;
      try { localStorage.removeItem(claveCodigo(lenguaje)); } catch (e) { /* nada */ }
      limpiarResultado();
      consola.textContent = '';
      cargarEntorno();
    });
  });

  // El tema del aula se copia en el editor (la caja aislada no puede leerlo).
  new MutationObserver(function () {
    enviar('tema', { tema: raiz.getAttribute('data-theme') });
  }).observe(raiz, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------- Explicación: se puede ocultar (solo en escritorio) y se recuerda ----------

  var botonExplicacion = document.getElementById('ver-explicacion');
  function ponerExplicacion(abierta) {
    aula.setAttribute('data-explicacion', abierta ? 'abierta' : 'cerrada');
    botonExplicacion.setAttribute('aria-expanded', abierta ? 'true' : 'false');
    botonExplicacion.textContent = abierta ? 'Ocultar la explicación' : 'Ver la explicación';
  }
  if (botonExplicacion) {
    // Empieza abierta; si el alumno la cerró en otro reto, sigue cerrada.
    ponerExplicacion(leer('nexus-explicacion') !== 'cerrada');
    botonExplicacion.hidden = false;
    botonExplicacion.addEventListener('click', function () {
      var abrir = aula.getAttribute('data-explicacion') === 'cerrada';
      ponerExplicacion(abrir);
      guardar('nexus-explicacion', abrir ? 'abierta' : 'cerrada');
    });
  }

  aula.classList.add('aula-con-js');
  if (!marco) return;
  fetch(base + '/datos', { credentials: 'same-origin' })
    .then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(function (d) {
      datos = d;
      cargarEntorno();
    })
    .catch(function () {
      mostrarError('No se pudo cargar el reto', 'Recarga la página. Si sigue sin funcionar, vuelve a entrar en tu cuenta.', '');
    });
})();
