/** Microsoft SkillOpt selection. Reproduce with examples/construction/performance/. */
import type {ToneRule} from './shadow-rule'
export const tonePolicy:ToneRule={"turn":"round","plane":"deep","cast":"soft"}

/** A separate artist option. Preserve the form tones and deepen the
 * blocked areas only. See paper-test.mts for the printed comparison. */
export const strongCast:ToneRule={...tonePolicy,cast:'dark'}
