output "backup_vault_arn" {
  description = "ARN of the KMS-encrypted AWS Backup Vault"
  value       = aws_backup_vault.medpay_dr_vault.arn
}

output "conformance_pack_name" {
  description = "Name of the deployed AWS Config Conformance Pack"
  value       = aws_config_conformance_pack.hipaa_security_pack.name
}
