import { createHash } from "node:crypto";
import { isIP } from "node:net";

const perClient = 12;
const totalLimit = 60;
const minute = 60_000;

export function createCopilotLimit() {
  let window = -1;
  let total = 0;
  const clients = new Map<string, number>();
  return (client: string, now: number) => {
    const current = Math.floor(now / minute);
    if (window !== current) {
      clients.clear();
      total = 0;
      window = current;
    }
    const count = clients.get(client) ?? 0;
    if (count >= perClient || total >= totalLimit) return false;
    clients.set(client, count + 1);
    total++;
    return true;
  };
}

const localLimit = createCopilotLimit();
// Reserve both counters together, including under concurrent function invocations.
const reserve = `
  if tonumber(redis.call('GET', KEYS[1]) or '0') >= tonumber(ARGV[1])
    or tonumber(redis.call('GET', KEYS[2]) or '0') >= tonumber(ARGV[2]) then return 0 end
  for i = 1, 2 do
    if redis.call('INCR', KEYS[i]) == 1 then redis.call('EXPIRE', KEYS[i], 120) end
  end
  return 1`;

export async function checkCopilotLimit(headers: Headers) {
  const now = Date.now();
  const ip = process.env.VERCEL === "1" ? headers.get("x-vercel-forwarded-for")?.trim() : "";
  const client = ip && isIP(ip) ? ip : "shared";
  const retryAfter = Math.ceil((minute - now % minute) / 1000);
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token) return { allowed: localLimit(client, now), retryAfter };
  if (!url || !token) throw new Error("Incomplete rate limit configuration");
  const prefix = "copilot:{" + Math.floor(now / minute) + "}:";
  const clientKey = createHash("sha256").update(client).digest("hex");
  const res = await fetch(url, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", reserve, 2, prefix + clientKey, prefix + "all", perClient, totalLimit]),
  });
  if (!res.ok) throw new Error("Rate limit store unavailable");
  const { result } = await res.json();
  if (result !== 0 && result !== 1) throw new Error("Invalid rate limit response");
  return { allowed: result === 1, retryAfter };
}
