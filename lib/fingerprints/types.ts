export type FingerprintSignalSource = "client" | "server"

export type FingerprintSignalGroup =
  | "headers"
  | "storage"
  | "environment"
  | "browser"

export type FingerprintSignal = {
  id: string
  label: string
  value: string
  fingerprint: string
  source: FingerprintSignalSource
  group: FingerprintSignalGroup
  note?: string
}

export type FingerprintSnapshot = {
  collectedAt: string
  fingerprint: string
  signals: FingerprintSignal[]
}
