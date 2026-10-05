# Secure Coding Checklist (Week 1 Deliverable)

This checklist outlines the mandatory security standards and practices required during the software development life cycle (SDLC) for Project 5.

## 1. Input Validation & Sanitization
* [ ] All user-supplied input is validated against a strict allowlist schema before processing.
* [ ] Parameterized queries or ORM methods are used exclusively to prevent SQL Injection (SQLi).
* [ ] Output encoding is implemented properly to prevent Cross-Site Scripting (XSS).

## 2. Authentication & Session Management
* [ ] Multi-factor authentication (MFA) or secure OIDC/OAuth 2.0 flows (e.g., AWS Cognito) are enforced.
* [ ] Session tokens and JWTs use strong cryptographic signing and secure expiration times.
* [ ] No sensitive credentials or session identifiers are exposed in URL parameters or logs.

## 3. Secrets & Configuration Management
* [ ] Hardcoded passwords, API keys, and database credentials are strictly prohibited in the source code.
* [ ] Environment variables or secret management services (e.g., AWS Secrets Manager, GitHub Secrets) are utilized.
* [ ] Automated secret scanning (Gitleaks) passes successfully on all commits and pull requests.

## 4. Error Handling & Logging
* [ ] Error messages displayed to users are generic to prevent information disclosure (e.g., stack traces are hidden).
* [ ] Detailed error logs are securely captured server-side without recording sensitive data (PII or passwords).

## 5. Dependency & Supply Chain Security
* [ ] All third-party libraries and dependencies are vetted and scanned for known vulnerabilities (CVEs) using SCA tools (Trivy).
* [ ] Container base images are minimized (using distroless or alpine) and regularly patched.
