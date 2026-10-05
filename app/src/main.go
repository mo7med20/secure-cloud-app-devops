package main

import (
	"encoding/json"
	"log"
	"net/http"
)

func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w.Encode(map[string]string{"status": "healthy", "service": "SecOps-Tracker"}))
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", healthHandler)
	log.Println("SecOps-Tracker API scaffold ready for team development...")
	http.ListenAndServe(":8080", mux)
}
