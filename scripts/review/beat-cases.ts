import type { FilmProject } from '../../src/film/core'
import { bakeBeats, reviewBeats, beatSchema } from '../../src/film/beats'
export type Variant = {
  label: string
  sheet: unknown
  fault?: 'missing' | 'late' | 'wrong'
}
export function makeTake(
  source: FilmProject,
  variant: Variant,
  stepped = false,
  original = false,
) {
  const sheet = beatSchema.parse(variant.sheet)
  const film = original ? source : bakeBeats(source, sheet, stepped)
  if (!original && variant.fault) {
    const shot = film.shots.find((s) => s.id === 'Timeout')!
    const track = film.projects[shot.project]!.motion.tracks.find(
      (t) => t.id === 'otherChin-rotation',
    )!
    if (variant.fault === 'missing') track.keys.splice(2)
    if (variant.fault === 'late')
      for (const k of track.keys.slice(1)) k.time += 6 / film.fps
    if (variant.fault === 'wrong')
      sheet.holds.find((h) => h.id === 'silence')!.actor = 'Vee'
  }
  return { film, sheet, report: reviewBeats(film, sheet) }
}
