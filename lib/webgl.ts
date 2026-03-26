import { getCommonPixels } from "./canvas"

export const WEBGL_FINGERPRINT_CONFIG = {
  runs: 3,
  width: 200,
  height: 100,
  spokes: 137,
} as const

type WebGLScene = {
  canvas: HTMLCanvasElement
  gl: WebGLRenderingContext
}

export type WebGLFingerprintDebugResult = {
  fingerprint: number
  width: number
  height: number
  runs: number
  vendor: string
  renderer: string
  version: string
  shadingLanguageVersion: string
  maxTextureSize: number
  renderPasses: ImageData[]
  commonPixels: ImageData
}

type ShaderResources = {
  buffers: WebGLBuffer[]
  programs: WebGLProgram[]
  shaders: WebGLShader[]
}

function createImageData(data: Uint8Array, width: number, height: number) {
  return new ImageData(Uint8ClampedArray.from(data), width, height)
}

function createWebGLContext(canvas: HTMLCanvasElement) {
  const contextAttributes: WebGLContextAttributes = {
    alpha: true,
    antialias: true,
    depth: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    stencil: false,
  }

  return (
    canvas.getContext("webgl", contextAttributes) ??
    (canvas.getContext("experimental-webgl", contextAttributes) as WebGLRenderingContext | null)
  )
}

function createWebGLScene(): WebGLScene | null {
  if (typeof window === "undefined") {
    return null
  }

  const canvas = document.createElement("canvas")
  canvas.width = WEBGL_FINGERPRINT_CONFIG.width
  canvas.height = WEBGL_FINGERPRINT_CONFIG.height

  const gl = createWebGLContext(canvas)

  if (!gl) {
    return null
  }

  return { canvas, gl }
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
  resources: ShaderResources,
) {
  const shader = gl.createShader(type)

  if (!shader) {
    throw new Error("Failed to create shader.")
  }

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const infoLog = gl.getShaderInfoLog(shader) ?? "unknown error"
    gl.deleteShader(shader)
    throw new Error(`Shader compilation failed: ${infoLog}`)
  }

  resources.shaders.push(shader)

  return shader
}

function createProgram(
  gl: WebGLRenderingContext,
  vertexShaderSource: string,
  fragmentShaderSource: string,
  resources: ShaderResources,
) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexShaderSource, resources)
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource, resources)
  const program = gl.createProgram()

  if (!program) {
    throw new Error("Failed to create WebGL program.")
  }

  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const infoLog = gl.getProgramInfoLog(program) ?? "unknown error"
    gl.deleteProgram(program)
    throw new Error(`Program linking failed: ${infoLog}`)
  }

  resources.programs.push(program)

  return program
}

function createBuffer(gl: WebGLRenderingContext, data: Float32Array, resources: ShaderResources) {
  const buffer = gl.createBuffer()

  if (!buffer) {
    throw new Error("Failed to create WebGL buffer.")
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  resources.buffers.push(buffer)

  return buffer
}

function bindPositionAttribute(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  buffer: WebGLBuffer,
) {
  const positionAttribute = gl.getAttribLocation(program, "position")

  if (positionAttribute < 0) {
    throw new Error("Missing position attribute.")
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.enableVertexAttribArray(positionAttribute)
  gl.vertexAttribPointer(positionAttribute, 2, gl.FLOAT, false, 0, 0)
}

function buildSpokeVertices() {
  const vertices = new Float32Array(WEBGL_FINGERPRINT_CONFIG.spokes * 4)
  const angleIncrement = (Math.PI * 2) / WEBGL_FINGERPRINT_CONFIG.spokes

  for (let index = 0; index < WEBGL_FINGERPRINT_CONFIG.spokes; index += 1) {
    const angle = index * angleIncrement
    const radiusX = index % 2 === 0 ? 0.92 : 0.78
    const radiusY = index % 3 === 0 ? 0.74 : 0.88

    vertices[index * 4] = 0
    vertices[index * 4 + 1] = 0
    vertices[index * 4 + 2] = Math.cos(angle) * radiusX
    vertices[index * 4 + 3] = Math.sin(angle) * radiusY
  }

  return vertices
}

function cleanupResources(gl: WebGLRenderingContext, resources: ShaderResources) {
  for (const buffer of resources.buffers) {
    gl.deleteBuffer(buffer)
  }

  for (const program of resources.programs) {
    gl.deleteProgram(program)
  }

  for (const shader of resources.shaders) {
    gl.deleteShader(shader)
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, null)
  gl.useProgram(null)
}

function renderWebGLImageData(): ImageData | null {
  const scene = createWebGLScene()

  if (!scene) {
    return null
  }

  const { canvas, gl } = scene
  const resources: ShaderResources = {
    buffers: [],
    programs: [],
    shaders: [],
  }

  try {
    const quadVertexShaderSource = `
      attribute vec2 position;
      varying vec2 vUv;

      void main() {
        vUv = position * 0.5 + 0.5;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `

    const quadFragmentShaderSource = `
      precision mediump float;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float radius = length(uv);
        float angle = atan(uv.y, uv.x);
        float wave = 0.5 + 0.5 * sin(angle * 11.0 + radius * 9.0);
        float lattice = 0.5 + 0.5 * cos((uv.x - uv.y) * 17.0);
        vec3 color = vec3(
          0.18 + 0.62 * wave,
          0.12 + 0.58 * (1.0 - radius),
          0.22 + 0.58 * lattice
        );
        float vignette = smoothstep(1.18, 0.08, radius);
        gl_FragColor = vec4(color * vignette, 0.94);
      }
    `

    const spokeVertexShaderSource = `
      attribute vec2 position;

      void main() {
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `

    const spokeFragmentShaderSource = `
      precision mediump float;

      void main() {
        gl_FragColor = vec4(0.812, 0.195, 0.553, 0.921);
      }
    `

    const quadVertices = new Float32Array([
      -1, -1,
      1, -1,
      -1, 1,
      1, 1,
    ])
    const spokeVertices = buildSpokeVertices()

    const quadProgram = createProgram(
      gl,
      quadVertexShaderSource,
      quadFragmentShaderSource,
      resources,
    )
    const spokeProgram = createProgram(
      gl,
      spokeVertexShaderSource,
      spokeFragmentShaderSource,
      resources,
    )
    const quadBuffer = createBuffer(gl, quadVertices, resources)
    const spokeBuffer = createBuffer(gl, spokeVertices, resources)

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0.031, 0.047, 0.086, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

    gl.useProgram(quadProgram)
    bindPositionAttribute(gl, quadProgram, quadBuffer)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.useProgram(spokeProgram)
    bindPositionAttribute(gl, spokeProgram, spokeBuffer)
    gl.lineWidth(1)
    gl.drawArrays(gl.LINES, 0, WEBGL_FINGERPRINT_CONFIG.spokes * 2)
    gl.finish()

    const pixelData = new Uint8Array(canvas.width * canvas.height * 4)
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixelData)

    return createImageData(pixelData, canvas.width, canvas.height)
  } catch {
    return null
  } finally {
    cleanupResources(gl, resources)
  }
}

function hashPixels(data: Uint8ClampedArray) {
  let hash = 0

  for (let index = 0; index < data.length; index += 1) {
    hash = (Math.imul(31, hash) + data[index]) | 0
  }

  return hash >>> 0
}

function getRendererDetails(gl: WebGLRenderingContext) {
  const debugRendererInfo = gl.getExtension("WEBGL_debug_renderer_info") as
    | {
        UNMASKED_VENDOR_WEBGL: number
        UNMASKED_RENDERER_WEBGL: number
      }
    | null

  return {
    vendor: String(
      gl.getParameter(debugRendererInfo?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR) ?? "unknown",
    ),
    renderer: String(
      gl.getParameter(debugRendererInfo?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) ?? "unknown",
    ),
    version: String(gl.getParameter(gl.VERSION) ?? "unknown"),
    shadingLanguageVersion: String(gl.getParameter(gl.SHADING_LANGUAGE_VERSION) ?? "unknown"),
    maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) ?? 0),
  }
}

export async function getWebGLFingerprint() {
  if (typeof window === "undefined") {
    return null
  }

  const renderPasses = Array.from(
    { length: WEBGL_FINGERPRINT_CONFIG.runs },
    () => renderWebGLImageData(),
  ).filter((imageData): imageData is ImageData => imageData !== null)

  if (renderPasses.length === 0) {
    return null
  }

  const commonPixels = getCommonPixels(renderPasses)

  return hashPixels(commonPixels)
}

export async function getWebGLFingerprintDebug(): Promise<WebGLFingerprintDebugResult | null> {
  const scene = createWebGLScene()

  if (!scene) {
    return null
  }

  const renderPasses = Array.from(
    { length: WEBGL_FINGERPRINT_CONFIG.runs },
    () => renderWebGLImageData(),
  ).filter((imageData): imageData is ImageData => imageData !== null)

  if (renderPasses.length === 0) {
    return null
  }

  const commonPixelData = getCommonPixels(renderPasses)
  const commonPixels = new ImageData(
    Uint8ClampedArray.from(commonPixelData),
    WEBGL_FINGERPRINT_CONFIG.width,
    WEBGL_FINGERPRINT_CONFIG.height,
  )

  return {
    fingerprint: hashPixels(commonPixelData),
    width: WEBGL_FINGERPRINT_CONFIG.width,
    height: WEBGL_FINGERPRINT_CONFIG.height,
    runs: renderPasses.length,
    ...getRendererDetails(scene.gl),
    renderPasses,
    commonPixels,
  }
}
