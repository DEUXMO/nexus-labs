// Package tienda calcula lo que paga quien compra.
package tienda

import "errors"

// CostoEnvio dice cuánto cuesta el envío: gratis desde 100.000 o para socios, y 12.000 en los demás casos.
func CostoEnvio(total int, socio bool) (int, error) {
	if total < 0 {
		return 0, errors.New("el total no puede ser negativo")
	}
	if total >= 100000 || socio {
		return 0, nil
	}
	return 12000, nil
}
