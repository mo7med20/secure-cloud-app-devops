variable "aws_region" {
  description = "Primary AWS Region"
  type        = string
  default     = "us-east-1"
}

variable "dr_region" {
  description = "Secondary Disaster Recovery AWS Region"
  type        = string
  default     = "us-west-2"
}
