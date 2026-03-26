export const CANVAS_FINGERPRINT_CONFIG = {
  runs: 3,
  width: 280,
  height: 20,
  text: "Random Text WMwmil10Oo",
  font: "23.123px Arial",
  gradientStops: [
    { offset: 0, color: "red" },
    { offset: 1 / 6, color: "orange" },
    { offset: 2 / 6, color: "yellow" },
    { offset: 3 / 6, color: "green" },
    { offset: 4 / 6, color: "blue" },
    { offset: 5 / 6, color: "indigo" },
    { offset: 1, color: "violet" },
  ],
  primaryText: {
    color: "black",
    x: -5,
    y: 15,
  },
  overlayText: {
    color: "rgba(0, 0, 255, 0.5)",
    x: -3.3,
    y: 17.7,
  },
  guideLine: {
    color: "white",
    lineWidth: 2,
  },
} as const

export type CanvasFingerprintStageImages = {
  gradient: ImageData
  primaryText: ImageData
  overlayText: ImageData
  final: ImageData
}

export type CanvasPixelSample = {
  index: number
  x: number
  y: number
  delta: number
  runs: [number, number, number, number][]
  mode: [number, number, number, number]
}

export type CanvasFingerprintDebugResult = {
  fingerprint: number
  width: number
  height: number
  runs: number
  stages: CanvasFingerprintStageImages
  renderPasses: ImageData[]
  commonPixels: ImageData
  pixelSamples: CanvasPixelSample[]
}

function getCanvas2DContext(canvas: HTMLCanvasElement) {
  if (typeof window === "undefined") {
    return undefined
  }
  return canvas.getContext("2d") ?? undefined
}

function captureCanvasImageData(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
) {
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

function createCanvasScene() {
  const canvas = document.createElement("canvas")
  const ctx = getCanvas2DContext(canvas)

  if (!ctx) {
    return null
  }

  canvas.width = CANVAS_FINGERPRINT_CONFIG.width
  canvas.height = CANVAS_FINGERPRINT_CONFIG.height

  return { canvas, ctx }
}

function applyGradient(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)

  for (const stop of CANVAS_FINGERPRINT_CONFIG.gradientStops) {
    gradient.addColorStop(stop.offset, stop.color)
  }

  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)
}

function applyPrimaryText(ctx: CanvasRenderingContext2D) {
  ctx.font = CANVAS_FINGERPRINT_CONFIG.font
  ctx.fillStyle = CANVAS_FINGERPRINT_CONFIG.primaryText.color
  ctx.fillText(
    CANVAS_FINGERPRINT_CONFIG.text,
    CANVAS_FINGERPRINT_CONFIG.primaryText.x,
    CANVAS_FINGERPRINT_CONFIG.primaryText.y,
  )
}

function applyOverlayText(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = CANVAS_FINGERPRINT_CONFIG.overlayText.color
  ctx.fillText(
    CANVAS_FINGERPRINT_CONFIG.text,
    CANVAS_FINGERPRINT_CONFIG.overlayText.x,
    CANVAS_FINGERPRINT_CONFIG.overlayText.y,
  )
}

function applyGuideLine(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo((canvas.width * 2) / 7, canvas.height)
  ctx.strokeStyle = CANVAS_FINGERPRINT_CONFIG.guideLine.color
  ctx.lineWidth = CANVAS_FINGERPRINT_CONFIG.guideLine.lineWidth
  ctx.stroke()
}

function generateCanvasStageImages(): CanvasFingerprintStageImages | null {
  const scene = createCanvasScene()

  if (!scene) {
    return null
  }

  const { canvas, ctx } = scene

  applyGradient(ctx, canvas)
  const gradient = captureCanvasImageData(ctx, canvas)

  applyPrimaryText(ctx)
  const primaryText = captureCanvasImageData(ctx, canvas)

  applyOverlayText(ctx)
  const overlayText = captureCanvasImageData(ctx, canvas)

  applyGuideLine(ctx, canvas)
  const final = captureCanvasImageData(ctx, canvas)

  return {
    gradient,
    primaryText,
    overlayText,
    final,
  }
}

function generateCanvasImageData(): ImageData | null {
  return generateCanvasStageImages()?.final ?? null
}

export function getCommonPixels(imageDatas: ImageData[]): Uint8ClampedArray {
  if (imageDatas.length === 0) {
    return new Uint8ClampedArray()
  }

  const length = imageDatas[0].data.length
  const result = new Uint8ClampedArray(length)

  for (let i = 0; i < length; i++) {
    const counts: Record<number, number> = {}
    let maxCount = 0
    let mode = imageDatas[0].data[i]

    for (const imageData of imageDatas) {
      const byte = imageData.data[i]
      counts[byte] = (counts[byte] ?? 0) + 1
      if (counts[byte] > maxCount) {
        maxCount = counts[byte]
        mode = byte
      }
    }

    result[i] = mode
  }

  return result
}

function readPixel(
  imageData: ImageData,
  x: number,
  y: number,
): [number, number, number, number] {
  const offset = (y * imageData.width + x) * 4

  return [
    imageData.data[offset],
    imageData.data[offset + 1],
    imageData.data[offset + 2],
    imageData.data[offset + 3],
  ]
}

function getPixelDelta(
  before: [number, number, number, number],
  after: [number, number, number, number],
) {
  return before.reduce((sum, value, index) => sum + Math.abs(value - after[index]), 0)
}

function pickCanvasPixelSamples(
  gradient: ImageData,
  final: ImageData,
  renderPasses: ImageData[],
  commonPixels: ImageData,
): CanvasPixelSample[] {
  const sampleCount = 6
  const fallbackY = Math.max(0, Math.floor(final.height / 2))
  const candidates: Array<{ x: number; y: number; delta: number }> = []

  for (let y = 0; y < final.height; y += 1) {
    for (let x = 0; x < final.width; x += 1) {
      const delta = getPixelDelta(readPixel(gradient, x, y), readPixel(final, x, y))

      if (delta > 0) {
        candidates.push({ x, y, delta })
      }
    }
  }

  const samples: CanvasPixelSample[] = []
  const bucketWidth = final.width / sampleCount

  for (let bucket = 0; bucket < sampleCount; bucket += 1) {
    const bucketStart = Math.floor(bucket * bucketWidth)
    const bucketEnd = Math.max(bucketStart + 1, Math.floor((bucket + 1) * bucketWidth))
    const bestCandidate = candidates
      .filter(candidate => candidate.x >= bucketStart && candidate.x < bucketEnd)
      .sort((left, right) => right.delta - left.delta)[0]

    const x = bestCandidate
      ? bestCandidate.x
      : Math.min(final.width - 1, Math.floor(bucketStart + bucketWidth / 2))
    const y = bestCandidate?.y ?? fallbackY

    samples.push({
      index: bucket + 1,
      x,
      y,
      delta: bestCandidate?.delta ?? 0,
      runs: renderPasses.map(pass => readPixel(pass, x, y)),
      mode: readPixel(commonPixels, x, y),
    })
  }

  return samples
}

function hashPixels(data: Uint8ClampedArray): number {
  let hash = 0

  for (let i = 0; i < data.length; i++) {
    hash = (Math.imul(31, hash) + data[i]) | 0
  }

  return hash >>> 0
}

export async function getCanvasFingerprint(): Promise<number | null> {
  if (typeof window === "undefined") {
    return null
  }

  const imageDatas = Array.from(
    { length: CANVAS_FINGERPRINT_CONFIG.runs },
    () => generateCanvasImageData(),
  )
    .filter((data): data is ImageData => data !== null)

  if (imageDatas.length === 0) {
    return null
  }

  const commonPixels = getCommonPixels(imageDatas)

  return hashPixels(commonPixels)
}

export async function getCanvasFingerprintDebug(): Promise<CanvasFingerprintDebugResult | null> {
  if (typeof window === "undefined") {
    return null
  }

  const stages = generateCanvasStageImages()

  if (!stages) {
    return null
  }

  const renderPasses = Array.from(
    { length: CANVAS_FINGERPRINT_CONFIG.runs },
    () => generateCanvasImageData(),
  ).filter((data): data is ImageData => data !== null)

  if (renderPasses.length === 0) {
    return null
  }

  const commonPixelData = getCommonPixels(renderPasses)
  const commonPixelBuffer = Uint8ClampedArray.from(commonPixelData)
  const commonPixels = new ImageData(
    commonPixelBuffer,
    CANVAS_FINGERPRINT_CONFIG.width,
    CANVAS_FINGERPRINT_CONFIG.height,
  )

  return {
    fingerprint: hashPixels(commonPixelData),
    width: CANVAS_FINGERPRINT_CONFIG.width,
    height: CANVAS_FINGERPRINT_CONFIG.height,
    runs: renderPasses.length,
    stages,
    renderPasses,
    commonPixels,
    pixelSamples: pickCanvasPixelSamples(
      stages.gradient,
      stages.final,
      renderPasses,
      commonPixels,
    ),
  }
}
