import { readFileSync } from 'node:fs'
import { compassStudy } from '../../src/illustration/grip-motion'
import { gripOverlay } from '../../src/illustration/grip-study'

export function meridian(source: string) {
  const pose = compassStudy(
    JSON.parse(
      readFileSync(
        new URL(
          '../../examples/illustration/phase-6/grip/guide.json',
          import.meta.url,
        ),
        'utf8',
      ),
    ),
  )
  const art = source.replace(
    'viewBox="0 0 1000 1000"',
    'viewBox="620 433 380 380"',
  )
  if (!art.includes('<g id="bearing">') || !art.includes('<g id="fingers">'))
    throw Error('Expected assembled M83.1 artwork')
  return (frame: number, overlay = false) => {
    const { guide, turns } = pose(frame)
    let svg = art
    for (const { id, angle, px, py } of turns) {
      const transform = `transform="rotate(${angle} ${px} ${py})"`
      for (const part of id === 'ring' ? ['ring', 'band'] : [id]) {
        const tag = `<g id="${part}">`
        if (!svg.includes(tag)) throw Error('Missing drawing ' + part)
        svg = svg.replace(tag, `<g id="${part}" ${transform}>`)
      }
    }
    const pressure = 1 - turns.reduce((sum, t) => sum + t.angle, 0) / 32
    svg = svg.replace(
      /(<g id="shadow-contact"[^>]*opacity=")[^"]+"/,
      (_, start) => start + 0.57 * pressure + '"',
    )
    if (overlay) svg = svg.replace('</svg>', gripOverlay(guide) + '</svg>')
    return svg
  }
}
