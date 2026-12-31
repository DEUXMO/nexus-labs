// Traer el progreso: el botón de elegir archivo, en español y con el nombre a la vista. Sin JavaScript queda el del
// navegador, que sirve igual.
(function () {
  'use strict';
  var archivo = document.getElementById('archivo');
  if (!archivo) return;
  var nombre = document.getElementById('elegir-nombre');
  document.getElementById('elegir').classList.add('traslado-elegir-propio');
  document.getElementById('elegir-boton').hidden = false;
  nombre.hidden = false;
  function poner() { nombre.textContent = archivo.files.length ? archivo.files[0].name : 'Ningún archivo elegido'; }
  archivo.addEventListener('change', poner);
  poner(); // al volver atrás el navegador puede recordar el archivo
})();
