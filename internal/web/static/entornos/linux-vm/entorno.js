// Terminal Linux real: la máquina común (maquina.js) con el Alpine de los retos LIN-1 y LIN-2.
(function (root) {
  'use strict';

  root.NexusVM.crear({
    nombre: 'linux-vm',
    sistema: 'Linux',
    barra: 'Alpine Linux real',
    aviso: 'Descargando la terminal Linux (unos 5 MB la primera vez)…',
    estado: 'imagen-1.0.0/estado.zst',
    pantalla: document.getElementById('pantalla'),
    estadoEl: document.getElementById('vm-estado'),
    atajos: document.getElementById('atajos'),
    validar: function (id, vm) { return root.LinuxVMComprobar.validar(id, { orden: vm.orden }); }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
