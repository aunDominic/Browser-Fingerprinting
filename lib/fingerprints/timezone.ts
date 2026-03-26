import { createFingerprintSignal } from "./hash"

function normalizeValue(value: string, fallback: string) {
  return value.trim() ? value : fallback
}

function formatTimezoneOffset(offsetMinutes: number) {
  const totalMinutes = offsetMinutes * -1
  const sign = totalMinutes >= 0 ? "+" : "-"
  const absoluteMinutes = Math.abs(totalMinutes)
  const hours = Math.floor(absoluteMinutes / 60)
  const minutes = absoluteMinutes % 60

  return `UTC${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
}

export async function collectTimezoneFingerprintSignal() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const timeZoneOffset = formatTimezoneOffset(new Date().getTimezoneOffset())

  return createFingerprintSignal({
    id: "timezone",
    label: "Timezone",
    value: `${normalizeValue(timeZone, "Unavailable")} | ${timeZoneOffset}`,
    source: "client",
    group: "environment",
  })
}
