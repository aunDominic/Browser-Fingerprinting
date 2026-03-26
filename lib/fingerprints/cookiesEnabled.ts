import { createFingerprintSignal } from "./hash"

export async function collectCookiesEnabledFingerprintSignal() {
  return createFingerprintSignal({
    id: "cookies-enabled",
    label: "Cookies Enabled",
    value: navigator.cookieEnabled ? "Enabled" : "Disabled",
    source: "client",
    group: "storage",
  })
}
