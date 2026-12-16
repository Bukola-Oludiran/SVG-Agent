import { parseFilm, evaluateFilm } from '../../src/film/core'
import { emptyMotion } from '../../src/motion/core'
import { fps, frames, type LiftFrame } from '../../src/characters/weight'
import { dockScene, sky } from './dock'

// Each drawing is a single exposure. Keep scenery and gradients off the exposure sheet.
export function weightFilm(poses: LiftFrame[]) {
  const label = (n: number) => 'dock-' + n
  const drawings = poses.map((p) => {
    const svg = dockScene(p)
    return `<g id="${label(p.frame)}">${svg.slice(svg.indexOf(sky) + sky.length, -6)}</g>`
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="540" viewBox="0 0 840 540" stroke-linecap="round" stroke-linejoin="round">${sky}${drawings.join('')}</svg>`
  const visibility = poses.flatMap(({ frame }) => {
    const target = label(frame)
    const keys = [{ frame: 0, target, visible: frame === 0 }]
    if (frame) keys.push({ frame, target, visible: true })
    if (frame + 1 < frames)
      keys.push({ frame: frame + 1, target, visible: false })
    return keys
  })
  const film = parseFilm({
    version: 1,
    id: 'weight',
    title: 'Last ferry',
    width: 840,
    height: 540,
    background: '#21192f',
    fps,
    projects: {
      quay: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: { ...emptyMotion(), previewDuration: frames / fps },
      },
    },
    shots: [
      {
        id: 'exchange',
        project: 'quay',
        durationFrames: frames,
        camera: [{ frame: 0, x: 420, y: 270, scale: 1 }],
        visibility,
      },
    ],
  })
  for (let i = 0; i < frames; i++) {
    const state = evaluateFilm(film, i)
    if (
      !state.visibility[label(i)] ||
      Object.values(state.visibility).filter(Boolean).length !== 1
    )
      throw Error('Invalid exposure at ' + i)
  }
  return film
}
