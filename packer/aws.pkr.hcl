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
  type      = string
  sensitive = true
  default   = "csye6225_db"
}

variable "db_user" {
  type      = string
  sensitive = true
  default   = "appuser"
}

variable "db_password" {
  type      = string
  sensitive = true
  default   = "SimplePass123"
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
  ami_users       = [var.demo_account_id]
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

  #  application artifact
  provisioner "file" {
    source      = "../webapp.zip"
    destination = "/tmp/webapp.zip"
  }
  #  database credentials file

  provisioner "file" {
    source      = "../db_cred.env"
    destination = "/tmp/db_cred.env"
  }


  # systemd service file
  provisioner "file" {
    source      = "../csye6225.service"
    destination = "/tmp/csye6225.service"
  }

  # setup script with environment variables
  provisioner "shell" {
    script = "../scripts/setup.sh"
    environment_vars = [
      "DB_NAME=${var.db_name}",
      "DB_USER=${var.db_user}",
      "DB_PASSWORD=${var.db_password}",
      "DB_HOST=${var.db_host}",
      "DB_PORT=${var.db_port}",
      "PORT=${var.app_port}"
    ]
  }

  # Install systemd service
  provisioner "shell" {
    inline = [
      "echo 'Installing systemd service...'",
      "sudo cp /tmp/csye6225.service /etc/systemd/system/csye6225.service",
      "sudo systemctl daemon-reload",
      "sudo systemctl enable csye6225",
      "echo ' Systemd service installed and enabled'"
    ]
  }

  # Verify installation 
  provisioner "shell" {
    inline = [
      "echo 'Verifying installation...'",
      "node --version",
      "npm --version",
      "mysql --version",
      "id csye6225",
      "ls -la /opt/csye6225/ | head -10",
      "sudo systemctl is-enabled csye6225",
      "echo ' Verification complete'"
    ]
  }

  #cleanup  
  provisioner "shell" {
    inline = [
      "echo 'Cleaning up...'",
      "sudo rm -rf /tmp/*",
      "sudo apt-get clean",
      "sudo apt-get autoremove -y",
      "echo ' AMI build complete!'"
    ]
  }
}