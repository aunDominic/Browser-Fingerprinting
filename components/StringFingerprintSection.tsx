"use client"

import type { FingerprintSignal } from "../lib/fingerprints/types"

type StringFingerprintSectionProps = {
  fingerprint: string | null
  isLoading: boolean
  signals: FingerprintSignal[]
}

function shortenHash(hash: string, length = 16) {
  return hash.slice(0, length).toUpperCase()
}

function SignalBlock({ signal }: { signal: FingerprintSignal }) {
  return (
    <div className="signalItem">
      <div className="signalItemHead">
        <span className="microLabel">{signal.label}</span>
        <span className={`statusTag ${signal.source === "server" ? "tone-warning" : "tone-neutral"}`}>
          {signal.source.toUpperCase()}
        </span>
      </div>
      <p className="signalValue">{signal.value}</p>
      {signal.note ? <p className="signalNote">{signal.note}</p> : null}
    </div>
  )
}

export function StringFingerprintSection({
  fingerprint,
  isLoading,
  signals,
}: StringFingerprintSectionProps) {
  const headerSignals = signals.filter(signal => signal.group === "headers")
  const storageSignals = signals.filter(signal => signal.group === "storage")
  const environmentSignals = signals.filter(signal => signal.group === "environment")
  const browserSignals = signals.filter(signal => signal.group === "browser")

  return (
    <>
      <article className="panel span-4">
        <div className="panelHeader">
          <span className="microLabel">String Fingerprint</span>
          <span className={`statusTag ${isLoading ? "tone-warning" : "tone-positive"}`}>
            {isLoading ? "COLLECTING" : "LIVE"}
          </span>
        </div>
        <p className="metricValue">
          {fingerprint ? shortenHash(fingerprint, 18) : "COLLECTING"}
        </p>
        <div className="inlineMeta">
          <span>{signals.length} SIGNALS</span>
          <span>SHA-256 HASH</span>
        </div>
        <p className="panelNote">
          Combined fingerprint over server-visible request headers and TLS metadata plus
          client-visible browser, environment, font, plugin, and storage strings.
        </p>
      </article>

      <article className="panel span-4">
        <div className="panelHeader">
          <span className="microLabel">Server Request Signals</span>
          <span className="statusTag tone-warning">SERVER</span>
        </div>
        <div className="signalStack">
          {headerSignals.map(signal => (
            <SignalBlock key={signal.id} signal={signal} />
          ))}
        </div>
      </article>

      <article className="panel span-4">
        <div className="panelHeader">
          <span className="microLabel">Storage Profile</span>
          <span className={`statusTag ${isLoading ? "tone-warning" : "tone-neutral"}`}>
            {isLoading ? "PARTIAL" : "READY"}
          </span>
        </div>
        <div className="signalStack">
          {storageSignals.map(signal => (
            <SignalBlock key={signal.id} signal={signal} />
          ))}
        </div>
      </article>

      <article className="panel span-7 tallPanel">
        <div className="panelHeader">
          <span className="microLabel">Browser String Values</span>
          <span className="microMeta">
            {browserSignals.length + environmentSignals.length} CLIENT SIGNALS
          </span>
        </div>

        <div className="signalCardGrid">
          {[...browserSignals, ...environmentSignals].map(signal => (
            <div className="signalCard" key={signal.id}>
              <span className="microLabel">{signal.label}</span>
              <p className="signalCardValue">{signal.value}</p>
              <p className="signalHash">HASH {shortenHash(signal.fingerprint)}</p>
              {signal.note ? <p className="signalNote">{signal.note}</p> : null}
            </div>
          ))}
        </div>
      </article>

      <article className="panel span-5 tallPanel">
        <div className="panelHeader">
          <span className="microLabel">String Fingerprint Ledger</span>
          <span className="microMeta">{signals.length} ROWS</span>
        </div>

        <div className="ledgerTable ledgerTableSignals">
          <div className="ledgerHead">
            <span>SIGNAL</span>
            <span>SOURCE</span>
            <span>HASH</span>
            <span>VALUE</span>
          </div>

          {signals.map(signal => (
            <div className="ledgerRow ledgerRowWrap" key={signal.id}>
              <span>{signal.label}</span>
              <span>{signal.source.toUpperCase()}</span>
              <span className="hashCell">{shortenHash(signal.fingerprint)}</span>
              <span>{signal.value}</span>
            </div>
          ))}
        </div>
      </article>
    </>
  )
}
