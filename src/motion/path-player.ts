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
  if (model.rig.attachments?.length)
    throw Error('Supply the source SVG for attached artwork')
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

// Embedded rigs retain the original SVG hierarchy and paint. Only d and the
// attached bone groups change. Sibling curves share one local coordinate frame.
export function bindPaths(
  input: unknown,
  elements: Map<string, SVGGraphicsElement>,
  diagnostics: PoseRenderer['diagnostics'],
) {
  const model = compilePathRig(input)
  const bones = new Set(model.rig.bones.map((b) => b.id))
  for (const id of bones)
    if (elements.has(id)) throw Error('Bone shadows artwork ' + id)
  const requireNode = (id: string, tag: string) => {
    const node = elements.get(id)
    if (
      !node ||
      node.localName !== tag ||
      node.hasAttribute('transform') ||
      node.style.transform
    )
      throw Error('Missing or transformed ' + tag + ' ' + id)
    return node
  }
  const paths = model.rig.paths.map((p) => requireNode(p.id, 'path'))
  const groups = (model.rig.attachments ?? []).map((a) =>
    requireNode(a.id, 'g'),
  )
  const controlled = new Set(
    [...model.rig.paths, ...(model.rig.attachments ?? [])].map((e) => e.id),
  )
  for (const group of groups)
    if ([...paths, ...groups].some((el) => el !== group && group.contains(el)))
      throw Error('Nested path attachment ' + group.id)
  for (const { a, b, id } of model.rig.seams ?? []) {
    if (
      elements.get(a.path)!.parentElement !==
      elements.get(b.path)!.parentElement
    )
      throw Error('Different seam frames ' + id)
  }
  const rest = model.sample([])
  const show = (pose: typeof rest) => {
    pose.paths.forEach((path, i) => paths[i]!.setAttribute('d', path.d))
    pose.attachments.forEach(({ matrix }, i) =>
      groups[i]!.setAttribute('transform', 'matrix(' + matrix.join(' ') + ')'),
    )
  }
  return {
    restore() {
      rest.paths.forEach((path, i) => paths[i]!.setAttribute('d', path.d))
      groups.forEach((el) => el.removeAttribute('transform'))
    },
    render(samples: Parameters<PoseRenderer['render']>[0]) {
      const pose = model.sample(samples.filter((s) => bones.has(s.target)))
      for (const issue of pose.diagnostics) {
        if (
          !diagnostics.some(
            (d) => d.code === issue.code && d.target === issue.target,
          )
        )
          diagnostics.push({
            ...issue,
            message: issue.target + ': ' + issue.message,
          })
      }
      show(pose.diagnostics.length ? rest : pose)
      return samples.filter((s) => {
        if (
          controlled.has(s.target) &&
          !['opacity', 'visible'].includes(s.property)
        )
          throw Error('Animate the common parent of ' + s.target)
        return !bones.has(s.target)
      })
    },
  }
}
