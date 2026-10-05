# STRIDE Threat Model - SecOps-Tracker
- **Spoofing:** Mitigated via AWS Cognito JWT validation.
- **Tampering:** Mitigated via TLS encryption in transit and SHA container checksums.
- **Repudiation:** Mitigated via immutable AWS CloudWatch audit logs.
