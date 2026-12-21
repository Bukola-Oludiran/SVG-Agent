import { expandRecipe, fromExample, type StudyRecipe } from './recipe'
import { zodToJsonSchema } from 'zod-to-json-schema'
import {headStudySchema} from './study-head'
import { gapSchema } from './air'
import { inkTrace } from './surface-ink'
import { spotSchema } from './ink-policy'
import { performanceSpec, finishSpec } from './performance'
import { actionRequest } from './action'
import { sheetSchema, guideFilter } from './board'
import { constructionSchema, checkSchema, itemSchema, type ConstructionPlan } from './index'
import { studyNode } from './native'
import { color } from '../illustration/art'
import type { Document } from '../ir/types'
import { palette } from './media'
import { documentToXml } from '../ir/xml'

export function studySource(input: ConstructionPlan | StudyRecipe, id = 'study') {
  const plan = expandRecipe(input)
  const settings = constructionSchema.parse(plan)
  const page: Document = {
    size: settings.size,
    background: color(palette(settings).paper),
    root: { kind: 'group', id: 'page', children: [studyNode(id, plan)] },
  }
  const xml = documentToXml(page)
  const snippet = fromExample(input)
    ? documentToXml({
        ...page,
        root: {
          ...page.root,
          children: [{ ...studyNode(id, plan), design: { type: 'Study', recipe: JSON.stringify(input) } }],
        },
      })
    : xml
  const element = snippet.match(/<Study [^>]*>/)?.[0]
  if (!element) throw Error('Could not serialize the Study node')
  return { page, xml, element: element.slice(0, -1) + '/>' }
}
export const operations = itemSchema.options.map((s) => s.shape.type.value)
export function planSchema(type?: string) {
  if (!type || type === 'plan') return zodToJsonSchema(constructionSchema, { $refStrategy: 'root' })
  if (type === 'head-study')return zodToJsonSchema(headStudySchema,{$refStrategy:'root'})
  if (type === 'performance')return zodToJsonSchema(performanceSpec,{$refStrategy:'root'})
  if (type === 'finish')return zodToJsonSchema(finishSpec,{$refStrategy:'root'})
  if (type === 'action')return zodToJsonSchema(actionRequest,{$refStrategy:'root'})
  if (type === 'gap')return zodToJsonSchema(gapSchema,{$refStrategy:'root'})
  if (type === 'trace')return zodToJsonSchema(inkTrace,{$refStrategy:'root'})
  if (type === 'spot')return zodToJsonSchema(spotSchema,{$refStrategy:'root'})
  if (type === 'sheet') return zodToJsonSchema(sheetSchema, { $refStrategy: 'root' })
  if (type === 'guides') return zodToJsonSchema(guideFilter, { $refStrategy: 'root' })
  if (type === 'checks') return zodToJsonSchema(checkSchema, { $refStrategy: 'root' })
  const schema = itemSchema.options.find((s) => s.shape.type.value === type)
  if (!schema) throw Error('Choose an item type from ' + operations.join(', '))
  return zodToJsonSchema(schema, { $refStrategy: 'root' })
}
