// Pilot art uses origin-pivot transforms on otherwise empty groups.
// Evaluate native Film v1 cameras and Motion v1 tracks once per frame.

import { evaluateFilm } from '../../src/film/core.ts'
import { compileMotion } from '../../src/motion/core.ts'
export function renderer(film) {
  const compiled = {}
  return (frame) => {
    const { projectId: id, motionTime, camera: c } = evaluateFilm(film, frame)
    const proj = film.projects[id]
    const motion = (compiled[id] ??= compileMotion(proj.motion))
    const pose = {}
    for (const { target, property, value } of motion.sample(motionTime))
      (pose[target] ??= {})[property] = value
    let svg = proj.asset.source.replace(
      /<g id="([^"]+)" data-motion-units="document">/g,
      (s, k) => {
        const {
          x = 0,
          y = 0,
          rotation = 0,
          opacity = 1,
          visible = 1,
          scaleX = 1,
          scaleY = 1,
        } = pose[k] ?? {}
        return `<g opacity="${visible * opacity}" transform="translate(${x} ${-y}) rotate(${rotation}) scale(${scaleX} ${scaleY})">`
      },
    )
    svg = svg
      .replace(
        '</defs>',
        `</defs><g transform="translate(640 360) scale(${c.scale}) translate(${-c.x} ${-c.y})">`,
      )
      .replace('</svg>', '</g></svg>')
    return svg
  }
}
