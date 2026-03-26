import { createFingerprintSignal } from "./hash"

function normalizeValue(value: string, fallback: string) {
  return value.trim() ? value : fallback
}

export async function collectUserAgentFingerprintSignal() {
  return createFingerprintSignal({
    id: "user-agent",
    label: "User Agent",
    value: normalizeValue(navigator.userAgent, "Unavailable"),
    source: "client",
    group: "browser",
  })
}
