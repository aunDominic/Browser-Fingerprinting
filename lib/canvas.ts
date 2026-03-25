const _RUNS = 3
const _WIDTH = 280
const _HEIGHT = 20

function getCanvas2DContext(canvas: HTMLCanvasElement) {
  if (typeof window === 'undefined') {
    return undefined
  }
  return canvas.getContext('2d') ?? undefined
}

function generateCanvasImageData(): ImageData | null {
  const canvas = document.createElement('canvas')
  const ctx = getCanvas2DContext(canvas)

  if (!ctx) {
    return null
  }

  canvas.width = _WIDTH
  canvas.height = _HEIGHT

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  gradient.addColorStop(0, 'red')
  gradient.addColorStop(1 / 6, 'orange')
  gradient.addColorStop(2 / 6, 'yellow')
  gradient.addColorStop(3 / 6, 'green')
  gradient.addColorStop(4 / 6, 'blue')
  gradient.addColorStop(5 / 6, 'indigo')
  gradient.addColorStop(1, 'violet')

  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const randomText = 'Random Text WMwmil10Oo'
  ctx.font = '23.123px Arial'
  ctx.fillStyle = 'black'
  ctx.fillText(randomText, -5, 15)

  ctx.fillStyle = 'rgba(0, 0, 255, 0.5)'
  ctx.fillText(randomText, -3.3, 17.7)

  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo((canvas.width * 2) / 7, canvas.height)
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 2
  ctx.stroke()

  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

function getCommonPixels(imageDatas: ImageData[]): Uint8ClampedArray {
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

function hashPixels(data: Uint8ClampedArray): number {
  let hash = 0

  for (let i = 0; i < data.length; i++) {
    hash = (Math.imul(31, hash) + data[i]) | 0
  }

  return hash >>> 0
}

export async function getCanvasFingerprint(): Promise<number | null> {
  if (typeof window === 'undefined') {
    return null
  }

  const imageDatas = Array.from({ length: _RUNS }, () => generateCanvasImageData())
    .filter((data): data is ImageData => data !== null)

  if (imageDatas.length === 0) {
    return null
  }

  const commonPixels = getCommonPixels(imageDatas)

  return hashPixels(commonPixels)
}