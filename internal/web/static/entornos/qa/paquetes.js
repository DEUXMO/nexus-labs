// Lo que baja el aula de QA, además de Python (el de entornos/programacion). Lo usan el trabajador y tests/entornos/qa.
(function (raiz) {
  'use strict';
  var api = {
    carpeta: 'paquetes-1.0.0/',
    ruedas: ['pytest-9.2.0-py3-none-any.whl', 'coverage-7.18.1-py3-none-any.whl', 'pluggy-1.7.0-py3-none-any.whl',
      'iniconfig-2.3.1-py3-none-any.whl', 'packaging-26.4-py3-none-any.whl', 'pygments-2.21.1-py3-none-any.whl'],
    python: '../programacion/pyodide-314.0.8/',
    // Bytes sin comprimir, para contar el avance (los vigila tests/entornos/qa/probar.cjs).
    pesoPython: 12143442,
    pesoRuedas: 2065361
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.QaPaquetes = api;
})(typeof self !== 'undefined' ? self : this);
