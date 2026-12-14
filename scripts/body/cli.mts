import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseProject, type StudioProject } from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'
import {
  bakeBody,
  inspectBody,
  parseBodyPlan,
  parseBodyRig,
  UnreachableBody,
  type BodyPlan,
  type BodyRig,
} from '../../src/characters/body'

const usage =
  'film body demo NEW_DIR [SAVED_PLAN] | body inspect BASE RIG PLAN | body bake BASE RIG PLAN NEW_DIR'
function save(dir: string, name: string, obj: unknown, pretty = false) {
  writeFileSync(
    join(dir, name + '.json'),
    JSON.stringify(obj, null, pretty ? 2 : 0) + '\n',
    { flag: 'wx' },
  )
}

async function deliver(
  out: string,
  base: StudioProject,
  rig: BodyRig,
  plan: BodyPlan,
  demo: boolean,
) {
  if (existsSync(out)) throw Error('Choose a new output directory')
  const { report, project, sample } = bakeBody(base, rig, plan)
  mkdirSync(out, { recursive: true })
  save(out, 'base', base)
  save(out, 'rig', rig, true)
  save(out, 'plan', plan, true)
  save(out, 'project', project)
  save(out, 'motion', project.motion)
  save(out, 'report', {
    ...report,
    measurements: Array.from({ length: plan.frames }, (_, frame) => {
      const { owners, contacts } = sample(frame)
      return { frame, owners, contacts }
    }),
  })
  if (demo) {
    const { review } = await import('./review.mts')
    const { foley } = await import('./foley.mts')
    const camera = (frame: number, x: number, y: number, scale: number) => ({
      frame,
      x: 2 * x,
      y: 2 * y,
      scale,
      ease: 'sine.inOut',
    })
    const film = parseFilm({
      version: 1,
      id: 'handoff',
      title: 'Orbital Post · The Handoff',
      width: 1920,
      height: 1080,
      fps: plan.fps,
      background: '#19162d',
      projects: { stage: project },
      shots: [
        {
          id: 'pass',
          project: 'stage',
          durationFrames: plan.frames,
          camera: [
            camera(0, 440, 288, 1.1),
            camera(14, 440, 288, 1.1),
            camera(44, 453, 265, 1.064),
            camera(113, 505, 266, 1.085),
            camera(144, 510, 205, 1.4),
            camera(170, 510, 205, 1.4),
            camera(209, 504, 198, 1.45),
          ],
          notes:
            'Keep both feet in frame through the last step. Push in on the shared grip. Hold for the chirp.',
        },
      ],
      audio: foley(),
    })
    save(out, 'film', film)
    await review(out, base, rig, plan)
    // Freeze every other sample of the affected span to isolate one bad frame.
    const bad = structuredClone(plan)
    const keys = bad.props[0]!.keys
    const i = keys.findIndex((k) => k.frame === 140)
    keys.splice(
      i + 1,
      0,
      ...[141, 142, 143, 144, 145].map((frame) => {
        const pose = sample(frame).parts.crate!
        if (frame === 141) pose.point = [850, 50]
        return { frame, ...pose, ease: 'hold' as const }
      }),
    )
    const failure = inspectBody(base, rig, bad).report
    if (failure.ok || failure.misses.some((m) => m.frame !== 141))
      throw Error('Expected unreachable handles only at frame 141')
    try {
      bakeBody(base, rig, bad)
      throw Error('Unreachable pose accepted')
    } catch (e) {
      if (!(e instanceof UnreachableBody)) throw e
    }
    save(out, 'unreachable.plan', bad, true)
    save(out, 'unreachable.report', failure, true)
  }
  console.log(JSON.stringify(report, null, 2))
}
function read(name: string) {
  return JSON.parse(readFileSync(name, 'utf8'))
}
export async function command(args: string[]) {
  const [mode, a, b, c, d] = args
  if (mode === 'demo' && (args.length === 2 || args.length === 3) && a) {
    const { example } = await import('./demo.mts')
    const { base, rig, plan } = example()
    if (b) {
      // Only these fields can change in the editor. The sound cues, shadows
      // and camera are tied to the exact timing of the approved performance.
      const edited = parseBodyPlan(read(b))
      const parcel = plan.props[0]!,
        saved = edited.props[0]
      if (saved?.owners[1]) parcel.owners[1]!.frame = saved.owners[1].frame
      for (const [i, key] of parcel.keys.entries())
        key.point = saved?.keys[i]?.point ?? key.point
      if (JSON.stringify(plan) !== JSON.stringify(edited))
        throw Error(
          'Use a plan from the handoff editor or use body bake for a new performance',
        )
    }
    return deliver(a, base, rig, plan, true)
  }
  if (
    !a ||
    !b ||
    !c ||
    !(
      (mode === 'bake' && args.length === 5 && d) ||
      (mode === 'inspect' && args.length === 4)
    )
  )
    throw Error(usage)
  const base = parseProject(read(a)),
    rig = parseBodyRig(read(b)),
    plan = parseBodyPlan(read(c))
  if (mode === 'inspect') {
    const { report } = inspectBody(base, rig, plan)
    console.log(JSON.stringify(report, null, 2))
    if (!report.ok) process.exitCode = 1
    return
  }
  return deliver(d!, base, rig, plan, false)
}
