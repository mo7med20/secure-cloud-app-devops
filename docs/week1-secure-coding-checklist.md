# Week 1 Deliverable: Secure Coding Checklist

All Pull Requests must satisfy the following 10 security controls prior to merge approval:
- [ ] **1. Zero Hardcoded Secrets:** No credentials, tokens, or keys in source code (`Gitleaks` status check green).
- [ ] **2. Strict Input Validation:** All query strings, headers, and JSON bodies validated via API Gateway JSON Schema and Go regular expressions.
- [ ] **3. Bounded Payload Sizes:** Go HTTP handlers enforce `http.MaxBytesReader` (4 KB max) and `DisallowUnknownFields()`.
- [ ] **4. Slowloris DDoS Protection:** Go `http.Server` explicitly configures `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, and `IdleTimeout`.
- [ ] **5. Security Response Headers:** All API responses return `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Content-Security-Policy`.
- [ ] **6. Least-Privilege IAM Policies:** IAM roles specify explicit actions (`dynamodb:GetItem`) and exact resource ARNs; zero wildcard `*` privileges (`cdk-nag` verified).
- [ ] **7. Distroless Non-Root Containers:** Dockerfiles compile static Go binaries (`CGO_ENABLED=0`) into `distroless/static:nonroot` running as UID `65532`.
- [ ] **8. Encryption by Default:** All data stores (DynamoDB, ECR, Secrets Manager, Backup Vaults) enforce AWS KMS encryption.
- [ ] **9. Dependency Vulnerability Hygiene:** Zero `CRITICAL` or `HIGH` CVEs in `go.mod` or `package.json` (`Trivy` check green).
- [ ] **10. Audit & Traceability:** AWS X-Ray tracing and structured CloudWatch logging enabled on all compute and API layers.
