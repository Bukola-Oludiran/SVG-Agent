import { createFilm } from './player'
import { parseFilm } from './core'
import type { SubjectFrame } from './camera'

// Measure the actual renderer, including animated ancestors, visibility cues,
// path deformation, holds, motion offsets and previously projected planes.
export async function measureSubjects(
  input: unknown,
  shotId: string,
  targets: string[],
) {
  const film = parseFilm(input)
  const shot = film.shots.find((s) => s.id === shotId)
  if (!shot || film.projects[shot.project]?.asset.kind !== 'svg')
    throw Error('Select an SVG shot')
  film.shots = [shot]
  shot.camera = [{ frame: 0, x: film.width / 2, y: film.height / 2, scale: 1 }]
  const stage = document.createElement('div')
  stage.style.cssText =
    'position:fixed;top:0;left:0;pointer-events:none;opacity:0;width:' +
    film.width +
    'px;height:' +
    film.height +
    'px'
  document.body.append(stage)
  try {
    const player = await createFilm(stage, film, { observeVisibility: false })
    try {
      const svg = stage.querySelector('svg')!
      const elements = targets.map((id) => {
        const el = svg.getElementById(id)
        if (!el || el.closest('defs'))
          throw Error('Missing visible artwork for ' + id)
        return [id, el] as const
      })
      const frames: SubjectFrame[] = []
      for (let frame = 0; frame < shot.durationFrames; frame++) {
        if (frame) await player.seek(frame / film.fps)
        if (player.diagnostics.length)
          throw Error(player.diagnostics[0]!.message)
        const origin = stage.getBoundingClientRect()
        frames.push(
          Object.fromEntries(
            elements.map(([id, el]) => {
              const box = el.getBoundingClientRect()
              let visible = box.width > 0 && box.height > 0
              for (
                let n: Element | null = el;
                n && n !== stage;
                n = n.parentElement
              ) {
                const style = getComputedStyle(n)
                if (
                  style.display === 'none' ||
                  style.visibility === 'hidden' ||
                  Number(style.opacity) === 0
                )
                  visible = false
              }
              return [
                id,
                {
                  x: box.left - origin.left,
                  y: box.top - origin.top,
                  width: box.width,
                  height: box.height,
                  visible,
                },
              ]
            }),
          ),
        )
        if (frame % 24 === 23)
          await new Promise((resolve) => setTimeout(resolve, 0))
      }
      return frames
    } finally {
      player.destroy()
    }
  } finally {
    stage.remove()
  }
}
