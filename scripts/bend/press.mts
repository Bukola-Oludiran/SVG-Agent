import {
  artwork,
  channel,
  control,
  group,
  joint,
  replaceArt,
  switchTakes,
} from '../performance/switch.mts'
import { bendRim, rotate } from '../../src/motion/bend'
import { swapWriter } from '../../src/characters/turn'
import { parseFilm } from '../../src/film/core'
import { sampleKeys } from '../../src/motion/core'
import { points } from './scene'

export function presses(stretch: number) {
  const wedge = switchTakes(control()).c
  const gap = structuredClone(wedge),
    p = gap.projects.bridge!
  // The original split was never archived as a film. Reconstruct that
  // failure by removing just the fan and leaving the overlap in place.
  const fan = /<g id="fold\d+"[^>]*>.*?<\/g>/g
  const before = artwork(p)
  if (before.match(fan)?.length !== 12) throw Error('Recheck M84 fan')
  replaceArt(p, before.replace(fan, ''))
  p.motion.tracks = p.motion.tracks.filter((t) => !/^fold\d+$/.test(t.target))
  const bound = structuredClone(gap),
    base = bound.projects.bridge!
  const track = channel(base, 'forearm', 'rotation'),
    writer = swapWriter('bend', 24)
  const angles = Array.from({ length: 27 }, (_, i) =>
    sampleKeys(track.keys, (459 + i) / 24),
  )
  const rims = angles
    .map((angle, i) => {
      const id = 'rim' + i
      writer.emit(id, 'visible', 0, 0)
      writer.emit(id, 'visible', 459 + i, 1)
      writer.emit(id, 'visible', 460 + i, 0)
      // SVG y points down. Fill behind both cut edges, with a small bleed
      // at the ends to cover antialiasing between separately painted paths.
      const arc = bendRim(joint, [529, 1010], Math.min(0, angle), stretch)
      const line = points(arc)
      const [x, y] = rotate([22, 36], angle)
      return `<g id="${id}" opacity="0"><path d="M527 936L509 972L${line}L${527 + x} ${936 + y}Z" fill="#da472e" stroke="#da472e" stroke-width="2"/><path d="M${line}" fill="none" stroke="#101333" stroke-width="8"/></g>`
    })
    .join('')
  const start = group('sleeve', '').slice(0, -4)
  if (!artwork(base).includes(start)) throw Error('Missing sleeve')
  replaceArt(base, artwork(base).replace(start, start + rims))
  base.motion.tracks.push(...writer.generated.values())
  return { gap: parseFilm(gap), wedge, bound: parseFilm(bound), angles }
}
