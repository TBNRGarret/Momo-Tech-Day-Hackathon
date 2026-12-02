#!/usr/bin/env bash
# Switches the Bedrock model profile in deploy/.env and restarts only the app container.
#   set-model.sh pro    Nova Pro  (selected 2026-12-02, see evaluation/MODEL_SELECTION.md)
#   set-model.sh lite   Nova Lite (previous production profile, kept for rollback)
# Prices are us-east-1 list prices per 1K tokens; they drive the cost logs and the daily USD cap.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

case "${1:-}" in
  pro)  MODEL=us.amazon.nova-pro-v1:0;  IN=0.0008;  OUT=0.0032;  COST_CAP=0.60; HOURLY=250000 ;;
  lite) MODEL=us.amazon.nova-lite-v1:0; IN=0.00006; OUT=0.00024; COST_CAP=0.60; HOURLY=100000 ;;
  *) echo "usage: set-model.sh pro|lite"; exit 2 ;;
esac

log "previous: $(env_get BEDROCK_MODEL_ID) in=$(env_get BEDROCK_PRICE_INPUT_PER_1K) out=$(env_get BEDROCK_PRICE_OUTPUT_PER_1K) cap=$(env_get BEDROCK_DAILY_COST_BUDGET_USD)"
env_set BEDROCK_MODEL_ID "$MODEL"
env_set BEDROCK_PRICE_INPUT_PER_1K "$IN"
env_set BEDROCK_PRICE_OUTPUT_PER_1K "$OUT"
env_set BEDROCK_DAILY_COST_BUDGET_USD "$COST_CAP"
# Pro prompts use ~1.2k tokens per evaluation and 7-12k per Copilot question: allow a demo-hour burst;
# the daily USD cap stays the binding limit.
env_set BEDROCK_HOURLY_TOKEN_BUDGET "$HOURLY"
chmod 600 "$ENV_FILE"
compose up -d --no-build app
wait_healthy
log "now: $MODEL (in \$$IN/1K, out \$$OUT/1K, daily cap \$$COST_CAP, hourly tokens $HOURLY)"
curl -fsS --max-time 5 http://127.0.0.1:3000/api/health && echo
