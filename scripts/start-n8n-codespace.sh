#!/usr/bin/env bash
set -euo pipefail

# Start n8n inside GitHub Codespaces (or locally) with OAuth & SSE fixes applied.
if [[ -n "${CODESPACE_NAME:-}" && -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]]; then
  BASE_URL="https://${CODESPACE_NAME}-5678.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}/"
else
  BASE_URL="http://localhost:5678/"
fi

if command -v docker >/dev/null 2>&1; then
  docker rm -f n8n >/dev/null 2>&1 || true
  docker run -d --name n8n -p 5678:5678 \
    -e WEBHOOK_URL="${BASE_URL}" \
    -e N8N_EDITOR_BASE_URL="${BASE_URL}" \
    -e N8N_SECURE_COOKIE=false \
    -e N8N_PUSH_BACKEND=sse \
    -e GENERIC_TIMEZONE=Asia/Kolkata \
    -e TZ=Asia/Kolkata \
    -v n8n_data:/home/node/.n8n \
    docker.n8n.io/n8nio/n8n
  echo "n8n started in Docker at ${BASE_URL}"
else
  export WEBHOOK_URL="${BASE_URL}"
  export N8N_EDITOR_BASE_URL="${BASE_URL}"
  export N8N_SECURE_COOKIE=false
  export N8N_PUSH_BACKEND=sse
  export GENERIC_TIMEZONE=Asia/Kolkata
  export TZ=Asia/Kolkata
  npx n8n
fi
