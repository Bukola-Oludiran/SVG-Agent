import { compileMotion } from './core'
import type {
  MotionAsset,
  MotionController,
  MotionOptions,
  PoseRenderer,
  Sample,
} from './types'
export function controlMotion(
  surface: Element,
  renderer: PoseRenderer,
  input: unknown,
  options: MotionOptions = {},
): MotionController {
  return controlPlayback(surface, renderer, compileMotion(input), options)
}

// Interactive clips and ordinary tracks share one visibility-aware clock.
export function controlPlayback(
  surface: Element,
  renderer: PoseRenderer,
  source: { sample(time: number): Sample[] },
  options: MotionOptions = {},
  reducedStill?: () => Sample[],
): MotionController {
  let compiled = source
  let time = 0,
    wanted = false,
    resting = true,
    visible = true,
    dead = false,
    frame = 0,
    previous: number | undefined
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const reduced = () => options.respectReducedMotion !== false && media.matches
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    previous = undefined
  }
  const render = () => {
    renderer.render(compiled.sample(time))
    options.onTime?.(time)
  }
  const tick = (now: number) => {
    frame = 0
    if (dead || !wanted || !visible || document.hidden || reduced()) {
      previous = undefined
      return
    }
    if (previous !== undefined) time = time + (now - previous) / 1000
    previous = now
    render()
    resume()
  }
  const resume = () => {
    if (!dead && wanted && visible && !document.hidden && !reduced() && !frame)
      frame = requestAnimationFrame(tick)
  }
  const showStill = () => {
    renderer.restore()
    if (reducedStill) renderer.render(reducedStill())
  }
  const onReduced = () => {
    stop()
    if (resting) renderer.restore()
    else if (reduced()) showStill()
    else {
      render()
      resume()
    }
  }
  media.addEventListener('change', onReduced)
  const observer =
    options.observeVisibility === false
      ? undefined
      : new IntersectionObserver((entries) => {
          visible = entries.at(-1)?.isIntersecting ?? true
          stop()
          resume()
        })
  observer?.observe(surface)
  const resize = new ResizeObserver(() => {
    if (!dead) {
      renderer.restore()
      renderer.resize?.()
      if (!resting && (!reduced() || !wanted)) render()
      else if (!resting && reducedStill) renderer.render(reducedStill())
    }
  })
  resize.observe(surface)
  const onHidden = () => {
    if (document.hidden) stop()
    else resume()
  }
  document.addEventListener('visibilitychange', onHidden)
  return {
    get diagnostics() {
      return renderer.diagnostics
    },
    get time() {
      return time
    },
    play() {
      if (dead) return
      wanted = true
      resting = false
      if (reduced()) showStill()
      else resume()
    },
    pause() {
      wanted = false
      stop()
    },
    preview(motion) {
      if (dead) return
      compiled = motion ? compileMotion(motion) : source
      if (!resting && (!wanted || !reduced())) render()
    },
    seek(seconds) {
      if (dead) return
      const pose = compiled.sample(seconds)
      time = seconds
      resting = false
      previous = undefined
      renderer.render(pose)
      options.onTime?.(time)
    },
    revert() {
      wanted = false
      stop()
      time = 0
      resting = true
      if (!dead) renderer.restore()
      options.onTime?.(0)
    },
    destroy() {
      if (dead) return
      wanted = false
      stop()
      dead = true
      observer?.disconnect()
      resize.disconnect()
      media.removeEventListener('change', onReduced)
      document.removeEventListener('visibilitychange', onHidden)
      renderer.destroy()
    },
  }
}
export async function createMotion(
  surface: SVGSVGElement | HTMLElement,
  asset: MotionAsset,
  spec: unknown,
  options: MotionOptions = {},
): Promise<MotionController> {
  compileMotion(spec) // Fail before mounting resources.
  if (asset.kind === 'svg') {
    const { svgRenderer } = await import('./svg-player')
    if (!(surface instanceof SVGSVGElement))
      throw new Error('SVG playback requires an SVG element')
    return controlMotion(
      surface,
      svgRenderer(surface, asset, options),
      spec,
      options,
    )
  }
  const { meshRenderer } = await import('./mesh-player')
  return controlMotion(
    surface,
    await meshRenderer(surface as HTMLElement, asset),
    spec,
    options,
  )
}
