import { createFingerprintSignal } from "./hash"

const STORAGE_PROBE_KEY = "__fp_supercookie_probe__"

function readCookieValue(key: string) {
  const cookie = document.cookie
    .split("; ")
    .find(entry => entry.startsWith(`${key}=`))

  return cookie ? decodeURIComponent(cookie.split("=").slice(1).join("=")) : null
}

function cleanupStorageProbe() {
  document.cookie = `${STORAGE_PROBE_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`
  window.localStorage.removeItem(STORAGE_PROBE_KEY)
  window.sessionStorage.removeItem(STORAGE_PROBE_KEY)
}

async function probeIndexedDb() {
  if (!("indexedDB" in window)) {
    return "unsupported"
  }

  return new Promise<string>(resolve => {
    const request = window.indexedDB.open(STORAGE_PROBE_KEY, 1)

    request.onerror = () => resolve("blocked")
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("probe")) {
        request.result.createObjectStore("probe")
      }
    }
    request.onsuccess = () => {
      request.result.close()

      const deleteRequest = window.indexedDB.deleteDatabase(STORAGE_PROBE_KEY)
      deleteRequest.onerror = () => resolve("open")
      deleteRequest.onsuccess = () => resolve("open")
      deleteRequest.onblocked = () => resolve("open")
    }
  })
}

async function getSupercookieFingerprintValue() {
  const probeValue = crypto.randomUUID()
  const surfaceStates: string[] = []
  let echoedSurfaces = 0

  try {
    document.cookie = `${STORAGE_PROBE_KEY}=${encodeURIComponent(probeValue)}; path=/; SameSite=Lax`
    const cookieEcho = readCookieValue(STORAGE_PROBE_KEY) === probeValue
    surfaceStates.push(`cookie:${cookieEcho ? "read-write" : "blocked"}`)
    if (cookieEcho) {
      echoedSurfaces += 1
    }
  } catch {
    surfaceStates.push("cookie:error")
  }

  try {
    window.localStorage.setItem(STORAGE_PROBE_KEY, probeValue)
    const storageEcho = window.localStorage.getItem(STORAGE_PROBE_KEY) === probeValue
    surfaceStates.push(`localStorage:${storageEcho ? "read-write" : "blocked"}`)
    if (storageEcho) {
      echoedSurfaces += 1
    }
  } catch {
    surfaceStates.push("localStorage:error")
  }

  try {
    window.sessionStorage.setItem(STORAGE_PROBE_KEY, probeValue)
    const storageEcho = window.sessionStorage.getItem(STORAGE_PROBE_KEY) === probeValue
    surfaceStates.push(`sessionStorage:${storageEcho ? "read-write" : "blocked"}`)
    if (storageEcho) {
      echoedSurfaces += 1
    }
  } catch {
    surfaceStates.push("sessionStorage:error")
  }

  surfaceStates.push(`indexedDB:${await probeIndexedDb()}`)
  cleanupStorageProbe()

  return {
    value: `${surfaceStates.join(" | ")} | shared-token echo ${echoedSurfaces}/3`,
    note: "This partial probe checks whether a shared identifier can be echoed across common client storage surfaces.",
  }
}

export async function collectSupercookieFingerprintSignal() {
  const supercookieFingerprint = await getSupercookieFingerprintValue()

  return createFingerprintSignal({
    id: "supercookie-profile",
    label: "Partial Supercookie Test",
    value: supercookieFingerprint.value,
    source: "client",
    group: "storage",
    note: supercookieFingerprint.note,
  })
}
