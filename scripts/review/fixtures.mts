// Author the cases before running the detector. This module never imports it.
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [out, seed = randomBytes(16).toString('hex')] = process.argv.slice(2)
if (!out) throw Error('Choose a new fixture directory')
const root = resolve(out)
mkdirSync(root)
for (const d of ['inputs', 'private']) mkdirSync(join(root, d))
const sha = (value: string | Buffer) =>
  createHash('sha256').update(value).digest('hex')
const save = (file: string, data: unknown) => {
  const bytes = JSON.stringify(data)
  writeFileSync(join(root, file), bytes, { flag: 'wx' })
  return sha(bytes)
}
const files = [
  'src/film/review.ts',
  'src/film/review-browser.ts',
  'src/film/repair.ts',
  'scripts/review/run.mts',
  'scripts/review/fixtures.mts',
  'scripts/review/score.mts',
  'scripts/review/batch.mts',
  'src/film/player.ts',
  'src/motion/contact-evidence.ts',
  'src/project/pixel-guard.ts',
]
const sources = Object.fromEntries(
  files.map((path) => [
    path,
    sha(readFileSync(fileURLToPath(new URL('../../' + path, import.meta.url)))),
  ]),
)
const categories = ['separation', 'attachment', 'clipping', 'timing'] as const
const truth = []
for (const kind of categories)
  for (let i = 0; i < 20; i++) {
    const faulty = i < 10
    const id = sha(seed + '/' + kind + '/' + i).slice(0, 16)
    let step = 0
    const pick = (n: number) =>
      parseInt(sha(seed + id + step++).slice(0, 8), 16) % n
    const sign = () => (pick(2) ? 1 : -1)
    const at = 11 + pick(10),
      beat = 14 + pick(5),
      side = sign()
    const fps = [20, 24, 30][pick(3)]!
    const [sky, body, light] = [
      ['#11243E', '#318A91', '#ffcb68'],
      ['#301e42', '#b54a5b', '#ffd388'],
      ['#123d4b', '#4381B0', '#FFAD74'],
    ][pick(3)]!
    const y = 77 + pick(23),
      x = 149 + pick(36)
    const scale = 0.82 + pick(17) / 100
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 204">
 <rect width="360" height="204" fill="${sky}"/>
 <circle cx="302" cy="67" r="36" fill="${light}" opacity=".2"/>
 <circle cx="302" cy="67" r="30" fill="${light}"/>
 <path d="M0 174L62 134L91 153L126 143L204 173L285 137L360 164V204H0Z" fill="#4686A3" opacity=".24"/>
 <path d="M0 160Q92 146 180 175T360 158V204H0Z" fill="#101B35" opacity=".55"/>
 <g id="vessel" transform="translate(${x} ${y}) scale(${scale})">
 <g id="rudder"><path d="M-60 0Q-94 -26 -114 -20Q-95 -8 -102 0Q-95 8 -114 20Q-94 26 -60 0" fill="${body}" stroke="${light}"/><circle cx="-60" cy="0" r="4" fill="${light}"/></g>
 <g id="hull"><path d="M-60 0Q-16 -65 60 -12Q78 0 60 13Q-10 50 -60 0Z" fill="${body}" stroke="${light}" stroke-width="2"/>
 <path d="M-57 0Q0 26 68 1Q13 48 -57 0" fill="#0e2639"/>
 <circle id="port" cx="38" cy="-7" r="8" fill="#10203b" stroke="${light}" stroke-width="2"/><circle cx="40" cy="-10" r="2" fill="#fff8e8"/></g>
 <path id="fin" d="M-15 3Q-13 32 -41 36Q-31 29 -35 11Z" fill="${light}"/>
 <g id="hook"><path d="M12 19V47" stroke="${light}" stroke-width="2"/><circle cx="12" cy="47" r="3" fill="${light}"/></g>
 <g id="lamp"><path d="M12 47L21 58L12 70L3 58Z" fill="${light}"/><circle cx="12" cy="58" r="4" fill="#FFF8CB"/></g></g>
 <g id="signal" transform="translate(180 28)"><path fill="${light}" d="M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z"/></g>
 <path id="cloud" d="M-60 110Q-45 82 -20 103Q-1 72 21 102Q46 86 60 110Z" fill="#8BBAC7" opacity=".98"/>
 </svg>`
    type Axis = 'x' | 'y' | 'rotation' | 'scaleY'
    const tracks: {
      id: string
      target: string
      property: Axis
      keys: { time: number; value: number; ease: string }[]
    }[] = []
    function channel(
      target: string,
      property: Axis,
      t: number,
      values: number[],
    ) {
      const times = [0, 6, t, 26, 31]
      const track = {
        id: target + '-' + property,
        target,
        property,
        keys: values.map((value, j) => ({
          time: times[j]! / fps,
          value,
          ease: 'sine.inOut',
        })),
      }
      tracks.push(track)
      return track
    }
    channel('vessel', 'x', at, [0, 3, sign() * (3 + pick(12)), 1, 0])
    channel('vessel', 'y', at, [0, -3, pick(7), 3, 0])
    const sway = sign() * (2 + pick(6))
    for (const target of ['hook', 'lamp']) {
      channel(target, 'x', at, [0, -1, sway, 1, 0])
      channel(target, 'y', at, [0, 0, -2, 2, 0])
    }
    channel('rudder', 'x', at, [0, 0, 0, 0, 0])
    channel('rudder', 'y', at, [0, 0, 0, 0, 0])
    channel('signal', 'x', at, [-120, -90, side * (121 + pick(36)), 96, 125])
    channel('signal', 'y', at, [0, 4, -3, 3, 0])
    channel('fin', 'rotation', beat, [-8, 5, 31 + pick(24), -1, -8])
    channel('fin', 'scaleY', at, [1, 0.88, 0.12 + pick(13) / 100, 0.65, 1])
    channel('cloud', 'x', at, [-80, 10, x - 46, 365, 440])
    const target = {
      attachment: 'lamp',
      separation: 'rudder',
      timing: 'fin',
      clipping: 'signal',
    }[kind]
    const axis =
      kind === 'timing'
        ? 'rotation'
        : kind === 'clipping'
          ? 'x'
          : pick(2)
            ? 'x'
            : 'y'
    const event = tracks.find(
      (t) => t.target === target && t.property === axis,
    )!.keys[2]!
    if (faulty) {
      if (kind === 'timing')
        event.time = (beat + sign() * (i === 9 ? 7 : 2 + pick(5))) / fps
      else if (kind === 'clipping')
        event.value = side * (170 + (i === 9 ? 35 : 3 + pick(18)))
      else event.value += sign() * (i === 9 ? 35 : 5 + pick(14))
    }
    const shot = {
      id: 'flight',
      project: 'ship',
      durationFrames: 32,
      camera: [{ frame: 0, x: 180, y: 102, scale: 1 }],
    }
    const film = {
      version: 1,
      id: 'flight',
      title: 'Crosswind',
      width: 360,
      height: 204,
      fps,
      background: sky,
      projects: {
        ship: {
          version: 1,
          source: { kind: 'svg', text: source },
          asset: { kind: 'svg', source },
          motion: { version: 1, tracks },
        },
      },
      shots: [shot],
    }
    const plan = {
      version: 1,
      shot: shot.id,
      checks: [
        {
          id: 'tail',
          kind: 'separation',
          target: 'rudder',
          anchor: 'hull',
          point: [-60, 0],
          anchorPoint: [-60, 0],
          threshold: 1,
        },
        {
          id: 'handle',
          kind: 'attachment',
          target: 'lamp',
          anchor: 'hook',
          point: [12, 47],
          anchorPoint: [12, 47],
          threshold: 1,
        },
        { id: 'edge', kind: 'clipping', target: 'signal', threshold: 0.5 },
        {
          id: 'stroke',
          kind: 'timing',
          target: 'fin',
          track: 'fin-rotation',
          peak: 'max',
          frame: beat,
          threshold: 1,
        },
      ],
      protect: ['port'],
      regions: [[5, 175, 50, 20]],
      lockedFrames: [0, 31],
    }
    const inputHash = save('inputs/' + id + '.json', { film, plan })
    truth.push({
      id,
      inputHash,
      kind,
      faulty,
      target,
      frame: Math.round(event.time * fps),
    })
  }
const keyHash = save('private/key.json', truth)
save('private/freeze.json', {
  seed,
  keyHash,
  sources,
  criteria: { minFound: 36, maxFalseAlarms: 4, minRepairs: 1 },
})
console.log('Prepared 80 cases. Key digest ' + keyHash)
