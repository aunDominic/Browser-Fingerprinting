import { put } from "@vercel/blob"

type FingerprintPayload = {
  audioFingerprint: number
  collectedAt?: string
  userAgent?: string
}

export async function GET() {
  return Response.json({
    ok: true,
    route: "/api/upload",
    vercelEnv: process.env.VERCEL_ENV ?? "unknown",
    hasBlobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  })
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as FingerprintPayload

    const pathname = `fingerprints/${crypto.randomUUID()}.json`
    const blob = await put(pathname, JSON.stringify(payload, null, 2), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
    })

    return Response.json(blob)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown upload error"

    return Response.json(
      {
        error: "Blob upload failed",
        message,
        vercelEnv: process.env.VERCEL_ENV ?? "unknown",
        hasBlobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      },
      { status: 500 },
    )
  }
}
