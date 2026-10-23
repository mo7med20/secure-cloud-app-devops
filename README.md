# MedPay Vault — Secure Cloud Applications, DevOps & Compliance by Design

**Project 5 Capstone** — HIPAA, GDPR & PCI-DSS Compliant DevSecOps Architecture on AWS.

## Architecture Overview

MedPay Vault implements a secure, defense-in-depth architecture across serverless and containerized microservices:
- **Serverless API (`/records`):** Amazon API Gateway protected by AWS WAFv2 and Amazon Cognito OAuth/OIDC JWT Authorizer, invoking a Go 1.22 Lambda with X-Ray active tracing and least-privilege IAM access to Amazon DynamoDB.
- **Containerized Service (`/charge`):** High-throughput PCI-DSS tokenized payment service running Go on Amazon ECS Fargate (multi-stage Distroless, non-root UID 65532, read-only root filesystem), isolated in private subnets behind an internal Network Load Balancer (NLB) connected via API Gateway VPC Link.
- **Data & Secrets Security:** Customer-managed AWS KMS keys encrypt DynamoDB tables (with Continuous PITR enabled), AWS Secrets Manager credentials, and AWS Backup vaults.
- **Continuous Compliance & Disaster Recovery:** Multi-AZ high availability with cross-framework IaC orchestration (AWS CDK + Terraform bridged via AWS SSM Parameter Store), daily automated encrypted backups, and AWS Config Conformance Packs for HIPAA/PCI auditing.

---

## Directory Structure

```text
.
├── .github/
│   ├── CODEOWNERS                  # 5-member team domain ownership mapping
│   └── workflows/
│       └── security-pipeline.yml   # Multi-stage DevSecOps CI/CD workflow
├── bin/
│   └── medpay-vault.ts             # CDK app root with cdk-nag AwsSolutionsChecks
├── lib/
│   ├── base-stack.ts               # Multi-AZ VPC, Flow Logs, KMS Key, DynamoDB Table
│   ├── serverless-stack.ts         # Cognito User Pool, WAFv2, API Gateway, Go Lambda
│   ├── container-stack.ts          # ECR, ECS Fargate, NLB, VPC Link, Secrets Manager
│   └── observability-stack.ts      # CloudWatch Dashboard & GuardDuty Runtime Monitoring
├── terraform/
│   ├── main.tf                     # KMS-encrypted AWS Backup Vault & AWS Config Conformance Pack
│   ├── variables.tf                # Region definitions (primary & DR)
│   └── outputs.tf                  # Backup Vault ARN & Conformance Pack outputs
├── src/
│   ├── go.mod                      # Go module definition
│   ├── lambda-functions/records/   # Serverless patient records handler + unit tests
│   └── docker-services/charge/     # Hardened Distroless payment microservice + Dockerfile
├── scripts/
│   └── test-api-security.sh        # Automated API security verification script
├── docs/                           # Weeks 1–4 architecture, threat model, compliance deliverables
├── AWS_SERVICES.md                 # Complete catalog of all 18 AWS services and compliance roles
└── README.md
```

> **AWS Architecture Reference:** See [`AWS_SERVICES.md`](file:///home/robot/Documents/DevOps-DPEI/AWS_SERVICES.md) for the master catalog of all 18 AWS services used, their exact code locations in CDK & Terraform, and their regulatory compliance mappings.

---

## Local Verification Suite

Run the following commands to verify the build offline:

```bash
# 1. Run Go unit & security validation tests
cd src && go test -v ./... && cd ..

# 2. Install CDK dependencies, build Go Lambda binary, and synth with cdk-nag
npm install
npm run synth

# 3. Test Docker build of hardened distroless container
docker build -t medpay-charge-service:local -f src/docker-services/charge/Dockerfile src/

# 4. Run API security verification script (offline dry-run)
./scripts/test-api-security.sh
```
