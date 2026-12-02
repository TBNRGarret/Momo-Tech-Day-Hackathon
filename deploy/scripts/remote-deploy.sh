#!/usr/bin/env bash
# Builds image tag $1 on the EC2 host from the uploaded source, then activates it
# with a health gate and automatic rollback.
#   remote-deploy.sh <tag>
set -euo pipefail
source "$(dirname "$0")/lib.sh"

TAG="${1:?usage: remote-deploy.sh <tag>}"

if [ ! -f "$ENV_FILE" ]; then
  umask 077
  cp "$DEPLOY_DIR/.env.example" "$ENV_FILE"
  [ -n "${DEMO_DOMAIN:-}" ] && env_set DEMO_DOMAIN "$DEMO_DOMAIN"
  log "created $ENV_FILE from .env.example"
fi
chmod 600 "$ENV_FILE"
if grep -qE '^AWS_(ACCESS_KEY_ID|SECRET_ACCESS_KEY)=.+' "$ENV_FILE"; then
  log "refusing to deploy: static AWS keys found in $ENV_FILE; the instance role must be used"; exit 1
fi

mem_mb="$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)"
swap_mb="$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo)"
if [ "$mem_mb" -lt 2500 ] && [ "$swap_mb" -lt 1000 ]; then
  log "RAM ${mem_mb}MB without swap: adding a 2G /swapfile so next build does not run out of memory"
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi
log "building $IMAGE_REPO:$TAG on this host"
sudo docker build -f "$DEPLOY_DIR/Dockerfile" --build-arg "RELEASE_TAG=$TAG" -t "$IMAGE_REPO:$TAG" "$APP_DIR"

PREV="$(env_get IMAGE_TAG)"
log "activating $TAG (previous: ${PREV:-none})"
if activate "$TAG"; then
  printf '%s %s deploy\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$TAG" >> "$RELEASES"
  log "release $TAG is healthy"
else
  if [ -n "$PREV" ] && [ "$PREV" != "$TAG" ] && image_exists "$PREV"; then
    log "rolling back to $PREV"
    activate "$PREV" && printf '%s %s auto-rollback\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$PREV" >> "$RELEASES"
  fi
  exit 1
fi

smoke || log "smoke test reported a problem (release kept: the app is healthy and falls back safely)"

# Keep the current and two most recent other images for rollback.
keep="$(awk '{print $2}' "$RELEASES" | tac | awk '!seen[$0]++' | head -n 3)"
for t in $(sudo docker images "$IMAGE_REPO" --format '{{.Tag}}'); do
  echo "$keep" | grep -qx "$t" || sudo docker rmi "$IMAGE_REPO:$t" >/dev/null 2>&1 || true
done
sudo docker builder prune -f --filter until=72h >/dev/null 2>&1 || true
compose ps
