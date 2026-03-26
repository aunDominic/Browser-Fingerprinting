import { headers } from "next/headers"
import { DashboardPage } from "../components/DashboardPage"
import { collectHttpFingerprintSignals } from "../lib/fingerprints/http"
import { collectTlsFingerprintSignal } from "../lib/fingerprints/tls"

export default async function HomePage() {
  const requestHeaders = await headers()
  const [httpSignals, tlsSignal] = await Promise.all([
    collectHttpFingerprintSignals(requestHeaders),
    collectTlsFingerprintSignal(requestHeaders),
  ])
  const initialServerSignals = [...httpSignals, tlsSignal]

  return <DashboardPage initialServerSignals={initialServerSignals} />
}
