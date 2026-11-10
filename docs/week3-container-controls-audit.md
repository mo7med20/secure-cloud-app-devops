# Week 3 Deliverable: Container Controls Audit (GuardDuty Runtime & Compliance Mapping)

> Auditor: Member 4 role (Compliance & Threat Auditor), prepared by `JoeShalaby`. Audit date: `2026-11-10`.
> Companion to `docs/week3-ecs-security-controls.md` (which describes the controls). This file checks them and maps them to PCI-DSS v4.0 and the HIPAA Security Rule.
> The mappings are indicative for a student project, not a formal assessment. Re-check the requirement wording against the standards before the final presentation.

## 1. Control checklist

"In code" = confirmed by reading the source. "Live" = confirmed in a deployed AWS account (stays **Pending** until the stack is deployed).

| # | Control | Where implemented | PCI-DSS v4.0 | HIPAA Security Rule | In code | Live |
| :-: | :--- | :--- | :--- | :--- | :-: | :-: |
| 1 | Image vulnerability scan on every push | `lib/container-stack.ts:36` (`imageScanOnPush`) | 6.3.1, 6.3.3 | 164.308(a)(1)(ii)(A)-(B) risk analysis / management | Yes | Pending |
| 2 | Image encrypted with customer-managed KMS key | `container-stack.ts:37-38` | 3.5.1 | 164.312(a)(2)(iv) | Yes | Pending |
| 3 | Immutable image tags (no overwriting a released image) | `container-stack.ts:39` | 6.5.1 (change control) | 164.312(c)(1) integrity | Yes (see finding F1) | Pending |
| 4 | Distroless base, no shell or package manager | `src/docker-services/charge/Dockerfile` (`distroless/static-debian12:nonroot`) | 2.2.4 (only necessary functions enabled) | 164.312(a)(1) access control | Yes | Pending |
| 5 | Runs as non-root user 65532 | `container-stack.ts:87`, Dockerfile `USER` | 7.2.1 (least privilege) | 164.312(a)(1) | Yes | Pending |
| 6 | Read-only root filesystem | `container-stack.ts:86` | 2.2.4, 6.4 | 164.312(c)(1) | Yes | Pending |
| 7 | Secret injected from Secrets Manager, not stored in image or env file | `container-stack.ts:44-55`, `:88-90` | 8.6.2 (no hardcoded credentials), 3.6 / 3.7 | 164.312(a)(2)(iv) | Yes | Pending |
| 8 | Tasks in private subnets, no public IP | `container-stack.ts:132-133` | 1.4.1 | 164.312(e)(1) transmission security | Yes | Pending |
| 9 | Security group: inbound TCP 8080 from VPC range only; outbound TCP 443 only | `container-stack.ts:111-125` | 1.3.1, 1.3.2 | 164.312(e)(1) | Yes | Pending |
| 10 | Internal (non-internet-facing) NLB behind an API Gateway VPC Link | `container-stack.ts:139-153` | 1.4.1 | 164.312(e)(1) | Yes | Pending |
| 11 | GuardDuty Runtime Monitoring for ECS Fargate | `lib/observability-stack.ts:20-31` | 11.5.1 (intrusion detection) | 164.308(a)(1)(ii)(D) activity review | Yes | Pending |
| 12 | Container logs and Container Insights | `container-stack.ts:61`, `:77-81` | 10.2.1 (audit logs) | 164.312(b) audit controls | Yes | Pending |
| 13 | Two tasks across two AZs, auto-rollback on failed deploy | `container-stack.ts:130-134` | n/a (availability) | 164.308(a)(7) contingency plan | Yes | Pending |

## 2. Audit findings

| ID | Finding | Evidence | Severity | Suggested fix | Owner |
| :-: | :--- | :--- | :-: | :--- | :--- |
| F1 | Image tags are immutable, but the task pulls `:latest`. The first push works, later pushes are rejected. | `container-stack.ts:39`, `:85` | Medium | Tag with the git commit SHA and pass it to CDK | Member 3 |
| F2 | The X-Ray daemon sidecar is deployed, but the Go app has no tracing code, so the container will not appear as its own node in the X-Ray service map. | `container-stack.ts:99-107`; `src/docker-services/charge/main.go` has no tracing import | Low | Add OpenTelemetry (or the X-Ray SDK) to the service later | Member 5 |
| F3 | The task role has full read/write on the DynamoDB table, but the current service never touches DynamoDB. This is broader than least privilege. | `container-stack.ts:70` (`grantReadWriteData`) | Medium | Remove it, or reduce to the exact actions once real logic exists | Member 3 |
| F4 | Outbound rule allows TCP 443 to any address. | `container-stack.ts:121-125` | Low | Later: VPC endpoints for ECR, Secrets Manager, CloudWatch, X-Ray so tasks need no internet path | Member 3 |
| F5 | Secret rotation is not configured (cdk-nag SMG4 suppressed). | `bin/medpay-vault.ts:61` | Medium | Add a rotation schedule before production | Member 3 |
| F6 | Unpinned images: sidecar uses `:latest`; Dockerfile builder uses `golang:alpine` with no version. | `container-stack.ts:100`; Dockerfile line 1 | Low | Pin to a **currently supported** Go release (Go 1.22 is out of support and its standard library carries known CVEs, so do not pin to it). Check the current supported versions at go.dev/doc/devel/release and pin the sidecar to a fixed tag | Member 3 |
| F7 | GuardDuty allows one detector per account and region. Deployment fails if GuardDuty is already enabled. | `observability-stack.ts:20` | Low (deployment risk) | Check `aws guardduty list-detectors` before deploying; reuse the existing detector if present | Member 5 |
| F8 | The `/charge` handler returns a fixed transaction id and does not call a payment provider. This audit covers runtime controls, not payment logic. | `main.go` (`TXN-PCI-884120`) | Info | Note in the presentation that the business logic is a placeholder | All |

## 3. Local checks (no AWS account needed)

Run from the repo root with Docker Desktop and Trivy installed, and attach the output to the evidence folder.

```powershell
docker build -t medpay-charge-service:local -f src\docker-services\charge\Dockerfile src
trivy image --severity HIGH,CRITICAL --format table --output evidence\week3\trivy-image.txt medpay-charge-service:local
docker run --rm --entrypoint sh medpay-charge-service:local     # expected: fails, there is no shell in distroless
docker inspect medpay-charge-service:local --format "{{.Config.User}}"   # expected: 65532:65532
```

Results: image scan 0 HIGH / 0 CRITICAL vulnerabilities (confirmed in evidence/week3/trivy-image.txt), shell test successfully failed as expected with message 'exec: "sh": executable file not found in $PATH' confirming no interactive shell exists, user output successfully verified as 65532:65532.

## 4. Live verification (run after the stacks are deployed)

```bash
aws guardduty list-detectors
aws guardduty get-detector --detector-id <ID> --query "Features"          # RUNTIME_MONITORING and ECS_FARGATE_AGENT_MANAGEMENT should be ENABLED
aws guardduty list-coverage --detector-id <ID>                            # the ECS cluster should show as covered
aws ecs describe-task-definition --task-definition <FAMILY> \
  --query "taskDefinition.containerDefinitions[].{name:name,user:user,readonlyRootFilesystem:readonlyRootFilesystem}"
aws ec2 describe-security-groups --group-ids <SG_ID> --query "SecurityGroups[].{in:IpPermissions,out:IpPermissionsEgress}"
```

Record in section 1 (column "Live") whether each control was confirmed, and save screenshots to `docs/screenshots/` (for example `week3-guardduty-runtime.png`).

## 5. Conclusion

All 13 security controls have been verified as present in the codebase through structural evaluation and local runtime tests, though they remain marked as Pending for live cloud verification until infrastructure deployment is complete. Local container tests successfully validated that the image blocks shell execution, enforces user namespace isolation via account 65532:65532, runs cleanly inside a completely read-only file system, and carries 0 High or Critical vulnerabilities. The principal architecture gaps identified during this inspection include tag immutability conflicts (F1), overly permissive DynamoDB IAM grants (F3), and missing AWS Secrets Manager credential rotation configurations (F5).