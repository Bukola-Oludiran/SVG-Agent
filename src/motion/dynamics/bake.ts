import { DOMParser } from '@xmldom/xmldom'
import {
  compileMotion,
  parseProject,
  type Keyframe,
  type PropertyTrack,
  type StudioProject,
} from '../core'
import {
  dynamicsSchema,
  forceAt,
  hz,
  pinAt,
  tick,
  type DynamicsRecipe,
} from './recipe'
import { simulate, type Sample } from './solver'

const prefix = 'dynamics:'
const owned = (track: PropertyTrack) =>
  track.id === prefix + track.target + ':' + track.property
function bindings(project: StudioProject, r: DynamicsRecipe) {
  const asset = project.asset
  if (
    asset.kind !== 'svg' ||
    Math.abs(project.motion.previewDuration - r.duration) > 1e-8
  )
    throw Error('Expected an SVG project with matching duration')
  const doc = new DOMParser({
    onError: (_, m) => {
      throw Error(m)
    },
  }).parseFromString(asset.source, 'image/svg+xml')
  const elements = new Map<string, import('@xmldom/xmldom').Element>()
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    const id = el.getAttribute('id')
    if (!id) continue
    if (elements.has(id)) throw Error('Duplicate SVG ID ' + id)
    elements.set(id, el)
  }
  project.motion.tracks = project.motion.tracks.filter((t) => !owned(t))
  const busy = new Set(
    compileMotion(project.motion)
      .tracks.filter((t) => !['visible', 'opacity'].includes(t.property))
      .map((t) => t.target),
  )
  const targets = new Set([...r.chains, ...r.water].flatMap((c) => c.targets))
  for (const id of targets) {
    const el = elements.get(id)
    if (
      el?.localName !== 'g' ||
      el.getAttribute('data-motion-units') !== 'document'
    )
      throw Error('Expected a document-unit group for ' + id)
    if (busy.has(id)) throw Error('Motion conflict on ' + id)
    for (
      let parent = el.parentNode;
      parent && parent !== doc;
      parent = parent.parentNode
    ) {
      const name = (parent as typeof el).getAttribute('id') ?? ''
      if (targets.has(name) || busy.has(name))
        throw Error('Animated parent of ' + id)
    }
  }
  const tracks: PropertyTrack[] = []
  for (const c of r.chains)
    c.targets.forEach((target, j) => {
      const [x, y] = c.rest[j]!
      for (const property of ['x', 'y', 'rotation'] as const)
        tracks.push({
          id: prefix + target + ':' + property,
          target,
          property,
          steps: 0,
          pivot: { kind: 'point', space: 'document', x, y },
          keys: [],
        })
    })
  for (const w of r.water) {
    const properties: PropertyTrack['property'][] = w.reflection
      ? ['y', 'x', 'scaleX', 'opacity']
      : ['y']
    for (const target of w.targets)
      for (const property of properties)
        tracks.push({
          id: prefix + target + ':' + property,
          target,
          property,
          steps: 0,
          keys: [],
        })
  }
  return tracks
}

// Split at the largest interpolation error. Blocks cap both work and recursion.
function reduce(samples: Sample[], channel: number, tolerance: number) {
  const keys: Keyframe[] = []
  const value = (i: number) => samples[i]!.values[channel]!
  const add = (i: number) =>
    keys.push({ time: samples[i]!.frame / hz, value: value(i) })
  function split(a: number, b: number) {
    let worst = tolerance,
      mid = -1
    for (let j = a + 1; j < b; j++) {
      const error = Math.abs(
        value(j) - (value(a) + ((value(b) - value(a)) * (j - a)) / (b - a)),
      )
      if (error > worst) {
        worst = error
        mid = j
      }
    }
    if (mid !== -1) {
      split(a, mid)
      split(mid, b)
    } else add(a)
  }
  const end = samples.length - 1
  if (end) split(0, end)
  add(end)
  return keys
}
function layout({ gusts, impulses, chains, ...rest }: DynamicsRecipe) {
  return JSON.stringify({ ...rest, chains: chains.map(({ pins, ...c }) => c) })
}
function changed(a: DynamicsRecipe, b: DynamicsRecipe) {
  const wind =
    JSON.stringify([a.gusts, a.impulses]) !==
    JSON.stringify([b.gusts, b.impulses])
  const delays = new Set([...a.chains, ...a.water].map((c) => tick(c.lag)))
  const pins = a.chains.map(
    (c, i) => JSON.stringify(c.pins) !== JSON.stringify(b.chains[i]!.pins),
  )
  return (start: number, end: number) => {
    for (let t = start; t <= end; t++) {
      if (wind)
        for (const lag of delays) {
          const x = forceAt(a, t - lag),
            y = forceAt(b, t - lag)
          if (x.x !== y.x || x.y !== y.y || x.vx !== y.vx || x.vy !== y.vy)
            return true
        }
      for (let i = 0; i < pins.length; i++)
        if (pins[i]) {
          const x = pinAt(a.chains[i]!, t / hz),
            y = pinAt(b.chains[i]!, t / hz)
          if (x[0] !== y[0] || x[1] !== y[1]) return true
        }
    }
    return false
  }
}
type Block = Omit<ReturnType<typeof simulate>, 'samples'> & {
  keys: Keyframe[][]
}
export type DynamicsCache = { recipe: DynamicsRecipe; blocks: Block[] }
export function compileDynamics(
  input: StudioProject,
  source: unknown,
  previous?: DynamicsCache,
) {
  const started = performance.now()
  const recipe = dynamicsSchema.parse(source),
    project = parseProject(input)
  const tracks = bindings(project, recipe)
  const resets = new Set(recipe.resets.map((r) => tick(r.time)))
  const end = tick(recipe.duration)
  const starts = [
    ...new Set([
      ...resets,
      ...Array.from({ length: Math.ceil((end + 1) / 60) }, (_, i) => i * 60),
    ]),
  ].sort((a, b) => a - b)
  const blocks: Block[] = []
  const dirty =
    previous && layout(previous.recipe) === layout(recipe)
      ? changed(previous.recipe, recipe)
      : undefined
  let affected = false,
    solverMs = 0,
    computedTicks = 0,
    maxPinDrift = 0,
    maxLengthError = 0
  const intervals: { first: number; last: number }[] = []
  for (const [i, first] of starts.entries()) {
    const last = (starts[i + 1] ?? end + 1) - 1
    if (resets.has(first)) affected = false
    let block = previous?.blocks[i]
    if (!block || affected || !dirty || dirty(first, last)) {
      affected = true
      const start = performance.now()
      const { samples, ...stats } = simulate(
        recipe,
        first,
        last,
        blocks.at(-1)?.checkpoint,
      )
      solverMs += performance.now() - start
      computedTicks += samples.length
      const interval = intervals.at(-1)
      if (interval && interval.last + 1 === first) interval.last = last
      else intervals.push({ first, last })
      block = {
        ...stats,
        keys: tracks.map((t, j) => {
          const keys = reduce(
            samples,
            j,
            t.property === 'rotation' ? 0.01 : 0.005,
          )
          if (resets.has(last + 1)) keys.at(-1)!.ease = 'hold'
          return keys
        }),
      }
    }
    blocks.push(block)
    maxPinDrift = Math.max(maxPinDrift, block.maxPinDrift)
    maxLengthError = Math.max(maxLengthError, block.maxLengthError)
    tracks.forEach((t, j) => t.keys.push(...block.keys[j]!))
  }
  project.motion.tracks.push(...tracks)
  const result = parseProject(project)
  compileMotion(result.motion)
  return {
    project: result,
    recipe,
    cache: { recipe: structuredClone(recipe), blocks },
    report: {
      solverMs,
      totalMs: performance.now() - started,
      computedTicks,
      intervals,
      maxPinDrift,
      maxLengthError,
      rawKeys: (end + 1) * tracks.length,
      keys: tracks.reduce((sum, t) => sum + t.keys.length, 0),
    },
  }
}

export type DynamicsBake = ReturnType<typeof compileDynamics>
export function reviseDynamics(
  input: StudioProject,
  source: unknown,
  previous: DynamicsBake,
) {
  try {
    return {
      bake: compileDynamics(input, source, previous.cache),
      warning: null,
    }
  } catch (e) {
    const collision = e instanceof Error && e.message.includes('collisions')
    return {
      bake: previous,
      warning:
        'Kept the last bake. ' +
        (collision ? 'Unsupported collision. Use circles.' : String(e)),
    }
  }
}
