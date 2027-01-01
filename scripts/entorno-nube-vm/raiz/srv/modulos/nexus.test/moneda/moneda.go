// Package moneda escribe cantidades como se leen: 12000 → $12.000
package moneda

import "strconv"

// Pesos pone los puntos de mil.
func Pesos(n int) string {
	s := strconv.Itoa(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "." + s[i:]
	}
	return "$" + s
}
