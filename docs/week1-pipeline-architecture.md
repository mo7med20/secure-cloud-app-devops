# Week 1 Deliverable: Secure CI/CD Pipeline Architecture

## 1. Pipeline Stages & Security Gates
1. **Developer Pre-Commit & PR Trigger:** Developers push feature branches (`feat/*`) and open Pull Requests against `main`. Branch protection blocks direct pushes.
2. **Stage 1 — Secrets Scanning (`Gitleaks`):** Scans full git history and commit diffs for API keys, private keys, and AWS credentials.
3. **Stage 2 — Static Application Security Testing (`Gosec` & `cdk-nag`):**
   - `gosec` inspects Go source code (`src/...`) for CWE security flaws, SQL injection, and unsafe HTTP timeouts.
   - `cdk-nag` (`AwsSolutionsChecks`) validates synthesized CloudFormation templates against AWS security best practices.
4. **Stage 3 — Software Composition Analysis (`Trivy`):** Scans `go.mod`, `package-lock.json`, and `terraform/` for vulnerable dependencies and IaC misconfigurations.
5. **Stage 4 — Container Hardening & Signing (`Docker`, `Trivy`, `Cosign`):** Builds the distroless non-root Go image, scans for OS/library CVEs, and cryptographically signs the image digest using Sigstore `cosign`.
6. **Stage 5 — Least-Privilege Deployment & DAST (`OWASP ZAP`):** Assumes short-lived AWS IAM OIDC role (`sts:AssumeRoleWithWebIdentity`) and executes OWASP ZAP baseline penetration tests against the deployed API Gateway endpoint.
