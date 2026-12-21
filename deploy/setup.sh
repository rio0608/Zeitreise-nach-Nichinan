#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="/opt/nichinan-tourism"
SERVICE_USER="nichinan-tourism"
DOMAIN="${DOMAIN:-tokimeguri-nichinan.duckdns.org}"
EXPECTED_IP="${EXPECTED_IP:-44.223.130.226}"
SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo: sudo bash deploy/setup.sh" >&2
  exit 1
fi

if [[ ! -f "${SOURCE_DIR}/package.json" ]]; then
  echo "Run this script from a cloned nichinan-tourism repository." >&2
  exit 1
fi

if [[ ! "${DOMAIN}" =~ ^[A-Za-z0-9.-]+$ ]]; then
  echo "DOMAIN must be a DNS hostname." >&2
  exit 1
fi

if [[ -z "${EMAIL:-}" ]]; then
  read -r -p "Email for Let's Encrypt certificate notices: " EMAIL
fi
if [[ -z "${EMAIL}" || "${EMAIL}" == *" "* ]]; then
  echo "Enter a valid email address for Let's Encrypt." >&2
  exit 1
fi

RESOLVED_IPS="$(getent ahostsv4 "${DOMAIN}" | awk '{print $1}' | sort -u || true)"
if ! grep -Fxq "${EXPECTED_IP}" <<<"${RESOLVED_IPS}"; then
  echo "DNS for ${DOMAIN} must resolve to ${EXPECTED_IP} before deployment." >&2
  echo "Resolved IPv4 addresses: ${RESOLVED_IPS:-none}" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl gnupg nginx certbot python3-certbot-nginx rsync

install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
  | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
chmod a+r /etc/apt/keyrings/nodesource.gpg
NODE_ARCH="$(dpkg --print-architecture)"
echo "deb [arch=${NODE_ARCH} signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" \
  > /etc/apt/sources.list.d/nodesource.list
apt-get update
apt-get install -y nodejs

if ! id -u "${SERVICE_USER}" >/dev/null 2>&1; then
  useradd --system --home-dir "${APP_DIR}" --shell /usr/sbin/nologin \
    --user-group "${SERVICE_USER}"
fi

install -d -m 0755 "${APP_DIR}"
if [[ "${SOURCE_DIR}" != "${APP_DIR}" ]]; then
  rsync -a --delete \
    --exclude='.git/' \
    --exclude='node_modules/' \
    --exclude='dist/' \
    --exclude='.data/' \
    --exclude='.env' \
    "${SOURCE_DIR}/" "${APP_DIR}/"
fi

install -d -o "${SERVICE_USER}" -g "${SERVICE_USER}" -m 0750 "${APP_DIR}/.data"

install -m 0644 "${SOURCE_DIR}/deploy/nginx-security.conf" \
  /etc/nginx/conf.d/nichinan-security.conf

cat > /etc/systemd/system/nichinan-tourism.service <<UNIT
[Unit]
Description=Nichinan Tourism web application
After=network.target

[Service]
Type=simple
User=${SERVICE_USER}
Group=${SERVICE_USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=APP_URL=https://${DOMAIN}
ExecStart=${APP_DIR}/node_modules/.bin/tsx server.ts
Restart=on-failure
RestartSec=5
UMask=0027
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=${APP_DIR}/.data

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/nginx/sites-available/nichinan-tourism <<NGINX
server {
    listen 80;
    server_name ${DOMAIN};
    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection "";
        proxy_hide_header X-Powered-By;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 1h;
        proxy_send_timeout 1h;
    }
}
NGINX

ln -sfn /etc/nginx/sites-available/nichinan-tourism /etc/nginx/sites-enabled/nichinan-tourism
rm -f /etc/nginx/sites-enabled/default
nginx -t

chown -R root:root "${APP_DIR}"
install -d -o "${SERVICE_USER}" -g "${SERVICE_USER}" -m 0750 "${APP_DIR}/.data"
chown -R "${SERVICE_USER}:${SERVICE_USER}" "${APP_DIR}/.data"
if [[ -f "${APP_DIR}/.env" ]]; then
  chown "root:${SERVICE_USER}" "${APP_DIR}/.env"
  chmod 0640 "${APP_DIR}/.env"
fi

systemctl daemon-reload
systemctl enable nichinan-tourism
systemctl enable --now nginx
systemctl reload nginx

bash "${APP_DIR}/deploy/update.sh"

certbot --nginx --non-interactive --agree-tos --redirect \
  --email "${EMAIL}" --domain "${DOMAIN}"

curl --fail --silent --show-error --retry 10 --retry-connrefused \
  --retry-delay 3 "https://${DOMAIN}/api/admin/status"
echo
echo "Deployment complete: https://${DOMAIN}"
echo "Service status:"
systemctl status nichinan-tourism --no-pager