import { sceneryParameters } from '../ir/scenery'
import { hashId, mulberry32 } from '../compile/prng'
import type { Color, Group, Shape, Vec2, PathCmd, Document } from '../ir/types'
import type {
  SceneryRecipe,
  SceneryOverride,
  SceneryParameters,
} from '../ir/scenery'

// The permanent names also give an exact node count before allocating shapes.
const parts = {
  MountainRange: ['slope', 'shade', 'snow', 'spurs', 'facet'],
  PineForest: ['trunk', 'crown', 'shade', 'tips'],
  CloudBank: ['body', 'shade', 'rim', 'wisp'],
} as const
const round = (n: number) => Number(n.toFixed(6))
const ink = (s: string): Color =>
  s.startsWith('#') ? { kind: 'hex', value: s } : { kind: 'ref', ref: s }
type Live = Group & { id: string; scenery: SceneryRecipe }
function live(g: Group): g is Live {
  return !!g.scenery && !!g.id
}

// Base-2 radical inverse spreads the first few items across the layer. The
// coordinates and random stream of slot i never depend on the layer's density.
function position(i: number) {
  let x = 0
  for (let bit = 0.5; i > 0; bit /= 2, i >>= 1) x += (i & 1) * bit
  return x
}

function generate(layer: Live, index: number): Group {
  const r = layer.scenery,
    id = layer.id + '-' + index
  const random = mulberry32(r.seed ^ hashId(id))
  const h = r.height * (0.49 + 0.51 * random())
  const w = r.width * r.spread * (0.73 + 0.27 * random())
  const half = w / 2
  const col = position(index)
  const cx = r.center.x + (r.width - w) * (col - 0.5)
  const bottom = r.center.y - r.height / 2
  const y0 = bottom + (r.type === 'CloudBank' ? (r.height - h) * random() : 0)
  const p = (x: number, y: number): Vec2 => ({
    x: round(cx + x * half),
    y: round(y0 + y * h),
  })
  const children: Shape[] = []
  function polygon(part: string, points: Vec2[], color?: string) {
    children.push({
      kind: 'polygon',
      id: id + '-' + part,
      points,
      ...(color ? { paint: { fill: ink(color) } } : {}),
    })
  }
  function curve(part: string, commands: PathCmd[], color?: string) {
    children.push({
      kind: 'path',
      id: id + '-' + part,
      commands,
      ...(color ? { paint: { fill: ink(color) } } : {}),
    })
  }
  const rough = r.roughness
  if (r.type === 'PineForest') {
    // One continuous, tapered silhouette with separate shadow and lit boughs.
    const lean = (random() - 0.5) * 0.34 * rough
    const top = p(lean, 1),
      crown = [top],
      shade = [top],
      tufts: PathCmd[] = []
    polygon('trunk', [p(-0.064, 0), top, p(0.064, 0)], r.shadow)
    for (const sign of [1, -1]) {
      const side: Vec2[] = []
      for (let i = 0; i < 9; i++) {
        const y = 0.91 - i * 0.096,
          size = (0.22 + 0.092 * i) * (0.98 - rough * random() * 0.25)
        const a = p(lean * y + sign * size * 0.39, y + 0.04),
          b = p(lean * y + sign * size * 0.91, y - 0.05)
        const c = p(lean * y + sign * size * 0.63, y - 0.034),
          d = p(lean * y + sign * size * 0.76, y - 0.07)
        side.push(a, b, c, d)
        if (sign === 1 && i % 2 === 0)
          tufts.push(
            { op: 'M', to: a },
            { op: 'L', to: b },
            { op: 'L', to: c },
            { op: 'L', to: p(lean * y + sign * size * 0.28, y + 0.005) },
            { op: 'Z' },
          )
      }
      if (sign === 1) crown.push(...side, p(0, 0.065))
      else {
        crown.push(...side.reverse())
        shade.push(
          p(-0.1, 0.45),
          p(0.15, 0.34),
          p(-0.08, 0.24),
          p(0.12, 0.13),
          p(0, 0.065),
          ...side,
        )
      }
    }
    polygon('crown', crown)
    polygon('shade', shade, r.shadow)
    curve('tips', tufts, r.light)
  } else if (r.type === 'MountainRange') {
    const peak = (random() - 0.5) * 0.5,
      top = p(peak, 1)
    const flank = (side: number) => {
      const row = [top]
      for (let i = 1; i < 16; i++) {
        const t = i / 16
        const v = Math.min(
          1,
          Math.max(0.02, t + (random() - 0.5) * 0.16 * rough),
        )
        row.push(
          p(peak + (side - peak) * v, 1 - t + (random() - 0.5) * rough * 0.112),
        )
      }
      return [...row, p(side, 0)]
    }
    const l = flank(-1),
      right = flank(1)
    polygon('slope', [...l].reverse().concat(right.slice(1)))
    polygon(
      'shade',
      [
        ...l,
        p(0.28, 0),
        p(peak + 0.14, 0.33),
        p(peak - 0.09, 0.5),
        p(peak + 0.05, 0.68),
        p(peak - 0.045, 0.82),
      ],
      r.shadow,
    )
    polygon(
      'snow',
      [
        ...l.slice(0, 4).reverse(),
        ...right.slice(1, 6),
        p(peak + 0.14, 0.81),
        p(peak + 0.15, 0.69),
        p(peak + 0.035, 0.83),
        p(peak - 0.08, 0.74),
        p(peak - 0.045, 0.875),
      ],
      r.light,
    )
    const spurs: PathCmd[] = []
    for (const i of [5, 8, 11]) {
      spurs.push(
        { op: 'M', to: right[i]! },
        { op: 'L', to: right[i + 1]! },
        { op: 'L', to: p(peak + (1 - peak) * (i / 16 - 0.11), 0.7 - i / 16) },
        { op: 'Z' },
      )
    }
    curve('spurs', spurs, r.light)
    polygon('facet', [l[5]!, l[7]!, p(peak - 0.12, 0.32), p(peak - 0.25, 0.55)])
  } else {
    const bump = 0.76 + 0.24 * rough * random()
    const crest: PathCmd[] = [
      { op: 'M', to: p(-1, 0.22) },
      { op: 'Q', c: p(-0.94, 0.34), to: p(-0.66, 0.34) },
      { op: 'C', c1: p(-0.64, 0.62), c2: p(-0.46, 0.78), to: p(-0.31, 0.63) },
      { op: 'C', c1: p(-0.26, bump), c2: p(0.04, 1), to: p(0.18, 0.62) },
      { op: 'Q', c: p(0.45, 0.8), to: p(0.55, 0.37) },
      { op: 'Q', c: p(0.76, 0.37), to: p(1, 0.22) },
    ]
    curve('body', [
      ...crest,
      { op: 'Q', c: p(0.03, 0.05), to: p(-1, 0.22) },
      { op: 'Z' },
    ])
    curve(
      'shade',
      [
        { op: 'M', to: p(-1, 0.22) },
        { op: 'Q', c: p(0, 0.22), to: p(1, 0.22) },
        { op: 'Q', c: p(0.03, 0.05), to: p(-1, 0.22) },
        { op: 'Z' },
      ],
      r.shadow,
    )
    curve(
      'rim',
      [
        ...crest,
        { op: 'Q', c: p(0.8, 0.27), to: p(0.52, 0.29) },
        { op: 'Q', c: p(0.42, 0.64), to: p(0.16, 0.5) },
        {
          op: 'C',
          c1: p(0.03, 0.92),
          c2: p(-0.23, bump - 0.08),
          to: p(-0.3, 0.55),
        },
        { op: 'C', c1: p(-0.5, 0.67), c2: p(-0.59, 0.49), to: p(-0.63, 0.28) },
        { op: 'Z' },
      ],
      r.light,
    )
    polygon(
      'wisp',
      [p(-0.86, 0.07), p(-0.35, 0.12), p(0.46, 0.08), p(-0.31, 0.045)],
      r.light,
    )
  }
  return { kind: 'group', id, paint: { fill: ink(r.base) }, children }
}

function overridden(group: Group, changes: Map<string, SceneryOverride>) {
  for (const item of [group, ...group.children]) {
    const change = changes.get(item.id!)
    if (change?.paint) item.paint = { ...item.paint, ...change.paint }
    if (change?.transform) item.transform = structuredClone(change.transform)
  }
  return group
}

function listLayers(doc: Document) {
  const layers: Live[] = []
  const names = new Set<string>()
  let duplicate: string | undefined
  function register(id?: string) {
    if (!id) return
    if (names.has(id)) duplicate = id
    names.add(id)
  }
  function visit(s: Shape, allowed: boolean) {
    register(s.id)
    if (s.kind === 'group' && s.scenery) {
      if (!allowed || !live(s) || !/^[A-Za-z_][\w.-]*$/.test(s.id))
        throw Error('Scenery needs a unique layer id inside Root or Group')
      layers.push(s)
    }
    if ('children' in s)
      for (const child of s.children)
        visit(child, allowed && s.kind === 'group' && !s.scenery)
    if ('child' in s) visit(s.child, false)
  }
  if (doc.root.scenery) throw Error('Place scenery inside Root')
  visit(doc.root, true)
  for (const def of doc.defs ?? []) {
    register(def.id)
    if ('shape' in def) visit(def.shape, false)
  }
  if (!layers.length) return layers
  if (duplicate) throw Error('Duplicate id ' + duplicate)
  // Check every budget before allocating the first piece of geometry.
  let total = 0
  for (const { scenery: r, id, children } of layers) {
    const { overrides, ...params } = r
    sceneryParameters.parse(params)
    const detached = new Set(children.map((c) => c.id))
    const size = parts[r.type].length + 1
    let count = 1 + size * r.density
    // Detached slots are real nodes, even outside the current density.
    function nodes(c: Shape): number {
      return (
        1 +
        ('children' in c
          ? c.children.reduce((n, child) => n + nodes(child), 0)
          : 'child' in c
            ? nodes(c.child)
            : 0)
      )
    }
    for (const c of children)
      count +=
        nodes(c) - (Number(c.id?.slice(id.length + 1)) <= r.density ? size : 0)
    if (count > r.maxElements)
      throw Error(
        id +
          ' requires ' +
          count +
          ' elements, above maxElements ' +
          r.maxElements,
      )
    total += count
    if (total > 12000)
      throw Error('Scenery exceeds the document limit of 12000 elements')
    for (const c of children)
      if (
        !c.id ||
        !c.id.startsWith(id + '-') ||
        !/^[1-9]\d*$/.test(c.id.slice(id.length + 1))
      )
        throw Error('Invalid detached instance in ' + id)
    const targets = new Set<string>()
    for (const o of overrides) {
      if (
        !Object.keys(o.paint ?? {}).length &&
        !Object.keys(o.transform ?? {}).length
      )
        throw Error('Override needs a paint or transform')
      if (targets.has(o.target)) throw Error('Duplicate override ' + o.target)
      targets.add(o.target)
    }
    for (let n = 1; n <= r.density; n++) {
      const instance = id + '-' + n
      if (detached.has(instance)) continue
      register(instance)
      for (const part of parts[r.type]) register(instance + '-' + part)
      if (duplicate) throw Error('Duplicate generated id ' + duplicate)
    }
  }
  return layers
}

export function validateScenery(doc: Document) {
  listLayers(doc)
}

function expanded(layer: Live, warnings: string[]) {
  const recipe = layer.scenery
  const changes = new Map(recipe.overrides.map((o) => [o.target, o]))
  const detached = new Map(layer.children.map((c) => [c.id!, c]))
  const children: Shape[] = []
  const active = new Set<string>()
  for (let i = 1; i <= recipe.density; i++) {
    const id = layer.id + '-' + i
    const manual = detached.get(id)
    if (manual) {
      children.push(manual)
      detached.delete(id)
      continue
    }
    const instance = overridden(generate(layer, i), changes)
    children.push(instance)
    for (const node of [instance, ...instance.children]) active.add(node.id!)
  }
  for (const target of changes.keys())
    if (!active.has(target))
      warnings.push('Orphaned scenery override: ' + target)
  const { scenery: _, ...base } = layer
  return { ...base, children: [...children, ...detached.values()] }
}

export function expandScenery(
  doc: Document,
  warnings: string[] = [],
): Document {
  const layers = listLayers(doc)
  if (!layers.length) return doc
  function walk(group: Group): Group {
    if (live(group)) return expanded(group, warnings)
    return {
      ...group,
      children: group.children.map((c) => (c.kind === 'group' ? walk(c) : c)),
    }
  }
  return { ...doc, root: walk(doc.root) }
}

export type SceneryAction =
  | {
      op: 'regenerate'
      layer: string
      params: Partial<Omit<SceneryParameters, 'type' | 'version'>>
    }
  | { op: 'detach'; layer: string; target: string }
  | { op: 'freeze'; layer: string }

// Operates on a cloned and validated document in applyPatch.
export function editScenery(doc: Document, action: SceneryAction) {
  const layer = listLayers(doc).find((g) => g.id === action.layer)
  if (!layer) throw Error('Unknown scenery layer ' + action.layer)
  if (action.op === 'regenerate') {
    for (const key of Object.keys(action.params)) {
      if (
        !Object.hasOwn(layer.scenery, key) ||
        ['version', 'type', 'overrides'].includes(key)
      )
        throw Error('Unknown or locked parameter ' + key)
    }
    Object.assign(layer.scenery, action.params)
    return
  }
  const warnings: string[] = []
  const group = expanded(layer, warnings)
  if (action.op === 'freeze') {
    if (warnings.length)
      throw Error('Resolve orphaned overrides before freezing')
    delete (layer as Group).scenery
    layer.children = group.children
    return
  }
  const item = group.children.find((s) => s.id === action.target)
  if (!item || layer.children.some((s) => s.id === action.target))
    throw Error('Expected an attached instance id')
  layer.children.push(item)
  const ids = new Set([
    item.id,
    ...('children' in item ? item.children.map((c) => c.id) : []),
  ])
  layer.scenery.overrides = layer.scenery.overrides.filter(
    (o) => !ids.has(o.target),
  )
}

export function overrideScenery(doc: Document, change: SceneryOverride) {
  for (const layer of listLayers(doc)) {
    if (!change.target.startsWith(layer.id + '-')) continue
    const [slot, part, ...rest] = change.target
      .slice(layer.id.length + 1)
      .split('-')
    if (
      !slot ||
      !/^[1-9]\d*$/.test(slot) ||
      Number(slot) > layer.scenery.density ||
      rest.length
    )
      continue
    if (
      part !== undefined &&
      !parts[layer.scenery.type].some((name) => name === part)
    )
      continue
    if (layer.children.some((child) => child.id === layer.id + '-' + slot))
      continue
    const overrides = layer.scenery.overrides
    const entry = overrides.find((o) => o.target === change.target) ?? {
      target: change.target,
    }
    if (change.paint) entry.paint = { ...entry.paint, ...change.paint }
    if (change.transform) entry.transform = change.transform
    if (!overrides.includes(entry)) overrides.push(entry)
    return true
  }
  return false
}
