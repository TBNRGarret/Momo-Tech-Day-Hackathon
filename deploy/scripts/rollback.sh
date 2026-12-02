#!/usr/bin/env bash
# Rolls back to a previous release (default: the last release before the current one).
#   rollback.sh            previous release from releases.log
#   rollback.sh <tag>      a specific image tag still present on the host
set -euo pipefail
source "$(dirname "$0")/lib.sh"

CURRENT="$(env_get IMAGE_TAG)"
TARGET="${1:-$(previous_release "$CURRENT")}"
[ -n "$TARGET" ] || { log "no previous release recorded in $RELEASES"; exit 1; }
image_exists "$TARGET" || { log "image $IMAGE_REPO:$TARGET is not on this host"; sudo docker images "$IMAGE_REPO"; exit 1; }

log "rolling back $CURRENT -> $TARGET"
if activate "$TARGET"; then
  printf '%s %s rollback\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$TARGET" >> "$RELEASES"
  log "rollback complete"
  compose ps
else
  log "target $TARGET is unhealthy; restoring $CURRENT"
  activate "$CURRENT"
  exit 1
fi
