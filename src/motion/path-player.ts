import { compilePathRig, compilePathMotion } from './path-rig'
import { controlPlayback } from './player'
import type { MotionOptions, PoseRenderer } from './types'

export { compilePathRig } from './path-rig'
export type { PathRig } from './path-rig'
export interface PathOptions extends MotionOptions {
  experimentalPaths?: boolean
}

export function pathRenderer(
  host: HTMLElement,
  input: unknown,
  options: PathOptions = {},
): PoseRenderer {
  if (options.experimentalPaths !== true)
    throw Error('Enable experimentalPaths to mount the path renderer')
  return mount(host, compilePathRig(input), options)
}
function mount(
  host: HTMLElement,
  model: ReturnType<typeof compilePathRig>,
  options: PathOptions,
): PoseRenderer {
  const { width, height, paths } = model.rig
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', [0, 0, width, height].join(' '))
  svg.style.cssText = 'display:block;width:100%;height:100%'
  const elements = paths.map((path) => {
    const element = document.createElementNS(ns, 'path')
    element.id = (options.idPrefix ?? '') + path.id
    element.setAttribute('fill', path.fill ?? 'none')
    element.setAttribute('fill-rule', 'evenodd')
    element.setAttribute('stroke', path.stroke ?? 'none')
    element.setAttribute('stroke-width', String(path.strokeWidth ?? 0))
    element.setAttribute('stroke-linecap', 'round')
    element.setAttribute('stroke-linejoin', 'round')
    svg.append(element)
    return element
  })
  const diagnostics: PoseRenderer['diagnostics'] = []
  const rest = model.sample([])
  const show = (pose: typeof rest) =>
    pose.paths.forEach((p, index) => elements[index]!.setAttribute('d', p.d))
  show(rest)
  host.append(svg)
  return {
    diagnostics,
    render(samples) {
      const pose = model.sample(samples)
      for (const d of pose.diagnostics)
        if (
          !diagnostics.some(
            (existing) =>
              existing.target === d.target && existing.code === d.code,
          )
        )
          diagnostics.push(d)
      // A failed seek must never leave a history-dependent pose on screen.
      show(pose.diagnostics.length ? rest : pose)
    },
    restore() {
      show(rest)
    },
    destroy() {
      svg.remove()
    },
  }
}
export function createPathMotion(
  host: HTMLElement,
  rig: unknown,
  motion: unknown,
  options: PathOptions = {},
) {
  if (options.experimentalPaths !== true)
    throw Error('Enable experimentalPaths to mount the path renderer')
  const compiled = compilePathMotion(rig, motion)
  return controlPlayback(
    host,
    mount(host, compiled.model, options),
    compiled.motion,
    options,
  )
}
