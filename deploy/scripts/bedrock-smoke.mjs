// In-container check that the app's network path reaches IMDS, gets IAM role credentials,
// and completes one tiny Bedrock Converse call. Prints JSON; never prints secrets.
// Run on EC2:  sudo docker compose exec app node scripts/bedrock-smoke.mjs
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const region = process.env.AWS_REGION || "us-east-1";
const modelId = process.env.BEDROCK_MODEL_ID || "us.amazon.nova-lite-v1:0";
const report = { region, modelId, staticKeysInEnv: Boolean(process.env.AWS_ACCESS_KEY_ID) };

async function instanceProfile() {
  const base = "http://169.254.169.254/latest";
  const token = await fetch(base + "/api/token", {
    method: "PUT", headers: { "X-aws-ec2-metadata-token-ttl-seconds": "60" }, signal: AbortSignal.timeout(2000),
  }).then((r) => (r.ok ? r.text() : Promise.reject(new Error("IMDSv2 token HTTP " + r.status))));
  const info = await fetch(base + "/meta-data/iam/info", {
    headers: { "X-aws-ec2-metadata-token": token }, signal: AbortSignal.timeout(2000),
  }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("iam/info HTTP " + r.status))));
  return info.InstanceProfileArn;
}

try {
  report.imds = { instanceProfileArn: await instanceProfile() };
} catch (error) {
  report.imds = { error: error.message };
}

const client = new BedrockRuntimeClient({ region });
try {
  const creds = await client.config.credentials();
  report.credentials = {
    kind: creds.accessKeyId.startsWith("ASIA") ? "temporary (IAM role)" : "long-term access key",
    accessKeyIdPrefix: creds.accessKeyId.slice(0, 4),
    expiresAt: creds.expiration ? new Date(creds.expiration).toISOString() : null,
  };
  const started = Date.now();
  const res = await client.send(new ConverseCommand({
    modelId,
    messages: [{ role: "user", content: [{ text: 'Reply with exactly this JSON and nothing else: {"ok":true}' }] }],
    inferenceConfig: { maxTokens: 20, temperature: 0 },
  }), { abortSignal: AbortSignal.timeout(15000) });
  report.converse = {
    latencyMs: Date.now() - started,
    stopReason: res.stopReason,
    usage: res.usage,
    requestId: res.$metadata?.requestId,
    text: (res.output?.message?.content ?? []).map((b) => b.text ?? "").join("").slice(0, 80),
  };
  report.result = "PASS";
} catch (error) {
  report.result = "FAIL";
  report.error = { name: error.name, message: String(error.message).slice(0, 200), httpStatus: error.$metadata?.httpStatusCode };
  process.exitCode = 1;
}
console.log(JSON.stringify(report, null, 2));
