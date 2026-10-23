# Week 1 Deliverable: STRIDE Threat Model

| System Component | STRIDE Category | Threat Scenario | Implemented Security Control |
| :--- | :--- | :--- | :--- |
| **API Gateway (`/records`, `/charge`)** | **S**poofing / **D**enial of Service | Credential stuffing, unauthenticated API scraping, or volumetric request floods | Amazon Cognito OAuth/OIDC JWT Authorizer + AWS WAF Rate Limiting (100 req / 5 min per IP) |
| **Go Lambda (`/records`)** | **T**ampering | SQL/NoSQL injection or parameter pollution via `patient_id` query string | AWS WAF `AWSManagedRulesSQLiRuleSet` + API Gateway RequestValidator + Go strict regex `^[a-zA-Z0-9_-]{3,36}$` |
| **ECS Fargate (`/charge`)** | **E**levation of Privilege | Remote code execution attempting shell access or container breakout | Multi-stage `gcr.io/distroless/static-debian12:nonroot` (no `/bin/sh`), `USER 65532:65532`, `readonlyRootFilesystem: true`, GuardDuty Runtime Monitoring |
| **Amazon DynamoDB** | **I**nformation Disclosure | Unauthorized dump of ePHI or payment records from persistent storage | Customer-managed AWS KMS encryption at rest with automatic annual key rotation + Isolated VPC subnets + IAM Least-Privilege `GetItem`/`Query` roles |
| **CI/CD Pipeline** | **R**epudiation / Supply Chain Tampering | Malicious dependency injection or deployment of unsigned container images | Mandatory PR reviews, `Gitleaks`, `Gosec`, `Trivy` CVE gate, and `Cosign` cryptographic artifact signing |
