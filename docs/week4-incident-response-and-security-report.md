# Week 4 Deliverable: Application Security Report & Incident Response Plan

## Part 1: Executive Application Security Summary
MedPay Vault implements defense-in-depth across four layers:
1. **Supply Chain & SDLC:** Automated `Gitleaks`, `Gosec`, `Trivy`, `cdk-nag`, and `Cosign` signing gates block vulnerable code before merge.
2. **Edge & Identity Perimeter:** AWS WAFv2 blocks SQLi, XSS, and volumetric floods (>100 req/5m), while Amazon Cognito enforces MFA and OIDC JWT authorization.
3. **Compute & Runtime Isolation:** Serverless functions use least-privilege IAM roles; containers run as non-root (`65532`) on read-only distroless filesystems monitored by Amazon GuardDuty.
4. **Data & Compliance Governance:** All persistent data is encrypted with rotating AWS KMS keys and audited continuously by AWS Config Conformance Packs.

## Part 2: Application Incident Response Plan (NIST SP 800-61 Aligned)
1. **Phase 1 — Detection & Alerting:** GuardDuty ECS Runtime findings, WAF spike metrics, and AWS Config non-compliance events trigger CloudWatch Alarms.
2. **Phase 2 — Containment:**
   - *Compromised API Client/IP:* Add offending CIDR to AWS WAF Blocklist.
   - *Compromised Container Task:* Isolate task via `ChargeContainerSecurityGroup` and revoke IAM Task Role session tokens.
   - *Compromised Secret:* Trigger immediate secret rotation in AWS Secrets Manager (`PaymentGatewaySecret`).
3. **Phase 3 — Eradication & Recovery:** Patch vulnerability in Git, verify green DevSecOps pipeline checks, redeploy immutable container/Lambda via CDK, and restore affected records from `medpay-compliance-backup-vault` if data integrity was impacted.
4. **Phase 4 — Post-Incident Activity:** Export CloudWatch Logs and X-Ray traces for forensic review and update `docs/week1-threat-model.md`.
