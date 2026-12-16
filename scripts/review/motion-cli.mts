import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt, randomUUID } from 'node:crypto'
import {
  inspectMotion,
  undoInspection,
  verdict,
  reviewKey,
} from '../../src/characters/motion-inspection'
import { fingerprint } from '../../src/film/continuity/schema'
import { verifyJoints } from './joint-check.mts'
import { verifyFaces } from './face-check.mts'
import { verifyHandoff } from './handoff.mts'
import { dispatchDemo } from './dispatch.mts'
import { writeReview } from './joint-cli.mts'

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const write = (file: string, v: unknown) =>
  writeFileSync(file, JSON.stringify(v, null, 2) + '\n', { flag: 'wx' })
async function measure(study: ReturnType<typeof inspectMotion>) {
  const { id, source, recipe, film, intermediate } = study
  const proof = await verifyJoints(source, film, recipe.joints)
  const faces = await verifyFaces(intermediate, film, recipe.faces)
  const h = recipe.handoff
  const grips = h ? await verifyHandoff(film, h) : []
  const controls = h ? await verifyHandoff(source, h) : []
  const shots = proof.shots.map((s) => {
    const frames = s.frames.map(
      (
        {
          before: { image: a, ...before },
          after: { image: b, ...after },
          ...row
        },
        i,
      ) => {
        const face = faces.frames.find((v) => v.shot === s.id && v.local === i)
        const expected = recipe.faces.patches.filter((p) =>
          p.shots.includes(s.id),
        )
        if (
          (face?.faces.length ?? 0) !== expected.length ||
          (face && face.frame !== row.frame)
        )
          throw Error('Missing or misaligned face frame')
        const hand = h?.shot === s.id ? grips[i] : undefined
        const original = h?.shot === s.id ? controls[i] : undefined
        if (face && !face.ok) row.failures.push('Face coverage')
        if (
          h?.shot === s.id &&
          (!hand?.ok ||
            !original?.ok ||
            hand.frame !== row.frame ||
            fingerprint(hand) !== fingerprint(original))
        )
          row.failures.push('Handoff contact')
        return {
          ...row,
          before,
          after,
          images: [fingerprint(a), fingerprint(b)],
          hand,
          face: face
            ? { ...face, faces: face.faces.map(({ crops, ...data }) => data) }
            : undefined,
        }
      },
    )
    const failed = frames.find((f) => f.failures.length)
    s.summary.ok = !failed
    s.summary.first = failed?.frame
    return { id: s.id, summary: s.summary, frames }
  })
  const originalMiss = shots.some((s) =>
    s.frames.some((f) => f.before.strips.some((strip) => !strip.ok)),
  )
  const report = {
    version: 1,
    id,
    sourceHash: fingerprint(source),
    editedHash: fingerprint(film),
    recipeHash: fingerprint(recipe),
    fps: film.fps,
    shots,
    originalMiss,
    ok: shots.every((s) => s.summary.ok),
  }
  proof.ok = report.ok
  return { proof, report }
}
export type MotionReport = Awaited<ReturnType<typeof measure>>['report']

function reopen(dir: string) {
  const get = (file: string) => read(join(dir, file + '.json'))
  const study = inspectMotion(get('source'), get('inspection'))
  const report = get('report') as MotionReport
  const key = reviewKey.parse(get('key'))
  if (
    study.id !== report.id ||
    fingerprint(report) !== key.study ||
    fingerprint(get('undo')) !== fingerprint(study.undo) ||
    fingerprint(get(report.ok ? 'revised' : 'rejected')) !==
      report.editedHash ||
    report.editedHash !== fingerprint(study.film)
  )
    throw Error('Study files have changed')
  return { study, report, key }
}

export async function motionCommand(mode: string, args: string[]) {
  const [a, b, c] = args as [string, string, string]
  const demo = mode === 'motion-demo',
    replay = mode === 'motion-reopen'
  if (args.length !== (demo ? 1 : replay ? 2 : 3))
    throw Error(
      'Use motion-demo out | motion-inspect film.json out inspection.json | motion-undo revised.json undo.json new.json | motion-reopen study out | motion-verdict study ballot.json new.json',
    )
  if (mode === 'motion-undo') {
    writeFileSync(c, JSON.stringify(undoInspection(read(a), read(b))), {
      flag: 'wx',
    })
    return
  }
  if (mode === 'motion-verdict') {
    const { key, report } = reopen(a)
    const result = verdict(
      fingerprint(report),
      report.ok,
      report.originalMiss,
      key,
      read(b),
    )
    write(c, result)
    console.log(
      JSON.stringify({ ready: result.ready, agreement: result.agreement }),
    )
    return
  }
  const prior = replay ? reopen(a) : undefined
  const out = demo ? a : b
  const input =
    prior?.study ??
    (demo ? dispatchDemo() : { source: read(a), recipe: read(c) })
  const study = prior?.study ?? inspectMotion(input.source, input.recipe)
  mkdirSync(out)
  const { report, proof } = await measure(study)
  const digest = fingerprint(report)
  if (prior && digest !== fingerprint(prior.report)) {
    write(join(out, 'drift.json'), report)
    throw Error('Reopened frames differ. Inspect drift.json')
  }
  const key = prior?.key ?? {
    study: digest,
    review: fingerprint(randomUUID()),
    first: randomInt(2) ? 'before' : 'after',
  }
  const order =
    key.first === 'before'
      ? (['before', 'after'] as const)
      : (['after', 'before'] as const)
  const frames = proof.shots.flatMap((s) => s.frames)
  write(join(out, 'inspection.json'), study.recipe)
  write(join(out, 'report.json'), report)
  write(join(out, 'key.json'), key)
  write(join(out, 'undo.json'), study.undo)
  for (const [name, data] of [
    ['source', study.source],
    [report.ok ? 'revised' : 'rejected', study.film],
  ] as const)
    writeFileSync(join(out, name + '.json'), JSON.stringify(data), {
      flag: 'wx',
    })
  await writeReview(join(out, 'index.html'), {
    ...proof,
    inspection: { digest, report, recipe: study.recipe },
  })
  await writeReview(
    join(out, 'blind.html'),
    {
      review: key.review,
      fps: proof.fps,
      takes: order.map((k) => frames.map((f) => f[k].image)),
    },
    'blind-view',
  )
  console.log(
    JSON.stringify({
      ok: report.ok,
      frames: frames.length,
      reopened: !!prior,
      review: 'pending',
    }),
  )
  if (!report.ok)
    throw Error('Inspection failed. Rejected take retained for review.')
}
