import { NextResponse } from "next/server";
import { bedrockConfig, bedrockUsageToday } from "@/lib/ai/bedrock-runtime";
import { upstreamSecret, upstreamTarget } from "@/lib/ai/upstream";
import { escalationEnabled } from "@/lib/ai/decision-policy";

export const dynamic = "force-dynamic";

const startedAt = Date.now();

/** Liveness for Docker and the deploy script. Does not call Bedrock and exposes no secrets. */
export function GET() {
  const cfg = bedrockConfig();
  const upstream = upstreamTarget();
  const usage = cfg.enabled ? bedrockUsageToday() : undefined;
  return NextResponse.json({
    status: "ok",
    release: process.env.RELEASE_TAG || process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "dev",
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    ai: {
      studio: upstream ? "forward" : cfg.enabled ? "bedrock" : "heuristic",
      copilot: upstream ? "forward" : process.env.RISK_OPS_PROVIDER || "bedrock",
      forwarding: { enabled: Boolean(upstream), ...(upstream ? { host: upstream.host } : {}) },
      // The escalation decision runs where Bedrock runs; on the Vercel front this is not authoritative.
      ...(!upstream ? { escalation: { enabled: escalationEnabled() } } : {}),
      ...(!upstream ? { inboundAuth: Boolean(upstreamSecret()) } : {}),
      ...(usage ? {
        modelId: cfg.modelId, region: cfg.region, callsToday: usage.calls, tokensToday: usage.tokens,
        tokensThisHour: usage.tokensThisHour, estCostTodayUsd: Number(usage.costUsd.toFixed(6)),
        inFlight: usage.inFlight, circuitOpen: usage.circuitOpen,
        budgets: { daily: cfg.dailyTokenBudget, hourly: cfg.hourlyTokenBudget, maxConcurrency: cfg.maxConcurrency,
          ...(Number.isFinite(cfg.dailyCostBudgetUsd) ? { dailyCostUsd: cfg.dailyCostBudgetUsd } : {}) },
      } : {}),
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
