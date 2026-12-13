import { z } from 'zod'
import type { Paint, Transform } from './types'

export const sceneryKinds = [
  'MountainRange',
  'PineForest',
  'CloudBank',
] as const
const coordinate = z.number().finite().min(-16).max(16)
const extent = z.number().finite().positive().max(32)
const color = z.string().regex(/^(?:#[a-fA-F0-9]{6}|[A-Za-z_][\w.-]*)$/)
export const sceneryParameters = z
  .object({
    type: z.enum(sceneryKinds),
    version: z.literal(1),
    seed: z.number().int().min(0).max(0xffffffff),
    center: z.object({ x: coordinate, y: coordinate }),
    width: extent,
    height: extent,
    density: z.number().int().min(0).max(4096),
    spread: z.number().finite().positive().max(1),
    roughness: z.number().finite().min(0).max(1),
    base: color,
    shadow: color,
    light: color,
    maxElements: z.number().int().min(1).max(12000),
  })
  .strict()

export type SceneryParameters = z.infer<typeof sceneryParameters>
export interface SceneryOverride {
  target: string
  paint?: Paint
  transform?: Transform
}
export type SceneryRecipe = SceneryParameters & { overrides: SceneryOverride[] }
