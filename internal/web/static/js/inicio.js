// Filtros y búsqueda instantánea de áreas de estudio en /inicio.
// Sin dependencias ni código en línea (compatible con la CSP del sitio).
(function () {
  var botones = Array.prototype.slice.call(document.querySelectorAll('[data-filtro-area]'));
  var tarjetas = Array.prototype.slice.call(document.querySelectorAll('.lista-rutas-tarjetas > .ruta'));
  var buscador = document.getElementById('buscar-area');
  var vacio = document.getElementById('sin-resultados-area');

  if (!tarjetas.length || (!botones.length && !buscador)) return;

  var filtroActual = 'todas';

  function normalizar(texto) {
    return String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function aplicar() {
    var consulta = buscador ? normalizar(buscador.value) : '';
    var visibles = 0;

    tarjetas.forEach(function (card) {
      var enCurso = card.getAttribute('data-en-curso') === '1';
      var abierta = card.getAttribute('data-abierta') === '1';
      var texto = normalizar(card.textContent);

      var pasaFiltro =
        filtroActual === 'todas' ||
        (filtroActual === 'en-curso' && enCurso) ||
        (filtroActual === 'disponibles' && abierta);
      var pasaBusqueda = !consulta || texto.indexOf(consulta) !== -1;

      var mostrar = pasaFiltro && pasaBusqueda;
      card.hidden = !mostrar;
      if (mostrar) visibles++;
    });

    if (vacio) vacio.hidden = visibles > 0;
  }

  botones.forEach(function (btn) {
    btn.addEventListener('click', function () {
      filtroActual = btn.getAttribute('data-filtro-area') || 'todas';
      botones.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      aplicar();
    });
  });

  if (buscador) {
    buscador.addEventListener('input', aplicar);
  }
})();
