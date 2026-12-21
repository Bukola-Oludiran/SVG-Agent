import type { Board, Mark, Settings } from './board'

/** Isolate a few explanatory passes without changing the underlying ink,
 * paint, attachments, measurement pins or occluders. Sampling preserves both
 * extremes of evenly repeated features such as loft sections and wheel rims. */
export function selectedGuides(board: Board): Mark[] {
  const { guides } = board.options
  if (!guides) return board.marks
  const rules = new Map<string, NonNullable<Settings['guides']>>()
  for (const entry of guides) {
    if (!board.attachments.has(entry.item)) throw Error('Unknown guide item ' + entry.item)
    if (!rules.has(entry.item)) rules.set(entry.item, [])
    rules.get(entry.item)!.push(entry)
  }
  const selected = new Set<Mark>()
  const byName = new Map<string, Mark[]>()
  for (const m of board.marks) {
    if (m.layer === 'ink' || m.layer === 'values' || m.layer === 'anatomy' || m.id.startsWith('check-')) {
      selected.add(m)
      continue
    }
    const name = m.owner + '/' + m.layer + '/' + m.id
    if (!byName.has(name)) byName.set(name, [])
    byName.get(name)!.push(m)
  }
  for (const matches of byName.values()) {
    const first = matches[0]!
    for (const rule of rules.get(first.owner) ?? []) {
      if (rule.layers && !rule.layers.some((layer) => layer === first.layer)) continue
      if (rule.marks && !rule.marks.includes(first.id)) continue
      const n = Math.min(matches.length, rule.repeat ?? matches.length)
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1)
        selected.add(matches[Math.round(t * (matches.length - 1))]!)
      }
    }
  }
  return board.marks.filter((m) => selected.has(m))
}
