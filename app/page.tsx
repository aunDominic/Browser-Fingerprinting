"use client"

import { useEffect, useState } from "react"
import {
  getAudioFingerprint,
  type AudioFingerprintResult,
  uploadAudioFingerprint,
} from "../lib/audio"
import { getCanvasFingerprint } from "../lib/canvas"

const WAVEFORM_WIDTH = 960
const WAVEFORM_HEIGHT = 240

type UploadState =
  | { status: "idle"; detail: null }
  | { status: "uploading"; detail: string }
  | { status: "saved"; detail: string }
  | { status: "failed"; detail: string }

type RuntimeInfo = {
  userAgent: string
  language: string
  hardwareConcurrency: number | null
  pixelRatio: number | null
}

function clampWaveValue(value: number) {
  return Math.max(-1, Math.min(1, value))
}

function getWaveY(value: number) {
  const normalizedValue = clampWaveValue(value)
  return WAVEFORM_HEIGHT / 2 - normalizedValue * (WAVEFORM_HEIGHT * 0.42)
}

function buildWaveformPath(waveform: number[]) {
  if (waveform.length === 0) {
    return ""
  }

  return waveform
    .map((value, index) => {
      const x = (index / Math.max(waveform.length - 1, 1)) * WAVEFORM_WIDTH
      const y = getWaveY(value)

      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(" ")
}

function formatNumber(value: number, digits = 8) {
  return value.toFixed(digits)
}

function buildCodePreview(audioFingerprint: AudioFingerprintResult | null) {
  if (!audioFingerprint) {
    return `const context = new OfflineAudioContext(1, 5000, 44100)
const oscillator = context.createOscillator()
const compressor = context.createDynamicsCompressor()

oscillator.type = "triangle"
oscillator.frequency.value = 1000

const renderedBuffer = await context.startRendering()
const samples = renderedBuffer.getChannelData(0)

let sum = 0
for (let i = 0; i < samples.length; i += 1) {
  sum += Math.abs(samples[i])
}`
  }

  const sampleArray = audioFingerprint.rawSamplePreview
    .map(value => `  ${formatNumber(value)},`)
    .join("\n")

  const summationLines = audioFingerprint.samplePoints
    .slice(0, 6)
    .map(
      point =>
        `sum += Math.abs(samples[${point.index}]) // ${formatNumber(point.value)} -> ${formatNumber(point.absoluteValue)}`,
    )
    .join("\n")

  return `const samples = [
${sampleArray}
]

let sum = 0
${summationLines}
// ...repeat for all ${audioFingerprint.sampleCount} samples

const fingerprint = ${formatNumber(audioFingerprint.fingerprint)}`
}

function getUploadTone(status: UploadState["status"]) {
  if (status === "saved") {
    return "positive"
  }

  if (status === "failed") {
    return "negative"
  }

  if (status === "uploading") {
    return "warning"
  }

  return "neutral"
}

export default function HomePage() {
  const [canvasFingerprint, setCanvasFingerprint] = useState<number | null>(null)
  const [canvasSupported, setCanvasSupported] = useState(true)
  const [audioFingerprint, setAudioFingerprint] = useState<AudioFingerprintResult | null>(null)
  const [audioSupported, setAudioSupported] = useState(true)
  const [uploadState, setUploadState] = useState<UploadState>({
    status: "idle",
    detail: null,
  })
  const [runtimeInfo, setRuntimeInfo] = useState<RuntimeInfo>({
    userAgent: "",
    language: "",
    hardwareConcurrency: null,
    pixelRatio: null,
  })

  useEffect(() => {
    setRuntimeInfo({
      userAgent: navigator.userAgent,
      language: navigator.language,
      hardwareConcurrency: navigator.hardwareConcurrency ?? null,
      pixelRatio: window.devicePixelRatio ?? null,
    })

    void getCanvasFingerprint().then(result => {
      if (result === null) {
        setCanvasSupported(false)
        console.warn("Canvas fingerprinting is not supported in this browser.")
        return
      }

      setCanvasFingerprint(result)
      console.log("Canvas fingerprint:", result)
    })

    void getAudioFingerprint().then(async result => {
      if (result === null) {
        setAudioSupported(false)
        console.warn("OfflineAudioContext is not supported in this browser.")
        return
      }

      setAudioFingerprint(result)
      console.log("Audio fingerprint details:", result)

      try {
        setUploadState({
          status: "uploading",
          detail: "QUEUEING AUDIO HASH FOR BLOB WRITE",
        })

        const blob = await uploadAudioFingerprint(result.fingerprint)
        console.log("Saved fingerprint to Blob:", blob)
        setUploadState({
          status: "saved",
          detail: blob.pathname ?? blob.url ?? "BLOB WRITE COMPLETE",
        })
      } catch (error) {
        console.error("Failed to save fingerprint to Blob.", error)
        setUploadState({
          status: "failed",
          detail: error instanceof Error ? error.message.toUpperCase() : "UPLOAD FAILED",
        })
      }
    })
  }, [])

  const waveformPath = audioFingerprint
    ? buildWaveformPath(audioFingerprint.waveform)
    : ""
  const codePreview = buildCodePreview(audioFingerprint)
  const activeFingerprintCount = [
    canvasSupported && canvasFingerprint !== null,
    audioSupported && audioFingerprint !== null,
  ].filter(Boolean).length

  return (
    <main className="dashboardRoot">
      <header className="topbar">
        <div className="brandBlock">
          <p className="microLabel">Fingerprint Monitor</p>
          <h1 className="brandTitle">BROWSER SIGNAL DASHBOARD</h1>
        </div>

        <div className="topbarStats">
          <div className="topStat">
            <span className="microLabel">Active Signals</span>
            <strong>{activeFingerprintCount}/3</strong>
          </div>
          <div className="topStat">
            <span className="microLabel">Audio Samples</span>
            <strong>{audioFingerprint ? audioFingerprint.sampleCount : "WAIT"}</strong>
          </div>
          <div className="topStat">
            <span className="microLabel">Language</span>
            <strong>{runtimeInfo.language || "WAIT"}</strong>
          </div>
        </div>
      </header>

      <section className="dashboardGrid">
        <article className="panel span-3">
          <div className="panelHeader">
            <span className="microLabel">Canvas Fingerprint</span>
            <span className={`statusTag ${canvasSupported ? "tone-neutral" : "tone-negative"}`}>
              {canvasSupported ? "LIVE" : "OFF"}
            </span>
          </div>
          <p className="metricValue">
            {canvasSupported
              ? canvasFingerprint ?? "LOADING"
              : "NOT SUPPORTED"}
          </p>
          <p className="panelNote">
            2D canvas hash derived from repeated image renders and pixel-mode selection.
          </p>
        </article>

        <article className="panel span-3">
          <div className="panelHeader">
            <span className="microLabel">Audio Fingerprint</span>
            <span className={`statusTag ${audioSupported ? "tone-positive" : "tone-negative"}`}>
              {audioSupported ? "LIVE" : "OFF"}
            </span>
          </div>
          <p className="metricValue">
            {audioSupported && audioFingerprint
              ? formatNumber(audioFingerprint.fingerprint)
              : audioSupported
                ? "LOADING"
                : "NOT SUPPORTED"}
          </p>
          <div className="inlineMeta">
            <span>{audioFingerprint ? `${audioFingerprint.sampleRate} HZ` : "WAIT"}</span>
            <span>{audioFingerprint ? `${audioFingerprint.durationMs.toFixed(4)} MS` : "WAIT"}</span>
          </div>
        </article>

        <article className="panel span-3">
          <div className="panelHeader">
            <span className="microLabel">WebGL Fingerprint</span>
            <span className="statusTag tone-warning">PENDING</span>
          </div>
          <p className="metricValue">MODULE EMPTY</p>
          <p className="panelNote">
            Slot reserved for GPU and renderer fingerprint data. `lib/webgl.ts` is currently blank.
          </p>
        </article>

        <article className="panel span-3">
          <div className="panelHeader">
            <span className="microLabel">Blob Upload</span>
            <span className={`statusTag tone-${getUploadTone(uploadState.status)}`}>
              {uploadState.status.toUpperCase()}
            </span>
          </div>
          <p className="metricValue small">
            {uploadState.detail ?? "WAITING FOR AUDIO PAYLOAD"}
          </p>
          <p className="panelNote">
            The saved payload currently contains the final summed audio fingerprint.
          </p>
        </article>

        <article className="panel span-7 tallPanel">
          <div className="panelHeader">
            <span className="microLabel">Audio Waveform</span>
            <span className="microMeta">
              {audioFingerprint
                ? `${audioFingerprint.waveform.length} PLOTTED POINTS`
                : "NO DATA"}
            </span>
          </div>

          <div className="waveframe">
            {audioFingerprint ? (
              <svg
                className="waveform"
                viewBox={`0 0 ${WAVEFORM_WIDTH} ${WAVEFORM_HEIGHT}`}
                role="img"
                aria-label="Generated audio waveform"
              >
                <line
                  x1="0"
                  x2={String(WAVEFORM_WIDTH)}
                  y1={String(WAVEFORM_HEIGHT / 2)}
                  y2={String(WAVEFORM_HEIGHT / 2)}
                  className="waveBaseline"
                />
                <path d={waveformPath} className="wavePath" />
                {audioFingerprint.samplePoints.map(point => {
                  const x =
                    (point.index / Math.max(audioFingerprint.sampleCount - 1, 1)) *
                    WAVEFORM_WIDTH

                  return (
                    <rect
                      key={point.index}
                      x={x - 4}
                      y={getWaveY(point.value) - 4}
                      width="8"
                      height="8"
                      className="wavePoint"
                    />
                  )
                })}
              </svg>
            ) : (
              <div className="emptyState">OFFLINE AUDIO CONTEXT INITIALISING</div>
            )}
          </div>

          <div className="subgridMeta">
            <span>WAVEFORM SOURCE: TRIANGLE OSCILLATOR TO DYNAMICS COMPRESSOR</span>
            <span>FINGERPRINT RULE: SUM ABSOLUTE SAMPLE AMPLITUDES</span>
          </div>
        </article>

        <article className="panel span-5 tallPanel">
          <div className="panelHeader">
            <span className="microLabel">Sample Ledger</span>
            <span className="microMeta">
              {audioFingerprint ? `${audioFingerprint.samplePoints.length} HIGHLIGHTED` : "WAIT"}
            </span>
          </div>

          <div className="ledgerTable">
            <div className="ledgerHead">
              <span>INDEX</span>
              <span>VALUE</span>
              <span>|VALUE|</span>
              <span>TIME</span>
            </div>

            {audioFingerprint ? (
              audioFingerprint.samplePoints.map(point => (
                <div className="ledgerRow" key={point.index}>
                  <span>{point.index}</span>
                  <span>{formatNumber(point.value)}</span>
                  <span>{formatNumber(point.absoluteValue)}</span>
                  <span>{point.timeMs.toFixed(4)} MS</span>
                </div>
              ))
            ) : (
              <div className="ledgerEmpty">SAMPLE DATA NOT AVAILABLE</div>
            )}
          </div>
        </article>

        <article className="panel span-6">
          <div className="panelHeader">
            <span className="microLabel">Summation Logic</span>
            <span className="microMeta">
              {audioFingerprint
                ? `TOTAL ${formatNumber(audioFingerprint.fingerprint)}`
                : "WAIT"}
            </span>
          </div>

          <div className="equationLine">fingerprint = Σ Math.abs(sample[i])</div>
          <pre className="codeBlock">
            <code>{codePreview}</code>
          </pre>
        </article>

        <article className="panel span-3">
          <div className="panelHeader">
            <span className="microLabel">Runtime</span>
            <span className="statusTag tone-neutral">CLIENT</span>
          </div>
          <div className="runtimeList">
            <div className="runtimeRow">
              <span>CORES</span>
              <strong>{runtimeInfo.hardwareConcurrency ?? "N/A"}</strong>
            </div>
            <div className="runtimeRow">
              <span>PIXEL RATIO</span>
              <strong>{runtimeInfo.pixelRatio ?? "N/A"}</strong>
            </div>
            <div className="runtimeRow">
              <span>LANG</span>
              <strong>{runtimeInfo.language || "N/A"}</strong>
            </div>
          </div>
        </article>

        <article className="panel span-3">
          <div className="panelHeader">
            <span className="microLabel">User Agent</span>
            <span className="statusTag tone-neutral">RAW</span>
          </div>
          <p className="agentValue">{runtimeInfo.userAgent || "WAITING FOR NAVIGATOR"}</p>
        </article>
      </section>
    </main>
  )
}
