#!/usr/bin/env bash
# Turns the guarded AI escalation on or off in deploy/.env and restarts only the app container.
#   set-escalation.sh on    Nova Pro may raise a level 0/1 transfer to the precautionary question (level 2)
#   set-escalation.sh off   rules-only checkout (the model is still called for score, wording and analyst view)
#   set-escalation.sh status
# The rule engine stays authoritative in both modes: the AI never holds, never downgrades and never
# acts on a transfer. See src/lib/ai/decision-policy.ts and evaluation/HYBRID_DECISION_REPORT.md.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

case "${1:-}" in
  on)  VALUE=true ;;
  off) VALUE=false ;;
  status) log "AI_ESCALATION_ENABLED=$(env_get AI_ESCALATION_ENABLED)"; curl -fsS --max-time 5 http://127.0.0.1:3000/api/health && echo; exit 0 ;;
  *) echo "usage: set-escalation.sh on|off|status"; exit 2 ;;
esac

log "previous: AI_ESCALATION_ENABLED=$(env_get AI_ESCALATION_ENABLED)"
env_set AI_ESCALATION_ENABLED "$VALUE"
chmod 600 "$ENV_FILE"
compose up -d --no-build app
wait_healthy
log "now: AI_ESCALATION_ENABLED=$VALUE"
curl -fsS --max-time 5 http://127.0.0.1:3000/api/health && echo
