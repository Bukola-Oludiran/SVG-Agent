import { readFileSync } from 'node:fs'
import { demo } from './beat-cli.mts'
import { makeTake } from './beat-cases'
import {
  artwork,
  replaceArt,
  fixtures,
  switchTakes,
} from '../performance/switch.mts'
import { lockedSource } from '../performance/takes.mts'
import { veeStudy } from '../performance/vee-study.mts'
import { reachDemo } from './reach-cli.mts'
import { buildTake } from './reach-session'
import { parseFilm, type FilmProject } from '../../src/film/core'

// Label existing paths without changing their order, coordinates or paint.
function label(film: FilmProject) {
  const shots = film.shots.filter((s) =>
    ['Reason', 'Paywall', 'Switch'].includes(s.id),
  )
  const projects: FilmProject['projects'] = {}
  for (const s of shots) {
    const p = (projects[s.project] = structuredClone(film.projects[s.project]!))
    let svg = artwork(p)
    if (s.id === 'Switch') {
      if (!svg.includes('id="cuff-front"'))
        svg = svg.replace(
          /(<path d="M694 811[^>]*><\/path><path d="M703 830[^>]*><\/path>)/,
          '<g id="cuff-front">$1</g>',
        )
    } else {
      svg = svg
        .replace(
          /((?:<path d="M1 19L16 19[^>]*\/>)?<path d="M16 19Q30[^>]*><\/path>)/,
          '<g id="nose-ink">$1</g>',
        )
        .replace(
          /(<path d="M-107 136Q|<g id="vee-neck-\d+")[\s\S]*?(?=<path d="M-306 590)/,
          '<g id="neck-fill">$&</g>',
        )
    }
    replaceArt(p, svg)
  }
  return parseFilm({ ...film, audio: undefined, projects, shots })
}
export async function coverageDemo(folder: string) {
  const { source, variants } = demo(folder)
  const original = makeTake(source, variants[0]!).film
  const demoArm = await reachDemo(folder)
  const revised = buildTake(demoArm.source, demoArm.rig, demoArm.edits).film
  const corrected = veeStudy(original, revised).combined
  // Keep motion identical between arm drawings, including the approach.
  const rest = switchTakes(lockedSource('skip', folder).extract('Switch')).rest
  const control = buildTake(
    { ...demoArm.source, projects: { bridge: rest } },
    demoArm.rig,
    demoArm.edits,
  )
  original.projects['bridge-reach'] = control.film.projects.bridge!
  original.shots.find((s) => s.id === 'Switch')!.project = 'bridge-reach'
  return {
    films: [label(original), label(corrected)],
    plan: JSON.parse(readFileSync(new URL('coverage.json', fixtures), 'utf8')),
  }
}
