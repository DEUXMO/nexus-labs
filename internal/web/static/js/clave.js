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
  // Al crear una contraseña nueva, la lista marca lo que ya se cumple. El servidor lo comprueba igual.
  var reglas = document.getElementById('reglas-clave');
  var clave = document.getElementById('clave');
  var repetida = document.getElementById('clave-repetida');
  if (reglas && clave) {
    var marcar = function (nombre, cumple) {
      var regla = reglas.querySelector('[data-regla="' + nombre + '"]');
      if (!regla) return;
      regla.classList.toggle('cumplida', cumple);
      regla.querySelector('.regla-marca').textContent = cumple ? '✓' : '○';
      regla.querySelector('.solo-lectores').textContent = cumple ? ': cumplido' : '';
    };
    var revisar = function () {
      marcar('largo', Array.from(clave.value).length >= Number(reglas.getAttribute('data-minimo')));
      if (!repetida) return;
      var iguales = clave.value !== '' && clave.value === repetida.value;
      marcar('iguales', iguales);
      // El aviso que dejó el servidor se quita en cuanto deja de ser cierto.
      var aviso = document.getElementById('clave-repetida-ayuda');
      if (iguales && aviso) {
        aviso.remove();
        repetida.removeAttribute('aria-invalid');
        repetida.removeAttribute('aria-describedby');
      }
    };
    clave.addEventListener('input', revisar);
    if (repetida) repetida.addEventListener('input', revisar);
    revisar();
  }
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
