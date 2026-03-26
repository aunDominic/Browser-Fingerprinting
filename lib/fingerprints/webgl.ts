import { getWebGLFingerprintDebug } from "../webgl"
import { createFingerprintSignal } from "./hash"

export async function collectWebGLFingerprintSignal() {
  const webglFingerprint = await getWebGLFingerprintDebug()

  if (!webglFingerprint) {
    return createFingerprintSignal({
      id: "webgl",
      label: "WebGL Render Signature",
      value: "WebGL unsupported",
      source: "client",
      group: "browser",
      note: "This browser does not expose a working WebGL context.",
    })
  }

  return createFingerprintSignal({
    id: "webgl",
    label: "WebGL Render Signature",
    value: [
      `hash:${webglFingerprint.fingerprint}`,
      `vendor:${webglFingerprint.vendor}`,
      `renderer:${webglFingerprint.renderer}`,
      `version:${webglFingerprint.version}`,
      `glsl:${webglFingerprint.shadingLanguageVersion}`,
      `maxTextureSize:${webglFingerprint.maxTextureSize}`,
    ].join(" | "),
    source: "client",
    group: "browser",
    note: "Hash is derived from repeated WebGL shader renders plus reported renderer metadata.",
  })
}
