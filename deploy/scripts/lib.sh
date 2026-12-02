#!/usr/bin/env bash
# Shared helpers for remote-deploy.sh and rollback.sh (run on the EC2 host).
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/cognitive-shield}"
DEPLOY_DIR="$APP_DIR/deploy"
ENV_FILE="$DEPLOY_DIR/.env"
RELEASES="$APP_DIR/releases.log"
IMAGE_REPO="cognitive-shield"

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
compose() { (cd "$DEPLOY_DIR" && sudo docker compose "$@"); }

env_get() { grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true; }
env_set() {
  if grep -qE "^$1=" "$ENV_FILE"; then sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"; else printf '%s=%s\n' "$1" "$2" >> "$ENV_FILE"; fi
}

image_exists() { sudo docker image inspect "$IMAGE_REPO:$1" >/dev/null 2>&1; }

# Waits for the app container's Docker health check, then checks it through loopback.
wait_healthy() {
  local id status
  for _ in $(seq 1 40); do
    id="$(compose ps -q app || true)"
    status="$( [ -n "$id" ] && sudo docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null || echo starting)"
    if [ "$status" = "healthy" ] && curl -fsS --max-time 5 http://127.0.0.1:3000/api/health >/dev/null; then
      return 0
    fi
    [ "$status" = "unhealthy" ] && break
    sleep 3
  done
  log "app did not become healthy (last status: ${status:-unknown})"
  compose logs --tail=60 app || true
  return 1
}

# Activates a tag and waits for health. Returns non-zero if the release is unhealthy.
activate() {
  local tag="$1"
  env_set IMAGE_TAG "$tag"
  compose up -d --no-build --remove-orphans
  wait_healthy
}

# Last tag in the release log that differs from the given (current) tag.
previous_release() {
  [ -f "$RELEASES" ] || return 0
  awk -v cur="$1" '$2 != cur { t = $2 } END { if (t) print t }' "$RELEASES"
}

# Functional smoke test through the app's own network path: one Studio evaluation.
smoke() {
  local body out
  curl -fsS --max-time 5 http://127.0.0.1:3000/api/health && echo
  body='{"recipientName":"NGUYEN VAN X","recipientPhone":"0987 654 321","bankName":"MB Bank","accountAgeDays":2,"amount":50000000,"memo":"Chuyen gap phuc vu dieu tra toa an theo lenh","transferHistoryCount":0,"category":"legal_coercion"}'
  out="$(curl -fsS --max-time 20 -H 'Content-Type: application/json' -d "$body" http://127.0.0.1:3000/api/evaluate)"
  echo "$out" | grep -o '"engine":{[^}]*}' || true
  if [ "$(env_get AI_PROVIDER)" = "bedrock" ] && ! echo "$out" | grep -q '"provider":"bedrock"'; then
    log "WARNING: app is serving, but Studio evaluation fell back to the heuristic. Run: sudo docker compose exec app node scripts/bedrock-smoke.mjs"
    return 1
  fi
}
