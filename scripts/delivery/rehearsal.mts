import { validateEntry, type Artwork } from '../../src/project/catalog'
import { compileDelivery, fingerprint } from '../../src/film/delivery/plan'
import { savePackage } from '../../src/film/delivery/package'
import { toWav } from '../film-audio.mjs'
import { digest } from '../../src/project/exchange'
const places = ['harbor', 'spires', 'moonrise']
function artwork(i: number) {
  const [sky, haze, orb, ridge, shadow, ink] = [
    ['#563761', '#f99670', '#fff1bd', '#ba5e5f', '#633b58', '#201f3b'],
    ['#185476', '#96dbcf', '#fff5ca', '#488798', '#195571', '#0b2841'],
    ['#13183e', '#736998', '#f9d699', '#544c79', '#30345e', '#101630'],
  ][i]!
  const repeat = (n: number, fn: (k: number) => string) =>
    Array.from({ length: n }, (_, k) => fn(k)).join('')
  const sun = [224, 90, 205][i]!
  const tower = (x: number, y: number) =>
    `<g transform="translate(${x} ${y})"><path d="M-10 60L-5 0H5L11 60Z" fill="${haze}"/><path d="M-1 0H5L11 60H2Z" fill="${shadow}"/><path d="M-7 0V-10L0 -18L7 -10V0Z" fill="${ink}"/><rect x="-4" y="-9" width="8" height="6" fill="#fff0a3"/><path d="M-9 0H9M0 -17V-24" stroke="${ink}" stroke-width="2"/></g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 216">
 <defs><linearGradient id="sky" x2="0%" y2="100%"><stop stop-color="${sky}"/><stop offset="1" stop-color="${haze}"/></linearGradient>
 <linearGradient id="sea" x2="0%" y2="100%"><stop stop-color="${ridge}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
 <rect width="384" height="163" fill="url(#sky)"/>
 ${repeat(64, (k) => `<circle cx="${(k * 71) % 382}" cy="${(k * k * 23) % 100}" r="${k % 5 === 0 ? 0.7 : 0.35}" fill="#fffde8" opacity=".7"/>`)}
 <g transform="translate(${sun} 88)">
 <circle r="69" fill="${orb}" opacity=".07"/><circle r="52" fill="${orb}" opacity=".12"/><circle id="sun" r="39" fill="${orb}"/></g>
 <path fill="${haze}" opacity=".71" d="M-5 71Q42 68 55 69Q74 57 94 70L148 73H-5ZM140 98L211 95Q235 80 255 94L359 98Z"/>
 <path fill="${ridge}" d="M0 84L55 110L88 86L124 112L157 92L206 124L277 83L319 119L365 85L384 94V173H0Z"/>
 <path fill="${shadow}" d="M0 115L56 126L97 115L152 145L237 122L284 132L340 98L384 110V170H0Z"/>
 ${i === 0 ? tower(64, 106) : i === 1 ? tower(295, 88) + tower(248, 118) : tower(102, 92)}
 <path fill="${ink}" d="M0 133L54 126L98 137L130 134L179 158L228 148L254 131L298 121L336 139L384 111V175H0Z"/>
 <rect y="158" width="384" height="58" fill="url(#sea)"/>
 <g id="ripples">${repeat(36, (k) => `<rect x="${sun + ((k * 13) % 32) - 18 - k * 0.6}" y="${159 + k * 1.57}" width="${2 + ((k * 17) % 37)}" height=".9" fill="${orb}" opacity="${0.75 - k * 0.017}"/>`)}</g>
 <g id="ship"><g transform="translate(70 67)"><path d="M-15 1L-8 18H11L18 0" fill="none" stroke="${ink}" stroke-width="1"/>
 <path fill="#fcaa4a" d="M-21 -1L-37 -12L-32 0L-37 10Z"/>
 <ellipse rx="31" ry="15" fill="#ffe3a1"/>
 <path id="sail" fill="#db513e" d="M-31 0Q-20 -19 17 -13Q30 -9 31 0Q16 -7 -31 0Z"/>
 <path fill="#8b3448" d="M-30 2Q0 11 30 2Q25 15 0 15Q-24 15 -30 2Z"/>
 <path d="M-19 -11Q-27 0 -19 11M2 -15Q-6 0 2 15M17 -12Q12 0 17 12" fill="none" stroke="#fff4ce" opacity=".65"/>
 <path d="M-12 17H15L9 23H-7Z" fill="${ink}"/><path stroke="#ffd982" stroke-width="2" d="M-7 19H8"/>
 </g></g>
 <path fill="${ink}" d="M0 173L41 190L61 186L132 216H0ZM384 155L353 187L316 189L264 216H384Z"/>
 </svg>`
}
function tone(i: number, seconds: number) {
  const sampleRate = 48000,
    samples = seconds * sampleRate
  const left = new Float32Array(samples),
    right = new Float32Array(samples)
  const notes = [220, 329.63, 440, 493.88, 659.26, 493.88, 329.63, 293.66]
  const beat = [1.875, 7.5, 3.75][i]!
  for (let b = 0; b < seconds / beat; b++) {
    const w =
      (2 *
        Math.PI *
        notes[(b * (i + 1) + i) % notes.length]! *
        [1, 0.25, 2][i]!) /
      sampleRate
    const n = beat * sampleRate
    for (let j = 0; j < n && b * n + j < samples; j++) {
      const env =
        i === 1
          ? Math.sin((Math.PI * j) / n)
          : Math.min(1, j / 600) * Math.exp((-6 * j) / n) * (1 - j / n)
      const v = env * Math.sin(w * j) * [0.085, 0.1, 0.034][i]!
      left[b * n + j] = v
      right[b * n + j] = v * (i === 0 ? 0.69 : 1.1)
    }
  }
  return toWav({ left, right, report: { sampleRate, samples } })
}
export function rehearsal(root: string, short = false) {
  const assets = new Map<string, Artwork>()
  const scenes = places.map((id, i) => {
    const art = validateEntry({
      id,
      kind: 'svg',
      version: 1,
      role: 'location',
      tags: ['flight'],
      style: 'cut paper',
      controls: [],
      provenance: 'Original rehearsal artwork',
      reuse: 'Included for SVG-Agent demonstration and testing',
      bounds: { x: 0, y: 0, width: 384, height: 216 },
      anchors: [],
      rig: ['ship'],
      palette: [
        { slot: 'canopy', target: 'sail' },
        { slot: 'light', target: 'sun' },
      ],
      source: artwork(i),
    })
    if (art.kind !== 'svg') throw Error('Expected art')
    const hash = fingerprint(art)
    assets.set(hash, art)
    const tracks = [
      ['ship', 'x'],
      ['ship', 'y'],
      ['ripples', 'x'],
    ].map(([target, property], n) => ({
      id: 'track' + n,
      target,
      property,
      keys: Array.from({ length: 17 }, (_, k) => ({
        time: k,
        value:
          n === 0
            ? k * 15
            : n === 1
              ? 11 * Math.sin(k * 1.2 + i)
              : 3 * Math.sin(k * 2),
        ease: n ? 'sine.inOut' : 'linear',
      })),
    }))
    return {
      id,
      pin: { id, version: 1, hash },
      motion: { version: 1, previewDuration: 16, tracks },
    }
  })
  const durationFrames = short ? 24 : 360
  const reels = Array.from({ length: short ? 2 : 4 }, (_, i) => ({
    id: 'reel' + (i + 1),
    shots: places.map((scene, k) => ({
      id: 'shot' + (1 + i * 3 + k),
      scene,
      durationFrames,
      motionStartFrame: 6,
      camera: [
        { frame: 0, x: 178 - i * 8, y: 103 - i * 5, scale: 1.21 + i * 0.19 },
        {
          frame: durationFrames - 1,
          x: 206 + i * 9,
          y: 103 - i * 5,
          scale: 1.22 + i * 0.17,
        },
      ],
    })),
  }))
  const transitions = reels
    .flatMap((r) => r.shots)
    .slice(1)
    .map(({ id }, i) => ({
      outgoing: 'shot' + (i + 1),
      incoming: id,
      kind: 'dissolve',
      timing: 'fixed',
      frames: 12,
      handles: { tail: 6, head: 6 },
      ease: 'sine.inOut',
      weather: 'cut',
      ownership: 'midpoint',
      audio: { mode: 'carry' },
      protectedCues: [],
      fallback: 'reject',
    }))
  const media = new Map<string, Buffer>()
  const stems = ['flight', 'tide', 'chimes'].map((id, i) => {
    const bytes = tone(i, short ? 6 : 180),
      hash = digest(bytes)
    media.set(hash, bytes)
    return {
      id,
      hash,
      license: 'Original generated test tones for this rehearsal',
      gain: 1,
    }
  })
  const d = compileDelivery(
    {
      version: 1,
      id: 'passage',
      title: 'Passage • A coastal airship study',
      fps: 24,
      width: 384,
      height: 216,
      background: '#12172e',
      history: 4,
      chunkFrames: short ? 12 : 180,
      scenes,
      reels,
      stems,
      transitions: {
        version: 1,
        compiler: 'two-shot-1',
        film: 'passage',
        transitions,
      },
    },
    assets,
  )
  return savePackage(root, d, (h) => media.get(h)!)
}
