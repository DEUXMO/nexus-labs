// Mini-aula de la portada: cambiar de lenguaje y «Probar aquí». Es una demostración con la salida ya escrita:
// no ejecuta nada ni guarda avance. Sin JavaScript se ve el ejemplo de Python superado.
document.addEventListener('DOMContentLoaded', function () {
  var caja = document.getElementById('mini-aula');
  if (!caja) return;
  var lenguajes = caja.querySelector('.muestra-lenguajes');
  var botones = lenguajes ? Array.prototype.slice.call(lenguajes.querySelectorAll('button')) : [];
  var probar = document.getElementById('muestra-probar');
  var salida = document.getElementById('muestra-salida');
  var logro = document.getElementById('muestra-logro');
  var barra = caja.querySelector('.barra-corta');
  if (lenguajes) lenguajes.hidden = false; // si solo se ofrece uno de los dos, no hay nada que cambiar
  probar.hidden = false;
  botones.forEach(function (boton) {
    boton.addEventListener('click', function () {
      var id = boton.getAttribute('data-ver');
      botones.forEach(function (b) { b.setAttribute('aria-pressed', b === boton ? 'true' : 'false'); });
      Array.prototype.forEach.call(caja.querySelectorAll('[data-codigo]'), function (c) { c.hidden = c.getAttribute('data-codigo') !== id; });
      document.getElementById('muestra-archivo').textContent = 'main.' + id;
      salida.textContent = 'Pulsa «Probar aquí» para ver el resultado';
      logro.classList.add('muestra-espera');
      barra.classList.remove('avanza');
    });
  });
  probar.addEventListener('click', function () {
    salida.textContent = 'Hola, mundo';
    logro.classList.remove('muestra-espera');
    barra.classList.add('avanza');
  });
});
