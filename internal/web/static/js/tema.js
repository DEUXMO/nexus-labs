// Tema claro/oscuro. Se carga en <head> para aplicar el tema antes de pintar (sin parpadeo).
// Prioridad: lo que el alumno eligió > lo que pide su sistema.
(function () {
  var KEY = 'nexus-tema';
  var root = document.documentElement;
  function guardado() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  var inicial = guardado() ||
    (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro');
  root.setAttribute('data-theme', inicial);

  function sincronizar(boton) {
    var claro = root.getAttribute('data-theme') === 'claro';
    boton.textContent = claro ? 'Tema oscuro' : 'Tema claro';
    boton.setAttribute('aria-pressed', claro ? 'true' : 'false');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var boton = document.getElementById('boton-tema');
    if (!boton) return;
    sincronizar(boton);
    boton.addEventListener('click', function () {
      var nuevo = root.getAttribute('data-theme') === 'claro' ? 'oscuro' : 'claro';
      root.setAttribute('data-theme', nuevo);
      try { localStorage.setItem(KEY, nuevo); } catch (e) { /* modo privado: solo esta visita */ }
      sincronizar(boton);
    });
  });
})();
