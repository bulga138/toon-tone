import sharp from 'sharp'
import { writeFileSync } from 'fs'

const args = process.argv.slice(2)
const imgIn = args[0]
const imgOut = args[1]

let targetHex = null
let tolerance = 40
let posterize = 0
let medianSize = 0
let minArea = 50

for (let i = 2; i < args.length; i++) {
  if (args[i] === '--posterize') {
    posterize = parseInt(args[++i]) || 6
  } else if (args[i] === '--median') {
    medianSize = parseInt(args[++i]) || 3
  } else if (args[i] === '--no-median') {
    medianSize = 0
  } else if (args[i] === '--min-area') {
    minArea = parseInt(args[++i]) || 20
  } else if (args[i] === '--no-min-area') {
    minArea = 0
  } else if (args[i].startsWith('--')) {
  } else if (!targetHex) {
    targetHex = args[i]
  } else {
    tolerance = parseInt(args[i]) || 40
  }
}

if (!imgIn || !imgOut || !targetHex) {
  console.log('Usage: node scripts/prepare-image.mjs <input> <output> <hex-color> [tolerance] [options]')
  console.log('  Makes all pixels matching <hex-color> transparent, saves as AVIF.')
  console.log('  Defaults: tolerance=40, --min-area 50')
  console.log('  --posterize N: quantize output to N levels/channel')
  console.log('  --median N:    blur a COPY for color matching (output stays sharp) (default: off)')
  console.log('  --min-area N:  remove transparent components smaller than N px (default: 50)')
  console.log('  --no-min-area: disable small-component cleanup')
  console.log('  Example: pnpm prepare-image in.jpg out.avif E8A040')
  console.log('  Example: pnpm prepare-image in.jpg out.avif E8A040 30 --posterize 8')
  process.exit(1)
}

const hex = targetHex.replace('#', '')
const targetR = parseInt(hex.slice(0, 2), 16)
const targetG = parseInt(hex.slice(2, 4), 16)
const targetB = parseInt(hex.slice(4, 6), 16)
const toleranceSq = tolerance * tolerance

const targetW = 1200
const meta = await sharp(imgIn).metadata()

console.log(`Image: ${meta.width}x${meta.height} -> ${targetW}x${Math.round(meta.height * targetW / meta.width)}`)
console.log(`Target: #${hex} (rgb ${targetR},${targetG},${targetB}), tolerance: ${tolerance}`)
if (posterize) console.log(`Posterize: ${posterize} levels/channel (step≈${(255 / (posterize - 1)).toFixed(1)})`)
console.log(`Median for match: ${medianSize || 'disabled'}`)
console.log(`Min area: ${minArea || 'disabled'} pixels`)

// Read original (sharp) pixels
const { data, info } = await sharp(imgIn)
  .resize(targetW)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })

// If --median is set, read blurred copy for color matching
let matchData = data
if (medianSize) {
  const { data: blurData } = await sharp(imgIn)
    .resize(targetW)
    .median(medianSize)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  matchData = blurData
}

// Color match on matchData (blurred copy if --median, else original)
for (let i = 3; i < matchData.length; i += 4) {
  const pi = i - 3
  const dr = matchData[pi] - targetR
  const dg = matchData[pi + 1] - targetG
  const db = matchData[pi + 2] - targetB
  if (dr * dr + dg * dg + db * db <= toleranceSq) {
    data[i] = 0
  }
}

// Posterize the RGB output channels (only if requested)
if (posterize) {
  const maxLevel = posterize - 1
  for (let i = 0; i < data.length; i += 4) {
    data[i]     = Math.round(Math.round(data[i] * maxLevel / 255) * 255 / maxLevel)
    data[i + 1] = Math.round(Math.round(data[i + 1] * maxLevel / 255) * 255 / maxLevel)
    data[i + 2] = Math.round(Math.round(data[i + 2] * maxLevel / 255) * 255 / maxLevel)
  }
}

// Count transparent pixels
let matchCount = 0
for (let i = 3; i < data.length; i += 4) {
  if (data[i] < 255) matchCount++
}

const totalPixels = data.length / 4

// Remove small transparent components
if (minArea) {
  const w = info.width, h = info.height
  const visited = new Uint8Array(w * h)
  let totalComponents = 0
  let cleanedCount = 0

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

      totalComponents++
      if (component.length < minArea) {
        for (const pi of component) data[pi] = 255
        cleanedCount += component.length
      }
    }
  }

  matchCount -= cleanedCount
  if (totalComponents > 0) console.log(`Components: ${totalComponents}, removed ${cleanedCount} pixels (${totalComponents - cleanedCount} components kept)`)
}

console.log(`Matched: ${matchCount} / ${totalPixels} pixels (${(matchCount / totalPixels * 100).toFixed(1)}%)`)

const buf = await sharp(data, {
  raw: { width: info.width, height: info.height, channels: 4 }
})
  .avif({ quality: 100 })
  .toBuffer()

writeFileSync(imgOut, buf)
console.log(`Wrote ${imgOut} (${(buf.length / 1024).toFixed(1)} KB)`)
