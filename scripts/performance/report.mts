import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { save, distance, type Row } from './capture.mts'
import { arms } from './takes.mts'
import { fixtures } from './switch.mts'

type Take = {
  name: string
  shot: string
  start: number
  n: number
  sourceHash: string
  captureMs: number
  audio: string | null
}
const descriptions: Record<string, [string, string, string, string[], number]> =
  {
    Switch: [
      'Three presses',
      'Does the finger drive the button, or follow it down?',
      'A single translation moves the shoulder along with the fingertip. Splitting the drawing alone keeps the same drift. The third take plants the shoulder and solves the wrist around the intended fingertip path.',
      ['Original', 'Split only', 'Solved reach'],
      478,
    ],
    Revelation: [
      'Eight arms',
      'Which version feels massive while keeping your attention on the eye?',
      'The reveal stays symmetric through frame 104. Eight timing offsets break the repeated reversal. The third take uses the native follow spring on a second segment. Inspect the joins and the moving tips.',
      ['Original', 'Offset keys', 'Jointed follow'],
      177,
    ],
    Reason: [
      'The question',
      'What changes when Vee thinks about the question?',
      'This crop mostly shows Vee. It can test the change in her head rhythm. Use the wider Paywall shot to judge the listener.',
      ['Regular nods', 'One accent'],
      232,
    ],
    Paywall: [
      'The interruption',
      'Which character reacts first?',
      'The second take trades a repeating nod for a look at the control and a delayed response. The speech and camera are identical.',
      ['Regular nods', 'Directed glance'],
      445,
    ],
    Timeout: [
      'A deliberate pause',
      'Does the last reaction arrive?',
      'The listener holds through the final question at frames 694–725. One copy removes the jaw release. Both trigger a raw stillness warning. The authored release distinguishes them.',
      ['Released', 'Missing release'],
      736,
    ],
    Tap: [
      'One mitten',
      'Do two extra frames of anticipation improve the tap?',
      'The NO TIP target depresses on 371. The retake moves the arrival from 369 to 371. This simple control needs no replacement drawing.',
      ['Two-frame lead', 'Same-frame tap'],
      369,
    ],
    Oga: [
      'Watch the eyes',
      'Can you see Junior look at the hawker through his wave?',
      'The fault copy restores the earlier wrist angle. Watch the right eye from frame 262. The hand hides some of the white even when the pupil is measurable.',
      ['Released', 'Obstructed eye'],
      262,
    ],
    CareerChange: [
      'The quick change',
      'When can you tell that the salesman has changed jobs?',
      'The suit changes at 366 in the released film, after he ducks. The test copy moves the swap to 360. Review the pixels before deciding whether a costume change is visible.',
      ['Released', 'Early reveal'],
      360,
    ],
    Silence: [
      'The last look',
      'Does a later glance help the joke?',
      'The second take moves one look six frames later. The blink hides part of the change. Compare visible frames and the horn together.',
      ['Released', 'Delayed look'],
      953,
    ],
    Ask: [
      'The compass',
      'How much recoil can the needle have before it competes with the face?',
      'One key at 332 moves from 295 to 274 degrees. Inspect the moving needle against the fingers. The hand stays fixed in both takes.',
      ['Released', 'Deeper recoil'],
      332,
    ],
    Signal: [
      'Weather at the cut',
      'Does the weather belong to the same place?',
      'The next shot starts at 384. One copy removes both particle emitters. Compare the previous shot and check the particles in the foreground.',
      ['Released', 'No particles'],
      384,
    ],
    Parcel: [
      'The handoff',
      'Which parcel looks heavier before the handoff?',
      'The same box reaches the same destination. The second take lowers the load through the walk and lets the receiver yield. This is a silent 960 × 540 body study. The solver also rejects a forced miss.',
      ['Control', 'Heavier blocking'],
      76,
    ],
  }

type Data = { takes: Take[]; notes: Record<string, any> }
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
export function reversals(rows: Row[]) {
  // Angles relative to each base remove camera translation and the shared
  // uniform zoom in this shot. Unwrap around a fixed reference direction.
  return arms.map(({ name, side }) => {
    const relative = (r: Row) => {
      const [x, y] = r.points[name + 'Base']!,
        [u, v] = r.points[name + 'Tip']!
      return Math.atan2(v - y, u - x)
    }
    const origin = relative(rows[0]!)
    const candidates = rows
      .filter((r) => r.frame >= 135)
      .map((r) => {
        const theta = relative(r) - origin
        return {
          frame: r.frame,
          angle:
            (side * Math.atan2(Math.sin(theta), Math.cos(theta)) * 180) /
            Math.PI,
        }
      })
    return {
      name,
      turn: candidates.reduce((a, b) => (a.angle < b.angle ? a : b)).frame,
    }
  })
}
export function baseDrift(reference: Row[], rows: Row[]) {
  return Math.max(
    ...rows.flatMap((r, i) =>
      arms.map(({ name }) =>
        distance(
          r.points[name + 'Base']!,
          reference[i]!.points[name + 'Base']!,
        ),
      ),
    ),
  )
}
export function captureReport(dir: string, full: boolean) {
  const clips = [],
    comparison = [],
    notes: Record<string, Data['notes']> = {}
  for (const family of full
    ? ['press', 'arms', 'acting', 'lagos', 'weight', 'sky']
    : ['press', 'weight']) {
    const folder = join(dir, family),
      { takes, notes: report }: Data = read(join(folder, 'results.json'))
    notes[family] = report
    for (const shot of new Set(takes.map((t) => t.shot))) {
      const group = takes.filter((t) => t.shot === shot)
      const [title, question, detail, labels, cue] = descriptions[shot]!
      const { start, n, audio } = group[0]!
      if (
        group.length !== labels.length ||
        group.some((t) => t.start !== start || t.n !== n || t.audio !== audio)
      )
        throw Error('Clock or audio mismatch ' + shot)
      const samples: Row[][] = group.map((t) =>
        read(join(folder, t.name, 'samples.json')),
      )
      const changes = samples.map((rows) =>
        rows
          .filter((r, i) => r.hash !== samples[0]![i]!.hash)
          .map((r) => r.frame),
      )
      const changed = changes.at(-1)!
      if (!changed.length) throw Error('No visible difference ' + shot)
      const summary = { family, shot, group, changes }
      comparison.push(summary)
      let metric =
        changed.length +
        ' of ' +
        n +
        ' frames differ from the control. First visible change at ' +
        changed[0] +
        '. Last at ' +
        changed.at(-1) +
        '.'
      if (shot === 'Switch') {
        const m = report.solved
        metric =
          'Peak contact error in screen pixels · ' +
          [report.original, report.split, m]
            .map((t) => t.maxGap.toFixed(4))
            .join(' / ') +
          '. Button lows · ' +
          m.bottom.join(', ') +
          '.'
      } else if (shot === 'Revelation') {
        const turns = samples.map(reversals)
        const spread = turns.map((arr) => new Set(arr.map((v) => v.turn)).size)
        if (spread[0] !== 1 || spread[1]! < 2)
          throw Error('Unexpected reversal pattern')
        const drifts = samples.map((rows) => baseDrift(samples[0]!, rows))
        const detached = structuredClone(samples[2]!)
        detached.find((r) => r.frame === 177)!.points.armL0Base![0] += 4
        const fault = baseDrift(samples[0]!, detached)
        if (fault < 3.99) throw Error('Missing shifted root in sampled trace')
        if (Math.max(...drifts) > 1) throw Error('Arm base detached')
        report.armMotion = {
          turns,
          baseDrift: drifts,
          traceFault: { frame: 177, measured: fault },
        }
        metric =
          'Distinct reversal frames across eight tips · ' +
          spread.join(' / ') +
          '. Maximum base movement relative to the control · ' +
          Math.max(...drifts).toFixed(3) +
          ' px.'
      } else if (shot === 'Parcel') {
        metric =
          'Both plans meet the 0.05 document-unit tolerance. The impossible transfer fails at frame ' +
          report.miss.misses[0].frame +
          '.'
      }
      clips.push({
        title,
        question,
        detail,
        labels,
        cue,
        shot,
        start,
        n,
        metric,
        audio: !!audio,
        videos: group.map(
          (t) =>
            'data:video/mp4;base64,' +
            readFileSync(join(folder, t.name, 'clip.mp4')).toString('base64'),
        ),
      })
    }
  }
  const counts = {
    scenes: clips.length,
    versions: comparison.reduce((n, c) => n + c.group.length, 0),
    frames: comparison.flatMap((c) => c.group).reduce((n, t) => n + t.n, 0),
  }
  save(dir, 'evidence', {
    counts,
    comparison,
    notes,
    review: 'Independent review pending',
  })
  const template = readFileSync(new URL('review.html', fixtures), 'utf8')
  const data = JSON.stringify({ counts, clips }).replaceAll('<', '\\u003c')
  writeFileSync(
    join(dir, 'index.html'),
    template.replace('/*TRIAL*/', () => data),
  )
  console.log(counts)
}
