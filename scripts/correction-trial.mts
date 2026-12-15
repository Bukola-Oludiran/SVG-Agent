import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { correctFilm, replayCorrections, coverage } from '../src/film/correction'
import { fingerprint } from '../src/film/continuity/schema'
import { inspectSequence } from '../src/film/continuity/inspect'
import { mixSound } from '../src/film/audio'
import { parseFilm, type FilmProject, totalFrames } from '../src/film/core'
import { correctionLibrary } from '../examples/illustration/phase-6/correction'
import { openDriver } from './correction-driver.mjs'

const begin = performance.now()
const out = process.argv[2] ?? 'correction-trial'
mkdirSync(out)
function save(name: string, value: unknown) {
  const path = join(out, name + '.json')
  writeFileSync(path, JSON.stringify(value, null, 2), { flag: 'wx' })
  return JSON.parse(readFileSync(path, 'utf8'))
}
const { clean, faulty, intentional, plan, allowed } = correctionLibrary()
const source = save('source.film', faulty)
save('clean.film', clean)
save('intentional.film', intentional)
save('corrections', plan)
save('exceptions', allowed)
const session = await openDriver(faulty.width, faulty.height)
try {
  const { driver, frame } = session
  const frames = Array.from({ length: totalFrames(clean) }, (_, i) => i)
  const captured: FilmProject[] = []
  const scan = driver.scan
  driver.scan = async (...args) => {
    const result = await scan(...args)
    if (!args[3]) captured.push(args[0])
    console.log('Checked', args[2].length, 'frames')
    return result
  }
  const result = await correctFilm(source, plan, driver)
  const original = captured[0]!
  const { report } = result
  save('review', report)
  save(
    'failed',
    report.attempts.filter((a) => !a.accepted),
  )
  console.log(report.attempts.map((a) => [a.check, a.accepted, a.reasons]))
  const recipe = save('recipe', result.recipe)
  const corrected = parseFilm(save('accepted.film', result.film))
  const replay = replayCorrections(source, recipe)
  assert.equal(fingerprint(replay), fingerprint(corrected))
  assert.equal(fingerprint(replayCorrections(corrected, recipe, true)), fingerprint(faulty))
  const detected = new Set(report.initial.faults.map((row) => row.id))
  assert.equal(detected.size, plan.targets.length)
  assert.deepEqual(report.needsReview, [])
  assert.equal(fingerprint(corrected), fingerprint(clean))
  assert.deepEqual(inspectSequence(corrected, plan.sequence).findings, [])
  const controls = await correctFilm(clean, plan, driver)
  const negative = await correctFilm(intentional, allowed, driver)
  const falseAlarms = [controls, negative].reduce(
    (n, r) => n + new Set(r.report.initial.faults.map((i) => i.id)).size,
    0,
  )
  assert.equal(falseAlarms, 0)
  assert.equal(new Set(negative.report.initial.waived.map((i) => i.id)).size, plan.targets.length)
  for (const test of [controls, negative]) {
    assert.equal(test.recipe.source, test.recipe.result)
    assert.equal(test.recipe.steps.length, 0)
    assert.equal(test.report.attempts.length, 0)
  }
  save('controls', { clean: controls.report, intentional: negative.report })
  await scan(corrected, plan, frames)
  const cleanFrames = captured[1]!
  for (const name of ['before', 'after', 'proof']) mkdirSync(join(out, name))
  for (const f of frames) {
    const before = frame(original, f),
      after = frame(corrected, f)
    assert.equal(after.png === frame(cleanFrames, f).png, true, 'Different clean control at ' + f)
    assert.equal(after.png === frame(result.film, f).png, true, 'Incremental mismatch at ' + f)
    for (const [tag, img] of [
      ['before', before],
      ['after', after],
    ] as const)
      writeFileSync(join(out, tag, f + '.png'), Buffer.from(img.png, 'base64'))
  }
  const comparisons = []
  for (const t of plan.targets) {
    const row = report.initial.faults.filter((r) => r.id === t.id).sort((a, b) => b.value - a.value)[0]!
    const f = t.id === 'snow' ? 51 : row.frame
    const pair = []
    for (const [name, film] of [
      ['before', original],
      ['after', corrected],
    ] as const) {
      const plate = await session.plate(film, t, f)
      const files: Record<string, string> = {}
      for (const [mode, png] of Object.entries(plate.modes)) {
        const file = 'proof/' + t.id + '-' + name + '-' + mode + '.png'
        writeFileSync(join(out, file), Buffer.from(png, 'base64'))
        files[mode] = file
      }
      pair.push({ name, stats: plate.stats, files })
    }
    comparisons.push({
      id: t.id,
      frame: f,
      source: t.source,
      shot: t.shot,
      crop: t.crop,
      range: t.range,
      reason: t.effect,
      scope: coverage[t.detector.kind],
      peak: row.value,
      attempts: report.attempts.filter((a) => a.check === t.id).length,
      pair,
    })
  }
  const audio = mixSound(corrected, corrected.audio!)
  assert.deepEqual(audio.report, mixSound(faulty, faulty.audio!).report)
  const pcm = Buffer.alloc(audio.left.length * 4)
  for (let i = 0; i < audio.left.length; i++) {
    pcm.writeInt16LE(Math.round(32767 * audio.left[i]!), 4 * i)
    pcm.writeInt16LE(Math.round(32767 * audio.right[i]!), 4 * i + 2)
  }
  writeFileSync(join(out, 'mix.pcm'), pcm)
  const protectedChanges = report.attempts
    .filter((a) => a.accepted)
    .flatMap((a) => a.pixels)
    .reduce((n, r) => n + r.protected, 0)
  const asset = corrected.projects.relay!.asset
  const summary = {
    version: 1,
    source: recipe.source,
    result: recipe.result,
    frames: frames.length,
    fps: corrected.fps,
    detected: detected.size,
    accepted: recipe.steps.length,
    falseAlarms,
    controls: 2 * plan.targets.length,
    protectedChanges,
    renderer: session.stats(),
    elapsedMs: performance.now() - begin,
    peakKiB: process.resourceUsage().maxRSS,
    svgBytes: asset.kind === 'svg' ? Buffer.byteLength(asset.source) : 0,
    marks: asset.kind === 'svg' ? asset.source.match(/<(path|circle|rect)\b/g)?.length : 0,
    audio: audio.report,
    exposure: fingerprint(corrected.projects.relay!.motion.tracks.filter((t) => t.property === 'visible')),
    beforeContinuity: inspectSequence(faulty, plan.sequence).findings,
    afterContinuity: inspectSequence(corrected, plan.sequence).findings,
    comparisons,
  }
  save('comparison', summary)
  console.log(
    'Verified',
    summary.accepted,
    'repairs.',
    falseAlarms,
    'false alarms.',
    protectedChanges,
    'protected changes.',
  )
} finally {
  await session.close()
}
