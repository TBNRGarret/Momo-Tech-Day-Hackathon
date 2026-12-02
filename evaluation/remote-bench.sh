#!/usr/bin/env bash
# Runs the benchmark on the EC2 host in a throwaway container built from the deployed image.
# The container uses host networking (IMDS -> IAM role credentials), runs as the unprivileged
# node user with a read-only root filesystem, and only writes to ~/cs-bench/evaluation/results.
# It does not touch the running app container, its cache, limits or token counters.
# Invoked by evaluation/run-remote.ps1 with BENCH_ARGS set; the source bundle is ~/cs-bench.tgz.
set -euo pipefail
BENCH_DIR="$HOME/cs-bench"
mkdir -p "$BENCH_DIR"
if [ -f "$HOME/cs-bench.tgz" ]; then
  rm -rf "$BENCH_DIR/src" "$BENCH_DIR/evaluation/runner" "$BENCH_DIR/evaluation/datasets" "$BENCH_DIR/work"
  tar -xzf "$HOME/cs-bench.tgz" -C "$BENCH_DIR"
  rm -f "$HOME/cs-bench.tgz"
fi
mkdir -p "$BENCH_DIR/evaluation/results"
TAG="$(grep -E '^IMAGE_TAG=' "$HOME/cognitive-shield/deploy/.env" | cut -d= -f2-)"
IMAGE="cognitive-shield:$TAG"
echo "image: $IMAGE  node: $(sudo docker run --rm "$IMAGE" node --version)"
# shellcheck disable=SC2086
sudo docker run --rm --network host --user 1000:1000 --read-only --tmpfs /tmp \
  --memory 512m --cpus 1 \
  -v "$BENCH_DIR":/app/bench -w /app/bench \
  -e AWS_REGION=us-east-1 -e NODE_NO_WARNINGS=1 \
  "$IMAGE" node --experimental-strip-types "${BENCH_SCRIPT:-evaluation/runner/run.mjs}" ${BENCH_ARGS:-}
