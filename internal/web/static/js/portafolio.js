// Portafolio: copiar el enlace, imprimir, usar un alias sugerido y preguntar antes de volverlo privado.
// Sin JavaScript todo funciona igual, menos copiar e imprimir, que no salen.
(() => {
  const aviso = document.getElementById('portafolio-aviso');
  for (const b of document.querySelectorAll('[data-imprimir]')) {
    b.hidden = false;
    b.addEventListener('click', () => window.print());
  }
  if (navigator.clipboard) {
    for (const b of document.querySelectorAll('[data-copiar]')) {
      let reloj;
      const decir = (texto) => {
        clearTimeout(reloj);
        b.textContent = aviso.textContent = texto;
        reloj = setTimeout(() => { b.textContent = 'Copiar enlace'; aviso.textContent = ''; }, 2000);
      };
      b.hidden = false;
      b.addEventListener('click', () => navigator.clipboard.writeText(b.dataset.copiar)
        .then(() => decir('Copiado'), () => decir('No se pudo copiar')));
    }
  }

  const alias = document.getElementById('alias');
  for (const b of document.querySelectorAll('[data-alias]')) {
    b.addEventListener('click', () => { alias.value = b.dataset.alias; alias.focus(); });
  }

  const titular = document.getElementById('titular');
  const cuenta = document.getElementById('titular-cuenta');
  if (titular && cuenta) {
    const contar = () => { cuenta.textContent = [...titular.value].length + ' / 80'; };
    titular.addEventListener('input', contar);
    contar();
  }

  const dialogo = document.getElementById('dialogo-privado');
  const formulario = document.getElementById('form-privado');
  if (!dialogo || !formulario || !dialogo.showModal) return;
  formulario.addEventListener('submit', (e) => {
    if (dialogo.open) return; // viene de «Sí, hacerlo privado»
    e.preventDefault();
    dialogo.showModal();
  });
  dialogo.querySelector('[data-cerrar]').addEventListener('click', () => dialogo.close());
})();
