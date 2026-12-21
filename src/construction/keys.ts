import { z } from 'zod'

// A pin path has exactly one item id and one local name.
export const pinName = z.string().regex(/^[a-z][a-z0-9-]{0,31}\/[\w-]{1,100}$/)
