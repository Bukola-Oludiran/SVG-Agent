import { z } from 'zod'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import type { Element } from '@xmldom/xmldom'
import { inspectSvg, shapes } from '../project/artwork'
import { hex6, mixHex, surfaces, surfaceGradient } from '../ir/lighting'
import { parseFilm, type FilmProject } from './core'

const unit = z.number().finite().min(0).max(1),
  id = z.string().min(1)
const hex = z
  .string()
  .regex(/^#[a-fA-F0-9]{6}$/)
  .transform(hex6)
const palette = z.record(hex, hex)
const material = z
  .object({ role: z.enum(surfaces), base: hex, highlight: hex.optional() })
  .strict()
const gradient = z.union([
  material,
  z
    .object({ colors: z.array(hex).min(2), glow: z.boolean().default(false) })
    .strict(),
])
const override = z
  .object({
    target: id,
    depth: z.number().finite().positive().optional(),
    palette: palette.optional(),
    fill: hex.optional(),
    stroke: hex.optional(),
    surface: material.optional(),
    emission: unit.optional(),
    angleDeg: z.number().finite().optional(),
  })
  .strict()
export const lightingSchema = z
  .object({
    version: z.literal(1),
    project: id,
    amount: unit.default(1),
    axis: z.enum(['up', 'down']).default('down'),
    light: z
      .object({
        angleDeg: z.number().finite(),
        intensity: unit,
        elevation: z.number().finite().min(0).max(90),
        color: hex,
      })
      .strict(),
    ambient: z
      .object({
        shadow: hex,
        mid: hex,
        highlight: hex,
        haze: hex,
        density: unit,
      })
      .strict(),
    palette: palette.default({}),
    gradients: z.record(id, gradient).default({}),
    overrides: z.array(override).default([]),
    locked: z.array(id).default([]),
    lockedColors: z.array(hex).default([]),
    emission: unit.default(1),
    rim: unit.default(1),
    detail: z.enum(['full', 'flat']).default('full'),
  })
  .strict()
export type LightingPlan = z.infer<typeof lightingSchema>
type Style = Partial<LightingPlan['overrides'][number]>
const digest = (value: unknown) =>
  bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(value))))
const children = (el: Element) =>
  Array.from(el.childNodes).filter((n) => n.nodeType === 1) as Element[]
const paintServer = /^url\(#([^\s()]+)\)$/
const solid = /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i
const isGradient = (el?: Element) =>
  el?.localName === 'linearGradient' || el?.localName === 'radialGradient'

function fraction(raw: string | null, fallback: number) {
  if (raw === null) return fallback
  const n = raw.endsWith('%') ? Number(raw.slice(0, -1)) / 100 : Number(raw)
  if (!Number.isFinite(n))
    throw Error('Use numeric or percentage gradient coordinates')
  return n
}
function sample(stops: { offset: number; color: string }[], t: number) {
  if (t <= stops[0]!.offset) return stops[0]!.color
  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1]!,
      next = stops[i]!
    if (t <= next.offset)
      return mixHex(
        prev.color,
        next.color,
        (t - prev.offset) / (next.offset - prev.offset),
      )
  }
  return stops.at(-1)!.color
}

// Hash ordered drawing nodes separately from paint servers. Include the
// transform hierarchy, path data and nonpaint attributes even on anonymous art.
export function lightingHashes(film: FilmProject, project: string) {
  const p = film.projects[project]
  if (!p || p.asset.kind !== 'svg') throw Error('Select an SVG project')
  const { root } = inspectSvg(p.asset.source)
  const geometry: unknown[] = [],
    bindings: unknown[] = []
  function walk(el: Element, parent: number) {
    if (isGradient(el) || el.localName === 'stop') return
    // A previously flat drawing may need its first paint server.
    if (el.localName === 'defs') {
      for (const child of children(el)) walk(child, parent)
      return
    }
    const index = geometry.length
    const attrs = Array.from(el.attributes)
      .filter(
        (a) => !['id', 'fill', 'stroke', 'data-lit-project'].includes(a.name),
      )
      .map((a) => [a.name, a.value])
      .sort()
    geometry.push([parent, el.tagName, attrs])
    if (el.hasAttribute('id')) bindings.push([index, el.getAttribute('id')])
    for (const child of children(el)) walk(child, index)
  }
  walk(root, -1)
  return {
    geometry: digest(geometry),
    bindings: digest([bindings, p.asset.anchors, p.asset.pathRig]),
    motion: digest([film.width, film.height, film.fps, film.shots, p.motion]),
  }
}

export function relightFilm(input: unknown, settings: unknown) {
  const film = parseFilm(input),
    plan = lightingSchema.parse(settings)
  const p = film.projects[plan.project]
  if (
    !Object.hasOwn(film.projects, plan.project) ||
    !p ||
    p.asset.kind !== 'svg'
  )
    throw Error('Select an SVG project')
  const before = lightingHashes(film, plan.project)
  const art = inspectSvg(p.asset.source),
    { root, byId } = art
  if (root.hasAttribute('data-lit-project'))
    throw Error('Already lit. Start from the source film.')
  const overrides = new Map(plan.overrides.map((o) => [o.target, o]))
  if (overrides.size !== plan.overrides.length)
    throw Error('Duplicate lighting override')
  const locked = new Set(plan.locked),
    colors = new Set(plan.lockedColors)
  for (const target of [...overrides.keys(), ...locked]) {
    const el = byId.get(target)
    if (!el || !['g', 'svg', 'line', ...shapes].includes(el.tagName))
      throw Error('Unknown lighting target ' + target)
    if (overrides.has(target) && locked.has(target))
      throw Error('Cannot override locked target ' + target)
  }
  for (const [name, g] of Object.entries(plan.gradients)) {
    const el = byId.get(name)
    if (!isGradient(el)) throw Error('Missing gradient ' + name)
    if ('colors' in g && children(el!).length !== g.colors.length)
      throw Error('Mismatched stop count on ' + name)
  }
  const { ambient, amount } = plan
  const defs = root.getElementsByTagName('defs').item(0)
  const generated = new Map<string, string>()
  const servers: Element[] = []
  let changed = 0,
    protectedPaint = 0,
    emissive = 0
  const unsupported = new Set<string>()
  const ambientMix = (base: string) => {
    const v = parseInt(base.slice(1), 16)
    const y =
      ((v >> 16) * 0.2126 + ((v >> 8) & 255) * 0.7152 + (v & 255) * 0.0722) /
      255
    return y <= 0.5
      ? mixHex(ambient.shadow, ambient.mid, y * 2)
      : mixHex(ambient.mid, ambient.highlight, y * 2 - 1)
  }
  const haze = (color: string, style: Style) =>
    mixHex(
      color,
      ambient.haze,
      ambient.density * Math.max(0, 1 - 1 / (style.depth ?? 1)),
    )
  function recolor(base: string, style: Style) {
    return haze(
      style.palette?.[base] ?? plan.palette[base] ?? ambientMix(base),
      style,
    )
  }
  function makeServer(key: string, create: (name: string) => Element) {
    const old = generated.get(key)
    if (old) return old
    let name = 'lighting-' + (generated.size + 1)
    while (byId.has(name)) name += '-copy'
    const server = create(name)
    servers.push(server)
    const url = 'url(#' + name + ')'
    generated.set(key, url)
    return url
  }
  const create = (name: string) =>
    root.ownerDocument!.createElementNS(root.namespaceURI, name)
  const addStop = (el: Element, offset: number, color: string) => {
    const stop = create('stop')
    stop.setAttribute('offset', String(offset))
    stop.setAttribute('stop-color', color)
    el.appendChild(stop)
  }
  function shadeSurface(
    mat: z.infer<typeof material>,
    style: Style,
    base: string,
    source?: Element,
  ) {
    const angle = style.angleDeg ?? plan.light.angleDeg
    const gradient = surfaceGradient(
      '',
      mat.role,
      mat.base,
      { ...plan.light, angleDeg: plan.axis === 'up' ? angle : -angle },
      mat.highlight ?? plan.light.color,
      plan.rim,
    )
    if (plan.detail === 'flat' && (!source || amount === 1))
      return mixHex(base, haze(mat.base, style), amount)
    return makeServer(
      JSON.stringify([
        mat,
        angle,
        style.depth,
        base,
        source?.getAttribute('id'),
      ]),
      (name) => {
        const el = create('linearGradient')
        el.setAttribute('id', name)
        const a = [
          gradient.from.x,
          gradient.from.y,
          gradient.to.x,
          gradient.to.y,
        ]
        const lit = gradient.stops.map((s) => {
          if (s.color.kind !== 'hex') throw Error('Expected surface color')
          return {
            offset: s.offset,
            color: haze(
              plan.detail === 'flat' ? mat.base : s.color.value,
              style,
            ),
          }
        })
        const coords = ['x1', 'y1', 'x2', 'y2']
        if (source && amount < 1) {
          const old = coords.map((k, i) =>
            fraction(source.getAttribute(k), i === 2 ? 1 : 0),
          )
          // Align opposite axes before blending. Reversing both endpoints and
          // stops represents the same target, without a zero-length midpoint.
          if (
            (old[2]! - old[0]!) * (a[2]! - a[0]!) +
              (old[3]! - old[1]!) * (a[3]! - a[1]!) <
            0
          ) {
            a.push(...a.splice(0, 2))
            lit.reverse().forEach((s) => (s.offset = 1 - s.offset))
          }
          coords.forEach(
            (_, i) => (a[i] = old[i]! + (a[i]! - old[i]!) * amount),
          )
          const stops = children(source).map((s) => ({
            offset: fraction(s.getAttribute('offset'), 0),
            color: s.getAttribute('stop-color')!,
          }))
          const offsets = new Set([...stops, ...lit].map((s) => s.offset))
          for (const t of [...offsets].sort((a, b) => a - b))
            addStop(el, t, mixHex(sample(stops, t), sample(lit, t), amount))
        } else
          for (const s of lit)
            addStop(el, s.offset, mixHex(base, s.color, amount))
        coords.forEach((k, i) =>
          el.setAttribute(k, String(Number(a[i]!.toFixed(10)))),
        )
        return el
      },
    )
  }
  function paint(
    value: string,
    attr: 'fill' | 'stroke',
    style: Style,
    pinned: boolean,
  ) {
    const ref = paintServer.exec(value)?.[1]
    if (pinned || (solid.test(value) && colors.has(hex6(value)))) {
      protectedPaint++
      return value
    }
    if (!amount || value === 'none') return value
    if (!ref) {
      if (!solid.test(value)) {
        unsupported.add(value)
        return value
      }
      const base = hex6(value)
      if (attr === 'fill' && style.surface)
        return shadeSurface(style.surface, style, base)
      return mixHex(base, style[attr] ?? recolor(base, style), amount)
    }
    const original = byId.get(ref)
    if (!original || !isGradient(original)) {
      unsupported.add(value)
      return value
    }
    const stops = children(original)
    const src = stops.map((s) => s.getAttribute('stop-color') ?? '')
    if (!src.length || !src.every((c) => solid.test(c))) {
      unsupported.add(value)
      return value
    }
    const rule = Object.hasOwn(plan.gradients, ref)
      ? plan.gradients[ref]
      : undefined
    const surface =
      attr === 'fill' && !style.fill
        ? (style.surface ?? (rule && 'role' in rule ? rule : undefined))
        : undefined
    const hasLockedStop = src.some((c) => colors.has(hex6(c)))
    if (hasLockedStop) protectedPaint++
    if (surface && !hasLockedStop) {
      if (
        original.localName !== 'linearGradient' ||
        original.hasAttribute('gradientTransform') ||
        original.getAttribute('gradientUnits') === 'userSpaceOnUse' ||
        stops.some((s) => fraction(s.getAttribute('stop-opacity'), 1) !== 1)
      )
        throw Error(
          'Use stop colors for radial, transformed or translucent gradient ' +
            ref,
        )
      return shadeSurface(surface, style, hex6(src[0]!), original)
    }
    const ramp = rule && 'colors' in rule ? rule : undefined
    const glow = style.emission ?? plan.emission
    if (ramp?.glow) emissive++
    const mapped = src.map((c, i) => {
      const base = hex6(c)
      if (colors.has(base)) return c
      const to =
        style[attr] ??
        (ramp ? haze(ramp.colors[i]!, style) : recolor(base, style))
      return mixHex(base, to, amount)
    })
    return makeServer(
      JSON.stringify([ref, mapped, ramp?.glow ? glow : null]),
      (name) => {
        const copy = original.cloneNode(true) as Element
        copy.setAttribute('id', name)
        children(copy).forEach((stop, i) => {
          stop.removeAttribute('id')
          stop.setAttribute('stop-color', mapped[i]!)
          if (ramp?.glow && !colors.has(hex6(src[i]!))) {
            const alpha = fraction(stop.getAttribute('stop-opacity'), 1)
            stop.setAttribute(
              'stop-opacity',
              String(alpha * (1 - amount + amount * glow)),
            )
          }
        })
        return copy
      },
    )
  }
  function visit(
    el: Element,
    style: Style,
    pinned: boolean,
    inherited: { fill?: string; stroke?: string },
  ) {
    if (
      ['defs', 'clipPath', 'mask', 'title', 'desc'].includes(el.tagName) ||
      isGradient(el)
    )
      return
    const id = el.getAttribute('id') ?? '',
      local = overrides.get(id)
    if (local?.fill && local.surface)
      throw Error('Choose a fill or a material on ' + id)
    const next = local
      ? { ...style, ...local, palette: { ...style.palette, ...local.palette } }
      : style
    if (local?.fill) delete next.surface
    if (local?.surface) delete next.fill
    const isLocked = pinned || locked.has(id)
    const attrs = { ...inherited }
    for (const attr of ['fill', 'stroke'] as const) {
      const value = el.getAttribute(attr) ?? inherited[attr]
      if (!value) continue
      attrs[attr] = value
      if (!shapes.has(el.tagName) && el.tagName !== 'line') continue
      const replacement = paint(value, attr, next, isLocked)
      if (replacement !== value) {
        el.setAttribute(attr, replacement)
        changed++
      }
    }
    for (const child of children(el)) visit(child, next, isLocked, attrs)
  }
  visit(root, {}, false, {})
  if (servers.length) {
    const host = defs ?? create('defs')
    if (!defs) root.insertBefore(host, root.firstChild)
    for (const el of servers) host.appendChild(el)
  }
  if (changed) {
    root.setAttribute('data-lit-project', '1')
    p.asset.source = art.serialize()
  }
  const after = lightingHashes(film, plan.project)
  if (JSON.stringify(before) !== JSON.stringify(after))
    throw Error('Lighting changed geometry, bindings or motion')
  return {
    film,
    plan,
    report: {
      before,
      after,
      changed,
      protectedPaint,
      emissive,
      generated: generated.size,
      unsupported: [...unsupported],
    },
  }
}
