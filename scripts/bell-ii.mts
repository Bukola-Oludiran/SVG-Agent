/** Run the shot checks against frozen rest anchors, independent of revised track pivots. */
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { parseFilm, totalFrames, exportShot, cameraAt } from '../src/film/core'
import { sampleParticles, type Particle } from '../src/film/particles'
import { openReview } from './review/run.mts'
import { reviewSchema } from '../src/film/review'

const [source, out] = process.argv.slice(2)
if (!source || !out) throw Error('Supply a film and a new output directory')
const raw = await readFile(source)
const film = parseFilm(JSON.parse(raw.toString()))
const readExample = async (file: string) =>
  JSON.parse(
    await readFile(
      new URL('../examples/bell-ii/' + file + '.json', import.meta.url),
      'utf8',
    ),
  )
const sockets: Record<string, [string, number, number]> =
  await readExample('sockets')
const boards: [string, number, string, [number, number, number, number][]][] =
  await readExample('boards')
assert.equal(film.fps, 24)
assert.equal(totalFrames(film), 1440)
assert.equal(film.shots.length, boards.length)
assert.equal(film.shots.length, 6)
// The camera changes at the wide cut. Compare the actual last shot against
// an uninterrupted simulation projected through that same incoming camera.
const moon = film.shots[4]!,
  echo = film.shots[5]!
assert.ok(
  moon.particles && echo.particles,
  'Both night shots require atmosphere',
)
const continuous = structuredClone(moon.particles)
for (const e of continuous.emitters) e.birth[1] += echo.durationFrames
const fade = [102, 143] as const
assert.deepEqual(echo.particles.fadeOut, fade)
for (let f = 0; f < echo.durationFrames; f++) {
  const camera = cameraAt(echo, f)
  const expected = sampleParticles(
    continuous,
    film,
    camera,
    moon.durationFrames + f,
  ).particles
  const actual: Particle[] = sampleParticles(
    echo.particles,
    film,
    camera,
    f,
  ).particles
  assert.ok(expected.length > 0)
  if (f <= fade[0])
    assert.deepEqual(actual, expected, 'Atmosphere changed at echo frame ' + f)
  else if (f < fade[1]) {
    assert.equal(actual.length, expected.length)
    for (const [i, particle] of actual.entries()) {
      const ref = expected[i]!
      assert.ok(
        particle.id === ref.id &&
          particle.opacity > 0 &&
          particle.opacity < ref.opacity,
      )
    }
  } else assert.equal(actual.length, 0)
}
const checks = Object.entries(sockets).map(([target, [anchor, x, y]]) => {
  const point = ['ember', 'pearl'].includes(anchor)
    ? [x - 1060, y - 660]
    : [(x - 960) / 960, (960 - y) / 960]
  return {
    kind: 'attachment',
    id: target,
    target,
    anchor,
    point,
    anchorPoint: point,
    threshold: 0.25,
  }
})
const shots = []
const studio = await openReview()
try {
  await mkdir(out)
  for (const [index, shot] of film.shots.entries()) {
    const [id, start, , poses] = boards[index]!
    assert.equal(shot.id, id)
    assert.equal(shot.motionStartFrame, start * 24)
    assert.equal(shot.durationFrames, poses.at(-1)![0] * 24)
    const points = [
      0,
      Math.floor(shot.durationFrames / 2),
      shot.durationFrames - 1,
    ]
    const plan = reviewSchema.parse({
      version: 1,
      shot: id,
      checks,
      lockedFrames: points,
      reviewFrames: points,
    })
    const folder = join(out, id)
    const report = await studio.run({ ...film, audio: undefined }, plan, folder)
    assert.equal(report.firstFilmFrame, start * 24)
    assert.equal(report.checkedFrames, shot.durationFrames)
    assert.equal(report.motion.joints.length, checks.length)
    for (const joint of report.motion.joints)
      assert.equal(joint.checkedFrames, shot.durationFrames)
    await writeFile(
      join(folder, 'studio.project.json'),
      JSON.stringify(exportShot(film, index)),
      { flag: 'wx' },
    )
    const worst = report.motion.joints.reduce((a, b) =>
      a.maxGapPx > b.maxGapPx ? a : b,
    )
    shots.push({
      id,
      first: report.firstFilmFrame,
      frames: report.checkedFrames,
      findings: report.findings.length,
      worst,
    })
    console.log(id, report.findings.length, worst.id, worst.maxGapPx)
  }
} finally {
  await studio.close()
}
const passed = shots.every((s) => s.findings === 0)
const summary = {
  filmSha256: createHash('sha256').update(raw).digest('hex'),
  shots,
  atmosphere: { shot: echo.id, checkedFrames: echo.durationFrames, fade },
  anchors: checks.length,
  observations: checks.length * totalFrames(film),
  passed,
  scope:
    'Projected point agreement. Inspect contours and occlusions separately.',
  humanReview: 'pending',
}
await writeFile(join(out, 'checks.json'), JSON.stringify(summary, null, 2), {
  flag: 'wx',
})
if (!passed) process.exitCode = 1
