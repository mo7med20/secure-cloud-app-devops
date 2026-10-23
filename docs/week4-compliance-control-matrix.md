# Week 4 Deliverable: Compliance Control Matrix (GDPR, HIPAA, PCI-DSS)

| Technical Security Control | Code / Resource Location | GDPR Article | HIPAA Security Rule | PCI-DSS v4.0 Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Customer-Managed KMS Encryption at Rest** | `lib/base-stack.ts` (`MedPayMasterKmsKey`, DynamoDB, ECR, Backup) | Art. 32(1)(a) (Pseudonymisation & Encryption) | §164.312(a)(2)(iv) (Encryption and Decryption) | Req 3.5.1 (Render PAN/Sensitive Data Unreadable) |
| **Multi-Factor Authentication & OAuth/OIDC RBAC/ABAC** | `lib/serverless-stack.ts` (`MedPayUserPool`, `Mfa.REQUIRED`) | Art. 32(1)(b) (Confidentiality & Access Control) | §164.312(d) (Person or Entity Authentication) | Req 8.4.2 (MFA for all access into CDE) |
| **WAF Rate Limiting, SQLi/XSS Blocks & TLS 1.2+** | `lib/serverless-stack.ts` (`MedPayApiWafAcl`, HSTS headers) | Art. 25 (Data Protection by Design) | §164.312(e)(1) (Transmission Security) | Req 6.4.2 (Automated Technical Solution / WAF for Public APIs) |
| **Automated Daily Encrypted Backups & Multi-AZ PITR** | `terraform/main.tf` (`medpay_daily_dr_plan`) & `base-stack.ts` | Art. 32(1)(c) (Ability to Restore Availability) | §164.308(a)(7)(ii)(A) (Data Backup Plan) | Req 12.10.1 (Incident Response & Recovery Readiness) |
| **Centralized Audit Logs, X-Ray & AWS Config Packs** | `lib/observability-stack.ts` & `terraform/main.tf` | Art. 30 & Art. 32(1)(d) (Regular Testing & Auditing) | §164.312(b) (Audit Controls) | Req 10.2.1 (Audit Logs Enabled for All Components) |
