import type { FingerprintSignal, FingerprintSnapshot } from "./types"

const encoder = new TextEncoder()

export async function hashString(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value))

  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
}

export async function createFingerprintSignal(
  signal: Omit<FingerprintSignal, "fingerprint">,
): Promise<FingerprintSignal> {
  return {
    ...signal,
    fingerprint: await hashString(signal.value),
  }
}

export async function createFingerprintSnapshot(
  signals: FingerprintSignal[],
): Promise<FingerprintSnapshot> {
  const canonicalValue = signals
    .map(signal => `${signal.id}:${signal.value}`)
    .join("\n")

  return {
    collectedAt: new Date().toISOString(),
    fingerprint: await hashString(canonicalValue),
    signals,
  }
}
