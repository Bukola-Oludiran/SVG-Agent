import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import type { Finding } from '../../src/film/continuity/inspect'
const [dir, out] = process.argv.slice(2)
if (!dir || !out) throw Error('Expected trial directory and predictions')
const text = readFileSync(join(dir, 'private/key.json'), 'utf8')
const key = createHash('sha256').update(text).digest('hex')
if (key !== readFileSync(join(dir, 'key.sha256'), 'utf8'))
  throw Error('Scoring key changed')
type Row = {
  id: string
  hash: string
  domain: string
  rule: string
  cut: number
  entity: string | null
  bad: boolean
  eligible: boolean
}
const cases: Row[] = JSON.parse(text)
const predictions: {
  id: string
  hash: string
  findings: Finding[]
  unknown: boolean
  repaired: boolean
  failure?: string
}[] = JSON.parse(readFileSync(out, 'utf8'))
if (
  cases.length !== 120 ||
  predictions.length !== cases.length ||
  new Set(cases.map((c) => c.id)).size !== cases.length
)
  throw Error('Incomplete trial')
const scores = Array.from(new Set(cases.map((c) => c.domain)), (domain) => {
  let detected = 0,
    falseAlarms = 0,
    unknown = 0,
    eligible = 0,
    repaired = 0
  const errors: string[] = []
  for (const c of cases.filter((c) => c.domain === domain)) {
    const p = predictions.find((r) => r.id === c.id)
    if (!p || p.hash !== c.hash)
      throw Error('Missing or modified input ' + c.id)
    if (p.unknown) unknown++
    const hit = p.findings.some(
      (f) =>
        c.rule === f.rule &&
        c.cut === f.cut &&
        c.domain === f.domain &&
        c.entity === f.entity,
    )
    if (c.bad && hit) detected++
    if (!c.bad && p.findings.length) falseAlarms++
    if (c.eligible) {
      eligible++
      if (hit && p.repaired) repaired++
    }
    if (
      p.failure ||
      p.unknown ||
      c.bad !== hit ||
      p.findings.length > Number(c.bad)
    )
      errors.push(c.id)
  }
  return { domain, detected, falseAlarms, unknown, eligible, repaired, errors }
})
console.log(JSON.stringify({ key, scores }, null, 2))
