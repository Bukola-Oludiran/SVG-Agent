import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { fingerprint } from '../../src/film/continuity/schema'
import { mixSound } from '../../src/film/audio'
import { atomic } from '../../src/film/delivery/package'
import { toWav } from '../film-audio.mts'
import { resume } from '../delivery/resume.mts'
import { openRenderer } from '../delivery/render.mts'
import { encodeMovie } from '../delivery/movie.mts'

// Cut on shot boundaries so a jacket revision never invalidates the previous scene.
// Each project already contains the baked motion, camera, lights and masks.
export function checkpoints(film: FilmProject) {
  const { width, height, background, fps } = film
  let length = 0
  const projects = new Map(
    Object.entries(film.projects).map(([id, p]) => [id, fingerprint(p)]),
  )
  const chunks = film.shots.flatMap((shot) => {
    const offset = length
    length += shot.durationFrames
    const result = []
    for (let start = offset; start < length; start += 72) {
      const end = Math.min(length, start + 72)
      const source = fingerprint({
        version: 1,
        width,
        height,
        background,
        fps,
        offset,
        shot,
        project: projects.get(shot.project),
        start,
        end,
      })
      result.push({
        start,
        end,
        from: start,
        to: end,
        shots: [shot.id],
        source,
      })
    }
    return result
  })
  return { manifest: {}, film, length, revision: fingerprint(film), chunks }
}
export async function render(
  source: FilmProject,
  cache: string,
  out: string,
  stopAfter?: number,
) {
  if (existsSync(out)) throw Error('Choose a new movie directory')
  const film = parseFilm(source)
  const job = checkpoints(film)
  const renderer = await openRenderer(job)
  try {
    const state = await resume(job, cache, renderer, { workers: 2, stopAfter })
    const report = {
      revision: job.revision,
      complete: state.complete,
      metrics: state.metrics,
    }
    if (state.complete) {
      const mix = film.audio ? mixSound(film, film.audio) : undefined
      if (mix?.report.clipped) throw Error('Clipped program mix')
      await encodeMovie(
        job,
        cache,
        state.index.frames,
        out,
        mix ? { bytes: toWav(mix) } : undefined,
      )
      atomic(
        join(out, 'render.json'),
        JSON.stringify(
          {
            ...report,
            mix: mix?.report,
            joins: state.index.joins,
            frames: state.index.frames.map((f) => f.hash),
          },
          null,
          2,
        ),
      )
    }
    return report
  } finally {
    await renderer.close()
  }
}
