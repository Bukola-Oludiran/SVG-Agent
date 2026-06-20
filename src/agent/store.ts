// Shared artifact the agent's tools read and write. The agent never returns the design
// as text — it mutates this store via author_design / finalize, and the harness reads the
// result out at the end. This is what makes the engine the agent's tool surface: the
// deterministic IR + compiler live here; the agent only authors and inspects.

import type { Document } from '../ir/types'
import type { Variation } from '../finalize/variations'

export class DesignStore {
  /** The current authored design (last accepted author_design). */
  current?: Document
  /** Finalized, optimized SVG (set by finalize). */
  finalSvg?: string
  /** Light/dark/mono/favicon variations (set by finalize). */
  variations?: Variation[]
  /** How many times author_design / render / finalize ran (for transcripts + caps). */
  authored = 0
  rendered = 0
  finalized = false
}
