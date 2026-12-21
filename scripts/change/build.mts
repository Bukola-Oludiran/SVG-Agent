import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm, exportShot, totalFrames } from '../../src/film/core'
import {
  journal,
  current,
  preview,
  accept,
  undo,
  buildRetake,
  mastered,
  type Source,
} from '../../src/film/retake'
import { Scene, type Keys } from './kit.mts'
import { driver, visitor } from './cast.mts'
import { street, cabin } from './world.mts'
import { exchange, dispenser, pay, load, reveal, opened } from './action.mts'
export const board: [string, number, string, Keys][] = [
  [
    'stop',
    144,
    'Establish the Yaba stop and the direction of travel.',
    [
      [0, 480, 270, 1],
      [43, 480, 270, 1],
      [143, 492, 246, 1.18],
    ],
  ],
  [
    'visitor',
    192,
    'Call the route. The passenger unfolds and asks for exact change.',
    [
      [0, 326, 214, 1.61],
      [31, 326, 214, 1.61],
      [67, 486, 242, 1.16],
      [117, 490, 241, 1.14],
      [152, 586, 222, 1.27],
      [191, 565, 234, 1.24],
    ],
  ],
  [
    'handoff',
    168,
    'Stay on the notched coin through the change of hands.',
    [
      [0, 517, 284, 1.48],
      [51, 489, 290, 1.92],
      [105, 489, 290, 2.14],
      [167, 400, 290, 1.56],
    ],
  ],
  [
    'fare',
    192,
    'Turn at the electronic chirp. Insert and press.',
    [
      [0, 408, 233, 1.4],
      [41, 412, 200, 1.42],
      [82, 468, 175, 1.55],
      [121, 468, 175, 1.58],
      [181, 452, 262, 1.09],
    ],
  ],
  [
    'catch',
    98,
    'The machine stalls. Accelerate the drop and take the load.',
    [
      [0, 452, 262, 1.09],
      [49, 450, 245, 1.17],
      [84, 480, 270, 1],
      [97, 480, 270, 1],
    ],
  ],
  [
    'shock',
    66,
    'Follow through on the suspension.',
    [
      [0, 480, 270, 1],
      [6, 480, 270, 1.05],
      [30, 480, 270, 1],
    ],
  ],
  [
    'recover',
    76,
    'Lift on the second effort.',
    [
      [0, 480, 270, 1],
      [74, 445, 253, 1.19],
    ],
  ],
  [
    'unpack',
    192,
    'Open the lid. Peel back both sheets and recognise the notch.',
    [
      [0, 480, 267, 1.08],
      [55, 480, 267, 1.1],
      [95, 480, 275, 1.2],
      [151, 480, 276, 2.44],
      [191, 480, 276, 2.44],
    ],
  ],
  [
    'question',
    192,
    'Look up, ask the question and wait for the delayed blink.',
    [
      [0, 406, 257, 1.55],
      [34, 406, 257, 1.55],
      [67, 356, 225, 1.45],
      [119, 352, 221, 1.43],
      [143, 489, 242, 1.18],
      [191, 490, 242, 1.18],
    ],
  ],
  [
    'sting',
    120,
    'One last suspension kick under the title.',
    [
      [0, 480, 270, 1],
      [119, 480, 270, 1],
    ],
  ],
]
export function makeFilm() {
  let start = 0
  const projects: Record<string, ReturnType<Scene['project']>> = {}
  const shots = board.map(([id, duration, notes, camera]) => {
    const s = new Scene(start, duration)
    let art = ''
    if (['stop', 'shock', 'sting'].includes(id)) art = street(s)
    else {
      art = cabin(s)
      if (id === 'unpack') art += reveal(s)
      else {
        art += visitor(s) + driver(s)
        if (id === 'handoff') art += exchange(s)
        if (id === 'fare') art += dispenser(s) + pay(s)
        if (id === 'catch' || id === 'recover') art += load(s) + dispenser(s)
        if (id === 'question') art += opened(s)
      }
    }
    projects[id] = s.project(art)
    start += duration
    return {
      id,
      project: id,
      durationFrames: duration,
      notes,
      camera: camera.map(([frame, x, y, scale]) => ({
        frame,
        x: 2 * x!,
        y: 2 * y!,
        scale,
        ease: 'sine.inOut',
      })),
    }
  })
  return parseFilm({
    version: 1,
    id: 'exact-change',
    title: 'Exact Change',
    width: 1920,
    height: 1080,
    background: '#151127',
    fps: 24,
    projects,
    shots,
  })
}
export function revise() {
  const source: Source = {
    film: makeFilm(),
    subjects: { attachment: 'sleeve', prop: 'coin', weather: 'rain' },
    paint: { shot: 'question', id: 'sleeve-stripe', from: '#ffbe39' },
    reaction: { shot: 'question', frame: 1277, targets: ['awake', 'shut'] },
  }
  const j = journal(source)
  const draft = preview(source, j, {
    version: 1,
    base: j.base,
    parent: current(j).parent,
    reason:
      'Delay the blink by six frames. Try a coral band during the last line.',
    settings: { delay: 6, color: '#ff6559' },
  })
  const next = accept(source, draft.journal)
  const restored = buildRetake(
    source,
    current(undo(next.journal)).settings,
  ).film
  if (
    JSON.stringify(source.film) !== JSON.stringify(restored) ||
    totalFrames(restored) !== 1440
  )
    throw Error('Restore failed')
  return {
    source,
    film: restored,
    alternate: next.take.film,
    receipt: next.receipt,
    journal: next.journal,
  }
}
if (process.argv[1]?.endsWith('/change/build.mts')) {
  const dir = process.argv[2]!
  mkdirSync(dir, { recursive: true })
  const save = (name: string, v: unknown) =>
    writeFileSync(join(dir, name + '.json'), JSON.stringify(v))
  const { source, film, alternate, receipt, journal } = revise()
  save('source', source)
  save('film', film)
  save('alternate', alternate)
  save('receipt', receipt)
  save('journal', journal)
  save('board', board)
  if (existsSync(join(dir, 'mix.wav')))
    save(
      'sound-film',
      parseFilm({
        ...film,
        audio: mastered(
          readFileSync(join(dir, 'mix.wav')),
          'Original score and effects. Kokoro v1.0 stock voices am_onyx and af_heart.',
        ),
      }),
    )
  mkdirSync(join(dir, 'shots'), { recursive: true })
  film.shots.forEach((shot, i) => {
    const p = exportShot(film, i)
    save('shots/' + shot.id, p)
    if (p.asset.kind === 'svg')
      writeFileSync(join(dir, 'shots', shot.id + '.svg'), p.asset.source)
  })
}
