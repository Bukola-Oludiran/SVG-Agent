import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [dir, dest] = process.argv.slice(2)
if (!dir || !dest)
  throw Error('Supply rendered clip directory and a new HTML file')
const items: { code: string; video: string }[] = JSON.parse(
  readFileSync(join(dir, 'private.json'), 'utf8'),
)
if (items.length !== 12 || new Set(items.map((t) => t.code)).size !== 12)
  throw Error('Expected twelve unique clips')
const payload = items
  .map(({ code, video }) => {
    if (!/^[a-f0-9-]{12}$/.test(code)) throw Error('Invalid clip ID')
    const data = readFileSync(join(dir, code + '.mp4'))
    if (createHash('sha256').update(data).digest('hex') !== video)
      throw Error('Clip hash mismatch')
    return { code, video, bytes: data.toString('base64') }
  })
  .sort((a, b) => a.code.localeCompare(b.code))
const html = readFileSync(new URL('./screen.html', import.meta.url), 'utf8')
writeFileSync(
  dest,
  html.replace('STUDY_DATA', () => JSON.stringify(payload)),
  { flag: 'wx' },
)
