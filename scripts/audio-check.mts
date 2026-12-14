// A real one-minute film. Inspect decoded AAC samples rather than container timestamps alone.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { toWav } from './film-audio.mts'

const dir = resolve(process.argv[2] ?? 'audio-check')
mkdirSync(dir)
const save = (name: string, value: unknown) => {
  const path = join(dir, name)
  writeFileSync(path, JSON.stringify(value, null, 2), { flag: 'wx' })
  return path
}
const tool = fileURLToPath(new URL('./film-agent.mts', import.meta.url))
const run = (...args: string[]) =>
  execFileSync(process.execPath, ['--import', 'tsx', tool, ...args], {
    stdio: 'inherit',
  })
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#15223b"/><circle id="bell" cx="32" cy="45" r="13" fill="#f6c265"/></svg>'
const scene = {
  version: 1,
  source: { kind: 'svg', text: svg },
  asset: { kind: 'svg', source: svg },
  motion: {
    version: 1,
    tracks: [
      {
        id: 'swing',
        target: 'bell',
        property: 'x',
        keys: [
          { time: 0, value: 0 },
          { time: 0.5, value: 81 },
          { time: 1, value: 0 },
        ],
      },
    ],
  },
}
const shot = {
  project: 'stage',
  camera: [{ frame: 0, x: 80, y: 45, scale: 1 }],
}
const film = {
  version: 1,
  id: 'timing',
  title: 'Audio check',
  width: 160,
  height: 90,
  fps: 24,
  background: '#15223b',
  projects: { stage: scene },
  shots: [
    { ...shot, id: 'opening', durationFrames: 708 },
    {
      ...shot,
      id: 'answer',
      durationFrames: 732,
      performance: { id: 'swing', tracks: ['swing'] },
    },
  ],
}
const original = save('original.json', film)
const samples = 48000,
  bell = new Float32Array(samples),
  impulse = new Float32Array(samples)
for (let i = 0; i < samples; i++)
  bell[i] =
    0.65 * Math.exp(-i / 4800) * Math.sin((2 * Math.PI * 664 * i) / samples)
impulse[0] = 0.93
for (const [name, wave] of [
  ['bell', bell],
  ['pulse', impulse],
] as const) {
  writeFileSync(
    join(dir, name + '.wav'),
    toWav({ left: wave, right: wave, report: { sampleRate: 48000, samples } }),
  )
}
const plan = save('plan.json', {
  version: 1,
  sampleRate: 48000,
  sources: ['bell', 'pulse'].map((id) => ({
    id,
    file: id + '.wav',
    terms: 'Synthesized test signal for this timing check.',
  })),
  cues: [
    { id: 'strike', frame: 8 },
    { id: 'action', shot: 'answer', frame: 12, followAction: true },
    { id: 'target', frame: 726 },
    { id: 'end', frame: 1439 },
  ],
  clips: [
    { id: 'first', cue: 'strike', source: 'bell' },
    { id: 'middle', cue: 'action', source: 'pulse' },
    { id: 'last', cue: 'end', source: 'pulse' },
  ],
})
const aligned = join(dir, 'aligned.json')
run('sound', original, join(dir, 'sound'), plan)
run(
  'align',
  join(dir, 'sound/film.project.json'),
  aligned,
  'answer',
  '0',
  '12',
  'target',
)
assert.equal(
  JSON.parse(readFileSync(aligned, 'utf8')).shots[1].performance.hold.frames,
  6,
)
run('package', aligned, join(dir, 'player'))
const browser = await chromium.launch({ headless: true })
const seeks: number[] = []
try {
  const page = await browser.newPage({ offline: true })
  await page.goto(pathToFileURL(join(dir, 'player/film.html')).href)
  await page.waitForFunction(() => !!(window as any).filmCapture?.player)
  await page.locator('#play').click()
  await page.waitForFunction(() => (window as any).filmCapture.player.time > 0)
  let seed = 321
  for (let i = 0; i < 20; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const f = seed % 1440
    const time = await page.evaluate(async (frame) => {
      const api = (window as any).filmCapture
      await api.seek(frame / 24)
      return api.player.time
    }, f)
    assert.equal(time, f / 24)
    seeks.push(f)
  }
  await page.locator('#play').click()
} finally {
  await browser.close()
}
run('render', aligned, join(dir, 'render'))
const mp4 = join(dir, 'render/timing.mp4')
const data = execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-i',
    mp4,
    '-map',
    '0:a:0',
    '-ac',
    '1',
    '-ar',
    '48000',
    '-f',
    'f32le',
    '-',
  ],
  { maxBuffer: 16 * 1024 * 1024 },
)
const decoded = new Float32Array(data.buffer, data.byteOffset, data.length / 4)
const hits = [8, 726, 1439].map((frame) => {
  const at = frame * 2000
  let i = at - 8000
  while (
    i < Math.min(decoded.length, at + 8000) &&
    Math.abs(decoded[i]!) < 0.12
  )
    i++
  assert.ok(
    i < decoded.length && Math.abs(i - at) < 2000,
    'Audio onset missed frame ' + frame,
  )
  return { frame, sample: i, errorSamples: i - at }
})
const silent = save('silent.json', {
  ...film,
  shots: [{ ...shot, id: 'short', durationFrames: 12 }],
})
run('render', silent, join(dir, 'silent'))
const streams = JSON.parse(
  readFileSync(join(dir, 'silent/manifest.json'), 'utf8'),
).video.streams
assert.equal(streams.length, 1)
assert.equal(streams[0].codec_type, 'video')
save('checks.json', {
  seeks,
  hits,
  holdFrames: 6,
  silentStreams: streams.length,
})
console.log(JSON.stringify(hits))
