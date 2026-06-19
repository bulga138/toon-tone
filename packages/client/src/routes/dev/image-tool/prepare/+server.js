import sharp from 'sharp'
import { dev } from '$app/environment'

export async function POST({ request }) {
  if (!dev) {
    return new Response('Not available', { status: 404 })
  }

  const formData = await request.formData()
  const file = formData.get('image')
  const hexesRaw = formData.get('hex')
  const tolerance = parseInt(formData.get('tolerance')) || 40
  const posterize = parseInt(formData.get('posterize')) || 0
  const medianSize = parseInt(formData.get('median')) ?? 5
  const minArea = parseInt(formData.get('minArea')) ?? 50

  if (!file || !hexesRaw) {
    return new Response('Missing image or hex', { status: 400 })
  }

  const buf = Buffer.from(await file.arrayBuffer())

  const targets = hexesRaw.split(',').map(h => {
    const hex = h.trim().replace('#', '')
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16)
    }
  }).filter(t => !isNaN(t.r))

  const toleranceSq = tolerance * tolerance

  const targetW = 1200

  const { data, info } = await sharp(buf)
    .resize(targetW)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  let matchData = data
  if (medianSize) {
    const { data: blurData } = await sharp(buf)
      .resize(targetW)
      .median(medianSize)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    matchData = blurData
  }

  for (let i = 3; i < matchData.length; i += 4) {
    const pi = i - 3
    let matched = false
    for (const t of targets) {
      const dr = matchData[pi] - t.r
      const dg = matchData[pi + 1] - t.g
      const db = matchData[pi + 2] - t.b
      if (dr * dr + dg * dg + db * db <= toleranceSq) {
        matched = true
        break
      }
    }
    if (matched) data[i] = 0
  }

  if (posterize) {
    const maxLevel = posterize - 1
    for (let i = 0; i < data.length; i += 4) {
      data[i]     = Math.round(Math.round(data[i] * maxLevel / 255) * 255 / maxLevel)
      data[i + 1] = Math.round(Math.round(data[i + 1] * maxLevel / 255) * 255 / maxLevel)
      data[i + 2] = Math.round(Math.round(data[i + 2] * maxLevel / 255) * 255 / maxLevel)
    }
  }

  if (minArea) {
    const w = info.width, h = info.height
    const visited = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x
        if (visited[idx]) continue
        if (data[idx * 4 + 3] >= 255) continue
        const component = []
        const stack = [[x, y]]
        visited[idx] = 1
        while (stack.length) {
          const [cx, cy] = stack.pop()
          component.push((cy * w + cx) * 4 + 3)
          for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue
            const nIdx = ny * w + nx
            if (visited[nIdx]) continue
            if (data[nIdx * 4 + 3] >= 255) continue
            visited[nIdx] = 1
            stack.push([nx, ny])
          }
        }
        if (component.length < minArea) {
          for (const pi of component) data[pi] = 255
        }
      }
    }
  }

  const outBuf = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 }
  })
    .avif({ quality: 100 })
    .toBuffer()

  return new Response(outBuf, {
    headers: {
      'content-type': 'image/avif',
      'content-disposition': 'inline; filename="prepared.avif"'
    }
  })
}
