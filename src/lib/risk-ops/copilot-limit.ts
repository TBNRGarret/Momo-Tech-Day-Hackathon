import { createHash } from "node:crypto";
import { isIP } from "node:net";

const minute = 60_000;

/**
 * Rate-limit tiers.
 *   public : browsers calling the host directly (EC2 backup URL)
 *   trusted: the Vercel front (keyed by end-user IP), and EC2 requests that carry the Vercel secret
 */
export type LimitTier = "public" | "trusted";
export interface LimitClient {
  tier: LimitTier;
  client: string;
}

const STUDIO = { public: { perClient: 10, total: 60 }, trusted: { perClient: 40, total: 240 } } as const;
// Copilot tiers share one global total per minute.
const COPILOT = { perClient: { public: 5, trusted: 12 }, total: 60 } as const;

export function createCopilotLimit() {
  return createRateLimit(COPILOT.perClient.trusted, COPILOT.total);
}

/** Fixed one-minute window: `perClientLimit` per client (overridable per call) and `totalMax` across all clients. */
export function createRateLimit(perClientLimit: number, totalMax: number) {
  let window = -1;
  let total = 0;
  const clients = new Map<string, number>();
  return (client: string, now: number, clientLimit = perClientLimit) => {
    const current = Math.floor(now / minute);
    if (window !== current) {
      clients.clear();
      total = 0;
      window = current;
    }
    const count = clients.get(client) ?? 0;
    if (count >= clientLimit || total >= totalMax) return false;
    clients.set(client, count + 1);
    total++;
    return true;
  };
}

// Reserve both counters together, including under concurrent function invocations.
const reserve = `
  if tonumber(redis.call('GET', KEYS[1]) or '0') >= tonumber(ARGV[1])
    or tonumber(redis.call('GET', KEYS[2]) or '0') >= tonumber(ARGV[2]) then return 0 end
  for i = 1, 2 do
    if redis.call('INCR', KEYS[i]) == 1 then redis.call('EXPIRE', KEYS[i], 120) end
  end
  return 1`;

/**
 * Client key for rate limiting. Forwarded headers are only trusted behind a known proxy:
 * Vercel, or TRUST_PROXY=1 when Caddy (which overwrites X-Forwarded-For for untrusted
 * clients) is the only way in. The right-most entry is the address the proxy saw.
 */
export function clientId(headers: Headers) {
  let ip = "";
  if (process.env.VERCEL === "1") ip = headers.get("x-vercel-forwarded-for")?.trim() ?? "";
  else if (process.env.TRUST_PROXY === "1") ip = headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "";
  return ip && isIP(ip) ? ip : "shared";
}

const publicClient = (headers: Headers): LimitClient => ({ tier: "public", client: clientId(headers) });

const studioLimits = {
  public: createRateLimit(STUDIO.public.perClient, STUDIO.public.total),
  trusted: createRateLimit(STUDIO.trusted.perClient, STUDIO.trusted.total),
};
export function checkStudioLimit(who: LimitClient) {
  return studioLimits[who.tier](who.client, Date.now());
}

const localCopilot = createRateLimit(COPILOT.perClient.trusted, COPILOT.total);
export async function checkCopilotLimit(headers: Headers, who: LimitClient = publicClient(headers)) {
  const now = Date.now();
  const perClient = COPILOT.perClient[who.tier];
  const key = who.tier + ":" + who.client;
  const retryAfter = Math.ceil((minute - now % minute) / 1000);
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token) return { allowed: localCopilot(key, now, perClient), retryAfter };
  if (!url || !token) throw new Error("Incomplete rate limit configuration");
  const prefix = "copilot:{" + Math.floor(now / minute) + "}:";
  const clientKey = createHash("sha256").update(key).digest("hex");
  const res = await fetch(url, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", reserve, 2, prefix + clientKey, prefix + "all", perClient, COPILOT.total]),
  });
  if (!res.ok) throw new Error("Rate limit store unavailable");
  const { result } = await res.json();
  if (result !== 0 && result !== 1) throw new Error("Invalid rate limit response");
  return { allowed: result === 1, retryAfter };
}
