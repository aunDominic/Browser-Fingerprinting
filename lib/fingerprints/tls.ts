import { createFingerprintSignal } from "./hash"
import type { FingerprintSignal } from "./types"

type HeaderStore = Pick<Headers, "get">

const TLS_VERSION_HEADER_NAMES = [
  "x-forwarded-tls-version",
  "x-ssl-protocol",
  "ssl-protocol",
  "x-tls-version",
]

const TLS_CIPHER_HEADER_NAMES = [
  "x-forwarded-tls-cipher",
  "x-ssl-cipher",
  "ssl-cipher",
  "x-tls-cipher",
]

const TLS_JA3_HEADER_NAMES = [
  "cf-ja3-hash",
  "x-ja3-fingerprint",
  "ja3",
  "x-amzn-ja3-fingerprint",
]

const TLS_ALPN_HEADER_NAMES = ["x-forwarded-alpn", "x-alpn", "x-forwarded-http-version"]
const TLS_SCHEME_HEADER_NAMES = ["x-forwarded-proto", "x-forwarded-ssl", "front-end-https"]

function getFirstHeaderValue(headerStore: HeaderStore, headerNames: readonly string[]) {
  for (const headerName of headerNames) {
    const value = headerStore.get(headerName)

    if (value) {
      return value
    }
  }

  return null
}

function getTlsScheme(headerStore: HeaderStore) {
  const forwardedScheme = getFirstHeaderValue(headerStore, TLS_SCHEME_HEADER_NAMES)

  if (forwardedScheme) {
    if (forwardedScheme === "on") {
      return "https"
    }

    return forwardedScheme
  }

  const cloudflareVisitor = headerStore.get("cf-visitor")

  if (!cloudflareVisitor) {
    return null
  }

  try {
    const parsed = JSON.parse(cloudflareVisitor) as { scheme?: string }
    return parsed.scheme ?? null
  } catch {
    return cloudflareVisitor
  }
}

export async function collectTlsFingerprintSignal(
  headerStore: HeaderStore,
): Promise<FingerprintSignal> {
  const ja3 = getFirstHeaderValue(headerStore, TLS_JA3_HEADER_NAMES)
  const tlsVersion = getFirstHeaderValue(headerStore, TLS_VERSION_HEADER_NAMES)
  const tlsCipher = getFirstHeaderValue(headerStore, TLS_CIPHER_HEADER_NAMES)
  const alpn = getFirstHeaderValue(headerStore, TLS_ALPN_HEADER_NAMES)
  const scheme = getTlsScheme(headerStore)

  if (ja3) {
    return createFingerprintSignal({
      id: "tls-handshake",
      label: "TLS Handshake",
      value: ja3,
      source: "server",
      group: "headers",
      note: "Forwarded JA3-style TLS fingerprint from the edge or reverse proxy.",
    })
  }

  const metadataParts = [
    scheme ? `scheme=${scheme}` : null,
    tlsVersion ? `version=${tlsVersion}` : null,
    tlsCipher ? `cipher=${tlsCipher}` : null,
    alpn ? `alpn=${alpn}` : null,
  ].filter((part): part is string => part !== null)

  if (metadataParts.length > 0) {
    return createFingerprintSignal({
      id: "tls-handshake",
      label: "TLS Handshake",
      value: metadataParts.join("; "),
      source: "server",
      group: "headers",
      note: "Derived from TLS metadata headers forwarded by the edge or reverse proxy. Raw ClientHello fields are not exposed in this Next.js runtime.",
    })
  }

  return createFingerprintSignal({
    id: "tls-handshake",
    label: "TLS Handshake",
    value: "Unavailable",
    source: "server",
    group: "headers",
    note: "No TLS handshake metadata was forwarded to the app server. Raw TLS socket data is not exposed here.",
  })
}
