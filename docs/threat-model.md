# Threat Model: Secure Cloud Application & CI/CD Pipeline

## 1. System Overview
This document outlines the threat model for Project 5, focusing on our secure software development lifecycle (SDLC), CI/CD pipeline, and cloud deployment architecture.

## 2. Scope & Assets
* **Assets:**
  * Source code repository (GitHub)
  * CI/CD pipeline secrets & AWS IAM credentials
  * Artifacts stored in Amazon ECR / AWS S3
  * Production serverless API / microservices runtime environment

## 3. Threat Analysis (STRIDE Framework)

| Category | Potential Threat | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Attacker impersonates a developer or service account to push unauthorized code. | High | Enforce MFA on GitHub accounts; use short-lived AWS IAM OIDC roles instead of long-lived access keys. |
| **Tampering** | Malicious dependency or code injection into the CI/CD pipeline. | Critical | Integrate SAST, SCA (Trivy), and Secrets Scanning (Gitleaks) into GitHub Actions; require PR approvals. |
| **Repudiation** | Actions taken in the pipeline or deployment cannot be tracked to an individual. | Medium | Enable comprehensive audit logging via GitHub audit logs and AWS CloudTrail. |
| **Information Disclosure** | API keys, database credentials, or tokens leaked in source code or container images. | Critical | Implement automated secrets scanning before commit/push; store secrets safely in AWS Secrets Manager / Parameter Store. |
| **Denial of Service** | Resource exhaustion on the API Gateway or serverless functions. | High | Configure AWS WAF, rate-limiting rules, and API Gateway throttling limits. |
| **Elevation of Privilege** | An attacker compromises a Lambda function or container and gains broad AWS access. | Critical | Enforce the Principle of Least Privilege across all IAM roles and Kubernetes RBAC policies. |

## 4. Security Gates Summary
* **Pre-Commit / PR:** Gitleaks (secrets) + Trivy (filesystem/dependencies) + SonarQube (SAST).
* **Deployment:** Artifact signing and automated vulnerability reports.
