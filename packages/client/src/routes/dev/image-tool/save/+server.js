import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { dev } from '$app/environment'

const DIR = fileURLToPath(new URL('.', import.meta.url))
const ASSETS_DIR = join(DIR, '../../../../../../../assets')

export async function POST({ request }) {
  if (!dev) return new Response('Not available', { status: 404 })

  const formData = await request.formData()
  const image = formData.get('image')
  const packId = formData.get('packId')
  const entryJson = formData.get('entry')

  if (!image || !packId || !entryJson) {
    return new Response('Missing image, packId, or entry', { status: 400 })
  }

  const entry = JSON.parse(entryJson)
  const imageFile = entry.imageFile
  const imageDir = join(ASSETS_DIR, 'images', packId)
  const packFile = join(ASSETS_DIR, 'packs', packId + '.json')

  if (!existsSync(imageDir)) {
    mkdirSync(imageDir, { recursive: true })
  }

  const buf = Buffer.from(await image.arrayBuffer())
  writeFileSync(join(imageDir, imageFile), buf)

  let pack
  if (existsSync(packFile)) {
    pack = JSON.parse(readFileSync(packFile, 'utf-8'))
  } else {
    pack = { packId, name: packId, images: [] }
  }

  pack.images = pack.images.filter(i => i.imageId !== entry.imageId)
  pack.images.push(entry)
  writeFileSync(packFile, JSON.stringify(pack, null, 2) + '\n')

  return Response.json({
    ok: true,
    path: `assets/images/${packId}/${imageFile}`,
    packFile: `assets/packs/${packId}.json`
  })
}
