#!/usr/bin/env bash
set -euo pipefail

API_URL="${1:-[https://example-api-id.execute-api.us-east-1.amazonaws.com/v1](https://example-api-id.execute-api.us-east-1.amazonaws.com/v1)}"
JWT_TOKEN="${2:-DUMMY_TOKEN_FOR_OFFLINE_DRY_RUN}"

echo "=== MedPay Vault: Automated API Security Control Verification ==="
echo "Target API: $API_URL"

echo "[Test 1] Unauthenticated Request Block (Expected: 401 Unauthorized)"
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" "$API_URL/records?patient_id=PAT-100" || true

echo "[Test 2] WAF SQL Injection Block (Expected: 403 Forbidden or 400 Bad Request)"
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" \
  -H "Authorization: Bearer $JWT_TOKEN" \
  "$API_URL/records?patient_id=1'%20OR%20'1'='1" || true

echo "[Test 3] API Gateway JSON Schema & XSS Payload Validation (Expected: 400 Bad Request)"
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" \
  -X POST "$API_URL/charge" \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"patient_id":"<script>alert(1)</script>","amount":-50,"currency":"USD"}' || true

echo "[Test 4] WAF Rate Limiting Burst (>100 requests in 5 mins -> Expected: 429/403 Block)"
echo "Run live burst test: for i in {1..115}; do curl -s -o /dev/null -w '%{http_code} ' $API_URL/records; done"
