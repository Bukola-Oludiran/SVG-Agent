// Prepare the private scoring key before starting the detector. No checker import.
import { randomBytes, createHash, randomInt } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const dest = process.argv[2]!
mkdirSync(dest)
mkdirSync(join(dest, 'inputs'))
mkdirSync(join(dest, 'private'))
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const answers = []
const styles = [
  '<circle cx="65" cy="48" r="30"/>',
  '<path d="M25 80L80 14L130 80Z"/>',
  '<rect x="31" y="30" width="78" height="50" rx="15"/>',
]
for (const domain of [
  'particles',
  'lighting',
  'appearance',
  'ownership',
  'motion',
  'audio',
]) {
  for (let i = 0; i < 20; i++) {
    const bad = i < 10,
      variant = i % 10,
      style = variant % 3
    const id = randomBytes(8).toString('hex')
    const n = 18 + randomInt(17),
      fps = 24
    const seed = randomInt(1, 100000),
      color = ['#6A6479', '#6B3425', '#225485'][style]!
    const grips = ['cup', 'other'].flatMap((target) =>
      ['x', 'y'].map((property) => ({
        id: target + property,
        target,
        property,
        keys: [
          { time: 0, value: 0 },
          { time: 5, value: 0 },
        ],
      })),
    )
    const project = (fill: string) => {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><g id="coat" fill="' +
        fill +
        '">' +
        styles[style] +
        '</g><g id="hand"/><g id="friend"/><g id="cup"/><g id="other"/></svg>'
      return {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: {
          version: 1,
          tracks: [
            {
              id: 'walk',
              target: 'coat',
              property: 'x',
              keys: [
                { time: 0, value: 0 },
                { time: 5, value: 49 },
              ],
            },
            ...grips,
          ],
        },
      }
    }
    const particles = {
      version: 1,
      emitters: [
        {
          id: 'air',
          kind: ['spark', 'mist', 'petal'][style],
          seed,
          count: 12,
          birth: [-38, n * 2],
          lifetime: 38,
          origin: [80, 45],
          spread: [170, 100],
          velocity: [1, 6],
          wind: [2, 0],
          depth: 0.4,
          size: [3, 4],
          color: '#ffeede',
        },
      ],
    }
    const shot = (second: boolean) => ({
      id: second ? 'b' : 'a',
      project: 'day',
      durationFrames: n,
      motionStartFrame: second ? n : 0,
      camera: [
        { frame: 0, x: second ? 93 : 80, y: 45, scale: second ? 1.25 : 1 },
      ],
      performance: {
        id: 'reach',
        tracks: ['walk', ...grips.map((g) => g.id)],
        grip: { hand: 'hand', prop: 'cup', start: 0, end: 2 * n },
      },
      particles: { ...structuredClone(particles), frameOffset: second ? n : 0 },
    })
    const a = shot(false),
      b = shot(true)
    const film: any = {
      version: 1,
      id,
      title: 'Crossing',
      fps,
      width: 160,
      height: 90,
      background: '#121729',
      projects: { day: project(color), night: project('#deac45') },
      shots: [a, b],
    }
    const rule: any = {
      id: 'continuity',
      shots: ['a', 'b'],
      domain,
      policy: 'preserve',
    }
    const change = (from: string, to: string) =>
      Object.assign(rule, {
        policy: 'change',
        from,
        to,
        at: { shot: 'b', frame: 0 },
        reason: 'Authored change at the cut',
      })
    if (domain === 'particles') {
      Object.assign(rule, {
        policy: 'continue',
        clock: 'sequence',
        source: { field: 'particles', shot: 'a' },
      })
      if (bad) {
        if (variant % 3 === 0) delete film.shots[1].particles
        if (variant % 3 === 1) b.particles.emitters[0]!.seed++
        if (variant % 3 === 2) b.particles.frameOffset = 0
      } else if (variant % 4 === 0) {
        film.shots[1].particles = undefined
        Object.assign(rule, { policy: 'reset', reason: 'Indoors' })
      }
    } else if (domain === 'lighting') {
      if (variant % 2 === 0) {
        change('day', 'night')
        if (!bad) b.project = 'night'
      } else if (bad) b.project = 'night'
    } else if (domain === 'appearance') {
      rule.entity = 'coat'
      if (variant % 2) change(color, '#deac45')
      if (bad !== Boolean(variant % 2)) b.project = 'night'
    } else if (domain === 'ownership') {
      rule.entity = 'cup'
      if (variant % 2) change('hand', 'friend')
      if (bad !== Boolean(variant % 2)) b.performance.grip.hand = 'friend'
      if (bad && variant % 3 === 0) b.performance.grip.prop = 'other'
    } else if (domain === 'motion') {
      Object.assign(rule, { entity: 'coat', property: 'x', policy: 'continue' })
      if (bad) b.motionStartFrame += variant + 1
    } else {
      rule.entity = 'ring'
      const wav = Buffer.alloc(44 + 8000 * 30)
      wav.write('RIFF')
      wav.writeUInt32LE(wav.length - 8, 4)
      wav.write('WAVEfmt ', 8)
      wav.writeUInt32LE(16, 16)
      wav.writeUInt16LE(1, 20)
      wav.writeUInt16LE(1, 22)
      wav.writeUInt32LE(48000, 24)
      wav.writeUInt32LE(96000, 28)
      wav.writeUInt16LE(2, 32)
      wav.writeUInt16LE(16, 34)
      wav.write('data', 36)
      wav.writeUInt32LE(wav.length - 44, 40)
      for (let j = 44; j < wav.length; j += 2)
        wav.writeInt16LE(Math.round(3000 * Math.sin(j / 35)), j)
      const digest = createHash('sha256').update(wav).digest('hex')
      if (variant % 2) change('playing', 'silent')
      film.audio = {
        version: 1,
        sampleRate: 48000,
        cues: [{ id: 'cue', frame: 0 }],
        sources: [{ id: 'music', hash: digest, terms: 'Generated sine tone' }],
        media: [{ hash: digest, wav: wav.toString('base64') }],
        clips: [
          {
            id: 'ring',
            cue: 'cue',
            source: 'music',
            stopAtCut: bad !== Boolean(variant % 2),
          },
        ],
      }
    }
    const text = JSON.stringify({
      film,
      sequence: { version: 1, filmId: id, rules: [rule] },
    })
    writeFileSync(join(dest, 'inputs', id + '.json'), text)
    answers.push({
      id,
      domain,
      style,
      bad,
      cut: n,
      rule: rule.id,
      entity: rule.entity ?? null,
      eligible: bad && domain === 'particles',
      hash: hash(text),
    })
  }
}
const key = JSON.stringify(answers)
writeFileSync(join(dest, 'private/key.json'), key)
writeFileSync(join(dest, 'key.sha256'), hash(key))
console.log(answers.length, hash(key))
