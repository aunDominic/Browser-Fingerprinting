function getOfflineAudioContext() {
  if (typeof window === "undefined") {
    return undefined
  }

  return window.OfflineAudioContext || (window as typeof window & {
    webkitOfflineAudioContext?: typeof OfflineAudioContext
  }).webkitOfflineAudioContext
}

const WAVEFORM_POINT_COUNT = 180
const SAMPLE_POINT_COUNT = 8
const RAW_SAMPLE_PREVIEW_COUNT = 24

export type AudioSamplePoint = {
  index: number
  timeMs: number
  value: number
  absoluteValue: number
}

export type AudioFingerprintResult = {
  fingerprint: number
  sampleCount: number
  sampleRate: number
  durationMs: number
  waveform: number[]
  rawSamplePreview: number[]
  samplePoints: AudioSamplePoint[]
}

function roundTo(value: number, digits = 8) {
  return Number(value.toFixed(digits))
}

function buildWaveform(samples: Float32Array) {
  const waveform: number[] = []

  for (let point = 0; point < WAVEFORM_POINT_COUNT; point += 1) {
    const sampleIndex = Math.min(
      samples.length - 1,
      Math.round((point * (samples.length - 1)) / (WAVEFORM_POINT_COUNT - 1)),
    )

    waveform.push(roundTo(Number(samples[sampleIndex])))
  }

  return waveform
}

function buildRawSamplePreview(samples: Float32Array) {
  const preview: number[] = []

  for (let index = 0; index < Math.min(samples.length, RAW_SAMPLE_PREVIEW_COUNT); index += 1) {
    preview.push(roundTo(Number(samples[index])))
  }

  return preview
}

function buildSamplePoints(samples: Float32Array, sampleRate: number) {
  const samplePoints: AudioSamplePoint[] = []

  for (let point = 0; point < SAMPLE_POINT_COUNT; point += 1) {
    const index = Math.min(
      samples.length - 1,
      Math.round((point * (samples.length - 1)) / (SAMPLE_POINT_COUNT - 1)),
    )
    const value = Number(samples[index])

    samplePoints.push({
      index,
      timeMs: roundTo((index / sampleRate) * 1000, 4),
      value: roundTo(value),
      absoluteValue: roundTo(Math.abs(value)),
    })
  }

  return samplePoints
}

export async function getAudioFingerprint(): Promise<AudioFingerprintResult | null> {
  const OfflineAudioContext = getOfflineAudioContext()

  if (!OfflineAudioContext) {
    return null
  }

  const context = new OfflineAudioContext(1, 5000, 44100)
  const oscillator = context.createOscillator()
  const compressor = context.createDynamicsCompressor()

  oscillator.type = "triangle"
  oscillator.frequency.value = 1000

  compressor.threshold.value = -50
  compressor.knee.value = 40
  compressor.ratio.value = 12
  compressor.attack.value = 0
  compressor.release.value = 0.2

  oscillator.connect(compressor)
  compressor.connect(context.destination)
  oscillator.start(0)

  const renderedBuffer = await context.startRendering()
  const samples = renderedBuffer.getChannelData(0)

  let sum = 0

  for (let i = 0; i < samples.length; i += 1) {
    sum += Math.abs(Number(samples[i]))
  }

  return {
    fingerprint: roundTo(sum),
    sampleCount: samples.length,
    sampleRate: renderedBuffer.sampleRate,
    durationMs: roundTo((samples.length / renderedBuffer.sampleRate) * 1000, 4),
    waveform: buildWaveform(samples),
    rawSamplePreview: buildRawSamplePreview(samples),
    samplePoints: buildSamplePoints(samples, renderedBuffer.sampleRate),
  }
}

export async function uploadAudioFingerprint(audioFingerprint: number) {
  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      audioFingerprint,
      collectedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
    }),
  })

  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`)
  }

  return response.json()
}
