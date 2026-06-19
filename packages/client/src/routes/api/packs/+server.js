import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { fileURLToPath } from 'url'

const DIR = fileURLToPath(new URL('.', import.meta.url))
const PACKS_DIR = join(DIR, '../../../../../../assets/packs')

export function GET () {
  const files = readdirSync(PACKS_DIR).filter(f => f.endsWith('.json') && !f.startsWith('_'))
  const packs = files.map(f => {
    const raw = readFileSync(join(PACKS_DIR, f), 'utf-8')
    return JSON.parse(raw)
  })
  return Response.json(packs)
}
