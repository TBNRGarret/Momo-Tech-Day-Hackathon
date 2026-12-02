/**
 * Route plumbing shared by the four AI routes, for both roles:
 *   front (Vercel, AI_UPSTREAM_URL set): validate, rate-limit, forward to EC2, fall back to local rules.
 *   host  (EC2): reject a bad secret, then run the existing Bedrock pipeline with per-source limits.
 */

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { logEvent, type FallbackReason } from "./bedrock-runtime.ts";
import type { AICallOptions } from "./index.ts";
import { forwardAI, inboundSource, upstreamTarget, type UpstreamTarget } from "./upstream.ts";
import { checkStudioLimit, clientId, type LimitClient } from "../risk-ops/copilot-limit.ts";

export const STUDIO_UPSTREAM_TIMEOUT_MS = 12_000;
export const COPILOT_UPSTREAM_TIMEOUT_MS = 16_000;

export interface AIRequestContext extends LimitClient {
  role: "front" | "host";
  source: "front" | "vercel" | "public";
  upstream?: UpstreamTarget;
  requestId?: string;
}

const noStore = { "Cache-Control": "no-store" };

/** Returns the request context, or a 401 response for a request with an invalid internal secret. */
export function aiRequestContext(headers: Headers): AIRequestContext | NextResponse {
  const upstream = upstreamTarget();
  // The front never trusts incoming Authorization or x-cs-* headers; it only adds its own when forwarding.
  if (upstream) return { role: "front", source: "front", upstream, tier: "trusted", client: clientId(headers) };
  const inbound = inboundSource(headers);
  if (inbound.source === "invalid") {
    logEvent("upstream.auth_failed", { outcome: "denied" });
    return NextResponse.json({ error: "Không xác thực được yêu cầu nội bộ." }, { status: 401, headers: noStore });
  }
  if (inbound.source === "vercel") {
    return { role: "host", source: "vercel", tier: "trusted", client: inbound.clientIp, requestId: inbound.requestId };
  }
  return { role: "host", source: "public", tier: "public", client: clientId(headers) };
}

export function forwardedHeaders(requestId: string) {
  return { ...noStore, "x-ai-upstream": "ec2", "x-cs-request-id": requestId };
}

interface StudioSpec<T> {
  route: string;
  parse: (body: unknown) => T | null;
  invalidMessage: string;
  failureMessage: string;
  /** Request body to send upstream (the route's own request contract). */
  forwardBody: (input: T) => unknown;
  run: (input: T, options: AICallOptions) => Promise<Record<string, unknown>>;
}

type WithEngine = { engine?: { provider?: string } & Record<string, unknown> };

/** Handles POST for /api/evaluate, /api/socratic and /api/policy. Response contracts are unchanged. */
export async function handleStudioRoute<T>(req: Request, spec: StudioSpec<T>) {
  const ctx = aiRequestContext(req.headers);
  if (ctx instanceof NextResponse) return ctx;
  const input = spec.parse(await req.json().catch(() => null));
  if (input === null) return NextResponse.json({ error: spec.invalidMessage }, { status: 400 });
  try {
    if (ctx.upstream) {
      const local = async (reason: FallbackReason) =>
        NextResponse.json(await spec.run(input, { skipReason: reason, requestId: randomUUID() }), { headers: noStore });
      if (!checkStudioLimit(ctx)) return local("rate_limited");
      const result = await forwardAI(ctx.upstream, spec.route, spec.forwardBody(input), ctx.client, STUDIO_UPSTREAM_TIMEOUT_MS);
      if (result.ok && result.status >= 200 && result.status < 300) {
        const body = result.json as WithEngine & Record<string, unknown>;
        if (body.engine && typeof body.engine === "object") body.engine = { ...body.engine, via: "ec2" };
        return NextResponse.json(body, { headers: forwardedHeaders(result.requestId) });
      }
      if (result.ok && result.status === 400) return NextResponse.json(result.json, { status: 400 });
      return local(result.ok && result.status === 429 ? "rate_limited" : "upstream");
    }

    const body = await spec.run(input, { allowModel: checkStudioLimit(ctx), requestId: ctx.requestId ?? randomUUID() }) as WithEngine;
    logEvent("api.request", {
      route: spec.route, source: ctx.source, requestId: ctx.requestId, outcome: "ok",
      engine: body.engine?.provider, fallbackReason: (body.engine as { fallbackReason?: string } | undefined)?.fallbackReason,
    });
    return NextResponse.json(body, { headers: noStore });
  } catch (error) {
    logEvent("api.error", { route: spec.route, outcome: "error", errorName: (error as Error)?.name });
    return NextResponse.json({ error: spec.failureMessage }, { status: 500 });
  }
}
