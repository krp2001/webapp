#!/usr/bin/env bash
set -e

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_ENV="/tmp/db_cred.env"

# Fixed users 
APP_GROUP="csye6225"
APP_USER="csye6225"
APP_DIR="/opt/csye6225"
ARTIFACT="/tmp/webapp.zip"

# Basic check
if [[ $EUID -ne 0 ]]; then echo "Run with sudo"; exit 1; fi


# Check webapp.zip exists
if [[ ! -f "$ARTIFACT" ]]; then
  echo "Error: webapp.zip not found at $ARTIFACT"
  exit 1
fi

# Update Package Lists
echo " Updating apt package lists.."
apt-get update -y

# Upgrade System Packages
echo " Upgrading packages..."
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y

# Base tools 
echo " Installing base tools (curl, unzip, tar, rsync) and MySQL..."
apt-get install -y curl ca-certificates gnupg unzip tar rsync
# apt-get install -y curl ca-certificates gnupg unzip tar rsync mysql-server

# Install Node.js and npm
echo " Installing Node.js 20.x..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# # Install Database (MySQL) & enable on boot
# echo " Ensuring MySQL is installed and enabled..."
# systemctl enable mysql
# systemctl start mysql

# # Wait for MySQL to be ready
# echo " Waiting for MySQL to be ready..."
# MYSQL_READY=false
# for i in {1..60}; do
#   if mysqladmin ping --silent 2>/dev/null; then
#     echo " MySQL is ready!"
#     MYSQL_READY=true
#     break
#   fi
#   echo "   Waiting... attempt $i/60"
#   sleep 2
# done

# if [ "$MYSQL_READY" = false ]; then
#   echo " WARNING: MySQL readiness check timed out"
#   systemctl status mysql --no-pager
#   exit 1
# fi

# # Create Application Database and DB User (least privilege)
# echo " Creating database and user (idempotent)..."
# sudo mysql -u root <<SQL
# CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
# CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
# GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
# FLUSH PRIVILEGES;
# SQL
# if [ $? -eq 0 ]; then
#   echo " Database and user created successfully"
# else
#   echo " Failed to create database"
#   exit 1
# fi

# Create Application Linux Group
echo " Creating/ensuring group: ${APP_GROUP}"
getent group "${APP_GROUP}" >/dev/null || groupadd --system "${APP_GROUP}"

# Create Application Linux User (system, no-login)
echo " Creating/ensuring user: ${APP_USER}"
id -u "${APP_USER}" >/dev/null 2>&1 || \
  useradd --system --gid "${APP_GROUP}" --home-dir "${APP_DIR}" --shell /usr/sbin/nologin "${APP_USER}"

# Deploy Application Files to /opt/csye6225/
echo " Deploying application files to ${APP_DIR}..."
mkdir -p "${APP_DIR}"
tmpdir="$(mktemp -d)"
case "${ARTIFACT}" in
  *.zip)              unzip -qo "${ARTIFACT}" -d "${tmpdir}" ;;
  *.tar.gz|*.tgz)     tar -xzf "${ARTIFACT}" -C "${tmpdir}" ;;
  *.tar)              tar -xf  "${ARTIFACT}" -C "${tmpdir}" ;;
  *) echo "Unsupported artifact type: ${ARTIFACT}"; rm -rf "${tmpdir}"; exit 1 ;;
esac

# Handle nested folder structure 
EXTRACT_DIR="${tmpdir}"
PKG_JSON=$(find "${tmpdir}" -name "package.json" -type f | head -n1)
if [[ -n "${PKG_JSON}" ]]; then
  EXTRACT_DIR=$(dirname "${PKG_JSON}")
fi

rsync -a --delete "${EXTRACT_DIR}/" "${APP_DIR}/"
rm -rf "${tmpdir}"


# Set File Permissions (least privilege)
echo " Setting ownership and permissions..."
chown -R "${APP_USER}:${APP_GROUP}" "${APP_DIR}"
find "${APP_DIR}" -type d -exec chmod 0750 {} \;
find "${APP_DIR}" -type f -exec chmod 0644 {} \;

# Create .env from environment variables
echo " Creating environment configuration from variables..."
cat > "${APP_DIR}/.env" << EOF
NODE_ENV=production
PORT=${PORT}
DB_DIALECT=mysql
DB_HOST=${DB_HOST}
DB_PORT=${DB_PORT}
DB_NAME=${DB_NAME}
DB_USER=${DB_USER}
DB_PASSWORD=${DB_PASSWORD}
DB_CONNECTION_POOL_MAX=5
DB_CONNECTION_POOL_MIN=0
DB_ACQUIRE_TIMEOUT=30000
DB_IDLE_TIMEOUT=10000
HEALTH_CHECK_TABLE_NAME=health_checks
BCRYPT_COST=10
CACHE_CONTROL_HEADER=no-cache, no-store, must-revalidate
PRAGMA_HEADER=no-cache
CONTENT_TYPE_OPTIONS_HEADER=nosniff
ALLOW_HEADER=GET
SNS_TOPIC_ARN=${SNS_TOPIC_ARN}
EOF
chown "${APP_USER}:${APP_GROUP}" "${APP_DIR}/.env"
chmod 600 "${APP_DIR}/.env"
echo " Environment file created (will be updated by user data)"


# Install application dependencies 
echo " Installing application dependencies..."
cd "${APP_DIR}"

if [ -f "package.json" ]; then
  echo " Found package.json, installing dependencies..."
  
  # npm ci first 
  if sudo -u "${APP_USER}" npm ci 2>&1 | tee /tmp/npm-install.log; then
    echo " Dependencies installed with npm ci"
  elif sudo -u "${APP_USER}" npm install 2>&1 | tee /tmp/npm-install.log; then
    echo " Dependencies installed with npm install"
  else
    echo " ERROR: Failed to install dependencies"
    cat /tmp/npm-install.log
    exit 1
  fi
else
  echo " ERROR: package.json not found in ${APP_DIR}"
  ls -la "${APP_DIR}/"
  exit 1
fi
echo " App dir: ${APP_DIR} owned by ${APP_USER}:${APP_GROUP}"
# echo " DB: ${DB_NAME} (user ${DB_USER})  App dir: ${APP_DIR} owned by ${APP_USER}:${APP_GROUP}"

echo " Installing systemd service..."
if [[ -f "/tmp/csye6225.service" ]]; then
  echo " Found service file at /tmp/csye6225.service"
  sudo mv "/tmp/csye6225.service" /etc/systemd/system/csye6225.service
  sudo chmod 644 /etc/systemd/system/csye6225.service
  echo " Service file installed"
elif [[ -f "${APP_DIR}/csye6225.service" ]]; then
  echo " Found service file at ${APP_DIR}/csye6225.service"
  sudo mv "${APP_DIR}/csye6225.service" /etc/systemd/system/csye6225.service
  sudo chmod 644 /etc/systemd/system/csye6225.service
  echo " Service file installed"
else
  echo " Error: csye6225.service not found at ${APP_DIR}/csye6225.service"
  echo "   Contents of ${APP_DIR}:"
  ls -la "${APP_DIR}/"
  echo "   Searching for service file..."
  find "${APP_DIR}" -name "*.service" -type f
  exit 1
fi

# Create log directories
echo " Creating log directories..."
mkdir -p /var/log/csye6225
mkdir -p /var/log/webapp
chown ${APP_USER}:${APP_GROUP} /var/log/csye6225
chown ${APP_USER}:${APP_GROUP} /var/log/webapp
chmod 755 /var/log/csye6225
chmod 755 /var/log/webapp
echo " Log directories created"

echo " Reloading systemd daemon..."
sudo systemctl daemon-reload

echo " Enabling csye6225 service..."
sudo systemctl enable csye6225.service

echo " Checking service status..."
sudo systemctl status csye6225.service --no-pager || true


echo " Removing git per assignment requirement..."
apt-get remove -y git git-man 2>/dev/null || true
apt-get autoremove -y
apt-get clean

# Verify git is removed
if which git >/dev/null 2>&1; then
  echo " WARNING: git still found, force removing..."
  rm -f /usr/bin/git /usr/bin/git-* 2>/dev/null || true
  hash -r
  # Double check
  if which git >/dev/null 2>&1; then
    echo " ERROR: Could not remove git"
    exit 1
  fi
fi

echo " git successfully removed"

echo ""
echo " Setup Complete!"
# echo "  Database: ${DB_NAME} (user: ${DB_USER})"
echo "  App Directory: ${APP_DIR}"
echo "  Owner: ${APP_USER}:${APP_GROUP}"
echo "  Shell: /usr/sbin/nologin"
echo "  Systemd Service: csye6225.service"
echo "  Service Status: ENABLED"
echo ""
echo "Note: Application will be started by systemd service"


