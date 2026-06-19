import { readFileSync, existsSync } from 'fs'
import { join } from 'path'
import { fileURLToPath } from 'url'

const DIR = fileURLToPath(new URL('.', import.meta.url))
// from packages/client/src/routes/assets/[...path]/ up to root
const ASSETS_DIR = join(DIR, '../../../../../../assets')

export function GET ({ params }) {
  const file = join(ASSETS_DIR, params.path)
  if (!existsSync(file)) {
    return new Response('Not found', { status: 404 })
  }

  const ext = file.split('.').pop()
  const mime = {
    avif: 'image/avif',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    json: 'application/json',
    svg: 'image/svg+xml'
  }[ext] || 'application/octet-stream'

  const body = readFileSync(file)
  return new Response(body, {
    headers: { 'content-type': mime, 'cache-control': 'max-age=3600' }
  })
}
