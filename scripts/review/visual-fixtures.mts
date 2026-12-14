import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fingerprint } from '../../src/film/continuity/schema'
import { parseFilm } from '../../src/film/core'
import { visualReviewSchema } from '../../src/film/review'

const faults = ['air', 'expression', 'contrast', 'secret', 'light']
const families = ['alpine', 'orbital', 'tidal', 'lantern']
const styles = [
  ['#f6bc74', '#905268', '#4d394e', '#18233e', '#f47743'],
  ['#233464', '#7674de', '#242250', '#172444', '#8ae4df'],
  ['#80d7c9', '#338997', '#11637f', '#123451', '#eb7182'],
  ['#f4e7bf', '#bb5138', '#914334', '#34293c', '#df963a'],
]
const face = [
  '<path d="M-53 14L-48 -55L-15 -31L18 -31L48 -55L54 14L0 49Z"/><path d="M-55 12L0 26L55 12L0 49Z" fill="#fff2ca"/>',
  '<rect x="-53" y="-39" width="106" height="84" rx="23"/><path d="M-41 26H41M-18 -31H17" stroke="#286386" stroke-width="4"/>',
  '<path d="M-57 19Q-61 -45 0 -45Q61 -45 57 19Q22 48 -57 19Z"/><path d="M-39 -23Q-21 -39 0 -35" fill="none" stroke="#ffd1d3" stroke-width="4"/>',
  '<path d="M-46 -42Q0 -23 46 -42L43 28Q0 68 -43 28Z" stroke="#382539" stroke-width="4"/><path d="M-10 20L0 33L10 20Z" fill="#fff2b9"/>',
]
const limbs = [
  '<path d="M-25 34Q-73 69 -92 12Q-61 3 -25 34" stroke="#fff2ca" stroke-width="6"/>',
  '<path d="M0 -28V-55" stroke="#edf8ff" stroke-width="4"/><circle cy="-55" r="7" fill="#ffd166"/>',
  '<path d="M-43 12Q-74 63 -92 37M-16 17Q-35 79 -52 48M21 17Q22 59 56 48M41 13Q64 58 86 28" fill="none" stroke="#eb7182" stroke-linecap="round" stroke-width="13"/>',
  '<path d="M-33 -8Q-70 -23 -74 14Q-58 43 -33 37Z" stroke="#5c3b35" stroke-width="4"/>',
]
function scene(f: number, seed: number, incoming: boolean, fault?: string) {
  const palette = styles[f]!,
    sky = palette[incoming ? 1 : 0]!,
    ink = palette[3]!,
    base = palette[2]!,
    color = palette[4]!
  const dim = incoming && fault === 'contrast'
  const eyes = dim ? '#314256' : '#fff5ce'
  const pair = [-1, 1]
    .map((sign) => {
      const x = sign * 19
      return f === 1
        ? `<rect x="${x - 5}" y="-9" width="10" height="15" rx="4"/>`
        : f === 3
          ? `<path d="M${x - 10} 4q10 -16 20 0" stroke="${eyes}" fill="none" stroke-width="5"/>`
          : `<circle cx="${x}" cy="-2" r="${f ? 9 : 8}"/><circle cx="${x + 2}" cy="-2" r="4" fill="${dim ? eyes : ink}"/>`
    })
    .join('')
  const land = Array.from({ length: 14 }, (_, i) => {
    const x = i * 25 + (seed % 13),
      h = 15 + ((i * seed) % 46)
    if (f === 0) return `<path d="M${x - 42} 140l45 -${h}l51 ${h}Z"/>`
    if (f === 1)
      return `<rect x="${x}" y="${153 - h}" width="20" height="${h}"/><circle cx="${x}" cy="${h}" r="1.6" fill="#f9fafb"/>`
    if (f === 2)
      return `<circle cx="${x}" cy="${90 - h}" r="${h / 10}" fill="none" stroke="#bdfef9"/><path d="M${x} 160q-16 -20 4 -${h}q14 27 5 ${h}"/>`
    return `<path d="M${x} 161v-${h}m-8 12l8 8l7 -11" stroke="${base}" stroke-width="3"/>`
  }).join('')
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
 <rect width="320" height="180" fill="${sky}"/><circle cx="${incoming ? 58 : 253}" cy="${32 + (seed % 21)}" r="32" fill="#ffe6a6"/>
 <g fill="${base}">${land}<path d="M0 136Q143 113 320 136V180H0Z"/></g>
 <g transform="translate(${143 + (seed % 33)} 82)"><g id="actor" data-motion-units="document" fill="${color}">
 <g id="appendage" data-motion-units="document">${limbs[f]}</g>${face[f]}
 <rect x="-40" y="-20" width="80" height="39" rx="18" fill="${dim ? '#29394d' : ink}"/>
 <g id="look" fill="${eyes}">${pair}</g>
 <rect id="visor" x="-41" y="-21" width="82" height="42" rx="18" fill="${color}"/>
 </g></g>
 <path id="signal" d="M253 71L260 87L276 94L260 101L253 117L246 101L230 94L246 87Z" fill="#fff7d5" stroke="#613641" stroke-width="3"/>
 <rect id="curtain" width="320" height="180" fill="#020306"/>
 </svg>`
  const amp = 6 + (seed % 13)
  const track = (target: string, property: string, values: number[]) => ({
    id: target,
    target,
    property,
    keys: values.map((value, i) => ({ time: i * 0.25, value })),
  })
  return {
    version: 1,
    source: { kind: 'svg', text },
    asset: { kind: 'svg', source: text },
    motion: {
      version: 1,
      tracks: [
        track('actor', f % 2 ? 'x' : 'y', [0, amp / 2, 0, -amp / 2, 0]),
        track('appendage', f === 1 ? 'y' : 'x', [
          0,
          -amp * 0.5,
          0,
          amp * 0.5,
          0,
        ]),
      ],
    },
  }
}
function fixture(
  id: string,
  f: number,
  seed: number,
  variant: number,
  fault?: string,
) {
  const dark = variant % 3 === 0
  const field = {
    version: 1,
    emitters: [
      {
        id: 'fog',
        kind: 'mist',
        seed,
        count: 16,
        birth: [-24, 6],
        lifetime: 24,
        origin: [157, 144],
        spread: [326, 15],
        velocity: [6, 0],
        wind: [2, 0],
        depth: 0.45,
        size: [18, 31],
        color: '#c1ecff',
        opacity: 0.49,
      },
    ],
  }
  const shots = ['a', 'b'].map((project, i) => {
    const z = i ? 1 + (seed % 10) / 70 : 1
    const visibility = [
      { target: 'signal', frame: 0, visible: i === 1 || fault === 'secret' },
      { target: 'visor', frame: 0, visible: i === 1 && fault === 'expression' },
      { target: 'curtain', frame: 0, visible: false },
    ]
    if ((!i && dark) || (i && fault === 'light'))
      visibility.push(
        { target: 'curtain', frame: i ? 1 : 2, visible: true },
        { target: 'curtain', frame: i ? 3 : 3, visible: false },
      )
    const particles = i
      ? fault === 'air'
        ? undefined
        : {
            ...field,
            frameOffset: 6,
            emitters: field.emitters.map((e) => ({ ...e, birth: [-24, 12] })),
          }
      : field
    return {
      id: project,
      project,
      durationFrames: 6,
      motionStartFrame: i * 6,
      particles,
      visibility,
      camera: [
        { x: 160, y: 90, scale: z, frame: 0 },
        { x: 160 + (seed % 5), y: 90, scale: z, frame: 5 },
      ],
    }
  })
  const film = parseFilm({
    version: 1,
    id,
    title: 'Signal',
    background: '#151d31',
    fps: 12,
    width: 320,
    height: 180,
    projects: {
      a: scene(f, seed, false, fault),
      b: scene(f, seed, true, fault),
    },
    shots,
  })
  const check = (
    id: string,
    kind: string,
    target: string,
    range: number[],
    severity = 'major',
    threshold?: number,
  ) => ({ id, kind, target, range, severity, threshold })
  const plan = visualReviewSchema.parse({
    version: 1,
    compiler: 'visual-1',
    film: id,
    checks: [
      check('air', 'weather', 'particles', [6, 8]),
      check('expression', 'visible', 'look', [7, 9], 'critical'),
      check('contrast', 'contrast', 'look', [7, 9]),
      check('secret', 'hidden', 'signal', [4, 6]),
      check('light', 'exposure', 'frame', [1, 11], 'critical', 18),
      check('flash', 'jump', 'frame', [1, 12], 'minor'),
    ],
    intent: [
      {
        kind: variant % 2 ? 'geography' : 'palette',
        range: [6, 7],
        reason: 'Planned reverse angle in the second location.',
        checks: ['flash'],
      },
      ...(dark
        ? [
            {
              kind: 'blackout',
              range: [2, 4],
              reason: 'Single-frame shutter and recovery.',
              checks: ['flash'],
            },
            {
              kind: 'blackout',
              range: [2, 3],
              reason: 'Single-frame shutter.',
              checks: ['light'],
            },
          ]
        : []),
    ],
    extremes: [{ shot: 'b', target: 'actor', property: f % 2 ? 'x' : 'y' }],
    lockedFrames: [0, 5],
    regions: [[0, 0, 12, 12]],
    mechanical: {
      version: 1,
      shot: 'b',
      checks: [
        {
          kind: 'attachment',
          id: 'registered',
          target: 'look',
          anchor: 'actor',
          point: [0, 0],
          anchorPoint: [0, 0],
          threshold: 0.25,
        },
      ],
    },
    sequence: {
      version: 1,
      filmId: id,
      rules: [
        {
          id: 'drift',
          domain: 'particles',
          shots: ['a', 'b'],
          policy: 'continue',
          source: { field: 'particles', shot: 'a' },
          clock: 'sequence',
        },
      ],
      handles: [],
    },
    repair: { route: 'weather', rule: 'drift', check: 'air' },
  })
  return { film, plan }
}
// Keep the key outside the directory available to the batch runner.
const [out, key] = process.argv.slice(2)
if (!out || !key)
  throw Error('Supply a fresh fixture folder and a separate key file')
const run = randomUUID(),
  cases = [],
  labels = []
mkdirSync(out)
const write = (file: string, value: unknown) =>
  writeFileSync(file, JSON.stringify(value), { flag: 'wx', mode: 0o600 })
for (const [f, family] of families.entries())
  for (let variant = 0; variant < 15; variant++) {
    const seed = randomInt(1, 10000000)
    for (const defect of [undefined, faults[variant % faults.length]!]) {
      const id = randomBytes(10).toString('hex')
      const data = fixture(id, f, seed, variant, defect)
      cases.push({ id, hash: fingerprint(data) })
      labels.push({
        id,
        family,
        seed,
        fault: defect ?? null,
        eligible: defect === 'air',
      })
      write(join(out, id + '.json'), data)
    }
  }
cases.sort((a, b) => a.id.localeCompare(b.id))
write(key, { run, labels })
write(join(out, 'index.json'), {
  version: 1,
  run,
  cases,
  keyHash: fingerprint({ run, labels }),
})
