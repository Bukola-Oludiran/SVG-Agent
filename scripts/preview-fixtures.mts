import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
export const hash = (s: string | Buffer) =>
  createHash('sha256').update(s).digest('hex')
const fixture = (name: string) =>
  readFileSync(new URL('../examples/preview/' + name, import.meta.url))
export const film = gunzipSync(fixture('bell.json.gz')).toString()
export const bell: string = JSON.parse(film).projects.valley.asset.source
// Independent stress case with no animation or offscreen drawing.
const grid = Array.from(
  { length: 12000 },
  (_, i) =>
    `<rect x="${(i % 150) * 8}" y="${Math.floor(i / 150) * 8}" width="6" height="6" fill="#${(0x100000 + i * 107).toString(16)}"/>`,
).join('')
export const scenes = {
  lantern: fixture('lantern.svg').toString(),
  bell,
  grid:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 640" width="1200" height="640">' +
    grid +
    '</svg>',
  offscreen: fixture('offscreen.svg').toString(),
}
