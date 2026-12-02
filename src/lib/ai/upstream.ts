/**
 * Hybrid deployment: the Vercel front forwards the four AI routes to the EC2 app,
 * which calls Bedrock with its IAM role.
 *
 *   Vercel: AI_UPSTREAM_URL + AI_UPSTREAM_SECRET  -> forwardAI()
 *   EC2:    AI_UPSTREAM_SECRET                    -> inboundSource()
 *
 * The secret only travels in the Authorization header (Caddy redacts it in access logs)
 * and is never logged, echoed or returned.
 */

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { logEvent } from "./bedrock-runtime.ts";

const MIN_SECRET_LENGTH = 32;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The configured shared secret, or undefined when missing or too short to be safe. */
export function upstreamSecret() {
  const secret = process.env.AI_UPSTREAM_SECRET?.trim();
  return secret && secret.length >= MIN_SECRET_LENGTH ? secret : undefined;
}

const digest = (value: string) => createHash("sha256").update(value).digest();

export type InboundSource =
  | { source: "public" }
  | { source: "vercel"; clientIp: string; requestId?: string }
  | { source: "invalid" };

/**
 * Classifies a request arriving at the host that calls Bedrock.
 * No Authorization header: a public (backup demo) browser request.
 * Correct bearer secret: the Vercel front; its forwarded end-user IP is trusted.
 * Any other Authorization value: rejected.
 */
export function inboundSource(headers: Headers): InboundSource {
  const auth = headers.get("authorization");
  if (auth === null) return { source: "public" };
  const secret = upstreamSecret();
  const presented = /^Bearer (\S+)$/.exec(auth.trim())?.[1];
  // Compare fixed-length digests so neither length nor content leaks through timing.
  if (!secret || !presented || !timingSafeEqual(digest(presented), digest(secret))) return { source: "invalid" };
  const ip = headers.get("x-cs-client-ip")?.trim() ?? "";
  const requestId = headers.get("x-cs-request-id")?.trim() ?? "";
  return { source: "vercel", clientIp: isIP(ip) ? ip : "shared-vercel", requestId: UUID.test(requestId) ? requestId : undefined };
}

export interface UpstreamTarget {
  origin: string;
  host: string;
  secret: string;
}

/** Forwarding target, or undefined (forwarding off). HTTPS only, except loopback for local tests. */
export function upstreamTarget(): UpstreamTarget | undefined {
  const raw = process.env.AI_UPSTREAM_URL?.trim();
  const secret = upstreamSecret();
  if (!raw || !secret) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) return undefined;
  if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) return undefined;
  return { origin: url.origin, host: url.host, secret };
}

export type ForwardResult =
  | { ok: true; status: number; json: Record<string, unknown>; retryAfter?: string; requestId: string; latencyMs: number }
  | { ok: false; reason: "timeout" | "network" | "auth" | "server" | "invalid_json"; status?: number; requestId: string; latencyMs: number };

/**
 * POSTs an already-validated body to the same route on the upstream host.
 * 2xx, 400 and 429 with a JSON body are returned as received; everything else is a failure
 * the caller turns into the local-rule fallback.
 */
export async function forwardAI(target: UpstreamTarget, route: string, body: unknown, clientIp: string | undefined, timeoutMs: number): Promise<ForwardResult> {
  const requestId = randomUUID();
  const started = Date.now();
  const signal = AbortSignal.timeout(timeoutMs);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: "Bearer " + target.secret,
    "x-cs-request-id": requestId,
  };
  if (clientIp && isIP(clientIp)) headers["x-cs-client-ip"] = clientIp;

  type Partial = ForwardResult extends infer R ? R extends unknown ? Omit<R, "requestId" | "latencyMs"> : never : never;
  const finish = (result: Partial): ForwardResult => {
    const done = { ...result, requestId, latencyMs: Date.now() - started } as ForwardResult;
    logEvent("upstream.call", {
      route, host: target.host, requestId, latencyMs: done.latencyMs,
      status: done.status, outcome: done.ok ? "ok" : done.reason,
    });
    return done;
  };

  let response: Response;
  try {
    response = await fetch(target.origin + route, {
      method: "POST", cache: "no-store", redirect: "error", headers, body: JSON.stringify(body), signal,
    });
  } catch (error) {
    const name = (error as Error)?.name;
    return finish({ ok: false, reason: signal.aborted || name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" });
  }

  const status = response.status;
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    if (signal.aborted) return finish({ ok: false, reason: "timeout", status });
  }
  const isObject = typeof json === "object" && json !== null && !Array.isArray(json);
  if ((response.ok || status === 400 || status === 429) && isObject) {
    return finish({ ok: true, status, json: json as Record<string, unknown>, retryAfter: response.headers.get("retry-after") ?? undefined });
  }
  if (status === 401 || status === 403) return finish({ ok: false, reason: "auth", status });
  if (response.ok) return finish({ ok: false, reason: "invalid_json", status });
  return finish({ ok: false, reason: "server", status });
}
