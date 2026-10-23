# Week 4 Deliverable: Final Capstone Presentation Outline & Lessons Learned

## Part 1: 10-Slide Capstone Presentation Structure
- **Slide 1:** Title & Team Roles — *MedPay Vault: Secure Healthcare & Billing API Engine (5-Member DevSecOps Squad)*
- **Slide 2:** Problem Statement — *Securing ePHI (HIPAA/GDPR) and Payment Flows (PCI-DSS) by Design*
- **Slide 3:** Week 1 — *Secure SDLC & GitHub Actions DevSecOps Pipeline (`Gitleaks`, `Gosec`, `Trivy`, `cdk-nag`, `Cosign`)*
- **Slide 4:** Week 1 — *STRIDE Threat Model & Shift-Left Security Results*
- **Slide 5:** Week 2 — *Serverless Security Architecture (Cognito OIDC/RBAC/ABAC, API Gateway Validation, WAF)*
- **Slide 6:** Week 2 — *Live API Penetration & Injection Testing Results*
- **Slide 7:** Week 3 — *Hardened Distroless Go Containers, ECR Scanning, Secrets Injection & GuardDuty Runtime Security*
- **Slide 8:** Week 3 — *Unified Observability (CloudWatch Dashboard & AWS X-Ray Service Map)*
- **Slide 9:** Week 4 — *GDPR/HIPAA/PCI-DSS Compliance Matrix, AWS Config Conformance Packs & AWS Backup DR Test*
- **Slide 10:** Key Takeaways & Lessons Learned

## Part 2: Lessons Learned
1. **Shift-Left IaC Scanning Prevents Cloud Rework:** Running `cdk-nag` and `trivy` during `npx cdk synth` caught overly permissive IAM policies and unencrypted log groups locally before a single resource was deployed to AWS.
2. **Distroless Containers Eliminate Entire CVE Classes:** Switching the Go microservice runtime from `alpine` to `gcr.io/distroless/static-debian12:nonroot` reduced OS package vulnerabilities to zero and removed shell-based exploit vectors.
3. **Hybrid IaC Interoperability (CDK + Terraform):** Bridging AWS CDK and Terraform via AWS SSM Parameter Store (`/medpay/db/table-arn`) allowed team members to work in parallel across both frameworks without state lock conflicts.
