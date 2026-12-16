import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import {
  parseCourse,
  retimeSource,
  type Course,
} from '../../src/film/course/plan'
import { poseCourse } from '../../src/film/course/pose'
import { audit, cover } from '../../src/film/course/stage'
import { artwork, compileCourse } from '../../src/film/course/compiler'
import { study, studyArt } from '../../src/film/course/study'

const usage = `Side-view quadruped course · frame numbers start at zero
  film.sh course init NEW_SOURCE
  film.sh course check SOURCE
  film.sh course art SOURCE
  film.sh course build SOURCE NEW_OUTPUT
  film.sh course proof SOURCE NEW_OUTPUT
  film.sh course retime SOURCE JUMP_ID NEW_LANDING_FRAME NEW_SOURCE

SOURCE contains course.json and art.svg. Check tests the motion before you draw.
Build writes an editable film.json, report.json, poses.json and offline review.html.
Proof also measures painted supports in Chromium and makes numbered review sheets.
Retime keeps the shot clock, the other beats and absolute keys fixed.
Read skills/svg-agent-direct/references/course.md for units, art slots and examples.`
const pretty = (v: unknown) => JSON.stringify(v, null, 2) + '\n'
const file = (name: string) => fileURLToPath(new URL(name, import.meta.url))
async function fresh(path: string) {
  const dir = resolve(path)
  try {
    await mkdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST')
      throw Error('Use a new folder. Already exists: ' + dir)
    throw e
  }
  return dir
}
async function source(dir: string, plan: unknown, svg: string) {
  await fresh(dir)
  await writeFile(join(dir, 'course.json'), pretty(plan))
  await writeFile(join(dir, 'art.svg'), svg)
  console.log('Source: ' + resolve(dir))
}
async function review(plan: Course, take: ReturnType<typeof compileCourse>) {
  const js = (
    await build({
      entryPoints: [file('review.ts')],
      platform: 'browser',
      bundle: true,
      format: 'iife',
      minify: true,
      write: false,
    })
  ).outputFiles[0]!.text
  const payload = JSON.stringify({ plan, ...take }).replaceAll('<', '\\u003c')
  return (await readFile(file('review.html'), 'utf8'))
    .replace('__PLAYER__', () => js)
    .replace('__TAKE__', () => payload)
}
function summary(report: ReturnType<typeof audit>) {
  const {
    frames,
    events,
    cuts,
    peakPinError,
    peakSlip,
    peakSwingError,
    plants,
    errors,
    notes,
  } = report
  return {
    frames,
    events,
    cuts,
    plants: plants.length,
    peakPinError,
    peakSlip,
    peakSwingError,
    errorCount: errors.length,
    errors: errors.slice(0, 6),
    noteCount: notes.length,
    notes: notes
      .filter(
        (r, i) =>
          !notes
            .slice(0, i)
            .some((t) => t.issue === r.issue && t.beat === r.beat),
      )
      .slice(0, 12),
  }
}
export async function courseCommand(args: string[]) {
  const [cmd, dir, out, index, dest] = args
  if (!cmd || ['help', '-h', '--help'].includes(cmd)) {
    console.log(usage)
    return
  }
  const arity: Record<string, number> = {
    init: 2,
    check: 2,
    art: 2,
    build: 3,
    proof: 3,
    retime: 5,
  }
  if (!dir || args.length !== arity[cmd]) throw Error(usage)
  if (cmd === 'init') return source(dir, study, studyArt)
  const input = JSON.parse(await readFile(join(dir, 'course.json'), 'utf8'))
  const editable =
    cmd === 'retime' ? retimeSource(input, out!, Number(index)) : input
  const plan = parseCourse(editable)
  if (cmd === 'check') {
    const rows = poseCourse(plan),
      report = audit(plan, rows, cover(plan, rows))
    console.log(pretty(summary(report)))
    if (report.errors.length) process.exitCode = 1
    return
  }
  const svg = await readFile(join(dir, 'art.svg'), 'utf8')
  if (cmd === 'art') {
    const { slots, brushes } = artwork(plan, svg)
    console.log(
      pretty({
        groups: [...slots],
        brushes: Object.keys(brushes),
        faces: plan.faces.length,
        props: plan.props.length,
      }),
    )
    return
  }
  const take = compileCourse(plan, svg)
  if (cmd === 'retime') {
    await source(dest!, editable, svg)
    console.log(pretty(summary(take.report)))
    return
  }
  const html = await review(plan, take),
    folder = await fresh(out!)
  await Promise.all([
    writeFile(join(folder, 'film.json'), JSON.stringify(take.film)),
    writeFile(join(folder, 'report.json'), pretty(take.report)),
    writeFile(
      join(folder, 'poses.json'),
      JSON.stringify({ poses: take.rows, cameras: take.cameras }),
    ),
    writeFile(join(folder, 'review.html'), html),
  ])
  const measurements =
    cmd === 'proof'
      ? await (await import('./proof.mts')).proof(plan, take, folder)
      : undefined
  console.log(pretty({ folder, ...summary(take.report), measurements }))
}
