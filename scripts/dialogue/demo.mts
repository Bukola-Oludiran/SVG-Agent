import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  emptyMotion,
  parseProject,
  type PropertyTrack,
} from '../../src/motion/core'
import { fingerprint } from '../../src/film/continuity/schema'
import {
  bakeFace,
  parseFaceRig,
  parseFaceTake,
  type FaceTake,
} from '../../src/characters/face'
import { parseDialogue } from '../../src/film/dialogue'
import { importTake } from '../../src/film/voice'
import { drawFaceView } from '../face/art.mts'
import { room, counter, parcel } from './set.mts'
import { effects } from './effects.mts'

const fps = 24
const words = {
  short: "It's just a box.",
  long: "It's just a box. It definitely can't hear us.",
  reply: 'Then why are we whispering?',
}
export function voice(dir: string, id: keyof typeof words) {
  const source =
    'Kokoro v1.0 int8 · ' + (id === 'reply' ? 'am_puck 0.96' : 'af_heart 1.01')
  const t = importTake(
    {
      id,
      source,
      words: words[id],
      speaker: id === 'reply' ? 'Pip' : 'Mira',
      terms:
        'Original synthetic dialogue for the SVG-Agent example. Stock Kokoro voice. No cloned speaker. See voices/notes.md.',
    },
    readFileSync(join(dir, id + '.wav')),
    fps,
    {
      kind: 'kokoro',
      tokens: JSON.parse(readFileSync(join(dir, id + '.json'), 'utf8')),
    },
  )
  // Close the lips before the audible release of /b/ and /p/. Retain the
  // original token timestamps so an artist can compare the two decisions.
  for (const c of t.cues) if (c.shape === 'seal') c.frame--
  return t
}
type Pair = [number, number]
type Key = FaceTake['keys'][number]
const pose = (
  frame: number,
  expression: Key['expression'],
  strength: number,
  controls: Key['controls'] = {},
): Key => ({ frame, expression, strength, controls })
const blink = { lidL: 1, lidR: 1 }
const frames = [53, 42, 40] as const

function scene(index: 0 | 1 | 2) {
  const duration = frames[index]
  const views = (['front-right', 'front'] as const).map((name) => ({
    target: 'view-' + name,
    ...drawFaceView(name),
  }))
  const actor = views
    .map(
      ({ target, svg }, i) =>
        `<g id="${target}" opacity="${1 - i}"><g transform="translate(-24 -6)">${svg}</g></g>`,
    )
    .join('')
  const svg =
    '<svg width="640" height="360" viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><clipPath id="stage-bounds"><rect width="640" height="360"/></clipPath></defs><g clip-path="url(#stage-bounds)">' +
    room() +
    actor +
    counter() +
    parcel() +
    '</g></svg>'
  const rig = parseFaceRig({
    version: 1,
    artHash: fingerprint(svg),
    model: 'mira',
    costume: 'courier',
    views: views.map(({ face, target }) => {
      for (const part of [face.jaw!, face.mouth!])
        part.pivot = [part.pivot[0] - 24, part.pivot[1] - 6]
      return { target, ...face }
    }),
  })
  const tracks: PropertyTrack[] = []
  const reactions: { actor: string; track: string; from: number }[] = []
  const animate = (
    target: string,
    property: PropertyTrack['property'],
    values: Pair[],
    pivot?: [number, number],
    reaction?: number,
  ) => {
    const id = target + ':' + property
    tracks.push({
      id,
      target,
      property,
      steps: 0,
      ...(pivot
        ? {
            pivot: {
              kind: 'point' as const,
              space: 'document' as const,
              x: pivot[0],
              y: pivot[1],
            },
          }
        : {}),
      keys: values.map(([f, value]) => ({
        time: f / fps,
        value,
        ease: property === 'visible' ? 'hold' : 'sine.inOut',
      })),
    })
    // Keep Pip's final accent on his last word when the delivery changes.
    if (
      index === 1 &&
      target.startsWith('pip') &&
      values.some(([f]) => f >= 25)
    )
      reaction = 25
    if (reaction !== undefined)
      reactions.push({
        actor: target.startsWith('pip') ? 'Pip' : 'Mira',
        track: id,
        from: reaction,
      })
  }
  // The stars and capsule use a fixed local clock. No dialogue edit owns them.
  animate('set-star-a', 'opacity', [
    [0, 0.9],
    [11, 0.33],
    [21, 1],
    [32, 0.4],
    [39, 0.85],
  ])
  animate('set-star-b', 'opacity', [
    [0, 0.4],
    [8, 1],
    [24, 0.36],
    [38, 0.88],
  ])
  if (index === 0)
    animate('set-tube', 'y', [
      [0, 161],
      [8, 161],
      [19, 15],
      [22, 0],
      [26, 4],
      [30, 0],
    ])
  const poses: Key[] =
    index === 0
      ? [
          pose(0, 'neutral', 1, { gazeX: 0.85, gazeY: -0.45 }),
          pose(5, 'neutral', 1, { gazeX: -0.8, browL: 0.7 }),
          pose(10, 'neutral', 1, blink),
          pose(14, 'relief', 0.45, { gazeX: -0.25 }),
          pose(20, 'relief', 0.68, { gazeX: -0.35, stretch: 0.32 }),
          pose(25, 'neutral', 1, { browR: 0.6, tiltR: -0.45, lidR: 0.26 }),
          pose(28, 'neutral', 1, { ...blink }),
          pose(31, 'suspicion', 0.52, { gazeX: 0.55, gazeY: -0.18 }),
          pose(34, 'suspicion', 0.63, {
            gazeX: -0.24,
            gazeY: -0.2,
            browL: 0.65,
          }),
          pose(37, 'suspicion', 0.8, { gazeX: 0.95, gazeY: -0.45 }),
          pose(40, 'suspicion', 0.62, { gazeX: 0.9, gazeY: -0.45 }),
        ]
      : index === 1
        ? [
            pose(0, 'suspicion', 0.62, { gazeX: 0.9, gazeY: -0.45 }),
            pose(24, 'neutral', 1, { gazeX: 0.95, gazeY: -0.41 }),
          ]
        : [
            pose(0, 'neutral', 1, { gazeX: 0.95, gazeY: -0.41 }),
            pose(5, 'neutral', 1, { gazeX: -0.4, browR: 0.45 }),
            pose(8, 'neutral', 1, blink),
            pose(10, 'disbelief', 0.3, blink),
            pose(14, 'disbelief', 1.2, { gazeX: 0.9, gazeY: -0.5 }),
            pose(20, 'disbelief', 0.88, { gazeX: 0.9, gazeY: -0.47 }),
            pose(29, 'disbelief', 0.92, { gazeX: 0.7, gazeY: -0.33 }),
            pose(35, 'disbelief', 1, { gazeX: -0.72, gazeY: 0.1 }),
            pose(39, 'disbelief', 1, { gazeX: -0.72, gazeY: 0.1 }),
          ]
  const face = parseFaceTake({
    version: 1,
    model: 'mira',
    costume: 'courier',
    fps,
    frames: duration,
    keys: poses,
  })
  for (const [i, v] of views.entries()) {
    const change: Pair[] =
      index === 0
        ? [
            [0, 1 - i],
            [10, i],
            [28, 1 - i],
          ]
        : index === 2
          ? [
              [0, 1 - i],
              [9, i],
            ]
          : [[0, 1 - i]]
    animate(v.target, 'visible', change)
    const head: Pair[] =
      index === 0
        ? [
            [0, 1],
            [6, 4],
            [10, -5],
            [16, 2],
            [22, -3],
            [26, -5],
            [32, 4],
            [38, 0],
            [40, 1],
          ]
        : index === 1
          ? [
              [0, 1],
              [20, 0],
            ]
          : [
              [0, 0],
              [7, 4],
              [12, -6],
              [20, -2],
              [32, -2],
              [38, 1],
            ]
    animate(
      v.face.head,
      'rotation',
      head,
      [i ? 176 : 179, 198],
      index === 0 ? 32 : undefined,
    )
    animate(
      v.face.name + '-body',
      'y',
      index === 0
        ? [
            [0, 0],
            [9, -5],
            [15, 1],
            [20, 0],
            [27, -3],
            [32, 2],
            [40, 0],
          ]
        : index === 1
          ? [[0, 0]]
          : [
              [0, 0],
              [9, -4],
              [14, 7],
              [21, 0],
              [39, 0],
            ],
      undefined,
      index === 0 ? 32 : undefined,
    )
  }
  const foot: [number, number] = [445, 286]
  const lids: Pair[] =
    index === 0
      ? [
          [0, 1],
          [17, 2],
          [24, 1],
          [35, 0],
        ]
      : index === 1
        ? [
            [0, 0],
            [3, 2],
            [4, 4],
            [6, 2],
            [7, 0],
            [18, 1],
            [22, 0],
            [29, 1],
            [35, 2],
          ]
        : [
            [0, 2],
            [12, 1],
            [23, 0],
            [26, 2],
            [27, 4],
            [29, 2],
            [30, 1],
          ]
  for (let i = 0; i < 5; i++) {
    animate(
      'pip-lid-' + i,
      'visible',
      lids.map(([f, k]) => [f, Number(k === i)]),
      undefined,
      index === 0 ? 35 : undefined,
    )
    if (i < 4) {
      animate(
        'pip-pupils-' + i,
        'x',
        index === 0
          ? [
              [0, 4],
              [8, -2],
              [30, -2],
              [36, -5],
            ]
          : index === 1
            ? [
                [0, -5],
                [9, -5],
                [14, 3],
                [19, -6],
                [38, -5],
              ]
            : [
                [0, -5],
                [15, -4],
                [25, -4],
                [32, 4],
              ],
        undefined,
        index === 0 ? 36 : undefined,
      )
      animate('pip-pupils-' + i, 'y', [[0, 1.6]])
    }
  }
  for (const left of [true, false]) {
    const brow = left ? 'pip-browL' : 'pip-browR'
    const high = left ? 11 : 4
    animate(
      brow,
      'y',
      index === 0
        ? [
            [0, -2],
            [14, 2],
            [24, -3],
            [34, -3],
            [39, high],
          ]
        : index === 1
          ? [
              [0, high],
              [5, -5],
              [10, 7],
              [17, 2],
              [26, left ? 13 : 1],
              [32, 6],
              [36, -2],
            ]
          : [
              [0, -2],
              [15, 6],
              [26, -4],
              [30, high],
              [39, high],
            ],
      undefined,
      index === 0 ? 34 : undefined,
    )
    animate(
      brow,
      'rotation',
      index === 0
        ? [
            [0, 0],
            [25, 0],
            [39, left ? 18 : -8],
          ]
        : index === 1
          ? [
              [0, left ? 18 : -8],
              [7, 0],
              [18, left ? -13 : 13],
              [28, left ? 18 : -17],
              [36, 0],
            ]
          : [
              [0, 0],
              [16, left ? 12 : -8],
              [26, 0],
              [35, left ? 18 : 2],
            ],
      left ? [400, 167] : [459, 166],
      index === 0 ? 39 : undefined,
    )
  }
  animate(
    'pip',
    'rotation',
    index === 0
      ? [
          [0, 0],
          [24, 0],
          [34, 0],
          [40, -3],
        ]
      : index === 1
        ? [
            [0, -3],
            [5, 1],
            [11, -5],
            [19, -2],
            [28, 2],
            [34, -3],
            [39, -2],
          ]
        : [
            [0, -2],
            [15, -2],
            [23, 0],
            [35, 2],
          ],
    foot,
    index === 0 ? 34 : undefined,
  )
  if (index === 1) {
    animate(
      'pip',
      'scaleY',
      [
        [0, 1],
        [5, 0.93],
        [10, 1.045],
        [16, 0.98],
        [21, 1.02],
        [24, 0.94],
        [28, 1.04],
        [35, 0.99],
        [39, 1],
      ],
      foot,
    )
    animate(
      'pip',
      'scaleX',
      [
        [0, 1],
        [5, 1.05],
        [10, 0.97],
        [16, 1.02],
        [21, 0.99],
        [24, 1.04],
        [28, 0.97],
        [35, 1],
        [39, 1],
      ],
      foot,
    )
  }
  if (index === 2) {
    animate('pip-mouth-rest', 'visible', [
      [0, 1],
      [30, 0],
    ])
    animate('pip-mouth-smile', 'visible', [
      [0, 0],
      [30, 1],
    ])
  }
  const project = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), previewDuration: duration / fps, tracks },
  })
  return {
    project: index === 2 ? bakeFace(project, rig, face).project : project,
    rig,
    pose: face,
    reactions,
  }
}

function directed(dir: string, style: 'dry' | 'whisper') {
  const filename = 'qwen-' + style
  const timing = JSON.parse(
    readFileSync(join(dir, filename + '-pocketSphinx.json'), 'utf8'),
  )
  return importTake(
    {
      id: style,
      words: words.reply,
      speaker: 'Pip',
      source: 'Qwen3-TTS CustomVoice · Ryan · ' + style,
      terms:
        'Original synthetic dialogue from a stock preset. See voices/qwen-timing.json for direction and generation settings.',
      gain: style === 'dry' ? 2.32 : 2.42,
    },
    readFileSync(join(dir, filename + '-48.wav')),
    fps,
    { kind: 'rhubarb', ...timing },
  )
}

export function demo(
  dir = fileURLToPath(
    new URL('../../examples/dialogue/voices/', import.meta.url),
  ),
) {
  const intro = scene(0),
    answer = scene(1),
    look = scene(2)
  const scale = 3
  const camera = (frame: number, x: number, y: number, zoom = 1) => ({
    frame,
    x: x * scale,
    y: y * scale,
    scale: zoom,
    ease: 'sine.inOut',
  })
  const film = {
    version: 1,
    id: 'ordinary',
    title: 'Orbital Post · Just a Box',
    width: 640 * scale,
    height: 360 * scale,
    fps,
    background: '#1D2148',
    projects: {
      counter: intro.project,
      parcel: answer.project,
      look: look.project,
    },
    shots: [
      {
        id: 'counter',
        project: 'counter',
        durationFrames: frames[0],
        camera: [camera(0, 320, 180), camera(40, 315, 178, 1.045)],
        notes:
          'Two-shot. Mira turns away and tries to sound casual. Pip raises an eyebrow. Cut on the look to his close-up, 0 frames.',
      },
      {
        id: 'parcel',
        project: 'parcel',
        durationFrames: frames[1],
        camera: [camera(0, 438, 195, 1.76), camera(34, 432, 195, 1.88)],
        notes:
          'Pip blinks, compresses and answers. Cut back to the counter after his last syllable, 0 frames.',
      },
      {
        id: 'look',
        project: 'look',
        durationFrames: frames[2],
        camera: [camera(0, 320, 181, 1.065), camera(39, 317, 177, 1.11)],
        notes:
          'Mira faces the customer again. Hold on the awkward silence as Pip smiles.',
      },
    ],
    audio: effects(),
  }
  return parseDialogue({
    version: 1,
    film,
    takes: [
      ...(['short', 'long', 'reply'] as const).map((id) => voice(dir, id)),
      directed(dir, 'dry'),
      directed(dir, 'whisper'),
    ],
    lines: [
      {
        id: 'intro',
        speaker: 'Mira',
        shot: 'counter',
        take: 'short',
        lead: 15,
        anchor: 41,
        pause: 12,
        gain: 0.88,
        roles: [
          {
            actor: 'Mira',
            rig: intro.rig,
            pose: intro.pose,
            tailFrom: 37,
            jawFollow: 0.84,
          },
        ],
        cameraFrom: 40,
        reactions: intro.reactions,
      },
      {
        id: 'answer',
        speaker: 'Pip',
        shot: 'parcel',
        take: 'reply',
        lead: 7,
        anchor: 35,
        pause: 7,
        gain: 0.78,
        reactions: answer.reactions,
        cameraFrom: 34,
        mouth: {
          rest: 'pip-mouth-rest',
          seal: 'pip-mouth-press',
          round: 'pip-mouth-round',
          open: 'pip-mouth-open',
          teeth: 'pip-mouth-teeth',
        },
      },
    ],
  })
}
