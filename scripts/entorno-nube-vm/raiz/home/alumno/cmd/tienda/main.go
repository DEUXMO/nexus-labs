// La tienda: un servicio web pequeño que calcula envíos.
package main

import (
	"fmt"
	"net/http"
	"os"
	"strconv"
	"time"

	"nexus.test/moneda"
	"nexus.test/tienda"
)

var version = "desarrollo"

// responder contesta en JSON con un código y lo deja en el registro.
func responder(w http.ResponseWriter, codigo int, texto string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(codigo)
	fmt.Fprintln(w, texto)
}

// ¿Contesta el inventario? Sin él, la tienda no puede atender a nadie.
func inventarioListo() bool {
	cliente := http.Client{Timeout: time.Second}
	r, err := cliente.Get("http://" + os.Getenv("INVENTARIO") + "/")
	if err != nil {
		return false
	}
	r.Body.Close()
	return r.StatusCode == 200
}

func main() {
	// /healthz: el proceso está vivo.
	http.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, `{"estado":"vivo","version":"`+version+`"}`)
	})
	// /readyz: además, puede atender a alguien.
	http.HandleFunc("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if !inventarioListo() {
			responder(w, 503, `{"estado":"no listo","falta":"inventario"}`)
			return
		}
		responder(w, 200, `{"estado":"listo","version":"`+version+`"}`)
	})
	http.HandleFunc("/catalogo", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, `{"productos":["café","té","pan"]}`)
	})
	http.HandleFunc("/envio", func(w http.ResponseWriter, r *http.Request) {
		total, _ := strconv.Atoi(r.URL.Query().Get("total"))
		costo, err := tienda.CostoEnvio(total, r.URL.Query().Get("socio") == "si")
		if err != nil {
			responder(w, 400, `{"error":"`+err.Error()+`"}`)
			return
		}
		responder(w, 200, `{"envio":"`+moneda.Pesos(costo)+`"}`)
	})
	fmt.Println("tienda", version, "en :"+os.Getenv("PUERTO"))
	if err := http.ListenAndServe(":"+os.Getenv("PUERTO"), nil); err != nil {
		fmt.Println(err)
		os.Exit(1)
	}
}
