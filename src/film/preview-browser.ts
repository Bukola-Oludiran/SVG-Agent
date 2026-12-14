import { createFilm, type FilmController, type PreviewPose } from './player'
import type { FilmProject } from './core'
import type { PaintChange } from '../project/exchange'

let player: FilmController | undefined
let undoPaint: (() => void) | undefined
const stage = document.getElementById('stage')!
const current = () =>
  Array.from(stage.querySelectorAll('svg')).find(
    (s) => getComputedStyle(s).visibility === 'visible',
  )

export async function mount(film: FilmProject, particlePreview = false) {
  player?.destroy()
  undoPaint = undefined
  player = await createFilm(stage, film, {
    particleQuality: particlePreview ? 'preview' : 'final',
    observeVisibility: false,
    respectReducedMotion: false,
  })
}

export async function present({
  seconds,
  pose,
  ids,
}: {
  seconds: number
  pose?: PreviewPose & { paint: PaintChange | null }
  ids: string[] | null
}) {
  if (!player) throw Error('No preview loaded')
  let minX = stage.clientWidth,
    minY = stage.clientHeight,
    maxX = 0,
    maxY = 0
  let full = !ids
  const measure = () => {
    if (full || !ids) return
    const svg = current()
    if (!svg) {
      full = true
      return
    }
    for (const id of ids) {
      const el = svg.getElementById(id)
      if (!el) {
        full = true
        return
      }
      // Unknown effects and stroked extents invalidate the whole viewport.
      if (
        el.closest('[filter],[mask],[clip-path],[stroke]') ||
        el.querySelector('[stroke],[filter],[mask],[clip-path]')
      ) {
        full = true
        return
      }
      const r = el.getBoundingClientRect()
      minX = Math.min(minX, Math.floor(r.left) - 2)
      minY = Math.min(minY, Math.floor(r.top) - 2)
      maxX = Math.max(maxX, Math.ceil(r.right) + 2)
      maxY = Math.max(maxY, Math.ceil(r.bottom) + 2)
    }
  }
  measure()
  undoPaint?.()
  undoPaint = undefined
  await player.seek(seconds, pose)
  if (player.diagnostics.length) throw Error(JSON.stringify(player.diagnostics))
  if (pose?.paint) {
    const el = current()?.getElementById(pose.paint.target)
    const old = el?.getAttribute('fill')
    if (!el || !old) throw Error('Missing paint leaf')
    el.setAttribute('fill', pose.paint.fill)
    undoPaint = () => el.setAttribute('fill', old)
  }
  measure()
  // Chromium repaints the retained tree. Always capture the complete stage:
  // never composite cached antialiased edges onto a different background.
  return full || minX >= maxX || minY >= maxY
    ? null
    : {
        left: Math.max(0, minX),
        top: Math.max(0, minY),
        right: Math.min(stage.clientWidth, maxX),
        bottom: Math.min(stage.clientHeight, maxY),
      }
}
