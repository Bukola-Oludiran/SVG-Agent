import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { boards } from './boards.mts'
const root = process.argv[2]!,
  out = join(root, 'inspection')
mkdirSync(out)
const review: Record<string, number[]> = {}
const filters: string[] = [],
  outputs: string[] = []
function sheet(name: string, frames: number[], cols: number, width: number) {
  const expression = frames.map((f) => 'eq(n,' + f + ')').join('+')
  const rows = Math.ceil(frames.length / cols)
  const i = filters.length
  filters.push(
    `[src${i}]select='${expression}',scale=${width}:-2,tile=${cols}x${rows}:padding=2:color=0x111827[out${i}]`,
  )
  outputs.push(
    '-map',
    '[out' + i + ']',
    '-q:v',
    '2',
    '-frames:v',
    '1',
    join(out, name + '.jpg'),
  )
  review[name] = frames
}
const cuts = boards.slice(1).flatMap(([, a]) => [24 * a - 1, 24 * a])
sheet('cuts-1', cuts.slice(0, 20), 4, 416)
sheet('cuts-2', cuts.slice(20), 4, 416)
sheet(
  'transfer',
  [0, 44, 75, 86, 92, 99, 102, 106, 115, 119, 133, 149, 161, 174, 185, 191].map(
    (n) => 69 * 24 + n,
  ),
  4,
  432,
)
sheet(
  'cradle',
  [0, 29, 51, 60, 70, 78, 79, 80, 81, 89, 95, 103, 112, 120, 141, 190].map(
    (n) => 155 * 24 + n,
  ),
  4,
  432,
)
sheet(
  'steps',
  Array.from({ length: 16 }, (_, i) => 36 * 24 + 14 + 2 * i),
  4,
  384,
)
sheet(
  'blink',
  Array.from({ length: 12 }, (_, i) => 16 * 24 + 54 + i),
  4,
  320,
)
const split =
  '[0:v]split=' +
  filters.length +
  filters.map((_, i) => '[src' + i + ']').join('')
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-threads',
  '4',
  '-i',
  join(root, 'film.mp4'),
  '-filter_complex',
  [split, ...filters].join(';'),
  ...outputs,
])
writeFileSync(join(out, 'frames.json'), JSON.stringify(review, null, 2))
