import { readFileSync } from 'node:fs'
import { parseFilm } from '../../src/film/core'
import { demo } from './beat-cli.mts'
import { makeTake } from './beat-cases'
import { artwork, fixtures, replaceArt } from '../performance/switch.mts'

// Bind names to the two previously anonymous ink paths in this archive.
// Only this adapter knows the original cast or path coordinates.
export function faceDemo(folder: string) {
  const { source, variants } = demo(folder)
  const f = makeTake(source, variants[0]!).film
  const shots = f.shots.filter((s) => ['Reason', 'Paywall'].includes(s.id))
  const projects = Object.fromEntries(
    shots.map((s) => {
      const p = f.projects[s.project]!
      const svg = artwork(p)
        .replace(/<path d="M16 19Q30[^>]*><\/path>/, '<g id="nose-ink">$&</g>')
        .replace(
          /<path d="M-13 12Q-36[^>]*><\/path>/,
          '<g id="oz-nose-ink">$&</g>',
        )
      replaceArt(p, svg)
      return [s.project, p]
    }),
  )
  return {
    source: parseFilm({ ...f, shots, projects, audio: undefined }),
    recipe: JSON.parse(readFileSync(new URL('faces.json', fixtures), 'utf8')),
  }
}
