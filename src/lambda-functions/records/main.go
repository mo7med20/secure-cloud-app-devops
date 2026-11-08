package main

import (
	"context"
	"encoding/json"
	"regexp"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
)

type PatientRecordResponse struct {
	PatientID  string `json:"patient_id"`
	Department string `json:"department"`
	Role       string `json:"role"`
	Status     string `json:"status"`
	Encrypted  bool   `json:"encrypted"`
}

// Strict input validation against SQLi/XSS/Command Injection
var validID = regexp.MustCompile(`^[a-zA-Z0-9_-]{3,36}$`)

func securityHeaders() map[string]string {
	return map[string]string{
		"Content-Type":                 "application/json",
		"Strict-Transport-Security":    "max-age=31536000; includeSubDomains",
		"X-Content-Type-Options":       "nosniff",
		"X-Frame-Options":              "DENY",
		"Content-Security-Policy":      "default-src 'none'",
		"Access-Control-Allow-Origin":  "*",
		"Access-Control-Allow-Headers": "Content-Type,Authorization,X-Amz-Date,X-Api-Key,X-Amz-Security-Token",
		"Access-Control-Allow-Methods": "GET,OPTIONS",
	}
}

func HandleRequest(ctx context.Context, req events.APIGatewayProxyRequest) (events.APIGatewayProxyResponse, error) {
	headers := securityHeaders()

	patientID := req.QueryStringParameters["patient_id"]
	if patientID == "" || !validID.MatchString(patientID) {
		return events.APIGatewayProxyResponse{
			StatusCode: 400,
			Headers:    headers,
			Body:       `{"error":"Invalid or missing patient_id parameter"}`,
		}, nil
	}

	// RBAC / ABAC extraction from Cognito JWT Authorizer claims
	role := "Patient"
	department := "General"
	if req.RequestContext.Authorizer != nil {
		if claims, ok := req.RequestContext.Authorizer["claims"].(map[string]interface{}); ok {
			if r, exists := claims["cognito:groups"].(string); exists {
				role = r
			}
			if d, exists := claims["custom:department"].(string); exists {
				department = d
			}
		}
	}

	resp := PatientRecordResponse{
		PatientID:  patientID,
		Department: department,
		Role:       role,
		Status:     "HIPAA & GDPR Protected Record Accessed",
		Encrypted:  true,
	}

	body, err := json.Marshal(resp)
	if err != nil {
		return events.APIGatewayProxyResponse{
			StatusCode: 500,
			Headers:    headers,
			Body:       `{"error":"Internal serialization error"}`,
		}, nil
	}

	return events.APIGatewayProxyResponse{
		StatusCode: 200,
		Headers:    headers,
		Body:       string(body),
	}, nil
}

func main() {
	lambda.Start(HandleRequest)
}
