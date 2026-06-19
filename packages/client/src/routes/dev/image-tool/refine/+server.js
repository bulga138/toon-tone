import sharp from 'sharp'
import { dev } from '$app/environment'

export async function POST({ request }) {
  if (!dev) return new Response('Not available', { status: 404 })

  const formData = await request.formData()
  const file = formData.get('image')
  const currentResultFile = formData.get('currentResult')
  const maskEditsFile = formData.get('maskEdits')
  const hexesRaw = formData.get('hex')
  const tolerance = parseInt(formData.get('tolerance')) || 40
  const posterize = parseInt(formData.get('posterize')) || 0
  const medianSize = parseInt(formData.get('median')) ?? 5
  const minArea = parseInt(formData.get('minArea')) ?? 50

  if (!file || !hexesRaw) return new Response('Missing image or hex', { status: 400 })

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

  const w = info.width, h = info.height
  const autoMask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const pi = i * 4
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
    autoMask[i] = matched ? 255 : 0
  }

  if (minArea) {
    const visited = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x
        if (visited[idx]) continue
        if (autoMask[idx] < 255) continue
        const component = []
        const stack = [[x, y]]
        visited[idx] = 1
        while (stack.length) {
          const [cx, cy] = stack.pop()
          component.push(cy * w + cx)
          for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue
            const nIdx = ny * w + nx
            if (visited[nIdx]) continue
            if (autoMask[nIdx] < 255) continue
            visited[nIdx] = 1
            stack.push([nx, ny])
          }
        }
        if (component.length < minArea) {
          for (const pi of component) autoMask[pi] = 0
        }
      }
    }
  }

  let baseMask
  if (currentResultFile) {
    const currentBuf = Buffer.from(await currentResultFile.arrayBuffer())
    const { data: currentData } = await sharp(currentBuf)
      .resize(w, h, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true })
    baseMask = new Uint8Array(w * h)
    for (let i = 0; i < w * h; i++) {
      baseMask[i] = currentData[i * 4 + 3]
    }
  } else {
    baseMask = autoMask
  }

  if (maskEditsFile) {
    const editsRaw = Buffer.from(await maskEditsFile.arrayBuffer())
    const editsRGBA = await sharp(editsRaw)
      .resize(w, h)
      .raw()
      .toBuffer()
    for (let i = 0; i < baseMask.length; i++) {
      const ev = editsRGBA[i * 4]
      const ea = editsRGBA[i * 4 + 3]
      if (ea < 128) continue
      if (ev < 64) {
        baseMask[i] = 0
      } else {
        baseMask[i] = 255
      }
    }
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] = baseMask[i / 4] >= 128 ? 0 : 255
  }

  if (posterize) {
    const maxLevel = posterize - 1
    for (let i = 0; i < data.length; i += 4) {
      data[i]     = Math.round(Math.round(data[i] * maxLevel / 255) * 255 / maxLevel)
      data[i + 1] = Math.round(Math.round(data[i + 1] * maxLevel / 255) * 255 / maxLevel)
      data[i + 2] = Math.round(Math.round(data[i + 2] * maxLevel / 255) * 255 / maxLevel)
    }
  }

  const outBuf = await sharp(data, {
    raw: { width: w, height: h, channels: 4 }
  })
    .avif({ quality: 100 })
    .toBuffer()

  return new Response(outBuf, {
    headers: {
      'content-type': 'image/avif',
      'content-disposition': 'inline; filename="refined.avif"'
    }
  })
}
