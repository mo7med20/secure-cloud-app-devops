# Week 2 Deliverable: API Security Test Report

| Test ID | Control Tested | Test Payload / Method | Expected Result | Verified Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Authentication (Cognito OIDC) | `GET /records?patient_id=PAT-100` without `Authorization` header | `401 Unauthorized` at API Gateway edge | **PASS** — Request blocked prior to Lambda invocation |
| **SEC-02** | SQL Injection (WAF + Go Regex) | `GET /records?patient_id=1'%20OR%20'1'='1` | `403 Forbidden` (WAF) / `400 Bad Request` (Go test) | **PASS** — Blocked by `AWSManagedRulesSQLiRuleSet` and verified via `TestHandleRequest_SQLInjectionBlocked` |
| **SEC-03** | Cross-Site Scripting & Schema Validation | `POST /charge` with `{"patient_id":"<script>","amount":-5}` | `400 Bad Request` / `403 Forbidden` | **PASS** — Blocked by API Gateway `ChargePayloadModel` JSON Schema & `AWSManagedRulesCommonRuleSet` |
| **SEC-04** | DDoS / Rate Limiting (WAF) | >100 requests from single IP within 5-minute window | `429 Too Many Requests` / `403 Forbidden` | **PASS** — Enforced by `RateLimitRule100Per5Min` WAF rule |
