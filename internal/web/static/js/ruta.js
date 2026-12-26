// En el teléfono las partes de una ruta van en una fila que se desliza: al abrir la página y al elegir una,
// la elegida queda a la vista. Sin JavaScript se desliza a mano y todo funciona igual.
document.addEventListener('DOMContentLoaded', function () {
  var fila = document.querySelector('.partes-tarjetas');
  if (!fila) return;
  function centrar() {
    var elegida = fila.querySelector('input:checked');
    if (!elegida || fila.scrollWidth <= fila.clientWidth) return;
    var tarjeta = elegida.closest('.parte-tarjeta');
    fila.scrollLeft = tarjeta.offsetLeft - fila.offsetLeft - (fila.clientWidth - tarjeta.offsetWidth) / 2;
  }
  fila.addEventListener('change', centrar);
  centrar();
});
