#!/usr/bin/env bash
set -euo pipefail

# Start n8n inside GitHub Codespaces (or locally) with OAuth & SSE fixes applied,
# and automatically import both workflows if they are not already present.
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -n "${CODESPACE_NAME:-}" && -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]]; then
  BASE_URL="https://${CODESPACE_NAME}-5678.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}/"
else
  BASE_URL="http://localhost:5678/"
fi

if command -v docker >/dev/null 2>&1; then
  if docker ps -a --format '{{.Names}}' | grep -qx 'n8n'; then
    docker rm -f n8n >/dev/null 2>&1 || true
  fi

  docker run -d --name n8n -p 5678:5678 \
    -e WEBHOOK_URL="${BASE_URL}" \
    -e N8N_EDITOR_BASE_URL="${BASE_URL}" \
    -e N8N_SECURE_COOKIE=false \
    -e N8N_PUSH_BACKEND=sse \
    -e GENERIC_TIMEZONE=Asia/Kolkata \
    -e TZ=Asia/Kolkata \
    -v n8n_data:/home/node/.n8n \
    -v "${REPO_DIR}/n8n-workflows:/workflows:ro" \
    docker.n8n.io/n8nio/n8n

  echo "Waiting for n8n to initialize..."
  for _ in $(seq 1 45); do
    if curl -fsS http://127.0.0.1:5678/healthz >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done

  EXISTING="$(docker exec n8n n8n list:workflow 2>/dev/null || true)"
  if ! echo "$EXISTING" | grep -q "Gmail Cleanup, Starring & Calendar Reminder Agent"; then
    docker exec n8n n8n import:workflow --input=/workflows/gmail-cleanup-calendar-agent.json || true
  fi
  if ! echo "$EXISTING" | grep -q "CareerRadar Agent"; then
    docker exec n8n n8n import:workflow --input=/workflows/careerradar-agent.json || true
  fi

  echo "n8n is ready at: ${BASE_URL}"
  echo "Google OAuth Redirect URI for this Codespace: ${BASE_URL}rest/oauth2-credential/callback"
else
  export WEBHOOK_URL="${BASE_URL}"
  export N8N_EDITOR_BASE_URL="${BASE_URL}"
  export N8N_SECURE_COOKIE=false
  export N8N_PUSH_BACKEND=sse
  export GENERIC_TIMEZONE=Asia/Kolkata
  export TZ=Asia/Kolkata
  npx n8n
fi
