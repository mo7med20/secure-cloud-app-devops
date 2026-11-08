# Week 4 Deliverable: Application Security Report & Incident Response Plan

**Project:** MedPay Vault — Secure Cloud Applications, DevOps & Compliance by Design
**Owner:** Member 5 (Cloud Architect)
**Scope:** AWS CDK stacks (`MedPayBaseStack`, `MedPayServerlessStack`, `MedPayContainerStack`, `MedPayObservabilityStack`), Terraform compliance module, GitHub Actions pipeline.

---

## Part 1: Executive Application Security Summary

MedPay Vault protects ePHI (HIPAA/GDPR) and payment flows (PCI-DSS) with defense-in-depth across four layers:

1. **Supply Chain & SDLC:** Automated `Gitleaks`, `Gosec`, `Trivy`, `cdk-nag`, and `Cosign` signing gates in GitHub Actions block vulnerable code before merge. The pipeline authenticates to AWS with short-lived OIDC credentials, with no long-lived access keys.
2. **Edge & Identity Perimeter:** AWS WAFv2 applies a rate limit (100 requests / 5 min / IP) plus the AWS managed SQLi and Common rule sets. Amazon Cognito enforces OIDC authorization-code flow, password policy (12+ chars), RBAC groups (`Doctors`, `Patients`) and an ABAC `department` attribute. API Gateway validates request parameters and bodies before any backend is invoked.
3. **Compute & Runtime Isolation:** The Records Lambda runs with a purpose-built least-privilege role. The Charge container runs as non-root (`65532`) on a read-only root filesystem and a distroless image, in private subnets with no public IP, behind an internal NLB and API Gateway VPC Link, and is monitored by GuardDuty Runtime Monitoring.
4. **Data & Compliance Governance:** DynamoDB, Secrets Manager, ECR and the backup vault are encrypted with customer-managed KMS keys with rotation enabled. DynamoDB has Point-in-Time Recovery, and AWS Backup takes daily snapshots. AWS Config conformance packs audit continuously.

---

## Part 2: IAM Least-Privilege Inventory

| Role | Used by | Permissions | Why broader than a single resource (if any) |
|---|---|---|---|
| `RecordsLambdaLeastPrivRole` | Records Go Lambda | `dynamodb:GetItem`, `dynamodb:Query` on the records table ARN only; AWS managed `AWSLambdaVPCAccessExecutionRole`; X-Ray write actions added by CDK for active tracing | VPC ENI actions and X-Ray `Put*` actions do not support resource-level restriction |
| Charge ECS **task role** | Charge container (application code) | X-Ray `PutTraceSegments`, `PutTelemetryRecords` only. No DynamoDB access, because the service does not use the table | X-Ray actions do not support resource-level restriction |
| Charge ECS **task execution role** (CDK-generated) | ECS agent (pull image, write logs, inject secrets) | ECR pull on the `medpay-charge-service` repo, `logs:CreateLogStream/PutLogEvents` on the container log group, `secretsmanager:GetSecretValue` on `PaymentGatewaySecret` only, `kms:Decrypt` for the secret's key | `ecr:GetAuthorizationToken` is account-level by design |
| `MedPayGitHubActionsPipelineRole` | GitHub Actions | Assumed via OIDC (`sts:AssumeRoleWithWebIdentity`); trust policy restricted to `repo:mo7med20/secure-cloud-app-devops:*`. No permissions policy is attached yet; it must be scoped to the deployment actions the pipeline needs | No static credentials stored in GitHub |
| `medpay-aws-backup-role` | AWS Backup | AWS managed `AWSBackupServiceRolePolicyForBackup`; trusted only by `backup.amazonaws.com` | Managed policy provided by AWS for the service |

**Note on the Records Lambda:** the function currently returns a static response (it makes no DynamoDB calls yet), so the DynamoDB statement is provisioned for the target design and is not yet exercised. Once the Lambda reads the table, `kms:Decrypt` and `kms:DescribeKey` on the table's customer-managed key (conditioned on `kms:ViaService = dynamodb.<region>.amazonaws.com`) must be added to the role, because the table is encrypted with a CMK.

**Design principles applied**
- Actions are listed explicitly (no `dynamodb:*`, no `Scan`, no write actions for the read-only Records API).
- Resources are scoped to specific ARNs. Every remaining `*` is documented in the table above and in the `cdk-nag` suppressions in `bin/medpay-vault.ts`.
- Roles are separated per workload. The Lambda, the container task, the ECS agent, the pipeline and the backup service never share a role.

---

## Part 3: Security Controls & Evidence

| Control | Implemented in | Evidence |
|---|---|---|
| Secure pipeline gates | `.github/workflows/security-pipeline.yml` | `docs/screenshots/week1-sast-sca-cosign-results.png` |
| Pipeline IAM role (OIDC) | AWS IAM | `docs/screenshots/week1-pipeline-iam-role.png` |
| Lambda least-privilege role | `lib/serverless-stack.ts` | `docs/screenshots/week2-lambda-iam-role.png` |
| WAF rate limit + SQLi/XSS | `lib/serverless-stack.ts` | `docs/screenshots/week2-waf-blocked-requests.png` |
| Cognito RBAC groups | `lib/serverless-stack.ts` | `docs/screenshots/week2-cognito-rbac-groups.png` |
| ECR scan on push | `lib/container-stack.ts` | `docs/screenshots/week3-ecr-scan-results.png` |
| Unified dashboard + alarms | `lib/observability-stack.ts` | `docs/screenshots/week3-cloudwatch-dashboard.png` |
| Distributed tracing | X-Ray (API Gateway, Lambda; the Charge service is not yet instrumented with the X-Ray SDK) | `docs/screenshots/week3-xray-service-map.png` |
| Backup & restore | `terraform/main.tf` | `docs/screenshots/week4-dr-resilience-test.png` |
| Continuous compliance | AWS Config conformance pack | `docs/screenshots/week4-config-conformance-pack.png` |

**Note on MFA:** The Cognito user pool is defined with MFA `REQUIRED` (OTP). For automated CLI testing only, the live-test runbook temporarily sets MFA to `OPTIONAL` to mint a test token. This is a test-only exception. The pool must be set back to `REQUIRED` (or redeployed with CDK) after testing and before any real use.

---

## Part 4: Detection Sources & Alarms

All alarms and the GuardDuty rule publish to the `SecurityAlertsTopic` SNS topic (email subscription is optional at deploy time with `-c alertEmail=<address>`).

| Signal | Source | Threshold | Indicates |
|---|---|---|---|
| `WafBlockSpikeAlarm` | WAFv2 `BlockedRequests` | > 50 per 5 min | Scanning, injection attempts, flooding |
| `Api5xxAlarm` | API Gateway 5XX | > 5 per 5 min | Backend failure or exploitation attempt |
| `RecordsLambdaErrorAlarm` | Lambda errors | >= 3 per 5 min | Application error, IAM/KMS denial |
| `EcsCpuHighAlarm` | ECS CPU | > 80% for 10 min | Abuse or cryptomining |
| `GuardDutyHighSeverityRule` | GuardDuty findings | severity >= 7 | Runtime threat on the ECS task |
| Config non-compliance | AWS Config conformance pack | rule evaluation | Drift from HIPAA/PCI baseline (PITR, encrypted volumes, root MFA) |

Forensic data sources: API Gateway access logs, container logs, VPC Flow Logs (all traffic), X-Ray traces, and WAF sampled requests.

---

## Part 5: Application Incident Response Plan (NIST SP 800-61 Aligned)

### Roles

| Role | Owner |
|---|---|
| Incident Commander / cloud architecture | Member 5 |
| Pipeline & supply chain | Member 1 |
| API, identity & WAF | Member 2 |
| Container & runtime | Member 3 |
| Compliance, backup & regulatory notification | Member 4 |

### Severity levels

| Level | Definition | Example | Target response |
|---|---|---|---|
| SEV-1 | Confirmed or likely exposure of ePHI or cardholder data | Compromised credentials reading records | Immediate |
| SEV-2 | Active attack with no confirmed data impact | Sustained injection attempts, GuardDuty HIGH finding | Within 1 hour |
| SEV-3 | Suspicious activity or control drift | Single alarm, Config non-compliance | Within 1 business day |

### Phase 1 — Detection & Analysis
1. An alarm, a GuardDuty finding, or a Config non-compliance event reaches the SNS topic.
2. The Incident Commander opens the CloudWatch dashboard `MedPay-DevSecOps-Unified-Dashboard` and checks which layer is affected (edge, serverless, container).
3. Confirm the scope using logs and traces (Logs Insights on the API access log group, X-Ray traces for the failing path, WAF sampled requests) and assign a severity.

### Phase 2 — Containment (playbooks)

**A. Malicious client / IP (edge)**
- Check WAF sampled requests to identify the source IP or pattern.
- Block the source by adding an IP set rule with action `Block` at a priority above the managed rule groups in `MedPayApiWafAcl`, via the WAF console or IaC change.
- If the attack is volumetric, confirm the rate-based rule (100 / 5 min / IP) is blocking and lower the limit if needed.

**B. Compromised Cognito user**
- Disable the user and invalidate sessions:
  ```bash
  aws cognito-idp admin-disable-user --user-pool-id "$USER_POOL_ID" --username "<user>"
  aws cognito-idp admin-user-global-sign-out --user-pool-id "$USER_POOL_ID" --username "<user>"
  ```

**C. Compromised container task (Charge service)**
- Revoke the task role's existing sessions by attaching a deny policy conditioned on token issue time, then stop the task so ECS replaces it:
  ```bash
  aws iam put-role-policy --role-name <ChargeTaskRole> --policy-name RevokeOlderSessions \
    --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Deny","Action":"*","Resource":"*","Condition":{"DateLessThan":{"aws:TokenIssueTime":"<NOW-UTC-ISO8601>"}}}]}'
  aws ecs stop-task --cluster <cluster> --task <task-id> --reason "security incident"
  ```
- To fully isolate the service while investigating, scale it to zero (`aws ecs update-service --desired-count 0`). The security group already allows only port 8080 from the VPC and egress on 443.
- Preserve evidence first: export the container log group and note the GuardDuty finding ID.

**D. Compromised secret (`PaymentGatewaySecret`)**
- Generate and store a new value, then force new tasks so they pick it up (secrets are injected at task start):
  ```bash
  NEW=$(aws secretsmanager get-random-password --password-length 40 --exclude-punctuation --query RandomPassword --output text)
  aws secretsmanager put-secret-value --secret-id medpay/production/payment-gateway-key \
    --secret-string "{\"provider\":\"stripe-pci-vault\",\"apiKey\":\"$NEW\"}"
  aws ecs update-service --cluster <cluster> --service <service> --force-new-deployment
  ```
- Rotate the real key at the payment provider as well.

**E. Compromised pipeline / supply chain**
- Remove or tighten the trust policy of `MedPayGitHubActionsPipelineRole`, rotate any repository secrets, and review recent workflow runs and the signed-image (`Cosign`) history.

### Phase 3 — Eradication & Recovery
1. Fix the root cause in Git through a pull request, and require green `Gitleaks`, `Gosec`, `Trivy`, `cdk-nag` checks.
2. Rebuild and push the container with a **new image tag** (the ECR repository is immutable), then redeploy with CDK (`-c imageTag=<tag>`). Redeploy the Lambda through CDK.
3. If data integrity was affected, restore into a **new table** (never over the original) and validate before switching:
   - *Point-in-Time Recovery:* continuous backups, restorable to any second within the PITR window.
   - *AWS Backup:* daily snapshots from `medpay-compliance-backup-vault`, retained 35 days.
4. Restore normal settings (for example Cognito MFA `REQUIRED`, desired task count) and confirm alarms return to `OK`.

### Phase 4 — Post-Incident Activity
1. Hold a blameless review within 5 business days: timeline, detection gap, containment time.
2. Export logs and X-Ray traces for the incident window and store them with the incident record.
3. Update `docs/week1-threat-model.md` and add or tighten controls (WAF rules, alarm thresholds, IAM scope).
4. **Regulatory notification (led by Member 4)** if ePHI or cardholder data was exposed:
   - **GDPR:** notify the supervisory authority within 72 hours of becoming aware (Art. 33).
   - **HIPAA:** notify affected individuals without unreasonable delay and no later than 60 days after discovery (Breach Notification Rule).
   - **PCI-DSS:** notify the acquiring bank / card brands as required by their rules.

---

## Part 6: Known Limitations & Roadmap

| Gap | Current mitigation | Planned improvement |
|---|---|---|
| Secret rotation is not automated (`AwsSolutions-SMG4` suppressed) | Manual rotation playbook (Part 5, D) | Secrets Manager rotation Lambda |
| No pre-provisioned WAF IP blocklist | Block rule added on demand during an incident | Empty IP set + block rule defined in CDK |
| Cognito Advanced Security (Plus plan) not enabled | WAF + required MFA | Enable Plus plan in production |
| `cdk-nag` suppressions for IAM wildcards (ENI, X-Ray, ECR token) | Documented in Part 2 | Re-review on every IAM change |
| Single NAT gateway (cost-optimized capstone) | Two AZs for compute | One NAT gateway per AZ in production |
| Capstone uses `RemovalPolicy.DESTROY` | Enables zero-cost teardown | Switch to `RETAIN` for production data stores |
| Records Lambda returns a static response (no DynamoDB calls yet) | DynamoDB permissions are provisioned but unused | Read from the table and add `kms:Decrypt` on the CMK (see Part 2) |
| Charge service not instrumented with the X-Ray SDK, and deployed with 0 tasks in the demo (no image pushed) | API Gateway and Lambda appear in the X-Ray service map; Charge widgets are empty | Add the X-Ray SDK to the Go service, push the image, run 2 tasks |
| GuardDuty Runtime Monitoring was not enabled in the demo account (service subscription missing) | Detector is created only when `enableGuardDuty` is not `false`; the alert rule is deployed regardless | Enable GuardDuty in the account before deploying |
| Pipeline role has a trust policy but no permissions policy attached | Trust is restricted to this repository | Attach a policy scoped to the deployment actions the pipeline needs |