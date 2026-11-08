# MedPay Vault: Secure Cloud Applications, DevOps & Compliance by Design
**5-Member Full-Stack Graduation Capstone Project (AWS CDK + Terraform + Go + CloudFront + GitHub Actions)**

### 👥 Engineering Team & Project Ownership
* **Mohamed Sameh Saeed** — *Member 1: DevSecOps & Pipeline Lead (CI/CD, SAST/DAST, Secrets)*
* **Asmaa Nasr Mohamed** — *Member 2: Serverless & Identity Engineer (Cognito Auth, WAF, API Gateway)*
* **Youssef Usama Mohamed** — *Member 3: Container Security Lead (Docker Hardening, Distroless, ECR, ECS)*
* **George Nasser Sife** — *Member 4: SRE & Compliance Lead (STRIDE Threat Model, AWS Backup DR, AWS Config)*
* **Yousef Hosseny Mohammad** — *Member 5: Cloud Architect & Integration Lead (VPC, NLB, Observability)*

> 🌐 **Live AWS Cloud Application:** Deployed live on AWS EC2 at **`http://32.195.85.221/`**!
> 
> 📋 **Team Task & Ownership Matrix:** Detailed task assignments, weekly sprint deliverables, and role ownership across all 5 members are documented in [`docs/team-task-assignment-matrix.md`](docs/team-task-assignment-matrix.md).
>
> 🚀 **Live AWS Deployment Runbook:** Step-by-step instructions for deploying all stacks, running live security penetration tests, and capturing required grading screenshots are in [`docs/part2-live-aws-runbook.md`](docs/part2-live-aws-runbook.md).

## Instructor Grading & Deliverable Matrix

| Syllabus Week | Required Deliverable | Repository File / Evidence Location | Owner |
| :--- | :--- | :--- | :--- |
| **Week 1: Secure SDLC & CI/CD Security** | **1. Secure Pipeline Architecture** | [`docs/week1-pipeline-architecture.md`](docs/week1-pipeline-architecture.md) & [`.github/workflows/security-pipeline.yml`](.github/workflows/security-pipeline.yml) | Member 1 |
| | **2. Threat Model (STRIDE)** | [`docs/week1-threat-model.md`](docs/week1-threat-model.md) | Member 4 |
| | **3. Secure Coding Checklist** | [`docs/week1-secure-coding-checklist.md`](docs/week1-secure-coding-checklist.md) | Member 4 |
| | **4. SAST/DAST/SCA Results** | `docs/screenshots/week1-sast-sca-cosign-results.png` & `week4-owasp-zap-dast.png` | Member 1 |
| | **5. Secrets Management Plan** | [`docs/week1-secrets-management-plan.md`](docs/week1-secrets-management-plan.md) | Member 1 |
| **Week 2: API, Identity & Serverless** | **6. Serverless API Deployment** | [`lib/serverless-stack.ts`](lib/serverless-stack.ts) & [`src/lambda-functions/records/main.go`](src/lambda-functions/records/main.go) | Member 2 |
| | **7. Cognito Auth Flow (OAuth/OIDC + RBAC/ABAC)** | [`docs/week2-cognito-auth-flow.md`](docs/week2-cognito-auth-flow.md) & `docs/screenshots/week2-cognito-rbac-groups.png` | Member 2 |
| | **8. API Security Test Report** | [`docs/week2-api-security-test-report.md`](docs/week2-api-security-test-report.md), [`scripts/test-api-security.sh`](scripts/test-api-security.sh) & [`docs/screenshots/week2-api-test-output.png`](docs/screenshots/week2-api-test-output.png) | Member 2 |
| | **9. WAF Rules (Rate Limit + SQLi/XSS)** | [`lib/serverless-stack.ts`](lib/serverless-stack.ts) & [`docs/screenshots/week2-waf-blocked-requests.png`](docs/screenshots/week2-waf-blocked-requests.png) | Member 2 |
| | **10. IAM Least-Privilege Roles** | [`lib/serverless-stack.ts`](lib/serverless-stack.ts) (`RecordsLambdaLeastPrivRole`), [`docs/screenshots/week1-pipeline-iam-role.png`](docs/screenshots/week1-pipeline-iam-role.png), [`docs/screenshots/week2-lambda-iam-role.png`](docs/screenshots/week2-lambda-iam-role.png) & [📄 `docs/reports/Week2-IAM Least-Privilege Roles.pdf`](docs/reports/Week2-IAM%20Least-Privilege%20Roles.pdf) | Member 5 |
| **Week 3: Containers & Microservices** | **11. Secure Container Pipeline** | [`.github/workflows/security-pipeline.yml`](.github/workflows/security-pipeline.yml) & [`src/docker-services/charge/Dockerfile`](src/docker-services/charge/Dockerfile) | Member 3 |
| | **12. ECR Scan Results** | `docs/screenshots/week3-ecr-scan-results.png` | Member 3 |
| | **13. ECS/EKS Security Controls** | [`docs/week3-ecs-security-controls.md`](docs/week3-ecs-security-controls.md) & [`lib/container-stack.ts`](lib/container-stack.ts) | Member 3 |
| | **14. Microservice Architecture** | [`lib/base-stack.ts`](lib/base-stack.ts) & [`lib/container-stack.ts`](lib/container-stack.ts) | Member 5 |
| | **15. Monitoring Dashboard (X-Ray/CloudWatch)** | [`lib/observability-stack.ts`](lib/observability-stack.ts), [`docs/screenshots/week3-cloudwatch-dashboard.png`](docs/screenshots/week3-cloudwatch-dashboard.png), [`docs/screenshots/week3-cloudwatch-alarms.png`](docs/screenshots/week3-cloudwatch-alarms.png), [`docs/screenshots/week3-xray-service-map.png`](docs/screenshots/week3-xray-service-map.png) & [📄 `docs/reports/Week 3 Monitoring Dashboard (X-Ray & CloudWatch).pdf`](docs/reports/Week%203%20Monitoring%20Dashboard%20(X-Ray%20&%20CloudWatch).pdf) | Member 5 |
| **Week 4: Compliance, Resilience & Ops** | **16. Compliance Control Matrix (GDPR/HIPAA/PCI)** | [`docs/week4-compliance-control-matrix.md`](docs/week4-compliance-control-matrix.md) | Member 4 |
| | **17. Backup/DR Plan (Multi-AZ + AWS Backup)** | [`docs/week4-backup-dr-plan.md`](docs/week4-backup-dr-plan.md) & [`terraform/main.tf`](terraform/main.tf) | Member 4 |
| | **18. Resilience Test (Backup & Restore)** | `docs/screenshots/week4-dr-resilience-test.png` | Member 4 |
| | **19. App Security Report & Incident Response** | [`docs/week4-incident-response-and-security-report.md`](docs/week4-incident-response-and-security-report.md) | Member 5 |
| | **20. Final Capstone Presentation & Lessons Learned** | [`docs/week4-capstone-presentation-and-lessons-learned.md`](docs/week4-capstone-presentation-and-lessons-learned.md) | All 5 |
| **Full-Stack Bonus** | **Interactive Web Portal & Attack Simulator** | [`src/frontend/`](src/frontend/) & [`lib/frontend-stack.ts`](lib/frontend-stack.ts) (S3 + CloudFront CDN + HTTPS) | All 5 |
