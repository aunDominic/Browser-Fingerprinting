"use client"

import { useEffect, useRef, useState } from "react"
import { AppViewRail } from "./AppViewRail"
import {
  CANVAS_FINGERPRINT_CONFIG,
  getCanvasFingerprintDebug,
  type CanvasFingerprintDebugResult,
  type CanvasPixelSample,
} from "../lib/canvas"

function formatPixelTuple(value: [number, number, number, number]) {
  return value.join(" ")
}

function StagePreview({
  title,
  note,
  imageData,
  points = [],
}: {
  title: string
  note: string
  imageData: ImageData
  points?: CanvasPixelSample[]
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current

    if (!canvas) {
      return
    }

    const ctx = canvas.getContext("2d")

    if (!ctx) {
      return
    }

    ctx.putImageData(imageData, 0, 0)
  }, [imageData])

  return (
    <div className="stageCard">
      <div className="stageHead">
        <span className="microLabel">{title}</span>
        <span className="microMeta">{note}</span>
      </div>

      <div className="canvasStageFrame">
        <canvas
          ref={canvasRef}
          width={imageData.width}
          height={imageData.height}
          className="canvasStageOutput"
          aria-label={title}
        />

        {points.length > 0 ? (
          <div className="probeOverlay" aria-hidden="true">
            {points.map(point => (
              <div
                key={`${title}-${point.index}`}
                className="probeMarker"
                style={{
                  left: `${((point.x + 0.5) / imageData.width) * 100}%`,
                  top: `${((point.y + 0.5) / imageData.height) * 100}%`,
                }}
              >
                <span>{String(point.index).padStart(2, "0")}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function PixelProbeCard({ sample }: { sample: CanvasPixelSample }) {
  return (
    <div className="probeCard">
      <div className="probeCardHead">
        <span className="microLabel">Probe {String(sample.index).padStart(2, "0")}</span>
        <span className="microMeta">
          {sample.x},{sample.y}
        </span>
      </div>

      <div className="probeRows">
        {sample.runs.map((value, index) => (
          <div className="probeRow" key={`${sample.index}-${index}`}>
            <span>RUN {index + 1}</span>
            <strong>{formatPixelTuple(value)}</strong>
          </div>
        ))}

        <div className="probeRow probeRowMode">
          <span>MODE</span>
          <strong>{formatPixelTuple(sample.mode)}</strong>
        </div>
      </div>
    </div>
  )
}

export function CanvasFingerprintVisualizer() {
  const [debugResult, setDebugResult] = useState<CanvasFingerprintDebugResult | null>(null)
  const [isSupported, setIsSupported] = useState(true)

  useEffect(() => {
    void getCanvasFingerprintDebug().then(result => {
      if (!result) {
        setIsSupported(false)
        return
      }

      setDebugResult(result)
    })
  }, [])

  const summaryFingerprint = debugResult?.fingerprint ?? "LOADING"
  const sampleCount = debugResult?.pixelSamples.length ?? 0
  const highlightedPixels = debugResult?.pixelSamples.reduce(
    (sum, sample) => sum + (sample.delta > 0 ? 1 : 0),
    0,
  )

  return (
    <main className="dashboardRoot">
      <header className="topbar">
        <div className="brandBlock">
          <p className="microLabel">Canvas Inspection</p>
          <h1 className="brandTitle">CANVAS PIPELINE VISUALISER</h1>
          <AppViewRail active="canvas" />
        </div>

        <div className="topbarStats">
          <div className="topStat">
            <span className="microLabel">Surface</span>
            <strong>
              {CANVAS_FINGERPRINT_CONFIG.width}x{CANVAS_FINGERPRINT_CONFIG.height}
            </strong>
          </div>
          <div className="topStat">
            <span className="microLabel">Render Runs</span>
            <strong>{CANVAS_FINGERPRINT_CONFIG.runs}</strong>
          </div>
          <div className="topStat">
            <span className="microLabel">Font</span>
            <strong>23.123PX</strong>
          </div>
        </div>
      </header>

      <section className="dashboardGrid">
        <article className="panel span-4">
          <div className="panelHeader">
            <span className="microLabel">Fingerprint Hash</span>
            <span className={`statusTag ${isSupported ? "tone-neutral" : "tone-negative"}`}>
              {isSupported ? "LIVE" : "OFF"}
            </span>
          </div>
          <p className="metricValue">{summaryFingerprint}</p>
          <div className="inlineMeta">
            <span>{CANVAS_FINGERPRINT_CONFIG.text}</span>
            <span>{sampleCount} PROBES TRACKED</span>
          </div>
          <p className="panelNote">
            The scene is built from a rainbow gradient, two text passes, and one white
            guide stroke before byte-by-byte mode reduction.
          </p>
        </article>

        <article className="panel span-8">
          <div className="panelHeader">
            <span className="microLabel">Render Stack</span>
            <span className="microMeta">
              {debugResult ? "GRADIENT TO FINAL FRAME" : "INITIALISING"}
            </span>
          </div>

          {debugResult ? (
            <div className="stageGrid">
              <StagePreview
                title="Gradient"
                note="FILLRECT"
                imageData={debugResult.stages.gradient}
              />
              <StagePreview
                title="Primary Text"
                note="BLACK PASS"
                imageData={debugResult.stages.primaryText}
              />
              <StagePreview
                title="Overlay Text"
                note="BLUE OFFSET"
                imageData={debugResult.stages.overlayText}
              />
              <StagePreview
                title="Final Draw"
                note="TEXT + LINE"
                imageData={debugResult.stages.final}
                points={debugResult.pixelSamples}
              />
            </div>
          ) : (
            <div className="emptyState emptyStateCompact">CANVAS STAGES LOADING</div>
          )}
        </article>

        <article className="panel span-7 tallPanel">
          <div className="panelHeader">
            <span className="microLabel">Common Pixel Mode</span>
            <span className="microMeta">
              {debugResult ? `${highlightedPixels}/${sampleCount} CHANGED PIXELS` : "WAIT"}
            </span>
          </div>

          <div className="equationLine">common[i] = mode(run1[i], run2[i], run3[i])</div>

          {debugResult ? (
            <>
              <div className="commonPixelFrame">
                <StagePreview
                  title="Consensus Frame"
                  note="BYTE MODE"
                  imageData={debugResult.commonPixels}
                  points={debugResult.pixelSamples}
                />
              </div>

              <div className="probeGrid">
                {debugResult.pixelSamples.map(sample => (
                  <PixelProbeCard key={sample.index} sample={sample} />
                ))}
              </div>
            </>
          ) : (
            <div className="emptyState">COMMON PIXEL REDUCTION PENDING</div>
          )}
        </article>

        <article className="panel span-5 tallPanel">
          <div className="panelHeader">
            <span className="microLabel">Operation Ledger</span>
            <span className="microMeta">
              {debugResult ? `${debugResult.runs} FRAMES REDUCED` : "WAIT"}
            </span>
          </div>

          <div className="ledgerTable ledgerTableCompact ledgerTableSteps">
            <div className="ledgerHead">
              <span>STEP</span>
              <span>DRAW</span>
              <span>OUTPUT</span>
            </div>

            <div className="ledgerRow">
              <span>01</span>
              <span>Linear gradient</span>
              <span>Rainbow base fill</span>
            </div>
            <div className="ledgerRow">
              <span>02</span>
              <span>{CANVAS_FINGERPRINT_CONFIG.text}</span>
              <span>Black glyph raster</span>
            </div>
            <div className="ledgerRow">
              <span>03</span>
              <span>Blue overlay text</span>
              <span>Sub-pixel offset blend</span>
            </div>
            <div className="ledgerRow">
              <span>04</span>
              <span>White guide line</span>
              <span>Final frame for hashing</span>
            </div>
            <div className="ledgerRow">
              <span>05</span>
              <span>Repeat x{CANVAS_FINGERPRINT_CONFIG.runs}</span>
              <span>Capture every byte lane</span>
            </div>
            <div className="ledgerRow">
              <span>06</span>
              <span>Mode selection</span>
              <span>Stable pixel buffer</span>
            </div>
          </div>

          {debugResult ? (
            <div className="sampleLedger">
              <div className="ledgerHead">
                <span>#</span>
                <span>PIXEL</span>
                <span>MODE RGBA</span>
                <span>DELTA</span>
              </div>

              {debugResult.pixelSamples.map(sample => (
                <div className="ledgerRow" key={`sample-${sample.index}`}>
                  <span>{String(sample.index).padStart(2, "0")}</span>
                  <span>
                    {sample.x},{sample.y}
                  </span>
                  <span>{formatPixelTuple(sample.mode)}</span>
                  <span>{sample.delta}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      </section>
    </main>
  )
}
