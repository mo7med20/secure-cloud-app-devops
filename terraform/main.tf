terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = {
      Project    = "MedPayVault"
      ManagedBy  = "Terraform"
      Compliance = "GDPR-HIPAA-PCI-DSS"
    }
  }
}

# 1. Read DynamoDB Table ARN from AWS CDK BaseStack via SSM Parameter Store
data "aws_ssm_parameter" "dynamodb_table_arn" {
  name = "/medpay/db/table-arn"
}

# 2. Customer-Managed KMS Key for AWS Backup Vault
resource "aws_kms_key" "backup_vault_key" {
  description             = "KMS Key for encrypting AWS Backup Vault snapshots"
  deletion_window_in_days = 7
  enable_key_rotation     = true
}

# 3. AWS Backup Vault & Daily Disaster Recovery Plan
resource "aws_backup_vault" "medpay_dr_vault" {
  name        = "medpay-compliance-backup-vault"
  kms_key_arn = aws_kms_key.backup_vault_key.arn
}

resource "aws_backup_plan" "medpay_daily_dr_plan" {
  name = "medpay-daily-dr-backup-plan"

  rule {
    rule_name         = "daily-hipaa-pci-backup"
    target_vault_name = aws_backup_vault.medpay_dr_vault.name
    schedule          = "cron(0 3 ? * * *)"
    start_window      = 60
    completion_window = 180

    lifecycle {
      delete_after = 35
    }
  }
}

resource "aws_iam_role" "aws_backup_service_role" {
  name = "medpay-aws-backup-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "backup.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "backup_policy_attach" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup"
  role       = aws_iam_role.aws_backup_service_role.name
}

resource "aws_backup_selection" "dynamodb_backup_selection" {
  iam_role_arn = aws_iam_role.aws_backup_service_role.arn
  name         = "medpay-dynamodb-critical-tables"
  plan_id      = aws_backup_plan.medpay_daily_dr_plan.id

  resources = [
    data.aws_ssm_parameter.dynamodb_table_arn.value
  ]
}

# 4. AWS Config Conformance Pack for HIPAA / GDPR / PCI-DSS Continuous Auditing
resource "aws_config_conformance_pack" "hipaa_security_pack" {
  name = "MedPay-HIPAA-PCI-Security-Conformance-Pack"

  template_body = jsonencode({
    Resources = {
      DynamoDbPitrCheck = {
        Type = "AWS::Config::ConfigRule"
        Properties = {
          ConfigRuleName = "medpay-dynamodb-pitr-enabled"
          Source = {
            Owner            = "AWS"
            SourceIdentifier = "DYNAMODB_PITR_ENABLED"
          }
        }
      }
      EncryptedVolumesCheck = {
        Type = "AWS::Config::ConfigRule"
        Properties = {
          ConfigRuleName = "medpay-encrypted-volumes"
          Source = {
            Owner            = "AWS"
            SourceIdentifier = "ENCRYPTED_VOLUMES"
          }
        }
      }
      IamRootMfaCheck = {
        Type = "AWS::Config::ConfigRule"
        Properties = {
          ConfigRuleName = "medpay-root-account-mfa-enabled"
          Source = {
            Owner            = "AWS"
            SourceIdentifier = "ROOT_ACCOUNT_MFA_ENABLED"
          }
        }
      }
    }
  })
}
