# AWS Services Catalog: MedPay Vault

**Project:** Project 5 — "Secure Cloud Applications, DevOps & Compliance by Design"  
**Repository:** `mo7med20/secure-cloud-app-devops`

This document details all **20 AWS Services** implemented across the MedPay Vault cloud infrastructure, their exact architectural responsibilities, compliance mappings, and their configuration locations across AWS CDK and Terraform.

---

## 1. Master AWS Services Inventory

| # | AWS Service | Category | Architectural Role | Code / IaC Location | Regulatory / Compliance Control |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Amazon API Gateway** | Networking | Regional REST API edge gateway (`/records`, `/charge`), RequestValidator, access logs, and X-Ray tracing. | [`lib/serverless-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/serverless-stack.ts) | Public entry point; validates JSON schemas and blocks bad requests before compute. |
| **2** | **AWS WAFv2** | Security | Web Application Firewall protecting API Gateway with Rate Limiting (100 req/5m), AWS Managed SQLi, and Common rule sets. | [`lib/serverless-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/serverless-stack.ts) | PCI-DSS Req 6.4.2 & HIPAA §164.312(e)(1) edge threat defense. |
| **3** | **Amazon Cognito** | Identity | OAuth 2.0 / OIDC User Pool with mandatory MFA, RBAC groups (`Doctors`, `Patients`), and ABAC custom attributes (`custom:department`). | [`lib/serverless-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/serverless-stack.ts) | HIPAA §164.312(d) & PCI-DSS Req 8.4.2 identity and access control. |
| **4** | **AWS Lambda** | Compute | Serverless compute running the compiled Go handler for patient ePHI retrieval (`/records`) inside private VPC subnets. | [`lib/serverless-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/serverless-stack.ts) | Least-privilege serverless compute with zero idle server attack surface. |
| **5** | **Amazon ECS (Fargate)** | Containers | Serverless container runtime executing the hardened Go `/charge` microservice (non-root UID `65532`, read-only root FS). | [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts) | Isolated, scalable microservice execution in private subnets with no public IPs. |
| **6** | **Amazon ECR** | Containers | Container Registry storing the distroless image with automated vulnerability scanning on push (`imageScanOnPush`) and KMS encryption. | [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts) | Supply-chain security; verifies image hygiene before deployment. |
| **7** | **Elastic Load Balancing (NLB)** | Networking | Internal Network Load Balancer in private subnets routing port 8080 traffic to ECS Fargate tasks with `/health` checks. | [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts) | High-throughput, private internal routing without internet exposure. |
| **8** | **API Gateway VPC Link** | Networking | Secure private tunnel connecting public API Gateway methods directly to the internal NLB. | [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts) | Keeps the ECS Fargate payment service completely inaccessible from the public internet. |
| **9** | **Amazon VPC** | Networking | Multi-AZ network with 3-tier subnets (`PublicIngress`, `PrivateApp`, `IsolatedData`), 1 NAT Gateway, and strict Security Groups. | [`lib/base-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/base-stack.ts) | Network segmentation and isolation of application compute and data stores. |
| **10** | **Amazon DynamoDB** | Database | NoSQL database storing encrypted medical and payment records, configured with PAY_PER_REQUEST billing and continuous PITR. | [`lib/base-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/base-stack.ts) | HIPAA/PCI persistent storage with Point-in-Time Recovery (<5 min RPO). |
| **11** | **AWS KMS** | Security | Customer-Managed KMS Keys with annual automatic key rotation, encrypting DynamoDB, ECR, Secrets Manager, and Backup Vaults. | [`lib/base-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/base-stack.ts) & [`terraform/main.tf`](file:///home/robot/Documents/DevOps-DPEI/terraform/main.tf) | HIPAA §164.312(a)(2)(iv) & PCI-DSS Req 3.5.1 encryption at rest. |
| **12** | **AWS Secrets Manager** | Security | Centralized secrets vault storing third-party payment gateway credentials, injected into ECS containers at task launch. | [`lib/container-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/container-stack.ts) | Eliminates hardcoded credentials and plaintext environment variables in Git. |
| **13** | **AWS IAM** | Identity | Fine-grained, least-privilege execution roles for Lambda, ECS tasks, and GitHub Actions OIDC federation. | Stacks & [`docs/part2-live-aws-runbook.md`](file:///home/robot/Documents/DevOps-DPEI/docs/part2-live-aws-runbook.md) | Zero long-lived static AWS credentials; ephemeral STS token authentication. |
| **14** | **Amazon GuardDuty** | Security | Threat detection service with Runtime Monitoring enabled for ECS Fargate (`ECS_FARGATE_AGENT_MANAGEMENT: ENABLED`). | [`lib/observability-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/observability-stack.ts) | Real-time threat detection for container breakouts and unauthorized processes. |
| **15** | **Amazon CloudWatch** | Observability | Centralized logging (VPC Flow Logs, API access logs, container logs) and unified security dashboard widgets. | [`lib/observability-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/observability-stack.ts) | Auditing, traceability, and operational health monitoring. |
| **16** | **AWS X-Ray** | Observability | Distributed tracing across API Gateway, Lambda, and ECS Fargate (via sidecar daemon). | Stacks & [`lib/observability-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/observability-stack.ts) | End-to-end distributed transaction tracing and latency bottleneck analysis. |
| **17** | **AWS Backup** | Disaster Recovery | Automated backup vault and daily disaster recovery plan (`cron(0 3 ? * * *)`) with 35-day snapshot lifecycle retention. | [`terraform/main.tf`](file:///home/robot/Documents/DevOps-DPEI/terraform/main.tf) | GDPR Art. 32(1)(c) & HIPAA §164.308(a)(7)(ii)(A) disaster recovery readiness. |
| **18** | **AWS Config** | Compliance | Continuous auditing conformance pack enforcing rules for DynamoDB PITR, encrypted volumes, and root MFA. | [`terraform/main.tf`](file:///home/robot/Documents/DevOps-DPEI/terraform/main.tf) | Continuous compliance governance against regulatory drift. |
| **19** | **Amazon S3** | Storage | Encrypted, private static storage hosting the MedPay web application portal with SSL enforcement and blocked public access. | [`lib/frontend-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/frontend-stack.ts) | Secure hosting of client application assets with zero direct public internet exposure. |
| **20** | **Amazon CloudFront** | CDN & Edge | High-speed global edge distribution serving the web portal with HTTPS, Origin Access Control (OAC), and security headers. | [`lib/frontend-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/frontend-stack.ts) | Edge performance and defense-in-depth security response headers (HSTS, CSP, nosniff). |

---

## 2. Supporting Utilities & Hybrid Connectors

* **AWS Systems Manager (SSM) Parameter Store:**
  * Stores `/medpay/network/vpc-id` and `/medpay/db/table-arn` in [`lib/base-stack.ts`](file:///home/robot/Documents/DevOps-DPEI/lib/base-stack.ts#L51-L59).
  * Read dynamically by Terraform in [`terraform/main.tf`](file:///home/robot/Documents/DevOps-DPEI/terraform/main.tf#L34-L36) to decouple infrastructure lifecycle management without state locking.
* **AWS Budgets:**
  * Configured in the deployment runbook ([`docs/part2-live-aws-runbook.md`](file:///home/robot/Documents/DevOps-DPEI/docs/part2-live-aws-runbook.md#L116-L126)) to set a **$10 USD cost protection cap** with email alerts, ensuring live testing remains cost-effective.

---

## 3. Architecture Layering & Service Interactions

```text
+-----------------------------------------------------------------------------------+
| 1. EDGE PERIMETER & IDENTITY                                                      |
|    - Amazon Cognito (MFA, OIDC, RBAC/ABAC)                                        |
|    - AWS WAFv2 (Rate Limiting, SQLi, OWASP Rules)                                 |
|    - Amazon API Gateway (JSON Validation, Access Logs, Tracing)                    |
+-----------------------------------------------------------------------------------+
                                        |
+-----------------------------------------------------------------------------------+
| 2. NETWORK ISOLATION & COMPUTE                                                    |
|    - Amazon VPC (Multi-AZ, 3 Subnet Tiers, Flow Logs, NAT Gateway)                |
|    - AWS Lambda (Go 1.22 Serverless Records Handler)                              |
|    - Amazon ECS Fargate (Hardened Distroless Charge Microservice)                 |
|    - Elastic Load Balancing (Internal NLB + API Gateway VPC Link)                |
|    - Amazon ECR (Immutable Tags, Automated Vulnerability Scanning)                |
+-----------------------------------------------------------------------------------+
                                        |
+-----------------------------------------------------------------------------------+
| 3. PERSISTENCE, SECRETS & ENCRYPTION                                              |
|    - Amazon DynamoDB (Customer-Managed KMS Encryption, Continuous PITR)           |
|    - AWS Secrets Manager (Dynamic In-Memory Container Injection)                   |
|    - AWS Key Management Service (Customer-Managed Auto-Rotating KMS Keys)         |
+-----------------------------------------------------------------------------------+
                                        |
+-----------------------------------------------------------------------------------+
| 4. CONTINUOUS OBSERVABILITY, AUDITING & DISASTER RECOVERY                         |
|    - Amazon GuardDuty (ECS Fargate Runtime Agent Monitoring)                      |
|    - AWS X-Ray (Distributed Tracing Across Compute Boundaries)                    |
|    - Amazon CloudWatch (Unified DevSecOps Dashboard & Centralized Logs)           |
|    - AWS Backup (KMS-Encrypted Backup Vault, Daily 35-Day Retention Plan)         |
|    - AWS Config (HIPAA/PCI Security Conformance Pack Rules)                       |
+-----------------------------------------------------------------------------------+
```

---

## 4. Live Deployment Order

When deploying to a live AWS account, services are initialized in the following sequence:

1. **AWS Budgets:** Activate the $10 cost-cap alert.
2. **`MedPayBaseStack` (CDK):** VPC, VPC Flow Logs, KMS Key, DynamoDB Table, SSM Parameters.
3. **AWS IAM:** GitHub Actions OIDC identity provider and role federation.
4. **`MedPayServerlessStack` (CDK):** Cognito User Pool, WAFv2 WebACL, API Gateway, Go Lambda.
5. **`MedPayContainerStack` (CDK):** ECR Repo, Secrets Manager secret, ECS Cluster, NLB, VPC Link, Fargate Service.
6. **`MedPayObservabilityStack` (CDK):** GuardDuty Runtime Detector, CloudWatch Dashboard.
7. **Terraform Module:** AWS Backup Vault, Daily DR Plan, AWS Config Conformance Pack.
