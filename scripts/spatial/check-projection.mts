// Optional independent calibration. Blender receives only world coordinates
// and physical camera parameters. No SVG-Agent measurements go into Blender.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { project, type Lens, type V3 } from '../../src/film/projection'
import { z } from 'zod'

const dir = process.argv[2]
if (!dir || process.argv.length > 4)
  throw Error('Supply a new output directory and optional path to Blender')
const mac = '/Applications/Blender.app/Contents/MacOS/Blender'
const command = process.argv[3] ?? (existsSync(mac) ? mac : 'blender')
const fixture = (frame: number) => {
  const t = frame / 71
  const yaw = t * 30
  const theta = (yaw * Math.PI) / 180
  const lens: Lens = {
    position: [
      483 - 900 * Math.sin(theta),
      209 - 45 * t,
      900 * (1 - Math.cos(theta)),
    ],
    yaw,
    pitch: 5 * t,
    roll: 8 * Math.sin(Math.PI * t),
    focal: 900 + 120 * t,
    principal: [483 - 26 * t, 209 + 80 * t],
    near: 1,
  }
  const points: Record<string, V3> = {
    center: [483, 209, 900],
    floor: [245, 466, 900],
    street: [920, 360, 2400],
    handle: [420 + 135 * t, 286 + 20 * Math.sin(4 * theta), 990 - 240 * t],
    outside: [-112, 130, 660],
  }
  return { frame, lens, points }
}
const frames = Array.from({ length: 72 }, (_, i) => fixture(i))
const input = resolve(dir, 'camera.json'),
  reference = resolve(dir, 'blender.json')
mkdirSync(dir)
writeFileSync(
  input,
  JSON.stringify({ width: 960, height: 540, frames }, null, 2) + '\n',
  { flag: 'wx' },
)
execFileSync(
  command,
  [
    '--background',
    '--factory-startup',
    '--disable-autoexec',
    '--python-exit-code',
    '1',
    '--python',
    fileURLToPath(new URL('./blender-check.py', import.meta.url)),
    '--',
    input,
    reference,
  ],
  { stdio: 'inherit', timeout: 120000 },
)
const finite = z.number().finite()
const raw = z
  .object({
    version: z.string(),
    rows: z.array(
      z
        .object({
          frame: z.number().int(),
          name: z.string(),
          point: z.tuple([finite, finite]),
          depth: finite.positive(),
        })
        .strict(),
    ),
  })
  .strict()
  .parse(JSON.parse(readFileSync(reference, 'utf8')))
const expected = frames.flatMap((f) =>
  Object.entries(f.points).map(([name, world]) => ({
    frame: f.frame,
    name,
    ...project(f.lens, world),
  })),
)
if (raw.rows.length !== expected.length)
  throw Error('Incomplete Blender sample set')
const tolerance = 0.001
let maxPixels = 0,
  maxDepthError = 0
for (const [i, a] of expected.entries()) {
  const b = raw.rows[i]!
  if (a.frame !== b.frame || a.name !== b.name)
    throw Error('Blender sample order changed')
  const pixels = Math.hypot(a.point[0] - b.point[0], a.point[1] - b.point[1])
  const depth = Math.abs(a.depth - b.depth)
  if (pixels > tolerance || depth > tolerance)
    throw Error(
      `Projection mismatch on frame ${a.frame} at ${a.name} (${pixels} px, ${depth} depth units)`,
    )
  maxPixels = Math.max(maxPixels, pixels)
  maxDepthError = Math.max(maxDepthError, depth)
}
const summary = {
  blender: raw.version,
  frames: frames.length,
  points: expected.length,
  tolerance,
  maxPixels,
  maxDepthError,
}
writeFileSync(
  resolve(dir, 'comparison.json'),
  JSON.stringify({ summary, expected }, null, 2) + '\n',
  { flag: 'wx' },
)
console.log(JSON.stringify(summary))
