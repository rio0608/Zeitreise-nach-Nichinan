#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo: sudo bash deploy/apply-nginx-security.sh" >&2
  exit 1
fi

NGINX_MAIN_CONF="/etc/nginx/nginx.conf"
if grep -Eq '^[[:space:]]*server_tokens[[:space:]]+' "${NGINX_MAIN_CONF}"; then
  sed -i -E 's/^([[:space:]]*)server_tokens[[:space:]]+[^;]+;/\1server_tokens off;/' \
    "${NGINX_MAIN_CONF}"
else
  sed -i '/^[[:space:]]*http[[:space:]]*{/a\    server_tokens off;' \
    "${NGINX_MAIN_CONF}"
fi

install -D -m 0644 "$(dirname -- "${BASH_SOURCE[0]}")/nginx-security.conf" \
  /etc/nginx/conf.d/nichinan-security.conf
rm -f /etc/nginx/conf.d/nichinan-security-headers.conf

nginx -t
systemctl reload nginx
