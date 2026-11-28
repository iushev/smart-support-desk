#!/usr/bin/env bash
# Creates selfhost/.env on the server with freshly generated secrets (chmod 600).
# Secrets are never printed. Run once, from the selfhost/ directory:
#   PROXY_NETWORK=<npm network> ./scripts/init-env.sh
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

if [[ -e .env ]]; then
  echo ".env already exists – not overwriting (delete it first if you really want new secrets)." >&2
  exit 1
fi
: "${PROXY_NETWORK:?set PROXY_NETWORK to the Docker network of NGINX Proxy Manager}"

gen() { openssl rand -hex "${1:-32}"; }

cat > .env <<EOF
APP_DOMAIN=${APP_DOMAIN:-app.hometech.aris-soft.eu}
N8N_DOMAIN=${N8N_DOMAIN:-n8n.hometech.aris-soft.eu}
PROXY_NETWORK=${PROXY_NETWORK}
APP_VERSION=${APP_VERSION:-latest}
POSTGRES_PASSWORD=$(gen 24)
APP_DB_PASSWORD=$(gen 24)
N8N_APP_DB_PASSWORD=$(gen 24)
N8N_DB_PASSWORD=$(gen 24)
BETTER_AUTH_SECRET=$(gen 32)
N8N_ENCRYPTION_KEY=$(gen 32)
N8N_WEBHOOK_SECRET=$(gen 32)
EOF
chmod 600 .env
echo "Created $(pwd)/.env ($(stat -c '%a' .env 2>/dev/null || stat -f '%Lp' .env)) with generated secrets."
echo "n8n credentials need N8N_APP_DB_PASSWORD and N8N_WEBHOOK_SECRET – read them on the server with:"
echo "  grep -E '^(N8N_APP_DB_PASSWORD|N8N_WEBHOOK_SECRET)=' .env"
