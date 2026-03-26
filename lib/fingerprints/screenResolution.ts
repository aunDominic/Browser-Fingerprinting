import { createFingerprintSignal } from "./hash"

function getScreenFingerprintValue() {
  return [
    `${window.screen.width}x${window.screen.height}`,
    `${window.screen.availWidth}x${window.screen.availHeight} avail`,
    `${window.devicePixelRatio ?? 1} dpr`,
    `${window.screen.colorDepth}-bit color`,
  ].join(" | ")
}

export async function collectScreenResolutionFingerprintSignal() {
  return createFingerprintSignal({
    id: "screen-resolution",
    label: "Screen Resolution",
    value: getScreenFingerprintValue(),
    source: "client",
    group: "environment",
  })
}
