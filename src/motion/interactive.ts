import { compileMotion, easing } from './core'
import { controlPlayback } from './player'
import { svgRenderer } from './svg-player'
import type { MotionSpec, Sample, SvgAsset } from './types'

export type MascotState = 'idle' | 'wave' | 'return' | 'still'
export interface MascotClips {
  idle: MotionSpec
  wave: MotionSpec
  /** Time in seconds when the authored wave starts settling. */
  returnAt: number
}

// Blend only corresponding channels. Mixing rotations about different pivots
// would move the wrist away from its authored joint.
export function mascotTimeline(clips: MascotClips) {
  const idle = compileMotion(clips.idle),
    wave = compileMotion(clips.wave)
  const duration = wave.spec.previewDuration
  const rest = idle.sample(0)
  const sameChannels = (pose: Sample[]) =>
    pose.length === rest.length &&
    pose.every((s, i) => {
      const r = rest[i]!
      return (
        s.target === r.target &&
        s.property === r.property &&
        JSON.stringify(s.pivot) === JSON.stringify(r.pivot)
      )
    })
  if (
    !Number.isFinite(clips.returnAt) ||
    clips.returnAt <= 0 ||
    clips.returnAt >= duration
  )
    throw Error('Return time must be inside the wave')
  for (const motion of [idle, wave]) {
    if (
      !rest.length ||
      motion.spec.presets.length ||
      motion.spec.sequences.length ||
      motion.tracks.some(
        (t) => t.delay || t.repeat || t.property !== 'rotation',
      ) ||
      !sameChannels(motion.sample(0))
    )
      throw Error('Use matching baked rotation tracks and pivots')
    const end = motion.sample(motion.spec.previewDuration)
    if (
      [motion.sample(0), end].some((pose) =>
        pose.some((s, i) => Math.abs(s.value - rest[i]!.value) > 1e-5),
      )
    )
      throw Error('Idle and wave must start and end at the same pose')
  }
  let state: MascotState = 'idle',
    start = 0,
    cancelPose: Sample[] | undefined
  let entry = rest
  function mix(a: Sample[], b: Sample[], t: number) {
    const f = easing('sine.inOut', Math.min(1, Math.max(0, t)))
    return b.map((s, i) => ({
      ...s,
      value: a[i]!.value * (1 - f) + s.value * f,
    }))
  }
  function sample(time: number): Sample[] {
    if (state === 'still') return rest
    let elapsed = time - start
    if (state !== 'idle') {
      const length = cancelPose ? 0.36 : duration
      if (elapsed >= length) {
        state = 'idle'
        start += length
        elapsed = time - start
        cancelPose = undefined
      } else if (cancelPose) return mix(cancelPose, rest, elapsed / length)
      else {
        if (elapsed >= clips.returnAt) state = 'return'
        const pose = wave.sample(elapsed)
        return elapsed < 0.18 ? mix(entry, pose, elapsed / 0.18) : pose
      }
    }
    return idle.sample(elapsed % idle.spec.previewDuration)
  }
  return {
    get state() {
      return state
    },
    sample,
    wave(time: number) {
      if (state !== 'idle') return false
      entry = sample(time)
      state = 'wave'
      start = time
      return true
    },
    cancel(time: number) {
      if (state !== 'wave') return false
      cancelPose = sample(time)
      start = time
      state = 'return'
      return true
    },
    still() {
      state = 'still'
      cancelPose = undefined
      return rest
    },
    resume(time: number) {
      if (state === 'still') {
        state = 'idle'
        start = time
      }
    },
  }
}

export function createMascot(
  svg: SVGSVGElement,
  asset: SvgAsset,
  clips: MascotClips,
  onState?: (state: MascotState) => void,
) {
  const timeline = mascotTimeline(clips)
  let last: MascotState | undefined,
    dead = false
  const notify = () => {
    if (last !== timeline.state) {
      last = timeline.state
      onState?.(last)
    }
  }
  const controller = controlPlayback(
    svg,
    svgRenderer(svg, asset),
    {
      sample(time) {
        timeline.resume(time)
        return timeline.sample(time)
      },
    },
    { onTime: notify },
    () => {
      const pose = timeline.still()
      notify()
      return pose
    },
  )
  controller.play()
  if (timeline.state !== 'still') controller.seek(0)
  return {
    get diagnostics() {
      return controller.diagnostics
    },
    get state() {
      return timeline.state
    },
    get time() {
      return controller.time
    },
    wave() {
      if (dead) return false
      const accepted = timeline.wave(controller.time)
      notify()
      return accepted
    },
    cancel() {
      if (dead) return false
      const accepted = timeline.cancel(controller.time)
      notify()
      return accepted
    },
    destroy() {
      dead = true
      controller.destroy()
    },
  }
}
