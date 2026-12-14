import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseProject, type StudioProject } from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'
import { inspectStage, bakeStage } from '../../src/spatial/compile'
import { parseStage } from '../../src/spatial/schema'
import { type V3 } from '../../src/film/projection'

const read = (name: string): unknown => JSON.parse(readFileSync(name, 'utf8'))
const usage =
  'film spatial demo NEW_DIR [STAGE] | spatial inspect BASE RIG PLAN STAGE | spatial bake BASE RIG PLAN STAGE NEW_DIR'
async function publish(
  out: string,
  base: StudioProject,
  rigInput: unknown,
  body: unknown,
  input: unknown,
  demo = false,
) {
  if (existsSync(out)) throw Error('Choose a new output directory')
  const { stage, rig, plan } = parseStage(input, rigInput, body)
  const { report, sample, project } = bakeStage(base, rig, plan, stage)
  const measurements = Array.from({ length: plan.frames }, (_, f) => {
    const { frame, lens, contacts, owners, centers } = sample(f)
    return { frame, lens, contacts, owners, centers }
  })
  const width = 1920,
    height = 1080
  const sound = demo ? (await import('../body/foley.mts')).foley() : undefined
  // Camera motion is already in the native SVG tracks. Keep the Film
  // camera at identity, including when reopening the result offline.
  const film = parseFilm({
    version: 1,
    id: 'crossing',
    title: demo ? 'Orbital Post · The Handoff' : 'Perspective stage',
    fps: plan.fps,
    width,
    height,
    background: '#19162d',
    projects: { stage: project },
    shots: [
      {
        id: 'pass',
        project: 'stage',
        camera: [{ frame: 0, x: width / 2, y: height / 2, scale: 1 }],
        durationFrames: plan.frames,
      },
    ],
    audio: sound,
  })
  const save = (name: string, value: unknown, pretty = false) =>
    writeFileSync(
      join(out, name + '.json'),
      JSON.stringify(value, null, pretty ? 2 : 0) + '\n',
      { flag: 'wx' },
    )
  mkdirSync(out, { recursive: true })
  save('film', film)
  save('base', base)
  save('rig', rig, true)
  save('plan', plan, true)
  save('stage', stage, true)
  save('project', project)
  save('motion', project.motion)
  save('report', { ...report, measurements })
  if (demo) {
    const { editor } = await import('./editor.mts')
    await editor(out, base, rig, plan, stage)
    // Move the parcel only in depth at the load transfer. Densifying this
    // span keeps the rest of the timing intact for an isolated failure.
    const bad = structuredClone(stage)
    const crate = bad.props[0]!
    const original = stage.props[0]!.depth
    const { interval } = await import('../../src/spatial/schema')
    crate.depth = measurements.map(({ frame, centers }) => {
      const { a, b, lerp } = interval(original, frame)
      return {
        frame,
        z: (centers[crate.target] as V3)[2] + (frame === 146 ? 400 : 0),
        yaw: lerp(a.yaw, b.yaw),
        ease: 'hold',
      }
    })
    const failure = inspectStage(base, rig, plan, bad).report
    if (failure.ok || failure.misses.some((m) => m.frame !== 146))
      throw Error('Expected one unreachable frame')
    save('unreachable.stage', bad, true)
    save('unreachable.report', failure, true)
  }
  console.log(JSON.stringify(report, null, 2))
}
export async function command(args: string[]) {
  const [mode, a, b, c, d, e] = args
  if (mode === 'demo' && a && (args.length === 2 || args.length === 3)) {
    const { spatialExample } = await import('./demo.mts')
    const { base, rig, plan, stage } = spatialExample()
    return publish(a, base, rig, plan, b ? read(b) : stage, true)
  }
  if (
    !a ||
    !b ||
    !c ||
    !d ||
    !(
      (mode === 'bake' && e && args.length === 6) ||
      (mode === 'inspect' && args.length === 5)
    )
  )
    throw Error(usage)
  const base = parseProject(read(a))
  if (mode === 'inspect') {
    const { report } = inspectStage(base, read(b), read(c), read(d))
    console.log(JSON.stringify(report, null, 2))
    if (!report.ok) process.exitCode = 1
    return
  }
  return publish(e!, base, read(b), read(c), read(d))
}
