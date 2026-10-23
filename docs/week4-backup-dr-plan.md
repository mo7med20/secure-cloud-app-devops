# Week 4 Deliverable: Backup, Multi-AZ & Disaster Recovery (DR) Plan

## 1. Recovery Objectives
- **Recovery Point Objective (RPO):** **< 5 Minutes** via DynamoDB Continuous Point-in-Time Recovery (PITR), supplemented by daily encrypted **AWS Backup** snapshots (`cron(0 3 ? * * *)`, 35-day retention).
- **Recovery Time Objective (RTO):** **< 15 Minutes** via full Infrastructure as Code (`npx cdk deploy --all` + `terraform apply`) and Multi-AZ active-active compute.

## 2. Multi-AZ High Availability Architecture
- **Networking:** `MedPayMultiAzVpc` spans 2 Availability Zones with isolated data, private application, and public ingress subnets.
- **Compute:** Lambda functions run Multi-AZ natively; ECS Fargate runs `desiredCount: 2` tasks distributed across AZs behind an internal Multi-AZ Network Load Balancer.
- **Database:** Amazon DynamoDB replicates synchronously across 3 facilities within the primary region.

## 3. Resilience Test & Restore Procedure
1. Trigger on-demand backup job in `medpay-compliance-backup-vault` or select any PITR timestamp within the last 35 days.
2. Execute restore to target table `MedPayRecordsTable-DR-Restored`.
3. Update SSM Parameter `/medpay/db/table-arn` and verify API health via `scripts/test-api-security.sh`.
