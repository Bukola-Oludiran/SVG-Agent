import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { parseFilm } from '../../src/film/core'
import { undoPatch } from '../../src/film/patch-undo'
import { applyJoints, JointProblem } from '../../src/characters/joint-coverage'
import { fingerprint } from '../../src/film/continuity/schema'
import { jointDemo } from './joint-demo.mts'
import { verifyJoints, failureCrop } from './joint-check.mts'

const read = (s: string) => JSON.parse(readFileSync(s, 'utf8'))
const write = (s: string, v: unknown) =>
  writeFileSync(s, JSON.stringify(v), { flag: 'wx' })
export async function jointCommand(mode: string, args: string[]) {
  if (args.length !== (mode === 'joint-demo' ? 2 : 3))
    throw Error(
      'joint-demo out archives | joint-patch film.json out patches.json | joint-undo revised.json undo.json new.json',
    )
  if (mode === 'joint-undo') {
    const restored = undoPatch(read(args[0]!), read(args[1]!))
    write(args[2]!, restored)
    console.log('Restored ' + fingerprint(restored))
    return
  }
  const demo = mode === 'joint-demo'
  const out = args[demo ? 0 : 1]!
  const { source, plan: request } = demo
    ? jointDemo(args[1]!)
    : { source: parseFilm(read(args[0]!)), plan: read(args[2]!) }
  mkdirSync(out)
  async function reject(input: typeof source, e: JointProblem): Promise<never> {
    const { shot, frame, target, point, suggestion } = e
    write(join(out, 'rejected.json'), {
      shot,
      frame,
      target,
      point,
      suggestion,
      sourceHash: fingerprint(source),
    })
    writeFileSync(join(out, 'crop.png'), await failureCrop(input, e))
    throw e
  }
  let result
  try {
    result = applyJoints(source, request)
  } catch (e) {
    if (e instanceof JointProblem) return reject(source, e)
    throw e
  }
  const { film, plan, undo } = result
  const proof = await verifyJoints(source, film, plan)
  const report = {
    ...proof,
    version: 1,
    sourceHash: undo.source,
    editedHash: undo.edited,
    planHash: fingerprint(plan),
    shots: proof.shots.map((s) => ({
      ...s,
      frames: s.frames.map(
        ({
          before: { image: a, ...before },
          after: { image: b, ...after },
          ...row
        }) => ({ ...row, before, after }),
      ),
    })),
  }
  await writeReview(join(out, 'index.html'), proof)
  write(join(out, 'source.json'), source)
  write(join(out, 'report.json'), report)
  writeFileSync(join(out, 'joints.json'), JSON.stringify(plan, null, 2) + '\n')
  for (const [i, s] of proof.shots.entries()) {
    const row = s.frames.find((f) => f.failures.length)
    if (!row) continue
    const j = row.after.strips.findIndex((s) => !s.ok)
    const strip = plan.jobs[i]!.strips[Math.max(0, j)]!
    const [x, y] = strip.from
    return reject(
      film,
      new JointProblem(
        s.id,
        row.frame,
        strip.front,
        [(x + strip.to[0]) / 2, (y + strip.to[1]) / 2],
        row.failures.join(', ') +
          (j < 0
            ? '. Restore the original transforms, palm outline and contact keys.'
            : '. Check paint order and extend the backing under ' +
              strip.front +
              ' at this pose.'),
      ),
    )
  }
  write(join(out, 'undo.json'), undo)
  write(join(out, 'revised.json'), film)
  console.log(
    JSON.stringify({
      ok: true,
      shots: proof.shots.length,
      frames: proof.shots.reduce((n, s) => n + s.frames.length, 0),
    }),
  )
}

export async function writeReview(
  file: string,
  payload: unknown,
  entry: 'joint-view' | 'blind-view' = 'joint-view',
) {
  const data = JSON.stringify(payload).replaceAll('<', '\\u003c')
  const script = (
    await build({
      entryPoints: [
        fileURLToPath(new URL('./' + entry + '.ts', import.meta.url)),
      ],
      bundle: true,
      platform: 'browser',
      format: 'iife',
      write: false,
      minify: true,
    })
  ).outputFiles[0]!.text
  const html = readFileSync(
    new URL('./' + entry + '.html', import.meta.url),
    'utf8',
  )
    .replace('__DATA__', () => data)
    .replace('__SCRIPT__', () => script.replace(/<\/script/gi, '<\\/script'))
  writeFileSync(file, html)
}
