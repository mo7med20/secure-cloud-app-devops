package main

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealthEndpoint(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	w := httptest.NewRecorder()
	healthHandler(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", w.Code)
	}
}

func TestChargeEndpoint_Validation(t *testing.T) {
	payload := []byte(`{"patient_id":"PAT-001","amount":250.50,"currency":"USD"}`)
	req := httptest.NewRequest(http.MethodPost, "/charge", bytes.NewBuffer(payload))
	w := httptest.NewRecorder()
	chargeHandler(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid charge, got %d", w.Code)
	}
}
