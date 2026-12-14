import type { BodyPlan } from '../../src/characters/body'
import type { PropertyTrack } from '../../src/motion/core'

type Beats = [number, number][]
const shadowId = (actor: string, socket = '') =>
  actor + '-shadow' + (socket ? '-' + socket : '')
export function shadows(plan: BodyPlan, centerY = 467) {
  return plan.actors
    .map((a) => {
      const cast = (id: string, r: number, h: number) =>
        `<g id="${id}" data-motion-units="document"><ellipse cx="0" cy="${centerY}" rx="${r}" ry="${h}" fill="#161337" fill-opacity=".38"/></g>`
      return (
        cast(shadowId(a.id), 64, 8) +
        a.feet.map((f) => cast(shadowId(a.id, f.socket), 26, 4)).join('')
      )
    })
    .join('')
}

export function accents(plan: BodyPlan) {
  const tracks: PropertyTrack[] = []
  function add(
    target: string,
    property: PropertyTrack['property'],
    keys: Beats,
  ) {
    tracks.push({
      id: 'accent:' + target + ':' + property,
      target,
      property,
      steps: 0,
      keys: keys.map(([frame, value]) => ({
        time: frame / plan.fps,
        value,
        ease: property === 'visible' ? 'hold' : 'sine.inOut',
      })),
    })
  }
  for (const a of plan.actors) {
    add(
      shadowId(a.id),
      'x',
      a.root.map((k) => [k.frame, k.point[0]]),
    )
    for (const foot of a.feet) {
      const id = shadowId(a.id, foot.socket)
      const x: Beats = [[0, foot.plant[0]]],
        shade: Beats = [[0, 1]]
      for (const s of foot.steps) {
        x.push([s.start, x.at(-1)![1]], [s.end, s.to[0]])
        shade.push(
          [s.start, 1],
          [Math.round((s.start + s.end) / 2), 0.16],
          [s.end, 1],
        )
      }
      add(id, 'x', x)
      add(id, 'opacity', shade)
    }
  }
  // Each lid drawing clips its own pupil. Change the whole drawing on the
  // exposure frame so the open eye never shows under a closed lid.
  for (const who of ['mira', 'sol']) {
    const mira = who === 'mira'
    const face = who + '-face-'
    const lids: Beats = [[0, 0]]
    for (const start of mira ? [18, 99, 168] : [37, 112, 158, 201]) {
      ;[2, 5, 8, 8, 6, 3, 1, 0].forEach((level, i) =>
        lids.push([start + i, level]),
      )
    }
    const gazeX: Beats = mira
      ? [
          [0, 1],
          [6, 1],
          [9, 3],
          [30, 3],
          [34, 1],
          [50, 1],
          [53, 3],
          [115, 3],
          [118, 1],
          [147, 1],
          [151, 2],
          [183, 2],
          [186, 3],
        ]
      : [
          [0, 2],
          [42, 2],
          [45, 3],
          [88, 3],
          [90, 1],
          [115, 1],
          [117, 3],
          [130, 3],
          [133, 0],
          [187, 0],
          [191, 3],
          [198, 3],
          [202, 1],
        ]
    const gazeY: Beats = mira
      ? [
          [0, -3],
          [6, -3],
          [9, 1],
          [33, 1],
          [36, -2],
          [50, -2],
          [53, 0],
          [114, 0],
          [118, -3],
          [170, -3],
          [174, -2],
          [183, -2],
          [186, 0],
        ]
      : [
          [0, -2],
          [42, -2],
          [45, 3],
          [88, 3],
          [90, -2],
          [114, -2],
          [117, 2],
          [130, 2],
          [133, -3],
          [187, -3],
          [191, 3],
          [198, 3],
          [202, -3],
        ]
    for (const side of ['L', 'R']) {
      const eye = face + 'eye' + side + '-lid-'
      for (let i = 0; i <= 8; i++) {
        add(
          eye + i,
          'visible',
          lids.map(([f, j]) => [f, Number(i === j)]),
        )
        if (i !== 8) {
          add(eye + i + '-pupil', 'x', gazeX)
          add(eye + i + '-pupil', 'y', gazeY)
        }
      }
      const brows: Beats = mira
        ? [
            [0, 0],
            [10, 3],
            [19, -3],
            [34, -1],
            [48, 2],
            [64, 0],
            [107, 0],
            [123, 3],
            [144, 1],
            [166, 0],
            [181, 0],
            [186, 4],
            [204, 1],
          ]
        : [
            [0, 0],
            [36, -1],
            [44, 2],
            [70, 1],
            [87, 3],
            [112, 0],
            [125, 2],
            [139, -1],
            [151, 0],
            [167, 1],
            [181, 0],
            [184, 5],
            [195, 2],
            [211, 1],
          ]
      add(
        face + 'brow' + side,
        'y',
        brows.map(([f, y]) => [f, y * (side === 'R' ? 1 : 0.68)]),
      )
    }
    const mouth = mira
      ? ['rest', 'smile', 'press', 'open']
      : ['rest', 'smile', 'open']
    const beats: Beats = mira
      ? [
          [0, 0],
          [10, 1],
          [18, 2],
          [43, 0],
          [109, 1],
          [139, 0],
          [178, 1],
          [183, 3],
          [190, 1],
        ]
      : [
          [0, 0],
          [45, 1],
          [111, 0],
          [153, 2],
          [162, 0],
          [183, 2],
          [195, 1],
        ]
    mouth.forEach((name, i) =>
      add(
        face + 'mouth-' + name,
        'visible',
        beats.map(([f, j]) => [f, Number(i === j)]),
      ),
    )
  }
  add('box-sprout', 'y', [
    [0, 0],
    [18, 1],
    [26, -1.5],
    [54, 1],
    [76, -1],
    [98, 1],
    [140, -1],
    [153, 1],
    [175, -1],
    [180, -2],
    [183, 3],
    [186, -1],
    [190, 2],
    [194, -1],
    [211, 1],
  ])
  const awake: Beats = [
    [0, 1],
    [30, 0],
    [33, 1],
    [98, 0],
    [101, 1],
    [179, 0],
    [182, 1],
    [207, 0],
    [210, 1],
  ]
  add('box-awake', 'visible', awake)
  add(
    'box-blink',
    'visible',
    awake.map(([f, v]) => [f, 1 - v]),
  )
  add('box-beacon', 'opacity', [
    [0, 1],
    [30, 0.5],
    [60, 1],
    [90, 0.5],
    [120, 1],
    [145, 0.4],
    [148, 1],
    [177, 0.3],
    [183, 1],
    [186, 0.3],
    [190, 1],
    [215, 0.66],
  ])
  add('set-shuttle', 'x', [
    [0, 0],
    [185, 275],
  ])
  add('set-shuttle', 'y', [
    [0, 0],
    [185, 45],
  ])
  add('set-tram', 'x', [
    [0, 170],
    [23, 170],
    [128, -760],
  ])
  for (const [i, id] of ['set-star-a', 'set-star-b'].entries())
    add(
      id,
      'opacity',
      Array.from({ length: 9 }, (_, k) => [k * 26, (i + k) % 2 ? 1 : 0.24]),
    )
  return tracks
}
