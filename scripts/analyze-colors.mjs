import sharp from 'sharp'
import { writeFileSync } from 'fs'

const imgIn = process.argv[2]
const levels = parseInt(process.argv[3]) || 8
const previewOut = process.argv[4] || imgIn.replace(/\.\w+$/, `-posterized.png`)

if (!imgIn) {
  console.log('')
  console.log('  Analyze image colors → pick a target hex → run prepare-image')
  console.log('')
  console.log('  Usage:')
  console.log('    node scripts/analyze-colors.mjs <image> [levels=8] [preview-out]')
  console.log('')
  console.log('  Steps:')
  console.log('    1. Runs on source image')
  console.log('    2. Saves a posterized preview so you can SEE the flat color regions')
  console.log('    3. Prints every color group with hex, pixel count, and coverage %')
  console.log('    4. You pick the hex of the area you want transparent')
  console.log('    5. Run prepare-image with that hex')
  console.log('')
  console.log('  Example:')
  console.log('    pnpm analyze-colors assets/images/core-90s/hey-arnold-helga-baseball.jpg 10')
  console.log('    pnpm prepare-image in.jpg out.avif FFDB49 28 --posterize 10')
  console.log('')
  process.exit(1)
}

const maxLevel = levels - 1
const step = 255 / maxLevel

const { data, info } = await sharp(imgIn)
  .resize(1200)
  .raw()
  .toBuffer({ resolveWithObject: true })

const channels = info.channels
const posterized = Buffer.alloc(data.length)
const colorMap = new Map()

for (let i = 0; i < data.length; i += channels) {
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

const total = data.length / channels
const sorted = [...colorMap.entries()]
  .map(([key, count]) => {
    const [r, g, b] = key.split(',').map(Number)
    const hex = r.toString(16).padStart(2, '0') + g.toString(16).padStart(2, '0') + b.toString(16).padStart(2, '0')
    return { rgb: `(${r},${g},${b})`, hex, count, pct: (count / total) * 100 }
  })
  .sort((a, b) => b.count - a.count)

const previewBuf = await sharp(posterized, {
  raw: { width: info.width, height: info.height, channels }
})
  .png()
  .toBuffer()

writeFileSync(previewOut, previewBuf)

const halfStep = Math.round(step / 2)

// For each color, find nearest-neighbor distance in RGB space to suggest a safe tolerance
const colors3 = sorted.map(c => c.rgb.match(/\d+/g).map(Number))
for (const c of sorted) {
  const [r1, g1, b1] = c.rgb.match(/\d+/g).map(Number)
  let minDist = Infinity
  for (const [r2, g2, b2] of colors3) {
    if (r1 === r2 && g1 === g2 && b1 === b2) continue
    const d = Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
    if (d < minDist) minDist = d
  }
  c.nearestDist = minDist === Infinity ? 255 : minDist
  c.suggestedTol = Math.min(Math.floor(step * 0.9), Math.floor(minDist * 0.8), 40)
}

console.log('')
console.log(`  Posterized preview → ${previewOut}`)
console.log(`  ${sorted.length} color groups at ${levels} levels/channel (step≈${step.toFixed(1)})\n`)
console.log(`  ${'RANK'.padStart(5)}  ${'COLOR'.padEnd(18)}  ${'HEX'.padEnd(9)}  ${'PIXELS'.padStart(9)}  ${'COVERAGE'.padStart(8)}  ${'TOL'}  ${'CMD'}`)
console.log(`  ${'─'.repeat(5)}  ${'─'.repeat(18)}  ${'─'.repeat(9)}  ${'─'.repeat(9)}  ${'─'.repeat(8)}  ${'─'.repeat(3)}  ${'─'.repeat(55)}`)

sorted.slice(0, 30).forEach((c, i) => {
  const rank = (i + 1).toString().padStart(5)
  const color = c.rgb.padEnd(18)
  const hex = `#${c.hex.toUpperCase()}`.padEnd(9)
  const px = c.count.toLocaleString().padStart(9)
  const pct = c.pct.toFixed(2).padStart(6) + '%'
  const tol = c.suggestedTol.toString().padStart(3)
  const cmd = `pnpm prepare-image <input> <output> ${c.hex.toUpperCase()} ${c.suggestedTol} --posterize ${levels}`
  console.log(`  ${rank}  ${color} ${hex} ${px} ${pct}  ${tol}  ${cmd}`)
})

if (sorted.length > 30) {
  console.log(`  ${'─'.repeat(5)}  ${'─'.repeat(18)}  ${'─'.repeat(9)}  ${'─'.repeat(9)}  ${'─'.repeat(8)}  ${'─'.repeat(3)}  ${'─'.repeat(55)}`)
  console.log(`  ... ${sorted.length - 30} more groups`)
}
console.log('')
console.log(`  Tip: look at ${previewOut} to identify which flat-color region`)
console.log(`  belongs to your target (shirt, hat, etc.), then copy-paste the CMD.`)
console.log(`  Tolerance = half the RGB distance to nearest color group (capped at 40).`)
console.log('')
