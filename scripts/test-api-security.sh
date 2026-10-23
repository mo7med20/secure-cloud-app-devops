#!/usr/bin/env bash
set -euo pipefail

API_URL="${1:-https://example-api-id.execute-api.us-east-1.amazonaws.com/v1}"
JWT_TOKEN="${2:-DUMMY_TOKEN_FOR_OFFLINE_DRY_RUN}"

echo "=== MedPay Vault API Security Verification Suite ==="

echo "[Test 1] Unauthenticated Request -> Expected: 401 Unauthorized"
curl -s -o /dev/null -w "%{http_code}\n" "$API_URL/records?patient_id=PAT-10029" || true

echo "[Test 2] SQL Injection Payload -> Expected: 403 Forbidden or 400 Bad Request"
curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $JWT_TOKEN" "$API_URL/records?patient_id=1'%20OR%20'1'='1" || true

echo "[Test 3] Cross-Site Scripting (XSS) / Invalid JSON Schema on /charge -> Expected: 400 Bad Request or 403 Forbidden"
curl -s -o /dev/null -w "%{http_code}\n" -X POST -H "Authorization: Bearer $JWT_TOKEN" -H "Content-Type: application/json" -d '{"patient_id":"<script>alert(1)</script>","amount":-50,"currency":"USD"}' "$API_URL/charge" || true

echo "[Test 4] WAF Rate Limiting Burst (>100 requests in 5 mins -> Expected: 429 Too Many Requests)"
echo "To execute live burst test: for i in {1..115}; do curl -s -o /dev/null -w '%{http_code} ' $API_URL/records; done"
