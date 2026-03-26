import { createFingerprintSignal } from "./hash"

function extractPluginVersion(plugin: Plugin) {
  const versionMatch = `${plugin.description} ${plugin.filename}`.match(/\d+(?:\.\d+)+/)

  return versionMatch?.[0] ?? "unknown"
}

function getPluginFingerprintValue() {
  if (!("plugins" in navigator)) {
    return {
      value: "Plugin enumeration unavailable",
      note: "This browser does not expose navigator.plugins.",
    }
  }

  const plugins = Array.from(navigator.plugins)

  if (plugins.length === 0) {
    return {
      value: "No plugins reported",
      note: "Modern browsers may intentionally reduce plugin visibility.",
    }
  }

  return {
    value: plugins
      .map(plugin => {
        const mimeTypes = Array.from({ length: plugin.length }, (_, index) => plugin.item(index))
          .filter((mimeType): mimeType is MimeType => mimeType !== null)
          .map(mimeType => `${mimeType.type} (${mimeType.suffixes || "no-suffix"})`)
          .join(", ")

        return [
          plugin.name,
          `version:${extractPluginVersion(plugin)}`,
          `file:${plugin.filename || "none"}`,
          `desc:${plugin.description || "none"}`,
          `mime:${mimeTypes || "none"}`,
        ].join(" | ")
      })
      .join(" || "),
    note: "Version tokens are inferred from exposed plugin description and filename fields.",
  }
}

export async function collectPluginFingerprintSignal() {
  const pluginFingerprint = getPluginFingerprintValue()

  return createFingerprintSignal({
    id: "plugins",
    label: "Plugins / MIME Types",
    value: pluginFingerprint.value,
    source: "client",
    group: "browser",
    note: pluginFingerprint.note,
  })
}
