"use client";

import { useEffect, useState } from "react";
import { recordDecision, revokeWarning, warningFor, type Decision } from "./decisions";
import type { AmountVariant, PendingTransfer } from "../../types/risk-ops";

type Outcome = "stopped" | "confirmed";
interface DemoSession {
  decisions: Decision[];
  outcomes: Record<string, Outcome>;
}
const empty: DemoSession = { decisions: [], outcomes: {} };
const key = "cognitive-shield:checkout:v1";
const changed = "cognitive-shield:checkout-changed";
const cookieName = () => "cs_demo_" + (location.port || "web");

function sessionId() {
  return document.cookie.split("; ").find(part => part.startsWith(cookieName() + "="))?.split("=")[1];
}

const storageKey = (variant: AmountVariant) => variant === "fixed" ? key : key + ":" + variant;

function readSession(variant: AmountVariant): DemoSession {
  const id = sessionId();
  const raw = localStorage.getItem(storageKey(variant));
  if (!id || !raw) return empty;
  const saved = JSON.parse(raw);
  return saved.id === id ? saved.state : empty;
}

async function update(variant: AmountVariant, change?: (s: DemoSession) => DemoSession) {
  // Serialize read/modify/write, including when two demo tabs are open.
  await navigator.locks.request(key, () => {
    let id = sessionId();
    if (!id) {
      id = crypto.randomUUID();
      document.cookie = cookieName() + "=" + id + "; Path=/; SameSite=Strict";
      if (sessionId() !== id) throw new Error("Phiên mô phỏng không lưu được.");
    }
    localStorage.setItem(storageKey(variant), JSON.stringify({ id, state: change ? change(readSession(variant)) : empty }));
    window.dispatchEvent(new Event(changed));
  });
}

export const approve = (variant: AmountVariant, decision: Decision) => update(variant, s => ({ ...s, decisions: recordDecision(s.decisions, decision) }));
export const replay = (variant: AmountVariant) => update(variant);
export const revoke = (variant: AmountVariant, decision: Decision, at: string) => update(variant, s => ({...s, decisions: revokeWarning(s.decisions, decision, at)}));
export const transferKey = (t: PendingTransfer) => t.id + "/" + t.toWalletId;
export const finishTransfer = (variant: AmountVariant, t: PendingTransfer, outcome: Outcome, sawWarning: boolean) => update(variant, s => {
  const id = transferKey(t);
  if (s.outcomes[id]) return s;
  if (Boolean(warningFor(t, s.decisions)) !== sawWarning) {
    throw new Error("Quyết định vừa thay đổi. Vui lòng kiểm tra lại lệnh.");
  }
  return { ...s, outcomes: { ...s.outcomes, [id]: outcome } };
});

export function useDemoSession(variant: AmountVariant) {
  const [session, setSession] = useState<DemoSession | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    function refresh() {
      try { setSession(readSession(variant)); setError(""); }
      catch { setSession(null); setError("Không đọc được phiên mô phỏng. Hãy phát lại để bắt đầu phiên mới."); }
    }
    refresh();
    window.addEventListener(changed, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener(changed, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [variant]);
  async function run(save: () => Promise<void>) {
    try { await save(); } catch { setError("Không lưu được thay đổi. Hãy kiểm tra quyền lưu trữ của trình duyệt rồi thử lại."); }
  }
  return { session, error, run };
}
