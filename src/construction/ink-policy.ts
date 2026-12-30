import {z} from 'zod'
import {shadowSpec} from './shadow-rule'
import {touchSchema} from './touch'
import {weightSchema} from './line-weight'

export const inkPasses=['contour','shadow','finish','silhouette'] as const
export const cuts=['narrow','middle','broad'] as const
export const materials=['plain','local','rich'] as const
export const lines=['even','fine','brush','poster'] as const
export const feathers=['none','few','dense'] as const
export type InkPolicy={cut:typeof cuts[number];material:typeof materials[number];line:typeof lines[number];feather:typeof feathers[number]}
export const firstInk:InkPolicy={cut:'middle',material:'local',line:'even',feather:'none'}
export const inkPolicy:InkPolicy={cut:'middle',material:'plain',line:'poster',feather:'few'}
// Overrides use a part or exact surface ID. No regexes or unbounded selectors.
export const spotSchema=z.object({
 pass:z.enum(inkPasses).default('finish'),
 weights:weightSchema.optional(),
 touch:touchSchema.optional(),
 handLines:z.enum(['full','scale']).optional(),
 shadows:shadowSpec.optional(),
 features:z.enum(['portrait','simple']).optional(),
 cut:z.enum(cuts).default(inkPolicy.cut),
 material:z.enum(materials).default(inkPolicy.material),
 line:z.enum(lines).default(inkPolicy.line),
 feather:z.enum(feathers).default(inkPolicy.feather),
 angle:z.number().finite().min(-180).max(180).default(-32),
 protect:z.boolean().default(true),
 // Set "world" to use the existing world-space light. A view-space key
 // uses horizontal, vertical and toward-eye components in the current lens.
 key:z.union([z.literal('world'),z.tuple([z.number().finite(),z.number().finite(),z.number().finite()]).refine(v=>Math.hypot(...v)>1e-6&&Math.hypot(...v)<1e5,'Give the brush a non-zero direction')]).default([-.58,.94,.99]),
 assign:z.array(z.object({
    id:z.string().regex(/^[a-z][a-zA-Z0-9-]{0,99}$/),
    tone:z.enum(['paper','light','mid','dark','solid']),
 }).strict()).max(128).optional(),
}).strict()
export type Spot=z.infer<typeof spotSchema>
export type InkRequest=z.input<typeof spotSchema>
export const spotInk=(settings:InkRequest={})=>spotSchema.parse(settings)
export const faceStages=['neck-map','head-block','feature-map','face-map','mouth-map','mouth-core','dental-arch','ear-map','skull-map','jaw-map','profile-map'] as const
export const bodyStages=['figure-map','torso-map','pelvis-map','shoulder-map','arm-map','hand-map','leg-map','foot-map','support-map'] as const
export const isBodyStage=(stage:string)=>bodyStages.some(n=>n===stage)
export const scaffolds=['sweep','rhythm','stick','blocks','depth',...faceStages,...bodyStages] as const
export const isHeadStage=(stage:string)=>faceStages.some(n=>n===stage)
