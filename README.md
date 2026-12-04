# MedPay Vault: Secure Cloud Applications, DevOps & Compliance by Design
**5-Member Full-Stack Graduation Capstone Project (AWS CDK + Terraform + Go + CloudFront + GitHub Actions)**

### 👥 Engineering Team & Project Ownership
* **Mohamed Sameh Saeed** — *Member 1: DevSecOps & Pipeline Lead (CI/CD, SAST/DAST, Secrets)*
* **Asmaa Nasr Mohamed** — *Member 2: Serverless & Identity Engineer (Cognito Auth, WAF, API Gateway)*
* **Youssef Usama Mohamed** — *Member 3: Container Security Lead (Docker Hardening, Distroless, ECR, ECS)*
* **George Nasser Sife** — *Member 4: SRE & Compliance Lead (STRIDE Threat Model, AWS Backup DR, AWS Config)*
* **Yousef Hosseny Mohammad** — *Member 5: Cloud Architect & Integration Lead (VPC, NLB, Observability)*

> 🌐 **Live Cloud Architecture & FinOps Hygiene:** Full HTTPS deployment (CloudFront + WAFv2 + API Gateway + ECS Fargate) was verified and documented with live evidence captures below, then cleanly torn down post-verification (`terraform destroy` -> `cdk destroy`) to maintain $0 idle cloud cost.
> 
> 📋 **Team Task & Ownership Matrix:** Detailed task assignments, weekly sprint deliverables, and role ownership across all 5 members are documented in [`docs/team-task-assignment-matrix.md`](docs/team-task-assignment-matrix.md).
>
> 🚀 **Live AWS Deployment Runbook:** Step-by-step instructions for deploying all stacks, running live security penetration tests, and capturing required grading screenshots are in [`docs/part2-live-aws-runbook.md`](docs/part2-live-aws-runbook.md).

## 📊 Project Architecture & DevSecOps Infographic

![MedPay Vault: Secure Healthcare & Billing API Engine Infographic](evidence/screenshots/medpay-vault-infographic.jpg)

## Instructor Grading & Deliverable Matrix

| Syllabus Week | Required Deliverable | Repository File / Evidence Location | Owner |
| :--- | :--- | :--- | :--- |
| **Week 1: Secure SDLC & CI/CD Security** | **1. Secure Pipeline Architecture** | [`docs/week1-pipeline-architecture.md`](docs/week1-pipeline-architecture.md) & [`.github/workflows/security-pipeline.yml`](.github/workflows/security-pipeline.yml) | Member 1 |
| | **2. Threat Model (STRIDE)** | [`docs/week1-threat-model.md`](docs/week1-threat-model.md) | Member 4 |
| | **3. Secure Coding Checklist** | [`docs/week1-secure-coding-checklist.md`](docs/week1-secure-coding-checklist.md) | Member 4 |
| | **4. SAST/DAST/SCA Results** | [`docs/week1-scan-results-and-remediation-2026-11-09.md`](docs/week1-scan-results-and-remediation-2026-11-09.md), [`evidence/week1/gitleaks-git.txt`](evidence/week1/gitleaks-git.txt), [`evidence/week1/trivy-fs.txt`](evidence/week1/trivy-fs.txt), [`evidence/screenshots/week1-sast-sca-cosign-results.png`](evidence/screenshots/week1-sast-sca-cosign-results.png) & [`evidence/screenshots/api security test.JPG`](evidence/screenshots/api%20security%20test.JPG) | Member 1 |
| | **5. Secrets Management Plan** | [`docs/week1-secrets-management-plan.md`](docs/week1-secrets-management-plan.md) | Member 1 |
| **Week 2: API, Identity & Serverless** | **6. Serverless API Deployment** | [`lib/serverless-stack.ts`](lib/serverless-stack.ts), [`src/lambda-functions/records/main.go`](src/lambda-functions/records/main.go) & [`evidence/screenshots/api gateway.JPG`](evidence/screenshots/api%20gateway.JPG) | Member 2 |
| | **7. Cognito Auth Flow (OAuth/OIDC + RBAC/ABAC)** | [`docs/week2-cognito-auth-flow.md`](docs/week2-cognito-auth-flow.md) & [`evidence/screenshots/week2-cognito-rbac-groups.png`](evidence/screenshots/week2-cognito-rbac-groups.png) | Member 2 |
| | **8. API Security Test Report** | [`docs/week2-api-security-test-report.md`](docs/week2-api-security-test-report.md), [`scripts/test-api-security.sh`](scripts/test-api-security.sh) & [`evidence/screenshots/week2-api-test-output.png`](evidence/screenshots/week2-api-test-output.png) | Member 2 |
| | **9. WAF Rules (Rate Limit + SQLi/XSS)** | [`lib/serverless-stack.ts`](lib/serverless-stack.ts) & [`evidence/screenshots/week2-waf-blocked-requests.png`](evidence/screenshots/week2-waf-blocked-requests.png) | Member 2 |
| | **10. IAM Least-Privilege Roles** | [`lib/serverless-stack.ts`](lib/serverless-stack.ts) (`RecordsLambdaLeastPrivRole`), [`evidence/screenshots/week1-pipeline-iam-role.png`](evidence/screenshots/week1-pipeline-iam-role.png), [`evidence/screenshots/week2-lambda-iam-role.png`](evidence/screenshots/week2-lambda-iam-role.png) & [📄 `evidence/reports/Week2-IAM Least-Privilege Roles.pdf`](evidence/reports/Week2-IAM%20Least-Privilege%20Roles.pdf) | Member 5 |
| **Week 3: Containers & Microservices** | **11. Secure Container Pipeline** | [`.github/workflows/security-pipeline.yml`](.github/workflows/security-pipeline.yml), [`src/docker-services/charge/Dockerfile`](src/docker-services/charge/Dockerfile) & [`evidence/week3/hardening-proof.png`](evidence/week3/hardening-proof.png) | Member 3 |
| | **12. ECR Scan Results** | [`evidence/week3/trivy-image.txt`](evidence/week3/trivy-image.txt), [`evidence/screenshots/week3-ecr-scan-results.png`](evidence/screenshots/week3-ecr-scan-results.png) & [`evidence/screenshots/image.JPG`](evidence/screenshots/image.JPG) | Member 3 |
| | **13. ECS/EKS Security Controls** | [`docs/week3-ecs-security-controls.md`](docs/week3-ecs-security-controls.md), [`docs/week3-container-controls-audit.md`](docs/week3-container-controls-audit.md), [`lib/container-stack.ts`](lib/container-stack.ts) & [`evidence/screenshots/ecs.JPG`](evidence/screenshots/ecs.JPG) | Member 3 |
| | **14. Microservice Architecture** | [`lib/base-stack.ts`](lib/base-stack.ts), [`lib/container-stack.ts`](lib/container-stack.ts) & [`evidence/screenshots/cloud formation.JPG`](evidence/screenshots/cloud%20formation.JPG) | Member 5 |
| | **15. Monitoring Dashboard (X-Ray/CloudWatch)** | [`lib/observability-stack.ts`](lib/observability-stack.ts), [`evidence/screenshots/week3-cloudwatch-dashboard.png`](evidence/screenshots/week3-cloudwatch-dashboard.png), [`evidence/screenshots/week3-cloudwatch-alarms.png`](evidence/screenshots/week3-cloudwatch-alarms.png), [`evidence/screenshots/week3-xray-service-map.png`](evidence/screenshots/week3-xray-service-map.png) & [📄 `evidence/reports/Week 3 Monitoring Dashboard (X-Ray & CloudWatch).pdf`](evidence/reports/Week%203%20Monitoring%20Dashboard%20%28X-Ray%20&%20CloudWatch%29.pdf) | Member 5 |
| **Week 4: Compliance, Resilience & Ops** | **16. Compliance Control Matrix (GDPR/HIPAA/PCI)** | [`docs/week4-compliance-control-matrix.md`](docs/week4-compliance-control-matrix.md) & [`docs/week3-container-controls-audit.md`](docs/week3-container-controls-audit.md) | Member 4 |
| | **17. Backup/DR Plan (Multi-AZ + AWS Backup)** | [`docs/week4-backup-dr-plan.md`](docs/week4-backup-dr-plan.md) & [`terraform/main.tf`](terraform/main.tf) | Member 4 |
| | **18. Resilience Test (Backup & Restore)** | [`docs/week4-backup-dr-plan.md`](docs/week4-backup-dr-plan.md), [`terraform/main.tf`](terraform/main.tf) & [`evidence/screenshots/cloud formation.JPG`](evidence/screenshots/cloud%20formation.JPG) | Member 4 |
| | **19. App Security Report & Incident Response** | [`docs/week4-incident-response-and-security-report.md`](docs/week4-incident-response-and-security-report.md) & [`docs/senior-devops-review.md`](docs/senior-devops-review.md) | Member 5 |
| | **20. Final Capstone Presentation & Lessons Learned** | [`docs/week4-capstone-presentation-and-lessons-learned.md`](docs/week4-capstone-presentation-and-lessons-learned.md) | All 5 |
| **Full-Stack Bonus** | **Interactive Web Portal & Attack Simulator** | [`src/frontend/`](src/frontend/), [`lib/frontend-stack.ts`](lib/frontend-stack.ts) & [`evidence/screenshots/fullstack-web-portal-dashboard.png`](evidence/screenshots/fullstack-web-portal-dashboard.png) (S3 + CloudFront CDN + HTTPS) | All 5 |
