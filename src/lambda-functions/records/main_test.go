package main

import (
	"context"
	"testing"

	"github.com/aws/aws-lambda-go/events"
)

func TestHandleRequest_ValidInput(t *testing.T) {
	req := events.APIGatewayProxyRequest{
		QueryStringParameters: map[string]string{"patient_id": "PAT-10029"},
	}
	resp, err := HandleRequest(context.Background(), req)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if resp.StatusCode != 200 {
		t.Errorf("expected status 200, got %d", resp.StatusCode)
	}
}

func TestHandleRequest_SQLInjectionBlocked(t *testing.T) {
	req := events.APIGatewayProxyRequest{
		QueryStringParameters: map[string]string{"patient_id": "1' OR '1'='1"},
	}
	resp, err := HandleRequest(context.Background(), req)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if resp.StatusCode != 400 {
		t.Errorf("expected status 400 for SQLi payload, got %d", resp.StatusCode)
	}
}
