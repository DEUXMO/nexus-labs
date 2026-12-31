// «Desvincular Google» pregunta antes. Sin JavaScript el botón desvincula directamente, y se puede volver a conectar.
(() => {
  const dialogo = document.getElementById('dialogo-desvincular');
  const formulario = document.getElementById('form-desvincular');
  if (!dialogo || !formulario || !dialogo.showModal) return;
  formulario.addEventListener('submit', (e) => {
    if (dialogo.open) return; // viene de «Sí, desvincular»
    e.preventDefault();
    dialogo.showModal();
  });
  dialogo.querySelector('[data-cerrar]').addEventListener('click', () => dialogo.close());
})();
