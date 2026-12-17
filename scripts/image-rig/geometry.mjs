import { registerHooks } from 'node:module'
import { z } from 'zod'

// Load only SVG-Agent's deterministic compiler and trace modules. Node strips types,
// but the project's bundler-style relative imports need explicit file extensions.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('.') && !/\.\w+$/.test(specifier))
      return next(specifier + '.ts', context)
    return next(specifier, context)
  },
})
const { vectorizeParts, vtracerTracer, layeredTracer, signedArea, traceContours, simplifyClosed } = await import('../../src/vectorize/index.ts')
const { compileToSvg } = await import('../../src/compile/resolve.ts')
hooks.deregister()

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const coord = z.number().int().nonnegative()
const point = z.tuple([coord, coord])
const part = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  box: z.tuple([coord, coord, coord.positive(), coord.positive()]),
  mode: z.enum(['keep', 'simplify', 'redraw']).default('keep'),
  minArea: coord.max(65536).optional(),
  paint: z.array(z.object({ fill: color, points: z.array(point).min(3).max(512) }).strict()).max(32).default([]),
}).strict()

export function readPlan(value, width, height, hash) {
  const plan = z.object({
    source: z.string().regex(/^[0-9a-f]{64}$/).optional(),
    background: color.optional(), tolerance: coord.max(128).default(32),
    minArea: coord.max(65536).default(225),
    parts: z.array(part).max(64).default([]),
  }).strict().parse(value)
  if (plan.source && plan.source !== hash) throw new Error('Plan belongs to another image')
  const seen = new Set()
  for (const { id, box: [x, y, w, h], mode, paint } of plan.parts) {
    if (seen.has(id) || x + w > width || y + h > height) throw new Error('Invalid region ' + id)
    seen.add(id)
    if ((mode === 'redraw') !== Boolean(paint.length)) throw new Error('Redraw needs local paint for ' + id)
    for (const { points } of paint) {
      if (points.some(([i,j]) => i < x || j < y || i > x+w || j > y+h))
        throw new Error('Redraw outside ' + id)
    }
  }
  return { ...plan, source: hash }
}

export function getLayers(cutout, backend, minRegionPx) {
  const options = backend === 'vtracer' ? { minRegionPx } :
    { minRegionPx, colors: 12, simplifyTol: 1, alphaThreshold: 0.5 }
  try {
    return { options, layers: (backend === 'vtracer' ? vtracerTracer : layeredTracer)(cutout, options) }
  } catch (error) {
    if (error.name === 'MissingVtracerError') throw new Error(error.message + ' Retry explicitly with --backend reference.')
    throw error
  }
}

// A whole layer is the smallest removable unit. Never drop a hole independently.
// Retain long strokes even when their ink area is below the speckle threshold.
export function reduceLayers(layers, plan) {
  const removed = []
  const kept = layers.filter(({ contours, fill }, index) => {
    if (contours.length !== 1) return true
    const loop = contours[0]
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity
    for (const { x, y } of loop) {
      l = Math.min(l, x); r = Math.max(r, x)
      t = Math.min(t, y); b = Math.max(b, y)
    }
    const hits = plan.parts.filter(({ box: [x,y,w,h] }) => r > x && b > y && l < x+w && t < y+h)
    if (hits.some(p => p.mode !== 'simplify')) return true
    const limit = hits.length ? Math.min(...hits.map(p => p.minArea ?? plan.minArea)) : plan.minArea
    const area = Math.abs(signedArea(loop))
    if (area >= limit || Math.max(r-l, b-t) >= 2 * Math.sqrt(limit)) return true
    removed.push({ index, fill, box: [l,t,r-l,b-t], area })
    return false
  })
  for (const { paint } of plan.parts) {
    for (const { fill, points } of paint)
      kept.push({ fill, contours: [points.map(([x,y]) => ({ x,y }))], manual: true })
  }
  return { layers: kept, removed }
}

export function compile(layers, cutout, name) {
  const doc = vectorizeParts([{ name, cutout, drawOrder: 0 }], { smooth: true }, () => layers)
  const paths = doc.root.children[0].children
  // Author corrections use straight edges so the ink stays inside the approved box.
  for (const [i, layer] of layers.entries()) {
    if (layer.manual) {
      const [path] = vectorizeParts([{ name, cutout, drawOrder: 0 }], { smooth: false }, () => [layer]).root.children[0].children
      paths[i] = path
    }
  }
  const { svg, warnings } = compileToSvg(doc)
  return { svg, warnings, paths: paths.length, commands: paths.reduce((n,p) => n + p.commands.length, 0) }
}

// Use the same contour implementation as the reference tracer for editable masks.
export { traceContours, simplifyClosed }
