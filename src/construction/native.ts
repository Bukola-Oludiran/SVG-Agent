import { expandRecipe, fromExample } from './recipe'
import { z } from 'zod'
import { type Drawing } from '../illustration/art'
import { constructDrawing, constructionSchema, type ConstructionPlan } from './index'

/** A compact MoonXML node. Keep recipe as an attribute so a Study can
 * coexist with authored paths, type, and other native design groups. */
export const study = z
  .object({
    type: z.literal('Study'),
    recipe: z
      .string()
      .min(2)
      .max(131072)
      .transform((raw, ctx) => {
        try {
          const data: unknown = JSON.parse(raw),
            plan = expandRecipe(data)
          constructionSchema.parse(plan)
          // A saved drawing must remain independent of later changes to its example.
          return fromExample(data) ? JSON.stringify(plan) : raw
        } catch (e) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Invalid drawing plan. ' + (e instanceof Error ? e.message.slice(0, 480) : String(e)),
          })
          return z.NEVER
        }
      }),
  })
  .strict()
export function studyNode(id: string, plan: ConstructionPlan) {
  if (!/^[a-zA-Z][\w-]{0,54}$/.test(id)) throw Error('Use a valid Study ID')
  return {
    kind: 'group' as const,
    id,
    children: [],
    design: study.parse({ type: 'Study', recipe: JSON.stringify(plan) }),
  }
}
export function drawStudy(id: string, r: z.infer<typeof study>): Drawing {
  const { document, report } = constructDrawing(JSON.parse(r.recipe), id + '-')
  return { parts: document.root.children, controls: report }
}
