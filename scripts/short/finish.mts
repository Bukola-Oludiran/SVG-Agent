import { join, resolve } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { digest } from '../../src/project/exchange'
import { isolate } from './plate.mts'
import {
  readJson,
  openPackage,
  mixStems,
} from '../../src/film/delivery/package'
import { boards } from './boards.mts'
const plates = resolve(process.argv[2]!),
  root = resolve(process.argv[3]!),
  edition = process.argv[4]!
if (!['first', 'revised'].includes(edition)) throw Error('Select an edition')
const dir = join(root, edition)
const source = join(dir, 'authoring')
const delivery = openPackage(source)
assert.equal(readJson(join(dir, 'cue-sheet.json')).revision, delivery.revision)
assert.equal(
  mixStems(source, delivery)!.report.hash,
  digest(readFileSync(join(dir, 'master.wav'))),
)
const files: string[] = readJson(join(plates, edition + '.json'))
assert.equal(files.length, boards.length)
const inputs = files.map((key, i) => {
  assert.match(key, /^[a-f0-9]{64}$/)
  const data = readJson(join(plates, key, 'checks.json'))
  const [id, a, b] = boards[i]!
  assert.equal(data.key, key)
  assert.equal(data.source, isolate(delivery, i).revision)
  assert.equal(data.id, id)
  assert.equal(data.frames, (b - a) * 24)
  assert.equal(data.png.length, data.frames)
  assert.equal(data.movie, digest(readFileSync(join(plates, key, 'video.mp4'))))
  assert.ok(data.psnr >= 35)
  return data
})
writeFileSync(
  join(plates, edition + '.ffconcat'),
  files
    .map(
      (key, i) =>
        "file '" + key + "/video.mp4'\nduration " + inputs[i].frames / 24,
    )
    .join('\n') + '\n',
)
const file = join(dir, 'film.mp4')
const run = (cmd: string, args: string[]) =>
  execFileSync(cmd, ['-v', 'error', ...args], { maxBuffer: 80000000 })
run('ffmpeg', [
  '-y',
  '-f',
  'concat',
  '-safe',
  '1',
  '-i',
  join(plates, edition + '.ffconcat'),
  '-i',
  join(dir, 'master.wav'),
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-c:v',
  'copy',
  '-video_track_timescale',
  '24000',
  '-c:a',
  'aac',
  '-b:a',
  '256k',
  '-movflags',
  '+faststart',
  file,
])
const streams = JSON.parse(
  run('ffprobe', [
    '-show_entries',
    'stream=codec_name,codec_type,width,height,sample_rate,start_time,duration,avg_frame_rate',
    '-of',
    'json',
    file,
  ]).toString(),
).streams
const [v, a] = streams
assert.deepEqual(
  [v.width, v.height, v.avg_frame_rate, a.sample_rate],
  [1920, 1080, '24/1', '48000'],
)
for (const s of streams) {
  assert.ok(Math.abs(Number(s.start_time)) < 1 / 24)
  assert.ok(Math.abs(Number(s.duration) - 180) < 1 / 24)
}
const frames = JSON.parse(
  run('ffprobe', [
    '-select_streams',
    'v',
    '-show_frames',
    '-show_entries',
    'frame=best_effort_timestamp_time',
    '-of',
    'json',
    file,
  ]).toString(),
).frames
assert.equal(frames.length, 4320)
const errors = frames.map(
  (f: { best_effort_timestamp_time: string }, i: number) =>
    Math.abs(Number(f.best_effort_timestamp_time) - i / 24),
)
const maxTimestampError = Math.max(...errors)
assert.ok(maxTimestampError < 0.00001)
const ref = readFileSync(join(dir, 'master.wav')).subarray(44)
const decoded = run('ffmpeg', [
  '-i',
  file,
  '-map',
  '0:a:0',
  '-f',
  's16le',
  '-ac',
  '2',
  '-ar',
  '48000',
  'pipe:1',
])
assert.ok(Math.abs(decoded.length - ref.length) < 4 * 2000)
const sync = [
  1.75,
  12.46,
  edition === 'first' ? 73 : 73.25,
  158.34,
  169,
  175,
].map((time) => {
  const start = Math.floor(time * 48000)
  let lag = 0,
    best = -2
  for (let offset = -2100; offset <= 2100; offset++) {
    let aa = 0,
      ab = 0,
      bb = 0
    for (let k = start; k < start + 12000; k += 11) {
      const x = ref.readInt16LE(4 * k),
        y = decoded.readInt16LE(4 * (k + offset))
      aa += x * x
      ab += x * y
      bb += y * y
    }
    const r = ab / Math.sqrt(aa * bb)
    if (r > best) {
      lag = offset
      best = r
    }
  }
  assert.ok(Math.abs(lag) < 2000 && best > 0.92)
  return { time, lagSamples: lag, correlation: best }
})
const mse =
  inputs.reduce((sum, row) => sum + row.mse * row.frames, 0) / frames.length
const averageDb = 10 * Math.log10(255 ** 2 / mse)
const proof = {
  edition,
  streams,
  frames: frames.length,
  maxTimestampError,
  sync,
  averageDb,
  minimumShotDb: Math.min(...inputs.map((p) => p.psnr)),
  sha256: digest(readFileSync(file)),
  shots: inputs,
}
writeFileSync(join(dir, 'evidence.json'), JSON.stringify(proof, null, 2))
console.log({
  edition,
  frames: frames.length,
  averageDb,
  maxTimestampError,
  sync,
})
