package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"regexp"
	"time"
)

type ChargeRequest struct {
	PatientID string  `json:"patient_id"`
	Amount    float64 `json:"amount"`
	Currency  string  `json:"currency"`
}

type ChargeResponse struct {
	TransactionID string `json:"transaction_id"`
	Status        string `json:"status"`
	SecretLoaded  bool   `json:"secret_loaded"`
}

var validPatient = regexp.MustCompile(`^[a-zA-Z0-9_-]{3,36}$`)

func chargeHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Amz-Date,X-Api-Key,X-Amz-Security-Token")
	w.Header().Set("Access-Control-Allow-Methods", "POST,OPTIONS")

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, `{"error":"Method not allowed"}`, http.StatusMethodNotAllowed)
		return
	}

	var req ChargeRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&req); err != nil {
		http.Error(w, `{"error":"Malformed JSON payload"}`, http.StatusBadRequest)
		return
	}

	if !validPatient.MatchString(req.PatientID) || req.Amount <= 0 || req.Amount > 100000 {
		http.Error(w, `{"error":"Invalid payment parameters"}`, http.StatusBadRequest)
		return
	}

	// Injected at runtime via AWS Secrets Manager in ECS Task Definition
	secret := os.Getenv("PAYMENT_GATEWAY_SECRET")

	resp := ChargeResponse{
		TransactionID: "TXN-PCI-884120",
		Status:        "PCI-DSS Tokenized Charge Processed",
		SecretLoaded:  len(secret) > 0,
	}
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(resp)
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{"status":"healthy"}`))
}

func newRouter() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("/charge", chargeHandler)
	mux.HandleFunc("/health", healthHandler)
	return mux
}

func main() {
	srv := &http.Server{
		Addr:              ":8080",
		Handler:           newRouter(),
		ReadHeaderTimeout: 3 * time.Second,
		ReadTimeout:       5 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       15 * time.Second,
	}
	log.Println("MedPay PCI-DSS Charge Container listening on :8080")
	log.Fatal(srv.ListenAndServe())
}
