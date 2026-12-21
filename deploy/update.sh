#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="/opt/nichinan-tourism"
SERVICE_USER="nichinan-tourism"
SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo: sudo bash deploy/update.sh" >&2
  exit 1
fi

if [[ ! -f "${APP_DIR}/package.json" ]]; then
  echo "Application is not installed at ${APP_DIR}; run deploy/setup.sh first." >&2
  exit 1
fi

if [[ "${SOURCE_DIR}" != "${APP_DIR}" ]]; then
  rsync -a --delete \
    --exclude='.git/' \
    --exclude='node_modules/' \
    --exclude='dist/' \
    --exclude='.data/' \
    --exclude='.env' \
    "${SOURCE_DIR}/" "${APP_DIR}/"
fi

chown -R root:root "${APP_DIR}"
install -d -o "${SERVICE_USER}" -g "${SERVICE_USER}" -m 0750 "${APP_DIR}/.data"
chown -R "${SERVICE_USER}:${SERVICE_USER}" "${APP_DIR}/.data"
if [[ -f "${APP_DIR}/.env" ]]; then
  chown "root:${SERVICE_USER}" "${APP_DIR}/.env"
  chmod 0640 "${APP_DIR}/.env"
fi

if [[ -f "${APP_DIR}/package-lock.json" ]]; then
  npm ci --include=dev --prefix "${APP_DIR}"
else
  npm install --no-package-lock --include=dev --prefix "${APP_DIR}"
fi
npm run build --prefix "${APP_DIR}"
install -m 0644 "${SOURCE_DIR}/deploy/nginx-security.conf" \
  /etc/nginx/conf.d/nichinan-security.conf
nginx -t
systemctl reload nginx
systemctl restart nichinan-tourism

if ! systemctl is-active --quiet nichinan-tourism; then
  systemctl status nichinan-tourism --no-pager >&2 || true
  echo "nichinan-tourism did not start successfully." >&2
  exit 1
fi

echo "Update complete. Service is active."