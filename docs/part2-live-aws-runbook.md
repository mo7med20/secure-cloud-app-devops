# Part 2: Live AWS Account Implementation & Deliverable Capture Runbook
**Project:** Project 5 — "Secure Cloud Applications, DevOps & Compliance by Design"

---

## 1. Pre-Flight AWS Account Setup (All Members — 15 Minutes)

### Step 1.1: Configure Local AWS CLI Environment Variables
Run these commands in the terminal where you will execute the deployments:

```bash
aws configure
export AWS_REGION="us-east-1"
export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo "Connected to AWS Account: $AWS_ACCOUNT_ID in Region: $AWS_REGION"
mkdir -p docs/screenshots
```

### Step 1.2: Set a $10 Cost Protection Budget Alarm
```bash
aws budgets create-budget \
  --account-id "$AWS_ACCOUNT_ID" \
  --budget '{
    "BudgetName": "MedPay-Capstone-10USD-Cap",
    "BudgetLimit": {"Amount": "10", "Unit": "USD"},
    "TimeUnit": "MONTHLY",
    "BudgetType": "COST"
  }'
```

---

## 2. Member 5 (Cloud Architect): Bootstrap CDK & Deploy Base Network Stack

### Step 2.1: Bootstrap AWS CDK & Deploy `MedPayBaseStack`
Provisions the Multi-AZ VPC, VPC Flow Logs, Customer-Managed KMS Key, Encrypted DynamoDB Table, and SSM Parameter bridges.

```bash
npm run build:go
npx cdk bootstrap aws://$AWS_ACCOUNT_ID/$AWS_REGION
npx cdk deploy MedPayBaseStack --require-approval never
```

### Step 2.2: Verify SSM Bridges for Terraform
```bash
aws ssm get-parameter --name "/medpay/network/vpc-id"
aws ssm get-parameter --name "/medpay/db/table-arn"
```

---

## 3. Member 1 (Pipeline Lead): AWS IAM OIDC for GitHub Actions (Week 1)

### Step 3.1: Create OIDC Provider & Least-Privilege Pipeline Role in AWS
Replace `YOUR_GITHUB_ORG/secure-cloud-app-devops` with your actual repository path (e.g. `mo7med20/secure-cloud-app-devops`):

```bash
export GITHUB_REPO="mo7med20/secure-cloud-app-devops"

# 1. Create GitHub OIDC Provider in IAM
aws iam create-open-id-connect-provider \
  --url "https://token.actions.githubusercontent.com" \
  --client-id-list "sts.amazonaws.com" \
  --thumbprint-list "6938fd4d98bab03faadb97b34396831e3780aea1" || true

# 2. Create Trust Policy scoped strictly to your GitHub Repository
cat <<EOF > trust-policy.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::${AWS_ACCOUNT_ID}:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:${GITHUB_REPO}:*"
        }
      }
    }
  ]
}
EOF

aws iam create-role \
  --role-name MedPayGitHubActionsPipelineRole \
  --assume-role-policy-document file://trust-policy.json

rm trust-policy.json
```

### Step 3.2: Week 1 Deliverable Evidence Capture
1. Push the repository to GitHub (`git push -u origin main`).
2. Open the **GitHub Actions** tab and take a screenshot of the green workflow run showing **Gitleaks**, **Gosec**, **Trivy**, **CDK-Nag**, and **Cosign** passing -> save as `evidence/screenshots/week1-sast-sca-cosign-results.png`.
3. Open **AWS Console > IAM > Roles > `MedPayGitHubActionsPipelineRole`** and take a screenshot -> save as `evidence/screenshots/week1-pipeline-iam-role.png`.

---

## 4. Member 2 (Serverless Lead): Deploy Serverless API, Cognito & WAF (Week 2)

### Step 4.1: Deploy `MedPayServerlessStack`
Provisions Cognito User Pool (OAuth/OIDC + RBAC/ABAC), Go Lambda (`/records`), API Gateway with Input Validation, and AWS WAFv2 (Rate Limiting + SQLi/XSS rules).

```bash
npx cdk deploy MedPayServerlessStack --require-approval never
```

### Step 4.2: Create a Test Doctor User in Cognito & Obtain a Real OIDC JWT Token
```bash
export USER_POOL_ID=$(aws cognito-idp list-user-pools --max-results 10 \
  --query "UserPools[?contains(Name, 'MedPayUserPool')].Id | [0]" --output text)

export CLIENT_ID=$(aws cognito-idp list-user-pool-clients --user-pool-id "$USER_POOL_ID" \
  --query "UserPoolClients[0].ClientId" --output text)

# Enable USER_PASSWORD_AUTH for CLI testing and set MFA to OPTIONAL to mint test token
aws cognito-idp update-user-pool --user-pool-id "$USER_POOL_ID" --mfa-configuration OPTIONAL
aws cognito-idp update-user-pool-client --user-pool-id "$USER_POOL_ID" --client-id "$CLIENT_ID" \
  --explicit-auth-flows ALLOW_ADMIN_USER_PASSWORD_AUTH ALLOW_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH

# Create Doctor User with ABAC department attribute and assign to Doctors RBAC group
aws cognito-idp admin-create-user \
  --user-pool-id "$USER_POOL_ID" \
  --username "dr.ahmed@medpay.org" \
  --user-attributes Name=email,Value=dr.ahmed@medpay.org Name=custom:department,Value=Cardiology \
  --message-action SUPPRESS

# Generate a strong runtime test password (never hardcode credentials)
export TEST_PW="$(openssl rand -base64 16)A1!"

aws cognito-idp admin-set-user-password \
  --user-pool-id "$USER_POOL_ID" \
  --username "dr.ahmed@medpay.org" \
  --password "$TEST_PW" \
  --permanent

aws cognito-idp admin-add-user-to-group \
  --user-pool-id "$USER_POOL_ID" \
  --username "dr.ahmed@medpay.org" \
  --group-name "Doctors"

# Authenticate and extract OIDC ID Token (JWT)
export JWT_TOKEN=$(aws cognito-idp admin-initiate-auth \
  --user-pool-id "$USER_POOL_ID" \
  --client-id "$CLIENT_ID" \
  --auth-flow ADMIN_USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=dr.ahmed@medpay.org,PASSWORD="$TEST_PW" \
  --query "AuthenticationResult.IdToken" --output text)

echo "Minted Cognito OIDC JWT Token successfully."
```

### Step 4.3: Execute Live Authentication, SQLi, XSS & Rate Limit Penetration Tests
```bash
export API_ID=$(aws apigateway get-rest-apis --query "items[?name=='MedPay-Secure-API'].id | [0]" --output text)
export LIVE_API_URL="https://${API_ID}.execute-api.${AWS_REGION}.amazonaws.com/v1"
echo "Live API Gateway Endpoint: $LIVE_API_URL"

# 1. Test Valid Authenticated Request (Expected: 200 OK with HIPAA JSON & RBAC/ABAC fields)
curl -i -H "Authorization: Bearer $JWT_TOKEN" "${LIVE_API_URL}/records?patient_id=PAT-9001"

# 2. Run Automated Security Test Suite (Unauthenticated 401, SQLi 403/400, XSS 400)
./scripts/test-api-security.sh "$LIVE_API_URL" "$JWT_TOKEN"

# 3. Trigger WAF Rate Limit Rule (>100 requests in 5 minutes -> 429/403 Block)
for i in {1..115}; do
  curl -s -o /dev/null -w "%{http_code} " "${LIVE_API_URL}/records?patient_id=PAT-9001"
done
echo ""
```

### Step 4.4: Week 2 Deliverable Evidence Capture
1. Save terminal output of Step 4.3 showing `200` (Valid JWT), `401` (No JWT), `403` (SQLi WAF block), and `403/429` (Rate Limit block) -> `evidence/screenshots/week2-api-security-test-output.png`.
2. Screenshot **AWS Console > WAF & Shield > Web ACLs > `MedPayApiWafAcl` > Traffic Overview** -> `evidence/screenshots/week2-waf-blocked-requests.png`.
3. Screenshot **AWS Console > Cognito > User Pools > `MedPayUserPool` > Groups (`Doctors`, `Patients`)** -> `evidence/screenshots/week2-cognito-rbac-groups.png`.

---

## 5. Member 3 (Container Lead): Deploy ECR, Push Distroless Image & Run ECS Fargate (Week 3)

### Step 5.1: Deploy `MedPayContainerStack` & Push Hardened Image to ECR
```bash
# 1. Deploy ContainerStack (ECR, Secrets Manager, ECS Fargate, NLB, VPC Link)
aws ecr get-login-password --region "$AWS_REGION" | \
  docker login --username AWS --password-stdin "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

docker build -t medpay-charge-service:latest -f src/docker-services/charge/Dockerfile src/
docker tag medpay-charge-service:latest "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/medpay-charge-service:latest"
docker push "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/medpay-charge-service:latest"

# Deploy full container stack
npx cdk deploy MedPayContainerStack --require-approval never
```

### Step 5.2: Verify ECR Image Vulnerability Scan Results & Test `/charge` Microservice
```bash
# 1. Fetch ECR Scan Findings (Expected: 0 CRITICAL, 0 HIGH vulnerabilities)
aws ecr describe-image-scan-findings \
  --repository-name medpay-charge-service \
  --image-id imageTag=latest \
  --query "imageScanFindings.findingSeverityCounts"

# 2. Test Live Container Endpoint via API Gateway VPC Link + Internal NLB
curl -i -X POST "${LIVE_API_URL}/charge" \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"patient_id":"PAT-9001","amount":150.00,"currency":"USD"}'
```

### Step 5.3: Week 3 Deliverable Evidence Capture
1. Screenshot **AWS Console > Amazon ECR > `medpay-charge-service` > Vulnerabilities** showing `0 Critical, 0 High` -> `evidence/screenshots/week3-ecr-scan-results.png`.
2. Screenshot terminal output of `POST /charge` returning `{"transaction_id":"TXN-PCI-884120","status":"PCI-DSS Tokenized Charge Processed","secret_loaded":true}` -> `evidence/screenshots/week3-ecs-secrets-injection.png`.

---

## 6. Member 5 (Cloud Architect): Deploy Observability Stack (CloudWatch & X-Ray)

### Step 6.1: Deploy `MedPayObservabilityStack`
Enables Amazon GuardDuty Runtime Monitoring for ECS Fargate and creates the unified CloudWatch Monitoring Dashboard.

```bash
npx cdk deploy MedPayObservabilityStack --require-approval never
```

### Step 6.2: Week 3 Observability Deliverable Evidence Capture
1. Open **AWS Console > CloudWatch > Dashboards > `MedPay-DevSecOps-Unified-Dashboard`** and take a screenshot -> `evidence/screenshots/week3-cloudwatch-dashboard.png`.
2. Open **AWS Console > CloudWatch > X-Ray traces > Service map** -> `evidence/screenshots/week3-xray-service-map.png`.

### Step 6.3: Deploy Full-Stack Frontend Portal (`MedPayFrontendStack`)
Provisions the encrypted Amazon S3 hosting bucket, Amazon CloudFront global distribution with Origin Access Control (OAC), and automatically deploys the frontend web app.

```bash
npx cdk deploy MedPayFrontendStack --require-approval never
export FRONTEND_URL=$(aws cloudfront list-distributions --query "DistributionList.Items[0].DomainName" --output text)
echo "MedPay Web Portal Live HTTPS URL: https://${FRONTEND_URL}"
```

1. Open `https://${FRONTEND_URL}` in your web browser.
2. Click **⚙️ Settings**, paste your `$LIVE_API_URL` and `$JWT_TOKEN` (from Step 4).
3. Test **Patient Records**, **Payment Gateway**, and launch the **Live Attack Simulator** (SQL Injection, XSS, and Rate Limit Flood).
4. Take a screenshot of the interactive dashboard -> `evidence/screenshots/fullstack-web-portal-dashboard.png`.

---

## 7. Member 4 (Compliance Lead) & Member 1: Deploy Terraform DR, AWS Config & Run DAST (Week 4)

### Step 7.1: Enable AWS Config Recorder & Apply Terraform Compliance Module
```bash
cd terraform
terraform init
terraform apply -auto-approve
cd ..
```

### Step 7.2: Execute Live Disaster Recovery (DR) Backup & Restore Resilience Test
```bash
export TABLE_NAME=$(aws dynamodb list-tables --query "TableNames[?contains(@, 'MedPayRecordsTable')] | [0]" --output text)
export TABLE_ARN=$(aws ssm get-parameter --name "/medpay/db/table-arn" --query "Parameter.Value" --output text)
export BACKUP_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/medpay-aws-backup-role"

# 1. Insert a sample encrypted ePHI record into DynamoDB
aws dynamodb put-item \
  --table-name "$TABLE_NAME" \
  --item '{"id": {"S": "PAT-DR-TEST-001"}, "record": {"S": "HIPAA-Encrypted-Snapshot-Test"}}'

# 2. Trigger an On-Demand AWS Backup Job into the KMS-Encrypted Vault
aws backup start-backup-job \
  --backup-vault-name "medpay-compliance-backup-vault" \
  --resource-arn "$TABLE_ARN" \
  --iam-role-arn "$BACKUP_ROLE_ARN"

# 3. Execute Point-in-Time DR Restore to a new table to verify RTO/RPO
aws dynamodb restore-table-to-point-in-time \
  --source-table-name "$TABLE_NAME" \
  --target-table-name "${TABLE_NAME}-DR-Restored" \
  --use-latest-restorable-time
```

### Step 7.3: Trigger Live OWASP ZAP DAST Scan in GitHub Actions (Member 1)
1. In your GitHub Repository, navigate to **Settings > Secrets and variables > Actions > Variables**.
2. Create a repository variable named `LIVE_API_URL` and set its value to your `$LIVE_API_URL`.
3. Re-run the GitHub Actions workflow so the `dast-api-scan` job executes **OWASP ZAP** against the live API Gateway endpoint.

### Step 7.4: Week 4 Deliverable Evidence Capture
1. Screenshot **AWS Console > AWS Backup > Jobs** and **DynamoDB > Tables > `*-DR-Restored` (Active)** -> `evidence/screenshots/week4-dr-resilience-test.png`.
2. Screenshot **AWS Console > AWS Config > Conformance packs > `MedPay-HIPAA-PCI-Security-Conformance-Pack`** -> `evidence/screenshots/week4-config-conformance-pack.png`.
3. Screenshot **GitHub Actions > `dast-api-scan` (OWASP ZAP)** -> `evidence/screenshots/week4-owasp-zap-dast.png`.

---

## 8. Post-Demo Teardown (Zero-Cost Cleanup)

Destroy all live cloud infrastructure immediately after recording your demo so your AWS bill remains near $0:

```bash
# 1. Delete the DR Restored test table
aws dynamodb delete-table --table-name "${TABLE_NAME}-DR-Restored" || true

# 2. Destroy Member 4's Terraform resources
cd terraform
terraform destroy -auto-approve
cd ..

# 3. Empty ECR Repository images so CDK can cleanly delete the repo
aws ecr batch-delete-image \
  --repository-name medpay-charge-service \
  --image-ids imageTag=latest || true

# 4. Destroy all AWS CDK Stacks
npx cdk destroy --all --force
```
