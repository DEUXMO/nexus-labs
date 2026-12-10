// Botón «Mostrar» de la contraseña. Sin JavaScript el botón queda oculto y el campo
// funciona igual; con JavaScript se muestra y alterna entre ver y ocultar.
document.addEventListener('DOMContentLoaded', function () {
  var botones = document.querySelectorAll('.mostrar-clave');
  Array.prototype.forEach.call(botones, function (boton) {
    var campo = document.getElementById(boton.getAttribute('aria-controls'));
    if (!campo) return;
    boton.hidden = false;
    boton.addEventListener('click', function () {
      var visible = campo.type === 'text';
      campo.type = visible ? 'password' : 'text';
      boton.textContent = visible ? 'Mostrar' : 'Ocultar';
      boton.setAttribute('aria-pressed', visible ? 'false' : 'true');
      campo.focus();
    });
  });
  // Al enviar, se vuelve a ocultar para que el navegador no guarde la clave como texto visible.
  Array.prototype.forEach.call(document.querySelectorAll('form'), function (f) {
    f.addEventListener('submit', function () {
      Array.prototype.forEach.call(f.querySelectorAll('.mostrar-clave'), function (b) {
        var c = document.getElementById(b.getAttribute('aria-controls'));
        if (c) c.type = 'password';
      });
    });
  });
});
