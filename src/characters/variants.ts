import { z } from 'zod'
import { digest, inspectSvg } from '../project/exchange'
import { emptyMotion, parseProject } from '../motion/core'
import { mascotTimeline } from '../motion/interactive'
import { recipeSchema, retargetAction } from './actions'

const name = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/)
const key = name.refine(
  (v) => !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(v),
  'Reserved output name',
)
const file = z.string().regex(/^[a-zA-Z0-9_-]+\.(json|svg)$/)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const positive = z.number().finite().positive()
export const templateSchema = z
  .object({
    version: z.literal(1),
    artwork: file,
    character: file,
    idle: file,
    wave: file,
    returnFrame: z.number().int().positive(),
    text: z
      .object({
        id: name,
        x: z.number().finite(),
        y: z.number().finite(),
        width: positive,
        height: positive,
        size: positive,
        fill: color,
        font: z.string().regex(/^[A-Za-z][A-Za-z0-9 -]{0,63}$/),
      })
      .strict(),
    palettes: z.record(name, z.record(name, color)),
    product: z
      .object({
        target: name,
        paths: z.record(
          name,
          z
            .string()
            .max(4096)
            .regex(/^[Mm][MmZzLlHhVvCcSsQqTtAa0-9., +\-]+$/),
        ),
      })
      .strict(),
  })
  .strict()
export const batchSchema = z
  .object({
    version: z.literal(1),
    items: z.array(z.unknown()).min(1).max(1000),
  })
  .strict()
export const itemSchema = z
  .object({
    id: key,
    text: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[ -~]+$/, 'Use printable ASCII for this text slot'),
    palette: name,
    product: name,
  })
  .strict()
type Template = z.infer<typeof templateSchema>
export type VariantItem = z.infer<typeof itemSchema>

export function prepareVariants(
  template: Template,
  svg: string,
  character: unknown,
  idle: unknown,
  wave: unknown,
) {
  const view = inspectSvg(svg)
  const rest = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: emptyMotion(),
  })
  function bake(recipe: unknown) {
    const result = retargetAction(rest, character, recipe)
    return {
      ...result.project.motion,
      previewDuration: result.report.frames / result.action.fps,
    }
  }
  const clips = {
    idle: bake(idle),
    wave: bake(wave),
    returnAt: template.returnFrame / recipeSchema.parse(wave).fps,
  }
  mascotTimeline(clips)
  const { text, product, palettes } = template
  const part = view.byId.get(product.target)
  if (part?.localName !== 'path' || !part.hasAttribute('d'))
    throw Error('Expected a product path')
  if (view.byId.has(text.id)) throw Error('Caption ID already exists')
  const fills = new Map<string, string>()
  for (const palette of Object.values(palettes)) {
    for (const id of Object.keys(palette)) {
      if (!view.bindings.find((b) => b.id === id)?.editable)
        throw Error('Expected a solid fill on ' + id)
      fills.set(id, view.byId.get(id)!.getAttribute('fill')!)
    }
  }
  const original = part.getAttribute('d')!
  const protectedLayers = digest(view.serialize())
  const timing = digest(JSON.stringify(clips))
  const doc = part.ownerDocument!
  const label = doc.createElementNS('http://www.w3.org/2000/svg', 'text')
  const attributes = {
    id: text.id,
    x: text.x,
    y: text.y,
    'text-anchor': 'middle',
    fill: text.fill,
    'font-size': text.size,
    'font-family': text.font,
    'font-weight': 700,
  }
  for (const [attr, value] of Object.entries(attributes))
    label.setAttribute(attr, String(value))

  function make(item: VariantItem) {
    if (!Object.hasOwn(palettes, item.palette))
      throw Error('Unknown palette ' + item.palette)
    if (!Object.hasOwn(product.paths, item.product))
      throw Error('Unknown product ' + item.product)
    // Mutate only declared attributes and a new text node. Restore the
    // approved tree even if serialization fails, before processing another row.
    try {
      for (const [id, fill] of Object.entries(palettes[item.palette]!))
        view.byId.get(id)!.setAttribute('fill', fill)
      part!.setAttribute('d', product.paths[item.product]!)
      label.textContent = item.text
      doc.documentElement!.appendChild(label)
      const source = view.serialize()
      return { id: item.id, source }
    } finally {
      if (label.parentNode) label.parentNode.removeChild(label)
      for (const [id, fill] of fills)
        view.byId.get(id)!.setAttribute('fill', fill)
      part!.setAttribute('d', original)
      if (digest(view.serialize()) !== protectedLayers)
        throw Error('Protected layers changed')
    }
  }
  return { clips, make, protectedLayers, timing }
}
