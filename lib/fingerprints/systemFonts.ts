import { createFingerprintSignal } from "./hash"

const FONT_CANDIDATES = [
    'Arial',
    'Arial Black',
    'Arial Narrow',
    'Arial Rounded MT',
    'Arimo',
    'Archivo',
    'Barlow',
    'Bebas Neue',
    'Bitter',
    'Bookman',
    'Calibri',
    'Cabin',
    'Candara',
    'Century',
    'Century Gothic',
    'Comic Sans MS',
    'Constantia',
    'Courier',
    'Courier New',
    'Crimson Text',
    'DM Mono',
    'DM Sans',
    'DM Serif Display',
    'DM Serif Text',
    'Dosis',
    'Droid Sans',
    'Exo',
    'Fira Code',
    'Fira Sans',
    'Franklin Gothic Medium',
    'Garamond',
    'Geneva',
    'Georgia',
    'Gill Sans',
    'Helvetica',
    'Impact',
    'Inconsolata',
    'Indie Flower',
    'Inter',
    'Josefin Sans',
    'Karla',
    'Lato',
    'Lexend',
    'Lucida Bright',
    'Lucida Console',
    'Lucida Sans Unicode',
    'Manrope',
    'Merriweather',
    'Merriweather Sans',
    'Montserrat',
    'Myriad',
    'Noto Sans',
    'Nunito',
    'Nunito Sans',
    'Open Sans',
    'Optima',
    'Orbitron',
    'Oswald',
    'Pacifico',
    'Palatino',
    'Perpetua',
    'PT Sans',
    'PT Serif',
    'Poppins',
    'Prompt',
    'Public Sans',
    'Quicksand',
    'Rajdhani',
    'Recursive',
    'Roboto',
    'Roboto Condensed',
    'Rockwell',
    'Rubik',
    'Segoe Print',
    'Segoe Script',
    'Segoe UI',
    'Sora',
    'Source Sans Pro',
    'Space Mono',
    'Tahoma',
    'Taviraj',
    'Times',
    'Times New Roman',
    'Titillium Web',
    'Trebuchet MS',
    'Ubuntu',
    'Varela Round',
    'Verdana',
    'Work Sans',
  ];


const BASE_FONTS = ["monospace", "sans-serif", "serif"] as const

function detectInstalledFonts() {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    return {
      value: "Font probing unavailable",
      note: "Canvas text measurement is not supported in this browser.",
    }
  }

  const testString = "mmmmmmmmmmlliWWWW@@00"
  const testSize = "72px"
  const defaultWidths = new Map<string, number>()

  for (const baseFont of BASE_FONTS) {
    ctx.font = `${testSize} ${baseFont}`
    defaultWidths.set(baseFont, ctx.measureText(testString).width)
  }

  const detectedFonts = FONT_CANDIDATES.filter(fontName =>
    BASE_FONTS.some(baseFont => {
      ctx.font = `${testSize} "${fontName}", ${baseFont}`
      return ctx.measureText(testString).width !== defaultWidths.get(baseFont)
    }),
  )

  return {
    value:
      detectedFonts.length > 0
        ? detectedFonts.join(", ")
        : "No fonts detected from bundled probe set",
    note: "Detection is based on glyph-width differences against serif, sans-serif, and monospace fallbacks.",
  }
}

export async function collectSystemFontsFingerprintSignal() {
  const fontFingerprint = detectInstalledFonts()

  return createFingerprintSignal({
    id: "system-fonts",
    label: "System Fonts",
    value: fontFingerprint.value,
    source: "client",
    group: "browser",
    note: fontFingerprint.note,
  })
}
