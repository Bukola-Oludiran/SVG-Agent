import { example } from './library'
import type { ConstructionPlan, ConstructionItem } from './index'

type Data = Record<string, unknown>
export interface Changes {
  set?: Data
  items?: Record<string, Data | null>
  add?: ConstructionItem[]
}
export type StudyRecipe = Changes & { example: string }
function object(v: unknown): v is Data {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
export function fromExample(v: unknown): v is StudyRecipe {
  return object(v) && Object.hasOwn(v, 'example')
}

/** Limited merge patch for a drawing. Replace arrays in full. Allow null
 * to clear an authored field or remove a named part. Never mutate either
 * the example or the last accepted plan. Validate the resulting plan
 * against constructionSchema at the normal entry point. */
function merge(base: Data, changes: Data, level = 0): Data {
  if (level > 24) throw Error('Drawing edits are nested too deeply')
  const result = { ...base }
  for (const [k, v] of Object.entries(changes)) {
    if (!/^[a-zA-Z][a-zA-Z0-9-]{0,78}$/.test(k) || k === 'constructor' || k === 'prototype')
      throw Error('Unsupported drawing field ' + k)
    if (v === null) {
      if (!Object.hasOwn(result, k)) throw Error('No authored field ' + k + ' to clear')
      delete result[k]
    } else if (object(v)) {
      const old = Object.hasOwn(result, k) ? result[k] : undefined
      if (Array.isArray(old)) throw Error('Replace the entire ' + k + ' array')
      result[k] = merge(object(old) ? old : {}, v, level + 1)
    } else result[k] = v
  }
  return result
}
export function editPlan(base: ConstructionPlan, changes: unknown): ConstructionPlan {
  if (!object(changes) || Object.keys(changes).some((k) => k !== 'set' && k !== 'items' && k !== 'add'))
    throw Error('Use set, items and add for edits')
  const { set = {}, items = {}, add = [] } = changes
  if (!object(set) || Object.hasOwn(set, 'items') || !object(items) || !Array.isArray(add))
    throw Error('Use set for page settings, items by id and add for a list of new items')
  const edited = editItems(base, items)
  const snapshot = { ...merge(base, set), items: [...edited, ...add] }
  if (JSON.stringify(snapshot).length > 131072) throw Error('The expanded study exceeds 128 KiB')
  return snapshot as ConstructionPlan
}
export function expandRecipe(raw: unknown): ConstructionPlan {
  if (!fromExample(raw)) return raw as ConstructionPlan
  const { example: id, ...changes } = raw
  if (typeof id !== 'string') throw Error('Supply a study name')
  return editPlan(example(id).plan, changes)
}

/** A sheet temporarily includes all schema defaults. Apply its item edits
 * without treating those defaults as new user-authored source characters. */
export function editItems(base: ConstructionPlan, items: Data): ConstructionItem[] {
  const ids = new Set(base.items.map((i) => i.id))
  for (const [id, entry] of Object.entries(items)) {
    if (!ids.has(id)) throw Error('No drawing item ' + id)
    if (entry === null) continue
    if (!object(entry) || Object.hasOwn(entry, 'id') || Object.hasOwn(entry, 'type'))
      throw Error('Keep the id and type of ' + id + ' unchanged')
  }
  return base.items.flatMap((s) => {
    if (!Object.hasOwn(items, s.id)) return [s]
    const value = items[s.id]
    if (value === null) return []
    return [merge(s, value as Data) as ConstructionItem]
  })
}
