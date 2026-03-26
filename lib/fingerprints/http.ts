import { createFingerprintSignal } from "./hash"
import type { FingerprintSignal } from "./types"

type HeaderStore = Pick<Headers, "get">

const HTTP_ACCEPT_HEADERS = [
  { id: "http-accept", label: "Accept", headerName: "accept" },
  {
    id: "http-accept-language",
    label: "Accept-Language",
    headerName: "accept-language",
  },
  {
    id: "http-accept-encoding",
    label: "Accept-Encoding",
    headerName: "accept-encoding",
  },
] as const

function normalizeHeaderValue(value: string | null) {
  if (!value) {
    return "Unavailable"
  }

  return value
}

export async function collectHttpFingerprintSignals(
  headerStore: HeaderStore,
): Promise<FingerprintSignal[]> {
  return Promise.all(
    HTTP_ACCEPT_HEADERS.map(({ id, label, headerName }) =>
      createFingerprintSignal({
        id,
        label,
        value: normalizeHeaderValue(headerStore.get(headerName)),
        source: "server",
        group: "headers",
      }),
    ),
  )
}
