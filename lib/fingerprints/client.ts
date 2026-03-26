import { collectCookiesEnabledFingerprintSignal } from "./cookiesEnabled"
import { collectPluginFingerprintSignal } from "./plugins"
import { collectScreenResolutionFingerprintSignal } from "./screenResolution"
import { collectSupercookieFingerprintSignal } from "./supercookieProfile"
import { collectSystemFontsFingerprintSignal } from "./systemFonts"
import { collectTimezoneFingerprintSignal } from "./timezone"
import { collectUserAgentFingerprintSignal } from "./userAgent"
import { collectWebGLFingerprintSignal } from "./webgl"
import type { FingerprintSignal } from "./types"

export async function collectClientFingerprintSignals(): Promise<FingerprintSignal[]> {
  return Promise.all([
    collectUserAgentFingerprintSignal(),
    collectCookiesEnabledFingerprintSignal(),
    collectScreenResolutionFingerprintSignal(),
    collectTimezoneFingerprintSignal(),
    collectPluginFingerprintSignal(),
    collectSystemFontsFingerprintSignal(),
    collectWebGLFingerprintSignal(),
    collectSupercookieFingerprintSignal(),
  ])
}
