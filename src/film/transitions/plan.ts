import { z } from 'zod'
import { easing } from '../../motion/core'
import { cameraAt, parseFilm, totalFrames, type FilmProject } from '../core'
import {
  frameSample,
  prepareSound,
  resolveCues,
  type MixTiming,
} from '../audio'

const id = z.string().trim().min(1).max(128)
const frame = z.number().int().min(0).max(10000000)
const number = z.number().finite().min(-16).max(16)
const pair = z.tuple([number, number])
const curve = z.tuple([number, number, number, number, number, number])
const mask = z
  .object({
    from: pair,
    to: pair,
    contours: z
      .array(
        z
          .array(z.union([pair, curve]))
          .min(3)
          .max(512)
          .refine(
            (path) => path[0]!.length === 2,
            'Start a mask contour with a point',
          ),
      )
      .min(1)
      .max(32),
  })
  .strict()
const transition = z
  .object({
    outgoing: id,
    incoming: id,
    kind: z.enum(['match', 'dissolve', 'mask']),
    timing: z.enum(['overlap', 'fixed']),
    frames: frame.max(3600),
    handles: z.object({ tail: frame, head: frame }).strict(),
    ease: z.enum(['linear', 'sine.inOut', 'power2.inOut']),
    mask: mask.optional(),
    weather: z.enum(['carry', 'cut']),
    ownership: z.enum(['outgoing', 'incoming', 'midpoint']),
    audio: z.discriminatedUnion('mode', [
      z.object({ mode: z.literal('carry') }).strict(),
      z.object({ mode: z.literal('crossfade'), out: id, in: id }).strict(),
    ]),
    protectedCues: z.array(id).max(1024),
    fallback: z.enum(['reviewed-cut', 'reject']),
  })
  .strict()
export const transitionSchema = z
  .object({
    version: z.literal(1),
    compiler: z.literal('two-shot-1'),
    film: id,
    transitions: z.array(transition).min(1).max(512),
  })
  .strict()
export type Transition = z.infer<typeof transition>
export type TransitionPlan = z.infer<typeof transitionSchema>
export type Window = Transition & {
  index: number
  start: number
  end: number
  cut: number
}
export function maskPath(
  asset: NonNullable<Transition['mask']>,
  mix: number,
  width: number,
  height: number,
) {
  const dx = asset.from[0] + mix * (asset.to[0] - asset.from[0]),
    dy = asset.from[1] + mix * (asset.to[1] - asset.from[1])
  return asset.contours
    .map(
      (path) =>
        path
          .map(
            (p, i) =>
              (!i ? 'M' : p.length === 2 ? 'L' : 'C') +
              p
                .map(
                  (v, j) =>
                    +(
                      (v + (j % 2 ? dy : dx)) *
                      (j % 2 ? height : width)
                    ).toFixed(4),
                )
                .join(' '),
          )
          .join('') + 'Z',
    )
    .join('')
}
function audioTiming(
  film: FilmProject,
  windows: Window[],
  starts: number[],
  length: number,
) {
  const timing: MixTiming = {
    length,
    starts,
    ends: starts.map((s, i) => s + film.shots[i]!.durationFrames),
    fades: [],
  }
  const audio = film.audio
  if (!audio) {
    if (windows.some((w) => w.audio.mode !== 'carry' || w.protectedCues.length))
      throw Error('The plan requires film audio')
    return { timing, cues: [], clips: [] }
  }
  const sample = (f: number) => frameSample(f, audio.sampleRate, film.fps)
  const original = resolveCues(film, audio).cues
  for (const w of windows) {
    if (w.audio.mode === 'crossfade') {
      if (!w.frames || w.audio.in === w.audio.out)
        throw Error(
          'Crossfade requires two different clips and a positive overlap',
        )
      timing.fades.push({
        out: w.audio.out,
        in: w.audio.in,
        start: sample(w.start),
        end: sample(w.end),
      })
    }
  }
  const { cues, voices } = prepareSound(film, audio, timing)
  const locked = new Set(windows.flatMap((w) => w.protectedCues))
  for (const name of locked) {
    const old = original.find((c) => c.id === name),
      current = cues.find((c) => c.id === name)
    if (!old || !current || current.frame !== old.frame)
      throw Error('Missing or shifted protected cue ' + name)
    for (const v of voices.filter((v) => v.cue === name)) {
      if (timing.fades.some((f) => f.in === v.id || f.out === v.id))
        throw Error('Cannot fade protected cue ' + name)
      if (
        !v.mute &&
        voices.some(
          (other) =>
            !other.mute &&
            other !== v &&
            other.hash === v.hash &&
            other.start === v.start &&
            other.trim === v.trim,
        )
      )
        throw Error('Duplicate attack on ' + name)
    }
  }
  for (const fade of timing.fades) {
    for (const name of [fade.in, fade.out]) {
      const voice = voices.find((v) => v.id === name)
      if (
        !voice ||
        voice.mute ||
        !voice.gain ||
        voice.start > fade.start ||
        voice.start + voice.count < fade.end
      )
        throw Error('Clip must span crossfade: ' + name)
    }
  }
  return {
    timing,
    cues: cues.map((c) => ({
      ...c,
      sample: sample(c.frame),
      protected: locked.has(c.id),
    })),
    clips: voices.map((v) => ({
      id: v.id,
      start: v.start,
      end: v.start + v.count,
    })),
  }
}
export function compileTransitions(input: unknown, source: unknown) {
  const film = parseFilm(input),
    plan = transitionSchema.parse(source)
  if (film.id !== plan.film)
    throw Error('Transition plan belongs to a different film')
  const starts: number[] = [],
    windows: Window[] = [],
    weather: number[] = []
  // Keep the embedded source intact. A run of continuing shots has one
  // particle field, with birth windows extended on the edited clock.
  const layers = film.shots.map((s) => structuredClone(s.particles))
  let length = 0
  for (const [i, s] of film.shots.entries()) {
    const prev = film.shots[i - 1]
    const w = plan.transitions.find((t) => t.incoming === s.id)
    let begin = length,
      origin = i
    if (w) {
      if (!prev || prev.id !== w.outgoing)
        throw Error('Transitions require adjacent shots')
      const {
        frames: d,
        handles: { head, tail },
      } = w
      if (
        (w.kind === 'match' ? d !== 0 : d < 2) ||
        (w.kind === 'mask') !== !!w.mask
      )
        throw Error(
          'Match cuts use zero frames. Blends need at least two frames. Only wipes require a mask.',
        )
      if (w.timing === 'overlap') {
        if (head || tail) throw Error('Overlap uses existing shot frames only')
        if (d > Math.min(prev.durationFrames, s.durationFrames))
          throw Error('Transition exceeds shot')
        begin -= d
      } else {
        if (head + tail !== d)
          throw Error(
            'Fixed timing needs one source handle frame per overlap frame',
          )
        const after =
          film.projects[prev.project]!.motion.previewDuration * film.fps -
          prev.motionStartFrame -
          prev.durationFrames
        if (
          head > s.motionStartFrame ||
          (tail > Math.floor(after + 1e-6) && tail > 0)
        )
          throw Error('Missing source handles')
      }
      const start = begin - head,
        end = length + tail
      if (
        start < starts[i - 1]! ||
        end > begin + s.durationFrames ||
        start < (windows.at(-1)?.end ?? 0)
      )
        throw Error('Overlapping windows would require a third scene')
      const cut = start + Math.floor(d / 2)
      windows.push({ ...w, index: i, start, end, cut })
      if (w.weather === 'carry') {
        origin = weather[i - 1]!
        const a = layers[origin],
          b = s.particles
        if (!a && b) throw Error('No outgoing weather to carry')
        if (a) {
          if (a.fadeOut)
            throw Error('End the weather fade on the last shot in the run')
          const field = (plan: typeof a) =>
            JSON.stringify(
              plan.emitters.map((e) => ({ ...e, birth: e.birth[0] })),
            )
          if (b && field(a) !== field(b))
            throw Error(
              'Carry requires matching emitters or an empty incoming layer',
            )
          const offset = begin - starts[origin]!
          for (const e of a.emitters) {
            const until = offset + s.durationFrames + (a.frameOffset ?? 0)
            if (e.birth[1] < until && e.birth[1] - e.birth[0] < e.lifetime)
              throw Error('Short weather birth window needs explicit authoring')
            e.birth[1] = Math.max(e.birth[1], until)
          }
          if (b?.fadeOut)
            a.fadeOut = [offset + b.fadeOut[0], offset + b.fadeOut[1]]
        }
      }
    }
    starts.push(begin)
    weather.push(origin)

    length = begin + s.durationFrames
  }
  if (windows.length !== plan.transitions.length)
    throw Error('Unknown or duplicate transition boundary')
  const sound = audioTiming(film, windows, starts, length)
  const sheet = {
    version: 1,
    originalFrames: totalFrames(film),
    frames: length,
    fps: film.fps,
    shots: film.shots.map((s, i) => ({
      id: s.id,
      start: starts[i]!,
      end: starts[i]! + s.durationFrames,
    })),
    windows: windows.map(({ mask, ...w }) => ({
      ...w,
      maskContours: mask?.contours.length ?? 0,
    })),
    sampleRate: film.audio?.sampleRate,
    cues: sound.cues,
    clips: sound.clips,
    fades: sound.timing.fades,
  }
  return {
    film,
    plan,
    starts,
    windows,
    length,
    weather,
    layers,
    sheet,
    timing: sound.timing,
  }
}
export type Program = ReturnType<typeof compileTransitions>
export function evaluateTransition(program: Program, at: number, hard = false) {
  if (!Number.isFinite(at)) throw Error('Expected a finite frame')
  const { film, length, windows, starts, weather } = program
  const frame = Math.max(0, Math.min(length - 1, Math.floor(at)))
  const window = windows.find((w) => frame >= w.start && frame < w.end)
  let i = window?.index ?? starts.length - 1
  if (!window) while (starts[i]! > frame) i--
  const mix = window
    ? easing(window.ease, (frame - window.start) / (window.frames - 1))
    : 1
  function branch(index: number) {
    const s = film.shots[index]!,
      localFrame = frame - starts[index]!
    const visibility: Record<string, boolean> = {}
    for (const c of s.visibility)
      if (c.frame <= Math.max(0, localFrame)) visibility[c.target] = c.visible
    return {
      frame,
      localFrame,
      shotId: s.id,
      shotIndex: index,
      projectId: s.project,
      visibility,
      camera: cameraAt(
        s,
        Math.max(0, Math.min(localFrame, s.durationFrames - 1)),
      ),
      motionTime: (s.motionStartFrame + localFrame) / film.fps,
    }
  }
  const incoming = branch(i),
    outgoing = window ? branch(i - 1) : undefined
  const dominant = window && frame < window.cut ? outgoing! : incoming
  const owner =
    window?.ownership === 'outgoing'
      ? outgoing!
      : window?.ownership === 'incoming'
        ? incoming
        : dominant
  const branches = outgoing && !hard ? [outgoing, incoming] : [dominant]
  const origin = weather[dominant.shotIndex]!
  const camera = { ...dominant.camera }
  if (outgoing && window?.weather === 'carry' && !hard)
    for (const k of ['x', 'y', 'scale'] as const)
      camera[k] =
        outgoing.camera[k] + mix * (incoming.camera[k] - outgoing.camera[k])
  return {
    frame,
    window,
    mix,
    branches,
    owner: owner.shotId,
    weather: {
      index: origin,
      frame: Math.max(0, frame - starts[origin]!),
      camera,
    },
  }
}
