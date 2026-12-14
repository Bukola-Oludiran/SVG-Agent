import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { picture } from './picture.mts'
import { boards } from './boards.mts'
import { digest } from '../../src/project/exchange'
import { mixStems, savePackage } from '../../src/film/delivery/package'
import { compose } from './score.mts'
import { pack } from '../delivery/offline.mts'
const dir = process.argv[2]!
const revised = process.argv[3] === 'revised'
if (!dir || (!revised && process.argv[3] !== 'first'))
  throw Error('author.mts NEW-DIRECTORY first|revised')
mkdirSync(dir)
const media = new Map<string, Buffer>()
const sound = []
const cues: Record<string, unknown> = {}
for (const id of ['score', 'weather', 'foley'] as const) {
  const { bytes, cues: events } = compose(id, revised)
  const hash = digest(bytes)
  media.set(hash, bytes)
  sound.push({
    id,
    hash,
    gain: 1,
    license:
      'Original synthesized sound for The Last Wick, included for editing and screening',
  })
  cues[id] = events
}
const d = picture(revised, sound)
const source = join(dir, 'authoring')
savePackage(source, d, (key) => media.get(key)!)
media.clear()
const mix = mixStems(source, d)!
writeFileSync(join(dir, 'master.wav'), mix.bytes)
const save = (name: string, v: unknown) =>
  writeFileSync(join(dir, name), JSON.stringify(v, null, 2))
save('cue-sheet.json', {
  version: 1,
  fps: 24,
  sampleRate: 48000,
  frames: d.length,
  revision: d.revision,
  shots: boards.map(([id, a, b, action]) => ({
    id,
    from: a * 24,
    until: b * 24,
    action,
  })),
  cues,
  stems: sound,
  mix: mix.report,
})
mkdirSync(join(dir, 'art'))
for (const s of d.manifest.scenes) {
  const art = d.assets.get(s.pin.hash)!
  writeFileSync(join(dir, 'art', s.id + '.svg'), art.source)
  save('art/' + s.id + '.motion.json', s.motion)
  save('art/' + s.id + '.rig.json', {
    pin: s.pin,
    targets: art.rig,
    axes: 'SVG group origins in document space. Positive key y translates upward.',
    channels: s.motion.tracks.map((k) => [k.target, k.property]),
  })
}
console.log({ revision: d.revision, frames: d.length, mix: mix.report })
if (revised) save('offline-check.json', await pack(source, join(dir, 'player')))
