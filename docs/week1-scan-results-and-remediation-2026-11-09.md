> Owner: Member 3 (scanning). Scan date: `2026-11-9`. Version scanned: `5b0c4f3`

## 1. Summary of results

| Check | Tool | What was scanned | Result | Exit code |
| :--- | :--- | :--- | :--- | :-: |
| Secrets in files | gitleaks `gitleaks version 8.30.1` | All files in the repo (about 252 KB) | 0 leaks | 0 |
| Secrets in Git history | gitleaks | 18 commits (about 272 KB) | 0 leaks | 0 |
| Vulnerable dependencies and infrastructure misconfiguration | Trivy `Version: 0.76.2` (HIGH and CRITICAL only) | `package-lock.json`, `src/go.mod`, the Dockerfile, `terraform/` | 0 vulnerabilities, 0 misconfigurations | 0 |
| Dependency audit (cross-check) | npm audit | `package-lock.json` | 2 moderate advisories (see NPM-01) | 1 |
| Go SAST | gosec | Go source code | Pending: runs only in CI (GitHub Actions) | n/a |

The first gitleaks file scan reported 190 results. All of them were inside an extracted AWS CLI installer folder (`awscliv2/`), not in the team's code. They are false positives (see G-01). The figures above come from the rescan after that folder was removed.

### Commands run (from the repo root)

```
gitleaks dir . --redact --no-banner 2>&1 | Out-File -Encoding utf8 evidence/week1/gitleaks-dir.txt
gitleaks git . --redact --no-banner 2>&1 | Out-File -Encoding utf8 evidence/week1/gitleaks-git.txt
trivy fs --scanners vuln,misconfig --severity HIGH,CRITICAL --format table --output evidence/week1/trivy-fs.txt .
npm audit | Out-File -Encoding utf8 evidence/week1/npm-audit.txt
```

Terminal output was saved as text files because gitleaks writes an empty report (`[]`) when nothing is found. `--redact` hides any secret value in the output.

## 2. Findings and remediation plan

Severity: Critical / High / Medium / Low / Info. "Real?" means a confirmed true problem (Yes) or a false positive (No). Status: Open / Fixed / Resolved.

| ID | Source | Finding | Where | Severity | Real? | Fix | Owner | Proposed due | Status |
| :-- | :--- | :--- | :--- | :-: | :-: | :--- | :--- | :--- | :--- |
| G-01 | gitleaks (file scan) | 190 hits: 170 generic-api-key, 12 private-key, 8 aws-access-token | `awscliv2/aws/dist/` (extracted AWS CLI installer) | Info | No (false positive) | The hits are fake example values from AWS's own documentation. Folder removed and rescanned: 0 findings. Keep installer files out of the repo by adding `awscliv2/` and `awscliv2.zip` to `.gitignore`. | Member 3 | 2026-11-9 | Resolved |
| R-01 | Manual review (gitleaks did not flag it) | Test password written in plain text | `docs/part2-live-aws-runbook.md` (the Cognito test-user commands) | Medium | Yes | Remove the literal password. Generate one when running the commands, for example `export TEST_PW="$(openssl rand -base64 18)"`, and change the Cognito user's password after testing. | Member 2 | 2026-11-17 | Open |
| R-02 | Pipeline review | Quality gate not enforced | `.github/workflows/security-pipeline.yml` (Trivy filesystem step) | Medium | Yes | The step has no `exit-code`, so findings never fail the build. Add `exit-code: '1'` after a clean run (the image scan step already has it). | Member 1 | 2026-11-17 | Open |
| R-03 | Pipeline review | Signing key is throwaway | `.github/workflows/security-pipeline.yml` (Cosign step) | Medium | Yes | A new key pair with an empty password is generated on every run, so the signature proves nothing. Use one persistent key stored as a GitHub encrypted secret, or an AWS KMS key. | Member 1 | 2026-11-24 | Open |
| R-04 | Pipeline review | Mutable tag meets immutable repository | `lib/container-stack.ts` (ECR repository setting and the image tag) | Medium | Yes | ECR refuses to overwrite a tag, but the task pulls `:latest`, so a second push fails. Tag images with the commit SHA and pass that tag to CDK. | Member 3 | 2026-11-24 | Open |
| NPM-01 | npm audit | minimatch denial-of-service advisory (GHSA-g3hv-75wg-m249), pulled in by `aws-cdk-lib` | `package-lock.json` | Medium (moderate) | Yes, but build tooling only | Below the HIGH/CRITICAL gate. Run `npm audit fix`, then `npm run synth` to confirm nothing breaks. | Member 5 | 2026-11-24 | Open |


## 3. Quality gate policy

| Gate | Fails the build when | Exit code | Enforced today? | Result in this scan |
| :--- | :--- | :-: | :-: | :--- |
| gitleaks | Any secret found | non-zero | Yes | Pass (0 leaks) |
| gosec | Any issue found | non-zero | Yes | Pending (CI only) |
| Trivy filesystem | HIGH or CRITICAL finding | 1 | **No** (see R-02) | Pass today (0 findings), but it could not block a future finding |
| Trivy container image | HIGH or CRITICAL with a fix available | 1 | Yes | Not run yet (container audit) |

A gate only protects the project if it can fail. R-02 means the Trivy filesystem scan would let a newly vulnerable library through without stopping the build.

## 4. Limits of the scans (why 0 findings does not mean no problems)

- **Scanners produce noise.** The 190-hit result (G-01) shows that every hit needs a human check before it counts as a real leak.
- **Scanners also miss things.** gitleaks found 0 leaks, but a plain-text test password in the runbook (R-01) still exists. Pattern-based scanners miss passwords that have no recognisable format, so docs and scripts need a manual review.
- **Scope is limited.** Trivy was filtered to HIGH and CRITICAL and read only lockfiles, the Dockerfile and Terraform. It did not check the CDK TypeScript or the logic of the Go code. The Go code is checked only by gosec in CI.


## 5. Evidence files

- `evidence/week1/gitleaks-dir.txt`
- `evidence/week1/gitleaks-git.txt`
- `evidence/week1/trivy-fs.txt`
- `evidence/week1/npm-audit.txt`
