packer {
  required_plugins {
    amazon = {
      version = ">= 1.0.0, < 5.0.0"
      source  = "github.com/hashicorp/amazon"
    }
  }
}

# Variables
variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "source_ami" {
  type        = string
  description = "Ubuntu 24.04 LTS AMI ID"
  default     = "ami-0e2c8caa4b6378d8c"
}

variable "ssh_username" {
  type    = string
  default = "ubuntu"
}

variable "subnet_id" {
  type        = string
  description = "Subnet ID from default VPC"
  default     = ""
}

variable "demo_account_id" {
  type        = string
  description = "AWS Demo Account ID"
  default     = "641675856977"
}

variable "instance_type" {
  type    = string
  default = "t2.micro"
}

variable "volume_size" {
  type    = number
  default = 25
}

# Database configuration variables
variable "db_name" {
  type        = string
  sensitive   = true
  description = "Database name"
  default     = "default"


}

variable "db_user" {
  type        = string
  sensitive   = true
  description = "Database user"
  default     = "default"

}

variable "db_password" {
  type        = string
  sensitive   = true
  description = "Database password"
  default     = "default"

}

variable "db_host" {
  type      = string
  sensitive = true
  default   = "localhost"
}

variable "db_port" {
  type      = string
  sensitive = true
  default   = "3306"
}

variable "app_port" {
  type      = string
  sensitive = true
  default   = "8080"
}

variable "sns_topic_arn" {
  type        = string
  description = "SNS Topic ARN for email verification"
  default     = ""
}

# Local variables
locals {
  timestamp = regex_replace(timestamp(), "[- TZ:]", "")
}

# Source configuration
source "amazon-ebs" "webapp" {
  region          = var.aws_region
  ami_name        = "csye6225_${formatdate("YYYY_MM_DD_hh_mm_ss", timestamp())}"
  ami_description = "AMI for CSYE6225 Web Application"
  ami_regions     = [var.aws_region]
  instance_type   = var.instance_type
  source_ami      = var.source_ami
  ssh_username    = var.ssh_username
  subnet_id       = var.subnet_id

  launch_block_device_mappings {
    device_name           = "/dev/sda1"
    volume_size           = var.volume_size
    volume_type           = "gp2"
    delete_on_termination = true
  }

  tags = {
    Name        = "csye6225-webapp"
    Environment = "dev"
  }
}

# Build configuration
build {
  sources = ["source.amazon-ebs.webapp"]

  # application artifact
  provisioner "file" {
    source      = "../webapp.zip"
    destination = "/tmp/webapp.zip"
  }

  # systemd unit for  app (used by setup.sh)
  provisioner "file" {
    source      = "../csye6225.service"
    destination = "/tmp/csye6225.service"
  }

  # Install CloudWatch Agent
  provisioner "shell" {
    inline = [
      "echo 'Installing CloudWatch Agent...'",
      "wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb",
      "sudo dpkg -i -E ./amazon-cloudwatch-agent.deb",
      "rm amazon-cloudwatch-agent.deb",
      "echo 'CloudWatch Agent installed'"
    ]
  }

  # Create CloudWatch directories
  provisioner "shell" {
    inline = [
      "sudo mkdir -p /opt/aws/amazon-cloudwatch-agent/etc/",
      "sudo mkdir -p /var/log/webapp",
      "echo ' Directories created'"
    ]
  }

  # Copy CloudWatch config
  provisioner "file" {
    source      = "../cloudwatch-config.json"
    destination = "/tmp/cloudwatch-config.json"
  }

  provisioner "shell" {
    inline = [
      "sudo mv /tmp/cloudwatch-config.json /opt/aws/amazon-cloudwatch-agent/etc/cloudwatch-config.json",
      "sudo chmod 644 /opt/aws/amazon-cloudwatch-agent/etc/cloudwatch-config.json",
      "echo ' CloudWatch config installed'"
    ]
  }


  # setup script with environment variables
  provisioner "shell" {
    script          = "../scripts/setup.sh"
    execute_command = "chmod +x {{ .Path }}; {{ .Vars }} sudo -E bash '{{ .Path }}'"
    environment_vars = [
      "DB_NAME=${var.db_name}",
      "DB_USER=${var.db_user}",
      "DB_PASSWORD=${var.db_password}",
      "DB_HOST=${var.db_host}",
      "DB_PORT=${var.db_port}",
      "PORT=${var.app_port}",
      "SNS_TOPIC_ARN=${var.sns_topic_arn}"
    ]
  }
}