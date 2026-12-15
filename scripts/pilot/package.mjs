import { build } from 'esbuild'
import { writeFileSync as save, readFileSync as read, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mixSound } from '../../src/film/audio.ts'
import { parseFilm, totalFrames } from '../../src/film/core.ts'
import assert from 'node:assert/strict'
const [picture, edit, sound, out] = process.argv.slice(2)
const load = (p) => JSON.parse(read(p))
const film = parseFilm({
  ...load(picture),
  audio: load(join(edit, 'mix.json')),
})
const { report } = mixSound(film, film.audio)
assert.equal(report.clipped, 0)
assert.equal(report.samples, 14400000)
assert.equal(totalFrames(film), 7200)
const captions = read(join(sound, 'captions.srt'), 'utf8')
  .trim()
  .split(/\n\n+/)
  .map((s) => {
    const [, range, ...words] = s.split('\n')
    const seconds = range.split(' --> ').map((t) =>
      t
        .replace(',', '.')
        .split(':')
        .reduce((n, v) => n * 60 + Number(v), 0),
    )
    assert(seconds[0] < seconds[1] && seconds[1] <= 300)
    return [...seconds, words.join('\n')]
  })
const lib = await build({
  entryPoints: [
    fileURLToPath(new URL('../../src/film/player.ts', import.meta.url)),
  ],
  platform: 'browser',
  target: 'es2022',
  format: 'iife',
  globalName: 'studio',
  bundle: true,
  write: false,
  minify: true,
})
const json = (s) => JSON.stringify(s).replaceAll('<', '\\u003c')
const html = read(new URL('player.html', import.meta.url), 'utf8')
  .replace('/*LIBRARY*/', () =>
    lib.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  )
  .replace('/*FILM*/', () => json(film))
  .replace('/*SUBS*/', () => json(captions))
mkdirSync(out)
save(join(out, 'film.json'), JSON.stringify(film))
save(join(out, 'screening.html'), html)
save(join(out, 'audio-report.json'), JSON.stringify(report))
const cuts = [0, 60, 120, 179, 239, 300]
for (let i = 0; i < 5; i++) {
  const shots = film.shots.filter(
    (s) =>
      s.motionStartFrame >= cuts[i] * 24 &&
      s.motionStartFrame < cuts[i + 1] * 24,
  )
  const projects = Object.fromEntries(
    [...new Set(shots.map((s) => s.project))].map((id) => [
      id,
      film.projects[id],
    ]),
  )
  const reel = parseFilm({
    ...film,
    id: 'reel' + (i + 1),
    audio: undefined,
    shots,
    projects,
  })
  assert.equal(totalFrames(reel), 24 * (cuts[i + 1] - cuts[i]))
  save(join(out, 'reel' + (i + 1) + '.json'), JSON.stringify(reel))
}
console.log({
  shots: film.shots.length,
  captions: captions.length,
  frames: totalFrames(film),
  ...report,
})
