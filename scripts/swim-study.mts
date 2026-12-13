import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  parseProject,
  emptyMotion,
  type StudioProject,
} from '../src/motion/core'
import { compileSwim, swimSchema } from '../src/motion/swim'
import { compilePathRig } from '../src/motion/path-rig'
import { parseFilm } from '../src/film/core'
import { inspectSvg } from '../src/project/exchange'
const out = process.argv[2]
if (!out) throw Error('Supply a new output directory')
mkdirSync(out)
const read = (name: string) =>
  readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8')
const json = (name: string) => JSON.parse(read('swim/' + name + '.json'))
const save = (name: string, data: unknown) =>
  writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2))
execFileSync(process.execPath, [
  '--import',
  'tsx',
  fileURLToPath(new URL('path-study.mts', import.meta.url)),
  join(out, 'reference'),
])
const whale = parseProject(
  JSON.parse(readFileSync(join(out, 'reference/whale.project.json'), 'utf8')),
)
if (whale.asset.kind !== 'svg' || !whale.asset.pathRig)
  throw Error('Expected the path study')
const original = whale.asset.source
const background = original.slice(
  0,
  original.indexOf(
    '<g transform="matrix(960 0 0 -960 960 960)"><g id="leviathan"',
  ),
)
const { byId } = inspectSvg(original)
const art = byId.get('finRig')!.parentNode!
const pieces = Array.from(art.childNodes).filter((n) => n.nodeType === 1)
if (pieces.length !== 8) throw Error('Unexpected whale layout')
const temple = read('catalog/temple.svg')
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '')
  .replace(/id="([^"]+)"/g, 'id="pagoda-$1"')
  .replace(/url\(#/g, 'url(#pagoda-')
whale.asset.source =
  background +
  `<g id="leviathan" data-motion-units="document">
${pieces.slice(0, 5).join('')}
<g id="rear">${pieces[5]}</g>
${pieces[6]}<g id="hull">${pieces[7]}</g>
<g id="platform">
<path d="M809 850 Q960 806 1111 850 L1085 868 Q960 854 835 868Z" fill="#112643" stroke="#F9C460" stroke-width="4"/>
<g id="shrine"><g transform="translate(828 516)">${temple}</g></g>
</g></g></svg>`
whale.asset.pathRig.attachments!.push(
  ...['rear', 'hull', 'platform'].map((id) => ({ id, bone: 'spine' })),
)
whale.motion.tracks = whale.motion.tracks.filter(
  (t) => t.property !== 'angle' && t.target !== 'leviathan',
)
inspectSvg(whale.asset.source)

// A second body with independent control points, a taller arch and a forked veil.
const knot = (p: number[], i: number[], o: number[], t: number) => ({
  p,
  i,
  o,
  weights: [1 - t, t, 0],
})
const fishRig = compilePathRig({
  version: 1,
  width: 1920,
  height: 1440,
  bones: [
    { id: 'chest', pivot: [1100, 960], tip: [804, 974] },
    { id: 'caudal', parent: 'chest', pivot: [804, 974], tip: [510, 976] },
    { id: 'veil', parent: 'caudal', pivot: [510, 976], tip: [175, 975] },
  ],
  attachments: [
    { id: 'face', bone: 'chest' },
    { id: 'streamer', bone: 'veil' },
  ],
  paths: [
    {
      id: 'carp',
      closed: true,
      stroke: '#812C36',
      strokeWidth: 5,
      fill: '#FF7440',
      sections: [
        [1, 5],
        [2, 4],
      ],
      contours: [
        [
          knot([1590, 987], [1576, 1078], [1560, 860], 0),
          knot([1140, 747], [1350, 738], [950, 755], 0),
          knot([718, 881], [817, 808], [622, 932], 0.4),
          knot([480, 974], [524, 944], [520, 1008], 1),
          knot([716, 1056], [599, 997], [859, 1150], 0.4),
          knot([1140, 1168], [962, 1175], [1360, 1159], 0),
        ],
      ],
    },
  ],
})
const silk = [
  'M540 980 C370 1030 175 910 171 640 Q393 660 540 980Z',
  'M540 970 C400 917 195 1033 197 1270 Q417 1254 540 970Z',
]
  .map(
    (d, i) =>
      `<path d="${d}" fill="${i ? '#ed5037' : '#ffa04e'}" stroke="#ffd584" stroke-width="6"/>`,
  )
  .join('')
const scales = Array.from({ length: 7 }, (_, i) =>
  Array.from(
    { length: 5 },
    (_, j) =>
      `<path d="M${938 + i * 43 + (j % 2) * 18} ${850 + j * 39}q-32 20 0 40" fill="none" stroke="#ffe1a3" opacity=".65" stroke-width="4"/>`,
  ).join(''),
).join('')
const fishSource =
  background.replace('#2a8493', '#633a64').replace('#185170', '#25254f') +
  `<g id="koi" data-motion-units="document">
<g id="streamer">${silk}<path d="M510 976 Q280 933 181 658 M510 976 Q287 1037 204 1257" fill="none" stroke="#ffecbb" stroke-width="9"/></g>
<path id="carp" d="${fishRig.sample([]).paths[0]!.d}" fill="#ff703e" stroke="#8e3b3c" stroke-width="5"/>
<g id="face"><path d="M864 832 Q897 576 1245 764 Q1040 759 864 832Z" fill="#ffc260"/>
<path d="M905 1046 Q1235 1205 1555 1014 Q1400 1225 975 1132Z" fill="#ffdc99"/>
${scales}
<path d="M1280 804 Q1384 948 1276 1084" fill="none" stroke="#903137" stroke-width="9"/>
<path d="M1190 1012 Q1160 1280 798 1304 Q872 1098 1190 1012Z" fill="#de4638" stroke="#ffd17c" stroke-width="6"/>
<path d="M1175 1029 Q1072 1170 831 1287" fill="none" stroke="#ffae55" stroke-width="6"/>
<circle cx="1420" cy="910" r="53" fill="#fff1ba"/><circle cx="1420" cy="910" r="40" fill="#262340"/><circle cx="1434" cy="894" r="12" fill="white"/>
<path d="M1578 996 Q1530 1037 1490 993 M1560 1012 Q1574 1148 1755 1100" fill="none" stroke="#883238" stroke-width="8" stroke-linecap="round"/>
</g></g></svg>`
const koi = parseProject({
  version: 1,
  source: { kind: 'svg', text: fishSource },
  asset: { kind: 'svg', source: fishSource, pathRig: fishRig.rig },
  motion: emptyMotion(),
})
const projects: Record<string, StudioProject> = {}
for (const id of ['glide', 'ascent', 'transfer']) {
  const fish = id === 'transfer'
  const recipe = json('ascent')
  if (id === 'glide') {
    recipe.period = 6
    recipe.amplitude = 4
    recipe.travel = recipe.travel.map((k: { time: number }, i: number) => ({
      time: k.time,
      x: -64 + 32 * i,
      y: [0, 20, 0, -20, 0][i],
      bank: [0, 2, 0, -2, 0][i],
    }))
  }
  const plan = swimSchema.parse({
    version: 1,
    body: json(fish ? 'koi' : 'whale'),
    recipe,
  })
  const { project, report } = compileSwim(fish ? koi : whale, plan)
  projects[id] = project
  save(id + '.project', project)
  save(id + '.swim', plan)
  save(id + '.report', report)
}
save('whale.rest', whale)
save('koi.rest', koi)
save(
  'film.project',
  parseFilm({
    version: 1,
    id: 'tide',
    title: 'The Temple Tide',
    width: 1920,
    height: 1440,
    fps: 24,
    background: '#112b49',
    projects,
    shots: Object.keys(projects).map((id) => ({
      id,
      project: id,
      durationFrames: 144,
      camera: [
        { frame: 0, x: 960, y: 720, scale: 1 },
        { frame: 143, x: 982, y: 714, scale: 1.045, ease: 'sine.inOut' },
      ],
    })),
  }),
)
