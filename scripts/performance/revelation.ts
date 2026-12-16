import { parseFilm, type FilmProject } from '../../src/film/core'
import { sampleKeys } from '../../src/motion/core'
import { bakeOverlap, overlapPlan, rotation } from '../../src/motion/overlap'
import { arms } from './arms'

export function assemble(scene: unknown, svg: string) {
  const source = structuredClone(scene) as FilmProject
  const p = source.projects.outside!
  if (p.asset.kind !== 'svg' || p.source.kind !== 'svg')
    throw Error('Expected the outside drawing')
  p.asset.source = svg
  p.source.text = svg
  return parseFilm(source)
}
export function compose(source: FilmProject, recipe: unknown) {
  const plan = overlapPlan.parse(recipe)
  const { motionStartFrame: start, durationFrames } = source.shots[0]!
  const { fps } = source
  if (
    plan.frames !== durationFrames ||
    plan.fps !== fps ||
    plan.preRoll > start ||
    plan.parts.length !== arms.length
  )
    throw Error('Revelation clock or cast mismatch')
  const motion = source.projects.outside!.motion
  const driver = motion.tracks.find(
    (t) => t.target === 'armR0' && t.property === 'rotation',
  )!
  const runs = bakeOverlap(
    plan,
    new Map([
      [
        'reveal',
        (frame: number) => sampleKeys(driver.keys, (frame + start) / fps),
      ],
    ]),
  )
  // Refuse a driver or mirror edit that silently replaces the protected opening.
  for (const { name } of arms) {
    const run = runs.get(name)
    if (!run) throw Error('Missing part ' + name)
    const original = motion.tracks.find(
      (t) => t.target === name && t.property === 'rotation',
    )!
    for (let f = 0; f <= plan.release; f++) {
      if (
        Math.abs(run.base[f]! - sampleKeys(original.keys, (start + f) / fps)) >
        0.0001
      )
        throw Error('Changed reveal for ' + name)
    }
  }
  function variant(jointed: boolean, linked = false) {
    const film = structuredClone(source)
    const p = film.projects.outside!
    if (p.asset.kind !== 'svg' || p.source.kind !== 'svg')
      throw Error('Expected SVG')
    let svg = p.asset.source
    for (const { name, at } of arms) {
      const run = runs.get(name)
      if (!run) throw Error('Missing part ' + name)
      const t = p.motion.tracks.find(
        (t) => t.target === name && t.property === 'rotation',
      )!
      if (!linked) t.keys = rotation(name, run.base, fps, start, at(0, 0)).keys
      // A pivot can be attached even when the end of the painted ribbon is exposed.
      // Continue the same contour behind the head. Leave the curl and its stripe alone.
      const section = svg.match(
        new RegExp(
          '<g id="' + name + '"[^>]*>(<g transform="[^"]+">)(.*?)</g></g>',
        ),
      )
      if (!section) throw Error('Unrecognized arm ' + name)
      let draw = section[2]!
      if (name.endsWith('3'))
        draw = draw.replace(
          'Q48 -249 -55 -160Z',
          'Q48 -249 -55 -160Q-133 -92 -222 -64L-181 41Q-84 20 -6 -75Z',
        )
      const layer = (id: string, body: string) =>
        `<g id="${id}" data-motion-units="document">${body}</g>`
      const cut = (suffix: string) =>
        section[1] +
        '<g clip-path="url(#' +
        name +
        suffix +
        ')">' +
        draw +
        '</g></g>'
      let body = section[1] + draw + '</g>'
      if (jointed) {
        svg = svg.replace(
          '</defs>',
          `<clipPath id="${name}Root"><rect x="-300" y="-350" width="648" height="700"/></clipPath><clipPath id="${name}End"><rect x="329" y="-350" width="500" height="700"/></clipPath></defs>`,
        )
        body = cut('Root') + layer(name + 'Tip', cut('End'))
        p.motion.tracks.push(
          rotation(name + 'Tip', run.tip, fps, start, at(338, -26)),
        )
      }
      svg = svg.replace(section[0], layer(name, body))
    }
    p.asset.source = svg
    p.source.text = svg
    return parseFilm(film)
  }
  const films = [variant(false, true), variant(false), variant(true)]
  return { plan, films, runs }
}
