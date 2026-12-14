import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { execFileSync } from 'node:child_process'
export const boards: [string, number, number, string][] = JSON.parse(
  readFileSync(
    new URL('../../examples/short/boards.json', import.meta.url),
    'utf8',
  ),
)
export function block(out: string) {
  mkdirSync(out)
  const ink = '#213249',
    paper = '#efdeb9',
    light = '#ffb233'
  const pose = (i: number, k: number) => {
    const x = [
      110,
      0,
      210,
      110 + 110 * k,
      230 + 42 * k,
      100 + 58 * k,
      152,
      210,
      80,
      154,
      120,
      220,
      164,
      160 + 60 * k,
      90 + 100 * k,
      140 + 75 * k,
      188,
      100,
      0,
      225,
    ][i]!
    const night = i > 9 && i < 14
    const bird = i >= 6 && i !== 11 && i !== 18
    const owlX =
      i === 6
        ? 540 - k * 75
        : i === 8
          ? 452
          : i === 19
            ? 380
            : i >= 13 && i <= 15
              ? x + 133
              : 376
    const y =
      i === 6
        ? 50 + 29 * k
        : i === 8
          ? 78 + 25 * k
          : i === 9
            ? 145 - 31 * k
            : 104
    const lx = i === 8 ? 311 : i < 7 ? x + 58 : i === 7 ? x + 49 + 24 * k : owlX
    const ly = i === 8 ? 168 : i === 7 ? 202 - 24 * k : i < 8 ? 201 : y + 62
    return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
 <rect width="640" height="360" fill="${night ? '#56657a' : '#97acb3'}"/>
 <circle cx="432" cy="100" r="74" fill="${paper}" opacity=".55"/>
 <path fill="#56667a" d="M0 174L140 121L275 181L401 144L514 176L640 119V255H0Z"/>
 <path fill="${ink}" d="M0 231H640V360H0Z"/>
 ${i === 0 || i === 1 || i >= 15 ? `<g transform="translate(${i === 1 ? 334 : 512} 235) scale(${i === 1 ? 1.33 : 1})"><path d="M-42 0L-21 -132H21L42 0ZM-34 -136L0 -174L34 -136Z" fill="${ink}"/><circle cy="-116" r="15" fill="${!i || (i === 1 && k < 2) || i > 17 || (i === 17 && k === 2) ? light : ink}"/></g>` : ''}
 ${i !== 1 && i !== 18 ? `<path fill="${night ? ink : paper}" d="M${x - 55} 252l14 -92l-7 -58l39 20l35 -26l5 43l41 11l-48 25l9 77Z"/><path fill="#bd6044" d="M${x} 179l-122 -30l22 22Z"/><circle cx="${x + 19 + k * 2}" cy="145" r="6" fill="${ink}"/>` : ''}
 ${bird ? `<path fill="${paper}" d="M${owlX} ${y}l-100 ${k === 1 ? 55 : -60}l75 15q25 -39 50 0l75 -15l-82 80h-36Z"/><circle cx="${owlX}" cy="${y}" r="13" fill="${ink}"/>` : ''}
 ${i === 8 ? `<path d="M80 234L${k === 2 ? 187 : 311} 161" stroke="${ink}" stroke-width="42"/><path d="M444 75L${k === 0 ? 392 : 311} 161" stroke="${paper}" stroke-width="33"/>` : ''}
 ${i !== 1 && i !== 18 && i !== 11 && i < 18 ? `<rect x="${lx - 13}" y="${ly}" width="26" height="39" fill="${light}"/>` : ''}
 ${i === 18 ? Array.from({ length: k + 1 }, (_, j) => `<path d="M${145 + j * 98} 270h64l-23 25h-18Z" fill="${paper}"/><circle cx="${177 + j * 98}" cy="262" r="6" fill="${light}"/>`).join('') : ''}
 </svg>`
  }
  const list = []
  for (const [i, [id, a, b]] of boards.entries())
    for (let k = 0; k < 3; k++) {
      const file = id + k + '.png'
      writeFileSync(join(out, file), new Resvg(pose(i, k)).render().asPng())
      list.push("file '" + file + "'\nduration " + (b - a) / 3)
    }
  writeFileSync(
    join(out, 'poses.txt'),
    [...list, "file 'home2.png'"].join('\n'),
  )
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-f',
      'concat',
      '-safe',
      '1',
      '-i',
      'poses.txt',
      '-vf',
      'fps=24',
      '-frames:v',
      '4320',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      'stepped.mp4',
    ],
    { cwd: out },
  )
}
