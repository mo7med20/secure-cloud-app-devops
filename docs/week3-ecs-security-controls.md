# Week 3 Deliverable: Container & Microservice Security Controls

1. **Image Vulnerability Scanning (`Amazon ECR`):** Configured with `imageScanOnPush: true`, immutable image tags (`TagMutability.IMMUTABLE`), and AWS KMS encryption (`MedPayChargeRepo`).
2. **Distroless & Non-Root Execution:** Built via multi-stage `Dockerfile` onto `gcr.io/distroless/static-debian12:nonroot`. Contains no package manager or shell, runs as UID/GID `65532:65532`, and enforces `readonlyRootFilesystem: true`.
3. **Secrets Injection (`AWS Secrets Manager`):** `PAYMENT_GATEWAY_SECRET` is injected securely at container runtime using KMS-backed Secrets Manager references.
4. **Network Isolation Policies:** ECS Fargate tasks run exclusively inside `PRIVATE_WITH_EGRESS` subnets with `assignPublicIp: false`. `ChargeContainerSecurityGroup` denies all inbound traffic except TCP `8080` from the internal VPC CIDR.
5. **Runtime Threat Detection & Observability:** Protected by **Amazon GuardDuty Runtime Monitoring** (`ECS_FARGATE_AGENT_MANAGEMENT: ENABLED`), **AWS X-Ray** sidecar tracing (`aws-xray-daemon`), and **CloudWatch Container Insights**.
