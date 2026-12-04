# MedPay Vault: Comprehensive Team Task Assignment Matrix
**Project 5:** Secure Cloud Applications, DevOps & Compliance by Design
**Execution:** 4-Week Syllabus mapped to 5 Team Members

### 👥 Engineering Team Roster
1. **Mohamed Sameh Saeed** — *Member 1: DevSecOps & Pipeline Lead*
2. **Asmaa Nasr Mohamed** — *Member 2: Serverless & Identity Engineer*
3. **Youssef Usama Mohamed** — *Member 3: Container Security Lead*
4. **George Nasser Sife** — *Member 4: SRE & Compliance Lead*
5. **Yousef Hosseny Mohammad** — *Member 5: Cloud Architect & Integration Lead*

---

## 👤 Mohamed Sameh Saeed (Member 1: DevSecOps & Pipeline Lead)
**Primary Focus:** CI/CD pipelines, automated security scanning, and artifact signing.

### Week 1: Secure SDLC & CI/CD Security
- [x] **Task:** Initialize the GitHub repository and configure branch protection rules (`main` branch requires PR approvals).
- [x] **Task:** Build the CI/CD pipeline using GitHub Actions (`.github/workflows/security-pipeline.yml`).
- [x] **Task:** Integrate `Gitleaks` for secrets scanning on every commit.
- [x] **Task:** Integrate `Gosec` (SAST) and `Trivy` (SCA) to scan source code and dependencies.
- [x] **Task:** Set up OIDC trust between GitHub Actions and AWS for keyless deployments.
- [x] **Deliverable:** Write the **Secrets Management Plan** (`docs/week1-secrets-management-plan.md`).
- [x] **Deliverable:** Produce the **Secure Pipeline Architecture** diagram (`docs/week1-pipeline-architecture.md`).

### Week 2: API, Identity & Serverless Security
- [x] **Task:** Ensure the pipeline successfully deploys Member 2's `MedPayServerlessStack`.
- [x] **Task:** Review Pull Requests for the Go Lambda function to ensure compliance with the secure coding checklist.

### Week 3: Container & Microservices Security
- [x] **Task:** Expand the CI/CD pipeline to include the Docker build phase.
- [x] **Task:** Integrate `Trivy` to scan the built container image for OS/library vulnerabilities before pushing to ECR.
- [x] **Task:** Integrate `Cosign` to cryptographically sign the container artifact.

### Week 4: Compliance, Resilience & Operations
- [x] **Task:** Add and execute the **OWASP ZAP** Baseline Action (DAST) against the live API Gateway endpoint.
- [x] **Deliverable:** Capture final **SAST/DAST/SCA Results** evidence for grading (`docs/week1-scan-results-and-remediation-2026-11-09.md`, `evidence/week1/`, `evidence/screenshots/api security test.JPG`).
- [x] **Deliverable:** Contribute to the Final Capstone Presentation (`docs/week4-capstone-presentation-and-lessons-learned.md`).

---

## 👤 Asmaa Nasr Mohamed (Member 2: Serverless & Identity Engineer)
**Primary Focus:** API Gateway, AWS Lambda, Cognito authentication, and Web Application Firewall (WAF).

### Week 1: Secure SDLC & CI/CD Security
- [x] **Task:** Setup local Go workspace and initialize `src/go.mod`.
- [x] **Task:** Draft the initial Go Lambda handler (`src/lambda-functions/records/main.go`) and write offline unit tests.

### Week 2: API, Identity & Serverless Security
- [x] **Task:** Build the serverless API using API Gateway and AWS Lambda (`lib/serverless-stack.ts`).
- [x] **Task:** Configure Amazon Cognito for OAuth/OIDC authentication with RBAC/ABAC user groups.
- [x] **Task:** Implement API Gateway Input Validation models.
- [x] **Task:** Implement AWS WAF rules (Rate Limiting, SQLi, and XSS blocking).
- [x] **Deliverable:** Document the **Cognito Auth Flow** (`docs/week2-cognito-auth-flow.md`).
- [x] **Deliverable:** Execute live security tests (SQLi, auth bypass) and produce the **API Security Test Report** (`docs/week2-api-security-test-report.md`, `scripts/test-api-security.sh`).

### Week 3: Container & Microservices Security
- [x] **Task:** Update API Gateway to route POST `/charge` traffic to Member 3's Internal NLB via VPC Link.
- [x] **Task:** Ensure Cognito JWT Authorizer protects the new `/charge` route.

### Week 4: Compliance, Resilience & Operations
- [x] **Task:** Verify WAF rate limiting and API Gateway behavior during the disaster recovery failover test.
- [x] **Deliverable:** Contribute Serverless/WAF slides to the Final Capstone Presentation.

---

## 👤 Youssef Usama Mohamed (Member 3: Container Security Lead)
**Primary Focus:** Docker hardening, Amazon ECR, ECS Fargate, and Runtime Secrets.

### Week 1: Secure SDLC & CI/CD Security
- [x] **Task:** Draft the multi-stage, non-root `Dockerfile` for the Go microservice using a distroless base image (`src/docker-services/charge/Dockerfile`).

### Week 2: API, Identity & Serverless Security
- [x] **Task:** Develop the Go microservice code (`src/docker-services/charge/main.go`) with strict payload limits and timeout protections.

### Week 3: Container & Microservices Security
- [x] **Task:** Deploy Amazon ECR and enable `imageScanOnPush: true` (`lib/container-stack.ts`).
- [x] **Task:** Deploy AWS ECS Fargate tasks using the hardened container image.
- [x] **Task:** Configure AWS Secrets Manager and inject the `PAYMENT_GATEWAY_SECRET` into the container at runtime.
- [x] **Deliverable:** Document the **ECS/EKS Security Controls** (`docs/week3-ecs-security-controls.md`, `docs/week3-container-controls-audit.md`).
- [x] **Deliverable:** Capture and submit the **ECR Scan Results** showing zero vulnerabilities (`evidence/week3/trivy-image.txt`, `evidence/screenshots/image.JPG`, `evidence/screenshots/week3-ecr-scan-results.png`).

### Week 4: Compliance, Resilience & Operations
- [x] **Task:** Assist Member 4 by documenting how the container's distroless architecture meets PCI-DSS runtime requirements.
- [x] **Deliverable:** Contribute Container/ECS slides to the Final Capstone Presentation.

---

## 👤 George Nasser Sife (Member 4: SRE & Compliance Lead)
**Primary Focus:** Threat modeling, DR/Backups, AWS Config, and Framework Mapping (HIPAA/PCI-DSS/GDPR).

### Week 1: Secure SDLC & CI/CD Security
- [x] **Deliverable:** Write the **Threat Model** using the STRIDE framework (`docs/week1-threat-model.md`).
- [x] **Deliverable:** Create the **Secure Coding Checklist** for PR approvals (`docs/week1-secure-coding-checklist.md`).

### Week 2: API, Identity & Serverless Security
- [x] **Task:** Audit Member 2's WAF configuration and API Gateway setups to ensure they map to the Threat Model mitigations.

### Week 3: Container & Microservices Security
- [x] **Task:** Audit Member 3's ECS Security Groups to verify strict network isolation (no public IP, limited ingress).

### Week 4: Compliance, Resilience & Operations
- [x] **Task:** Write the Terraform module (`terraform/main.tf`) to configure AWS Backup vaults, daily backup plans, and AWS Config.
- [x] **Task:** Deploy AWS Config Conformance Packs for HIPAA/PCI-DSS.
- [x] **Deliverable:** Document and verify the **Resilience & Multi-AZ Deployment** (`docs/week4-backup-dr-plan.md`, `terraform/main.tf`, `evidence/screenshots/cloud formation.JPG`).
- [x] **Deliverable:** Create the **Backup/DR Plan** (`docs/week4-backup-dr-plan.md`).
- [x] **Deliverable:** Map all technical controls to create the **Compliance Control Matrix** (`docs/week4-compliance-control-matrix.md`).

---

## 👤 Yousef Hosseny Mohammad (Member 5: Cloud Architect & Integration Lead)
**Primary Focus:** VPC Networking, IAM Least Privilege, Observability (X-Ray/CloudWatch), and Project Compilation.

### Week 1: Secure SDLC & CI/CD Security
- [x] **Task:** Bootstrap the AWS CDK environment (`bin/medpay-vault.ts`).
- [x] **Task:** Deploy `MedPayBaseStack` containing the Multi-AZ VPC, Private/Public Subnets, and KMS-encrypted DynamoDB table.
- [x] **Task:** Provision IAM roles for pipelines (working with M1).

### Week 2: API, Identity & Serverless Security
- [x] **Task:** Define and enforce strictly scoped execution policies for the Lambda functions (`dynamodb:GetItem`, `dynamodb:Query` only).
- [x] **Deliverable:** Document the **IAM Least-Privilege Roles** (`lib/serverless-stack.ts`, `evidence/screenshots/week2-lambda-iam-role.png` and `evidence/reports/Week2-IAM Least-Privilege Roles.pdf`).

### Week 3: Container & Microservices Security
- [x] **Task:** Configure the Internal Network Load Balancer (NLB) and VPC Link to bridge API Gateway to ECS Fargate.
- [x] **Task:** Enable AWS X-Ray distributed tracing on API Gateway, Lambda, and ECS Fargate.
- [x] **Task:** Deploy the unified Amazon CloudWatch dashboard monitoring API metrics, compute usage, and WAF blocks (`lib/observability-stack.ts`).
- [x] **Deliverable:** Produce the **Microservice Architecture** documentation.
- [x] **Deliverable:** Capture screenshots of the **Monitoring Dashboard** (`evidence/screenshots/week3-cloudwatch-dashboard.png`, `evidence/screenshots/week3-xray-service-map.png` and `evidence/reports/Week 3 Monitoring Dashboard (X-Ray & CloudWatch).pdf`).

### Week 4: Compliance, Resilience & Operations
- [x] **Task:** Ensure Amazon GuardDuty Runtime Monitoring is active and capturing container findings (`lib/observability-stack.ts`).
- [x] **Deliverable:** Write the **App Security Report** outlining incident response procedures (`docs/week4-incident-response-and-security-report.md`).
- [x] **Deliverable:** Compile the **Lessons Learned** and ensure the **Final Capstone Presentation** is ready for submission (`docs/week4-capstone-presentation-and-lessons-learned.md`).
- [x] **Task:** Document `npx cdk destroy --all` and `terraform destroy` post-grading teardown procedure (`docs/part2-live-aws-runbook.md`) to eliminate AWS costs.
