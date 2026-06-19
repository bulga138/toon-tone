import sharp from 'sharp'
import { dev } from '$app/environment'

export async function POST({ request }) {
  if (!dev) {
    return new Response('Not available', { status: 404 })
  }

  const formData = await request.formData()
  const file = formData.get('image')
  const levels = parseInt(formData.get('levels')) || 8
  const selX = parseInt(formData.get('selX'))
  const selY = parseInt(formData.get('selY'))
  const selW = parseInt(formData.get('selW'))
  const selH = parseInt(formData.get('selH'))
  const hasSel = !isNaN(selX) && !isNaN(selY) && !isNaN(selW) && !isNaN(selH)
  const brushMaskFile = formData.get('brushMask')

  if (!file) {
    return new Response('No image provided', { status: 400 })
  }

  const buf = Buffer.from(await file.arrayBuffer())
  const maxLevel = levels - 1
  const step = 255 / maxLevel

  let pipeline = sharp(buf)
  if (hasSel) {
    pipeline = pipeline.extract({ left: selX, top: selY, width: selW, height: selH })
  } else {
    pipeline = pipeline.resize(1200)
  }
  pipeline = pipeline.ensureAlpha()
  const { data, info } = await pipeline
    .raw()
    .toBuffer({ resolveWithObject: true })

  const channels = info.channels
  const totalPixels = data.length / channels

  let maskBuf = null
  if (brushMaskFile) {
    const maskRaw = Buffer.from(await brushMaskFile.arrayBuffer())
    const masked = await sharp(maskRaw)
      .resize(info.width, info.height)
      .grayscale()
      .raw()
      .toBuffer()
    maskBuf = masked
  }

  const posterized = Buffer.alloc(data.length)
  const colorMap = new Map()

  for (let i = 0; i < data.length; i += channels) {
    if (maskBuf && maskBuf[i / channels] < 128) continue

    const r = Math.round(Math.round(data[i] * maxLevel / 255) * 255 / maxLevel)
    const g = Math.round(Math.round(data[i + 1] * maxLevel / 255) * 255 / maxLevel)
    const b = Math.round(Math.round(data[i + 2] * maxLevel / 255) * 255 / maxLevel)
    posterized[i] = r
    posterized[i + 1] = g
    posterized[i + 2] = b
    if (channels > 3) posterized[i + 3] = data[i + 3]
    const key = `${r},${g},${b}`
    colorMap.set(key, (colorMap.get(key) || 0) + 1)
  }

  const total = [...colorMap.values()].reduce((a, b) => a + b, 0)
  const sorted = [...colorMap.entries()]
    .map(([key, count]) => {
      const [r, g, b] = key.split(',').map(Number)
      const hex = r.toString(16).padStart(2, '0') + g.toString(16).padStart(2, '0') + b.toString(16).padStart(2, '0')
      return { rgb: `(${r},${g},${b})`, hex: hex.toUpperCase(), count, pct: +(count / total * 100).toFixed(2) }
    })
    .sort((a, b) => b.count - a.count)

  const colorsRgb = sorted.map(c => c.rgb.match(/\d+/g).map(Number))
  for (const c of sorted) {
    const [r1, g1, b1] = c.rgb.match(/\d+/g).map(Number)
    let minDist = Infinity
    for (const [r2, g2, b2] of colorsRgb) {
      if (r1 === r2 && g1 === g2 && b1 === b2) continue
      const d = Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
      if (d < minDist) minDist = d
    }
    c.suggestedTol = Math.min(Math.floor(step * 0.9), Math.floor((minDist === Infinity ? 255 : minDist) * 0.8), 40)
  }

  if (maskBuf) {
    for (let i = 0; i < posterized.length; i += 4) {
      if (maskBuf[i / 4] < 128) {
        posterized[i] = 0
        posterized[i + 1] = 0
        posterized[i + 2] = 0
        posterized[i + 3] = 0
      }
    }
  }

  const previewBuf = await sharp(posterized, {
    raw: { width: info.width, height: info.height, channels }
  })
    .png()
    .toBuffer()

  const previewDataUrl = `data:image/png;base64,${previewBuf.toString('base64')}`

  return Response.json({
    colors: sorted.slice(0, 50),
    totalGroups: sorted.length,
    totalPixels: total,
    previewDataUrl,
    levels,
    step: +step.toFixed(1),
    width: info.width,
    height: info.height,
    selected: hasSel || !!brushMaskFile
  })
}
