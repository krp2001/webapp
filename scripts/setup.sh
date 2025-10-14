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

# Check .env exists
# if [[ ! -f "$ROOT_ENV" ]]; then
#   echo "Error: .env file not found at $ROOT_ENV"
#   exit 1
# fi

# Check webapp.zip exists
if [[ ! -f "$ARTIFACT" ]]; then
  echo "Error: webapp.zip not found at $ARTIFACT"
  exit 1
fi

# Auto-fix Windows line endings
# sed -i 's/\r$//' "$ROOT_ENV"

# Source environment variables
# shellcheck disable=SC1091
# set -a
# source "$ROOT_ENV"
# set +a

# Update Package Lists
echo " Updating apt package lists.."
apt-get update -y

# Upgrade System Packages
echo " Upgrading packages..."
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y

# Base tools 
echo " Installing base tools (curl, unzip, tar, rsync) and MySQL..."
apt-get install -y curl ca-certificates gnupg unzip tar rsync mysql-server

# Install Node.js and npm
echo " Installing Node.js 20.x..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Install Database (MySQL) & enable on boot
echo " Ensuring MySQL is installed and enabled..."
systemctl enable mysql
systemctl start mysql

# Wait for MySQL to be ready
echo " Waiting for MySQL to be ready..."
MYSQL_READY=false
for i in {1..60}; do
  if mysqladmin ping --silent 2>/dev/null; then
    echo " MySQL is ready!"
    MYSQL_READY=true
    break
  fi
  echo "   Waiting... attempt $i/60"
  sleep 2
done

if [ "$MYSQL_READY" = false ]; then
  echo " WARNING: MySQL readiness check timed out"
  systemctl status mysql --no-pager
  exit 1
fi

# Create Application Database and DB User (least privilege)
echo " Creating database and user (idempotent)..."
sudo mysql -u root <<SQL
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
SQL
if [ $? -eq 0 ]; then
  echo " Database and user created successfully"
else
  echo " Failed to create database"
  exit 1
fi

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

# Copy environment file to application directory
# echo " Copying environment configuration..."
# if [[ -f "${ROOT_ENV}" ]]; then
#   cp "${ROOT_ENV}" "${APP_DIR}/.env"
#   chown "${APP_USER}:${APP_GROUP}" "${APP_DIR}/.env"
#   chmod 600 "${APP_DIR}/.env"
#   echo " Environment file copied to ${APP_DIR}/.env"
# else
#   echo " Warning: ${ROOT_ENV} not found, skipping .env copy"
# fi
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
EOF
chown "${APP_USER}:${APP_GROUP}" "${APP_DIR}/.env"
chmod 600 "${APP_DIR}/.env"
echo " Environment file created at ${APP_DIR}/.env"


# Install application dependencies (AFTER deploying files!)
echo " Installing application dependencies..."
cd "${APP_DIR}"

if [ -f "package.json" ]; then
  echo " Found package.json, installing dependencies..."
  
  # Try npm ci first (faster, more reliable)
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
echo " DB: ${DB_NAME} (user ${DB_USER})  App dir: ${APP_DIR} owned by ${APP_USER}:${APP_GROUP}"

# Start the application in background
# echo " Starting application..."
# cd "${APP_DIR}"
# sudo -u "${APP_USER}" npm start

# echo " Application started in background"
# echo " View logs: tail -f /var/log/csye6225.log"
# echo " Test app: curl http://localhost:${PORT:-8080}/healthz"


echo " Installing systemd service..."
echo " Looking for service file..."
ls -la "${APP_DIR}/" | grep service || true

if [[ -f "${APP_DIR}/csye6225.service" ]]; then
  echo " Found service file at ${APP_DIR}/csye6225.service"
  sudo mv "${APP_DIR}/csye6225.service" /etc/systemd/system/csye6225.service
  sudo chmod 644 /etc/systemd/system/csye6225.service
  echo " Service file moved to /etc/systemd/system/"
else
  echo " Error: csye6225.service not found at ${APP_DIR}/csye6225.service"
  echo "   Contents of ${APP_DIR}:"
  ls -la "${APP_DIR}/"
  echo "   Searching for service file..."
  find "${APP_DIR}" -name "*.service" -type f
  exit 1
fi

# Create log directory
echo " Creating log directory..."
mkdir -p /var/log/csye6225
chown ${APP_USER}:${APP_GROUP} /var/log/csye6225
chmod 755 /var/log/csye6225

echo " Reloading systemd daemon..."
sudo systemctl daemon-reload

echo " Enabling csye6225 service..."
sudo systemctl enable csye6225.service

echo " Checking service status..."
sudo systemctl status csye6225.service --no-pager || true

echo ""
echo " Setup Complete!"
echo "  Database: ${DB_NAME} (user: ${DB_USER})"
echo "  App Directory: ${APP_DIR}"
echo "  Owner: ${APP_USER}:${APP_GROUP}"
echo "  Shell: /usr/sbin/nologin"
echo "  Systemd Service: csye6225.service"
echo "  Service Status: ENABLED"
echo ""
echo "Note: Application will be started by systemd service"


