#!/usr/bin/env bash
set -euo pipefail

# Required args
DB_NAME="${1:-}"       # csye6225_db
DB_USER="${2:-}"       # appuser
DB_PASS="${3:-}"       # StrongP@ss#2025
ARTIFACT="${4:-}"      # path to app .zip / .tar.gz / .tar

# Fixed users 
APP_GROUP="csye6225"
APP_USER="webapp"
APP_DIR="/opt/csye6225"

#  Basic check
if [[ $EUID -ne 0 ]]; then echo "Run with sudo"; exit 1; fi
if [[ -z "$DB_NAME" || -z "$DB_USER" || -z "$DB_PASS" || -z "$ARTIFACT" || ! -f "$ARTIFACT" ]]; then
  echo "Usage: sudo ./scripts/setup.sh <DB_NAME> <DB_USER> <DB_PASS> </path/to/app.zip|.tar.gz|.tar>"
  exit 1
fi

# Update Package Lists
echo " Updating apt package lists..."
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
systemctl enable --now mysql

# Create Application Database and DB User (least privilege)
echo " Creating database and user (idempotent)..."
mysql -u root <<SQL
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
SQL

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
rsync -a --delete "${tmpdir}/" "${APP_DIR}/"
rm -rf "${tmpdir}"

# Set File Permissions (least privilege)
echo " Setting ownership and permissions..."
chown -R "${APP_USER}:${APP_GROUP}" "${APP_DIR}"
find "${APP_DIR}" -type d -exec chmod 0750 {} \;
find "${APP_DIR}" -type f -exec chmod 0640 {} \;

# Install application dependencies (AFTER deploying files!)
echo "Installing application dependencies..."
cd "${APP_DIR}"
sudo -u "${APP_USER}" npm ci 2>/dev/null || sudo -u "${APP_USER}" npm install

echo " DB: ${DB_NAME} (user ${DB_USER})  App dir: ${APP_DIR} owned by ${APP_USER}:${APP_GROUP}"
