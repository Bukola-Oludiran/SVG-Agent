// Shared artifact the agent's tools read and write. The agent never returns the design
// as text — it mutates this store via author_design / finalize, and the harness reads the
// result out at the end. This is what makes the engine the agent's tool surface: the
// deterministic IR + compiler live here; the agent only authors and inspects.

import type { Document } from '../ir/types'
import type { Variation } from '../finalize/variations'
import type {
  CompositionPlan,
  CompositionVisualJudgment,
  SemanticCompositionReport,
} from './composition'

export class DesignStore {
  /** The current authored design (last accepted author_design). */
  current?: Document
  /** Finalized, optimized SVG (set by finalize). */
  finalSvg?: string
  /** Light/dark/mono/favicon variations (set by finalize). */
  variations?: Variation[]
  /** Illustration-only semantic composition commitment. Must precede the first authored document. */
  compositionPlan?: CompositionPlan
  /** Latest deterministic + visual composition evidence accepted for the current revision. */
  compositionReport?: SemanticCompositionReport
  compositionJudgment?: CompositionVisualJudgment
  /** In-memory document revision; targeted patches and full authoring both advance it. */
  revision = 0
  lastRenderedRevision = -1
  /** Latest revision for which inspect_composition was called, whether it passed or failed. */
  lastCompositionAttemptRevision = -1
  lastInspectedRevision = -1
  compositionInspections = 0
  /** How many times author_design / render / finalize ran (for transcripts + caps). */
  authored = 0
  rendered = 0
  finalized = false
}
