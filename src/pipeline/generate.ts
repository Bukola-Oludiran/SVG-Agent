// The generation pipeline: plan -> compose -> [render -> critique -> revise]* -> finalize.
// Keeps the best-scoring IR (only IRs that were actually critiqued can win) and
// logs every round.

import { renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Document, Shape } from '../ir/types'
import { planBrief, type RefImage } from '../llm/plan'
import { compose } from '../llm/compose'
import { critique } from '../llm/critic'
import { applyPatch } from '../ir/patch'
import type { PatchOp } from '../ir/patch'
import { compileToSvg } from '../compile/resolve'
import { optimize } from '../finalize/optimize'
import { makeVariations, type Variation } from '../finalize/variations'
import { logoMode } from '../modes/logo'
import type { Mode } from '../modes/types'
import type { DesignSpec, Critique } from '../llm/schemas'

export interface GenerateOptions {
  mode?: Mode
  /** Max critique→revise rounds. Default 3. */
  rounds?: number
  /** Stop early once a round scores at least this. Default 88. */
  passScore?: number
  /** Optional reference sketch shown to the PLAN stage (sketch → logo). */
  refImage?: RefImage
  /** Directory to checkpoint ir.json + logo.svg into (atomic tmp+rename) as soon as compose
   *  succeeds, overwritten as critique rounds improve the best IR — so a parent timeout that
   *  kills the process still leaves a salvageable asset. The final write path is the caller's. */
  checkpointDir?: string
  onLog?: (msg: string) => void
}

export interface RoundLog {
  round: number
  score: number
  pass: boolean
  summary: string
  issues: Critique['issues']
  proposedEdits: PatchOp[]
  appliedEdits: number
  patchErrors: string[]
}

export interface GenerateResult {
  brief: string
  spec: DesignSpec
  /** The best-scoring document. */
  ir: Document
  /** Optimized SVG of `ir`. */
  svg: string
  variations: Variation[]
  critiqueLog: RoundLog[]
  bestScore: number
  rounds: number
}

/** Write via a .tmp sibling then rename, so a kill mid-write can never leave a torn file. */
function writeFileAtomic(path: string, data: string): void {
  const tmp = `${path}.tmp`
  writeFileSync(tmp, data)
  renameSync(tmp, path)
}

/** Best-effort checkpoint of `doc` as ir.json + logo.svg; a failure logs and never aborts the run. */
function writeCheckpoint(dir: string, doc: Document, log: (msg: string) => void): void {
  try {
    const { svg } = compileToSvg(doc)
    writeFileAtomic(resolve(dir, 'ir.json'), JSON.stringify(doc, null, 2))
    writeFileAtomic(resolve(dir, 'logo.svg'), optimize(svg))
  } catch (e) {
    log(`checkpoint write failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

function collectIds(shape: Shape, acc: string[] = []): string[] {
  if (shape.id) acc.push(shape.id)
  if (shape.kind === 'group') shape.children.forEach((c) => collectIds(c, acc))
  if (shape.kind === 'symmetry') collectIds(shape.child, acc)
  return acc
}

export async function generate(brief: string, opts: GenerateOptions = {}): Promise<GenerateResult> {
  const mode = opts.mode ?? logoMode
  const rounds = opts.rounds ?? 3
  const passScore = opts.passScore ?? 88
  const log = opts.onLog ?? (() => {})

  log(`planning: "${brief}"${opts.refImage ? ' (with reference sketch)' : ''}`)
  const spec = await planBrief(brief, mode, opts.refImage)
  log(`plan: ${spec.concept}`)

  log('composing IR…')
  let current = await compose(spec, mode)
  // A finished composition is already worth salvaging — checkpoint before the (slow) critique loop.
  if (opts.checkpointDir) writeCheckpoint(opts.checkpointDir, current, log)

  let best = current
  let bestScore = -1
  const critiqueLog: RoundLog[] = []

  for (let round = 0; round < rounds; round++) {
    const ids = collectIds(current.root)
    log(`critique round ${round + 1}/${rounds}…`)
    const crit = await critique(current, brief, mode, ids)

    if (crit.score > bestScore) {
      bestScore = crit.score
      best = current
    }

    const entry: RoundLog = {
      round: round + 1,
      score: crit.score,
      pass: crit.pass,
      summary: crit.summary,
      issues: crit.issues,
      proposedEdits: crit.edits,
      appliedEdits: 0,
      patchErrors: [],
    }

    log(`  score ${crit.score}${crit.pass ? ' (pass)' : ''} — ${crit.summary}`)

    const done = crit.pass || crit.score >= passScore || round === rounds - 1
    if (!done && crit.edits.length > 0) {
      const patched = applyPatch(current, crit.edits)
      entry.appliedEdits = patched.applied
      entry.patchErrors = patched.errors
      // Only adopt the patched IR if the result still compiles cleanly.
      const { warnings } = compileToSvg(patched.doc)
      if (warnings.length === 0 && patched.applied > 0) {
        current = patched.doc
        log(`  applied ${patched.applied} edit(s)`)
      } else if (patched.errors.length) {
        log(`  edits skipped (${patched.errors.length} error(s))`)
      }
    }

    critiqueLog.push(entry)
    if (done) break
  }

  const { svg } = compileToSvg(best)
  const optimized = optimize(svg)
  const variations = makeVariations(best)
  log(`done — best score ${bestScore}`)

  return {
    brief,
    spec,
    ir: best,
    svg: optimized,
    variations,
    critiqueLog,
    bestScore,
    rounds: critiqueLog.length,
  }
}
