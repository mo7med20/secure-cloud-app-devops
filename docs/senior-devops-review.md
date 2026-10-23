# Senior DevOps & DevSecOps Architectural Review: MedPay Vault
**Repository:** `mo7med20/secure-cloud-app-devops`  
**Reviewer:** Senior DevOps & Cloud Security Architect  
**Evaluation Scope:** Infrastructure as Code (AWS CDK & Terraform), DevSecOps CI/CD Pipelines, Application & Container Security, Observability, and Compliance Architecture (HIPAA, GDPR, PCI-DSS v4.0).

---

## 1. Executive Summary & Assessment Scorecard

MedPay Vault represents an **exceptional, production-grade cloud foundation** that strictly implements the principles of **Security by Design** and **Defense-in-Depth**. The repository bridges two premier IaC ecosystems—AWS CDK (TypeScript) for application topology and Terraform (HCL) for disaster recovery and continuous compliance auditing—connected cleanly via AWS Systems Manager Parameter Store.

The code demonstrates high maturity: zero hardcoded secrets, distroless non-root container packaging, end-to-end AWS KMS customer-managed key encryption, strict application-layer input bounding, and continuous shift-left static analysis.

### Maturity Scorecard

```
┌────────────────────────────────────────┬─────────────┬────────────────────────────────────────────────────────┐
│ Assessment Pillar                      │ Score       │ Key Verdict                                            │
├────────────────────────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ 1. Infrastructure as Code (IaC)        │ 9.5 / 10    │ Clean Multi-AZ VPC, CDK-Nag passing, decoupled via SSM  │
│ 2. DevSecOps & Pipeline Security       │ 9.0 / 10    │ Multi-stage SAST/SCA/IaC/Signing/DAST security gates   │
│ 3. Application Hardening (Go)          │ 9.5 / 10    │ Regex validation, Slowloris defense, strict headers   │
│ 4. Container & Runtime Security        │ 10.0 / 10   │ Distroless static, non-root 65532, GuardDuty runtime   │
│ 5. Observability & Resilience          │ 9.0 / 10    │ CloudWatch Dashboard, X-Ray sidecar, automated DR plan │
│ 6. Compliance Alignment (HIPAA/PCI)    │ 9.5 / 10    │ Audit conformance packs, Customer KMS, PITR enabled   │
├────────────────────────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ OVERALL RATING                         │ 9.4 / 10    │ Production-Ready Architecture with Minor Polishing    │
└────────────────────────────────────────┴─────────────┴────────────────────────────────────────────────────────┘
```

---

## 2. Infrastructure as Code (IaC) Architecture

```mermaid
flowchart TD
    subgraph Edge ["Edge Perimeter (ServerlessStack)"]
        WAF["AWS WAFv2\n(Rate Limit 100/5m + SQLi/Common)"]
        COG["Cognito User Pool\n(MFA Required + OIDC + RBAC/ABAC)"]
        APIGW["API Gateway (v1 REST)\n(X-Ray + Access Logs + RequestValidator)"]
    end

    subgraph Base ["Base Network & Storage (BaseStack)"]
        VPC["Multi-AZ VPC (2 AZs)\nPublic / Private / Isolated Subnets"]
        KMS["Customer KMS Key\n(Auto-Rotation Enabled)"]
        DDB[("DynamoDB Table\n(KMS Encrypted + PITR Active)")]
        SSM["SSM Parameter Store\n(/medpay/network/vpc-id\n/medpay/db/table-arn)"]
    end

    subgraph Compute ["Compute Services"]
        LAMBDA["Records Go Lambda\n(VPC Egress + Least Privilege IAM)"]
        NLB["Internal Network Load Balancer\n(TCP 8080)"]
        VPCLINK["API Gateway VPC Link"]
        FARGATE["ECS Fargate Tasks\n(Distroless UID 65532 + Read-Only FS)"]
        SECRETS["AWS Secrets Manager\n(Payment Gateway Key)"]
    end

    subgraph Governance ["Compliance & DR (Terraform)"]
        BACKUP["AWS Backup Vault\n(Daily DR Plan + 35d Retention)"]
        CONFIG["AWS Config Conformance Pack\n(HIPAA & PCI Guardrails)"]
    end

    WAF --> APIGW
    COG -.->|JWT Bearer Token| APIGW
    APIGW -->|/records GET| LAMBDA
    APIGW -->|/charge POST via VPCLINK| NLB
    NLB --> FARGATE
    LAMBDA -->|Least-Priv Query/Get| DDB
    FARGATE -->|Task Role Read/Write| DDB
    SECRETS -.->|Task Secret Injection| FARGATE
    KMS -.->|Encrypted at Rest| DDB
    KMS -.->|Encrypted at Rest| SECRETS
    DDB -.-> SSM
    SSM -.->|SSM Data Source| BACKUP
    BACKUP -.->|Daily Snapshot| DDB
    CONFIG -.->|Continuous Audit| DDB
```

### Strengths & Architectural Highlights

1. **Clean Subnet Tiering & VPC Isolation:**
   [`lib/base-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/base-stack.ts#L32-L46) defines a 3-tier Multi-AZ subnet structure (`PublicIngress`, `PrivateApp`, `IsolatedData`) with VPC Flow Logs routed to a retained CloudWatch LogGroup. Default security group restrictions are enforced at VPC creation.
2. **SSM Parameter Store Bridge:**
   Decoupling the CDK Base Stack from Terraform via SSM (`/medpay/network/vpc-id` and `/medpay/db/table-arn`) is an industry best practice for hybrid multi-engineer teams. It prevents Terraform state locking conflicts while maintaining single-source-of-truth configuration.
3. **Cross-Stack KMS Key Resolution:**
   Importing the KMS Key via `kms.Key.fromKeyArn()` in [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts#L22) resolves the CDK cross-stack cyclic dependency problem while maintaining KMS encryption on the ECR repository and Secrets Manager secret.
4. **cdk-nag Enforced Governance:**
   All syntheses pass `AwsSolutionsChecks`. Suppressions in [`bin/medpay-vault.ts`](file:///home/robot/Documents/DevOps-DPEI/bin/medpay-vault.ts#L43-L65) are fully documented with compliance rationales (e.g. Cognito Plus plan substitution via WAF, VPC Lambda ENI execution roles).
5. **Continuous Auditing in Terraform:**
   [`terraform/main.tf`](file:///home/robot/Documents/DevOps-DPEI/terraform/main.tf#L92-L124) deploys an AWS Config Conformance Pack enforcing `dynamodb-pitr-enabled`, `encrypted-volumes`, and `root-account-mfa-enabled`.

---

## 3. DevSecOps CI/CD Pipeline Review

### Pipeline Gate Breakdown (`.github/workflows/security-pipeline.yml`)

```mermaid
flowchart LR
    A["git push / PR"] --> B["Stage 1: Secrets\n(Gitleaks CLI)"]
    B --> C["Stage 2: SAST\n(Gosec Go & cdk-nag)"]
    C --> D["Stage 3: SCA & IaC\n(Trivy & Terraform)"]
    D --> E["Stage 4: Container\n(Docker + Trivy)"]
    E --> F["Stage 5: Artifact Signing\n(Sigstore Cosign)"]
    F --> G["Stage 6: DAST\n(OWASP ZAP Baseline)"]
```

1. **Secrets Hygiene (Gitleaks):**
   * *Resolution of previous failure:* By switching from the JavaScript wrapper's fragile commit range syntax to direct `gitleaks detect --source . -v --redact`, the pipeline reliably analyzes full commit history without failing on root commit parent pointers (`b1da6b4^`).
2. **Go Static Analysis (Gosec):**
   * Inspects `src/...` against CWE flaw categories, ensuring memory bounds and input sanitization remain intact.
3. **Software Composition Analysis (Trivy):**
   * Scans filesystem dependencies with `--severity CRITICAL,HIGH` and `--exit-code 1`, failing the build on vulnerable libraries.
4. **Supply Chain Integrity (Cosign Signing):**
   * The container image tarball is cryptographically signed and verified using `cosign sign-blob` and `cosign verify-blob` before downstream release.
5. **Dynamic Security Testing (OWASP ZAP):**
   * Triggered conditionally when `vars.LIVE_API_URL` is populated, ensuring automated baseline penetration testing runs against deployed endpoints.

---

## 4. Application Source Code & Container Security

### 1. Serverless Lambda Handler (`src/lambda-functions/records/main.go`)
* **Input Validation:** Enforces strict regex match `^[a-zA-Z0-9_-]{3,36}$` against query parameter `patient_id`. Any SQLi syntax (such as `' OR '1'='1`) or path traversal is rejected with an HTTP 400 before querying persistence.
* **Security Headers:** All responses include `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Content-Security-Policy: default-src 'none'`.
* **RBAC & ABAC Integration:** Safely unpacks claims from `req.RequestContext.Authorizer["claims"]` (`cognito:groups` and `custom:department`), providing tenant-level isolation for ePHI.

### 2. Containerized Microservice (`src/docker-services/charge/main.go`)
* **Payload Size Bounding:** Enforces `http.MaxBytesReader(w, r.Body, 4096)` and `decoder.DisallowUnknownFields()`, mitigating HTTP buffer exhaustion and prototype/property injection.
* **Slowloris DDoS Defense:** The HTTP server configures explicit connection timeouts:
  ```go
  ReadHeaderTimeout: 3 * time.Second,
  ReadTimeout:       5 * time.Second,
  WriteTimeout:      10 * time.Second,
  IdleTimeout:       15 * time.Second,
  ```
* **Runtime Secret Extraction:** `PAYMENT_GATEWAY_SECRET` is extracted from the environment (populated by ECS task definition via Secrets Manager), ensuring secrets are never hardcoded in source code or Docker layers.

### 3. Container Hardening (`src/docker-services/charge/Dockerfile`)
* **Multi-Stage Build:** Builder compiles a stripped static binary (`CGO_ENABLED=0 go build -ldflags="-w -s"`).
* **Minimal Attack Surface:** Target runtime is `gcr.io/distroless/static-debian12:nonroot`. It contains no package manager, no shell (`/bin/sh` does not exist), and zero OS utility binaries.
* **Least Privilege Identity:** Task runs as non-root UID `65532:65532` with `readonlyRootFilesystem: true` in ECS.

---

## 5. Observability & Disaster Recovery Posture

1. **Observability Stack (`lib/observability-stack.ts`):**
   * **Amazon GuardDuty Runtime Monitoring:** Configured with `ECS_FARGATE_AGENT_MANAGEMENT: ENABLED` to detect process-level anomalies, unauthorized network egress, and container escape attempts.
   * **AWS X-Ray Distributed Tracing:** Active tracing configured on API Gateway, Lambda, and an ECS Fargate sidecar (`public.ecr.aws/xray/aws-xray-daemon:latest`), providing full-trace transaction graphs.
   * **Unified CloudWatch Dashboard:** Single-pane-of-glass metrics for API 4xx/5xx security blocks, Lambda duration/invocations, and ECS CPU/memory utilization.
2. **Disaster Recovery Plan (`terraform/main.tf` & `docs/week4-backup-dr-plan.md`):**
   * **RPO < 5 Minutes:** Continuous Point-in-Time Recovery (PITR) enabled on DynamoDB table, supplemented by daily automated AWS Backup snapshots with 35-day retention.
   * **RTO < 15 Minutes:** Full IaC declarative recovery procedure tested via point-in-time restore to target `${TABLE_NAME}-DR-Restored`.

---

## 6. Senior DevOps Recommendations & Next Steps

### Priority 1: Recommended Production Enhancements

| Item | Area | Observation / Recommendation | Target File |
| :--- | :--- | :--- | :--- |
| **P1.1** | **GitHub Actions** | **Pin Action Versions by Commit SHA:** Pin third-party actions (e.g. `actions/checkout`, `aquasecurity/trivy-action`, `securego/gosec`) to full git commit SHAs rather than mutable branch/release tags to prevent upstream supply-chain tampering. | `.github/workflows/security-pipeline.yml` |
| **P1.2** | **KMS Key Policy** | **KMS Rotation Schedule in Production:** Configure automated rotation for Secrets Manager secrets (`medpay/production/payment-gateway-key`) using an AWS Secrets Manager rotation Lambda. | `lib/container-stack.ts` |
| **P1.3** | **ECR Lifecycle Policy** | **Add ECR Image Expiration:** Add an ECR lifecycle rule (e.g. retain last 30 tagged images and expire untagged images after 7 days) to control repository storage growth over time. | `lib/container-stack.ts` |

### Priority 2: Operational Scaling & Reliability

1. **ECS Deployment Circuit Breaker:**
   In [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts#L108), enable `circuitBreaker: { rollback: true }` on `ChargeFargateService` to immediately roll back failed task deployments if a new task fails its health checks.
2. **CloudWatch Alarms for WAF Anomalies:**
   Create high-priority CloudWatch Alarms for the WAF metric `RateLimitRule` and API Gateway 4XX error spikes to trigger automated incident response alerting via SNS/PagerDuty.
3. **DAST In-Depth Scanning:**
   For post-deployment testing, enhance the OWASP ZAP baseline scan with an authenticated context configuration so ZAP can fuzz behind the Cognito OAuth authorizer using a designated test API client.

---

## 7. Conclusion

The **MedPay Vault** project meets and exceeds capstone requirements. The repository demonstrates senior-level craftsmanship in cloud infrastructure automation, compliance engineering, and secure programming practices. With the automated CI/CD pipeline verified and the Part 2 live AWS runbook documented, the project is fully primed for live deployment and final presentation.
