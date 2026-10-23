# Week 1 Deliverable: Secrets Management Plan

## 1. Build-Time & CI/CD Pipeline Secrets
- **No Long-Lived AWS Keys:** Static `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` credentials are prohibited. GitHub Actions authenticates to AWS via **OpenID Connect (OIDC)** federated IAM roles with 1-hour ephemeral STS tokens.
- **Pre-Merge Detection:** Every commit is scanned by **Gitleaks** inside `.github/workflows/security-pipeline.yml`.

## 2. Runtime Cloud Application Secrets
- **Centralized Vault:** Third-party API keys (`medpay/production/payment-gateway-key`) are generated and encrypted in **AWS Secrets Manager** using customer-managed **AWS KMS** keys (`MedPayMasterKmsKey`).
- **Dynamic Container Injection:** Secrets are injected directly into the ECS Fargate container environment at task startup via the `ecs.Secret.fromSecretsManager()` construct—never stored in plaintext environment variables, Dockerfiles, or Git.
